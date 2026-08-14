import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  sanitizeBoson,
  mergeBosonLists,
  mergeDataStores,
  sanitizeDataStoresForLocalStorage,
  saveStoresToPersistentStorage,
  loadStoresFromLocalStorage
} from './digStorageService';

describe('DIG DataStore Storage Service', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('sanitizeBoson removes pending and thinking placeholder replies', () => {
    const raw = {
      id: 'b1',
      content: 'test',
      replies: [
        { id: 'pending_1', text: '@quarky is thinking...', isPending: true },
        { id: 'r1', text: 'Real reply', isPending: false }
      ]
    };
    const clean = sanitizeBoson(raw);
    expect(clean.replies).toHaveLength(1);
    expect(clean.replies[0].id).toBe('r1');
  });

  it('mergeBosonLists merges particles and preserves completed replies and image URLs', () => {
    const base = [
      {
        id: 'b100',
        content: '@quarky draw a galaxy',
        image: 'http://example.com/user_input.jpg',
        replies: [{ id: 'pending_100', text: '@quarky is thinking...', isPending: true }]
      }
    ];

    const incoming = [
      {
        id: 'b100',
        content: '@quarky draw a galaxy',
        image: 'http://example.com/user_input.jpg',
        replies: [
          {
            id: 'reply_quarky_999',
            authorName: '@quarky',
            text: '![Generated Image](http://quarky.higgs.global:8188/view?filename=galaxy.png)',
            image: 'http://quarky.higgs.global:8188/view?filename=galaxy.png',
            isAi: true
          }
        ]
      }
    ];

    const merged = mergeBosonLists(base, incoming, false);
    expect(merged).toHaveLength(1);
    expect(merged[0].replies).toHaveLength(1);
    expect(merged[0].replies[0].id).toBe('reply_quarky_999');
    expect(merged[0].replies[0].image).toBe('http://quarky.higgs.global:8188/view?filename=galaxy.png');
  });

  it('sanitizeDataStoresForLocalStorage strips oversized base64 data URLs to prevent quota errors', () => {
    const hugeBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(150000);
    const stores = [
      {
        storeId: '0x123',
        storeName: 'Bosons Feed Store',
        kvPairs: {
          payload: JSON.stringify([
            {
              id: 'b1',
              image: hugeBase64,
              replies: [{ id: 'r1', text: 'Clean text', image: hugeBase64 }]
            }
          ])
        }
      }
    ];

    const sanitized = sanitizeDataStoresForLocalStorage(stores);
    const parsedPayload = JSON.parse(sanitized[0].kvPairs.payload);
    expect(parsedPayload[0].image).toBeNull();
    expect(parsedPayload[0].replies[0].image).toBeNull();
    expect(parsedPayload[0].replies[0].text).toBe('Clean text');
  });

  it('saveStoresToPersistentStorage saves to localStorage and loads synchronously', () => {
    const stores = [
      {
        storeId: '0xabc',
        storeName: 'Bosons Feed Store',
        kvPairs: { payload: JSON.stringify([{ id: 'b_test', content: 'hello', replies: [{ id: 'r1', text: 'hi' }] }]) }
      }
    ];

    saveStoresToPersistentStorage(stores);
    const loaded = loadStoresFromLocalStorage();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].storeId).toBe('0xabc');
    const payload = JSON.parse(loaded[0].kvPairs.payload);
    expect(payload[0].replies).toHaveLength(1);
    expect(payload[0].replies[0].text).toBe('hi');
  });

  it('mergeDataStores deeply reconciles replicated DIG DataStores without dropping replies', () => {
    const localStores = [
      {
        storeId: '0xfeed',
        storeName: 'Bosons Feed Store',
        kvPairs: {
          type: 'social_feed',
          payload: JSON.stringify([
            { id: 'b1', content: 'hello @quarky', replies: [{ id: 'r1', text: 'reply 1' }] }
          ])
        }
      }
    ];

    const remoteStores = [
      {
        storeId: '0xfeed',
        storeName: 'Bosons Feed Store',
        kvPairs: {
          type: 'social_feed',
          payload: JSON.stringify([
            { id: 'b1', content: 'hello @quarky', replies: [{ id: 'r2', text: 'reply 2' }] },
            { id: 'b2', content: 'particle 2', replies: [] }
          ])
        }
      }
    ];

    const merged = mergeDataStores(localStores, remoteStores);
    expect(merged).toHaveLength(1);
    const parsed = JSON.parse(merged[0].kvPairs.payload);
    expect(parsed).toHaveLength(2);
    const b1 = parsed.find(b => b.id === 'b1');
    expect(b1.replies).toHaveLength(2);
  });
});
