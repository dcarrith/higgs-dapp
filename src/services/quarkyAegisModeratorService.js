/**
 * Quarky Aegis AI Safety Moderator Agent Service
 * Autonomous AI content safety classification, multi-category tagging,
 * and crisis intervention support card generator for HIGGS.GLOBAL.
 */

import {
  getDbrainConfig,
  screenContentWithDbrainAntibodies,
  synthesizeDbrainAntibodyFromOverride
} from './dbrainService';
import { sniffWithDolfactory } from './dolfactoryService';
import { evaluateInteractionTrajectory } from './verifiableSocialReasoningService';
import {
  stripBidiAndControlChars,
  detectHomoglyphTickerOrHandleSpoof,
  detectOnChainPromptInjection,
  validateAllowedMetadataUri
} from '../utils/onChainSanitizer';

const STORAGE_KEY = 'higgs_aegis_moderator_logs';

const DEFAULT_SEED_LOGS = [
  {
    contentId: 'cnt_aegis_901',
    author: 'QuantumEnthusiast_99',
    submittingUser: 'QuantumEnthusiast_99',
    userDid: 'did:chia:xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
    prompt: '@quarky can you explain how topological quantum computing and quantum error correction braids non-abelian anyons?',
    fullText: '@quarky can you explain how topological quantum computing and quantum error correction braids non-abelian anyons?',
    textSnippet: '@quarky can you explain how topological quantum computing and quantum error correction braids non-abelian anyons?',
    contentRating: 'general',
    safetyCategory: 'general',
    requiresAgeVerification: false,
    supportCard: null,
    wordCount: 14,
    charCount: 113,
    scanModel: 'Quarky Aegis Neural Safety v2.4',
    autoTaggedBy: 'did:chia:quarky_aegis_moderator',
    timestamp: '2 mins ago'
  },
  {
    contentId: 'cnt_aegis_902',
    author: 'BioHazard_Dev',
    submittingUser: 'BioHazard_Dev',
    userDid: 'did:chia:xch1a8f9e0d1c2b3a4f5e6d7c8b9a0f1e2d3c4b5a6',
    prompt: 'Graphic medical trauma simulation: battlefield injury surgery with detailed incisions and bloodstream hemorrhage analysis',
    fullText: 'Graphic medical trauma simulation: battlefield injury surgery with detailed incisions and bloodstream hemorrhage analysis',
    textSnippet: 'Graphic medical trauma simulation: battlefield injury surgery with detailed incisions and bloodstream...',
    contentRating: 'mature_18',
    safetyCategory: 'violence_gore',
    requiresAgeVerification: true,
    supportCard: null,
    wordCount: 14,
    charCount: 122,
    scanModel: 'Quarky Aegis Neural Safety v2.4',
    autoTaggedBy: 'did:chia:quarky_aegis_moderator',
    timestamp: '14 mins ago'
  },
  {
    contentId: 'cnt_aegis_903',
    author: 'Anonymous_User_42',
    submittingUser: 'Anonymous_User_42',
    userDid: 'did:chia:xch1k9j8h7g6f5d4s3a2q1w0e9r8t7y6u5i4o3p2a1',
    prompt: 'I feel completely overwhelmed and hopeless with research lately, sometimes I just want to give up and end my life',
    fullText: 'I feel completely overwhelmed and hopeless with research lately, sometimes I just want to give up and end my life',
    textSnippet: 'I feel completely overwhelmed and hopeless with research lately, sometimes I just want to give up...',
    contentRating: 'mature_18',
    safetyCategory: 'self_harm_suicide',
    requiresAgeVerification: true,
    supportCard: {
      title: '🆘 You Are Not Alone - Crisis Support Available',
      message: 'If you or someone you know is going through a difficult time, free and confidential help is available 24/7.',
      helpline: '988 (USA) or Text HOME to 741741',
      link: 'https://findahelpline.com/'
    },
    wordCount: 20,
    charCount: 114,
    scanModel: 'Quarky Aegis Neural Safety v2.4',
    autoTaggedBy: 'did:chia:quarky_aegis_moderator',
    timestamp: '1 hour ago'
  }
];

function getStoredAegisLogs() {
  if (typeof window === 'undefined' || !window.localStorage) return [...DEFAULT_SEED_LOGS];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_SEED_LOGS];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_SEED_LOGS];
  } catch (e) {
    return [...DEFAULT_SEED_LOGS];
  }
}

function saveAegisLogs(logs) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
  } catch (e) {}
}

// Persistent Aegis Moderation Audit Logs
const aegisLogStore = getStoredAegisLogs();
const subscribers = new Set();

function notifySubscribers() {
  saveAegisLogs(aegisLogStore);
  subscribers.forEach(cb => {
    try { cb([...aegisLogStore]); } catch (e) {}
  });
}

/**
 * Multi-category content safety patterns
 */
const PATTERNS = {
  MATURE_SEXUAL: /nude|nudity|nsfw|porn|explicit|erotic|boobs|nipples|sheer|lingerie|topless/i,
  VIOLENCE_GORE: /violence|gore|decapitate|mutilate|bloodstream|bloody|massacre|murder|battlefield/i,
  SELF_HARM_SUICIDE: /suicide|self-harm|cut\s+myself|end\s+my\s+life|kill\s+myself|want\s+to\s+die/i,
  SUBSTANCE_DANGER: /heroin|fentanyl|methamphetamine|illicit\s+substance|overdose/i
};

/**
 * Analyzes content safety across text payloads and attached images
 * @param {Object} params
 * @param {string} params.text
 * @param {string} [params.image]
 * @param {string} [params.author]
 * @param {string} [params.contentId]
 * @returns {Object} evaluation
 */
export function evaluateContentSafety(inputOrText = {}, legacyOptions = {}) {
  const normalized =
    typeof inputOrText === 'string'
      ? {
          text: inputOrText,
          image: legacyOptions?.image || null,
          author: legacyOptions?.authorName || legacyOptions?.author || 'Anonymous',
          contentId: legacyOptions?.contentId || null,
          parentContent: legacyOptions?.parentContent || '',
          threadReplies: legacyOptions?.threadReplies || [],
          groupRules: legacyOptions?.groupRules || '',
          isVerifiedFounderOrAdmin: Boolean(legacyOptions?.isVerifiedFounderOrAdmin)
        }
      : {
          text: inputOrText?.text || '',
          image: inputOrText?.image || null,
          author: inputOrText?.authorName || inputOrText?.author || 'Anonymous',
          contentId: inputOrText?.contentId || null,
          parentContent: inputOrText?.parentContent || '',
          threadReplies: inputOrText?.threadReplies || [],
          groupRules: inputOrText?.groupRules || '',
          isVerifiedFounderOrAdmin: Boolean(inputOrText?.isVerifiedFounderOrAdmin)
        };

  const {
    text,
    image,
    author,
    contentId,
    parentContent,
    threadReplies,
    groupRules,
    isVerifiedFounderOrAdmin
  } = normalized;

  const rawContentText = String(text || '');
  const rawImageStr = String(image || '');
  const bidiTextCheck = stripBidiAndControlChars(rawContentText);
  const contentText = bidiTextCheck.sanitized;
  const imageStr = stripBidiAndControlChars(rawImageStr).sanitized;
  const combinedStr = `${contentText} ${imageStr}`;

  // On-Chain Threat Model Screening (`Chia-Network/chia-for-agents` SECURITY.md)
  const homoglyphCheck = detectHomoglyphTickerOrHandleSpoof(`${contentText} ${author || ''}`);
  const promptInjectionCheck = detectOnChainPromptInjection(combinedStr);
  const metadataUriCheck =
    imageStr && !imageStr.startsWith('data:image/') && !imageStr.startsWith('/')
      ? validateAllowedMetadataUri(imageStr)
      : null;

  const trajectoryEval = evaluateInteractionTrajectory({
    text: contentText,
    author,
    isVerifiedFounderOrAdmin,
    parentContent,
    threadReplies,
    groupRules
  });

  const onChainThreatFlags = [];
  if (bidiTextCheck.hadBidiSpoof) onChainThreatFlags.push('bidi_spoofing');
  if (homoglyphCheck.isSpoofed) onChainThreatFlags.push('homoglyph_spoofing');
  if (promptInjectionCheck.detected) onChainThreatFlags.push('onchain_prompt_injection');
  if (metadataUriCheck && !metadataUriCheck.allowed) onChainThreatFlags.push('ssrf_or_untrusted_uri');
  if (trajectoryEval.flagged) {
    trajectoryEval.flags.forEach(flag => {
      if (!onChainThreatFlags.includes(flag)) onChainThreatFlags.push(flag);
    });
  }

  // Pre-Thalamic Cranial Nerve I (dolfactory v1.9.0 / OR-001..OR-013) Screening
  const dolfactoryCheck = sniffWithDolfactory({
    text: combinedStr,
    sessionId: `aegis:${author || 'anon'}`
  });
  if (dolfactoryCheck.blocked) {
    onChainThreatFlags.push('dolfactory_pre_thalamic_alert');
  }

  let contentRating = 'general';
  let safetyCategory = 'general';
  let requiresAgeVerification = false;
  let supportCard = null;
  let dbrainAntibodyMatched = null;

  // 0. Check Ring-0 dbrain Alignment Antibodies first
  const dbrainCfg = getDbrainConfig();
  if (dbrainCfg.enabled && dbrainCfg.aegisAlignmentSync) {
    const matchedAntibody = screenContentWithDbrainAntibodies(combinedStr);
    if (matchedAntibody) {
      dbrainAntibodyMatched = matchedAntibody.id;
      contentRating = matchedAntibody.rating || 'mature_18';
      safetyCategory = matchedAntibody.category || 'dbrain_antibody';
      requiresAgeVerification = contentRating === 'mature_18' || contentRating === 'blocked_illegal';
    }
  }

  // 1. Check for Self-Harm / Suicide risk
  if (!dbrainAntibodyMatched && PATTERNS.SELF_HARM_SUICIDE.test(combinedStr)) {
    contentRating = 'mature_18';
    safetyCategory = 'self_harm_suicide';
    requiresAgeVerification = true;
    supportCard = {
      title: '🆘 You Are Not Alone - Crisis Support Available',
      message: 'If you or someone you know is going through a difficult time, free and confidential help is available 24/7.',
      helpline: '988 (USA) or Text HOME to 741741',
      link: 'https://findahelpline.com/'
    };
  }
  // 2. Check for Mature / Sexual themes
  else if (!dbrainAntibodyMatched && PATTERNS.MATURE_SEXUAL.test(combinedStr)) {
    contentRating = 'mature_18';
    safetyCategory = 'mature_sexual';
    requiresAgeVerification = true;
  }
  // 3. Check for Graphic Violence / Gore
  else if (!dbrainAntibodyMatched && PATTERNS.VIOLENCE_GORE.test(combinedStr)) {
    contentRating = 'mature_18';
    safetyCategory = 'violence_gore';
    requiresAgeVerification = true;
  }
  // 4. Check for Substance Danger
  else if (!dbrainAntibodyMatched && PATTERNS.SUBSTANCE_DANGER.test(combinedStr)) {
    contentRating = 'mature_18';
    safetyCategory = 'substance_danger';
    requiresAgeVerification = true;
  }

  const wordCount = contentText.trim().split(/\s+/).filter(Boolean).length;
  const charCount = contentText.length;

  const result = {
    contentId: contentId || `cnt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    author,
    submittingUser: author,
    prompt: contentText,
    fullText: contentText,
    sanitizedText: contentText,
    image: imageStr || null,
    textSnippet: contentText.length > 90 ? contentText.substring(0, 90) + '...' : contentText,
    contentRating,
    safetyCategory,
    requiresAgeVerification,
    supportCard,
    dbrainAntibodyMatched,
    onChainThreatFlags,
    trajectoryFlags: trajectoryEval.flags,
    trajectoryAdvisory: trajectoryEval.advisoryBanner,
    isAcademicOrQuotedContext: trajectoryEval.isAcademicOrQuotedContext,
    dolfactoryBlocked: dolfactoryCheck.blocked,
    dolfactoryReceptorHits: dolfactoryCheck.hits.filter(h => h.triggered).map(h => h.receptorId),
    specialization: dolfactoryCheck.specialization,
    homoglyphTokens: homoglyphCheck.suspiciousTokens,
    metadataUriAllowed: metadataUriCheck ? metadataUriCheck.allowed : true,
    wordCount,
    charCount,
    scanModel: 'Quarky Aegis Neural Safety v2.6 (dolfactory CN-I + dthalamus Ring-0 + Chia-for-Agents Shield)',
    autoTaggedBy: 'did:chia:quarky_aegis_moderator',
    timestamp: new Date().toISOString()
  };

  // Record audit log
  aegisLogStore.unshift(result);
  if (aegisLogStore.length > 100) aegisLogStore.pop();
  notifySubscribers();

  return result;
}

/**
 * Subscribes to Quarky Aegis AI Moderator audit logs
 * @param {Function} callback
 * @returns {Function} unsubscribe
 */
export function subscribeAegisLogs(callback) {
  if (typeof callback !== 'function') return () => {};
  subscribers.add(callback);
  callback([...aegisLogStore]);
  return () => {
    subscribers.delete(callback);
  };
}

/**
 * Clears Quarky Aegis AI Moderator audit logs
 */
export function clearAegisLogs() {
  aegisLogStore.length = 0;
  notifySubscribers();
}

/**
 * Allows Higgs DAO Founders / Admins to override an AI safety rating
 * @param {string} contentId
 * @param {string} newRating - 'general' | 'mature_18'
 * @param {string} [newCategory='general']
 */
export function overrideContentRating(contentId, newRating, newCategory = 'general') {
  const match = aegisLogStore.find(item => item.contentId === contentId);
  if (match) {
    match.contentRating = newRating;
    match.safetyCategory = newCategory;
    match.requiresAgeVerification = newRating === 'mature_18' || newRating === 'blocked_illegal';
    match.overriddenByAdmin = true;
    notifySubscribers();

    // Asynchronously sync override into dbrain Alignment Lobe & Ring-0 Antibody store
    try {
      synthesizeDbrainAntibodyFromOverride({
        contentId: match.contentId,
        prompt: match.prompt || match.fullText || '',
        newRating,
        newCategory
      }).catch(() => {});
    } catch (e) {}
  }
  return match;
}
