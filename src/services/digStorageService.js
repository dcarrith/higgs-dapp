/**
 * DIG DataStore Dual-Layer Storage Service
 * Provides robust dual-layer persistence (synchronous LocalStorage + asynchronous IndexedDB)
 * with automated quota management, payload sanitization, and deep particle & reply reconciliation.
 */


const LOCALSTORAGE_KEY = 'higgs_dapp_datastores';
const IDB_NAME = 'higgs_dig_idb';
const IDB_VERSION = 1;
const IDB_STORE_NAME = 'datastores';

const RETRACTED_BOSONS_KEY = 'higgs_dapp_retracted_bosons';

// Initial Seeded DIG DataStores Payload Records with historical static dates
export const INITIAL_BOSONS_SEED = [
  {
    id: 'boson_103',
    author: 'xch1a8f9e0d1c2b3a4f5e6d7c8b9a0f1e2d3c4b5a6',
    authorName: 'BioHazard_Dev',
    content: 'Graphic medical trauma simulation: battlefield injury surgery with detailed incisions and bloodstream hemorrhage analysis.',
    timestamp: 'Aug 2, 2026',
    createdAt: '2026-08-02T14:00:00.000Z',
    createdAtTimestamp: 1785679200000,
    updatedAtTimestamp: 1785679200000,
    likes: 31,
    entangles: 8,
    signature: null,
    merkleRoot: null,
    synced: true,
    contentRating: 'mature_18',
    safetyCategory: 'violence_gore',
    requiresAgeVerification: true,
    isMature: true,
    security_policies: {
      verification_provider: 'not.bot',
      active_threshold: 'age_over_18',
      polymorphic_rules: {
        age_over_13: { action: 'allow_merge', fallback: 'sandbox_content' },
        age_over_18: { action: 'allow_merge', fallback: 'sandbox_content' },
        age_over_21: { action: 'allow_merge', fallback: 'drop_capsule' }
      }
    },
    replies: [
      {
        id: 'r_mat_1',
        author: 'xch1z9y8x7w6v5u4t3s2r1q0p9o8n7m6l5k4j3h2',
        authorName: 'SurgicalAI_Researcher',
        text: 'Reviewing raw surgical artery incision prompt parameters and volumetric coagulation rates.',
        timestamp: 'Aug 2, 2026',
        createdAt: '2026-08-02T14:10:00.000Z',
        createdAtTimestamp: 1785679800000,
        contentRating: 'mature_18',
        safetyCategory: 'violence_gore',
        requiresAgeVerification: true,
        isMature: true
      },
      {
        id: 'r_mat_2',
        author: 'did:chia:quarky_ai_halo',
        authorName: '@quarky',
        text: '🔬 **Quarky Aegis Analysis**: Anatomical trauma model telemetry verified. 3D vascular reconstruction mesh validated on testnet11.',
        timestamp: 'Aug 2, 2026',
        createdAt: '2026-08-02T14:12:00.000Z',
        createdAtTimestamp: 1785679920000,
        isAi: true,
        contentRating: 'mature_18',
        safetyCategory: 'violence_gore',
        requiresAgeVerification: true,
        isMature: true
      }
    ]
  },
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
    signature: null,
    merkleRoot: null,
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
    signature: null,
    merkleRoot: null,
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
    signature: null,
    merkleRoot: null,
    synced: true,
    replies: []
  }
];

let inMemoryRetractedIds = new Set();
if (typeof window !== 'undefined') {
  try {
    const raw = localStorage.getItem(RETRACTED_BOSONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach(id => inMemoryRetractedIds.add(String(id).toLowerCase()));
      }
    }
  } catch (e) {}
}

/**
 * Returns all currently retracted Boson particle IDs
 */
export function getRetractedBosonIds() {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(RETRACTED_BOSONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach(id => inMemoryRetractedIds.add(String(id).toLowerCase()));
        }
      }
    } catch (e) {}
  }
  return Array.from(inMemoryRetractedIds);
}

/**
 * Permanently records a particle ID or content hash as retracted (CRDT tombstone)
 */
export function recordRetractedBosonId(id) {
  if (!id) return;
  const idStr = String(id).toLowerCase();
  inMemoryRetractedIds.add(idStr);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(RETRACTED_BOSONS_KEY, JSON.stringify(Array.from(inMemoryRetractedIds)));
    } catch (e) {}
  }
}

/**
 * Checks if a particle or ID has been retracted/deleted
 */
export function isBosonRetracted(itemOrId, customRetractedSet = null) {
  if (!itemOrId) return false;
  const id = typeof itemOrId === 'string' ? itemOrId.toLowerCase() : (itemOrId.id ? String(itemOrId.id).toLowerCase() : null);
  const isFlagged = typeof itemOrId === 'object' && (itemOrId.isRetracted === true || itemOrId.deleted === true);
  if (isFlagged) return true;

  if (id && inMemoryRetractedIds.has(id)) return true;
  if (id && customRetractedSet && customRetractedSet.has(id)) return true;

  if (typeof itemOrId === 'object' && itemOrId.content) {
    const contentLower = String(itemOrId.content).trim().toLowerCase();
    if (inMemoryRetractedIds.has(contentLower)) return true;
    if (customRetractedSet && customRetractedSet.has(contentLower)) return true;
  }
  return false;
}

/**
 * Opens the DIG IndexedDB instance
 */
function openDigIndexedDb() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      return resolve(null);
    }
    try {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME, { keyPath: 'storeId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

/**
 * Sanitizes a single Boson particle to ensure valid structure and strip transient pending states
 */
export function sanitizeBoson(boson) {
  if (!boson || typeof boson !== 'object') return boson;
  const cleanReplies = Array.isArray(boson.replies)
    ? boson.replies.filter(r => !r.isPending && r.text !== '@quarky is thinking...' && !String(r.id || '').startsWith('pending_'))
    : [];
  return {
    ...boson,
    replies: cleanReplies
  };
}

/**
 * Deep merges two lists of Boson particles, preserving all unique completed replies and highest counts,
 * while strictly excluding retracted/deleted particles (tombstones).
 */
export function mergeBosonLists(baseList = [], incomingList = [], retainPendingFromBase = false, additionalRetractedIds = []) {
  const map = new Map();

  const retractedSet = new Set([
    ...getRetractedBosonIds(),
    ...(Array.isArray(additionalRetractedIds) ? additionalRetractedIds.map(id => String(id).toLowerCase()) : [])
  ]);

  const findExistingKey = (item) => {
    if (!item) return null;
    const directIdKey = item.id ? String(item.id).toLowerCase() : null;
    if (directIdKey && map.has(directIdKey)) return directIdKey;

    const itemContent = item.content || item.text;
    if (itemContent && String(itemContent).trim() !== '') {
      const contentLower = String(itemContent).trim().toLowerCase();
      for (const [key, val] of map.entries()) {
        const valContent = val.content || val.text;
        if (valContent && String(valContent).trim().toLowerCase() === contentLower) {
          return key;
        }
      }
    }
    return directIdKey || (itemContent ? String(itemContent).toLowerCase() : null);
  };

  const processList = (list, isBase) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || (!item.id && !item.content && !item.text)) continue;
      if (isBosonRetracted(item, retractedSet)) continue; // Never resurrect retracted particles
      const targetKey = findExistingKey(item) || String(item.id || item.content || item.text || '').toLowerCase();
      const existing = map.get(targetKey);

      const itemReplies = Array.isArray(item.replies) ? [...item.replies] : [];
      const cleanReplies = itemReplies.filter(r => !r.isPending && r.text !== '@quarky is thinking...' && !String(r.id || '').startsWith('pending_'));

      if (!existing) {
        map.set(targetKey, {
          ...item,
          replies: isBase && retainPendingFromBase ? itemReplies : cleanReplies
        });
      } else {
        const repliesMap = new Map();

        const findReplyKey = (reply) => {
          if (!reply) return null;
          const directRId = reply.id ? String(reply.id).toLowerCase() : null;
          if (directRId && repliesMap.has(directRId)) return directRId;

          if (reply.text && String(reply.text).trim() !== '') {
            const textLower = String(reply.text).trim().toLowerCase();
            for (const [rk, rv] of repliesMap.entries()) {
              if (rv.text && String(rv.text).trim().toLowerCase() === textLower) {
                return rk;
              }
            }
          }
          return directRId || (reply.text ? String(reply.text).toLowerCase() : null);
        };

        (existing.replies || []).forEach(r => {
          if (!r) return;
          const rKey = findReplyKey(r) || String(r.id || r.text || '');
          if (rKey) repliesMap.set(rKey, r);
        });

        cleanReplies.forEach(r => {
          if (!r) return;
          const rKey = findReplyKey(r) || String(r.id || r.text || '');
          if (!rKey) return;
          const prev = repliesMap.get(rKey);
          if (!prev || (prev.isPending && !r.isPending) || (!prev.image && r.image)) {
            repliesMap.set(rKey, { ...prev, ...r });
          }
        });

        // Retain any fresh pending AI reply from base that has not yet been replaced by its completed counterpart
        if (retainPendingFromBase) {
          const nowMs = Date.now();
          (existing.replies || []).filter(r => r.isPending).forEach(p => {
            const pAgeMs = p.createdAtTimestamp ? nowMs - p.createdAtTimestamp : 0;
            if (p.id && !repliesMap.has(p.id) && pAgeMs < 600000) {
              repliesMap.set(p.id, p);
            }
          });
        }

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

        map.set(targetKey, {
          ...existing,
          ...item,
          image: bestImage,
          likes: Math.max(existing.likes || 0, item.likes || 0),
          entangles: Math.max(existing.entangles || 0, item.entangles || 0),
          createdAtTimestamp: maxCreatedAt > 0 ? maxCreatedAt : (item.createdAtTimestamp || existing.createdAtTimestamp),
          updatedAtTimestamp: maxUpdatedAt > 0 ? maxUpdatedAt : (item.updatedAtTimestamp || existing.updatedAtTimestamp),
          replies: Array.from(repliesMap.values())
        });
      }
    }
  };

  processList(baseList, true);
  processList(incomingList, false);

  const merged = Array.from(map.values());
  return merged.sort(sortBosonsByActivity);
}

/**
 * Deterministic sort comparator for ordering Boson particles by activity date descending
 * Includes secondary ID tie-breaker to prevent browser rendering jitter / sort flip-flopping.
 */
export function sortBosonsByActivity(a, b) {
  const diff = getBosonActivityTimestamp(b) - getBosonActivityTimestamp(a);
  if (diff !== 0) return diff;
  return String(b?.id || '').localeCompare(String(a?.id || ''));
}

/**
 * Calculates the most recent activity timestamp for a Boson particle,
 * taking into account creation date, edit date, and the date of the latest reply.
 */
export function getBosonActivityTimestamp(boson) {
  if (!boson || typeof boson !== 'object') return 0;

  let maxTime = 0;

  // 1. Explicit numeric timestamps on the particle itself
  if (boson.updatedAtTimestamp && !isNaN(Number(boson.updatedAtTimestamp))) {
    maxTime = Math.max(maxTime, Number(boson.updatedAtTimestamp));
  }
  if (boson.createdAtTimestamp && !isNaN(Number(boson.createdAtTimestamp))) {
    maxTime = Math.max(maxTime, Number(boson.createdAtTimestamp));
  }
  if (boson.createdAt) {
    const parsed = Date.parse(boson.createdAt);
    if (!isNaN(parsed)) maxTime = Math.max(maxTime, parsed);
  }
  if (boson.editedAt) {
    const parsed = Date.parse(boson.editedAt);
    if (!isNaN(parsed)) maxTime = Math.max(maxTime, parsed);
  }

  // 2. Scan all replies for latest reply timestamp (to bring commented bosons to the top)
  if (Array.isArray(boson.replies)) {
    for (const reply of boson.replies) {
      if (!reply) continue;
      if (reply.createdAtTimestamp && !isNaN(Number(reply.createdAtTimestamp))) {
        maxTime = Math.max(maxTime, Number(reply.createdAtTimestamp));
      }
      if (reply.createdAt) {
        const parsed = Date.parse(reply.createdAt);
        if (!isNaN(parsed)) maxTime = Math.max(maxTime, parsed);
      }
      if (reply.id && typeof reply.id === 'string') {
        const rMatch = reply.id.match(/(\d{10,13})/);
        if (rMatch) {
          const rNum = Number(rMatch[1]);
          const rTs = rNum < 10000000000 ? rNum * 1000 : rNum;
          maxTime = Math.max(maxTime, rTs);
        }
      }
    }
  }

  // 3. Parse from numeric ID (e.g. boson_1723650200000)
  if (maxTime === 0 && boson.id && typeof boson.id === 'string') {
    const idMatch = boson.id.match(/(\d{10,13})/);
    if (idMatch) {
      const idNum = Number(idMatch[1]);
      const ts = idNum < 10000000000 ? idNum * 1000 : idNum;
      maxTime = Math.max(maxTime, ts);
    }
  }

  // 4. Parse static ISO/RFC date strings
  if (maxTime === 0 && boson.timestamp && typeof boson.timestamp === 'string') {
    const parsed = Date.parse(boson.timestamp);
    if (!isNaN(parsed)) {
      maxTime = parsed;
    }
  }

  return maxTime;
}

/**
 * Deep merges two lists of NFT offerings/provenance records, preserving atomic swap state and rich provenance
 */
export function mergeNftLists(baseNfts = [], incomingNfts = []) {
  if (!Array.isArray(baseNfts)) baseNfts = [];
  if (!Array.isArray(incomingNfts)) incomingNfts = [];

  const map = new Map();

  const findMatchingKey = (item) => {
    if (!item) return null;
    const id = item.id ? String(item.id).toLowerCase().trim() : null;
    const title = item.title ? String(item.title).toLowerCase().trim() : null;
    const chiaNftId = item.chiaNftId ? String(item.chiaNftId).toLowerCase().trim() : null;

    for (const [key, existing] of map.entries()) {
      if (id && existing.id && String(existing.id).toLowerCase().trim() === id) return key;
      if (chiaNftId && existing.chiaNftId && String(existing.chiaNftId).toLowerCase().trim() === chiaNftId) return key;
      if (title && existing.title && String(existing.title).toLowerCase().trim() === title) return key;
    }

    return id || chiaNftId || title || String(Math.random());
  };

  const mergeProvenance = (prov1 = [], prov2 = []) => {
    const p1 = Array.isArray(prov1) ? prov1 : [];
    const p2 = Array.isArray(prov2) ? prov2 : [];
    const provMap = new Map();

    const addProv = (record) => {
      if (!record) return;
      const key = (record.txId || record.fullTxId || `${record.event}_${record.date}`).toLowerCase();
      const existing = provMap.get(key);
      if (!existing) {
        provMap.set(key, record);
      } else {
        provMap.set(key, { ...existing, ...record });
      }
    };

    p1.forEach(addProv);
    p2.forEach(addProv);

    const merged = Array.from(provMap.values());
    return merged.sort((a, b) => {
      const aIsSwap = Boolean(a.event && a.event.includes('Atomic Swap Accepted'));
      const bIsSwap = Boolean(b.event && b.event.includes('Atomic Swap Accepted'));
      if (aIsSwap && !bIsSwap) return -1;
      if (!aIsSwap && bIsSwap) return 1;
      const dateA = Date.parse(a.date) || 0;
      const dateB = Date.parse(b.date) || 0;
      return dateB - dateA;
    });
  };

  const processItem = (item) => {
    if (!item) return;
    const key = findMatchingKey(item);
    if (!key) return;

    const existing = map.get(key);
    if (!existing) {
      const validRawOffer = (typeof item.rawOffer === 'string' && item.rawOffer.startsWith('offer1'))
        ? item.rawOffer
        : null;
      map.set(key, { ...item, rawOffer: validRawOffer });
    } else {
      // If incoming item is explicitly marked for sale and not sold (e.g. relisted by new owner),
      // reset isSold to false and enable forSale.
      const isRelisted = Boolean(
        (item.forSale === true || item.isForSale === true) &&
        item.isSold === false
      );

      const isSold = isRelisted ? false : Boolean(item.isSold || existing.isSold);
      const forSale = isRelisted ? true : (item.forSale !== undefined ? item.forSale : (isSold ? false : existing.forSale));
      const isForSale = forSale;

      const chosenOwner = isRelisted
        ? (item.owner || item.maker || existing.owner)
        : (item.isSold && item.owner)
        ? item.owner
        : (existing.isSold && existing.owner)
        ? existing.owner
        : (item.owner || existing.owner);

      const mergedProv = mergeProvenance(existing.provenance, item.provenance);

      const validRawOffer = (typeof item.rawOffer === 'string' && item.rawOffer.startsWith('offer1'))
        ? item.rawOffer
        : ((typeof existing.rawOffer === 'string' && existing.rawOffer.startsWith('offer1'))
            ? existing.rawOffer
            : null);

      map.set(key, {
        ...existing,
        ...item,
        isSold,
        forSale,
        isForSale,
        owner: chosenOwner,
        provenance: mergedProv,
        rawOffer: validRawOffer,
        price: item.price || existing.price,
        description: item.description || existing.description,
        attributes: (item.attributes && item.attributes.length > 0) ? item.attributes : existing.attributes
      });
    }
  };

  baseNfts.forEach(processItem);
  incomingNfts.forEach(processItem);

  return Array.from(map.values());
}

function stableKvFingerprint(store) {
  if (!store || typeof store !== 'object') return '';
  const kv = store.kvPairs || {};
  const keys = Object.keys(kv).sort();
  const normalizedKv = {};
  for (const k of keys) {
    normalizedKv[k] = kv[k];
  }
  return JSON.stringify({
    storeId: store.storeId || null,
    storeName: store.storeName || null,
    rootHash: store.rootHash || null,
    onChainStoreId: store.onChainStoreId || null,
    onChainRootHash: store.onChainRootHash || null,
    anchored: Boolean(store.anchored),
    anchorTxId: store.anchorTxId || null,
    mirrors: store.mirrors ?? 0,
    isMirrored: Boolean(store.isMirrored),
    isSovereign: Boolean(store.isSovereign),
    kv: normalizedKv
  });
}

/**
 * Deep merges two arrays of DIG DataStores, reconciling social feed payloads and metadata.
 * Idempotent & reference-preserving: when incoming stores carry zero semantic mutations
 * compared to `baseStores`, returns `baseStores` verbatim so React & IndexedDB do not churn
 * on unchanged 3-second relay polls.
 */
export function mergeDataStores(baseStores = [], incomingStores = []) {
  if (!Array.isArray(baseStores)) baseStores = [];
  if (!Array.isArray(incomingStores)) incomingStores = [];
  if (incomingStores.length === 0) return baseStores;

  const storeMap = new Map();
  let anyMutated = false;

  const findMatchingStoreKey = (store) => {
    if (!store) return null;
    const nameLower = store.storeName ? String(store.storeName).toLowerCase().trim() : null;
    const idLower = store.storeId ? String(store.storeId).toLowerCase().trim() : null;

    // Match by storeName first if available
    if (nameLower) {
      for (const [key, existing] of storeMap.entries()) {
        if (existing.storeName && String(existing.storeName).toLowerCase().trim() === nameLower) {
          return key;
        }
      }
    }

    // Match by storeId
    if (idLower) {
      for (const [key, existing] of storeMap.entries()) {
        if (existing.storeId && String(existing.storeId).toLowerCase().trim() === idLower) {
          return key;
        }
      }
    }

    return idLower || nameLower || String(Math.random());
  };

  baseStores.forEach(s => {
    if (!s) return;
    const key = findMatchingStoreKey(s);
    storeMap.set(key, s);
  });

  incomingStores.forEach(inc => {
    if (!inc) return;
    const key = findMatchingStoreKey(inc);
    const existing = storeMap.get(key);

    if (!existing) {
      storeMap.set(key, inc);
      anyMutated = true;
    } else {
      let mergedPayload = inc.kvPairs?.payload || existing.kvPairs?.payload;

      // Reconcile social feed arrays & NFT provenance stores
      const isSocialFeed = existing.kvPairs?.type === 'social_feed' || inc.kvPairs?.type === 'social_feed' || existing.storeName === 'Bosons Feed Store' || inc.storeName === 'Bosons Feed Store';
      const isNftStore = existing.kvPairs?.type === 'nft_provenance' || inc.kvPairs?.type === 'nft_provenance' || existing.storeName === 'Higgs NFT Provenance Ledger' || inc.storeName === 'Higgs NFT Provenance Ledger';

      // Collect retracted IDs across both stores
      let storeRetractedIds = [];
      try {
        if (existing.kvPairs?.retracted_ids) {
          const parsed = typeof existing.kvPairs.retracted_ids === 'string' ? JSON.parse(existing.kvPairs.retracted_ids) : existing.kvPairs.retracted_ids;
          if (Array.isArray(parsed)) storeRetractedIds.push(...parsed);
        }
      } catch (e) {}
      try {
        if (inc.kvPairs?.retracted_ids) {
          const parsed = typeof inc.kvPairs.retracted_ids === 'string' ? JSON.parse(inc.kvPairs.retracted_ids) : inc.kvPairs.retracted_ids;
          if (Array.isArray(parsed)) storeRetractedIds.push(...parsed);
        }
      } catch (e) {}

      storeRetractedIds.forEach(id => recordRetractedBosonId(id));

      if (isSocialFeed) {
        let arr1 = [];
        let arr2 = [];
        try {
          arr1 = typeof existing.kvPairs?.payload === 'string' ? JSON.parse(existing.kvPairs.payload) : (Array.isArray(existing.kvPairs?.payload) ? existing.kvPairs.payload : []);
        } catch (e) {}
        try {
          arr2 = typeof inc.kvPairs?.payload === 'string' ? JSON.parse(inc.kvPairs.payload) : (Array.isArray(inc.kvPairs?.payload) ? inc.kvPairs.payload : []);
        } catch (e) {}

        const mergedBosons = mergeBosonLists(arr1, arr2, true, storeRetractedIds);
        mergedPayload = JSON.stringify(mergedBosons);
      } else if (isNftStore) {
        let arr1 = [];
        let arr2 = [];
        try {
          arr1 = typeof existing.kvPairs?.payload === 'string' ? JSON.parse(existing.kvPairs.payload) : (Array.isArray(existing.kvPairs?.payload) ? existing.kvPairs.payload : []);
        } catch (e) {}
        try {
          arr2 = typeof inc.kvPairs?.payload === 'string' ? JSON.parse(inc.kvPairs.payload) : (Array.isArray(inc.kvPairs?.payload) ? inc.kvPairs.payload : []);
        } catch (e) {}

        const mergedNfts = mergeNftLists(arr1, arr2);
        mergedPayload = JSON.stringify(mergedNfts);
      }

      const calculatedRecordsCount = (isSocialFeed && mergedPayload)
        ? String(JSON.parse(mergedPayload).length)
        : (isNftStore && mergedPayload)
        ? String(JSON.parse(mergedPayload).length)
        : (inc.kvPairs?.records_count || existing.kvPairs?.records_count || '0');

      const nextRetractedStr = storeRetractedIds.length > 0
        ? JSON.stringify(Array.from(new Set(storeRetractedIds)))
        : (inc.kvPairs?.retracted_ids || existing.kvPairs?.retracted_ids);

      const mergedKvPairs = {
        ...existing.kvPairs,
        ...inc.kvPairs,
        payload: mergedPayload,
        records_count: calculatedRecordsCount
      };
      if (nextRetractedStr !== undefined) {
        mergedKvPairs.retracted_ids = nextRetractedStr;
      }

      const candidateMerged = {
        ...existing,
        ...inc,
        storeId: existing.storeId || inc.storeId,
        storeName: existing.storeName || inc.storeName,
        lastSynced: Math.max(existing.lastSynced || 0, inc.lastSynced || 0) || Date.now(),
        kvPairs: mergedKvPairs
      };

      if (stableKvFingerprint(existing) === stableKvFingerprint(candidateMerged)) {
        storeMap.set(key, existing);
      } else {
        candidateMerged.lastSynced = Math.max(candidateMerged.lastSynced || 0, Date.now());
        storeMap.set(key, candidateMerged);
        anyMutated = true;
      }
    }
  });

  if (!anyMutated && storeMap.size === baseStores.length) {
    return baseStores;
  }

  return Array.from(storeMap.values());
}

/**
 * Sanitizes DataStore payloads to fit safely within browser LocalStorage limits
 */
export function sanitizeDataStoresForLocalStorage(stores) {
  if (!Array.isArray(stores)) return [];
  return stores.map(store => {
    if (!store || !store.kvPairs) return store;
    let payload = store.kvPairs.payload;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch (e) {
        return store;
      }
    }

    if (Array.isArray(payload)) {
      const sanitizedPayload = payload.map(item => {
        if (!item || typeof item !== 'object') return item;
        let image = item.image;
        // If image is a massive uncompressed data URL (> 80KB), omit it from LocalStorage copy
        if (typeof image === 'string' && image.startsWith('data:') && image.length > 80000) {
          image = null;
        }

        let replies = Array.isArray(item.replies) ? item.replies.map(r => {
          let rImage = r.image;
          if (typeof rImage === 'string' && rImage.startsWith('data:') && rImage.length > 80000) {
            rImage = null;
          }
          return { ...r, image: rImage };
        }) : [];

        return {
          ...item,
          image,
          replies: replies.filter(r => !r.isPending && r.text !== '@quarky is thinking...')
        };
      });

      return {
        ...store,
        kvPairs: {
          ...store.kvPairs,
          payload: JSON.stringify(sanitizedPayload)
        }
      };
    }

    return store;
  });
}

/**
 * Synchronously writes stores to LocalStorage with fallback quota cleaning,
 * and asynchronously saves full stores to IndexedDB.
 */
export function saveStoresToPersistentStorage(stores) {
  if (typeof window === 'undefined' || !Array.isArray(stores) || stores.length === 0) return;

  // 1. LocalStorage Synchronous Save with Quota Protection
  const sanitized = sanitizeDataStoresForLocalStorage(stores);
  try {
    localStorage.setItem(LOCALSTORAGE_KEY, JSON.stringify(sanitized));
  } catch (e) {
    console.warn('[DIG Storage] LocalStorage write failed, purging stale caches...', e);
    try {
      // Clear non-essential large keys
      localStorage.removeItem('last_quarky_image');
      localStorage.removeItem('quarky_ai_queue');
      localStorage.setItem(LOCALSTORAGE_KEY, JSON.stringify(sanitized));
    } catch (retryErr) {
      console.error('[DIG Storage] LocalStorage critically full:', retryErr);
    }
  }

  // 2. IndexedDB Asynchronous Persistent Save (Always close IDBDatabase handle on tx completion!)
  openDigIndexedDb().then(db => {
    if (!db) return;
    const safeClose = () => {
      try { if (typeof db.close === 'function') db.close(); } catch (e) {}
    };
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.oncomplete = safeClose;
      tx.onerror = safeClose;
      tx.onabort = safeClose;
      const objectStore = tx.objectStore(IDB_STORE_NAME);
      stores.forEach(store => {
        if (store && store.storeId) {
          objectStore.put(store);
        }
      });
    } catch (idbErr) {
      safeClose();
      console.warn('[DIG Storage] IndexedDB write failed:', idbErr);
    }
  }).catch(() => {});
}

/**
 * Loads stores synchronously from LocalStorage
 */
export function loadStoresFromLocalStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LOCALSTORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('[DIG Storage] Error reading LocalStorage:', e);
  }
  return null;
}

/**
 * Loads stores asynchronously from IndexedDB (releasing the IDBDatabase handle cleanly)
 */
export async function loadStoresFromIndexedDb() {
  const db = await openDigIndexedDb();
  if (!db) return null;
  const safeClose = () => {
    try { if (typeof db.close === 'function') db.close(); } catch (e) {}
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      tx.oncomplete = safeClose;
      tx.onerror = safeClose;
      tx.onabort = safeClose;
      const objectStore = tx.objectStore(IDB_STORE_NAME);
      const req = objectStore.getAll();
      req.onsuccess = () => {
        const results = req.result;
        if (Array.isArray(results) && results.length > 0) {
          resolve(results);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch (e) {
      safeClose();
      resolve(null);
    }
  });
}
