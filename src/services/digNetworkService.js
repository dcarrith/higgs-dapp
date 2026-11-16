/**
 * Decentralized Information Asset Infrastructure (DIG) Network Relay & Cross-Device P2P Sync Service
 * Handles Streamable HTTP chunked replication, multi-tab BroadcastChannel relay,
 * and Chia DataLayer DIG Gateway synchronization across browsers and devices.
 */

export const DIG_RELAY_ENDPOINT = typeof window !== 'undefined' && window.location?.origin
  ? `${window.location.origin}/api/datastores`
  : 'https://data.higgs.global/api/datastores';

export const DIG_STREAM_ENDPOINT = typeof window !== 'undefined' && window.location?.origin
  ? `${window.location.origin}/api/datastores/stream`
  : 'https://data.higgs.global/api/datastores/stream';

export const BROADCAST_CHANNEL_NAME = 'higgs_dig_p2p_relay';

let broadcastChannel = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
  } catch (e) {
    console.warn('[DIG Network] BroadcastChannel initialization deferred:', e);
  }
}

// In-memory fallback shared memory pool for local relay simulation
export const inMemoryStoreRelay = new Map();

/**
 * Broadcasts a DIG DataStore update across multi-tab channel, Streamable HTTP Gateway, and remote relay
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

  // 2. Broadcast to other open browser tabs on same host via BroadcastChannel
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'DIG_DATASTORE_MUTATION',
        store: updatedStoreWithTs,
        timestamp: Date.now()
      });
    } catch (e) {
      console.warn('[DIG Network] Failed to post message to BroadcastChannel:', e);
    }
  }

  // 3. Push to DIG DataLayer Gateway REST API endpoint
  if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      await fetch(DIG_RELAY_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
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
 * Fetches remote DIG DataStore updates from DIG DataLayer Gateway or memory relay
 */
export async function fetchRemoteDataStores() {
  const remoteStores = [];

  // 1. Collect from local memory pool
  for (const store of inMemoryStoreRelay.values()) {
    remoteStores.push(store);
  }

  // 2. Fetch from DIG DataLayer Gateway endpoint
  if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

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

const MAX_STREAM_BUFFER_CHARS = 8 * 1024 * 1024; // 8 MB safety ceiling against unbounded stream buffer growth

/**
 * Subscribes to live Streamable HTTP chunks (NDJSON) from DIG DataLayer Gateway
 * Uses fetch() with ReadableStream for low-latency, real-time cross-browser replication.
 */
export function subscribeToStreamableRelay(callback) {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function' || typeof callback !== 'function') {
    return () => {};
  }

  let isCancelled = false;
  let abortController = new AbortController();
  let reconnectTimerId = null;

  const scheduleReconnect = () => {
    if (isCancelled) return;
    if (reconnectTimerId) clearTimeout(reconnectTimerId);
    reconnectTimerId = setTimeout(() => {
      reconnectTimerId = null;
      if (!isCancelled) connect();
    }, 4000);
  };

  const connect = async () => {
    if (isCancelled) return;
    abortController = new AbortController();
    let reader = null;

    try {
      const res = await fetch(DIG_STREAM_ENDPOINT, {
        method: 'GET',
        headers: { 'Accept': 'application/x-ndjson' },
        signal: abortController.signal
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP stream status ${res.status}`);
      }

      reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (!isCancelled) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        if (buffer.length > MAX_STREAM_BUFFER_CHARS) {
          buffer = '';
          throw new Error('NDJSON stream buffer exceeded 8MB ceiling');
        }
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep incomplete trailing fragment in buffer

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const data = JSON.parse(trimmed);
            if (data.type === 'INIT_SNAPSHOT' && Array.isArray(data.stores)) {
              if (callback.acceptsBatch) {
                callback({ type: 'INIT_SNAPSHOT_BATCH', stores: data.stores });
              } else {
                data.stores.forEach(store => callback(store));
              }
            } else if (data.type === 'DATASTORE_MUTATION' && data.store) {
              callback(data.store);
            } else if (data.type === 'PARTICLE_RETRACTED' && data.id) {
              callback({ type: 'PARTICLE_RETRACTED', id: data.id });
            }
          } catch (err) {
            console.warn('[DIG Stream] Error parsing NDJSON chunk:', err);
          }
        }
      }
      if (!isCancelled) {
        scheduleReconnect();
      }
    } catch (err) {
      if (isCancelled || err?.name === 'AbortError') return;
      scheduleReconnect();
    } finally {
      if (reader) {
        try { await reader.cancel(); } catch (e) {}
        try { reader.releaseLock(); } catch (e) {}
      }
    }
  };

  connect();

  return () => {
    isCancelled = true;
    if (reconnectTimerId) {
      clearTimeout(reconnectTimerId);
      reconnectTimerId = null;
    }
    try { abortController.abort(); } catch (e) {}
  };
}

/**
 * Subscribes to cross-tab BroadcastChannel messages for local multi-tab sync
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
