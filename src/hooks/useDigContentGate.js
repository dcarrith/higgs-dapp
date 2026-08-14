import { useMemo } from 'react';

/**
 * Custom React Hook for Polymorphic Decentralized Age-Gating via not.bot & Chia DataLayer (DIG)
 * Evaluates incoming DataLayer capsules against local zero-knowledge threshold credentials.
 * 
 * @param {Array} capsules - Array of DataLayer capsules/particles
 * @param {Object} userCredentials - Local not.bot credential clearance flags
 * @returns {Array} processedCapsules
 */
export function useDigContentGate(capsules = [], userCredentials = {}) {
  return useMemo(() => {
    if (!Array.isArray(capsules)) return [];

    return capsules.map(capsule => {
      if (!capsule || typeof capsule !== 'object') return null;

      // Extract or synthesize security_policies metadata schema
      const securityPolicies = capsule.security_policies || {
        verification_provider: 'not.bot',
        active_threshold: (capsule.requiresAgeVerification || capsule.contentRating === 'mature_18') ? 'age_over_18' : null,
        polymorphic_rules: {
          age_over_13: { action: 'allow_merge', fallback: 'sandbox_content' },
          age_over_18: { action: 'allow_merge', fallback: 'sandbox_content' },
          age_over_21: { action: 'allow_merge', fallback: 'drop_capsule' }
        }
      };

      const activeThreshold = securityPolicies.active_threshold;

      // If no security threshold is required, allow capsule to merge freely
      if (!activeThreshold) {
        return { ...capsule, gateStatus: 'allow_merge', isSandboxed: false };
      }

      // Check zero-knowledge credential clearance against active threshold (with Founder exception)
      const isStoredFounderMode = typeof window !== 'undefined' ? localStorage.getItem('higgs_dao_founder_mode') !== 'false' : true;
      const isFounderOrAdmin = Boolean(
        userCredentials.isHiggsDaoFounder || 
        userCredentials.isAdmin || 
        userCredentials.isFounderBypass ||
        (userCredentials.isHiggsDaoFounder !== false && userCredentials.isAdmin !== false && isStoredFounderMode)
      );
      let hasClearance = isFounderOrAdmin;

      if (!hasClearance) {
        if (activeThreshold === 'age_over_13') {
          hasClearance = Boolean(userCredentials.isAgeOver13Verified || userCredentials.isAgeOver18Verified || userCredentials.isAgeOver21Verified);
        } else if (activeThreshold === 'age_over_18') {
          hasClearance = Boolean(userCredentials.isAgeOver18Verified || userCredentials.isAgeOver21Verified);
        } else if (activeThreshold === 'age_over_21') {
          hasClearance = Boolean(userCredentials.isAgeOver21Verified);
        }
      }

      if (hasClearance) {
        return { ...capsule, gateStatus: 'allow_merge', isSandboxed: false };
      }

      // Evaluate Polymorphic Fallback Action
      let fallbackAction = securityPolicies.polymorphic_rules?.[activeThreshold]?.fallback || 'sandbox_content';

      // Safeguard: Never drop 18+ adult content capsules from the feed. Always fallback to sandbox_content (frosted glass age-gate card).
      if (fallbackAction === 'drop_capsule' && activeThreshold !== 'age_over_21') {
        fallbackAction = 'sandbox_content';
      }

      if (fallbackAction === 'drop_capsule') {
        // Complete Omission (Total Privacy for extreme age_over_21 content)
        return null;
      }

      if (fallbackAction === 'strip_adult_metadata') {
        // Redact adult fields
        return {
          ...capsule,
          content: '🔒 [Content Redacted: Requires not.bot Zero-Knowledge Age Verification]',
          image: null,
          gateStatus: 'strip_adult_metadata',
          isSandboxed: true,
          requiredThreshold: activeThreshold
        };
      }

      // Default: sandbox_content (Soft-Blur Feed Card with One-Click Verification Trigger)
      return {
        ...capsule,
        gateStatus: 'sandbox_content',
        isSandboxed: true,
        requiredThreshold: activeThreshold
      };
    }).filter(Boolean); // Filter out dropped capsules
  }, [capsules, userCredentials]);
}
