/**
 * Dynamic Social Graph & Open Graph Metadata Manager
 * Updates HTML head meta tags for browser sharing, Twitter Cards, Open Graph previews, and SEO.
 */

export const DEFAULT_SOCIAL_METADATA = {
  title: 'HIGGS.GLOBAL | Decentralized Quantum Research & DataLayer Social Mesh',
  description: 'HIGGS is the decentralized quantum research platform and DataLayer social mesh built on Chia Testnet11. Publish peer-reviewed Particle Articles, emit Boson state updates, form Quantum DAO research clusters, and trade non-custodial digital assets.',
  image: '/assets/higgs-logo-white.png',
  url: 'https://higgs.global',
  type: 'website',
  siteName: 'HIGGS.GLOBAL',
  twitterCard: 'summary_large_image',
  twitterSite: '@higgs_global',
  twitterCreator: '@drquantum'
};

/**
 * Extracts the primary image for a particle/fermion article or content post.
 * Prefers bannerImage -> coverImage -> image -> images[0] -> inline markdown/HTML images -> HIGGS logo fallback.
 */
export function extractParticleSocialImage(article = {}, fallback = '/assets/higgs-logo-white.png') {
  if (!article) return fallback;

  if (article.bannerImage) return article.bannerImage;
  if (article.coverImage) return article.coverImage;
  if (article.image) return article.image;
  if (Array.isArray(article.images) && article.images.length > 0 && article.images[0]) {
    return article.images[0];
  }

  // Parse markdown & HTML content for inline images
  const content = article.content || article.body || article.abstract || '';
  
  // Markdown ![alt](url)
  const mdImgMatch = content.match(/!\[.*?\]\((https?:\/\/.*?\.(?:png|jpg|jpeg|gif|webp|svg)[^\)]*)\)/i);
  if (mdImgMatch && mdImgMatch[1]) {
    return mdImgMatch[1];
  }

  // HTML <img src="url">
  const htmlImgMatch = content.match(/<img\s+[^>]*src=["'](https?:\/\/[^"']+)["']/i);
  if (htmlImgMatch && htmlImgMatch[1]) {
    return htmlImgMatch[1];
  }

  // Raw URL match ending in image extension
  const rawUrlMatch = content.match(/(https?:\/\/[\w\.\-\/]+\.(?:png|jpg|jpeg|gif|webp))/i);
  if (rawUrlMatch && rawUrlMatch[1]) {
    return rawUrlMatch[1];
  }

  return fallback;
}

/**
 * Dynamically updates document title and all Open Graph / Twitter meta tags in DOM head
 * @param {Object} metadata - Custom metadata fields to update
 */
export function updateSocialGraph(metadata = {}) {
  if (typeof document === 'undefined') return;

  const data = { ...DEFAULT_SOCIAL_METADATA, ...metadata };

  // Ensure absolute image URL if needed
  let fullImageUrl = data.image;
  if (typeof window !== 'undefined' && data.image && !data.image.startsWith('http')) {
    fullImageUrl = `${window.location.origin}${data.image.startsWith('/') ? '' : '/'}${data.image}`;
  }

  let fullUrl = data.url;
  if (typeof window !== 'undefined' && !data.url.startsWith('http')) {
    fullUrl = `${window.location.origin}${window.location.hash || ''}`;
  }

  // 1. Update Document Title
  document.title = data.title;

  // Helper to set or create meta tag
  const setMetaTag = (selector, attrName, attrValue, content) => {
    let element = document.querySelector(selector);
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(attrName, attrValue);
      document.head.appendChild(element);
    }
    element.setAttribute('content', content || '');
  };

  // 2. Standard SEO Meta Tags
  setMetaTag('meta[name="description"]', 'name', 'description', data.description);
  setMetaTag('meta[name="keywords"]', 'name', 'keywords', 'HIGGS, Chia, DataLayer, Quantum Computing, Bosons, Particles, CHIP-0054, XCHandles, Web3, DAO, Decentralized Research');
  setMetaTag('meta[name="author"]', 'name', 'author', 'HIGGS DAO Founding Members');

  // 3. Open Graph Meta Tags (Facebook, LinkedIn, Discord, iMessage, Slack, Telegram)
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', data.siteName);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', data.type);
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', data.title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', data.description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', fullImageUrl);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', fullUrl);
  setMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', `${data.title} - HIGGS GLOBAL Social Card`);
  setMetaTag('meta[property="og:image:width"]', 'property', 'og:image:width', '1200');
  setMetaTag('meta[property="og:image:height"]', 'property', 'og:image:height', '630');

  // 4. Twitter Card Meta Tags (Twitter / X)
  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', data.twitterCard);
  setMetaTag('meta[name="twitter:site"]', 'name', 'twitter:site', data.twitterSite);
  setMetaTag('meta[name="twitter:creator"]', 'name', 'twitter:creator', data.twitterCreator);
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', data.title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', data.description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', fullImageUrl);

  // 5. Canonical Link
  let canonicalLink = document.querySelector('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', fullUrl);
}
