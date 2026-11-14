/**
 * Clean URL slugification and route parsing utility for Higgs dApp
 */

export function slugify(text) {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function parseHashRoute(hashString = (typeof window !== 'undefined' ? window.location.hash : '')) {
  const cleanHash = (hashString || '').replace(/^#\/?/, '').trim();
  if (!cleanHash) return { tab: 'home', slug: '' };
  
  const parts = cleanHash.split('/').map(p => p.trim()).filter(Boolean);
  const tab = parts[0] || 'home';
  const slug = parts.slice(1).join('/') || '';
  return { tab, slug };
}

export function buildHashRoute(tab, itemTitleOrSlug = '') {
  if (tab === 'home' || tab === 'hero' || tab === '') {
    const slug = slugify(itemTitleOrSlug);
    return slug ? `#/${slug}` : '#/';
  }
  if (!itemTitleOrSlug) return `#/${tab}`;
  const slug = slugify(itemTitleOrSlug);
  return `#/${tab}/${slug}`;
}

/**
 * Resolves the active share origin (supports higgs.global, www.higgs.global, dapp.higgs.global, and local dev).
 * @param {string} [explicitOrigin='']
 * @returns {string}
 */
export function resolveShareOrigin(explicitOrigin = '') {
  const candidate = String(explicitOrigin || (typeof window !== 'undefined' && window.location ? window.location.origin : ''))
    .trim()
    .replace(/\/+$/, '');
  if (/^https?:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(candidate)) {
    return candidate;
  }
  return 'https://dapp.higgs.global';
}

/**
 * Builds a crawler-friendly server-rendered share path (`/s/:tab/:slug`) that emits full
 * OpenGraph, Twitter Card, oEmbed, and Farcaster Frame metadata before routing humans into `#/:tab/:slug`.
 * @param {string} [tab='home']
 * @param {string} [itemTitleOrSlug='']
 * @returns {string}
 */
export function buildSharePath(tab = 'home', itemTitleOrSlug = '') {
  const cleanTab = slugify(tab || 'home') || 'home';
  const slug = slugify(itemTitleOrSlug);
  if (cleanTab === 'home' || cleanTab === 'hero') {
    return slug ? `/s/home/${slug}` : '/';
  }
  return slug ? `/s/${cleanTab}/${slug}` : `/s/${cleanTab}`;
}

/**
 * Builds an absolute crawler-fetchable share URL (`https://<host>/s/:tab/:slug`).
 * @param {string} [tab='home']
 * @param {string} [itemTitleOrSlug='']
 * @param {string} [explicitOrigin='']
 * @returns {string}
 */
export function buildShareUrl(tab = 'home', itemTitleOrSlug = '', explicitOrigin = '') {
  const origin = resolveShareOrigin(explicitOrigin);
  const sharePath = buildSharePath(tab, itemTitleOrSlug);
  return `${origin}${sharePath}`;
}

/**
 * Truncate a Merkle root hash string for clean compact pill representation (e.g., 0x4b12...a7b8)
 * @param {string} hash - Merkle root hash string
 * @param {number} [startChars=6] - Number of characters at start to keep
 * @param {number} [endChars=4] - Number of characters at end to keep
 * @returns {string} Truncated Merkle root representation
 */
export function formatMerkleRoot(hash, startChars = 6, endChars = 4) {
  if (!hash || typeof hash !== 'string') return '—';
  const trimmed = hash.trim();
  if (trimmed.includes('...')) {
    return trimmed;
  }
  if (trimmed.length <= startChars + endChars + 3) {
    return trimmed;
  }
  return `${trimmed.slice(0, startChars)}...${trimmed.slice(-endChars)}`;
}
