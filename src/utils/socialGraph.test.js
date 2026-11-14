import { describe, it, expect, beforeEach } from 'vitest';
import {
  updateSocialGraph,
  extractParticleSocialImage,
  extractLocalArticleImage,
  buildArticleSocialMetadata,
  buildBosonSocialMetadata,
  buildProfileSocialMetadata,
  buildGroupSocialMetadata,
  buildArenaSocialMetadata,
  buildOfferSocialMetadata,
  resolveSocialCardForContext,
  isCompactMessengerUserAgent,
  SOCIAL_CARD_ASSETS,
  DEFAULT_SOCIAL_METADATA
} from './socialGraph';

describe('socialGraph Utility & Platform-Tailored Metadata Manager', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });

  it('updates title, og:image (Concept 1 Hero), theme-color, and oEmbed link on default root update', () => {
    updateSocialGraph();

    expect(document.title).toBe(DEFAULT_SOCIAL_METADATA.title);

    const ogImg = document.querySelector('meta[property="og:image"]');
    expect(ogImg).not.toBeNull();
    expect(ogImg.getAttribute('content')).toContain('/assets/og/concept-1-sovereign-hero.jpg');

    const secureImg = document.querySelector('meta[property="og:image:secure_url"]');
    expect(secureImg).not.toBeNull();
    expect(secureImg.getAttribute('content')).toContain('/assets/og/concept-1-sovereign-hero.jpg');

    const twImg = document.querySelector('meta[name="twitter:image"]');
    expect(twImg).not.toBeNull();
    expect(twImg.getAttribute('content')).toContain('/assets/og/concept-1-sovereign-hero.jpg');

    const themeColor = document.querySelector('meta[name="theme-color"]');
    expect(themeColor.getAttribute('content')).toBe('#8A2BE2');

    const oembed = document.querySelector('link[rel="alternate"][type="application/json+oembed"]');
    expect(oembed).not.toBeNull();
    expect(oembed.getAttribute('href')).toContain('/api/oembed?url=');
  });

  it('maps each approved platform and route context to Concepts 1–5', () => {
    // Concept 1: Root / X / Facebook
    expect(resolveSocialCardForContext({ tab: 'home' })).toBe(SOCIAL_CARD_ASSETS.hero);
    expect(resolveSocialCardForContext({ tab: 'explore' })).toBe(SOCIAL_CARD_ASSETS.hero);

    // Concept 2: Boson Posts & Profiles (Discord, Telegram, Slack, Bluesky)
    expect(resolveSocialCardForContext({ tab: 'feed' })).toBe(SOCIAL_CARD_ASSETS.boson);
    expect(resolveSocialCardForContext({ tab: 'profile' })).toBe(SOCIAL_CARD_ASSETS.profile);
    expect(resolveSocialCardForContext({ platform: 'discord' })).toBe(SOCIAL_CARD_ASSETS.boson);

    // Concept 3: Particle Articles & DAOs (LinkedIn, Reddit, Substack, HN)
    expect(resolveSocialCardForContext({ tab: 'fermions' })).toBe(SOCIAL_CARD_ASSETS.particle);
    expect(resolveSocialCardForContext({ tab: 'groups' })).toBe(SOCIAL_CARD_ASSETS.dao);
    expect(resolveSocialCardForContext({ platform: 'linkedin' })).toBe(SOCIAL_CARD_ASSETS.particle);

    // Concept 4: Mobile Messengers (iMessage, WhatsApp, Signal, SMS)
    expect(resolveSocialCardForContext({ platform: 'whatsapp' })).toBe(SOCIAL_CARD_ASSETS.messenger);
    expect(resolveSocialCardForContext({ userAgent: 'WhatsApp/2.24.12 i' })).toBe(SOCIAL_CARD_ASSETS.messenger);
    expect(resolveSocialCardForContext({ userAgent: 'Mozilla/5.0 (compatible; Applebot/0.1)' })).toBe(SOCIAL_CARD_ASSETS.messenger);
    expect(isCompactMessengerUserAgent('CFNetwork/1496.0.7 Darwin/23.5.0')).toBe(true);
    expect(isCompactMessengerUserAgent('Twitterbot/1.0')).toBe(false);

    // Concept 5: Arena, Zero-Escrow .Offer & Farcaster Frames
    expect(resolveSocialCardForContext({ tab: 'arena' })).toBe(SOCIAL_CARD_ASSETS.arena);
    expect(resolveSocialCardForContext({ tab: 'nfts' })).toBe(SOCIAL_CARD_ASSETS.offer);
    expect(resolveSocialCardForContext({ platform: 'farcaster' })).toBe(SOCIAL_CARD_ASSETS.frame);
  });

  it('extracts particle article images in priority order (banner -> cover -> image -> images[0] -> markdown -> Concept 3 fallback)', () => {
    expect(extractParticleSocialImage({ bannerImage: 'https://example.com/banner.jpg' })).toBe('https://example.com/banner.jpg');
    expect(extractParticleSocialImage({ coverImage: 'https://example.com/cover.jpg' })).toBe('https://example.com/cover.jpg');
    expect(extractParticleSocialImage({ images: ['https://example.com/array.jpg'] })).toBe('https://example.com/array.jpg');

    const mdArticle = { content: 'Check out this diagram: ![Diagram](https://example.com/diagram.png) for quantum entanglement.' };
    expect(extractParticleSocialImage(mdArticle)).toBe('https://example.com/diagram.png');

    expect(extractParticleSocialImage({})).toBe(SOCIAL_CARD_ASSETS.particle);
  });

  it('dynamically sets custom social graph tags for particle detail view', () => {
    updateSocialGraph({
      title: 'Quantum Decoherence in Superposition | HIGGS Particles',
      description: 'Analysis of decoherence rates in superconducting qubits.',
      image: 'https://example.com/decoherence.png',
      type: 'article'
    });

    expect(document.title).toBe('Quantum Decoherence in Superposition | HIGGS Particles');
    expect(document.querySelector('meta[property="og:image"]').getAttribute('content')).toBe('https://example.com/decoherence.png');
    expect(document.querySelector('meta[property="og:image:type"]').getAttribute('content')).toBe('image/png');
    expect(document.querySelector('meta[property="og:type"]').getAttribute('content')).toBe('article');
  });

  it('skips data: urls for crawlers but keeps fetchable content images', () => {
    const article = {
      coverImage: 'data:image/jpeg;base64,/9j/4AAQ',
      content: 'Results shown in ![figure](https://cdn.higgs.global/fig1.png) below.'
    };
    expect(extractParticleSocialImage(article)).toBe('https://cdn.higgs.global/fig1.png');
  });

  it('falls back to Concept 3 Editorial card when only data: urls exist', () => {
    const article = {
      bannerImage: 'data:image/png;base64,AAA',
      content: 'Local ![art](data:image/jpeg;base64,XYZ) only.'
    };
    expect(extractParticleSocialImage(article)).toBe(SOCIAL_CARD_ASSETS.particle);
  });

  it('extractLocalArticleImage accepts data: urls for in-app previews and falls back to Concept 3', () => {
    expect(extractLocalArticleImage({ bannerImage: 'data:image/png;base64,AAA' })).toBe('data:image/png;base64,AAA');
    expect(extractLocalArticleImage({ bannerImage: 'https://example.com/b.jpg', coverImage: 'data:image/png;base64,AAA' })).toBe('https://example.com/b.jpg');
    expect(extractLocalArticleImage({})).toBe(SOCIAL_CARD_ASSETS.particle);
  });

  it('builds article social metadata with derived description, Concept 3 fallback, and /s/fermions share URL', () => {
    const meta = buildArticleSocialMetadata({
      title: 'Non-Local Quantum Decoherence',
      abstract: 'We measure decoherence rates **in** superconducting qubits.',
      content: 'Full body text.',
      category: 'Quantum Physics',
      authorName: 'Dr. Quantum',
      timestamp: 1750000000000,
      coverImage: 'https://cdn.higgs.global/cover.png'
    });
    expect(meta.title).toBe('Non-Local Quantum Decoherence | HIGGS Particles');
    expect(meta.description).toBe('We measure decoherence rates in superconducting qubits.');
    expect(meta.image).toBe('https://cdn.higgs.global/cover.png');
    expect(meta.url).toContain('/s/fermions/non-local-quantum-decoherence');
    expect(meta.type).toBe('article');
    expect(meta.author).toBe('Dr. Quantum');
    expect(meta.section).toBe('Quantum Physics');
  });

  it('builds article metadata with a sovereign default description when none exists', () => {
    const meta = buildArticleSocialMetadata({ title: 'Empty Particle' });
    expect(meta.description).toBe('Sovereign long-form Particle article published on HIGGS.GLOBAL via Chia DataLayer.');
    expect(meta.image).toBe(SOCIAL_CARD_ASSETS.particle);
  });

  it('builds Boson, Profile, Group, Arena, and Offer metadata with their designated Concepts and Farcaster Frames', () => {
    const bosonMeta = buildBosonSocialMetadata({ id: 'boson_102', authorName: '@satoshi.xch', content: 'Own your data.' });
    expect(bosonMeta.image).toBe(SOCIAL_CARD_ASSETS.boson);
    expect(bosonMeta.url).toContain('/s/feed/boson-102');

    const profileMeta = buildProfileSocialMetadata({ name: 'Alice', did: 'did:chia:1abc', avatar: '/assets/higgs-logo-white.png' });
    expect(profileMeta.image).toBe(SOCIAL_CARD_ASSETS.profile);
    expect(profileMeta.type).toBe('profile');

    const groupMeta = buildGroupSocialMetadata({ name: 'Chia Builders DAO' });
    expect(groupMeta.image).toBe(SOCIAL_CARD_ASSETS.dao);

    const arenaMeta = buildArenaSocialMetadata({ gameId: 'cal_poker', gameName: 'California Poker' });
    expect(arenaMeta.image).toBe(SOCIAL_CARD_ASSETS.arena);
    expect(arenaMeta.enableFrame).toBe(true);

    updateSocialGraph(arenaMeta);
    expect(document.querySelector('meta[property="fc:frame"]').getAttribute('content')).toBe('vNext');
    expect(document.querySelector('meta[property="fc:frame:button:1"]').getAttribute('content')).toContain('Enter P2P Gaming Arena');

    // Switching back to non-frame route cleans up fc:frame tags
    updateSocialGraph({ title: 'Root' });
    expect(document.querySelector('meta[property="fc:frame"]')).toBeNull();

    const offerMeta = buildOfferSocialMetadata({ id: 'nft_007', title: 'Quantum NFT #007' });
    expect(offerMeta.image).toBe(SOCIAL_CARD_ASSETS.offer);
    expect(offerMeta.enableFrame).toBe(true);
  });

  it('sets article:* meta tags when publishing article metadata and removes them on website metadata', () => {
    updateSocialGraph({
      title: 'Quantum Decoherence | HIGGS Particles',
      description: 'Analysis of decoherence rates.',
      image: 'https://example.com/decoherence.png',
      type: 'article',
      author: 'Dr. Quantum',
      section: 'Quantum Physics',
      publishedTime: 1750000000000
    });

    expect(document.querySelector('meta[name="article:author"]').getAttribute('content')).toBe('Dr. Quantum');
    expect(document.querySelector('meta[name="article:section"]').getAttribute('content')).toBe('Quantum Physics');
    expect(document.querySelector('meta[name="article:published_time"]').getAttribute('content')).toBe(new Date(1750000000000).toISOString());

    updateSocialGraph({ title: 'Root' });
    expect(document.querySelector('meta[name="article:author"]')).toBeNull();
    expect(document.querySelector('meta[name="article:published_time"]')).toBeNull();
  });
});
