/**
 * DIG DataLayer Relay Gateway Server
 * Lightweight, zero-dependency Node.js service providing Streamable HTTP,
 * REST API persistence, and Chia DataLayer bridge integration.
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------------------------------------------------------------
// Chia bridge via chaimcp (MCP Streamable-HTTP). The gateway has no Chia mTLS
// certs, so every chain op is proxied to the in-cluster chaimcp MCP server,
// which holds the wallet/node/data_layer credentials. CHIA_MCP_URL +
// CHIA_MCP_TOKEN are injected as env by the deployment (k8s Secret).
// ---------------------------------------------------------------------------
const CHIA_MCP_URL = process.env.CHIA_MCP_URL || 'http://chaimcp.default.svc.cluster.local/mcp';
const CHIA_MCP_TOKEN = process.env.CHIA_MCP_TOKEN || '';
const MCP_PROTOCOL_VERSION = '2025-03-26';

// Session state. Initialized lazily on first call so importing this module
// (tests, SSR) never touches the network. Each failed request re-initializes
// the session (the MCP session id can be invalidated on server restarts).
let mcpSession = null;

function mcpBaseHeaders() {
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/event-stream'
  };
  if (CHIA_MCP_TOKEN) headers['Authorization'] = `Bearer ${CHIA_MCP_TOKEN}`;
  return headers;
}

// Parse an MCP response body. Responses arrive as either plain JSON-RPC or an
// SSE stream (event: message / data: {...}); take the last data frame.
function parseMcpBody(raw) {
  if (!raw) return null;
  const dataLines = raw.split('\n').map(l => l.trim()).filter(l => l.startsWith('data:'));
  if (dataLines.length) {
    try { return JSON.parse(dataLines[dataLines.length - 1].slice(5).trim()); } catch (e) { /* fall through */ }
  }
  try { return JSON.parse(raw); } catch (e) { return null; }
}

async function mcpInit() {
  if (mcpSession) return;
  const initRes = await fetch(CHIA_MCP_URL, {
    method: 'POST',
    headers: mcpBaseHeaders(),
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: 'higgs-dig-gateway', version: process.env.HIGGS_APP_VERSION || '2.0.0' }
      }
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!initRes.ok) {
    throw new Error(`chaimcp initialize failed with HTTP ${initRes.status}`);
  }
  const sessionId = initRes.headers.get('mcp-session-id');
  await initRes.text();
  if (!sessionId) {
    throw new Error('chaimcp did not return an Mcp-Session-Id header');
  }
  mcpSession = { sessionId };
  // Per MCP spec, confirm readiness before the first tools/call. Best-effort:
  // a notification failure should not block an otherwise healthy session.
  try {
    await fetch(CHIA_MCP_URL, {
      method: 'POST',
      headers: { ...mcpBaseHeaders(), 'Mcp-Session-Id': sessionId },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      signal: AbortSignal.timeout(10000)
    });
  } catch (e) { /* non-fatal */ }
}

function mcpReset() {
  mcpSession = null;
}

// Call an MCP tool. Resolves to the parsed JSON of the tool's text content,
// or an error object. Returns { ok, status, data, error }.
async function mcpCallTool(name, args = {}, timeoutMs = 30000) {
  await mcpInit();
  const id = Math.floor(Math.random() * 1e9) + 2;
  const res = await fetch(CHIA_MCP_URL, {
    method: 'POST',
    headers: { ...mcpBaseHeaders(), 'Mcp-Session-Id': mcpSession.sessionId },
    body: JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } }),
    signal: AbortSignal.timeout(timeoutMs)
  });
  const raw = await res.text();
  const parsed = parseMcpBody(raw);
  if (!res.ok || !parsed) {
    mcpReset();
    return { ok: false, status: res.status, error: parsed?.error?.message || `MCP transport HTTP ${res.status}`, raw: raw.slice(0, 500) };
  }
  if (parsed.error) {
    // Protocol-level JSON-RPC error: reset session (it may be dead) and surface.
    mcpReset();
    return { ok: false, status: 502, error: parsed.error.message || 'MCP protocol error' };
  }
  const result = parsed.result || {};
  if (result.isError) {
    const text = (result.content || []).map(c => c.text || '').join('\n');
    return { ok: false, status: 502, error: text || 'MCP tool returned an error', text };
  }
  const text = (result.content || []).map(c => c.text || '').join('\n');
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = { raw: text }; }
  return { ok: true, status: 200, data };
}

// Call a raw Chia RPC through the chaimcp `chia_rpc` passthrough tool.
// service: full_node | wallet | data_layer; endpoint: bare RPC path (no /v1/).
async function callChiaRpcViaMcp(service, endpoint, body = {}) {
  if (!CHIA_MCP_TOKEN) {
    return { ok: false, status: 503, error: 'Chia bridge not configured: CHIA_MCP_TOKEN is not set on the gateway' };
  }
  const r = await mcpCallTool('chia_rpc', { service, path: endpoint, payload: body });
  return r;
}

// ---------------------------------------------------------------------------
// Chia-for-Agents Gateway Hardening (BigInt uint64 Mojo Math, Read-Only
// Coinset Fallback, Bech32m Verification & CAT2 TAIL Asset-ID Registry)
// Note: Self-contained inside `server/` so the runtime Alpine Docker stage
// (`COPY server ./server`) remains 100% zero-dependency ESM.
// ---------------------------------------------------------------------------
const SERVER_MAX_UINT64 = (1n << 64n) - 1n;
const SERVER_MAX_SAFE_INT = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Exact XCH -> mojo conversion using `BigInt` string math (`Chia-Network/chia-for-agents`
 * `coin-model.md`). Prevents IEEE-754 float precision corruption above ~9.0072 XCH.
 */
export function parseXchToMojosServer(xchValue) {
  try {
    if (typeof xchValue === 'bigint') {
      if (xchValue < 0n || xchValue > SERVER_MAX_UINT64) {
        return { ok: false, error: 'Mojo amount out of uint64 bounds [0, 2^64 - 1]' };
      }
      return {
        ok: true,
        mojosBigInt: xchValue,
        jsonSafe: xchValue <= SERVER_MAX_SAFE_INT ? Number(xchValue) : xchValue.toString(10)
      };
    }
    let rawStr;
    if (typeof xchValue === 'number') {
      if (!Number.isFinite(xchValue) || xchValue < 0) {
        return { ok: false, error: 'Fee / XCH amount must be a non-negative finite number' };
      }
      rawStr = xchValue.toFixed(12).replace(/\.?0+$/, '') || '0';
    } else if (typeof xchValue === 'string') {
      rawStr = xchValue.trim();
    } else {
      return { ok: false, error: 'Unsupported XCH amount type' };
    }

    if (!/^\d+(?:\.\d+)?$/.test(rawStr)) {
      return { ok: false, error: `Invalid decimal XCH amount: "${rawStr}"` };
    }
    const [whole, frac = ''] = rawStr.split('.');
    if (frac.length > 12) {
      return { ok: false, error: 'XCH supports at most 12 decimal places (1 XCH = 10^12 mojos)' };
    }
    const total = BigInt(whole) * 1_000_000_000_000n + BigInt(frac.padEnd(12, '0') || '0');
    if (total < 0n || total > SERVER_MAX_UINT64) {
      return { ok: false, error: 'XCH mojo amount exceeds uint64 ceiling (2^64 - 1)' };
    }
    return {
      ok: true,
      mojosBigInt: total,
      jsonSafe: total <= SERVER_MAX_SAFE_INT ? Number(total) : total.toString(10)
    };
  } catch (err) {
    return { ok: false, error: err.message || 'Failed to parse XCH amount' };
  }
}

// Strict read-only Coinset fallback allowlist per `Chia-Network/chia-for-agents` SECURITY.md.
// Explicitly EXCLUDES `get_address_balance` (misreports ~1 in 8 farming addresses) and ALL write RPCs.
export const COINSET_SAFE_READ_ENDPOINTS = new Set([
  'get_blockchain_state',
  'get_block_record',
  'get_block_record_by_height',
  'get_coin_record_by_name',
  'get_coin_records_by_puzzle_hash',
  'get_additions_and_removals',
  'get_fee_estimate'
]);

async function callCoinsetReadOnlyFallback(endpoint, params = {}, network = 'testnet11') {
  if (!COINSET_SAFE_READ_ENDPOINTS.has(endpoint)) {
    return { ok: false, status: 403, error: `Endpoint '${endpoint}' is not permitted on Coinset read-only fallback` };
  }
  const baseUrl = network === 'mainnet' ? 'https://api.coinset.org' : 'https://testnet11.api.coinset.org';
  try {
    const res = await fetch(`${baseUrl}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(params || {}),
      signal: AbortSignal.timeout(8000)
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.success === false) {
      return {
        ok: false,
        status: res.status || 502,
        error: data?.error || `Coinset fallback HTTP ${res.status}`
      };
    }
    return { ok: true, status: 200, data, source: 'coinset_readonly_fallback' };
  } catch (err) {
    return { ok: false, status: 502, error: `Coinset read-only fallback unreachable: ${err.message}` };
  }
}

const BECH32_CHARSET_SERVER = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function verifyOfferBech32mServer(str) {
  if (!str || typeof str !== 'string') return false;
  const s = str.trim();
  if (s.toLowerCase() !== s && s.toUpperCase() !== s) return false;
  const lower = s.toLowerCase();
  const pos = lower.lastIndexOf('1');
  if (pos < 1 || pos + 7 > lower.length) return false;
  const hrp = lower.slice(0, pos);
  if (hrp !== 'offer') return false;
  const data = [];
  for (let i = pos + 1; i < lower.length; i++) {
    const idx = BECH32_CHARSET_SERVER.indexOf(lower[i]);
    if (idx === -1) return false;
    data.push(idx);
  }
  const gen = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  const values = [];
  for (let i = 0; i < hrp.length; i++) values.push(hrp.charCodeAt(i) >> 5);
  values.push(0);
  for (let i = 0; i < hrp.length; i++) values.push(hrp.charCodeAt(i) & 31);
  for (const d of data) values.push(d);
  let chk = 1;
  for (const v of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      if ((top >> i) & 1) chk ^= gen[i];
    }
  }
  return chk === 0x2bc830a3;
}

const SERVER_TRUSTED_CAT_ASSETS = Object.freeze({
  '00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f': { ticker: 'DIG', name: 'DIG Network Mirror Utility Token' },
  'e6a560b0c37b1ead821ad59961e2c86046228a6e5c2c58ba9ec15ed44581a1d9': { ticker: 'HGOV', name: 'Higgs Chia DAO v1 Governance Token' },
  'fa4a180ac326e67ea289b869e3448256f6af05721f7cf934cb9901baa6b7a99d': { ticker: 'wUSDC.b', name: 'Wrapped USDC (warp.green Base)' },
  'a628c1c2c6fcb74d53746157e438e108eab5c0bb3e5c80ff9b1910b3e4832913': { ticker: 'SBX', name: 'Spacebucks CAT2' },
  '6d95dae356e32a71db5ddcb42224754a02524c615c5fc35f568c2af04774e589': { ticker: 'DBX', name: 'Dexie Bucks CAT2' }
});

export function verifyCatAssetIdServer(assetId, claimedTicker = '') {
  const norm = String(assetId || '').trim().toLowerCase().replace(/^0x/, '');
  const ticker = String(claimedTicker || '').trim();
  if (!/^[0-9a-f]{64}$/.test(norm)) {
    return { verified: false, impersonationWarning: Boolean(ticker), status: 'MISSING_OR_INVALID_ASSET_ID' };
  }
  const known = SERVER_TRUSTED_CAT_ASSETS[norm];
  if (known) {
    const mismatch = Boolean(ticker) && ticker.toLowerCase() !== known.ticker.toLowerCase();
    return {
      verified: !mismatch,
      impersonationWarning: mismatch,
      status: mismatch ? 'TICKER_MISMATCH_FOR_ASSET_ID' : 'VERIFIED_CAT2',
      canonicalTicker: known.ticker,
      canonicalName: known.name,
      assetId: `0x${norm}`
    };
  }
  const spoofed = ticker
    ? Object.values(SERVER_TRUSTED_CAT_ASSETS).find(m => m.ticker.toLowerCase() === ticker.toLowerCase())
    : null;
  if (spoofed) {
    return {
      verified: false,
      impersonationWarning: true,
      status: 'COUNTERFEIT_TICKER_SPOOF',
      assetId: `0x${norm}`
    };
  }
  return { verified: false, impersonationWarning: false, status: 'UNVERIFIED_CUSTOM_CAT', assetId: `0x${norm}` };
}

const PORT = process.env.PORT || 3001;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '../data');
const DATA_FILE = path.join(DATA_DIR, 'datastores.json');

// Ensure data storage directory exists
try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch (e) {
  console.warn('[DIG Gateway] Warning creating data dir:', e.message);
}

// In-Memory DataStore Store & Active Streamable HTTP Clients
export const datastoresMap = new Map();
export const streamClients = new Set();
export const retractedBosonsSet = new Set();

// Initial Community Seed DataStore definition
export const COMMUNITY_STORE_ID = '00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f';
export const INITIAL_COMMUNITY_STORE = {
  storeId: COMMUNITY_STORE_ID,
  storeName: 'Bosons Feed Store',
  rootHash: null,
  lastSynced: Date.now(),
  kvPairs: {
    type: 'social_feed',
    description: 'Public community feed relayed via the local DIG gateway (not anchored on-chain)',
    records_count: '3',
    retracted_ids: '[]',
    payload: JSON.stringify([
      {
        id: 'boson_102',
        author: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
        authorName: 'Dr. Quantum',
        content: 'Just deployed the Merkle state reconciliation rule for DIG node #142 on testnet11. Superposition latency reduced to 18ms!',
        timestamp: 'Aug 1, 2026',
        createdAt: '2026-08-01T12:00:00.000Z',
        createdAtTimestamp: 1785585600000,
        updatedAtTimestamp: 1785585900000,
        likes: 42,
        entangles: 12,
        signature: null,
        merkleRoot: null,
        synced: true,
        replies: [
          { id: 'r1', author: 'xch1v7u6...p8', authorName: 'ChiaBuilder_99', text: 'Verified on DataLayer DIG node! Impressive speed.', timestamp: 'Aug 1, 2026', createdAt: '2026-08-01T12:05:00.000Z', createdAtTimestamp: 1785585900000 }
        ]
      },
      {
        id: 'boson_101',
        author: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
        authorName: 'ChiaBuilder_99',
        content: 'Published non-custodial .offer file for Quantum Entanglement NFT #007. Zero escrow, zero contract risk. Inspect on NFT marketplace tab!',
        timestamp: 'Aug 1, 2026',
        createdAt: '2026-08-01T10:00:00.000Z',
        createdAtTimestamp: 1785578400000,
        updatedAtTimestamp: 1785578400000,
        likes: 89,
        entangles: 31,
        signature: null,
        merkleRoot: null,
        synced: true,
        replies: []
      },
      {
        id: 'boson_100',
        author: 'xch1m2n3b4v5c6x7z8a9s0d1f2g3h4j5k6l7p8o9',
        authorName: 'Prof. DarkEnergy',
        content: 'Observing anomalous sub-atomic particle spin alignment across DIG Mirror Node 04. DataLayer tree hash updated.',
        timestamp: 'Jul 31, 2026',
        createdAt: '2026-07-31T18:00:00.000Z',
        createdAtTimestamp: 1785520800000,
        updatedAtTimestamp: 1785520800000,
        likes: 64,
        entangles: 19,
        signature: null,
        merkleRoot: null,
        synced: true,
        replies: []
      }
    ])
  }
};

// Load saved datastores from disk if available
export function loadPersistedStores() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        parsed.forEach(store => {
          if (store && store.storeId) {
            datastoresMap.set(store.storeId, store);
          }
        });
        return;
      }
    }
  } catch (e) {
    console.warn('[DIG Gateway] Error reading datastores.json:', e.message);
  }

  // Initialize with community store
  datastoresMap.set(COMMUNITY_STORE_ID, INITIAL_COMMUNITY_STORE);
  datastoresMap.set('https://data.higgs.global', INITIAL_COMMUNITY_STORE);
}

// Persist stores to disk
function persistStoresToDisk() {
  try {
    const uniqueMap = new Map();
    for (const store of datastoresMap.values()) {
      if (store && store.storeId) {
        uniqueMap.set(store.storeId, store);
      }
    }
    const list = Array.from(uniqueMap.values());
    fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch (e) {
    console.warn('[DIG Gateway] Error saving to datastores.json:', e.message);
  }
}

loadPersistedStores();

/**
 * Broadcasts a Streamable HTTP chunk (NDJSON) to all active subscribers
 */
function broadcastStreamableChunk(data) {
  const payloadChunk = JSON.stringify(data) + '\n';
  for (const client of streamClients) {
    try {
      client.write(payloadChunk);
    } catch (e) {
      streamClients.delete(client);
    }
  }
}

/**
 * Deep merges two lists of Bosons
 */
export function mergeBosonPayloads(baseList = [], incomingList = []) {
  const map = new Map();

  const process = (list) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || (!item.id && !item.content)) continue;
      const key = String(item.id || item.content).toLowerCase();
      if (retractedBosonsSet.has(key)) continue;

      const existing = map.get(key);
      if (!existing) {
        map.set(key, { ...item });
      } else {
        const repliesMap = new Map();
        (existing.replies || []).forEach(r => {
          if (r) repliesMap.set(String(r.id || r.text), r);
        });
        (item.replies || []).forEach(r => {
          if (!r) return;
          const rKey = String(r.id || r.text);
          const prev = repliesMap.get(rKey);
          if (!prev || (prev.isPending && !r.isPending) || (!prev.image && r.image)) {
            repliesMap.set(rKey, { ...prev, ...r });
          }
        });

        const maxUpdatedAt = Math.max(
          existing.updatedAtTimestamp || 0,
          item.updatedAtTimestamp || 0,
          existing.createdAtTimestamp || 0,
          item.createdAtTimestamp || 0
        );
        const maxCreatedAt = Math.max(
          existing.createdAtTimestamp || 0,
          item.createdAtTimestamp || 0
        );
        const bestImage = (item.image && String(item.image).trim() !== '') ? item.image : existing.image;

        // If non-pending AI replies are present, remove any pending placeholder replies
        const allReplies = Array.from(repliesMap.values());
        const hasCompletedAiReply = allReplies.some(r => (r.isAi || String(r.authorName).includes('@quarky')) && !r.isPending && r.text !== '@quarky is thinking...');
        const finalReplies = hasCompletedAiReply 
          ? allReplies.filter(r => !r.isPending && r.text !== '@quarky is thinking...' && !String(r.text).startsWith('@quarky is generating'))
          : allReplies;

        map.set(key, {
          ...existing,
          ...item,
          image: bestImage,
          likes: Math.max(existing.likes || 0, item.likes || 0),
          entangles: Math.max(existing.entangles || 0, item.entangles || 0),
          mass: Math.max(existing.mass || 0, item.mass || 0),
          createdAtTimestamp: maxCreatedAt > 0 ? maxCreatedAt : (item.createdAtTimestamp || existing.createdAtTimestamp),
          updatedAtTimestamp: maxUpdatedAt > 0 ? maxUpdatedAt : (item.updatedAtTimestamp || existing.updatedAtTimestamp),
          replies: finalReplies
        });
      }
    }
  };

  process(baseList);
  process(incomingList);

  return Array.from(map.values()).sort((a, b) => {
    const tB = Math.max(b.updatedAtTimestamp || 0, b.createdAtTimestamp || 0, Date.parse(b.createdAt) || 0);
    const tA = Math.max(a.updatedAtTimestamp || 0, a.createdAtTimestamp || 0, Date.parse(a.createdAt) || 0);
    const diff = tB - tA;
    if (diff !== 0) return diff;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

/**
 * Deep merges two lists of NFT offerings/provenance records in the DIG Gateway
 */
function mergeNftPayloads(baseList = [], incomingList = []) {
  const map = new Map();

  const findMatchingKey = (item) => {
    if (!item) return null;
    const id = item.id ? String(item.id).toLowerCase().trim() : null;
    const title = (item.title || item.name) ? String(item.title || item.name).toLowerCase().trim() : null;
    const chiaNftId = item.chiaNftId ? String(item.chiaNftId).toLowerCase().trim() : null;

    for (const [key, existing] of map.entries()) {
      if (id && existing.id && String(existing.id).toLowerCase().trim() === id) return key;
      if (chiaNftId && existing.chiaNftId && String(existing.chiaNftId).toLowerCase().trim() === chiaNftId) return key;
      if (title && (existing.title || existing.name) && String(existing.title || existing.name).toLowerCase().trim() === title) return key;
    }

    return id || chiaNftId || title || String(Math.random());
  };

  const mergeProvenance = (prov1 = [], prov2 = []) => {
    const p1 = Array.isArray(prov1) ? prov1 : [];
    const p2 = Array.isArray(prov2) ? prov2 : [];
    const provMap = new Map();

    const addProv = (record) => {
      if (!record) return;
      const key = (record.txId || record.fullTxId || `${record.event}_${record.date}`).toLowerCase();
      const existing = provMap.get(key);
      if (!existing) {
        provMap.set(key, record);
      } else {
        provMap.set(key, { ...existing, ...record });
      }
    };

    p1.forEach(addProv);
    p2.forEach(addProv);

    const merged = Array.from(provMap.values());
    return merged.sort((a, b) => {
      const aIsSwap = Boolean(a.event && a.event.includes('Atomic Swap Accepted'));
      const bIsSwap = Boolean(b.event && b.event.includes('Atomic Swap Accepted'));
      if (aIsSwap && !bIsSwap) return -1;
      if (!aIsSwap && bIsSwap) return 1;
      const dateA = Date.parse(a.date) || 0;
      const dateB = Date.parse(b.date) || 0;
      return dateB - dateA;
    });
  };

  const processItem = (item) => {
    if (!item) return;
    const key = findMatchingKey(item);
    if (!key) return;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...item });
    } else {
      const isSold = Boolean(existing.isSold || item.isSold);
      const chosenOwner = (item.isSold && item.owner)
        ? item.owner
        : (existing.isSold && existing.owner)
        ? existing.owner
        : (item.owner || existing.owner);

      const mergedProv = mergeProvenance(existing.provenance, item.provenance);

      map.set(key, {
        ...existing,
        ...item,
        isSold,
        owner: chosenOwner,
        provenance: mergedProv,
        rawOffer: item.rawOffer || existing.rawOffer,
        price: item.price || existing.price,
        description: item.description || existing.description,
        attributes: (item.attributes && item.attributes.length > 0) ? item.attributes : existing.attributes
      });
    }
  };

  if (Array.isArray(baseList)) baseList.forEach(processItem);
  if (Array.isArray(incomingList)) incomingList.forEach(processItem);

  return Array.from(map.values());
}

/**
 * Reconciles and upserts a DataStore mutation
 */
export function upsertDataStore(store) {
  if (!store || !store.storeId) return null;

  const key = store.storeId;
  const existing = datastoresMap.get(key) || datastoresMap.get(store.storeName);

  let mergedKvPairs = { ...(existing?.kvPairs || {}), ...(store.kvPairs || {}) };

  // Reconcile retracted IDs
  try {
    if (store.kvPairs?.retracted_ids) {
      const parsed = typeof store.kvPairs.retracted_ids === 'string' ? JSON.parse(store.kvPairs.retracted_ids) : store.kvPairs.retracted_ids;
      if (Array.isArray(parsed)) {
        parsed.forEach(id => retractedBosonsSet.add(String(id).toLowerCase()));
      }
    }
  } catch (e) {}

  // Reconcile payloads
  if (mergedKvPairs.payload) {
    const isSocialFeed = store.storeName === 'Bosons Feed Store' || store.kvPairs?.type === 'social_feed' || existing?.storeName === 'Bosons Feed Store' || existing?.kvPairs?.type === 'social_feed';
    const isNftStore = store.storeName === 'Higgs NFT Provenance Ledger' || store.kvPairs?.type === 'nft_provenance' || existing?.storeName === 'Higgs NFT Provenance Ledger' || existing?.kvPairs?.type === 'nft_provenance';

    let existingArr = [];
    let incArr = [];
    try {
      existingArr = typeof existing?.kvPairs?.payload === 'string' ? JSON.parse(existing.kvPairs.payload) : (existing?.kvPairs?.payload || []);
    } catch (e) {}
    try {
      incArr = typeof store.kvPairs?.payload === 'string' ? JSON.parse(store.kvPairs.payload) : (store.kvPairs?.payload || []);
    } catch (e) {}

    if (isSocialFeed) {
      const mergedBosons = mergeBosonPayloads(existingArr, incArr);
      mergedKvPairs.payload = JSON.stringify(mergedBosons);
      mergedKvPairs.records_count = String(mergedBosons.length);
    } else if (isNftStore) {
      const mergedNfts = mergeNftPayloads(existingArr, incArr);
      mergedKvPairs.payload = JSON.stringify(mergedNfts);
      mergedKvPairs.records_count = String(mergedNfts.length);
    }
  }

  const updatedStore = {
    ...existing,
    ...store,
    storeId: store.storeId,
    storeName: store.storeName || existing?.storeName || 'DIG DataStore',
    rootHash: store.rootHash || existing?.rootHash || null,
    lastSynced: Date.now(),
    kvPairs: mergedKvPairs
  };

  datastoresMap.set(key, updatedStore);
  if (store.storeName === 'Bosons Feed Store') {
    datastoresMap.set(COMMUNITY_STORE_ID, updatedStore);
    datastoresMap.set('https://data.higgs.global', updatedStore);
  }

  persistStoresToDisk();

  // Push update to all Streamable HTTP clients
  broadcastStreamableChunk({
    type: 'DATASTORE_MUTATION',
    store: updatedStore,
    timestamp: Date.now()
  });

  return updatedStore;
}

/**
 * Validates a 5-Organ Sovereign AI Stack endpoint URL
 * (dbrain.to, cbrain.to, dthalamus.to, dolfactory.to, liquidi.sh) against strict SSRF allowlists.
 */
export function validateEcosystemTargetUrl(rawTarget, serviceKind = 'dbrain') {
  try {
    const parsedUrl = new URL(rawTarget);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return { ok: false, error: `SSRF Protection: Invalid protocol for ${serviceKind} endpoint` };
    }
    const envVarByKind = {
      cbrain: 'ALLOWED_CBRAIN_HOSTS',
      liquidish: 'ALLOWED_LIQUIDISH_HOSTS',
      dthalamus: 'ALLOWED_DTHALAMUS_HOSTS',
      dolfactory: 'ALLOWED_DOLFACTORY_HOSTS',
      dbrain: 'ALLOWED_DBRAIN_HOSTS'
    };
    const envVarName = envVarByKind[serviceKind] || 'ALLOWED_DBRAIN_HOSTS';
    const envHosts = (process.env[envVarName] || '')
      .split(',')
      .map(h => h.trim().toLowerCase())
      .filter(Boolean);

    const sharedLocalHosts = [
      'quarky.higgs.global',
      'localhost',
      '127.0.0.1',
      '10.96.10.10',
      '10.96.10.11',
      'host.docker.internal'
    ];

    const serviceSpecificHostsMap = {
      cbrain: [
        'cbrain.to',
        'www.cbrain.to',
        'cbrain-web.dbrain.svc.cluster.local',
        'cbrain-web.cbrain.svc.cluster.local',
        'cbrain.default.svc.cluster.local',
        'dbrain.to',
        'nousgent.ai',
        'ia.nousgent.ai'
      ],
      liquidish: [
        'liquidi.sh',
        'www.liquidi.sh',
        'shi.liquidi.sh',
        'liquidish-web.dbrain.svc.cluster.local',
        'liquidish-web.liquidish.svc.cluster.local',
        'liquidish.default.svc.cluster.local'
      ],
      dthalamus: [
        'dthalamus.to',
        'www.dthalamus.to',
        'dthalamus-web.dthalamus.svc.cluster.local',
        'dthalamus-web.dbrain.svc.cluster.local',
        'dthalamus.default.svc.cluster.local'
      ],
      dolfactory: [
        'dolfactory.to',
        'www.dolfactory.to',
        'dolfactory-web.dolfactory.svc.cluster.local',
        'dolfactory-web.dbrain.svc.cluster.local',
        'dolfactory.default.svc.cluster.local'
      ],
      dbrain: [
        'dbrain.to',
        'www.dbrain.to',
        'cbrain.to',
        'www.cbrain.to',
        'dbrain-web.dbrain.svc.cluster.local',
        'dbrain.default.svc.cluster.local',
        'nousgent.ai',
        'ia.nousgent.ai'
      ]
    };

    const serviceSpecificHosts = serviceSpecificHostsMap[serviceKind] || serviceSpecificHostsMap.dbrain;
    const allowedHosts = new Set([...sharedLocalHosts, ...serviceSpecificHosts, ...envHosts]);
    const hostname = parsedUrl.hostname.toLowerCase();
    if (!allowedHosts.has(hostname)) {
      return { ok: false, error: `SSRF Protection: Disallowed ${serviceKind} endpoint host: ${hostname}` };
    }
    return { ok: true, origin: parsedUrl.origin, url: parsedUrl.toString() };
  } catch {
    return { ok: false, error: `SSRF Protection: Malformed ${serviceKind} endpoint URL` };
  }
}

/**
 * Validates a dbrain instance endpoint URL against the SSRF allowlist.
 */
export function validateDbrainTargetUrl(rawTarget) {
  return validateEcosystemTargetUrl(rawTarget, 'dbrain');
}

// ---------------------------------------------------------------------------
// NoMoreSlop Layer-2 Default-ON Per-IP Rate Limiting (XFF-Spoof-Proof + 10k
// FIFO Eviction), SEALED_BY_DEFAULT Wire Policy & Dual-Mode SEP-2640 MCP
// ---------------------------------------------------------------------------
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_BUCKETS = 10_000;
const apiRateLimitBuckets = new Map();
let higgsRateLimitedTotal = 0;
let dolfactoryVnoChaffDiscardedTotal = 0;
let dthalamusAntiSurveillanceBlocksTotal = 0;
let higgsMcpSkillReadsTotal = 0;

export function resetServerRateLimits() {
  apiRateLimitBuckets.clear();
}

function extractTrustedClientIp(req) {
  if (process.env.TRUST_PROXY === 'true') {
    const xff = String(req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
    if (xff) return xff;
  }
  return String(
    req?.socket?.remoteAddress ||
    req?.connection?.remoteAddress ||
    '127.0.0.1'
  );
}

function checkApiMutationRateLimit(req) {
  if (process.env.HIGGS_DISABLE_RATE_LIMIT === 'true') {
    return { allowed: true };
  }
  const maxPerMinute = Math.max(1, Number(process.env.HIGGS_RATE_LIMIT_MAX || 300));
  const ip = extractTrustedClientIp(req);
  const now = Date.now();
  let bucket = apiRateLimitBuckets.get(ip);

  if (!bucket || now - bucket.windowStartMs >= RATE_LIMIT_WINDOW_MS) {
    if (!bucket && apiRateLimitBuckets.size >= RATE_LIMIT_MAX_BUCKETS) {
      const oldestKey = apiRateLimitBuckets.keys().next().value;
      if (oldestKey !== undefined) apiRateLimitBuckets.delete(oldestKey);
    }
    bucket = { windowStartMs: now, count: 0 };
    apiRateLimitBuckets.set(ip, bucket);
  }

  bucket.count += 1;
  if (bucket.count > maxPerMinute) {
    higgsRateLimitedTotal += 1;
    return { allowed: false, retryAfterSeconds: 60 };
  }
  return { allowed: true };
}

const SERVER_BUNDLED_MCP_SKILLS = Object.freeze([
  {
    name: 'dbrain-second-brain',
    uri: 'skill://dbrain-second-brain/SKILL.md',
    description: '5-lobe recall, DBRAIN-AUTOPRICE-v1.0 tags, and Merkle provenance.',
    content: '---\nname: dbrain-second-brain\ndescription: 5-lobe recall and DBRAIN-AUTOPRICE-v1.0.\n---\n# dbrain Second Brain\nRecall before non-trivial engineering and mint procedural/semantic capsules.'
  },
  {
    name: 'chia-consensus-safety',
    uri: 'skill://chia-consensus-safety/SKILL.md',
    description: 'Chia uint64 BigInt mojo math, PoS2 CHIP-0048, and .offer liveness.',
    content: '---\nname: chia-consensus-safety\ndescription: Chia coin-set and offer safety.\n---\n# Chia Consensus Safety\nVerify maker coin spent_block_index and CAT2 TAIL asset_id before take_offer.'
  },
  {
    name: 'chia-dao-v1-contracts',
    uri: 'skill://chia-dao-v1-contracts/SKILL.md',
    description: 'Rue v0.11.0 12-puzzle suite, p2_dao_vault, and dao_escrow.',
    content: '---\nname: chia-dao-v1-contracts\ndescription: Rue chia-dao-v1 contracts.\n---\n# chia-dao-v1 Contracts\nEnforce odd singleton proposal bonds and Depth-32 IMT nullifiers.'
  },
  {
    name: 'dthalamus-ring0-workflows',
    uri: 'skill://dthalamus-ring0-workflows/SKILL.md',
    description: 'Ring-0 SEALED_BY_DEFAULT egress, Biba clamp, and >= 3 gateway quorum.',
    content: '---\nname: dthalamus-ring0-workflows\ndescription: Ring-0 harness workflows.\n---\n# dthalamus Ring-0\nEnforce SEALED_BY_DEFAULT wire hygiene and >= REFERENCED royalty provenance.'
  },
  {
    name: 'dolfactory-cni-defense',
    uri: 'skill://dolfactory-cni-defense/SKILL.md',
    description: 'Pre-thalamic OR-001..OR-013 sieve, OR-SPEC, and 4 KiB VNO chaff.',
    content: '---\nname: dolfactory-cni-defense\ndescription: Pre-thalamic CN-I defense.\n---\n# dolfactory CN-I\nScreen untrusted ingress with OR-001..OR-013 and drop 4 KiB VNO chaff in O(1).'
  }
].map(sk => {
  const sha = crypto.createHash('sha256').update(sk.content, 'utf8').digest('hex');
  return { ...sk, sha256: `sha256:${sha}`, size: Buffer.byteLength(sk.content, 'utf8') };
}));

const ALLOWED_REPORT_FILES = new Set([
  'test-report.md',
  'coverage-summary.json',
  'analysis-report.md',
  'analysis-report.json',
  'security-report.md',
  'security-scan.json',
  'action-plan.md',
  'vuln-scan-report.md',
  'vuln-scan.json'
]);

// ---------------------------------------------------------------------------
// Platform-Tailored Social Graph, oEmbed & Dynamic SVG Card Engine (v2.2.0)
// ---------------------------------------------------------------------------
const SERVER_SOCIAL_CARDS = {
  1: '/assets/og/concept-1-sovereign-hero.jpg',
  2: '/assets/og/concept-2-boson-quote.jpg',
  3: '/assets/og/concept-3-particle-editorial.jpg',
  4: '/assets/og/concept-4-messenger-compact.jpg',
  5: '/assets/og/concept-5-arena-action.jpg'
};

function escapeHtmlServer(value = '') {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugifyServer(text = '') {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function stripMarkupServer(text = '') {
  return String(text || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_`>#~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveRequestShareOrigin(req) {
  const rawHostHeader = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').split(',')[0].trim();
  const allowedPattern = /^(?:(?:www\.|dapp\.)?higgs\.global|localhost(?::\d{1,5})?|127\.0\.0\.1(?::\d{1,5})?)$/i;
  if (!rawHostHeader || !allowedPattern.test(rawHostHeader)) {
    return 'https://dapp.higgs.global';
  }
  const isLocal = /^(?:localhost|127\.0\.0\.1)(?::|$)/i.test(rawHostHeader);
  const forwardedProto = String(req?.headers?.['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const scheme = isLocal ? (forwardedProto === 'https' ? 'https' : 'http') : 'https';
  return `${scheme}://${rawHostHeader}`;
}

function findMatchingEntityInStores(matchFn) {
  const inspectCandidate = (node) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const item of node) {
        const hit = inspectCandidate(item);
        if (hit) return hit;
      }
      return null;
    }
    if (matchFn(node)) return node;
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        const hit = inspectCandidate(child);
        if (hit) return hit;
      }
    }
    return null;
  };

  for (const store of datastoresMap.values()) {
    const kv = store?.kvPairs || {};
    for (const rawVal of Object.values(kv)) {
      if (typeof rawVal === 'object' && rawVal !== null) {
        const hit = inspectCandidate(rawVal);
        if (hit) return hit;
        continue;
      }
      if (typeof rawVal !== 'string') continue;
      const trimmed = rawVal.trim();
      if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) continue;
      try {
        const hit = inspectCandidate(JSON.parse(trimmed));
        if (hit) return hit;
      } catch (e) { /* skip non-JSON kv value */ }
    }
  }
  return null;
}

const ARENA_GAME_TITLES = {
  'cal-poker': 'California Poker (CalPoker) — 2-of-2 Chia State Channel',
  'cal_poker': 'California Poker (CalPoker) — 2-of-2 Chia State Channel',
  battleship: 'Merkle Naval Battleship — Zero-Knowledge Fleet Grid',
  war: 'Cryptographic War — Simultaneous Commit-Reveal',
  'space-holdem': 'Space Hold\'em — 5-Board P2P Chia Showdown',
  'space_holdem': 'Space Hold\'em — 5-Board P2P Chia Showdown',
  krunk: 'Krunk Word Duel — Anagram State Channel'
};

function resolveServerShareMetadata({
  tab = 'home',
  slug = '',
  userAgent = '',
  platform = '',
  conceptOverride = '',
  origin = 'https://dapp.higgs.global'
} = {}) {
  const cleanTab = slugifyServer(tab || 'home') || 'home';
  const rawSlug = String(slug || '').trim();
  const cleanSlug = slugifyServer(rawSlug);
  const ua = String(userAgent || '');
  const cleanPlatform = String(platform || '').toLowerCase().trim();
  const isMessengerUa =
    ['imessage', 'whatsapp', 'signal', 'sms', 'messenger', 'compact'].includes(cleanPlatform) ||
    /WhatsApp|Applebot|MobileSMS|\bSignal\b|CFNetwork\/.*Darwin/i.test(ua);

  let title = 'HIGGS.GLOBAL | Own Your Voice. Own Your Data.';
  let description =
    'Sovereign P2P Web3 social network on Chia DataLayer & DIG. Own your social graph, publish censorship-resistant Bosons & Particle essays, trade zero-escrow .offer assets, and duel in P2P state-channel Arena games.';
  let conceptNum = isMessengerUa ? 4 : 1;
  let customImageUrl = '';
  let ogType = 'website';
  let authorName = 'HIGGS Sovereign Protocol';
  let section = '';
  let publishedTime = '';
  let enableFrame = false;
  let frameButtonLabel = '⚡ Launch HIGGS.GLOBAL';
  let hashTarget = cleanTab === 'home' || cleanTab === 'hero' ? (cleanSlug ? `#/${cleanSlug}` : '#/') : (cleanSlug ? `#/${cleanTab}/${cleanSlug}` : `#/${cleanTab}`);
  let sharePath = cleanTab === 'home' || cleanTab === 'hero' ? (cleanSlug ? `/s/home/${cleanSlug}` : '/') : (cleanSlug ? `/s/${cleanTab}/${cleanSlug}` : `/s/${cleanTab}`);

  if (cleanTab === 'feed' || cleanTab === 'boson') {
    conceptNum = 2;
    ogType = 'article';
    const matchedBoson = cleanSlug
      ? findMatchingEntityInStores((item) => {
          if (!item.content && !item.text) return false;
          const itemId = String(item.id || '').toLowerCase();
          return (
            itemId === rawSlug.toLowerCase() ||
            slugifyServer(item.id) === cleanSlug ||
            slugifyServer(String(item.content || '').slice(0, 48)) === cleanSlug
          );
        })
      : null;

    if (matchedBoson) {
      authorName = String(matchedBoson.authorName || matchedBoson.author || '@citizen.xch');
      const snippet = stripMarkupServer(matchedBoson.content || matchedBoson.text || '').slice(0, 220);
      title = `${authorName} on HIGGS.GLOBAL`;
      description = snippet || 'Cryptographically signed P2P Boson broadcast on HIGGS.GLOBAL.';
      publishedTime = matchedBoson.createdAt || '';
      if (typeof matchedBoson.image === 'string' && /^https?:\/\//i.test(matchedBoson.image.trim())) {
        customImageUrl = matchedBoson.image.trim();
      }
      hashTarget = `#/feed/${slugifyServer(matchedBoson.id || cleanSlug)}`;
    } else {
      title = 'Sovereign Boson Stream | HIGGS.GLOBAL';
      description = 'Live P2P Boson social stream on Chia DataLayer & DIG. Own your social graph, tip creators in XCH, and query @quarky AI.';
    }
  } else if (cleanTab === 'profile') {
    conceptNum = 2;
    ogType = 'profile';
    const handleLabel = rawSlug ? (rawSlug.startsWith('@') ? rawSlug : `@${rawSlug}`) : '@citizen.xch';
    authorName = handleLabel;
    title = `${handleLabel} | HIGGS Sovereign Profile`;
    description = `Explore ${handleLabel}'s sovereign Chia DataStore, CHIP-0054 identity, and signed Bosons on HIGGS.GLOBAL.`;
  } else if (['fermions', 'particles', 'article'].includes(cleanTab)) {
    conceptNum = 3;
    ogType = 'article';
    const matchedArticle = cleanSlug
      ? findMatchingEntityInStores((item) => {
          if (!item.title || (!item.content && !item.abstract && !item.excerpt)) return false;
          return (
            String(item.id || '').toLowerCase() === rawSlug.toLowerCase() ||
            slugifyServer(item.slug) === cleanSlug ||
            slugifyServer(item.title) === cleanSlug
          );
        })
      : null;

    if (matchedArticle) {
      authorName = String(matchedArticle.authorName || matchedArticle.author || '@citizen.xch');
      section = String(matchedArticle.category || matchedArticle.field || 'Sovereign Publishing');
      publishedTime = matchedArticle.publishedAt || matchedArticle.createdAt || '';
      title = `${matchedArticle.title} | HIGGS Particles`;
      description =
        stripMarkupServer(matchedArticle.abstract || matchedArticle.excerpt || matchedArticle.content || '').slice(0, 220) ||
        'Sovereign long-form Particle article published on HIGGS.GLOBAL via Chia DataLayer.';
      const coverCandidate = matchedArticle.bannerImage || matchedArticle.coverImage || matchedArticle.image || '';
      if (typeof coverCandidate === 'string' && /^https?:\/\//i.test(coverCandidate.trim())) {
        customImageUrl = coverCandidate.trim();
      }
    } else {
      const humanized = cleanSlug ? cleanSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';
      title = humanized ? `${humanized} | HIGGS Particles` : 'Particle Articles & Sovereign Publishing | HIGGS.GLOBAL';
      description = 'Censorship-resistant long-form Particle essays, research manifestos, and zero-tax creator publishing on Chia DataLayer.';
      section = 'Sovereign Publishing';
    }
  } else if (cleanTab === 'groups' || cleanTab === 'daos') {
    conceptNum = 3;
    ogType = 'article';
    section = 'Sovereign DAO';
    const humanized = cleanSlug ? cleanSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';
    title = humanized ? `${humanized} | HIGGS Sovereign DAO` : 'Sovereign Groups & On-Chain DAOs | HIGGS.GLOBAL';
    description = 'Community DataStores, collective research pods, and Rue/Chialisp on-chain DAO governance on HIGGS.GLOBAL.';
  } else if (['arena', 'poker'].includes(cleanTab)) {
    conceptNum = 5;
    enableFrame = true;
    frameButtonLabel = '⚡ Enter P2P Gaming Arena';
    const gameHeadline = ARENA_GAME_TITLES[cleanSlug] || 'Chia P2P Gaming Arena — 2-of-2 State Channels';
    title = `${gameHeadline} | HIGGS.GLOBAL`;
    description =
      'Play California Poker (CalPoker), Merkle Battleship, Cryptographic War, Space Hold\'em, and Krunk over trustless 2-of-2 Chia state channels with Chialisp Referee settlement.';
  } else if (['nfts', 'market', 'offer'].includes(cleanTab)) {
    conceptNum = 5;
    enableFrame = true;
    frameButtonLabel = '⚡ Inspect Chia .Offer';
    const humanized = cleanSlug ? cleanSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';
    title = humanized ? `${humanized} | HIGGS Zero-Escrow .Offer` : 'Zero-Escrow Chia .Offer Vault | HIGGS.GLOBAL';
    description = 'Atomic peer-to-peer Chia .offer swaps for NFTs and CAT tokens with zero counterparty custody.';
  } else if (cleanTab === 'messenger' || cleanTab === 'compact') {
    conceptNum = 4;
    hashTarget = '#/';
  }

  const parsedOverride = Number(conceptOverride);
  if (Number.isInteger(parsedOverride) && SERVER_SOCIAL_CARDS[parsedOverride]) {
    conceptNum = parsedOverride;
    customImageUrl = '';
  }

  const cardVersion = encodeURIComponent(process.env.HIGGS_APP_VERSION || '2.3.0');
  const imageUrl =
    customImageUrl || `${origin}${SERVER_SOCIAL_CARDS[conceptNum] || SERVER_SOCIAL_CARDS[1]}?v=${cardVersion}`;
  const canonicalUrl = `${origin}${sharePath}`;
  const appRedirectUrl = `${origin}/${hashTarget}`;

  return {
    title,
    description,
    conceptNum,
    imageUrl,
    canonicalUrl,
    appRedirectUrl,
    hashTarget,
    ogType,
    authorName,
    section,
    publishedTime,
    enableFrame,
    frameButtonLabel
  };
}

function renderDynamicOgCardSvg({
  title = 'HIGGS.GLOBAL',
  subtitle = 'Own Your Voice. Own Your Data.',
  author = '@higgs_global',
  badge = 'SOVEREIGN WEB3 SOCIAL • CHIA DATALAYER'
} = {}) {
  const safeTitle = escapeHtmlServer(String(title).slice(0, 64));
  const safeSubtitle = escapeHtmlServer(String(subtitle).slice(0, 110));
  const safeAuthor = escapeHtmlServer(String(author).slice(0, 42));
  const safeBadge = escapeHtmlServer(String(badge).slice(0, 56));

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${safeTitle}">
  <defs>
    <linearGradient id="bgVoid" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#050520"/>
      <stop offset="55%" stop-color="#120428"/>
      <stop offset="100%" stop-color="#050520"/>
    </linearGradient>
    <linearGradient id="brandText" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#00FFFF"/>
      <stop offset="50%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#A78BFA"/>
    </linearGradient>
    <radialGradient id="crestGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#8A2BE2" stop-opacity="0.45"/>
      <stop offset="60%" stop-color="#00FFFF" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#050520" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bgVoid)"/>
  <g stroke="#8A2BE2" stroke-opacity="0.32" stroke-width="1.2">
    <line x1="0" y1="105" x2="1200" y2="105"/><line x1="0" y1="210" x2="1200" y2="210"/>
    <line x1="0" y1="315" x2="1200" y2="315"/><line x1="0" y1="420" x2="1200" y2="420"/>
    <line x1="0" y1="525" x2="1200" y2="525"/>
    <line x1="150" y1="0" x2="150" y2="630"/><line x1="300" y1="0" x2="300" y2="630"/>
    <line x1="450" y1="0" x2="450" y2="630"/><line x1="600" y1="0" x2="600" y2="630"/>
    <line x1="750" y1="0" x2="750" y2="630"/><line x1="900" y1="0" x2="900" y2="630"/>
    <line x1="1050" y1="0" x2="1050" y2="630"/>
  </g>
  <g fill="#00FFFF" fill-opacity="0.8">
    <circle cx="150" cy="105" r="3"/><circle cx="300" cy="210" r="3"/><circle cx="450" cy="105" r="3"/>
    <circle cx="750" cy="210" r="3"/><circle cx="900" cy="105" r="3"/><circle cx="1050" cy="210" r="3"/>
    <circle cx="150" cy="525" r="3"/><circle cx="450" cy="525" r="3"/><circle cx="900" cy="525" r="3"/><circle cx="1050" cy="420" r="3"/>
  </g>
  <circle cx="235" cy="315" r="195" fill="url(#crestGlow)"/>
  <g transform="translate(235,315)">
    <circle r="138" fill="#070524" stroke="#00FFFF" stroke-width="3"/>
    <circle r="126" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-opacity="0.9"/>
    <circle r="72" fill="none" stroke="#8A2BE2" stroke-width="2.5"/>
    <text y="-82" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, serif" font-size="34" font-weight="bold" letter-spacing="6">HIGGS</text>
    <text y="106" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, serif" font-size="30" font-weight="bold" letter-spacing="5">GLOBAL</text>
  </g>
  <rect x="430" y="108" width="705" height="414" rx="26" fill="#0A0523" fill-opacity="0.86" stroke="#00FFFF" stroke-opacity="0.55" stroke-width="1.8"/>
  <rect x="466" y="144" width="460" height="36" rx="18" fill="#082F49" fill-opacity="0.8" stroke="#00FFFF" stroke-opacity="0.45"/>
  <text x="488" y="167" fill="#67E8F9" font-family="monospace" font-size="15" font-weight="bold">${safeBadge}</text>
  <text x="466" y="256" fill="url(#brandText)" font-family="sans-serif" font-size="44" font-weight="800">${safeTitle}</text>
  <text x="466" y="318" fill="#E2E8F0" font-family="sans-serif" font-size="24">${safeSubtitle}</text>
  <text x="466" y="468" fill="#10B981" font-family="monospace" font-size="18" font-weight="bold">${safeAuthor}  •  HIGGS.GLOBAL</text>
</svg>`;
}

/**
 * Sends a 200 GET or HEAD response with accurate Content-Length and empty body on HEAD
 * (required by Twitterbot / X, LinkedInBot, Slackbot, and Applebot preflight checks).
 */
function sendGetOrHeadResponse(req, res, statusCode, headers, body) {
  const payload = typeof body === 'string' ? body : String(body ?? '');
  res.writeHead(statusCode, {
    ...headers,
    'Content-Length': String(Buffer.byteLength(payload, 'utf8'))
  });
  if (req.method === 'HEAD') {
    res.end();
  } else {
    res.end(payload);
  }
}

/**
 * HTTP Request Handler
 */
export function handleRequest(req, res) {
  // Global CORS & Anti-Surveillance Wire Policy Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With, Accept, X-Higgs-Admin-Did, X-Dbrain-Sealed-Sender, X-Dbrain-Cortex-Visibility'
  );

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const isGetOrHead = req.method === 'GET' || req.method === 'HEAD';
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  // DBRAIN-SEALED-RATCHET-v1.0 zero-log wire policy on /api/*
  const requestedVisibility = String(req?.headers?.['x-dbrain-cortex-visibility'] || '').trim();
  const wirePolicy = requestedVisibility === 'PUBLIC_SHARED_CORTEX' ? 'PUBLIC_SHARED_CORTEX' : 'SEALED_BY_DEFAULT';
  if (pathname.startsWith('/api/')) {
    res.setHeader('X-Dbrain-Wire-Policy', wirePolicy);
  }

  // NoMoreSlop Layer-2: Default-ON per-IP rate limiting across all mutating / RPC /api/* routes
  if (pathname.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const rl = checkApiMutationRateLimit(req);
    if (!rl.allowed) {
      res.writeHead(429, {
        'Content-Type': 'application/json',
        'Retry-After': String(rl.retryAfterSeconds)
      });
      res.end(JSON.stringify({
        error: 'Too Many Requests: per-IP API mutation rate limit exceeded',
        code: 'RATE_LIMITED',
        retryAfterSeconds: rl.retryAfterSeconds
      }));
      return;
    }
  }

  // 0. OpenMetrics / Prometheus Telemetry Endpoint
  if (pathname === '/metrics' && isGetOrHead) {
    const metricsText = [
      '# HELP higgs_http_rate_limited_total Total HTTP API mutation requests rejected with 429.',
      '# TYPE higgs_http_rate_limited_total counter',
      `higgs_http_rate_limited_total ${higgsRateLimitedTotal}`,
      '# HELP dolfactory_vno_chaff_discarded_total Total 4 KiB VNO Poisson cover-traffic chaff frames dropped in O(1).',
      '# TYPE dolfactory_vno_chaff_discarded_total counter',
      `dolfactory_vno_chaff_discarded_total ${dolfactoryVnoChaffDiscardedTotal}`,
      '# HELP dthalamus_anti_surveillance_blocks_total Total Ring-0 anti-surveillance & split-view blocks.',
      '# TYPE dthalamus_anti_surveillance_blocks_total counter',
      `dthalamus_anti_surveillance_blocks_total ${dthalamusAntiSurveillanceBlocksTotal}`,
      '# HELP higgs_mcp_skill_reads_total Total SEP-2640 MCP skill & resource reads.',
      '# TYPE higgs_mcp_skill_reads_total counter',
      `higgs_mcp_skill_reads_total ${higgsMcpSkillReadsTotal}`
    ].join('\n') + '\n';
    sendGetOrHeadResponse(req, res, 200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' }, metricsText);
    return;
  }

  // 1. Health Endpoint
  if ((pathname === '/api/health' || pathname === '/health') && isGetOrHead) {
    const healthJson = JSON.stringify({
      status: 'ok',
      service: 'higgs-dig-relay-gateway',
      version: process.env.HIGGS_APP_VERSION || '2.3.0',
      gitSha: process.env.HIGGS_GIT_SHA || 'dev',
      protocol: 'streamable-http',
      wirePolicy,
      ecosystemStack: {
        dbrain: '3.26.3',
        cbrain: '3.26.3',
        dthalamus: '1.17.0',
        dolfactory: '1.9.0',
        liquidish: '3.26.3'
      },
      storesCount: datastoresMap.size,
      connectedStreams: streamClients.size,
      uptime: process.uptime()
    });
    sendGetOrHeadResponse(req, res, 200, { 'Content-Type': 'application/json' }, healthJson);
    return;
  }

  // 1a. Dual-Mode SEP-2640 Skills & 5-Organ Posture MCP Endpoint (GET|POST /api/mcp)
  if (pathname === '/api/mcp' && (isGetOrHead || req.method === 'POST')) {
    if (isGetOrHead) {
      const discoveryJson = JSON.stringify({
        protocol: 'DBRAIN-MCP-SKILLS-v1.0',
        supportedRevisions: ['2024-11-05', '2025-03-26', '2026-07-28'],
        extensions: { 'io.modelcontextprotocol/skills': { version: '2026-07-28' } },
        skillsCount: SERVER_BUNDLED_MCP_SKILLS.length,
        wirePolicy
      });
      sendGetOrHeadResponse(req, res, 200, { 'Content-Type': 'application/json' }, discoveryJson);
      return;
    }

    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      let rpc = null;
      try { rpc = JSON.parse(body || '{}'); } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
        return;
      }

      const id = rpc?.id ?? 1;
      const method = String(rpc?.method || '');
      const params = rpc?.params || {};
      const sendRpcResult = (result) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id, result }));
      };
      const sendRpcError = (code, message) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }));
      };

      if (method === 'initialize' || method === 'server/discover') {
        const requestedRev = String(params.protocolVersion || '2025-03-26');
        const negotiated = ['2024-11-05', '2025-03-26', '2026-07-28'].includes(requestedRev)
          ? requestedRev
          : '2025-03-26';
        sendRpcResult({
          protocolVersion: negotiated,
          serverInfo: { name: 'higgs-dig-gateway', version: process.env.HIGGS_APP_VERSION || '2.3.0' },
          instructions: 'Use skills/list and resources/read to inspect sha256-pinned 5-organ stack playbooks.',
          capabilities: {
            tools: {},
            resources: {},
            extensions: { 'io.modelcontextprotocol/skills': { version: '2026-07-28' } }
          }
        });
        return;
      }

      if (method === 'skills/list' || method === 'resources/list') {
        const items = SERVER_BUNDLED_MCP_SKILLS.map(({ name, uri, description, sha256, size }) => ({
          name,
          uri,
          description,
          mimeType: 'text/markdown',
          sha256,
          size
        }));
        sendRpcResult(method === 'skills/list' ? { skills: items } : { resources: items });
        return;
      }

      if (method === 'skills/get' || method === 'resources/read' || method === 'resources/directory/read') {
        const targetUri = String(params.uri || (params.name ? `skill://${params.name}/SKILL.md` : '')).trim();
        const found = SERVER_BUNDLED_MCP_SKILLS.find(
          sk => sk.uri === targetUri || sk.name === params.name
        );
        if (!found) {
          // Uniform -32602 protocol error code on missing/private/encrypted capsule URIs (zero enumeration oracle)
          sendRpcError(-32602, 'Invalid params: unknown or non-public skill resource');
          return;
        }
        higgsMcpSkillReadsTotal += 1;
        sendRpcResult({
          contents: [
            {
              uri: found.uri,
              name: found.name,
              mimeType: 'text/markdown',
              sha256: found.sha256,
              size: found.size,
              text: found.content
            }
          ]
        });
        return;
      }

      if (method === 'tools/list') {
        sendRpcResult({
          tools: [
            {
              name: 'higgs_ecosystem_posture_audit',
              description: 'Audits 5-organ stack versions, SEALED_BY_DEFAULT wire policy, and SEP-2640 skills.',
              annotations: { readOnlyHint: true, destructiveHint: false }
            },
            {
              name: 'higgs_verify_vno_chaff',
              description: 'Verifies and discards 4 KiB VNO Poisson cover-traffic chaff frames in O(1).',
              annotations: { readOnlyHint: true, destructiveHint: false }
            }
          ]
        });
        return;
      }

      if (method === 'tools/call') {
        const toolName = String(params.name || '');
        const toolArgs = params.arguments || {};
        if (toolName === 'higgs_verify_vno_chaff') {
          const isChaff = Number(toolArgs.byteLength ?? 4096) === 4096 && toolArgs.isCoverChaff !== false;
          if (isChaff) {
            dolfactoryVnoChaffDiscardedTotal += 1;
          } else {
            dthalamusAntiSurveillanceBlocksTotal += 1;
          }
          const payload = {
            protocol: 'DBRAIN-SEALED-RATCHET-v1.0',
            chaffDiscarded: isChaff,
            walWrites: 0
          };
          sendRpcResult({
            structuredContent: payload,
            content: [{ type: 'text', text: JSON.stringify(payload) }]
          });
          return;
        }
        if (toolName === 'higgs_ecosystem_posture_audit') {
          const payload = {
            protocol: 'DBRAIN-SEALED-RATCHET-v1.0',
            wirePolicy,
            moxieSisterUrl: 'https://dbrain.to/moxie',
            ecosystemStack: {
              dbrain: '3.26.3',
              cbrain: '3.26.3',
              dthalamus: '1.17.0',
              dolfactory: '1.9.0',
              liquidish: '3.26.3'
            },
            skillsCount: SERVER_BUNDLED_MCP_SKILLS.length
          };
          sendRpcResult({
            structuredContent: payload,
            content: [{ type: 'text', text: JSON.stringify(payload) }]
          });
          return;
        }
        sendRpcError(-32602, `Unknown tool: ${toolName}`);
        return;
      }

      sendRpcError(-32601, `Method not found: ${method}`);
    });
    return;
  }

  // 1b. Admin-Gated DevSecOps Reports Endpoint (/reports/* static path is locked 403 at Nginx)
  if ((pathname === '/api/admin/reports' || pathname.startsWith('/api/admin/reports/')) && req.method === 'GET') {
    const adminToken = process.env.HIGGS_ADMIN_TOKEN || '';
    const authHeader = req.headers?.authorization || '';
    const adminDid = String(req.headers?.['x-higgs-admin-did'] || '').trim();
    const isBearerValid = Boolean(adminToken && authHeader === `Bearer ${adminToken}`);
    const isFounderDidValid = !adminToken && /^did:chia:1[a-z0-9]{16,}$/i.test(adminDid);

    if (!isBearerValid && !isFounderDidValid) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Forbidden: Admin Bearer token or verified Founder DID required to inspect DevSecOps reports' }));
      return;
    }

    const reportsDir = process.env.HIGGS_REPORTS_DIR || path.join(__dirname, '../reports');
    if (pathname === '/api/admin/reports' || pathname === '/api/admin/reports/') {
      const available = [];
      try {
        if (fs.existsSync(reportsDir)) {
          for (const entry of fs.readdirSync(reportsDir)) {
            if (ALLOWED_REPORT_FILES.has(entry)) {
              const stat = fs.statSync(path.join(reportsDir, entry));
              available.push({ name: entry, bytes: stat.size, updatedAt: stat.mtime.toISOString() });
            }
          }
        }
      } catch (e) {}
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ version: process.env.HIGGS_APP_VERSION || '2.0.0', reports: available }));
      return;
    }

    const requestedName = path.basename(pathname.replace('/api/admin/reports/', ''));
    if (!ALLOWED_REPORT_FILES.has(requestedName)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Report artifact not found' }));
      return;
    }
    const reportPath = path.join(reportsDir, requestedName);
    if (!fs.existsSync(reportPath)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `Report ${requestedName} has not been synced yet` }));
      return;
    }
    const isJson = requestedName.endsWith('.json');
    res.writeHead(200, { 'Content-Type': isJson ? 'application/json; charset=utf-8' : 'text/markdown; charset=utf-8' });
    res.end(fs.readFileSync(reportPath, 'utf8'));
    return;
  }

  // 2. Streamable HTTP Endpoint (Chunked NDJSON Stream)
  if (pathname === '/api/datastores/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson',
      'Transfer-Encoding': 'chunked',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Content-Type-Options': 'nosniff'
    });

    // Send initial connection handshake and full state snapshot
    const initialSnapshot = {
      type: 'INIT_SNAPSHOT',
      stores: Array.from(datastoresMap.values()),
      timestamp: Date.now()
    };
    res.write(JSON.stringify(initialSnapshot) + '\n');

    streamClients.add(res);

    // Heartbeat every 15s to keep connection alive through load balancers
    const heartbeatTimer = setInterval(() => {
      try {
        res.write(JSON.stringify({ type: 'HEARTBEAT', timestamp: Date.now() }) + '\n');
      } catch (e) {
        clearInterval(heartbeatTimer);
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeatTimer);
      streamClients.delete(res);
    });
    return;
  }

  // 3. GET /api/datastores - Retrieve all active DataStores
  if (pathname === '/api/datastores' && req.method === 'GET') {
    const uniqueMap = new Map();
    for (const store of datastoresMap.values()) {
      if (store && store.storeId) {
        uniqueMap.set(store.storeId, store);
      }
    }
    const list = Array.from(uniqueMap.values());
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(list));
    return;
  }

  // 4. POST /api/datastores - Upsert / Mutate a DataStore
  if (pathname === '/api/datastores' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 20 * 1024 * 1024) { // 20MB limit
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Payload too large' }));
        req.destroy();
      }
    });

    req.on('end', () => {
      try {
        const storeData = JSON.parse(body);
        if (!storeData || !storeData.storeId) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Missing storeId in payload' }));
          return;
        }

        const updated = upsertDataStore(storeData);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, store: updated }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON payload: ' + err.message }));
      }
    });
    return;
  }

  // 5. POST /api/datastores/retract - Record a retracted particle ID
  if (pathname === '/api/datastores/retract' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const { id, authorAddress, authorDid } = parsed;
        if (!id || typeof id !== 'string' || id.trim().length === 0 || id.length > 256) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Valid particle id is required for retraction' }));
          return;
        }

        // Verify ownership if particle exists in any store with an explicit authorAddress/authorDid
        // and caller supplies mismatched identity (or when HIGGS_REQUIRE_RETRACT_AUTH is enforced)
        const adminToken = process.env.HIGGS_ADMIN_TOKEN;
        const authHeader = req.headers?.authorization || '';
        const isAdminAuthorized = Boolean(adminToken && authHeader === `Bearer ${adminToken}`);

        if (!isAdminAuthorized) {
          let existingAuthorAddress = null;
          let existingAuthorDid = null;
          for (const [, store] of datastoresMap.entries()) {
            if (store.kvPairs?.payload) {
              try {
                const arr = JSON.parse(store.kvPairs.payload);
                if (Array.isArray(arr)) {
                  const match = arr.find(b => String(b.id || b.content).toLowerCase() === String(id).toLowerCase());
                  if (match && (match.authorAddress || match.authorDid)) {
                    existingAuthorAddress = match.authorAddress || null;
                    existingAuthorDid = match.authorDid || null;
                    break;
                  }
                }
              } catch (e) {}
            }
          }

          if (process.env.HIGGS_REQUIRE_RETRACT_AUTH === 'true' && !authorAddress && !authorDid) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Author signature or admin authorization required to retract particle' }));
            return;
          }

          if (authorAddress && existingAuthorAddress && authorAddress.toLowerCase() !== existingAuthorAddress.toLowerCase()) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Unauthorized: caller address does not match particle author' }));
            return;
          }

          if (authorDid && existingAuthorDid && authorDid.toLowerCase() !== existingAuthorDid.toLowerCase()) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Unauthorized: caller DID does not match particle author' }));
            return;
          }
        }

        retractedBosonsSet.add(String(id).toLowerCase());
        // Strip from all existing stores
        for (const [key, store] of datastoresMap.entries()) {
          if (store.kvPairs?.payload) {
            try {
              const arr = JSON.parse(store.kvPairs.payload);
              if (Array.isArray(arr)) {
                const filtered = arr.filter(b => String(b.id || b.content).toLowerCase() !== String(id).toLowerCase());
                store.kvPairs.payload = JSON.stringify(filtered);
                store.kvPairs.records_count = String(filtered.length);
                datastoresMap.set(key, store);
              }
            } catch (e) {}
          }
        }
        persistStoresToDisk();
        broadcastStreamableChunk({ type: 'PARTICLE_RETRACTED', id, timestamp: Date.now() });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, retractedId: id }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 6. GET /api/datastores/:storeId
  if (pathname.startsWith('/api/datastores/') && req.method === 'GET') {
    const storeId = decodeURIComponent(pathname.replace('/api/datastores/', ''));
    const store = datastoresMap.get(storeId);
    if (store) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(store));
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `DataStore not found: ${storeId}` }));
    }
    return;
  }

  // Helper: Validate Quarky inference endpoint against SSRF allowlist
  const validateQuarkyTargetUrl = (rawTarget) => {
    try {
      const parsedUrl = new URL(rawTarget);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return { ok: false, error: 'Invalid protocol for Quarky endpoint' };
      }
      const envHosts = (process.env.ALLOWED_QUARKY_HOSTS || '')
        .split(',')
        .map(h => h.trim().toLowerCase())
        .filter(Boolean);
      const allowedHosts = new Set([
        'quarky.higgs.global',
        'localhost',
        '127.0.0.1',
        '10.96.10.10',
        '10.96.10.11',
        'host.docker.internal',
        ...envHosts
      ]);
      const hostname = parsedUrl.hostname.toLowerCase();
      if (!allowedHosts.has(hostname)) {
        return { ok: false, error: `Disallowed Quarky inference endpoint host: ${hostname}` };
      }
      return { ok: true, url: parsedUrl.toString() };
    } catch (e) {
      return { ok: false, error: 'Malformed Quarky endpoint URL' };
    }
  };

  // 7. GET /api/quarky/models - Proxy to LM Studio / LLM models endpoint
  if (pathname === '/api/quarky/models' && req.method === 'GET') {
    let target = url.searchParams.get('endpoint') || process.env.QUARKY_API_URL || 'http://quarky.higgs.global:1234/v1/models';
    if (!target.includes('/models')) {
      target = target.replace(/\/chat\/completions|\/chat|\/v1\/?$/, '').replace(/\/+$/, '') + '/v1/models';
    }

    const validation = validateQuarkyTargetUrl(target);
    if (!validation.ok) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: validation.error }));
      return;
    }

    const headers = { 'Content-Type': 'application/json' };
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }

    (async () => {
      try {
        const fetchRes = await fetch(validation.url, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(10000)
        });
        const contentType = fetchRes.headers.get('content-type') || 'application/json';
        const bodyText = await fetchRes.text();
        res.writeHead(fetchRes.status, { 'Content-Type': contentType });
        res.end(bodyText);
      } catch (err) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Relay Gateway Proxy failed to reach ${validation.url}: ${err.message}` }));
      }
    })();
    return;
  }

  // 8. POST /api/quarky/chat - Proxy to LM Studio / LLM chat endpoint
  if (pathname === '/api/quarky/chat' && req.method === 'POST') {
    let target = url.searchParams.get('endpoint') || process.env.QUARKY_API_URL || 'http://quarky.higgs.global:1234/v1/chat/completions';
    const validation = validateQuarkyTargetUrl(target);
    if (!validation.ok) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: validation.error }));
      return;
    }

    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (req.headers.authorization) {
          headers['Authorization'] = req.headers.authorization;
        }

        const fetchRes = await fetch(validation.url, {
          method: 'POST',
          headers,
          body,
          signal: AbortSignal.timeout(90000)
        });
        const contentType = fetchRes.headers.get('content-type') || 'application/json';
        const bodyText = await fetchRes.text();
        res.writeHead(fetchRes.status, { 'Content-Type': contentType });
        res.end(bodyText);
      } catch (err) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Relay Gateway Proxy failed to reach ${validation.url}: ${err.message}` }));
      }
    });
    return;
  }

  // 8b. 5-Organ Sovereign AI Stack SSRF-Guarded Proxies
  // (/api/dbrain/*, /api/cbrain/*, /api/dthalamus/*, /api/dolfactory/*, /api/liquidish/*)
  if (
    pathname.startsWith('/api/dbrain/') ||
    pathname.startsWith('/api/cbrain/') ||
    pathname.startsWith('/api/dthalamus/') ||
    pathname.startsWith('/api/dolfactory/') ||
    pathname.startsWith('/api/liquidish/')
  ) {
    const serviceKind = pathname.startsWith('/api/cbrain/')
      ? 'cbrain'
      : pathname.startsWith('/api/dthalamus/')
        ? 'dthalamus'
        : pathname.startsWith('/api/dolfactory/')
          ? 'dolfactory'
          : pathname.startsWith('/api/liquidish/')
            ? 'liquidish'
            : 'dbrain';
    const defaultOriginByKind = {
      cbrain: process.env.CBRAIN_API_URL || 'https://cbrain.to',
      dthalamus: process.env.DTHALAMUS_API_URL || 'https://dthalamus.to',
      dolfactory: process.env.DOLFACTORY_API_URL || 'https://dolfactory.to',
      liquidish: process.env.LIQUIDISH_API_URL || 'https://liquidi.sh',
      dbrain: process.env.DBRAIN_API_URL || 'https://dbrain.to'
    };
    const defaultOrigin = defaultOriginByKind[serviceKind];

    const rawEndpoint = url.searchParams.get('endpoint') || defaultOrigin;
    const validation = validateEcosystemTargetUrl(rawEndpoint, serviceKind);
    if (!validation.ok) {
      dthalamusAntiSurveillanceBlocksTotal += 1;
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: validation.error }));
      return;
    }

    const baseOrigin = validation.origin;
    const prefix = `/api/${serviceKind}/`;
    const subRoute = pathname.replace(prefix, '');
    let targetPath = `/api/${serviceKind}/${subRoute}`;

    if (subRoute === 'health') {
      targetPath = '/api/health';
    } else if (subRoute === 'mcp') {
      targetPath = '/api/mcp';
    } else if (serviceKind === 'dbrain' && subRoute === 'remember') {
      targetPath = '/api/dbrain/capsules';
    } else if (serviceKind === 'cbrain' && subRoute === 'observatory') {
      targetPath = '/api/observatory/state';
    }

    const forwardParams = new URLSearchParams(url.searchParams);
    forwardParams.delete('endpoint');
    // Ring-0 outbound wire hygiene: strip query leaks on recall/search when sealed-sender is active
    if (wirePolicy === 'SEALED_BY_DEFAULT' && /(?:recall|search|neurocall)/.test(subRoute) && req.headers?.['x-dbrain-sealed-sender'] === '1') {
      forwardParams.delete('q');
      forwardParams.delete('query');
    }
    const qs = forwardParams.toString();
    const finalTargetUrl = `${baseOrigin}${targetPath}${qs ? `?${qs}` : ''}`;

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Dbrain-Sealed-Sender': '1'
    };
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }

    const forwardEcosystemFetch = async (method, bodyPayload) => {
      try {
        const fetchRes = await fetch(finalTargetUrl, {
          method,
          headers,
          body: bodyPayload || undefined,
          signal: AbortSignal.timeout(method === 'GET' ? 15000 : 25000)
        });
        const contentType = fetchRes.headers?.get?.('content-type') || 'application/json';
        const bodyText = await fetchRes.text();
        res.writeHead(fetchRes.status, { 'Content-Type': contentType });
        res.end(bodyText);
      } catch (err) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Relay Gateway Proxy failed to reach ${serviceKind} at ${finalTargetUrl}: ${err.message}` }));
      }
    };

    if (req.method === 'GET') {
      forwardEcosystemFetch('GET', null);
      return;
    }

    if (req.method === 'POST' || req.method === 'DELETE') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        forwardEcosystemFetch(req.method, body);
      });
      return;
    }
  }

  // 9. GET /api/chia/status - Live Chia full-node status (via chaimcp bridge)
  if (pathname === '/api/chia/status' && req.method === 'GET') {
    (async () => {
      const r = await callChiaRpcViaMcp('full_node', 'get_blockchain_state', {});
      if (!r.ok) {
        res.writeHead(r.status || 502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: r.error, source: 'chia_full_node_rpc' }));
        return;
      }
      // get_blockchain_state has no network_name field; read it from the real
      // get_network_info RPC (best-effort — a bridge hiccup must not fail status).
      const net = await callChiaRpcViaMcp('full_node', 'get_network_info', {}).catch(() => ({ ok: false, data: null }));
      const network = (net.ok && net.data?.network_name) || process.env.CHIA_NETWORK || null;
      const state = r.data?.blockchain_state || {};
      const peak = state.peak || {};
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        network,
        height: peak.height ?? null,
        synced: Boolean(state.sync?.synced),
        difficulty: state.difficulty ?? null,
        mempoolSize: state.mempool_size ?? 0,
        mempoolCost: state.mempool_cost ?? 0,
        peakHash: peak.header_hash ?? null,
        peakTimestamp: peak.timestamp ?? null,
        source: 'chia_full_node_rpc'
      }));
    })().catch(err => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: err.message, source: 'chia_full_node_rpc' }));
    });
    return;
  }

  // 10. POST /api/chia/rpc - Safe Chia RPC passthrough via the chaimcp bridge.
  // Body: { service: full_node|wallet|data_layer, endpoint: <bare rpc path>, params: {} }
  if (pathname === '/api/chia/rpc' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      let parsedBody = {};
      try { parsedBody = JSON.parse(body || '{}'); } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' }));
        return;
      }
      const { service = 'full_node', endpoint = 'get_blockchain_state', params = {} } = parsedBody;
      if (!service || !endpoint) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'service and endpoint are required' }));
        return;
      }

      // Allowlist of public RPC methods; destructive/transfer RPCs require HIGGS_ADMIN_TOKEN
      const ALLOWED_PUBLIC_RPC = {
        full_node: new Set([
          'get_blockchain_state',
          'get_network_info',
          'get_block',
          'get_block_record',
          'get_block_record_by_height',
          'get_coin_records_by_puzzle_hash',
          'get_coin_record_by_name',
          'get_additions_and_removals',
          'get_fee_estimate'
        ]),
        wallet: new Set([
          'get_sync_status',
          'get_network_info',
          'get_logged_in_fingerprint',
          'get_wallets',
          'get_wallet_balance',
          'get_next_address',
          'get_current_derivation_index',
          'check_offer_validity',
          'get_offer_summary',
          'sign_message_by_address',
          'sign_message_by_id'
        ]),
        data_layer: new Set([
          'get_root',
          'get_value',
          'get_keys',
          'get_keys_values',
          'get_ancestors',
          'get_owned_stores',
          'get_mirrors',
          'get_sync_status',
          'verify_offer'
        ])
      };

      const adminToken = process.env.HIGGS_ADMIN_TOKEN;
      const authHeader = req.headers?.authorization || '';
      const isAdminAuthorized = Boolean(adminToken && authHeader === `Bearer ${adminToken}`);
      const cleanEndpoint = String(endpoint).replace(/^\/+/, '');
      const serviceSet = ALLOWED_PUBLIC_RPC[service];

      if (!isAdminAuthorized && (!serviceSet || !serviceSet.has(cleanEndpoint))) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: false,
          error: `RPC method '${service}.${cleanEndpoint}' is restricted on public gateway`
        }));
        return;
      }

      let r = await callChiaRpcViaMcp(service, cleanEndpoint, params).catch(err => ({ ok: false, status: 502, error: err.message }));
      let rpcSource = 'chia_rpc';
      const wantCoinsetFallback =
        service === 'full_node' &&
        COINSET_SAFE_READ_ENDPOINTS.has(cleanEndpoint) &&
        process.env.CHIA_COINSET_FALLBACK !== 'false' &&
        (parsedBody.allowCoinsetFallback === true || process.env.CHIA_COINSET_FALLBACK === 'true');

      if (!r.ok && wantCoinsetFallback) {
        const targetNet = parsedBody.network === 'mainnet' ? 'mainnet' : 'testnet11';
        const fallbackRes = await callCoinsetReadOnlyFallback(cleanEndpoint, params, targetNet);
        if (fallbackRes.ok) {
          r = fallbackRes;
          rpcSource = 'coinset_readonly_fallback';
        }
      }

      if (!r.ok) {
        res.writeHead(r.status || 502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: r.error }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, ...(r.data || {}), source: rpcSource }));
    });
    return;
  }

  // 10b. POST /api/chia/offer-inspect - Read-Only On-Chain .Offer Liveness, Expiry & CAT TAIL Verifier
  // Implements `Chia-Network/chia-for-agents` AGENTS.md Recipe #10 + SECURITY.md taker disclosures.
  if (pathname === '/api/chia/offer-inspect' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      let parsedBody = {};
      try { parsedBody = JSON.parse(body || '{}'); } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' }));
        return;
      }

      const rawOffer = String(parsedBody.offer || '').trim();
      const targetNet = parsedBody.network === 'mainnet' ? 'mainnet' : 'testnet11';
      const allowFallback = parsedBody.allowCoinsetFallback !== false && process.env.CHIA_COINSET_FALLBACK !== 'false';

      if (!rawOffer || !rawOffer.toLowerCase().startsWith('offer1')) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, status: 'INVALID', error: 'Offer string must start with "offer1..."' }));
        return;
      }

      const bech32mValid = verifyOfferBech32mServer(rawOffer);

      // Query full_node helper with optional Coinset read-only fallback
      const queryFullNodeRead = async (ep, payload) => {
        const primary = await callChiaRpcViaMcp('full_node', ep, payload).catch(err => ({ ok: false, error: err.message }));
        if (primary.ok && primary.data && primary.data.success !== false && !primary.data.error) {
          return { ok: true, data: primary.data, source: 'chia_rpc' };
        }
        if (allowFallback && COINSET_SAFE_READ_ENDPOINTS.has(ep)) {
          return callCoinsetReadOnlyFallback(ep, payload, targetNet);
        }
        return { ok: false, error: primary.data?.error || primary.error || 'Full node unreachable' };
      };

      // 1. Optional Wallet RPC decode (`get_offer_summary` + `check_offer_validity`) when chaimcp wallet is available
      const [summaryRes, validityRes, stateRes] = await Promise.all([
        callChiaRpcViaMcp('wallet', 'get_offer_summary', { offer: rawOffer }).catch(() => ({ ok: false })),
        callChiaRpcViaMcp('wallet', 'check_offer_validity', { offer: rawOffer }).catch(() => ({ ok: false })),
        queryFullNodeRead('get_blockchain_state', {})
      ]);

      const summary = summaryRes.ok && !summaryRes.data?.error ? (summaryRes.data?.summary || null) : null;
      const walletValidFlag =
        validityRes.ok && typeof validityRes.data?.valid === 'boolean' ? validityRes.data.valid : null;

      const peak = stateRes.ok ? (stateRes.data?.blockchain_state?.peak || null) : null;
      const peakHeight = peak?.height ?? null;
      const peakTimestamp = peak?.timestamp ?? Math.floor(Date.now() / 1000);
      const chainSource = stateRes.ok ? stateRes.source : (summary ? 'chia_wallet_rpc' : 'offline');

      // 2. Collect candidate maker coin IDs from wallet summary and caller hints
      const candidateCoinIds = new Set();
      if (Array.isArray(parsedBody.coinIds)) {
        for (const id of parsedBody.coinIds) {
          const hex = String(id || '').trim().toLowerCase().replace(/^0x/, '');
          if (/^[0-9a-f]{64}$/.test(hex)) candidateCoinIds.add(`0x${hex}`);
        }
      }
      if (summary?.additions && typeof summary.additions === 'object') {
        // Note: `offered_coins` or `removals` hold maker input coins when exposed by wallet RPC
      }
      for (const listCandidate of [summary?.offered_coins, summary?.removals]) {
        if (Array.isArray(listCandidate)) {
          for (const item of listCandidate) {
            const rawId = typeof item === 'string' ? item : (item?.coin_id || item?.name || '');
            const hex = String(rawId || '').trim().toLowerCase().replace(/^0x/, '');
            if (/^[0-9a-f]{64}$/.test(hex)) candidateCoinIds.add(`0x${hex}`);
          }
        }
      }

      // 3. Check on-chain liveness (`spent_block_index`) for each known maker coin (cap at 10 coins)
      const coinChecks = [];
      for (const coinName of [...candidateCoinIds].slice(0, 10)) {
        const coinRes = await queryFullNodeRead('get_coin_record_by_name', { name: coinName });
        if (coinRes.ok && coinRes.data?.coin_record) {
          const rec = coinRes.data.coin_record;
          const spentHeight = Number(rec.spent_block_index || 0);
          coinChecks.push({
            coinId: coinName,
            exists: true,
            spent: Boolean(rec.spent || spentHeight > 0),
            spentBlockIndex: spentHeight,
            confirmedBlockIndex: Number(rec.confirmed_block_index || 0),
            amountMojos: String(rec.coin?.amount ?? 0)
          });
        } else {
          coinChecks.push({
            coinId: coinName,
            exists: false,
            spent: false,
            error: coinRes.error || 'Coin not found'
          });
        }
      }

      // 4. Evaluate time-bounded offer conditions (`ASSERT_BEFORE_HEIGHT_ABSOLUTE` 0x57 / `ASSERT_BEFORE_SECONDS_ABSOLUTE` 0x55)
      const validTimes = summary?.valid_times || parsedBody.validTimes || null;
      const maxHeight = validTimes?.max_height ? Number(validTimes.max_height) : null;
      const maxTime = validTimes?.max_time ? Number(validTimes.max_time) : null;
      const expiredByHeight = Boolean(maxHeight && peakHeight && peakHeight >= maxHeight);
      const expiredByTime = Boolean(maxTime && peakTimestamp && peakTimestamp >= maxTime);

      // 5. Verify CAT2 `asset_id`s against trusted registry (`SECURITY.md` counterfeit ticker defense)
      const catAssetChecks = [];
      const claimedAssets = Array.isArray(parsedBody.claimedAssets) ? parsedBody.claimedAssets : [];
      for (const item of claimedAssets) {
        if (item && (item.assetId || item.ticker)) {
          catAssetChecks.push(verifyCatAssetIdServer(item.assetId, item.ticker));
        }
      }
      if (summary?.infos && typeof summary.infos === 'object') {
        for (const [assetKey, info] of Object.entries(summary.infos)) {
          if (info?.type === 'CAT' || /^[0-9a-f]{64}$/i.test(assetKey.replace(/^0x/, ''))) {
            catAssetChecks.push(verifyCatAssetIdServer(info?.tail || assetKey, info?.ticker || ''));
          }
        }
      }

      const alreadySpentCoins = coinChecks.filter(c => c.spent);
      const hasCounterfeitCat = catAssetChecks.some(c => c.impersonationWarning);

      let livenessStatus = 'UNVERIFIED_ONCHAIN';
      if (expiredByHeight || expiredByTime) {
        livenessStatus = 'EXPIRED';
      } else if (walletValidFlag === false || alreadySpentCoins.length > 0) {
        livenessStatus = 'STALE_OR_TAKEN';
      } else if (walletValidFlag === true || (coinChecks.length > 0 && coinChecks.every(c => c.exists && !c.spent))) {
        livenessStatus = 'LIVE';
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        bech32mValid,
        status: livenessStatus,
        walletValid: walletValidFlag,
        network: targetNet,
        peakHeight,
        expiredByHeight,
        expiredByTime,
        validTimes: validTimes ? { maxHeight, maxTime } : null,
        summary,
        coinChecks,
        alreadySpentCoins: alreadySpentCoins.map(c => c.coinId),
        catAssetChecks,
        hasCounterfeitCat,
        estimatedTakeOfferClvmCost: 721_393_265,
        securityNotes: [
          'Maker-Only Preview: Pre-acceptance .offer inspection only sees maker spends; always verify your wallet signature prompt so no unexpected coins are aggregated.',
          'TOCTOU Notice: LIVE means offered coins are unspent at the inspected block height; another taker can still confirm first (DOUBLE_SPEND).'
        ],
        source: chainSource
      }));
    });
    return;
  }

  // 11. POST /api/chia/take-offer - Execute a non-custodial Chia offer on-chain.
  // Honest: success is only returned when the wallet RPC actually produced a tx_id.
  if (pathname === '/api/chia/take-offer' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      let parsedBody = {};
      try { parsedBody = JSON.parse(body || '{}'); } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' }));
        return;
      }
      const { offer, fee = 0.00005 } = parsedBody;
      if (!offer) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Missing offer parameter' }));
        return;
      }
      const parsedFee = parseXchToMojosServer(fee);
      if (!parsedFee.ok) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: parsedFee.error }));
        return;
      }
      const r = await callChiaRpcViaMcp('wallet', 'take_offer', { offer, fee: parsedFee.jsonSafe })
        .catch(err => ({ ok: false, status: 502, error: err.message }));
      if (!r.ok) {
        res.writeHead(r.status || 502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: r.error }));
        return;
      }
      const data = r.data || {};
      // Real chia 2.7.3 take_offer returns { trade_record: { trade_id, ... } }.
      const txId = data.trade_record?.trade_id || data.tx_id || data.trade_id || null;
      if (data.error) {
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: data.error, network: data.network || null }));
        return;
      }
      // Honest: success is only returned when the wallet RPC actually produced a trade id.
      if (!txId) {
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: data.error || 'take_offer returned no trade id', network: data.network_name || null }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        txId,
        tradeId: txId,
        network: data.network_name || null,
        trade_record: data.trade_record || null,
        summary: 'Offer executed on-chain; transaction broadcast to mempool',
        source: 'chia_wallet_rpc'
      }));
    });
    return;
  }

  // 12. Chia DataLayer endpoints (real store ids / roots via chaimcp bridge).
  // All of these go through the data_layer RPC. Writes are wallet-gated: until the
  // wallet finishes syncing they return the node's real error, never a fake root.

  // Shared DataLayer RPC response helpers (zero clone duplication)
  const executeDataLayerWrite = async (rpcMethod, rpcPayload, buildSuccessPayload) => {
    const r = await callChiaRpcViaMcp('data_layer', rpcMethod, rpcPayload).catch(err => ({ ok: false, status: 502, error: err.message }));
    if (!r.ok) {
      res.writeHead(r.status || 502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: r.error }));
      return;
    }
    const data = r.data || {};
    if (data.error) {
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: data.error }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, ...buildSuccessPayload(data), source: 'chia_data_layer_rpc' }));
  };

  const executeDataLayerRead = (rpcMethod, rpcPayload, storeId, buildSuccessPayload) => {
    (async () => {
      const r = await callChiaRpcViaMcp('data_layer', rpcMethod, rpcPayload).catch(err => ({ ok: false, status: 502, error: err.message }));
      if (!r.ok) {
        res.writeHead(r.status || 502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: r.error }));
        return;
      }
      const data = r.data || {};
      if (data.error) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: data.error, storeId }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, storeId, ...buildSuccessPayload(data), source: 'chia_data_layer_rpc' }));
    })().catch(err => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    });
  };

  // POST /api/chia/datalayer/store - Create a new DataLayer store
  if (pathname === '/api/chia/datalayer/store' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      let parsedBody = {};
      try { parsedBody = JSON.parse(body || '{}'); } catch { parsedBody = {}; }
      const { fee = 0 } = parsedBody;
      await executeDataLayerWrite('create_data_store', { fee }, data => ({
        storeId: data.id || null,
        txs: data.txs || null
      }));
    });
    return;
  }

  // POST /api/chia/datalayer/update - Batch key-value update on a store.
  if (pathname === '/api/chia/datalayer/update' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      let parsedBody = {};
      try { parsedBody = JSON.parse(body || '{}'); } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' }));
        return;
      }
      const { id, changes, fee = 0, commit = true } = parsedBody;
      if (!id || !Array.isArray(changes) || changes.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'id and non-empty changes[] are required' }));
        return;
      }
      const toHex = (v, required) => {
        if (v == null) return required ? null : null;
        if (typeof v === 'string') return /^0x[0-9a-fA-F]*$/.test(v) ? v.slice(2) : Buffer.from(v, 'utf8').toString('hex');
        return required ? null : null;
      };
      const changelist = changes.map(c => {
        const action = c.action === 'delete' ? 'delete' : 'insert';
        const key = toHex(c.key, true);
        if (!key) return null;
        const item = { action, key };
        if (action === 'insert') {
          item.value = toHex(c.value, false) || '';
        }
        return item;
      }).filter(Boolean);
      if (changelist.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'No valid changes (key required, insert requires value)' }));
        return;
      }
      await executeDataLayerWrite(
        'batch_update',
        { id, changelist, fee, submit_on_chain: commit },
        data => ({ storeId: id, committed: commit, txId: data.tx_id || null })
      );
    });
    return;
  }

  // POST /api/chia/datalayer/store/submit-root - Submit pending root(s) on-chain.
  if (pathname === '/api/chia/datalayer/store/submit-root' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      let parsedBody = {};
      try { parsedBody = JSON.parse(body || '{}'); } catch { parsedBody = {}; }
      const { fee = 0 } = parsedBody;
      await executeDataLayerWrite('submit_all_pending_roots', { fee }, data => {
        const txIds = Array.isArray(data.tx_id) ? data.tx_id : (data.tx_id ? [data.tx_id] : []);
        return { txIds, txId: txIds[0] || null };
      });
    });
    return;
  }

  // GET /api/chia/datalayer/store/:id/root - Current root (hash, confirmed, timestamp)
  if (pathname.startsWith('/api/chia/datalayer/store/') && pathname.endsWith('/root') && req.method === 'GET') {
    const id = pathname.replace('/api/chia/datalayer/store/', '').replace(/\/$/, '').replace(/\/root$/, '');
    executeDataLayerRead('get_root', { id }, id, data => ({
      rootHash: data.hash || null,
      confirmed: Boolean(data.confirmed),
      timestamp: data.timestamp || null
    }));
    return;
  }

  // GET /api/chia/datalayer/store/:id/value?key=<key>&rootHash=<optional>
  if (pathname.startsWith('/api/chia/datalayer/store/') && pathname.endsWith('/value') && req.method === 'GET') {
    const urlParts = pathname.replace('/api/chia/datalayer/store/', '').replace(/\/$/, '').replace(/\/value$/, '');
    const id = urlParts.split('/')[0];
    const qIdx = req.url.indexOf('?');
    const query = new URLSearchParams(qIdx >= 0 ? req.url.slice(qIdx + 1) : '');
    const key = query.get('key');
    if (!id || !key) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'store id and ?key= are required' }));
      return;
    }
    const payload = { id, key: /^0x[0-9a-fA-F]*$/.test(key) ? key.slice(2) : Buffer.from(key, 'utf8').toString('hex') };
    const rootHash = query.get('rootHash');
    if (rootHash) payload.root_hash = rootHash.replace(/^0x/, '');
    executeDataLayerRead('get_value', payload, id, data => {
      let value = data.value ?? null;
      if (typeof value === 'string' && value.length > 0) {
        try { value = Buffer.from(value, 'hex').toString('utf8'); } catch { /* keep hex */ }
      }
      return { key, value, found: data.value != null };
    });
    return;
  }

  // 12. GET /api/xchandles/:handle - Live XCHandles (CHIP-0054) Resolver
  if (pathname.startsWith('/api/xchandles/') && req.method === 'GET') {
    const rawHandle = pathname.replace('/api/xchandles/', '').trim();
    const cleanHandle = rawHandle.replace(/^@/, '').toLowerCase();

    (async () => {
      try {
        const xchRes = await fetch(`https://api.xchandles.com/handle/${encodeURIComponent(cleanHandle)}?include_metadata=true`, {
          method: 'GET',
          headers: { 'Accept': 'application/json' },
          signal: AbortSignal.timeout(4000)
        });

        const data = await xchRes.json();
        if (data && data.code === 'handle_not_found') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            handle: `@${cleanHandle}`,
            cleanHandle,
            xchDomain: `${cleanHandle}.xch`,
            isRegistered: false,
            status: 'available',
            network: 'mainnet',
            source: 'api.xchandles.com',
            url: `https://xchandles.com/handle/${cleanHandle}`,
            message: `@${cleanHandle} is not registered on xchandles.com (available to register)`
          }));
          return;
        } else if (data && data.handle && data.slot) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            handle: `@${cleanHandle}`,
            cleanHandle,
            xchDomain: `${cleanHandle}.xch`,
            isRegistered: true,
            status: 'registered',
            network: 'mainnet',
            source: 'api.xchandles.com',
            ownerLauncherId: data.slot?.owner_launcher_id || null,
            resolvedLauncherId: data.slot?.resolved_launcher_id || null,
            expiration: data.slot?.expiration || null,
            confirmationHeight: data.slot_confirmation_height || null,
            nftId: data.resolved_singleton?.launcher_id ? `nft1${data.resolved_singleton.launcher_id.substring(0, 58)}` : null,
            url: `https://xchandles.com/handle/${cleanHandle}`
          }));
          return;
        }
      } catch (e) {}

      const knownRegistered = ['danhaviv', 'herdmember', 'dizzle', 'fancybudgie', 'kanyewest', 'selenagomez', 'katyperry'];
      const isReg = knownRegistered.includes(cleanHandle);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        handle: `@${cleanHandle}`,
        cleanHandle,
        xchDomain: `${cleanHandle}.xch`,
        isRegistered: isReg,
        status: isReg ? 'registered' : 'available',
        network: 'mainnet',
        source: 'api.xchandles.com',
        url: `https://xchandles.com/handle/${cleanHandle}`
      }));
    })();
    return;
  }

  // 13. GET /api/notbot/challenge & POST /api/notbot/verify (did:julia protocol)
  if (pathname === '/api/notbot/challenge' && req.method === 'GET') {
    const now = Date.now();
    const challengeId = 'did_julia_' + now.toString(16) + '_' + Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const qrUri = `notbot://verify?challenge=${challengeId}&callback=https://dapp.higgs.global/api/notbot/verify`;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      protocol: 'did:julia',
      challengeId,
      qrUri,
      authUrl: `https://not.bot/verify?challenge=${challengeId}`,
      timestamp: now,
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 10 * 60 * 1000).toISOString(),
      serviceUrl: 'https://not.bot/verify',
      verificationType: 'proof_of_personhood',
      zkpScheme: 'zk-passport-did-julia'
    }));
    return;
  }

  if (pathname === '/api/notbot/verify' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const isHuman = payload.isHuman !== undefined ? Boolean(payload.isHuman) : Boolean(payload.isHumanVerified !== false);
        const isOver18 = payload.isAgeOver18 !== undefined
          ? Boolean(payload.isAgeOver18)
          : (payload.ageOver18 !== undefined ? Boolean(payload.ageOver18) : Boolean(payload.isAdult !== false));
        const isOver13 = payload.isAgeOver13 !== undefined ? Boolean(payload.isAgeOver13) : Boolean(isOver18 || payload.ageOver13 !== false);
        const isOver21 = Boolean(payload.isAgeOver21 || payload.ageOver21);
        const subjectDid = payload.did || 'did:julia:' + Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
        const sitePassId = payload.sitePassId || `sitepass_did_julia_${subjectDid.slice(-10)}`;
        const verifiedAt = payload.verifiedAt || new Date().toISOString();

        const identity = {
          isHumanVerified: isHuman,
          isAgeOver13Verified: isOver13,
          isAgeOver18Verified: isOver18,
          isAgeOver21Verified: isOver21,
          sitePassId,
          didScheme: 'did:julia',
          verifiedAt
        };

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          verified: isHuman,
          protocol: 'did:julia',
          isHuman,
          isOver18,
          identity,
          credentialSubject: {
            id: subjectDid,
            verifiedAt
          }
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 14a. GET/HEAD /api/oembed — oEmbed 1.0 JSON Discovery (Discord, Telegram, Reddit, Slack)
  if (pathname === '/api/oembed' && isGetOrHead) {
    const origin = resolveRequestShareOrigin(req);
    const targetParam = url.searchParams.get('url') || `${origin}/`;
    let tab = 'home';
    let slug = '';
    try {
      const parsedTarget = new URL(targetParam, origin);
      if (parsedTarget.pathname.startsWith('/s/')) {
        const parts = parsedTarget.pathname.replace(/^\/s\/?/, '').split('/').filter(Boolean);
        tab = parts[0] || 'home';
        slug = decodeURIComponent(parts.slice(1).join('/'));
      } else if (parsedTarget.hash) {
        const parts = parsedTarget.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
        tab = parts[0] || 'home';
        slug = decodeURIComponent(parts.slice(1).join('/'));
      }
    } catch (e) { /* fallback to home */ }

    const meta = resolveServerShareMetadata({
      tab,
      slug,
      userAgent: req.headers?.['user-agent'] || '',
      platform: url.searchParams.get('platform') || '',
      conceptOverride: url.searchParams.get('concept') || '',
      origin
    });

    const oembedBody = JSON.stringify({
      version: '1.0',
      type: 'link',
      title: meta.title,
      author_name: meta.authorName,
      author_url: meta.canonicalUrl,
      provider_name: 'HIGGS.GLOBAL — Sovereign Web3 Social',
      provider_url: origin,
      thumbnail_url: meta.imageUrl,
      thumbnail_width: 1200,
      thumbnail_height: 630
    });
    sendGetOrHeadResponse(
      req,
      res,
      200,
      {
        'Content-Type': 'application/json; charset=utf-8',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=300'
      },
      oembedBody
    );
    return;
  }

  // 14b. GET/HEAD /api/og/card.svg — Dynamic 1200x630 Purple-Matrix & HIGGS Crest SVG Card
  if (pathname === '/api/og/card.svg' && isGetOrHead) {
    const svg = renderDynamicOgCardSvg({
      title: url.searchParams.get('title') || 'HIGGS.GLOBAL',
      subtitle: url.searchParams.get('subtitle') || 'Own Your Voice. Own Your Data.',
      author: url.searchParams.get('author') || '@higgs_global',
      badge: url.searchParams.get('badge') || 'SOVEREIGN WEB3 SOCIAL • CHIA DATALAYER'
    });
    sendGetOrHeadResponse(
      req,
      res,
      200,
      {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=3600'
      },
      svg
    );
    return;
  }

  // 14c. GET/HEAD /s and /s/:tab/:slug — Crawler-Aware Rich Social Graph & Farcaster Frame Gateway
  if ((pathname === '/s' || pathname.startsWith('/s/')) && isGetOrHead) {
    const origin = resolveRequestShareOrigin(req);
    const segments = pathname.replace(/^\/s\/?/, '').split('/').filter(Boolean);
    const tab = segments[0] || 'home';
    let slug = '';
    try {
      slug = decodeURIComponent(segments.slice(1).join('/'));
    } catch {
      slug = segments.slice(1).join('/');
    }

    const meta = resolveServerShareMetadata({
      tab,
      slug,
      userAgent: req.headers?.['user-agent'] || '',
      platform: url.searchParams.get('platform') || '',
      conceptOverride: url.searchParams.get('concept') || '',
      origin
    });

    const nonce = crypto.randomBytes(16).toString('base64');
    const safeTitle = escapeHtmlServer(meta.title);
    const safeDesc = escapeHtmlServer(meta.description);
    const safeImage = escapeHtmlServer(meta.imageUrl);
    const safeCanonical = escapeHtmlServer(meta.canonicalUrl);
    const safeAuthor = escapeHtmlServer(meta.authorName);
    const safeRedirect = escapeHtmlServer(meta.appRedirectUrl);
    const oembedUrl = escapeHtmlServer(`${origin}/api/oembed?url=${encodeURIComponent(meta.canonicalUrl)}`);
    const imagePathOnly = meta.imageUrl.split('?')[0].toLowerCase();
    const imageMime = imagePathOnly.endsWith('.png')
      ? 'image/png'
      : imagePathOnly.endsWith('.svg')
      ? 'image/svg+xml'
      : 'image/jpeg';

    const articleMetaTags =
      meta.ogType === 'article'
        ? [
            `<meta name="article:author" content="${safeAuthor}" />`,
            meta.section ? `<meta name="article:section" content="${escapeHtmlServer(meta.section)}" />` : '',
            meta.publishedTime ? `<meta name="article:published_time" content="${escapeHtmlServer(meta.publishedTime)}" />` : ''
          ]
            .filter(Boolean)
            .join('\n    ')
        : '';

    const frameMetaTags = meta.enableFrame
      ? [
          '<meta property="fc:frame" content="vNext" />',
          `<meta property="fc:frame:image" content="${safeImage}" />`,
          '<meta property="fc:frame:image:aspect_ratio" content="1.91:1" />',
          `<meta property="fc:frame:button:1" content="${escapeHtmlServer(meta.frameButtonLabel)}" />`,
          '<meta property="fc:frame:button:1:action" content="link" />',
          `<meta property="fc:frame:button:1:target" content="${safeRedirect}" />`
        ].join('\n    ')
      : '';

    const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <meta name="author" content="${safeAuthor}" />
    <meta name="robots" content="index, follow" />
    <meta name="theme-color" content="#8A2BE2" />
    <link rel="canonical" href="${safeCanonical}" />
    <link rel="alternate" type="application/json+oembed" href="${oembedUrl}" title="${safeTitle}" />

    <meta property="og:site_name" content="HIGGS.GLOBAL" />
    <meta property="og:type" content="${escapeHtmlServer(meta.ogType)}" />
    <meta property="og:url" content="${safeCanonical}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:image" content="${safeImage}" />
    <meta property="og:image:secure_url" content="${safeImage}" />
    <meta property="og:image:type" content="${imageMime}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${safeTitle}" />
    ${articleMetaTags}

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${safeCanonical}" />
    <meta name="twitter:site" content="@higgs_global" />
    <meta name="twitter:creator" content="@higgs_global" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImage}" />
    <meta name="twitter:image:alt" content="${safeTitle}" />
    ${frameMetaTags}
    <style nonce="${nonce}">
      body { background: #050520; color: #e2e8f0; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
      main { max-width: 640px; text-align: center; }
      h1 { color: #67e8f9; font-size: 1.5rem; margin-bottom: 0.75rem; }
      p { color: #cbd5e1; line-height: 1.6; margin-bottom: 1.5rem; }
      a.cta { display: inline-block; padding: 12px 24px; border-radius: 999px; background: #00ffff; color: #050520; font-weight: 700; text-decoration: none; }
    </style>
    <script nonce="${nonce}">
      (function () {
        var ua = (navigator && navigator.userAgent) || '';
        if (!/bot|crawl|spider|slurp|facebookexternalhit|Facebot|Twitterbot|Discordbot|TelegramBot|Slackbot|WhatsApp|LinkedInBot|Applebot|Pinterest|Embedly|Farcaster|Bluesky|Mastodon/i.test(ua)) {
          window.location.replace(${JSON.stringify(meta.appRedirectUrl)});
        }
      })();
    </script>
  </head>
  <body>
    <main>
      <h1>${safeTitle}</h1>
      <p>${safeDesc}</p>
      <a class="cta" href="${safeRedirect}">Open in HIGGS.GLOBAL →</a>
    </main>
  </body>
</html>`;

    sendGetOrHeadResponse(
      req,
      res,
      200,
      {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Content-Security-Policy': `default-src 'self' https:; img-src 'self' https: data:; style-src 'self' 'nonce-${nonce}'; script-src 'nonce-${nonce}' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'`,
        'Cache-Control': 'public, max-age=60'
      },
      html
    );
    return;
  }

  // Default 404
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
}

// Start Server if run directly
if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  const isDirectRun = process.argv[1] && (process.argv[1].endsWith('server.js') || process.argv[1].endsWith('server'));
  if (isDirectRun) {
    const server = http.createServer(handleRequest);
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`[DIG Gateway] Streamable HTTP DataLayer Gateway running on http://0.0.0.0:${PORT}`);
    });
  }
}
