import { describe, it, expect, beforeEach } from 'vitest';
import { updateSocialGraph, extractParticleSocialImage, DEFAULT_SOCIAL_METADATA } from './socialGraph';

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
});
