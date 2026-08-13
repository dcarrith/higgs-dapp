import { describe, it, expect, vi } from 'vitest';
import { pushDataStoreUpdate, fetchRemoteDataStores, subscribeToDigRelay } from './digNetworkService';

describe('digNetworkService', () => {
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

  it('subscribes and unsubscribes from BroadcastChannel without throwing', () => {
    const cb = vi.fn();
    const unsubscribe = subscribeToDigRelay(cb);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
  });
});
