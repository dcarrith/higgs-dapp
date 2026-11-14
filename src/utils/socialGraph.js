/**
 * Dynamic Social Graph, Platform-Tailored Open Graph & Web3 Frame Metadata Manager
 * Updates HTML head meta tags for X/Twitter Cards, Discord/Telegram/Slack oEmbeds,
 * LinkedIn/Reddit Editorial Articles, iMessage/WhatsApp Compact Previews, and Farcaster Frames.
 */

import { extractContentImages, isCrawlerFetchableUrl, isShareableImageUrl, plainTextFromContent } from './articleContent';
import { buildShareUrl, parseHashRoute, resolveShareOrigin } from './urlUtils';

export const SOCIAL_CARD_ASSETS = {
  hero: '/assets/og/concept-1-sovereign-hero.jpg',
  boson: '/assets/og/concept-2-boson-quote.jpg',
  profile: '/assets/og/concept-2-boson-quote.jpg',
  particle: '/assets/og/concept-3-particle-editorial.jpg',
  dao: '/assets/og/concept-3-particle-editorial.jpg',
  messenger: '/assets/og/concept-4-messenger-compact.jpg',
  arena: '/assets/og/concept-5-arena-action.jpg',
  offer: '/assets/og/concept-5-arena-action.jpg',
  frame: '/assets/og/concept-5-arena-action.jpg'
};

export const DEFAULT_SOCIAL_METADATA = {
  title: 'HIGGS.GLOBAL | Own Your Voice. Own Your Data.',
  description: 'Sovereign P2P Web3 social network on Chia DataLayer & DIG. Own your social graph, publish censorship-resistant Bosons & Particle essays, trade zero-escrow .offer assets, and duel in P2P state-channel Arena games.',
  image: SOCIAL_CARD_ASSETS.hero,
  url: 'https://dapp.higgs.global',
  type: 'website',
  siteName: 'HIGGS.GLOBAL',
  themeColor: '#8A2BE2',
  twitterCard: 'summary_large_image',
  twitterSite: '@higgs_global',
  twitterCreator: '@higgs_global'
};

/**
 * Detects mobile messenger link-preview crawlers that square-crop or shrink thumbnails
 * (iMessage / Applebot / CFNetwork, WhatsApp, Signal, SMS/RCS).
 */
export function isCompactMessengerUserAgent(userAgent = '') {
  const ua = String(userAgent || '');
  if (!ua) return false;
  return /WhatsApp|Applebot|MobileSMS|\bSignal\b|CFNetwork\/.*Darwin/i.test(ua);
}

/**
 * Resolves which of the 5 approved rich share card designs applies to a given platform or dApp route:
 *  - Concept 1 (`hero`): Root homepage & brand shares (X/Twitter, Facebook, general links)
 *  - Concept 2 (`boson`/`profile`): Boson posts, @quarky replies & @handle.xch profiles (Discord, Telegram, Slack, Bluesky)
 *  - Concept 3 (`particle`/`dao`): Long-form Particle articles & Group DAO proposals (LinkedIn, Reddit, Substack, HN)
 *  - Concept 4 (`messenger`): Center-safe 1:1 medallion for iMessage, WhatsApp, Signal & SMS
 *  - Concept 5 (`arena`/`offer`/`frame`): P2P Gaming Arena, zero-escrow .offer swaps & Farcaster Frames
 */
export function resolveSocialCardForContext({ tab = 'home', platform = '', userAgent = '' } = {}) {
  const cleanTab = String(tab || 'home').toLowerCase().trim();
  const cleanPlatform = String(platform || '').toLowerCase().trim();

  if (
    ['imessage', 'whatsapp', 'signal', 'sms', 'messenger', 'compact'].includes(cleanPlatform) ||
    cleanTab === 'messenger' ||
    cleanTab === 'compact'
  ) {
    return SOCIAL_CARD_ASSETS.messenger;
  }

  if (
    cleanPlatform === 'farcaster' ||
    ['arena', 'poker', 'nfts', 'market', 'offer', 'frame'].includes(cleanTab)
  ) {
    return SOCIAL_CARD_ASSETS.arena;
  }

  if (
    ['fermions', 'particles', 'article', 'groups', 'daos'].includes(cleanTab) ||
    ['linkedin', 'reddit', 'substack', 'hn'].includes(cleanPlatform)
  ) {
    return SOCIAL_CARD_ASSETS.particle;
  }

  if (
    ['feed', 'boson', 'profile'].includes(cleanTab) ||
    ['discord', 'telegram', 'slack', 'bluesky'].includes(cleanPlatform)
  ) {
    return SOCIAL_CARD_ASSETS.boson;
  }

  if (isCompactMessengerUserAgent(userAgent)) {
    return SOCIAL_CARD_ASSETS.messenger;
  }

  return SOCIAL_CARD_ASSETS.hero;
}

/**
 * Extracts the primary image for a particle/fermion article or content post.
 *
 * Crawler-facing: prefers crawler-fetchable URLs (absolute http(s) or
 * site-relative) in order bannerImage -> coverImage -> image -> images[0]
 * -> inline markdown/HTML images -> Concept 3 Editorial Particle Manifesto fallback.
 * `data:` URLs are skipped here because share crawlers cannot fetch them.
 */
export function extractParticleSocialImage(article = {}, fallback = SOCIAL_CARD_ASSETS.particle) {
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
 * Unlike `extractParticleSocialImage`, `data:` image URLs are accepted as a
 * last resort so locally-uploaded article art renders in preview cards.
 */
export function extractLocalArticleImage(article = {}, fallback = SOCIAL_CARD_ASSETS.particle) {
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

function inferImageMimeType(imageUrl = '') {
  const clean = String(imageUrl || '').split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Builds the full social metadata object for a Particle article (Concept 3),
 * including an Open Graph description derived from the article body.
 */
export function buildArticleSocialMetadata(article = {}, fallbackImage = SOCIAL_CARD_ASSETS.particle) {
  const image = extractParticleSocialImage(article, fallbackImage);
  const title = String(article.title || 'Particle Article').trim();
  const description =
    plainTextFromContent(article.abstract || article.excerpt || article.content || '').slice(0, 200) ||
    'Sovereign long-form Particle article published on HIGGS.GLOBAL via Chia DataLayer.';
  const shareUrl = article.url || buildShareUrl('fermions', article.slug || title || article.id);

  return {
    title: `${title} | HIGGS Particles`,
    description,
    image,
    url: shareUrl,
    type: 'article',
    siteName: DEFAULT_SOCIAL_METADATA.siteName,
    author: article.authorName || article.authorUsername || article.author,
    section: article.category || article.field,
    publishedTime: article.timestamp || article.publishedAt,
    twitterCard: 'summary_large_image'
  };
}

/**
 * Builds rich social metadata for an individual Boson post or @quarky reply (Concept 2).
 */
export function buildBosonSocialMetadata(boson = {}) {
  const handle = String(boson.authorHandle || boson.authorName || boson.author || '@citizen.xch').trim();
  const snippet =
    plainTextFromContent(boson.content || boson.text || '').slice(0, 200) ||
    'Cryptographically signed P2P Boson broadcast on HIGGS.GLOBAL.';
  const image = isCrawlerFetchableUrl(boson.image) ? boson.image.trim() : SOCIAL_CARD_ASSETS.boson;

  return {
    title: `${handle} on HIGGS.GLOBAL`,
    description: snippet,
    image,
    url: boson.url || buildShareUrl('feed', boson.id || snippet.slice(0, 48)),
    type: 'article',
    author: handle,
    twitterCard: 'summary_large_image'
  };
}

/**
 * Builds rich social metadata for a sovereign @handle.xch / DID creator profile (Concept 2).
 */
export function buildProfileSocialMetadata(profile = {}) {
  const handleName = profile.handleName || profile.name || profile.displayName || profile.username || 'Sovereign Citizen';
  const handleDid = profile.handleDid || profile.did || profile.username || 'CHIP-0054 Identity';
  const bio = profile.bio || 'Sovereign Chia DID & DataLayer creator profile on HIGGS.GLOBAL.';
  const candidateAvatar = profile.bannerImage || profile.avatar || profile.avatarUrl || '';
  const hasCustomRemoteArt =
    isCrawlerFetchableUrl(candidateAvatar) &&
    !String(candidateAvatar).includes('higgs-logo');

  return {
    title: `${handleName} (${handleDid}) | HIGGS Profile`,
    description: bio,
    image: hasCustomRemoteArt ? candidateAvatar.trim() : SOCIAL_CARD_ASSETS.profile,
    url: profile.url || buildShareUrl('profile', profile.username || handleName),
    type: 'profile',
    twitterCard: 'summary_large_image'
  };
}

/**
 * Builds rich social metadata for a Group DAO / Research Collective (Concept 3).
 */
export function buildGroupSocialMetadata(group = {}) {
  const groupName = String(group.name || 'Sovereign Collective').trim();
  const candidateBanner = group.bannerImage || '';
  const hasCustomBanner =
    isCrawlerFetchableUrl(candidateBanner) &&
    !String(candidateBanner).includes('higgs-logo');

  return {
    title: `${groupName} | HIGGS Sovereign DAO`,
    description: group.description || `${groupName} — Sovereign DataStore & on-chain DAO collective on HIGGS.GLOBAL.`,
    image: hasCustomBanner ? candidateBanner.trim() : SOCIAL_CARD_ASSETS.dao,
    url: group.url || buildShareUrl('groups', groupName),
    type: 'article',
    section: 'Sovereign DAO',
    twitterCard: 'summary_large_image'
  };
}

/**
 * Builds rich social + Farcaster Frame metadata for Chia P2P Gaming Arena shares (Concept 5).
 */
export function buildArenaSocialMetadata(arena = {}) {
  const gameTitle = arena.gameName || arena.title || 'Chia P2P Gaming Arena';
  const shareUrl = arena.url || buildShareUrl('arena', arena.gameId || arena.slug || '');
  return {
    title: `${gameTitle} | HIGGS.GLOBAL`,
    description:
      arena.description ||
      'Trustless 2-of-2 Chia state-channel P2P gaming: California Poker, Merkle Battleship, Cryptographic War, Space Hold\'em & Krunk.',
    image: SOCIAL_CARD_ASSETS.arena,
    url: shareUrl,
    type: 'website',
    twitterCard: 'summary_large_image',
    enableFrame: true,
    frameButtonLabel: arena.frameButtonLabel || '⚡ Enter P2P Gaming Arena',
    frameTargetUrl: shareUrl
  };
}

/**
 * Builds rich social + Farcaster Frame metadata for Zero-Escrow Chia .offer NFT/CAT swaps (Concept 5).
 */
export function buildOfferSocialMetadata(offer = {}) {
  const itemTitle = offer.title || 'Zero-Escrow .Offer Vault';
  const shareUrl = offer.url || buildShareUrl('nfts', offer.id || offer.slug || itemTitle);
  const hasCustomArt = isCrawlerFetchableUrl(offer.image) && !String(offer.image).includes('higgs-logo');
  return {
    title: `${itemTitle} | HIGGS Zero-Escrow .Offer`,
    description:
      offer.description ||
      'Atomic peer-to-peer Chia .offer swap for NFTs and CAT tokens with zero counterparty custody.',
    image: hasCustomArt ? offer.image.trim() : SOCIAL_CARD_ASSETS.offer,
    url: shareUrl,
    type: 'website',
    twitterCard: 'summary_large_image',
    enableFrame: true,
    frameButtonLabel: offer.frameButtonLabel || '⚡ Inspect Chia .Offer',
    frameTargetUrl: shareUrl
  };
}

/**
 * Dynamically updates document title, Open Graph, Twitter Card, oEmbed discovery,
 * Discord accent color, and Farcaster Frame tags in `document.head`.
 * @param {Object} metadata - Custom metadata fields to update
 */
export function updateSocialGraph(metadata = {}) {
  if (typeof document === 'undefined') return;

  const cleanMetadata = Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );
  const data = { ...DEFAULT_SOCIAL_METADATA, ...cleanMetadata };
  const activeOrigin = resolveShareOrigin();

  // Ensure absolute image URL for external social crawlers
  let fullImageUrl = data.image;
  if (data.image && !data.image.startsWith('http') && !data.image.startsWith('data:')) {
    fullImageUrl = `${activeOrigin}${data.image.startsWith('/') ? '' : '/'}${data.image}`;
  }

  let fullUrl = data.url;
  if (!cleanMetadata.url) {
    if (typeof window !== 'undefined' && window.location) {
      const parsed = parseHashRoute(window.location.hash || '');
      fullUrl = buildShareUrl(parsed.tab, parsed.slug, activeOrigin);
    } else {
      fullUrl = activeOrigin;
    }
  } else if (!fullUrl.startsWith('http')) {
    fullUrl = `${activeOrigin}${fullUrl.startsWith('/') ? '' : '/'}${fullUrl}`;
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

  const removeMetaTag = (selector) => {
    const el = document.querySelector(selector);
    if (el) el.remove();
  };

  // 2. Standard SEO & Embed Theme Color Meta Tags
  setMetaTag('meta[name="description"]', 'name', 'description', data.description);
  setMetaTag(
    'meta[name="keywords"]',
    'name',
    'keywords',
    'HIGGS, higgs.global, Sovereign Social Network, Chia, DataLayer, DIG, Bosons, Particles, CHIP-0054, XCHandles, not.bot, Chia Gaming, Offer Files, Web3 DAO'
  );
  setMetaTag('meta[name="author"]', 'name', 'author', data.author || 'HIGGS Sovereign Protocol');
  setMetaTag('meta[name="theme-color"]', 'name', 'theme-color', data.themeColor || '#8A2BE2');

  // 3. Open Graph Meta Tags (X, Facebook, LinkedIn, Discord, iMessage, WhatsApp, Slack, Telegram)
  const imageMime = inferImageMimeType(fullImageUrl);
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', data.siteName);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', data.type);
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', data.title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', data.description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', fullImageUrl);
  setMetaTag('meta[property="og:image:secure_url"]', 'property', 'og:image:secure_url', fullImageUrl);
  setMetaTag('meta[property="og:image:type"]', 'property', 'og:image:type', imageMime);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', fullUrl);
  setMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', `${data.title} - HIGGS.GLOBAL Social Card`);
  setMetaTag('meta[property="og:image:width"]', 'property', 'og:image:width', '1200');
  setMetaTag('meta[property="og:image:height"]', 'property', 'og:image:height', '630');

  // 4a. Article meta tags (Particle article & Boson pages)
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
  } else {
    removeMetaTag('meta[name="article:author"]');
    removeMetaTag('meta[name="article:section"]');
    removeMetaTag('meta[name="article:published_time"]');
  }

  // 4b. Twitter / X Card Meta Tags
  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', data.twitterCard);
  setMetaTag('meta[name="twitter:url"]', 'name', 'twitter:url', fullUrl);
  setMetaTag('meta[name="twitter:site"]', 'name', 'twitter:site', data.twitterSite);
  setMetaTag('meta[name="twitter:creator"]', 'name', 'twitter:creator', data.twitterCreator);
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', data.title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', data.description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', fullImageUrl);
  setMetaTag('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', `${data.title} - HIGGS.GLOBAL Social Card`);

  // 4c. Farcaster / Web3 Action Frame Meta Tags (Concept 5: Arena & .Offer shares)
  if (data.enableFrame) {
    const frameTarget = data.frameTargetUrl || fullUrl;
    setMetaTag('meta[property="fc:frame"]', 'property', 'fc:frame', 'vNext');
    setMetaTag('meta[property="fc:frame:image"]', 'property', 'fc:frame:image', fullImageUrl);
    setMetaTag('meta[property="fc:frame:image:aspect_ratio"]', 'property', 'fc:frame:image:aspect_ratio', '1.91:1');
    setMetaTag('meta[property="fc:frame:button:1"]', 'property', 'fc:frame:button:1', data.frameButtonLabel || '⚡ Launch HIGGS.GLOBAL');
    setMetaTag('meta[property="fc:frame:button:1:action"]', 'property', 'fc:frame:button:1:action', 'link');
    setMetaTag('meta[property="fc:frame:button:1:target"]', 'property', 'fc:frame:button:1:target', frameTarget);
  } else {
    removeMetaTag('meta[property="fc:frame"]');
    removeMetaTag('meta[property="fc:frame:image"]');
    removeMetaTag('meta[property="fc:frame:image:aspect_ratio"]');
    removeMetaTag('meta[property="fc:frame:button:1"]');
    removeMetaTag('meta[property="fc:frame:button:1:action"]');
    removeMetaTag('meta[property="fc:frame:button:1:target"]');
  }

  // 5. Canonical Link
  let canonicalLink = document.querySelector('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', fullUrl);

  // 6. oEmbed Discovery Link (Discord, Telegram, Reddit rich provider/author headers)
  let oembedLink = document.querySelector('link[rel="alternate"][type="application/json+oembed"]');
  if (!oembedLink) {
    oembedLink = document.createElement('link');
    oembedLink.setAttribute('rel', 'alternate');
    oembedLink.setAttribute('type', 'application/json+oembed');
    document.head.appendChild(oembedLink);
  }
  oembedLink.setAttribute('href', `${activeOrigin}/api/oembed?url=${encodeURIComponent(fullUrl)}`);
  oembedLink.setAttribute('title', data.title);
}
