import { describe, it, expect, beforeEach } from 'vitest';
import {
  updateSocialGraph,
  extractParticleSocialImage,
  extractLocalArticleImage,
  buildArticleSocialMetadata,
  DEFAULT_SOCIAL_METADATA
} from './socialGraph';

describe('socialGraph Utility & Dynamic Metadata Manager', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });

  it('updates title, og:image, and twitter:image to HIGGS logo on default root update', () => {
    updateSocialGraph();

    expect(document.title).toBe(DEFAULT_SOCIAL_METADATA.title);
    
    const ogImg = document.querySelector('meta[property="og:image"]');
    expect(ogImg).not.toBeNull();
    expect(ogImg.getAttribute('content')).toContain('/assets/higgs-logo-white.png');

    const twImg = document.querySelector('meta[name="twitter:image"]');
    expect(twImg).not.toBeNull();
    expect(twImg.getAttribute('content')).toContain('/assets/higgs-logo-white.png');
  });

  it('extracts particle article images in priority order (banner -> cover -> image -> images[0] -> markdown -> fallback)', () => {
    // 1. Banner Image
    expect(extractParticleSocialImage({ bannerImage: 'https://example.com/banner.jpg' })).toBe('https://example.com/banner.jpg');

    // 2. Cover Image
    expect(extractParticleSocialImage({ coverImage: 'https://example.com/cover.jpg' })).toBe('https://example.com/cover.jpg');

    // 3. Images Array
    expect(extractParticleSocialImage({ images: ['https://example.com/array.jpg'] })).toBe('https://example.com/array.jpg');

    // 4. Markdown content image
    const mdArticle = { content: 'Check out this diagram: ![Diagram](https://example.com/diagram.png) for quantum entanglement.' };
    expect(extractParticleSocialImage(mdArticle)).toBe('https://example.com/diagram.png');

    // 5. Fallback HIGGS logo
    expect(extractParticleSocialImage({})).toBe('/assets/higgs-logo-white.png');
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
    expect(document.querySelector('meta[property="og:type"]').getAttribute('content')).toBe('article');
  });

  it('skips data: urls for crawlers but keeps fetchable content images', () => {
    const article = {
      coverImage: 'data:image/jpeg;base64,/9j/4AAQ',
      content: 'Results shown in ![figure](https://cdn.higgs.global/fig1.png) below.'
    };
    expect(extractParticleSocialImage(article)).toBe('https://cdn.higgs.global/fig1.png');
  });

  it('falls back to the logo when only data: urls exist', () => {
    const article = {
      bannerImage: 'data:image/png;base64,AAA',
      content: 'Local ![art](data:image/jpeg;base64,XYZ) only.'
    };
    expect(extractParticleSocialImage(article)).toBe('/assets/higgs-logo-white.png');
  });

  it('extractLocalArticleImage accepts data: urls for in-app previews', () => {
    expect(extractLocalArticleImage({ bannerImage: 'data:image/png;base64,AAA' })).toBe('data:image/png;base64,AAA');
    expect(extractLocalArticleImage({ bannerImage: 'https://example.com/b.jpg', coverImage: 'data:image/png;base64,AAA' })).toBe('https://example.com/b.jpg');
    expect(extractLocalArticleImage({})).toBe('/assets/higgs-logo-white.png');
  });

  it('builds article social metadata with derived description and title suffix', () => {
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
    expect(meta.type).toBe('article');
    expect(meta.author).toBe('Dr. Quantum');
    expect(meta.section).toBe('Quantum Physics');
  });

  it('builds article metadata with a default description when none exists', () => {
    const meta = buildArticleSocialMetadata({ title: 'Empty Particle' });
    expect(meta.description).toBe('Peer-reviewed research particle article published on HIGGS.GLOBAL.');
  });

  it('sets article:* meta tags when publishing article metadata', () => {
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
  });

  it('does not set article:* tags for website-type metadata', () => {
    updateSocialGraph({ title: 'Root' });
    expect(document.querySelector('meta[name="article:author"]')).toBeNull();
    expect(document.querySelector('meta[name="article:published_time"]')).toBeNull();
  });
});
