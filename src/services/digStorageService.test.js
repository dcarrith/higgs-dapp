import { describe, it, expect, beforeEach } from 'vitest';
import {
  sanitizeBoson,
  mergeBosonLists,
  mergeDataStores,
  sanitizeDataStoresForLocalStorage,
  saveStoresToPersistentStorage,
  loadStoresFromLocalStorage,
  recordRetractedBosonId,
  isBosonRetracted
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

  it('mergeDataStores matches stores by storeName even if storeId differs across sessions', () => {
    const session1Stores = [
      {
        storeId: '0xrandom_session_1',
        storeName: 'Bosons Feed Store',
        kvPairs: {
          type: 'social_feed',
          payload: JSON.stringify([
            {
              id: 'b_fact_1',
              content: 'Is quantum decoherence preventable? @quarky',
              replies: [
                {
                  id: 'reply_quarky_123',
                  authorName: '@quarky',
                  text: '🔬 Quarky Fact Check: Decoherence is governed by environmental coupling...',
                  isAi: true
                }
              ]
            }
          ])
        }
      }
    ];

    const session2Stores = [
      {
        storeId: '0xrandom_session_2',
        storeName: 'Bosons Feed Store',
        kvPairs: {
          type: 'social_feed',
          payload: JSON.stringify([
            {
              id: 'b_fact_1',
              content: 'Is quantum decoherence preventable? @quarky',
              replies: []
            }
          ])
        }
      }
    ];

    const merged = mergeDataStores(session1Stores, session2Stores);
    expect(merged).toHaveLength(1);
    expect(merged[0].storeName).toBe('Bosons Feed Store');
    const payload = JSON.parse(merged[0].kvPairs.payload);
    expect(payload).toHaveLength(1);
    expect(payload[0].replies).toHaveLength(1);
    expect(payload[0].replies[0].authorName).toBe('@quarky');
    expect(payload[0].replies[0].text).toContain('Quarky Fact Check');
  });

  it('persists standard Quarky fact-check replies across persistent storage serialization and reload', () => {
    const factCheckParticle = {
      id: 'boson_fact_check_99',
      author: 'xch1testuser',
      authorName: 'PhysicsExplorer',
      content: 'Can Chia DataLayer replicate Merkle trees at 18ms latency? @quarky',
      timestamp: 'Just now',
      likes: 5,
      entangles: 2,
      replies: [
        {
          id: 'reply_user_1',
          author: 'xch1testuser',
          authorName: 'PhysicsExplorer',
          text: '@quarky please verify',
          timestamp: 'Just now'
        },
        {
          id: 'reply_quarky_standard',
          author: 'did:chia:quarky_ai_halo',
          authorName: '@quarky',
          text: '🔬 **Quarky Fact-Check Verification**\n\nVerified 32-byte Merkle tree root hash across DIG P2P nodes. Superposition delta confirms state reconciliation uptime at 99.98%. - @quarky',
          timestamp: 'Just now',
          isAi: true
        }
      ]
    };

    const initialDataStores = [
      {
        storeId: '0x1000000000000000000000000000000000000000000000000000000000000001',
        storeName: 'Bosons Feed Store',
        kvPairs: {
          type: 'social_feed',
          records_count: '1',
          payload: JSON.stringify([factCheckParticle])
        }
      }
    ];

    saveStoresToPersistentStorage(initialDataStores);
    const loadedStores = loadStoresFromLocalStorage();
    expect(loadedStores).not.toBeNull();
    expect(loadedStores).toHaveLength(1);

    const loadedPayload = JSON.parse(loadedStores[0].kvPairs.payload);
    expect(loadedPayload).toHaveLength(1);
    expect(loadedPayload[0].id).toBe('boson_fact_check_99');
    expect(loadedPayload[0].replies).toHaveLength(2);
    expect(loadedPayload[0].replies[1].authorName).toBe('@quarky');
    expect(loadedPayload[0].replies[1].isAi).toBe(true);
    expect(loadedPayload[0].replies[1].text).toContain('Quarky Fact-Check Verification');
  });

  it('permanently excludes retracted particles and prevents resurrection across merges and seed deployments', () => {
    // Record particle as retracted
    recordRetractedBosonId('boson_deleted_101');
    expect(isBosonRetracted('boson_deleted_101')).toBe(true);

    const baseList = [];
    const incomingFromOldDeploymentOrRelay = [
      {
        id: 'boson_deleted_101',
        content: 'This particle was deleted by author',
        replies: []
      },
      {
        id: 'boson_active_102',
        content: 'This particle is active',
        replies: []
      }
    ];

    const merged = mergeBosonLists(baseList, incomingFromOldDeploymentOrRelay, false);
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe('boson_active_102');
    expect(merged.some(b => b.id === 'boson_deleted_101')).toBe(false);
  });

  it('mergeDataStores reconciles retracted_ids and strips deleted particles from social feed', () => {
    const localStore = {
      storeId: '0x1000000000000000000000000000000000000000000000000000000000000001',
      storeName: 'Bosons Feed Store',
      kvPairs: {
        type: 'social_feed',
        retracted_ids: JSON.stringify(['boson_retracted_777']),
        payload: JSON.stringify([
          { id: 'boson_active_888', content: 'Active particle', replies: [] }
        ])
      }
    };

    const remoteStoreWithOldUnretractedCopy = {
      storeId: '0x1000000000000000000000000000000000000000000000000000000000000001',
      storeName: 'Bosons Feed Store',
      kvPairs: {
        type: 'social_feed',
        payload: JSON.stringify([
          { id: 'boson_retracted_777', content: 'Old particle to be removed', replies: [] },
          { id: 'boson_active_888', content: 'Active particle', replies: [] }
        ])
      }
    };

    const mergedStores = mergeDataStores([localStore], [remoteStoreWithOldUnretractedCopy]);
    expect(mergedStores).toHaveLength(1);
    const parsedPayload = JSON.parse(mergedStores[0].kvPairs.payload);
    expect(parsedPayload).toHaveLength(1);
    expect(parsedPayload[0].id).toBe('boson_active_888');
    expect(parsedPayload.some(b => b.id === 'boson_retracted_777')).toBe(false);
  });

  it('mergeBosonLists sorts bosons with most recent creation date first', () => {
    const older = { id: 'boson_1700000000000', content: 'Older post', createdAtTimestamp: 1700000000000, replies: [] };
    const newer = { id: 'boson_1720000000000', content: 'Newer post', createdAtTimestamp: 1720000000000, replies: [] };

    const merged = mergeBosonLists([older], [newer], false);
    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe('boson_1720000000000');
    expect(merged[1].id).toBe('boson_1700000000000');
  });

  it('mergeBosonLists resurfaces an older boson when it receives a new comment/reply', () => {
    const olderWithNewReply = {
      id: 'boson_1700000000000',
      content: 'Older post that just got commented on',
      createdAtTimestamp: 1700000000000,
      replies: [
        { id: 'reply_1730000000000', text: 'Fresh comment!', createdAtTimestamp: 1730000000000 }
      ]
    };

    const mediumNewerWithoutReplies = {
      id: 'boson_1720000000000',
      content: 'Medium post without comments',
      createdAtTimestamp: 1720000000000,
      replies: []
    };

    const merged = mergeBosonLists([mediumNewerWithoutReplies], [olderWithNewReply], false);
    expect(merged).toHaveLength(2);
    // The older boson with the newer reply should be sorted first!
    expect(merged[0].id).toBe('boson_1700000000000');
    expect(merged[1].id).toBe('boson_1720000000000');
  });

  it('mergeDataStores preserves exact array reference on unchanged relay polls to prevent memory/IDB churn', () => {
    const baseStores = [
      {
        storeId: '0xfeed',
        storeName: 'Bosons Feed Store',
        rootHash: null,
        onChainStoreId: null,
        onChainRootHash: null,
        anchored: false,
        anchorTxId: null,
        mirrors: 0,
        lastSynced: 1700000000000,
        kvPairs: {
          type: 'social_feed',
          records_count: '1',
          payload: JSON.stringify([{ id: 'b1', content: 'Stable particle', replies: [] }])
        }
      }
    ];

    const identicalPollSnapshot = [
      {
        storeId: '0xfeed',
        storeName: 'Bosons Feed Store',
        rootHash: null,
        onChainStoreId: null,
        onChainRootHash: null,
        anchored: false,
        anchorTxId: null,
        mirrors: 0,
        lastSynced: 1700000005000,
        kvPairs: {
          type: 'social_feed',
          records_count: '1',
          payload: JSON.stringify([{ id: 'b1', content: 'Stable particle', replies: [] }])
        }
      }
    ];

    // First reconciliation normalizes default counters; every subsequent unchanged poll must return the exact same array reference
    const syncedOnce = mergeDataStores(baseStores, identicalPollSnapshot);
    const secondPoll = mergeDataStores(syncedOnce, identicalPollSnapshot);
    const thirdPoll = mergeDataStores(secondPoll, identicalPollSnapshot);
    expect(secondPoll).toBe(syncedOnce);
    expect(thirdPoll).toBe(syncedOnce);
  });
});

