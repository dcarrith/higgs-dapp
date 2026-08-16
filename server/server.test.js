import { describe, it, expect, beforeEach } from 'vitest';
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

  it('upserts a new sovereign datastore and recalculates root hash', () => {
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
    expect(result.kvPairs.records_count).toBe('1');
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

