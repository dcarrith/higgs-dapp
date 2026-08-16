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
      const isMature = Boolean(
        capsule.requiresAgeVerification || 
        capsule.contentRating === 'mature_18' || 
        capsule.isMature ||
        (capsule.safetyCategory && capsule.safetyCategory !== 'general')
      );

      const securityPolicies = capsule.security_policies || {
        verification_provider: 'not.bot',
        active_threshold: isMature ? 'age_over_18' : null,
        polymorphic_rules: {
          age_over_13: { action: 'allow_merge', fallback: 'sandbox_content' },
          age_over_18: { action: 'allow_merge', fallback: 'sandbox_content' },
          age_over_21: { action: 'allow_merge', fallback: 'drop_capsule' }
        }
      };

      const activeThreshold = securityPolicies.active_threshold;

      // Check zero-knowledge credential clearance against active threshold (with strict Founder exception)
      const isFounderOrAdmin = Boolean(
        userCredentials.isHiggsDaoFounder === true || 
        userCredentials.isAdmin === true || 
        userCredentials.isFounderBypass === true
      );
      let hasClearance = isFounderOrAdmin;

      if (!hasClearance && activeThreshold) {
        if (activeThreshold === 'age_over_13') {
          hasClearance = Boolean(userCredentials.isAgeOver13Verified || userCredentials.isAgeOver18Verified || userCredentials.isAgeOver21Verified);
        } else if (activeThreshold === 'age_over_18') {
          hasClearance = Boolean(userCredentials.isAgeOver18Verified || userCredentials.isAgeOver21Verified);
        } else if (activeThreshold === 'age_over_21') {
          hasClearance = Boolean(userCredentials.isAgeOver21Verified);
        }
      }

      const rawReplies = Array.isArray(capsule.replies) ? capsule.replies : [];

      // If no activeThreshold on parent capsule, check clearance for individual replies
      if (!activeThreshold) {
        const processedReplies = rawReplies.map(reply => {
          if (!reply || typeof reply !== 'object') return reply;
          const isReplyMature = Boolean(
            reply.requiresAgeVerification ||
            reply.contentRating === 'mature_18' ||
            reply.isMature ||
            (reply.safetyCategory && reply.safetyCategory !== 'general')
          );
          if (isReplyMature && !hasClearance) {
            const hasReplyClearance = Boolean(
              isFounderOrAdmin ||
              userCredentials.isAgeOver18Verified ||
              userCredentials.isAgeOver21Verified
            );
            if (!hasReplyClearance) {
              return {
                ...reply,
                isSandboxed: true,
                gateStatus: 'sandbox_content',
                requiredThreshold: 'age_over_18'
              };
            }
          }
          return {
            ...reply,
            isSandboxed: false,
            gateStatus: 'allow_merge'
          };
        });

        return {
          ...capsule,
          gateStatus: 'allow_merge',
          isSandboxed: false,
          replies: processedReplies
        };
      }

      if (hasClearance) {
        return {
          ...capsule,
          gateStatus: 'allow_merge',
          isSandboxed: false,
          replies: rawReplies.map(r => ({
            ...r,
            isSandboxed: false,
            gateStatus: 'allow_merge'
          }))
        };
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

      // Sandbox all replies when parent capsule is age-gated/sandboxed
      const sandboxedReplies = rawReplies.map(reply => ({
        ...reply,
        isSandboxed: true,
        gateStatus: 'sandbox_content',
        requiredThreshold: activeThreshold
      }));

      if (fallbackAction === 'strip_adult_metadata') {
        // Redact adult fields
        return {
          ...capsule,
          content: '🔒 [Content Redacted: Requires not.bot Zero-Knowledge Age Verification]',
          image: null,
          gateStatus: 'strip_adult_metadata',
          isSandboxed: true,
          requiredThreshold: activeThreshold,
          replies: sandboxedReplies
        };
      }

      // Default: sandbox_content (Soft-Blur Feed Card with One-Click Verification Trigger)
      return {
        ...capsule,
        gateStatus: 'sandbox_content',
        isSandboxed: true,
        requiredThreshold: activeThreshold,
        replies: sandboxedReplies
      };
    }).filter(Boolean); // Filter out dropped capsules
  }, [capsules, userCredentials]);
}
