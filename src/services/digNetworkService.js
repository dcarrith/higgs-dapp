/**
 * Decentralized Information Asset Infrastructure (DIG) Network Relay & Cross-Device P2P Sync Service
 * Handles multi-tab BroadcastChannel relay, public relay endpoint interactions (https://data.higgs.global),
 * and P2P DIG DataStore state propagation across devices.
 */

const DIG_RELAY_ENDPOINT = 'https://data.higgs.global/api/datastores';
const BROADCAST_CHANNEL_NAME = 'higgs_dig_p2p_relay';

let broadcastChannel = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
  } catch (e) {
    console.warn('BroadcastChannel initialization deferred:', e);
  }
}

// In-memory fallback shared memory pool for local relay simulation
const inMemoryStoreRelay = new Map();

/**
 * Broadcasts a DIG DataStore update across multi-tab channel and remote relay
 */
export async function pushDataStoreUpdate(store) {
  if (!store || !store.storeId) return false;

  // 1. Save to in-memory local relay (keyed by both storeId and storeName)
  const updatedStoreWithTs = {
    ...store,
    lastSynced: store.lastSynced || Date.now()
  };
  if (store.storeId) inMemoryStoreRelay.set(store.storeId, updatedStoreWithTs);
  if (store.storeName) inMemoryStoreRelay.set(store.storeName, updatedStoreWithTs);

  // 2. Broadcast to other open browser tabs on same host
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'DIG_DATASTORE_MUTATION',
        store,
        timestamp: Date.now()
      });
    } catch (e) {
      console.warn('Failed to post message to BroadcastChannel:', e);
    }
  }

  // 3. Push to public DIG network relay endpoint (https://data.higgs.global/api/datastores)
  if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      await fetch(DIG_RELAY_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          storeId: store.storeId,
          storeName: store.storeName,
          rootHash: store.rootHash,
          kvPairs: store.kvPairs,
          updatedAt: new Date().toISOString()
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
    } catch (e) {
      // Graceful fallback when remote DIG node is offline
    }
  }

  return true;
}

/**
 * Fetches remote DIG DataStore updates from https://data.higgs.global or memory relay
 */
export async function fetchRemoteDataStores() {
  const remoteStores = [];

  // 1. Collect from local memory pool
  for (const store of inMemoryStoreRelay.values()) {
    remoteStores.push(store);
  }

  // 2. Fetch from public DIG relay network endpoint
  if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(DIG_RELAY_ENDPOINT, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const payload = await res.json();
        if (Array.isArray(payload)) {
          payload.forEach(ds => {
            if (ds && ds.storeId) {
              remoteStores.push(ds);
            }
          });
        }
      }
    } catch (e) {
      // Return local relay stores on connection timeout
    }
  }

  return remoteStores;
}

/**
 * Subscribes to cross-tab BroadcastChannel messages for real-time DIG updates
 */
export function subscribeToDigRelay(callback) {
  if (!broadcastChannel || typeof callback !== 'function') return () => {};

  const handler = (event) => {
    if (event.data && event.data.type === 'DIG_DATASTORE_MUTATION' && event.data.store) {
      callback(event.data.store);
    }
  };

  broadcastChannel.addEventListener('message', handler);
  return () => {
    broadcastChannel.removeEventListener('message', handler);
  };
}
