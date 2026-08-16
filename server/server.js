/**
 * DIG DataLayer Relay Gateway Server
 * Lightweight, zero-dependency Node.js service providing Streamable HTTP,
 * REST API persistence, and Chia DataLayer bridge integration.
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  rootHash: '0x957251c58478bc551a01dc15ec72dd53d26d2965d7c18244a9ea4d06acf0ba91',
  lastSynced: Date.now(),
  kvPairs: {
    type: 'social_feed',
    category: 'Community Feed',
    description: 'Public community feed anchored to live Chia DataLayer DIG Node',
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
        signature: '0x8f2a...99e1',
        merkleRoot: '0x4b12...8c90',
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
        signature: '0x1c3a...44b2',
        merkleRoot: '0x7a89...1e23',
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
        signature: '0x9d4e...11a2',
        merkleRoot: '0x3c12...9f88',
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
export function persistStoresToDisk() {
  try {
    const list = Array.from(datastoresMap.values());
    fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch (e) {
    console.warn('[DIG Gateway] Error saving to datastores.json:', e.message);
  }
}

loadPersistedStores();

/**
 * Broadcasts a Streamable HTTP chunk (NDJSON) to all active subscribers
 */
export function broadcastStreamableChunk(data) {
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

  // Reconcile social feed payloads
  if (mergedKvPairs.payload) {
    let existingArr = [];
    let incArr = [];
    try {
      existingArr = typeof existing?.kvPairs?.payload === 'string' ? JSON.parse(existing.kvPairs.payload) : (existing?.kvPairs?.payload || []);
    } catch (e) {}
    try {
      incArr = typeof store.kvPairs?.payload === 'string' ? JSON.parse(store.kvPairs.payload) : (store.kvPairs?.payload || []);
    } catch (e) {}

    const mergedBosons = mergeBosonPayloads(existingArr, incArr);
    mergedKvPairs.payload = JSON.stringify(mergedBosons);
    mergedKvPairs.records_count = String(mergedBosons.length);
  }

  const updatedStore = {
    ...existing,
    ...store,
    storeId: store.storeId,
    storeName: store.storeName || existing?.storeName || 'DIG DataStore',
    rootHash: store.rootHash || existing?.rootHash || ('0x' + Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('')),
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
 * HTTP Request Handler
 */
export function handleRequest(req, res) {
  // Global CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  // 1. Health Endpoint
  if (pathname === '/api/health' || pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      service: 'higgs-dig-relay-gateway',
      protocol: 'streamable-http',
      storesCount: datastoresMap.size,
      connectedStreams: streamClients.size,
      uptime: process.uptime()
    }));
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
    const list = Array.from(datastoresMap.values());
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
        const { id } = JSON.parse(body);
        if (id) {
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
        }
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

  // 7. GET /api/quarky/models - Proxy to LM Studio / LLM models endpoint
  if (pathname === '/api/quarky/models' && req.method === 'GET') {
    let target = url.searchParams.get('endpoint') || 'http://quarky.higgs.global:1234/v1/models';
    if (!target.includes('/models')) {
      target = target.replace(/\/chat\/completions|\/chat|\/v1\/?$/, '').replace(/\/+$/, '') + '/v1/models';
    }

    const headers = { 'Content-Type': 'application/json' };
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }

    (async () => {
      try {
        const fetchRes = await fetch(target, {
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
        res.end(JSON.stringify({ error: `Relay Gateway Proxy failed to reach ${target}: ${err.message}` }));
      }
    })();
    return;
  }

  // 8. POST /api/quarky/chat - Proxy to LM Studio / LLM chat endpoint
  if (pathname === '/api/quarky/chat' && req.method === 'POST') {
    let target = url.searchParams.get('endpoint') || 'http://quarky.higgs.global:1234/v1/chat/completions';
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (req.headers.authorization) {
          headers['Authorization'] = req.headers.authorization;
        }

        const fetchRes = await fetch(target, {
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
        res.end(JSON.stringify({ error: `Relay Gateway Proxy failed to reach ${target}: ${err.message}` }));
      }
    });
    return;
  }

  // Default 404
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
}

// Start Server if run directly
if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  const server = http.createServer(handleRequest);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[DIG Gateway] Streamable HTTP DataLayer Gateway running on http://0.0.0.0:${PORT}`);
  });
}
