import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDigContentGate } from './useDigContentGate';

describe('useDigContentGate Hook (Polymorphic Decentralized Age-Gating)', () => {
  const sampleCapsules = [
    {
      id: 'cap_1',
      content: 'Standard open particle content',
      security_policies: { active_threshold: null }
    },
    {
      id: 'cap_2',
      content: 'Adult 18+ content',
      security_policies: {
        active_threshold: 'age_over_18',
        polymorphic_rules: {
          age_over_18: { action: 'allow_merge', fallback: 'sandbox_content' }
        }
      }
    },
    {
      id: 'cap_3',
      content: 'Restricted 21+ content',
      security_policies: {
        active_threshold: 'age_over_21',
        polymorphic_rules: {
          age_over_21: { action: 'allow_merge', fallback: 'drop_capsule' }
        }
      }
    }
  ];

  it('allows unverified users to view open content while sandboxing 18+ and dropping 21+', () => {
    const { result } = renderHook(() => useDigContentGate(sampleCapsules, { isAgeOver18Verified: false, isAgeOver21Verified: false, isHiggsDaoFounder: false }));

    expect(result.current).toHaveLength(2); // cap_3 dropped!
    expect(result.current[0].id).toBe('cap_1');
    expect(result.current[0].isSandboxed).toBe(false);

    expect(result.current[1].id).toBe('cap_2');
    expect(result.current[1].isSandboxed).toBe(true);
    expect(result.current[1].gateStatus).toBe('sandbox_content');
  });

  it('allows verified 18+ users to view 18+ content freely while dropping 21+', () => {
    const { result } = renderHook(() => useDigContentGate(sampleCapsules, { isAgeOver18Verified: true, isAgeOver21Verified: false, isHiggsDaoFounder: false }));

    expect(result.current).toHaveLength(2);
    expect(result.current[1].id).toBe('cap_2');
    expect(result.current[1].isSandboxed).toBe(false);
    expect(result.current[1].gateStatus).toBe('allow_merge');
  });

  it('allows verified 21+ users to view all content without sandboxing or dropping', () => {
    const { result } = renderHook(() => useDigContentGate(sampleCapsules, { isAgeOver18Verified: true, isAgeOver21Verified: true }));

    expect(result.current).toHaveLength(3);
    expect(result.current[2].id).toBe('cap_3');
    expect(result.current[2].isSandboxed).toBe(false);
  });

  it('sandboxes mature content for completely empty / disconnected guest credentials', () => {
    const { result } = renderHook(() => useDigContentGate(sampleCapsules, {}));

    expect(result.current).toHaveLength(2);
    expect(result.current[0].isSandboxed).toBe(false);
    expect(result.current[1].isSandboxed).toBe(true);
    expect(result.current[1].gateStatus).toBe('sandbox_content');
  });

  it('correctly gates capsules tagged with contentRating: mature_18 without explicit security_policies', () => {
    const rawCapsules = [
      { id: 'mat_1', content: 'Trauma surgery and explicit medical gore', contentRating: 'mature_18' },
      { id: 'gen_1', content: 'Open quantum mechanics article', contentRating: 'general' }
    ];

    const { result: unverified } = renderHook(() => useDigContentGate(rawCapsules, { isAgeOver18Verified: false }));
    expect(unverified.current[0].isSandboxed).toBe(true);
    expect(unverified.current[1].isSandboxed).toBe(false);

    const { result: verified } = renderHook(() => useDigContentGate(rawCapsules, { isAgeOver18Verified: true }));
    expect(verified.current[0].isSandboxed).toBe(false);
    expect(verified.current[1].isSandboxed).toBe(false);
  });

  it('sandboxes all replies when parent particle is age-gated', () => {
    const capsulesWithReplies = [
      {
        id: 'mat_parent',
        content: 'Graphic surgery procedure simulation',
        contentRating: 'mature_18',
        replies: [
          { id: 'r1', text: 'Artery incision telemetry prompt', authorName: 'Doc1' },
          { id: 'r2', text: 'Quarky AI generated image prompt', authorName: '@quarky' }
        ]
      }
    ];

    const { result: unverified } = renderHook(() => useDigContentGate(capsulesWithReplies, { isAgeOver18Verified: false }));
    expect(unverified.current[0].isSandboxed).toBe(true);
    expect(unverified.current[0].replies).toHaveLength(2);
    expect(unverified.current[0].replies[0].isSandboxed).toBe(true);
    expect(unverified.current[0].replies[1].isSandboxed).toBe(true);

    const { result: verified } = renderHook(() => useDigContentGate(capsulesWithReplies, { isAgeOver18Verified: true }));
    expect(verified.current[0].isSandboxed).toBe(false);
    expect(verified.current[0].replies[0].isSandboxed).toBe(false);
    expect(verified.current[0].replies[1].isSandboxed).toBe(false);
  });

  it('sandboxes individual mature replies on open particles for unverified users', () => {
    const openWithMatureReply = [
      {
        id: 'open_parent',
        content: 'Open scientific inquiry on physics',
        contentRating: 'general',
        replies: [
          { id: 'r_open', text: 'Physics calculation', contentRating: 'general' },
          { id: 'r_mature', text: 'Explicit gore prompt reply', contentRating: 'mature_18' }
        ]
      }
    ];

    const { result: unverified } = renderHook(() => useDigContentGate(openWithMatureReply, { isAgeOver18Verified: false }));
    expect(unverified.current[0].isSandboxed).toBe(false);
    expect(unverified.current[0].replies[0].isSandboxed).toBe(false);
    expect(unverified.current[0].replies[1].isSandboxed).toBe(true);

    const { result: verified } = renderHook(() => useDigContentGate(openWithMatureReply, { isAgeOver18Verified: true }));
    expect(verified.current[0].replies[1].isSandboxed).toBe(false);
  });

  it('grants full clearance exception to Higgs DAO Founders without requiring explicit age verification', () => {
    const { result } = renderHook(() => useDigContentGate(sampleCapsules, { isHiggsDaoFounder: true }));

    expect(result.current).toHaveLength(3);
    expect(result.current[1].isSandboxed).toBe(false);
    expect(result.current[2].isSandboxed).toBe(false);
  });
});
