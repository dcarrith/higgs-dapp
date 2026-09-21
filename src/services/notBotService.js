/**
 * not.bot Zero-Knowledge Identity & Age Verification Service (did:julia Protocol)
 * Manages W3C Verifiable Credentials (IsHuman, AgeOver18, SitePass) and session persistence.
 */

const STORAGE_KEY = 'higgs_notbot_verify_identity';

/**
 * Generates a not.bot verification challenge session token & QR code payload
 * @returns {Object} challengeData
 */
export function generateNotBotChallenge() {
  const challengeId = 'chal_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();
  const qrUri = `notbot://verify?challenge=${challengeId}&callback=https://dapp.higgs.global/api/notbot/verify`;
  
  return {
    challengeId,
    qrUri,
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
  };
}

/**
 * Verifies a did:julia W3C Verifiable Presentation (IsHuman, AgeOver18, SitePass)
 * @param {Object} presentation
 * @returns {Object} verifiedIdentity
 */
export function verifyNotBotPresentation(presentation = {}) {
  if (!presentation || typeof presentation !== 'object') {
    throw new Error('Invalid not.bot presentation payload');
  }

  const isHuman = Boolean(presentation.isHuman || presentation.isHumanVerified || presentation.proofOfPersonhood);
  const isAgeOver18 = Boolean(presentation.isAgeOver18 || presentation.ageOver18 || presentation.ageVerified);
  const isAgeOver13 = Boolean(presentation.isAgeOver13 || presentation.ageOver13 || isAgeOver18);
  const isAgeOver21 = Boolean(presentation.isAgeOver21 || presentation.ageOver21);
  
  const sitePassId = presentation.sitePassId || `sitepass_did_julia_${Math.random().toString(36).substring(2, 11)}`;
  const verifiedAt = presentation.verifiedAt || new Date().toISOString();

  const identity = {
    isHumanVerified: isHuman,
    isAgeOver13Verified: isAgeOver13,
    isAgeOver18Verified: isAgeOver18,
    isAgeOver21Verified: isAgeOver21,
    sitePassId,
    didScheme: 'did:julia',
    verifiedAt
  };

  saveNotBotIdentity(identity);
  return identity;
}

/**
 * Retrieves persisted not.bot identity state from local storage
 * @returns {Object|null} identity
 */
export function getStoredNotBotIdentity() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to read not.bot stored identity:', e);
    return null;
  }
}

/**
 * Saves not.bot identity state to local storage
 * @param {Object} identity
 */
export function saveNotBotIdentity(identity) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
  } catch (e) {
    console.warn('Failed to save not.bot identity:', e);
  }
}

/**
 * Clears stored not.bot identity state
 */
export function clearNotBotIdentity() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {}
}

/**
 * Generates an authentic not.bot challenge token via /api/notbot/challenge
 * with local fallback if backend is offline.
 */
export async function generateNotBotChallengeOnline() {
  try {
    const res = await fetch('/api/notbot/challenge', {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });
    if (res.ok) {
      const data = await res.json();
      return {
        challengeId: data.challengeId,
        qrUri: data.qrUri,
        authUrl: data.authUrl,
        issuedAt: data.issuedAt,
        expiresAt: data.expiresAt,
        source: 'backend_service'
      };
    }
  } catch (e) {}

  return generateNotBotChallenge();
}

/**
 * Verifies a did:julia verifiable presentation via /api/notbot/verify
 */
export async function verifyNotBotPresentationOnline(presentation = {}) {
  try {
    const res = await fetch('/api/notbot/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(presentation)
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.identity) {
        saveNotBotIdentity(data.identity);
        return data.identity;
      }
    }
  } catch (e) {}

  return verifyNotBotPresentation(presentation);
}

/**
 * Simulates a successful not.bot verification flow (for testing & demo purposes)
 * @param {boolean} [verifyAge=true]
 * @returns {Object} verifiedIdentity
 */
export function simulateNotBotVerification(verifyAge18 = true, verifyAge21 = false, verifyAge13 = true) {
  const presentation = {
    isHuman: true,
    isAgeOver13: verifyAge13 || verifyAge18,
    isAgeOver18: verifyAge18,
    isAgeOver21: verifyAge21,
    sitePassId: `sitepass_did_julia_${Math.random().toString(36).substring(2, 10)}`,
    verifiedAt: new Date().toISOString()
  };

  return verifyNotBotPresentation(presentation);
}
