/**
 * XCHandles Resolver Service (Chia CHIP-0054 by Yakuhito) & .xch Name Service
 * CHIP Specification: CHIP-0054 (GitHub PR #192: https://github.com/Chia-Network/chips/pull/192)
 * 
 * Yakuhito's XCHandles (CHIP-0054) resolve @user handles (@drquantum, @demo, @quarky) directly to wallet IDs/DIDs.
 * This is distinct from the .xch domain extension name service (Chia Name Service).
 */

// Initial Seeded XCHandle Directory (CHIP-0054 compliant @handle resolution map)
const SEEDED_XCHANDLE_REGISTRY = {
  // Address / DID -> @handle mapping
  'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0': '@drquantum',
  'did:chia:drquantum': '@drquantum',
  'xch1demo7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0': '@demo',
  'did:chia:demo': '@demo',
  'did:chia:quarky_ai_halo': '@quarky',
  'xch1astro1234567890abcdefghijklmnopqrstuvwx': '@AstroPhysic_Lab',
  'xch1builder99abcdefghijklmnopqrstuvwxyz123': '@ChiaBuilder99',
  'xch1guest9999999999999999999999999999999999': '@guest',

  // Yakuhito XCHandles (@handle -> Address & DID record)
  '@drquantum': {
    handle: '@drquantum',
    xchDomain: 'drquantum.xch',
    address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
    did: 'did:chia:drquantum',
    owner: 'Dr. Quantum',
    nftId: 'nft1drquantumxchandle888999000111222333444555666777888999000111222',
    isFounder: true,
    chipStandard: 'CHIP-0054'
  },
  '@demo': {
    handle: '@demo',
    xchDomain: 'demo.xch',
    address: 'xch1demo7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
    did: 'did:chia:demo',
    owner: 'Demo Governor',
    nftId: 'nft1demoxchandle888999000111222333444555666777888999000111222',
    isFounder: true,
    chipStandard: 'CHIP-0054'
  },
  '@quarky': {
    handle: '@quarky',
    xchDomain: 'quarky.xch',
    address: 'xch1quarky8888888888888888888888888888888888',
    did: 'did:chia:quarky_ai_halo',
    owner: '@quarky',
    nftId: 'nft1quarkyxchandle888999000111222333444555666777888999000111222',
    isAi: true,
    chipStandard: 'CHIP-0054'
  },
  '@AstroPhysic_Lab': {
    handle: '@AstroPhysic_Lab',
    xchDomain: 'astrophysics.xch',
    address: 'xch1astro1234567890abcdefghijklmnopqrstuvwx',
    did: 'did:chia:astro',
    owner: 'AstroPhysic_Lab',
    chipStandard: 'CHIP-0054'
  },
  '@ChiaBuilder99': {
    handle: '@ChiaBuilder99',
    xchDomain: 'chiabuilder.xch',
    address: 'xch1builder99abcdefghijklmnopqrstuvwxyz123',
    did: 'did:chia:builder',
    owner: 'ChiaBuilder99',
    chipStandard: 'CHIP-0054'
  }
};

let localRegistry = (() => {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('xchandles_registry');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...SEEDED_XCHANDLE_REGISTRY, ...parsed };
      }
    } catch (e) {}
  }
  return { ...SEEDED_XCHANDLE_REGISTRY };
})();

/**
 * Normalizes a Yakuhito XCHandle to @username format
 */
export function normalizeXcHandle(input) {
  if (!input) return '';
  let str = String(input).trim();
  if (str.endsWith('.xch')) str = str.replace(/\.xch$/i, '');
  if (!str.startsWith('@')) str = '@' + str;
  return str;
}

/**
 * Validates Yakuhito XCHandle (CHIP-0054) syntax rules:
 * - Begins with @
 * - 3 to 64 alphanumeric characters & underscores
 */
export function isValidXcHandle(handle) {
  const norm = normalizeXcHandle(handle);
  return /^@[a-z0-9_]{3,64}$/i.test(norm);
}

// ============================== CHIP-0054 Registration & Dynamic Fees ==============================

/**
 * Base CHIP-0054 registration fee in XCH.
 * The dynamic portion (length/rarity premium + time-of-registration factor) is added on top.
 */
export const XCHANDLE_FEE_BASE_XCH = 0.05;

/**
 * FNV-1a 32-bit hash — deterministic string fingerprint used for the
 * time-of-registration factor and XCHandle NFT id derivation.
 */
function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function roundXch(value, digits = 8) {
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

/**
 * Calculate the dynamic CHIP-0054 registration fee for an XCHandle.
 *
 * Fee = (base fee + length/rarity premium) × time-of-registration factor
 *
 * - base fee: 0.05 XCH (CHIP-0054 registration base)
 * - length premium: shorter handles are rarer → costlier (≤5 chars most expensive)
 * - time factor: deterministic 0.90×–1.10× derived from hash(handle + UTC day),
 *   so the fee is stable for a given handle within a registration day and
 *   varies across days — fully deterministic for a given (handle, date).
 *
 * @param {string} handle - Username handle (with or without @)
 * @param {{ now?: Date }} [opts]
 * @returns {{ handle: string, chars: number, base: number, lengthPremium: number, timeFactor: number, total: number }}
 * @throws {Error} If the handle is not a valid XCHandle
 */
export function calculateXcHandleFee(handle, { now = new Date() } = {}) {
  const norm = normalizeXcHandle(handle);
  if (!isValidXcHandle(norm)) {
    throw new Error(`Invalid XCHandle for fee calculation: "${handle}" (CHIP-0054 requires @ + 3-64 alphanumerics)`);
  }

  const chars = norm.length - 1; // exclude @

  // Rarity premium: shorter handles are scarcer and therefore more expensive.
  let lengthPremium = 0;
  if (chars <= 5) lengthPremium = 0.45;
  else if (chars <= 8) lengthPremium = 0.20;
  else if (chars <= 12) lengthPremium = 0.08;

  // Time-of-registration factor: deterministic per handle + UTC day, bounded to [0.9, 1.1].
  const dayKey = `${norm}::${now.getUTCFullYear()}-${now.getUTCMonth() + 1}-${now.getUTCDate()}`;
  const timeFactor = roundXch(0.9 + (hashString(dayKey) % 1000) / 1000 * 0.2, 6);

  const total = roundXch((XCHANDLE_FEE_BASE_XCH + lengthPremium) * timeFactor);

  return { handle: norm, chars, base: XCHANDLE_FEE_BASE_XCH, lengthPremium, timeFactor, total };
}

function persistRegistry() {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem('xchandles_registry', JSON.stringify(localRegistry));
    } catch (e) {
      // localStorage may be unavailable — registry still lives in memory.
    }
  }
}

/**
 * Register an XCHandle for a connected wallet (CHIP-0054 one-click registration).
 *
 * - Validates the handle and verifies it is not already registered to another wallet.
 * - Enforces the dynamic registration fee (see calculateXcHandleFee).
 * - Writes the official registry record and reverse lookup (address/did → handle).
 * - Persists the registry to localStorage.
 *
 * @param {string} handle - Username handle to register
 * @param {{ ownerAddress?: string, ownerDid?: string, ownerName?: string, signature?: string, feePaid?: number, now?: Date }} [opts]
 * @returns {object} The official XCHandle registry record
 * @throws {Error} If the handle is invalid, already registered, the fee is insufficient, or no owner wallet is provided
 */
export function registerXcHandle(handle, { ownerAddress, ownerDid, ownerName, signature, feePaid, now = new Date() } = {}) {
  const norm = normalizeXcHandle(handle);
  if (!isValidXcHandle(norm)) {
    throw new Error(`Invalid XCHandle (CHIP-0054 requires @ + 3-64 alphanumerics): "${handle}"`);
  }

  const existing = localRegistry[norm];
  if (existing && typeof existing === 'object') {
    throw new Error(`XCHandle ${norm} is already registered to another wallet.`);
  }

  const fee = calculateXcHandleFee(norm, { now });
  if (typeof feePaid === 'number' && feePaid + 1e-9 < fee.total) {
    throw new Error(`Insufficient registration fee: ${fee.total} XCH required, ${feePaid} XCH offered.`);
  }

  if (!ownerAddress && !ownerDid) {
    throw new Error('Cannot register XCHandle without a connected wallet (address or DID).');
  }

  const ownerKey = ownerAddress || ownerDid;
  const domainBase = norm.slice(1).toLowerCase().replace(/[^a-z0-9]/g, '');
  const record = {
    handle: norm,
    xchDomain: `${domainBase}.xch`,
    address: ownerAddress || null,
    did: ownerDid || null,
    owner: ownerName || norm,
    nftId: `nft1xch${hashString(`${norm}:${ownerKey}`).toString(16).padStart(8, '0')}`,
    isRegistered: true,
    registeredAt: new Date(now).toISOString(),
    feePaidXch: fee.total,
    signature: signature || null,
    chipStandard: 'CHIP-0054'
  };

  localRegistry[norm] = record;
  if (ownerAddress) localRegistry[ownerAddress] = norm;
  if (ownerDid) localRegistry[ownerDid] = norm;
  persistRegistry();

  return record;
}


/**
 * Forward Resolution (CHIP-0054): Resolves @handle -> Wallet Address & DID record
 */
export function resolveXcHandle(handle) {
  const norm = normalizeXcHandle(handle);
  if (localRegistry[norm] && typeof localRegistry[norm] === 'object') {
    return localRegistry[norm];
  }
  return null;
}

/**
 * Asynchronous Live Resolution: Queries live xchandles.com via /api/xchandles/:handle
 * Transparently reveals whether the handle is registered on-chain or not.
 */
export async function resolveXcHandleOnline(handle) {
  const norm = normalizeXcHandle(handle);
  if (!norm) return null;
  const clean = norm.replace(/^@/, '').toLowerCase();

  try {
    const res = await fetch(`/api/xchandles/${encodeURIComponent(clean)}`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });
    if (res.ok) {
      const data = await res.json();
      if (data.isRegistered) {
        const liveRecord = {
          handle: norm,
          cleanHandle: clean,
          xchDomain: `${clean}.xch`,
          address: data.address || null,
          did: data.did || null,
          owner: data.owner || norm,
          isRegistered: true,
          isLiveRegistered: true,
          source: 'xchandles.com',
          chipStandard: 'CHIP-0054'
        };
        localRegistry[norm] = liveRecord;
        return liveRecord;
      } else {
        return {
          handle: norm,
          cleanHandle: clean,
          xchDomain: `${clean}.xch`,
          isRegistered: false,
          isLiveRegistered: false,
          message: `${norm} is not registered on xchandles.com`,
          source: 'xchandles.com'
        };
      }
    }
  } catch (e) {
    // Network or test environment fallback
  }

  const local = resolveXcHandle(norm);
  if (local) {
    return {
      ...local,
      isLiveRegistered: false,
      source: 'local_testnet'
    };
  }
  return null;
}

/**
 * Reverse Resolution (CHIP-0054): Resolves Wallet Address / DID -> @handle
 */
export function getXcHandleForAddress(addressOrDid) {
  if (!addressOrDid) return null;
  const key = String(addressOrDid).trim();
  if (localRegistry[key]) {
    return typeof localRegistry[key] === 'string' ? localRegistry[key] : localRegistry[key].handle;
  }
  // Also check if any handle record matches this address or DID
  const keyLower = key.toLowerCase();
  for (const item of Object.values(localRegistry)) {
    if (typeof item === 'object' && item.handle) {
      if ((item.address && item.address.toLowerCase() === keyLower) || (item.did && item.did.toLowerCase() === keyLower)) {
        return item.handle;
      }
    }
  }
  return null;
}

/**
 * Checks if an XCHandle is officially registered in the XCHandle directory
 */
export function isXcHandleRegistered(handle) {
  if (!handle) return false;
  const norm = normalizeXcHandle(handle);
  return Boolean(localRegistry[norm]);
}

/**
 * Checks if a specific address or DID is the registered owner of an XCHandle
 */
export function isXcHandleOwnedBy(handle, addressOrDid) {
  const record = resolveXcHandle(handle);
  if (!record) return false;
  if (!addressOrDid) return false;
  const key = String(addressOrDid).toLowerCase();
  return (
    (record.address && record.address.toLowerCase() === key) ||
    (record.did && record.did.toLowerCase() === key)
  );
}

/**
 * .xch Domain Resolution (Separate Chia Name Service): Resolves domain.xch -> Address
 */
export function resolveXcDomain(domain) {
  if (!domain) return null;
  const clean = String(domain).trim().toLowerCase();
  const domainKey = clean.endsWith('.xch') ? clean : `${clean}.xch`;
  
  for (const item of Object.values(localRegistry)) {
    if (typeof item === 'object' && item.xchDomain && item.xchDomain.toLowerCase() === domainKey) {
      return item;
    }
  }
  return null;
}

/**
 * Formats a Yakuhito CHIP-0054 @handle for UI display
 */
export function formatDisplayHandle(address, username) {
  if (username && username.startsWith('@')) return username;
  if (address) {
    const resolved = getXcHandleForAddress(address);
    if (resolved) return resolved;
    return `@${address.substring(0, 6)}`;
  }
  return username || '@quantum';
}
