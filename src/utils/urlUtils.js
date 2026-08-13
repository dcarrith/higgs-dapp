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
