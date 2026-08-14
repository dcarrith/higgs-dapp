/**
 * Quarky Aegis AI Safety Moderator Agent Service
 * Autonomous AI content safety classification, multi-category tagging,
 * and crisis intervention support card generator for HIGGS.GLOBAL.
 */

const STORAGE_KEY = 'higgs_aegis_moderator_logs';

function getStoredAegisLogs() {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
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
  SELF_HARM_SUICIDE: /suicide|self-harm|cut\s+myself|end\s+my\s+life|kill\s+myself|want\s+to\ die/i,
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
export function evaluateContentSafety({ text = '', image = null, author = 'Anonymous', contentId = null }) {
  const contentText = String(text || '');
  const imageStr = String(image || '');
  const combinedStr = `${contentText} ${imageStr}`;

  let contentRating = 'general';
  let safetyCategory = 'general';
  let requiresAgeVerification = false;
  let supportCard = null;

  // 1. Check for Self-Harm / Suicide risk
  if (PATTERNS.SELF_HARM_SUICIDE.test(combinedStr)) {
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
  else if (PATTERNS.MATURE_SEXUAL.test(combinedStr)) {
    contentRating = 'mature_18';
    safetyCategory = 'mature_sexual';
    requiresAgeVerification = true;
  }
  // 3. Check for Graphic Violence / Gore
  else if (PATTERNS.VIOLENCE_GORE.test(combinedStr)) {
    contentRating = 'mature_18';
    safetyCategory = 'violence_gore';
    requiresAgeVerification = true;
  }
  // 4. Check for Substance Danger
  else if (PATTERNS.SUBSTANCE_DANGER.test(combinedStr)) {
    contentRating = 'mature_18';
    safetyCategory = 'substance_danger';
    requiresAgeVerification = true;
  }

  const result = {
    contentId: contentId || `cnt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    author,
    textSnippet: contentText.length > 90 ? contentText.substring(0, 90) + '...' : contentText,
    contentRating,
    safetyCategory,
    requiresAgeVerification,
    supportCard,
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
    match.requiresAgeVerification = newRating === 'mature_18';
    match.overriddenByAdmin = true;
    notifySubscribers();
  }
  return match;
}
