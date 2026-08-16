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
 * Truncate a Merkle root hash string for clean compact pill representation (e.g., 0x4b12...a7b8)
 * @param {string} hash - Merkle root hash string
 * @param {number} [startChars=6] - Number of characters at start to keep
 * @param {number} [endChars=4] - Number of characters at end to keep
 * @returns {string} Truncated Merkle root representation
 */
export function formatMerkleRoot(hash, startChars = 6, endChars = 4) {
  if (!hash || typeof hash !== 'string') return '0x4b12...8c90';
  const trimmed = hash.trim();
  if (trimmed.includes('...')) {
    return trimmed;
  }
  if (trimmed.length <= startChars + endChars + 3) {
    return trimmed;
  }
  return `${trimmed.slice(0, startChars)}...${trimmed.slice(-endChars)}`;
}
