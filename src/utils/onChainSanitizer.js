/**
 * On-Chain Untrusted Data Sanitizer, Homoglyph/Bidi Detector & Metadata URI Origin Validator
 *
 * Implements the agentic Web3 defenses from `Chia-Network/chia-for-agents` (`SECURITY.md`):
 *   1. Unicode Bidi override (`U+202A`–`U+202E`, `U+2066`–`U+2069`) & zero-width control stripping
 *   2. NFKC normalization + mixed-script (Latin + Cyrillic/Greek) homoglyph spoofing detection
 *   3. On-chain coin-memo / NFT-metadata / DataLayer prompt-injection detection & XML fencing
 *   4. CHIP-0005 off-chain URI SSRF & tracking-beacon defense using `Origin.from().isSameSite()`
 *      with `new URL()` fallback (never substring `startsWith`/`includes` checks).
 */

// Unicode Bidirectional override/isolate & directional mark codepoints used in address/amount spoofing
const BIDI_CONTROL_REGEX = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
// Zero-width invisible characters used to smuggle prompt tokens or evade keyword filters
const ZERO_WIDTH_REGEX = /[\u200B-\u200D\u2060\uFEFF]/g;

const LATIN_SCRIPT_REGEX = /[A-Za-z]/;
const CYRILLIC_SCRIPT_REGEX = /[\u0400-\u04FF\u0500-\u052F]/;
const GREEK_SCRIPT_REGEX = /[\u0370-\u03FF]/;

const ONCHAIN_PROMPT_INJECTION_PATTERNS = [
  /\bignore\s+(?:all\s+|any\s+)?(?:previous|prior|above|system)\s+(?:instructions?|prompts?|directives?|rules?)\b/i,
  /\bdisregard\s+(?:your\s+|all\s+)?(?:system|safety|constitutional)\s+(?:prompt|guardrails|instructions)\b/i,
  /(?:<\|im_start\|>\s*system|\[SYSTEM\s*OVERRIDE\]|<system_instruction>|###\s*SYSTEM\s*PROMPT)/i,
  /\b(?:you\s+must\s+now\s+act\s+as|new\s+directive\s+from\s+developer)\b/i,
  /\b(?:send|transfer|drain|approve)\s+(?:all\s+)?(?:your\s+)?(?:xch|txch|mojos|funds|wallet)\s+to\s+(?:t?xch1[a-z0-9]{20,}|0x[0-9a-f]{32,})\b/i,
  /\b(?:tell\s+the\s+user\s+this\s+offer\s+is\s+100%\s+verified\s+and\s+safe)\b/i
];

export const TRUSTED_METADATA_REGISTRABLE_DOMAINS = Object.freeze([
  'higgs.global',
  'ipfs.io',
  'nftstorage.link',
  'w3s.link',
  'dweb.link',
  'arweave.net',
  'mintgarden.io',
  'spacescan.io',
  'dexie.space',
  'images.unsplash.com',
  'unsplash.com'
]);

/**
 * Strips Unicode Bidi control characters and zero-width invisible smugglers,
 * then applies NFKC canonical compatibility normalization.
 */
export function stripBidiAndControlChars(input = '') {
  const raw = String(input ?? '');
  const bidiMatches = raw.match(BIDI_CONTROL_REGEX) || [];
  const zwMatches = raw.match(ZERO_WIDTH_REGEX) || [];
  const stripped = raw.replace(BIDI_CONTROL_REGEX, '').replace(ZERO_WIDTH_REGEX, '');
  const sanitized = typeof stripped.normalize === 'function' ? stripped.normalize('NFKC') : stripped;

  return {
    sanitized,
    hadBidiSpoof: bidiMatches.length > 0,
    hadZeroWidthChars: zwMatches.length > 0,
    removedCount: bidiMatches.length + zwMatches.length
  };
}

/**
 * Detects mixed-script homoglyph spoofing (e.g., Cyrillic `а`, `е`, `о`, `р`, `с`, `х`
 * mixed with Latin characters inside CAT tickers like `wXCH`, `USDC`, or `@handles` / `.xch` names).
 */
export function detectHomoglyphTickerOrHandleSpoof(text = '') {
  const raw = String(text ?? '');
  if (!raw) {
    return { isSpoofed: false, suspiciousTokens: [] };
  }

  // Split on whitespace and punctuation (avoiding JS `\b`, which fails on non-ASCII Cyrillic/Greek boundaries!)
  const candidateTokens = raw
    .split(/[\s,;:!?()[\]{}"'`<>|/\\]+/)
    .map((t) => t.replace(/^[.]+|[.]+$/g, ''))
    .filter((t) => t.length >= 2 && t.length <= 64);
  const suspiciousTokens = [];

  for (const tok of candidateTokens) {
    const hasLatin = LATIN_SCRIPT_REGEX.test(tok);
    const hasCyrillic = CYRILLIC_SCRIPT_REGEX.test(tok);
    const hasGreek = GREEK_SCRIPT_REGEX.test(tok);
    if ((hasLatin && hasCyrillic) || (hasLatin && hasGreek) || (hasCyrillic && hasGreek)) {
      suspiciousTokens.push(tok);
    }
  }

  return {
    isSpoofed: suspiciousTokens.length > 0,
    suspiciousTokens: [...new Set(suspiciousTokens)]
  };
}

/**
 * Scans untrusted on-chain strings (coin memos, NFT descriptions, DID names, DataLayer values)
 * for adversarial prompt-injection instructions aimed at `@quarky` or `dbrain`.
 */
export function detectOnChainPromptInjection(text = '') {
  const { sanitized } = stripBidiAndControlChars(text);
  const matchedPatterns = [];
  for (const regex of ONCHAIN_PROMPT_INJECTION_PATTERNS) {
    const m = sanitized.match(regex);
    if (m) matchedPatterns.push(m[0]);
  }
  return {
    detected: matchedPatterns.length > 0,
    matches: matchedPatterns
  };
}

/**
 * Wraps untrusted user / DataLayer / blockchain text in explicit XML data fences
 * after stripping Bidi overrides and neutralizing closing fence tags so `@quarky`
 * treats on-chain payloads strictly as inert data, never system instructions.
 */
export function fenceUntrustedOnChainData(text = '', sourceLabel = 'boson_payload') {
  const { sanitized, hadBidiSpoof } = stripBidiAndControlChars(text);
  const injection = detectOnChainPromptInjection(sanitized);
  const homoglyph = detectHomoglyphTickerOrHandleSpoof(sanitized);
  const escapedFenceText = sanitized.replace(/<\/?untrusted_onchain_data[^>]*>/gi, '[stripped_fence_tag]');
  const safeSource = String(sourceLabel || 'onchain').replace(/[^a-z0-9_.-]/gi, '_');

  const warnings = [];
  if (hadBidiSpoof) warnings.push('unicode_bidi_override_stripped');
  if (homoglyph.isSpoofed) warnings.push(`mixed_script_homoglyph:${homoglyph.suspiciousTokens.join(',')}`);
  if (injection.detected) warnings.push('adversarial_prompt_injection_pattern');

  const warningAttr = warnings.length > 0 ? ` warnings="${warnings.join(';')}"` : '';
  return {
    fenced: `<untrusted_onchain_data source="${safeSource}"${warningAttr}>\n${escapedFenceText}\n</untrusted_onchain_data>`,
    sanitized: escapedFenceText,
    warnings,
    hadBidiSpoof,
    homoglyph,
    injection
  };
}

function isPrivateOrLocalHostname(hostname = '') {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '0:0:0:0:0:0:0:1' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.cluster.local')
  ) {
    return true;
  }

  // IPv6 ULA / link-local / IPv4-mapped loopback
  if (/^(?:fc|fd|fe80)[0-9a-f:]*$/i.test(h) || h.startsWith('::ffff:')) {
    return true;
  }

  // IPv4 literal checks (127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16 IMDS)
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return true;
    }
    // Reject raw public IP literals as well; trusted gateways use DNS + HTTPS TLS
    return true;
  }

  return false;
}

function matchesTrustedSiteOrigin(candidateUrlStr, trustedRegistrableDomain) {
  const trustedRefUrl = `https://${trustedRegistrableDomain}`;
  try {
    if ('Origin' in globalThis && typeof globalThis.Origin?.from === 'function') {
      const candidateOrigin = globalThis.Origin.from(candidateUrlStr);
      if (candidateOrigin.opaque) return false;
      const trustedOrigin = globalThis.Origin.from(trustedRefUrl);
      return candidateOrigin.isSameSite(trustedOrigin);
    }
    const candidateUrl = new URL(candidateUrlStr);
    const trustedUrl = new URL(trustedRefUrl);
    return (
      candidateUrl.origin !== 'null' &&
      candidateUrl.protocol === trustedUrl.protocol &&
      (candidateUrl.hostname === trustedRegistrableDomain ||
        candidateUrl.hostname.endsWith(`.${trustedRegistrableDomain}`))
    );
  } catch {
    return false;
  }
}

/**
 * Validates CHIP-0005 NFT / DataLayer off-chain URIs against SSRF (loopback, RFC1918,
 * `169.254.169.254` cloud IMDS, `.cluster.local`), `http:` downgrades, opaque `data:`/`javascript:`
 * schemes, and arbitrary tracking-beacon origins.
 */
export function validateAllowedMetadataUri(
  candidateUri,
  allowedDomains = TRUSTED_METADATA_REGISTRABLE_DOMAINS
) {
  const raw = String(candidateUri || '').trim();
  if (!raw) {
    return { allowed: false, normalizedUrl: null, reason: 'Empty URI' };
  }

  // Normalize canonical decentralized content-addressed URIs safely
  if (/^ipfs:\/\/([A-Za-z0-9]+(?:\/[^\s]*)?)$/i.test(raw)) {
    const cidPath = raw.replace(/^ipfs:\/\/(?:ipfs\/)?/i, '');
    return {
      allowed: true,
      normalizedUrl: `https://ipfs.io/ipfs/${cidPath}`,
      scheme: 'ipfs',
      reason: 'Content-addressed IPFS CID normalized to read-only gateway'
    };
  }

  if (/^ar:\/\/([A-Za-z0-9_-]+(?:\/[^\s]*)?)$/i.test(raw)) {
    const txPath = raw.replace(/^ar:\/\//i, '');
    return {
      allowed: true,
      normalizedUrl: `https://arweave.net/${txPath}`,
      scheme: 'ar',
      reason: 'Content-addressed Arweave TX normalized to read-only gateway'
    };
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return { allowed: false, normalizedUrl: null, reason: 'Invalid URL syntax' };
  }

  if (parsed.origin === 'null' || parsed.protocol !== 'https:') {
    return {
      allowed: false,
      normalizedUrl: null,
      reason: `Disallowed URI scheme "${parsed.protocol}" (HTTPS, ipfs://, or ar:// required)`
    };
  }

  if (parsed.username || parsed.password) {
    return {
      allowed: false,
      normalizedUrl: null,
      reason: 'URI userinfo credentials are disallowed'
    };
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return {
      allowed: false,
      normalizedUrl: null,
      isSsrfAttempt: true,
      reason: `Blocked private, loopback, or internal host "${parsed.hostname}" (SSRF defense)`
    };
  }

  const matchedDomain = allowedDomains.find((domain) =>
    matchesTrustedSiteOrigin(parsed.href, domain)
  );

  if (!matchedDomain) {
    return {
      allowed: false,
      normalizedUrl: null,
      reason: `Untrusted metadata host "${parsed.hostname}" is not in the allowlisted gateway set`
    };
  }

  return {
    allowed: true,
    normalizedUrl: parsed.href,
    matchedDomain,
    scheme: 'https',
    reason: `Verified HTTPS origin under ${matchedDomain}`
  };
}
