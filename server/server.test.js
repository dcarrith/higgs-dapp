import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import './setup.js';
import {
  datastoresMap,
  streamClients,
  retractedBosonsSet,
  COMMUNITY_STORE_ID,
  INITIAL_COMMUNITY_STORE,
  loadPersistedStores,
  mergeBosonPayloads,
  upsertDataStore,
  validateDbrainTargetUrl,
  validateEcosystemTargetUrl,
  parseXchToMojosServer,
  verifyCatAssetIdServer,
  COINSET_SAFE_READ_ENDPOINTS,
  resetServerRateLimits,
  handleRequest
} from './server.js';

describe('DIG DataLayer Relay Gateway Server', () => {
  beforeEach(() => {
    datastoresMap.clear();
    streamClients.clear();
    retractedBosonsSet.clear();
    loadPersistedStores();
  });

  it('initializes with community feed store', () => {
    expect(datastoresMap.has(COMMUNITY_STORE_ID)).toBe(true);
    expect(datastoresMap.get(COMMUNITY_STORE_ID).storeName).toBe('Bosons Feed Store');
  });

  it('correctly merges boson payloads and orders by activity timestamp', () => {
    const listA = [
      { id: 'b1', content: 'First post', createdAtTimestamp: 1000, updatedAtTimestamp: 1000, likes: 2, replies: [] }
    ];
    const listB = [
      {
        id: 'b1',
        content: 'First post',
        createdAtTimestamp: 1000,
        updatedAtTimestamp: 3000,
        likes: 5,
        replies: [{ id: 'r1', text: 'Reply 1' }]
      },
      { id: 'b2', content: 'Second post', createdAtTimestamp: 2000, updatedAtTimestamp: 2000, likes: 0, replies: [] }
    ];

    const merged = mergeBosonPayloads(listA, listB);
    expect(merged.length).toBe(2);
    expect(merged[0].id).toBe('b1'); // Most recently updated (3000)
    expect(merged[0].likes).toBe(5);
    expect(merged[0].replies.length).toBe(1);
    expect(merged[1].id).toBe('b2');
  });

  it('upserts a new sovereign datastore without fabricating a root hash', () => {
    const newStore = {
      storeId: '0xsovereign_123',
      storeName: 'Alice Sovereign Store',
      kvPairs: {
        payload: JSON.stringify([{ id: 'b_alice_1', content: 'Hello Alice', createdAtTimestamp: 5000 }])
      }
    };

    const result = upsertDataStore(newStore);
    expect(result).toBeDefined();
    expect(result.storeId).toBe('0xsovereign_123');
    expect(datastoresMap.has('0xsovereign_123')).toBe(true);
    // Generic stores carry no computed records_count (only social/nft payloads do);
    // the honesty contract is: rootHash is never fabricated.
    expect(result.rootHash).toBeNull();
  });

  it('handles GET /api/health', async () => {
    let status = 0;
    let headers = {};
    let output = '';

    const req = {
      method: 'GET',
      url: '/api/health',
      headers: { host: 'localhost:3001' }
    };
    const res = {
      setHeader: (k, v) => { headers[k] = v; },
      writeHead: (s, h) => { status = s; Object.assign(headers, h); },
      end: (data) => { output = data; }
    };

    handleRequest(req, res);
    expect(status).toBe(200);
    const parsed = JSON.parse(output);
    expect(parsed.status).toBe('ok');
    expect(parsed.service).toBe('higgs-dig-relay-gateway');
  });

  it('handles GET /api/datastores', () => {
    let status = 0;
    let output = '';

    const req = {
      method: 'GET',
      url: '/api/datastores',
      headers: { host: 'localhost:3001' }
    };
    const res = {
      setHeader: () => {},
      writeHead: (s) => { status = s; },
      end: (data) => { output = data; }
    };

    handleRequest(req, res);
    expect(status).toBe(200);
    const list = JSON.parse(output);
    expect(Array.isArray(list)).toBe(true);
    expect(list.length).toBeGreaterThan(0);
  });

  it('handles Streamable HTTP GET /api/datastores/stream', () => {
    let status = 0;
    let headers = {};
    let written = [];

    const req = {
      method: 'GET',
      url: '/api/datastores/stream',
      headers: { host: 'localhost:3001' },
      on: (event, cb) => {}
    };
    const res = {
      setHeader: (k, v) => { headers[k] = v; },
      writeHead: (s, h) => { status = s; Object.assign(headers, h); },
      write: (chunk) => { written.push(chunk); },
      end: () => {}
    };

    handleRequest(req, res);
    expect(status).toBe(200);
    expect(headers['Content-Type']).toBe('application/x-ndjson');
    expect(headers['Transfer-Encoding']).toBe('chunked');
    expect(written.length).toBeGreaterThan(0);
    const initialChunk = JSON.parse(written[0]);
    expect(initialChunk.type).toBe('INIT_SNAPSHOT');
  });

  it('handles GET /api/quarky/models proxy', async () => {
    let status = 0;
    let headers = {};
    let output = '';

    global.fetch = vi.fn().mockImplementation(() => Promise.resolve({
      status: 200,
      headers: { get: () => 'application/json' },
      text: () => Promise.resolve(JSON.stringify({ data: [{ id: 'qwen2.5-27b-instruct' }] }))
    }));

    const req = {
      method: 'GET',
      url: '/api/quarky/models?endpoint=http://quarky.higgs.global:1234/v1/models',
      headers: { host: 'localhost:3001', authorization: 'Bearer test-token' }
    };
    const res = {
      setHeader: (k, v) => { headers[k] = v; },
      writeHead: (s, h) => { status = s; Object.assign(headers, h); },
      end: (data) => { output = data; }
    };

    handleRequest(req, res);
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(status).toBe(200);
    const parsed = JSON.parse(output);
    expect(parsed.data[0].id).toBe('qwen2.5-27b-instruct');
  });

  it('handles POST /api/quarky/chat proxy', async () => {
    let status = 0;
    let headers = {};
    let output = '';

    global.fetch = vi.fn().mockImplementation(() => Promise.resolve({
      status: 200,
      headers: { get: () => 'application/json' },
      text: () => Promise.resolve(JSON.stringify({ choices: [{ message: { content: 'Proxy test reply - @quarky' } }] }))
    }));

    const req = {
      method: 'POST',
      url: '/api/quarky/chat',
      headers: { host: 'localhost:3001', authorization: 'Bearer test-token' },
      on: (event, cb) => {
        if (event === 'data') cb(JSON.stringify({ model: 'qwen2.5-27b-instruct', messages: [] }));
        if (event === 'end') cb();
      }
    };
    const res = {
      setHeader: (k, v) => { headers[k] = v; },
      writeHead: (s, h) => { status = s; Object.assign(headers, h); },
      end: (data) => { output = data; }
    };

    handleRequest(req, res);
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(status).toBe(200);
    const parsed = JSON.parse(output);
    expect(parsed.choices[0].message.content).toContain('Proxy test reply');
  });
});

// MCP fetch router: the gateway's callChiaRpcViaMcp performs
// fetch(initialize) → fetch(notifications) → fetch(tools/call chia_rpc).
// Route by the JSON-RPC `path` in the chia_rpc payload.
function mcpFetchMock(rpcHandlers) {
  const calls = [];
  return {
    calls,
    fn: vi.fn(async (url, opts = {}) => {
      let body = {};
      try { body = JSON.parse(opts.body || '{}'); } catch (e) {}
      if (body.method === 'initialize') {
        return {
          ok: true, status: 200,
          headers: { get: () => 'session-abc' },
          text: async () => JSON.stringify({ jsonrpc: '2.0', id: 1, result: {} })
        };
      }
      if (body.method === 'notifications/initialized') {
        return { ok: true, status: 200, text: async () => '' };
      }
      const args = body.params?.arguments || {};
      const rpcPath = args.path;
      calls.push(rpcPath);
      const handler = rpcHandlers[rpcPath] || (() => ({}));
      const result = handler();
      const text = typeof result === 'string' ? result : JSON.stringify(result);
      return {
        ok: true, status: 200,
        headers: { get: () => null },
        text: async () => JSON.stringify({
          jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text }] }
        })
      };
    })
  };
}

async function postJson(url, body) {
  let status = 0;
  let output = '';
  const req = {
    method: 'POST',
    url,
    headers: { host: 'localhost:3001' },
    on: (event, cb) => {
      if (event === 'data') cb(JSON.stringify(body));
      if (event === 'end') cb();
    }
  };
  const res = {
    setHeader: () => {},
    writeHead: (s) => { status = s; },
    end: (data) => { output = data; }
  };
  handleRequest(req, res);
  await new Promise(resolve => setTimeout(resolve, 50));
  return { status, output: JSON.parse(output) };
}

describe('Chia gateway endpoints (MCP-bridged)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    resetServerRateLimits();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('take-offer extracts the trade id from trade_record (chia 2.7.3 shape)', async () => {
    const mock = mcpFetchMock({
      take_offer: () => ({ trade_record: { trade_id: '0xrealtrade123', status: 'PENDING' }, network_name: 'testnet11' })
    });
    vi.stubGlobal('fetch', mock.fn);

    const { status, output } = await postJson('/api/chia/take-offer', { offer: 'offer1realclvm', fee: 0.00005 });

    expect(status).toBe(200);
    expect(output.success).toBe(true);
    expect(output.txId).toBe('0xrealtrade123');
    expect(output.tradeId).toBe('0xrealtrade123');
    expect(output.trade_record.trade_id).toBe('0xrealtrade123');
  });

  it('take-offer returns 409 when the wallet RPC produced no trade id', async () => {
    const mock = mcpFetchMock({
      take_offer: () => ({ network_name: 'testnet11' })
    });
    vi.stubGlobal('fetch', mock.fn);

    const { status, output } = await postJson('/api/chia/take-offer', { offer: 'offer1realclvm' });

    expect(status).toBe(409);
    expect(output.success).toBe(false);
    expect(output.error).toBe('take_offer returned no trade id');
  });

  it('take-offer surfaces the real wallet error as 409', async () => {
    const mock = mcpFetchMock({
      take_offer: () => ({ error: 'Wallet needs to be fully synced before making transactions' })
    });
    vi.stubGlobal('fetch', mock.fn);

    const { status, output } = await postJson('/api/chia/take-offer', { offer: 'offer1realclvm' });

    expect(status).toBe(409);
    expect(output.success).toBe(false);
    expect(output.error).toContain('fully synced');
  });

  it('GET /api/chia/status reports the real network from get_network_info', async () => {
    const mock = mcpFetchMock({
      get_blockchain_state: () => ({
        blockchain_state: { peak: { height: 4720001, header_hash: '0xpeakhash', timestamp: 1785679200 }, sync: { synced: true }, difficulty: 1, mempool_size: 3, mempool_cost: 100 }
      }),
      get_network_info: () => ({ network_name: 'testnet11' })
    });
    vi.stubGlobal('fetch', mock.fn);

    let status = 0;
    let output = '';
    const req = { method: 'GET', url: '/api/chia/status', headers: { host: 'localhost:3001' } };
    const res = {
      setHeader: () => {},
      writeHead: (s) => { status = s; },
      end: (data) => { output = data; }
    };
    handleRequest(req, res);
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(status).toBe(200);
    const parsed = JSON.parse(output);
    expect(parsed.success).toBe(true);
    expect(parsed.network).toBe('testnet11');
    expect(parsed.height).toBe(4720001);
    expect(parsed.synced).toBe(true);
    expect(mock.calls).toContain('get_network_info');
  });

  it('GET /api/chia/status degrades network to null when get_network_info fails', async () => {
    const mock = mcpFetchMock({
      get_blockchain_state: () => ({
        blockchain_state: { peak: { height: 4720001 }, sync: { synced: true } }
      }),
      get_network_info: () => ({ error: 'network info unavailable' })
    });
    vi.stubGlobal('fetch', mock.fn);
    const savedChiaNetwork = process.env.CHIA_NETWORK;
    delete process.env.CHIA_NETWORK;
    let status = 0;
    let output = '';
    const req = { method: 'GET', url: '/api/chia/status', headers: { host: 'localhost:3001' } };
    const res = {
      setHeader: () => {},
      writeHead: (s) => { status = s; },
      end: (data) => { output = data; }
    };
    handleRequest(req, res);
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(status).toBe(200);
    const parsed = JSON.parse(output);
    expect(parsed.success).toBe(true);
    expect(parsed.height).toBe(4720001);
    // No CHIA_NETWORK env set → honest null rather than a fabricated default.
    expect(parsed.network).toBeNull();
    if (savedChiaNetwork === undefined) delete process.env.CHIA_NETWORK;
    else process.env.CHIA_NETWORK = savedChiaNetwork;
  });

  it('blocks SSRF attempts to unauthorized internal/metadata hosts on /api/quarky/models and /api/quarky/chat', async () => {
    let status = 0;
    let output = '';
    const req = {
      method: 'GET',
      url: '/api/quarky/models?endpoint=http://169.254.169.254/latest/meta-data',
      headers: { host: 'localhost:3001' }
    };
    const res = {
      setHeader: () => {},
      writeHead: (s) => { status = s; },
      end: (data) => { output = data; }
    };
    handleRequest(req, res);
    expect(status).toBe(400);
    expect(JSON.parse(output).error).toContain('Disallowed Quarky inference endpoint host');

    const chatRes = await postJson('/api/quarky/chat?endpoint=http://chaimcp.default.svc.cluster.local:3000/v1/chat/completions', {
      messages: []
    });
    expect(chatRes.status).toBe(400);
    expect(chatRes.output.error).toContain('Disallowed Quarky inference endpoint host');
  });

  it('blocks restricted wallet-draining RPC methods on POST /api/chia/rpc while allowing safe read RPCs', async () => {
    const blocked = await postJson('/api/chia/rpc', {
      service: 'wallet',
      endpoint: 'send_transaction',
      params: { amount: 1000000 }
    });
    expect(blocked.status).toBe(403);
    expect(blocked.output.success).toBe(false);
    expect(blocked.output.error).toContain('restricted on public gateway');

    const mock = mcpFetchMock({
      get_blockchain_state: () => ({ blockchain_state: { peak: { height: 4720099 } } })
    });
    vi.stubGlobal('fetch', mock.fn);

    const allowed = await postJson('/api/chia/rpc', {
      service: 'full_node',
      endpoint: 'get_blockchain_state',
      params: {}
    });
    expect(allowed.status).toBe(200);
    expect(allowed.output.success).toBe(true);
  });

  it('rejects particle retraction when caller authorAddress mismatches particle author', async () => {
    upsertDataStore({
      storeId: '0xauth_test_store',
      storeName: 'Bosons Feed Store',
      kvPairs: {
        payload: JSON.stringify([
          { id: 'boson_protected_1', content: 'Protected post', authorAddress: 'xch1aliceowner111', createdAtTimestamp: 5000 }
        ])
      }
    });

    const unauthorized = await postJson('/api/datastores/retract', {
      id: 'boson_protected_1',
      authorAddress: 'xch1malloryattacker999'
    });
    expect(unauthorized.status).toBe(403);
    expect(unauthorized.output.error).toContain('Unauthorized');

    const authorized = await postJson('/api/datastores/retract', {
      id: 'boson_protected_1',
      authorAddress: 'xch1aliceowner111'
    });
    expect(authorized.status).toBe(200);
    expect(authorized.output.success).toBe(true);
  });

  it('returns aligned did:julia challenge and verified identity on /api/notbot/challenge and /api/notbot/verify', async () => {
    let chalStatus = 0;
    let chalOutput = '';
    handleRequest(
      { method: 'GET', url: '/api/notbot/challenge', headers: { host: 'localhost:3001' } },
      { setHeader: () => {}, writeHead: (s) => { chalStatus = s; }, end: (d) => { chalOutput = d; } }
    );
    expect(chalStatus).toBe(200);
    const chal = JSON.parse(chalOutput);
    expect(chal.qrUri).toContain('notbot://verify?challenge=');
    expect(chal.issuedAt).toBeDefined();

    const verifyRes = await postJson('/api/notbot/verify', {
      isHuman: true,
      isAgeOver18: true,
      did: 'did:julia:testuser1234567890'
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.output.success).toBe(true);
    expect(verifyRes.output.identity.isHumanVerified).toBe(true);
    expect(verifyRes.output.identity.isAgeOver18Verified).toBe(true);
  });

  it('validates dbrain target URLs with SSRF allowlist and proxies /api/dbrain/* requests', async () => {
    expect(validateDbrainTargetUrl('https://dbrain.to/api/mcp').ok).toBe(true);
    expect(validateDbrainTargetUrl('http://localhost:3000/api/dbrain/stores').ok).toBe(true);
    expect(validateDbrainTargetUrl('http://169.254.169.254/latest/meta-data').ok).toBe(false);
    expect(validateDbrainTargetUrl('https://evil.example.com/api/mcp').ok).toBe(false);

    // Block SSRF host via /api/dbrain/health
    let ssrfStatus = 0;
    let ssrfBody = '';
    handleRequest(
      { method: 'GET', url: '/api/dbrain/health?endpoint=http://169.254.169.254', headers: { host: 'localhost:3001' } },
      { setHeader: () => {}, writeHead: (s) => { ssrfStatus = s; }, end: (d) => { ssrfBody = d; } }
    );
    expect(ssrfStatus).toBe(403);
    expect(JSON.parse(ssrfBody).error).toContain('SSRF Protection');

    // Proxy valid /api/dbrain/mcp JSON-RPC 2.0 call
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      status: 200,
      text: async () => JSON.stringify({ jsonrpc: '2.0', id: 1, result: { stores: [] } })
    }));

    const mcpProxyRes = await postJson('/api/dbrain/mcp?endpoint=https://dbrain.to', {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'dbrain_list_stores', arguments: {} }
    });
    expect(mcpProxyRes.status).toBe(200);
    expect(mcpProxyRes.output.jsonrpc).toBe('2.0');
  });

  it('validates cbrain.to and liquidi.sh ecosystem URLs with SSRF allowlists and preserves mass on boson merge', async () => {
    expect(validateEcosystemTargetUrl('https://cbrain.to/api/health', 'cbrain').ok).toBe(true);
    expect(validateEcosystemTargetUrl('https://liquidi.sh/api/orderbook', 'liquidish').ok).toBe(true);
    expect(validateEcosystemTargetUrl('http://169.254.169.254/latest', 'cbrain').ok).toBe(false);
    expect(validateEcosystemTargetUrl('https://attacker.evil.org/api', 'liquidish').ok).toBe(false);

    let blockedStatus = 0;
    handleRequest(
      { method: 'GET', url: '/api/cbrain/health?endpoint=http://169.254.169.254', headers: { host: 'localhost:3001' } },
      { setHeader: () => {}, writeHead: (s) => { blockedStatus = s; }, end: () => {} }
    );
    expect(blockedStatus).toBe(403);

    const merged = mergeBosonPayloads(
      [{ id: 'b_mass_1', content: 'Particle', mass: 7, createdAtTimestamp: 100, updatedAtTimestamp: 100 }],
      [{ id: 'b_mass_1', content: 'Particle', mass: 3, createdAtTimestamp: 100, updatedAtTimestamp: 120 }]
    );
    expect(merged[0].mass).toBe(7);
  });

  it('serves platform-tailored OpenGraph Concepts 1–5, Farcaster Frames, and multi-host URLs on GET /s/*', () => {
    const getRaw = (urlPath, headers = {}) => {
      let status = 0;
      const outHeaders = {};
      let body = '';
      handleRequest(
        { method: 'GET', url: urlPath, headers: { host: 'dapp.higgs.global', ...headers } },
        {
          setHeader: (k, v) => { outHeaders[k] = v; },
          writeHead: (s, h) => { status = s; Object.assign(outHeaders, h); },
          end: (d) => { body = d || ''; }
        }
      );
      return { status, headers: outHeaders, body };
    };

    // Concept 1 on X/Twitter root with higgs.global host auto-detection
    const xRoot = getRaw('/s/home', { host: 'higgs.global', 'user-agent': 'Twitterbot/1.0' });
    expect(xRoot.status).toBe(200);
    expect(xRoot.body).toContain('https://higgs.global/assets/og/concept-1-sovereign-hero.jpg');
    expect(xRoot.body).toContain('content="#8A2BE2"');
    expect(xRoot.headers['Content-Security-Policy']).toContain("script-src 'nonce-");

    // Concept 4 on WhatsApp / iMessage compact mobile messenger crawlers
    const waRoot = getRaw('/s/home', { host: 'dapp.higgs.global', 'user-agent': 'WhatsApp/2.24.12 i' });
    expect(waRoot.status).toBe(200);
    expect(waRoot.body).toContain('https://dapp.higgs.global/assets/og/concept-4-messenger-compact.jpg');

    // Seed a known sovereign Boson in datastoresMap and verify Concept 2 resolution
    upsertDataStore({
      storeId: '0xshare_test_store',
      storeName: 'Share Test Store',
      kvPairs: {
        payload: JSON.stringify([
          {
            id: 'boson_102',
            authorName: '@satoshi.xch',
            content: 'Merkle state reconciliation rule verified on sovereign Chia DataLayer.'
          }
        ])
      }
    });

    const bosonShare = getRaw('/s/feed/boson-102', { host: 'higgs.global', 'user-agent': 'Discordbot/2.0' });
    expect(bosonShare.status).toBe(200);
    expect(bosonShare.body).toContain('https://higgs.global/assets/og/concept-2-boson-quote.jpg');
    expect(bosonShare.body).toContain('Merkle state reconciliation rule');

    // Concept 3 on Particle Article share
    const articleShare = getRaw('/s/fermions/sovereign-social-graph', { host: 'dapp.higgs.global', 'user-agent': 'LinkedInBot/1.0' });
    expect(articleShare.status).toBe(200);
    expect(articleShare.body).toContain('https://dapp.higgs.global/assets/og/concept-3-particle-editorial.jpg');
    expect(articleShare.body).toContain('property="og:type" content="article"');

    // Concept 5 + Farcaster Frame on Arena share
    const arenaShare = getRaw('/s/arena/cal-poker', { host: 'dapp.higgs.global' });
    expect(arenaShare.status).toBe(200);
    expect(arenaShare.body).toContain('https://dapp.higgs.global/assets/og/concept-5-arena-action.jpg');
    expect(arenaShare.body).toContain('property="fc:frame" content="vNext"');
    expect(arenaShare.body).toContain('California Poker (CalPoker)');

    // Host-header spoofing falls back safely to https://dapp.higgs.global
    const spoofed = getRaw('/s/home', { host: 'evil.attacker.org' });
    expect(spoofed.body).toContain('https://dapp.higgs.global/assets/og/concept-1-sovereign-hero.jpg');
    expect(spoofed.body).not.toContain('evil.attacker.org');
  });

  it('serves oEmbed 1.0 JSON on GET /api/oembed and sanitized SVG cards on GET /api/og/card.svg', () => {
    let oembedStatus = 0;
    let oembedBody = '';
    const oembedHeaders = {};
    handleRequest(
      {
        method: 'GET',
        url: '/api/oembed?url=https%3A%2F%2Fhiggs.global%2Fs%2Ffeed%2Fboson-102',
        headers: { host: 'higgs.global' }
      },
      {
        setHeader: (k, v) => { oembedHeaders[k] = v; },
        writeHead: (s, h) => { oembedStatus = s; Object.assign(oembedHeaders, h); },
        end: (d) => { oembedBody = d || ''; }
      }
    );
    expect(oembedStatus).toBe(200);
    expect(oembedHeaders['Cross-Origin-Resource-Policy']).toBe('cross-origin');
    const parsedOembed = JSON.parse(oembedBody);
    expect(parsedOembed.version).toBe('1.0');
    expect(parsedOembed.thumbnail_url).toContain('https://higgs.global/assets/og/concept-2-boson-quote.jpg?v=');

    let svgStatus = 0;
    let svgBody = '';
    handleRequest(
      {
        method: 'GET',
        url: '/api/og/card.svg?title=%3Cscript%3Ealert(1)%3C%2Fscript%3E&author=%40satoshi.xch',
        headers: { host: 'dapp.higgs.global' }
      },
      {
        setHeader: () => {},
        writeHead: (s) => { svgStatus = s; },
        end: (d) => { svgBody = d || ''; }
      }
    );
    expect(svgStatus).toBe(200);
    expect(svgBody).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(svgBody).not.toContain('<script>');
    expect(svgBody).toContain('@satoshi.xch');
  });

  it('responds 200 with accurate Content-Length and empty body to Twitterbot HEAD preflight requests on /s/*, /api/oembed, and /api/og/card.svg', () => {
    const runHead = (url, headers = { host: 'dapp.higgs.global', 'user-agent': 'Twitterbot/1.0' }) => {
      let status = 0;
      let body = '';
      const outHeaders = {};
      handleRequest(
        { method: 'HEAD', url, headers },
        {
          setHeader: (k, v) => { outHeaders[k] = v; },
          writeHead: (s, h) => { status = s; Object.assign(outHeaders, h); },
          end: (d) => { body = d ?? ''; }
        }
      );
      return { status, headers: outHeaders, body };
    };

    const headHome = runHead('/s/home');
    expect(headHome.status).toBe(200);
    expect(headHome.headers['Content-Type']).toBe('text/html; charset=utf-8');
    expect(Number(headHome.headers['Content-Length'])).toBeGreaterThan(1000);
    expect(headHome.body).toBe('');

    const headArena = runHead('/s/arena/cal-poker');
    expect(headArena.status).toBe(200);
    expect(Number(headArena.headers['Content-Length'])).toBeGreaterThan(1000);
    expect(headArena.body).toBe('');

    const headOembed = runHead('/api/oembed?url=https%3A%2F%2Fdapp.higgs.global%2F');
    expect(headOembed.status).toBe(200);
    expect(headOembed.headers['Content-Type']).toBe('application/json; charset=utf-8');
    expect(Number(headOembed.headers['Content-Length'])).toBeGreaterThan(50);
    expect(headOembed.body).toBe('');

    const headSvg = runHead('/api/og/card.svg');
    expect(headSvg.status).toBe(200);
    expect(headSvg.headers['Content-Type']).toBe('image/svg+xml; charset=utf-8');
    expect(Number(headSvg.headers['Content-Length'])).toBeGreaterThan(200);
    expect(headSvg.body).toBe('');
  });

  it('enforces BigInt uint64 mojo precision, excludes broken get_address_balance on Coinset fallback, and verifies offers on POST /api/chia/offer-inspect', async () => {
    // 1. Exact BigInt XCH -> mojo conversion above Number.MAX_SAFE_INTEGER (~9,007.2 XCH)
    const bigFee = parseXchToMojosServer('12000.000000000001');
    expect(bigFee.ok).toBe(true);
    expect(bigFee.jsonSafe).toBe('12000000000000001');
    expect(parseXchToMojosServer('-0.1').ok).toBe(false);

    // 2. Coinset fallback strictly excludes get_address_balance and write endpoints
    expect(COINSET_SAFE_READ_ENDPOINTS.has('get_address_balance')).toBe(false);
    expect(COINSET_SAFE_READ_ENDPOINTS.has('push_tx')).toBe(false);
    expect(COINSET_SAFE_READ_ENDPOINTS.has('get_coin_record_by_name')).toBe(true);

    // 3. Server-side CAT2 TAIL verification flags counterfeit ticker impersonation
    expect(
      verifyCatAssetIdServer('0x1111111111111111111111111111111111111111111111111111111111111111', 'DIG')
        .impersonationWarning
    ).toBe(true);

    // 4. POST /api/chia/offer-inspect detects already-spent maker coins (STALE_OR_TAKEN)
    const spentCoinId = '0x' + 'c'.repeat(64);
    const mock = mcpFetchMock({
      get_offer_summary: () => ({
        summary: {
          offered_coins: [spentCoinId],
          valid_times: { max_height: 5000000 }
        }
      }),
      check_offer_validity: () => ({ valid: false }),
      get_blockchain_state: () => ({
        blockchain_state: { peak: { height: 4720500, timestamp: 1785680000 }, sync: { synced: true } }
      }),
      get_coin_record_by_name: () => ({
        coin_record: {
          coin: { amount: 1500000000000 },
          confirmed_block_index: 4720100,
          spent_block_index: 4720450,
          spent: true
        }
      })
    });
    vi.stubGlobal('fetch', mock.fn);

    const inspectRes = await postJson('/api/chia/offer-inspect', {
      offer: 'offer1qpzry9x8gf2tvdw0s3jn54khce6mua7l',
      claimedAssets: [
        {
          assetId: '0x2222222222222222222222222222222222222222222222222222222222222222',
          ticker: 'wUSDC.b'
        }
      ]
    });

    expect(inspectRes.status).toBe(200);
    expect(inspectRes.output.success).toBe(true);
    expect(inspectRes.output.status).toBe('STALE_OR_TAKEN');
    expect(inspectRes.output.alreadySpentCoins).toContain(spentCoinId);
    expect(inspectRes.output.hasCounterfeitCat).toBe(true);
    expect(inspectRes.output.securityNotes.length).toBeGreaterThanOrEqual(2);
  });

  it('enforces 5-organ SSRF proxy routing, SEALED_BY_DEFAULT wire policy, Dual-Mode SEP-2640 /api/mcp & NoMoreSlop default-ON rate limiting', async () => {
    // 1. 5-organ SSRF allowlists (dthalamus.to, dolfactory.to, liquidi.sh slash-hierarchical routes)
    expect(validateEcosystemTargetUrl('https://dthalamus.to/api/health', 'dthalamus').ok).toBe(true);
    expect(validateEcosystemTargetUrl('https://dolfactory.to/api/dolfactory/status', 'dolfactory').ok).toBe(true);
    expect(validateEcosystemTargetUrl('http://169.254.169.254/latest', 'dthalamus').ok).toBe(false);
    expect(validateEcosystemTargetUrl('https://evil.example.org/sniff', 'dolfactory').ok).toBe(false);

    let capturedTargetUrl = '';
    let capturedHeaders = {};
    vi.stubGlobal('fetch', vi.fn(async (targetUrl, opts = {}) => {
      capturedTargetUrl = String(targetUrl);
      capturedHeaders = opts.headers || {};
      return {
        status: 200,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ items: [] })
      };
    }));

    let liqStatus = 0;
    const liqResHeaders = {};
    handleRequest(
      { method: 'GET', url: '/api/liquidish/orderbook?endpoint=https://liquidi.sh', headers: { host: 'localhost:3001' } },
      { setHeader: (k, v) => { liqResHeaders[k] = v; }, writeHead: (s) => { liqStatus = s; }, end: () => {} }
    );
    await new Promise(r => setTimeout(r, 40));
    expect(liqStatus).toBe(200);
    expect(capturedTargetUrl).toBe('https://liquidi.sh/api/liquidish/orderbook');
    expect(capturedHeaders['X-Dbrain-Sealed-Sender']).toBe('1');
    expect(liqResHeaders['X-Dbrain-Wire-Policy']).toBe('SEALED_BY_DEFAULT');

    // 2. Dual-Mode SEP-2640 /api/mcp skills discovery + uniform -32602 zero-enumeration-oracle error
    const mcpInit = await postJson('/api/mcp', {
      jsonrpc: '2.0',
      id: 10,
      method: 'initialize',
      params: { protocolVersion: '2026-07-28' }
    });
    expect(mcpInit.status).toBe(200);
    expect(mcpInit.output.result.protocolVersion).toBe('2026-07-28');
    expect(mcpInit.output.result.capabilities.extensions['io.modelcontextprotocol/skills']).toBeDefined();

    const skillsList = await postJson('/api/mcp', { jsonrpc: '2.0', id: 11, method: 'skills/list', params: {} });
    expect(skillsList.output.result.skills.length).toBe(5);

    const missingSkill = await postJson('/api/mcp', {
      jsonrpc: '2.0',
      id: 12,
      method: 'resources/read',
      params: { uri: 'skill://capsules/CAP-PRIVATE-999/SKILL.md' }
    });
    expect(missingSkill.output.error.code).toBe(-32602);

    const chaffCall = await postJson('/api/mcp', {
      jsonrpc: '2.0',
      id: 13,
      method: 'tools/call',
      params: { name: 'higgs_verify_vno_chaff', arguments: { byteLength: 4096, isCoverChaff: true } }
    });
    expect(chaffCall.output.result.structuredContent.chaffDiscarded).toBe(true);

    // 3. NoMoreSlop Pre-Ship Quality Gate Parity: Default-ON POST /api/* 429 + Retry-After: 60 (XFF-spoof-proof) + repo files
    resetServerRateLimits();
    let lastFloodStatus = 0;
    let lastFloodHeaders = {};
    for (let i = 0; i <= 300; i++) {
      const req = {
        method: 'POST',
        url: '/api/mcp',
        socket: { remoteAddress: '198.51.100.88' },
        // Attempt X-Forwarded-For spoofing on every request — must NOT bypass rate limit when TRUST_PROXY !== 'true'
        headers: { host: 'localhost:3001', 'x-forwarded-for': `203.0.113.${i % 250}` },
        on: (ev, cb) => {
          if (ev === 'data') cb(JSON.stringify({ jsonrpc: '2.0', id: i, method: 'skills/list' }));
          if (ev === 'end') cb();
        }
      };
      const resHeaders = {};
      handleRequest(req, {
        setHeader: (k, v) => { resHeaders[k.toLowerCase()] = v; },
        writeHead: (s, h = {}) => {
          lastFloodStatus = s;
          for (const [hk, hv] of Object.entries(h)) resHeaders[hk.toLowerCase()] = hv;
          lastFloodHeaders = resHeaders;
        },
        end: () => {}
      });
    }
    expect(lastFloodStatus).toBe(429);
    expect(lastFloodHeaders['retry-after']).toBe('60');

    let metricsBody = '';
    handleRequest(
      { method: 'GET', url: '/metrics', headers: { host: 'localhost:3001' } },
      { setHeader: () => {}, writeHead: () => {}, end: (d) => { metricsBody = d || ''; } }
    );
    expect(metricsBody).toContain('higgs_http_rate_limited_total');
    expect(metricsBody).toContain('dolfactory_vno_chaff_discarded_total');

    const rootDir = process.cwd();
    expect(fs.existsSync(path.join(rootDir, '.agent', 'skills', 'no-more-slop-gate', 'SKILL.md'))).toBe(true);
    expect(fs.readFileSync(path.join(rootDir, 'AGENTS.md'), 'utf8')).toContain('NoMoreSlop Pre-Ship Quality Gate');
    expect(fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8')).toContain('.fallow/');
    resetServerRateLimits();
  });
});


