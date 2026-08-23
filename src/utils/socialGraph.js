/**
 * Dynamic Social Graph & Open Graph Metadata Manager
 * Updates HTML head meta tags for browser sharing, Twitter Cards, Open Graph previews, and SEO.
 */

import { extractContentImages, isCrawlerFetchableUrl, isShareableImageUrl, plainTextFromContent } from './articleContent';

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
 *
 * Crawler-facing: prefers crawler-fetchable URLs (absolute http(s) or
 * site-relative) in order bannerImage -> coverImage -> image -> images[0]
 * -> inline markdown/HTML images -> HIGGS logo fallback. data: URLs are
 * skipped here because share crawlers cannot fetch them.
 */
export function extractParticleSocialImage(article = {}, fallback = '/assets/higgs-logo-white.png') {
  if (!article) return fallback;

  const content = article.content || article.body || article.abstract || '';
  const candidates = [
    article.bannerImage,
    article.coverImage,
    article.image,
    Array.isArray(article.images) ? article.images[0] : null,
    ...extractContentImages(content)
  ];

  for (const candidate of candidates) {
    if (isCrawlerFetchableUrl(candidate)) return candidate.trim();
  }

  return fallback;
}

/**
 * Extracts the best image for in-app social card previews.
 * Unlike `extractParticleSocialImage`, data: image URLs are accepted as a
 * last resort so locally-uploaded article art renders in preview cards.
 */
export function extractLocalArticleImage(article = {}, fallback = '/assets/higgs-logo-white.png') {
  if (!article) return fallback;

  const content = article.content || article.body || article.abstract || '';
  const candidates = [
    article.bannerImage,
    article.coverImage,
    article.image,
    Array.isArray(article.images) ? article.images[0] : null,
    ...extractContentImages(content)
  ];

  for (const candidate of candidates) {
    if (isCrawlerFetchableUrl(candidate)) return candidate.trim();
  }
  for (const candidate of candidates) {
    if (isShareableImageUrl(candidate)) return candidate.trim();
  }
  return fallback;
}

function normalizeArticleTime(value) {
  if (value === null || value === undefined || value === '') return '';
  const date = typeof value === 'number' ? new Date(value) : new Date(String(value));
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

/**
 * Builds the full social metadata object for a Particle article,
 * including an Open Graph description derived from the article body.
 */
export function buildArticleSocialMetadata(article = {}, fallbackImage = '/assets/higgs-logo-white.png') {
  const image = extractParticleSocialImage(article, fallbackImage);
  const title = String(article.title || 'Particle Article').trim();
  const description =
    plainTextFromContent(article.abstract || article.excerpt || article.content || '').slice(0, 200) ||
    'Peer-reviewed research particle article published on HIGGS.GLOBAL.';

  return {
    title: `${title} | HIGGS Particles`,
    description,
    image,
    url: article.url,
    type: 'article',
    siteName: DEFAULT_SOCIAL_METADATA.siteName,
    author: article.authorName || article.authorUsername || article.author,
    section: article.category || article.field,
    publishedTime: article.timestamp || article.publishedAt,
    twitterCard: 'summary_large_image'
  };
}

/**
 * Dynamically updates document title and all Open Graph / Twitter meta tags in DOM head
 * @param {Object} metadata - Custom metadata fields to update
 */
export function updateSocialGraph(metadata = {}) {
  if (typeof document === 'undefined') return;

  const cleanMetadata = Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );
  const data = { ...DEFAULT_SOCIAL_METADATA, ...cleanMetadata };

  // Ensure absolute image URL if needed
  let fullImageUrl = data.image;
  if (typeof window !== 'undefined' && data.image && !data.image.startsWith('http')) {
    fullImageUrl = `${window.location.origin}${data.image.startsWith('/') ? '' : '/'}${data.image}`;
  }

  let fullUrl = data.url;
  if (typeof window !== 'undefined' && (!data.url || !data.url.startsWith('http'))) {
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

  // 4a. Article meta tags (Particle article pages)
  if (data.type === 'article') {
    if (data.author) {
      setMetaTag('meta[name="article:author"]', 'name', 'article:author', String(data.author));
    }
    if (data.section) {
      setMetaTag('meta[name="article:section"]', 'name', 'article:section', String(data.section));
    }
    const publishedTime = normalizeArticleTime(data.publishedTime);
    if (publishedTime) {
      setMetaTag('meta[name="article:published_time"]', 'name', 'article:published_time', publishedTime);
    }
  }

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
