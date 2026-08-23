import { describe, it, expect, beforeEach, beforeAll } from 'vitest';
import {
  estimateReadTime,
  plainTextFromContent,
  extractContentImages,
  isCrawlerFetchableUrl,
  isShareableImageUrl,
  markdownToHtml,
  sanitizeHtml,
  renderArticleContent
} from './articleContent';
import { downscaleImageFile, fileToDataUrl, DEFAULT_IMAGE_MAX_DIMENSION } from './downscaleImage';

class TestImage {
  constructor() {
    this.naturalWidth = 2000;
    this.naturalHeight = 1500;
  }
  set src(value) {
    this._src = value;
    if (typeof this.onload === 'function') this.onload();
  }
  get src() {
    return this._src;
  }
}

describe('articleContent Utility', () => {
  describe('URL classifiers', () => {
    it('classifies crawler-fetchable and shareable URLs', () => {
      expect(isCrawlerFetchableUrl('https://higgs.global/img.jpg')).toBe(true);
      expect(isCrawlerFetchableUrl('http://cdn.example.com/a.png')).toBe(true);
      expect(isCrawlerFetchableUrl('/assets/higgs-logo-white.png')).toBe(true);
      expect(isCrawlerFetchableUrl('data:image/png;base64,AAA')).toBe(false);
      expect(isCrawlerFetchableUrl('javascript:alert(1)')).toBe(false);
      expect(isCrawlerFetchableUrl('')).toBe(false);

      expect(isShareableImageUrl('https://higgs.global/img.jpg')).toBe(true);
      expect(isShareableImageUrl('/assets/logo.png')).toBe(true);
      expect(isShareableImageUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
      expect(isShareableImageUrl('data:text/html;base64,AAA')).toBe(false);
      expect(isShareableImageUrl('blob:https://higgs.global/abc')).toBe(false);
    });
  });

  describe('estimateReadTime', () => {
    it('floors at 1 min read and scales with word count', () => {
      expect(estimateReadTime('')).toBe('1 min read');
      expect(estimateReadTime('short abstract about quantum decoherence')).toBe('1 min read');
      expect(estimateReadTime(Array(360).fill('quark').join(' '))).toBe('2 min read');
      expect(estimateReadTime(Array(1800).fill('quark').join(' '))).toBe('10 min read');
    });

    it('counts words in markdown and html content alike', () => {
      const md = '# Title\n\n' + Array(200).fill('word').join(' ');
      const html = '<h1>Title</h1><p>' + Array(200).fill('word').join(' ') + '</p>';
      expect(estimateReadTime(md)).toBe(estimateReadTime(html));
    });
  });

  describe('plainTextFromContent', () => {
    it('strips markdown syntax', () => {
      const md = [
        '# Heading One',
        '',
        'A **bold** claim and *italic* detail with `code` and ~~struck~~ text.',
        '',
        '- item one',
        '- item two',
        '',
        '> a quoted fact',
        '',
        'See [the paper](https://arxiv.org/abs/1) and ![figure](https://x.com/f.png) here.'
      ].join('\n');
      const text = plainTextFromContent(md);
      expect(text).toContain('Heading One');
      expect(text).toContain('A bold claim and italic detail with code and struck text.');
      expect(text).toContain('item one');
      expect(text).toContain('a quoted fact');
      expect(text).toContain('See the paper and figure here.');
      expect(text).not.toContain('**');
      expect(text).not.toContain('![');
    });

    it('strips html tags and scripts', () => {
      const html = '<h1>Qubits</h1><p>Coherence <b>matters</b>.</p><script>steal()</script><div>End.</div>';
      const text = plainTextFromContent(html);
      expect(text).toContain('Qubits Coherence matters');
      expect(text).toContain('End.');
      expect(text).not.toContain('steal()');
    });
  });

  describe('extractContentImages', () => {
    it('collects markdown and html images in order, deduped', () => {
      const content = [
        'Intro ![first](https://example.com/a.png) text',
        '<p>Then <img src="https://example.com/b.jpg" alt="b" /></p>',
        'Duplicate ![again](https://example.com/a.png) end'
      ].join('\n');
      expect(extractContentImages(content)).toEqual([
        'https://example.com/a.png',
        'https://example.com/b.jpg'
      ]);
    });

    it('keeps data:image urls (in-app) but ignores non-image data urls', () => {
      const content = '![local](data:image/png;base64,AAA) and [bad](data:text/html;base64,AAA)';
      expect(extractContentImages(content)).toEqual(['data:image/png;base64,AAA']);
    });

    it('returns empty list for text-only content', () => {
      expect(extractContentImages('no images at all')).toEqual([]);
    });
  });

  describe('markdownToHtml', () => {
    it('converts headings, paragraphs, and emphasis', () => {
      const md = '# Abstract\n\nThe **Higgs** field is *everywhere*. ~~Old~~ new text.';
      const html = markdownToHtml(md);
      expect(html).toContain('<h1>Abstract</h1>');
      expect(html).toContain('<strong>Higgs</strong>');
      expect(html).toContain('<em>everywhere</em>');
      expect(html).toContain('<s>Old</s>');
    });

    it('limits heading level to h4', () => {
      expect(markdownToHtml('###### Deep heading')).toContain('<h4>Deep heading</h4>');
    });

    it('renders links with target blank and rel noopener', () => {
      const html = markdownToHtml('Read [the paper](https://arxiv.org/abs/1234) today.');
      expect(html).toContain('<a href="https://arxiv.org/abs/1234" target="_blank" rel="noopener noreferrer">the paper</a>');
    });

    it('renders markdown images and never emits javascript: hrefs', () => {
      const html = markdownToHtml('![figure](https://example.com/f.png) and [bad](javascript:alert(1))');
      expect(html).toContain('<img src="https://example.com/f.png" alt="figure" />');
      expect(html).not.toContain('<a href="javascript');
      expect(html).not.toContain('<script');
    });

    it('renders lists, quotes, hr, inline code, and fenced code', () => {
      const md = [
        '1. first',
        '2. second',
        '',
        '- a',
        '- b',
        '',
        '> cited result',
        '',
        'inline `x = 1` code',
        '',
        '---',
        '',
        '```',
        'let q = new Qubit();',
        '```'
      ].join('\n');
      const html = markdownToHtml(md);
      expect(html).toContain('<ol>\n<li>first</li>\n<li>second</li>\n</ol>');
      expect(html).toContain('<ul>\n<li>a</li>\n<li>b</li>\n</ul>');
      expect(html).toContain('<blockquote>\n<p>cited result</p>\n</blockquote>');
      expect(html).toContain('<code>x = 1</code>');
      expect(html).toContain('<hr />');
      expect(html).toContain('<pre><code>let q = new Qubit();</code></pre>');
    });

    it('escapes html in markdown source', () => {
      const html = markdownToHtml('naive <script>alert(1)</script> text');
      expect(html).not.toContain('<script>');
      expect(html).toContain('&lt;script&gt;');
    });
  });

  describe('sanitizeHtml', () => {
    beforeEach(() => {
      document.body.innerHTML = '';
    });

    it('removes dangerous elements and inline handlers', () => {
      const dirty = '<p>ok</p><script>bad()</script><img src="x" onerror="hack()"><a href="javascript:alert(1)">link</a><iframe src="https://evil.example"></iframe>';
      const clean = sanitizeHtml(dirty);
      expect(clean).toContain('<p>ok</p>');
      expect(clean).not.toContain('<script');
      expect(clean).not.toContain('onerror');
      expect(clean).not.toContain('javascript:');
      expect(clean).not.toContain('<iframe');
    });

    it('keeps the safe subset and hardens link targets', () => {
      const input = '<h2>Sec</h2><p><strong>b</strong> <em>i</em> <u>u</u> <s>x</s> <span>s</span></p><a href="https://higgs.global" target="_self">home</a><img src="data:image/png;base64,AAA" alt="logo" />';
      const clean = sanitizeHtml(input);
      expect(clean).toContain('<h2>Sec</h2>');
      expect(clean).toContain('<strong>b</strong>');
      expect(clean).toContain('<a href="https://higgs.global" target="_blank" rel="noopener noreferrer">home</a>');
      expect(clean).toContain('<img src="data:image/png;base64,AAA"');
      expect(clean).toContain('alt="logo"');
    });

    it('unwraps disallowed tags while keeping their safe children', () => {
      const clean = sanitizeHtml('<table><td><p>cell</p></td></table>');
      expect(clean).not.toContain('<table');
      expect(clean).toContain('<p>cell</p>');
    });

    it('returns empty string for blank input', () => {
      expect(sanitizeHtml('   ')).toBe('');
    });
  });

  describe('renderArticleContent', () => {
    it('renders html content through the sanitizer', () => {
      const html = renderArticleContent('<p>Hello <strong>world</strong></p><script>bad()</script>');
      expect(html).toBe('<p>Hello <strong>world</strong></p>');
    });

    it('renders markdown content through the converter', () => {
      expect(renderArticleContent('# Title\n\nBody **bold**')).toContain('<h1>Title</h1>');
    });

    it('wraps plain text in a paragraph', () => {
      expect(renderArticleContent('just words')).toBe('<p>just words</p>');
    });

    it('returns empty string for blank content', () => {
      expect(renderArticleContent('')).toBe('');
    });
  });

  describe('downscaleImageFile', () => {
    beforeAll(() => {
      globalThis.Image = TestImage;
    });

    it('resolves to the raw data URL when canvas downscaling is unavailable (jsdom)', async () => {
      const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const file = new File([bytes], 'particle.png', { type: 'image/png' });
      const raw = await fileToDataUrl(file);
      expect(raw).toMatch(/^data:image\/png;base64,/);
      const result = await downscaleImageFile(file, DEFAULT_IMAGE_MAX_DIMENSION, 0.82);
      expect(result).toBe(raw);
    });

    it('resolves to null for missing files instead of throwing', async () => {
      await expect(fileToDataUrl(null)).rejects.toThrow();
      await expect(downscaleImageFile(null)).resolves.toBeNull();
    });
  });
});
