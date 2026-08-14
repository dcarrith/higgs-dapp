import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateNotBotChallenge,
  verifyNotBotPresentation,
  getStoredNotBotIdentity,
  saveNotBotIdentity,
  clearNotBotIdentity,
  simulateNotBotVerification
} from './notBotService';

describe('notBotService (did:julia Protocol)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('generates a valid challenge session token and QR URI', () => {
    const challenge = generateNotBotChallenge();
    expect(challenge.challengeId).toMatch(/^chal_/);
    expect(challenge.qrUri).toContain('notbot://verify');
    expect(challenge.issuedAt).toBeDefined();
    expect(challenge.expiresAt).toBeDefined();
  });

  it('verifies a did:julia verifiable presentation and saves identity', () => {
    const presentation = {
      isHuman: true,
      isAgeOver18: true,
      sitePassId: 'sp_test_12345'
    };

    const result = verifyNotBotPresentation(presentation);
    expect(result.isHumanVerified).toBe(true);
    expect(result.isAgeOver18Verified).toBe(true);
    expect(result.sitePassId).toBe('sp_test_12345');
    expect(result.didScheme).toBe('did:julia');

    const stored = getStoredNotBotIdentity();
    expect(stored).toEqual(result);
  });

  it('throws error for invalid presentation payload', () => {
    expect(() => verifyNotBotPresentation(null)).toThrow('Invalid not.bot presentation payload');
  });

  it('simulates not.bot verification correctly', () => {
    const result = simulateNotBotVerification(true);
    expect(result.isHumanVerified).toBe(true);
    expect(result.isAgeOver18Verified).toBe(true);

    const unverifiedAge = simulateNotBotVerification(false);
    expect(unverifiedAge.isHumanVerified).toBe(true);
    expect(unverifiedAge.isAgeOver18Verified).toBe(false);
  });

  it('clears stored identity cleanly', () => {
    simulateNotBotVerification(true);
    expect(getStoredNotBotIdentity()).not.toBeNull();

    clearNotBotIdentity();
    expect(getStoredNotBotIdentity()).toBeNull();
  });
});
