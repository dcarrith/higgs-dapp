import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  pushDataStoreUpdate,
  fetchRemoteDataStores,
  subscribeToDigRelay,
  subscribeToStreamableRelay,
  inMemoryStoreRelay
} from './digNetworkService';

describe('digNetworkService', () => {
  beforeEach(() => {
    inMemoryStoreRelay.clear();
    vi.restoreAllMocks();
  });

  it('pushes DataStore updates to local relay and returns true', async () => {
    const mockStore = {
      storeId: '0x1234567890abcdef',
      storeName: 'Test DataStore',
      rootHash: '0xabc123',
      kvPairs: { type: 'test', payload: '[]' }
    };

    const result = await pushDataStoreUpdate(mockStore);
    expect(result).toBe(true);

    const remoteStores = await fetchRemoteDataStores();
    expect(remoteStores.some(ds => ds.storeId === '0x1234567890abcdef')).toBe(true);
  });

  it('handles invalid or empty store gracefully', async () => {
    const result = await pushDataStoreUpdate(null);
    expect(result).toBe(false);
  });

  it('fetches remote DataStores from API when available', async () => {
    const mockApiResponse = [
      { storeId: 'store_remote_1', storeName: 'Remote Store', kvPairs: {} }
    ];

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockApiResponse
    });

    const stores = await fetchRemoteDataStores();
    expect(stores.some(s => s.storeId === 'store_remote_1')).toBe(true);
  });

  it('subscribes and unsubscribes from BroadcastChannel without throwing', () => {
    const cb = vi.fn();
    const unsubscribe = subscribeToDigRelay(cb);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
  });

  it('subscribes to Streamable HTTP NDJSON chunks and emits data to callback', async () => {
    const mockStore = { storeId: 'store_stream_1', storeName: 'Streamed Store', kvPairs: {} };
    const chunks = [
      JSON.stringify({ type: 'INIT_SNAPSHOT', stores: [mockStore] }) + '\n',
      JSON.stringify({ type: 'DATASTORE_MUTATION', store: { ...mockStore, lastSynced: 9999 } }) + '\n',
      JSON.stringify({ type: 'PARTICLE_RETRACTED', id: 'boson_retracted_1' }) + '\n'
    ];

    const encoder = new TextEncoder();
    let chunkIndex = 0;

    const mockReadableStream = new ReadableStream({
      pull(controller) {
        if (chunkIndex < chunks.length) {
          controller.enqueue(encoder.encode(chunks[chunkIndex]));
          chunkIndex++;
        } else {
          controller.close();
        }
      }
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      body: mockReadableStream
    });

    const received = [];
    const unsubscribe = subscribeToStreamableRelay((data) => {
      received.push(data);
    });

    // Wait a tick for stream reading
    await new Promise(r => setTimeout(r, 50));

    expect(received.length).toBe(3);
    expect(received[0].storeId).toBe('store_stream_1');
    expect(received[1].storeId).toBe('store_stream_1');
    expect(received[2].type).toBe('PARTICLE_RETRACTED');

    unsubscribe();
  });

  it('handles stream connection error and recovers gracefully', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network error'));

    const cb = vi.fn();
    const unsubscribe = subscribeToStreamableRelay(cb);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
  });
});
