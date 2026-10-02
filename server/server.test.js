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
});

