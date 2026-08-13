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
