/**
 * Particle (fermion) article content utilities.
 *
 * Zero-dependency helpers that power the rich-text Particle editor, the
 * long-form article reader, and the social-graph image/description pipeline.
 *
 * Content model:
 *  - New articles are authored as a small, safe HTML subset (editor output).
 *  - Legacy articles are stored as a restricted Markdown flavor.
 *  - `renderArticleContent` normalizes either into safe HTML for display.
 *  - `plainTextFromContent` flattens either into plain text (social descriptions,
 *    word counts, search).
 *  - `extractContentImages` pulls shareable image URLs out of either format.
 */

const BLOCK_TAG_RE = /<\s*(?:\/\s*)?(?:p|div|h[1-6]|img|ul|ol|li|strong|em|b|i|u|s|a|span|blockquote|pre|code|figure|figcaption|table|tr|td|th|br|hr)[/\s>]/i;

const DANGEROUS_TAGS = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT',
  'TEXTAREA', 'SELECT', 'BUTTON', 'META', 'LINK', 'BASE', 'NOSCRIPT', 'TEMPLATE'
]);

const ALLOWED_TAGS = {
  A: ['href', 'target', 'rel'],
  BLOCKQUOTE: [],
  BR: [],
  B: [],
  CODE: [],
  DIV: [],
  EM: [],
  FIGCAPTION: [],
  FIGURE: [],
  H1: [],
  H2: [],
  H3: [],
  H4: [],
  HR: [],
  I: [],
  IMG: ['src', 'alt'],
  LI: [],
  OL: [],
  P: [],
  PRE: [],
  S: [],
  SPAN: [],
  STRONG: [],
  U: [],
  UL: []
};

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * A URL that third-party share crawlers can fetch: absolute http(s),
 * site-relative path, or an inline data:image payload.
 */
export function isShareableImageUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  const u = url.trim();
  if (/^https?:\/\//i.test(u)) return true;
  if (/^\/(?!\/)/.test(u)) return true;
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(u)) return true;
  return false;
}

/**
 * A URL a remote crawler (Open Graph / Twitter card scrapers) can fetch.
 * data: URLs render locally but are NOT fetchable by crawlers.
 */
export function isCrawlerFetchableUrl(url) {
  if (typeof url !== 'string') return false;
  const u = url.trim();
  return /^https?:\/\//i.test(u) || /^\/(?!\/)/.test(u);
}

export function hasHtmlContent(content) {
  return BLOCK_TAG_RE.test(String(content ?? ''));
}

/**
 * Flatten Markdown or HTML article content into clean plain text.
 * Used for social descriptions, word counts, and feed previews.
 */
export function plainTextFromContent(content = '') {
  const s = String(content ?? '');
  const stripped = s
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre|figcaption|tr|figure)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[*_~`]+/g, '');
  return stripped.replace(/\s+/g, ' ').trim();
}

/**
 * Estimate reading time from article content (~180 wpm).
 */
export function estimateReadTime(content = '') {
  const words = plainTextFromContent(content).split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 180))} min read`;
}

/**
 * Collect shareable image URLs from Markdown/HTML content, in document order.
 */
export function extractContentImages(content = '') {
  const s = String(content ?? '');
  const out = [];
  const mdRe = /!\[[^\]]*\]\(\s*([^)\s]+)\s*\)/g;
  const htmlRe = /<img[^>]+src=["']([^"']+)["']/gi;
  for (const m of s.matchAll(mdRe)) {
    if (isShareableImageUrl(m[1]) && !out.includes(m[1])) out.push(m[1]);
  }
  for (const m of s.matchAll(htmlRe)) {
    if (isShareableImageUrl(m[1]) && !out.includes(m[1])) out.push(m[1]);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Markdown -> safe HTML                                               */
/* ------------------------------------------------------------------ */

function renderInline(text) {
  let out = escapeHtml(text);

  // Protect inline code spans from the other inline rules
  const codeTokens = [];
  out = out.replace(/`([^`]+)`/g, (_m, code) => {
    codeTokens.push(`<code>${code}</code>`);
    return `\uE000CODE${codeTokens.length - 1}\uE000`;
  });

  // Images ![alt](url) — http(s) or site-relative only
  out = out.replace(/!\[([^\]]*)\]\(\s*(https?:\/\/[^)\s]+|\/[^)\s]+)\s*\)/g, (_m, alt, url) => {
    return `<img src="${url}" alt="${alt}" />`;
  });

  // Links [label](url) — http(s) or site-relative only
  out = out.replace(/\[([^\]]+)\]\(\s*(https?:\/\/[^)\s]+|\/[^)\s]+)\s*\)/g, (_m, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic
  out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  out = out.replace(/(^|[^_])_([^_\n]+)_(?!_)/g, '$1<em>$2</em>');

  // Strikethrough
  out = out.replace(/~~([^~]+)~~/g, '<s>$1</s>');

  // Restore code spans
  out = out.replace(/\uE000CODE(\d+)\uE000/g, (_m, idx) => codeTokens[parseInt(idx, 10)] ?? '');
  return out;
}

/**
 * Convert the restricted Particle Markdown flavor to safe HTML.
 * Supports: #–#### headings, paragraphs, **bold**, *italic*, ~~strike~~,
 * `code`, fenced code blocks, [links](url), ![images](url), > quotes,
 * - / 1. lists, and --- rules.
 */
export function markdownToHtml(markdown) {
  const source = String(markdown ?? '').replace(/\r\n/g, '\n');
  if (!source.trim()) return '';

  const lines = source.split('\n');
  const html = [];
  let listType = null; // 'ul' | 'ol'
  let inQuote = false;

  const closeList = () => {
    if (listType) { html.push(`</${listType}>`); listType = null; }
  };
  const closeQuote = () => {
    if (inQuote) { html.push('</blockquote>'); inQuote = false; }
  };
  const closeBlocks = () => { closeList(); closeQuote(); };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (/^\s*```/.test(line)) {
      closeBlocks();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence
      html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Heading
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
    if (heading) {
      closeBlocks();
      const level = Math.min(heading[1].length, 4);
      html.push(`<h${level}>${renderInline(heading[2].trim())}</h${level}>`);
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])\s*(?:\1\s*){2,}$/.test(line)) {
      closeBlocks();
      html.push('<hr />');
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      closeList();
      if (!inQuote) { html.push('<blockquote>'); inQuote = true; }
      html.push(`<p>${renderInline(line.replace(/^\s*>\s?/, '').trim())}</p>`);
      i += 1;
      continue;
    }

    // Unordered list
    const ulItem = line.match(/^\s*[-*+]\s+(.*)$/);
    if (ulItem) {
      closeQuote();
      if (listType !== 'ul') { closeList(); html.push('<ul>'); listType = 'ul'; }
      html.push(`<li>${renderInline(ulItem[1])}</li>`);
      i += 1;
      continue;
    }

    // Ordered list
    const olItem = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (olItem) {
      closeQuote();
      if (listType !== 'ol') { closeList(); html.push('<ol>'); listType = 'ol'; }
      html.push(`<li>${renderInline(olItem[1])}</li>`);
      i += 1;
      continue;
    }

    // Blank line
    if (!line.trim()) {
      closeBlocks();
      i += 1;
      continue;
    }

    // Paragraph: consume until blank line or next block start
    closeBlocks();
    const para = [line.trim()];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|>|```)/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    html.push(`<p>${para.map(renderInline).join('<br />')}</p>`);
  }

  closeBlocks();
  return html.join('\n');
}

/* ------------------------------------------------------------------ */
/* HTML sanitization (whitelist)                                       */
/* ------------------------------------------------------------------ */

function isSafeEmbedUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const u = value.trim();
  if (/^https?:\/\//i.test(u)) return true;
  if (/^\/(?!\/)/.test(u)) return true;
  if (/^mailto:/i.test(u)) return true;
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(u)) return true;
  return false;
}

function sanitizeNode(target, node) {
  if (node.nodeType === 3) {
    target.appendChild(document.createTextNode(node.nodeValue));
    return;
  }
  if (node.nodeType !== 1) return; // drop comments, CDATA, etc.

  const tag = node.tagName;
  if (DANGEROUS_TAGS.has(tag)) return;

  const allowedAttrs = ALLOWED_TAGS[tag];
  if (!allowedAttrs) {
    // Unknown element: unwrap, keep safe children
    Array.from(node.childNodes).forEach(child => sanitizeNode(target, child));
    return;
  }

  const el = document.createElement(tag);
  Array.from(node.attributes).forEach(attr => {
    const name = attr.name.toLowerCase();
    if (!allowedAttrs.includes(name)) return;
    const value = attr.value;
    if ((name === 'href' || name === 'src') && !isSafeEmbedUrl(value)) return;
    if (name === 'target') {
      el.setAttribute(name, '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
      return;
    }
    el.setAttribute(name, value);
  });

  Array.from(node.childNodes).forEach(child => sanitizeNode(el, child));
  target.appendChild(el);
}

/**
 * Sanitize arbitrary HTML (e.g. contentEditable output) down to the
 * safe Particle article subset.
 */
export function sanitizeHtml(html) {
  const raw = String(html ?? '').trim();
  if (!raw) return '';
  if (typeof DOMParser === 'undefined' || typeof document === 'undefined') {
    return escapeHtml(raw);
  }
  try {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    const root = document.createElement('div');
    Array.from(doc.body.childNodes).forEach(child => sanitizeNode(root, child));
    return root.innerHTML;
  } catch (err) {
    return escapeHtml(raw);
  }
}

/**
 * Normalize stored Particle content (Markdown, HTML, or plain text)
 * into safe display-ready HTML.
 */
export function renderArticleContent(content = '') {
  const raw = String(content ?? '').trim();
  if (!raw) return '';
  if (hasHtmlContent(raw)) return sanitizeHtml(raw);
  return markdownToHtml(raw);
}
