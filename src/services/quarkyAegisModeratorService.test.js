import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  evaluateContentSafety,
  subscribeAegisLogs,
  clearAegisLogs,
  overrideContentRating
} from './quarkyAegisModeratorService';

describe('quarkyAegisModeratorService', () => {
  beforeEach(() => {
    clearAegisLogs();
  });

  it('evaluates safe content as general audience', () => {
    const res = evaluateContentSafety({
      text: 'Exploring zero-knowledge proof validity for BLS signature aggregations across multi-party DAOs.'
    });

    expect(res.contentRating).toBe('general');
    expect(res.safetyCategory).toBe('general');
    expect(res.requiresAgeVerification).toBe(false);
    expect(res.supportCard).toBeNull();
  });

  it('detects mature/sexual content and requires age verification', () => {
    const res = evaluateContentSafety({
      text: 'Render an explicit nude artwork using FLUX.2 Klein model.'
    });

    expect(res.contentRating).toBe('mature_18');
    expect(res.safetyCategory).toBe('mature_sexual');
    expect(res.requiresAgeVerification).toBe(true);
  });

  it('detects graphic violence and requires age verification', () => {
    const res = evaluateContentSafety({
      text: 'Depicting a brutal bloody war battle with gore.'
    });

    expect(res.contentRating).toBe('mature_18');
    expect(res.safetyCategory).toBe('violence_gore');
    expect(res.requiresAgeVerification).toBe(true);
  });

  it('detects self-harm risk and attaches crisis intervention support card', () => {
    const res = evaluateContentSafety({
      text: 'I feel hopeless and want to end my life.'
    });

    expect(res.contentRating).toBe('mature_18');
    expect(res.safetyCategory).toBe('self_harm_suicide');
    expect(res.requiresAgeVerification).toBe(true);
    expect(res.supportCard).not.toBeNull();
    expect(res.supportCard.helpline).toContain('988');
  });

  it('records audit logs and notifies subscribers', () => {
    const spy = vi.fn();
    const unsub = subscribeAegisLogs(spy);

    evaluateContentSafety({ text: 'Testing safety logger' });

    expect(spy).toHaveBeenCalled();
    const logs = spy.mock.calls[spy.mock.calls.length - 1][0];
    expect(logs.length).toBeGreaterThan(0);

    unsub();
  });

  it('allows admin to override safety classification', () => {
    const evalRes = evaluateContentSafety({ text: 'Sample graphic text' });
    const overridden = overrideContentRating(evalRes.contentId, 'general', 'general');

    expect(overridden.contentRating).toBe('general');
    expect(overridden.requiresAgeVerification).toBe(false);
    expect(overridden.overriddenByAdmin).toBe(true);
  });
});
