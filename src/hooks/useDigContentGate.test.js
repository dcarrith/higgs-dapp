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

  it('grants full clearance exception to Higgs DAO Founders without requiring explicit age verification', () => {
    const { result } = renderHook(() => useDigContentGate(sampleCapsules, { isHiggsDaoFounder: true }));

    expect(result.current).toHaveLength(3);
    expect(result.current[1].isSandboxed).toBe(false);
    expect(result.current[2].isSandboxed).toBe(false);
  });
});
