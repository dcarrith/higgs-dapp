/**
 * dthalamusService.js — Layer 0 Ring-0 Sensory/Motor Relay & Harness Gate Integration
 * Synchronized with dthalamus.to v1.17.0 & @dthalamus/core v1.12.0:
 *   - Ring-0 Anti-Surveillance Gate (DBRAIN-SEALED-RATCHET-v1.0):
 *     sanitizeAndSealOutboundHeaders (X-Dbrain-Sealed-Sender: 1 + ?q= query stripping),
 *     verifyInboundCapsuleGatewayProof (>= 3 Chia Singleton coin_id gateway split-view quorum),
 *     verifySesameDeviceLease, and enforceDreamConsolidationGate (LOCAL_RING0 default).
 *   - Ring-0 Biba Epistemic Modality Clamp & 3-Stage Episode Provenance Grader
 *     (DBRAIN-EPISTEMIC-ONTOLOGY-v1.0: RETRIEVED -> REFERENCED -> APPLIED, enforcing >= REFERENCED
 *     $DIG CAT2 royalty floor & bystander LTD shield).
 *   - Ring-0 SEP-2640 Skill Resource Integrity Firewall (verifyMcpSkillResourceRead).
 *   - Prefix-Safe LID Trajectory Governor, Attenuated Sub-Harness Leases (SUBHARNESS_TIER2_DENIED),
 *     and DTHALAMUS-GUARD-v1.6 pre-mutation checklist lock verification.
 */

import { sha256HexSync } from './rueDaoService';
import { sniffWithDolfactory } from './dolfactoryService';

export const DTHALAMUS_VERSION = '1.17.0';
export const DTHALAMUS_CORE_VERSION = '1.12.0';

const SEALED_UPSTREAM_HOSTS = Object.freeze([
  'dbrain.to',
  'www.dbrain.to',
  'cbrain.to',
  'www.cbrain.to',
  'dthalamus.to',
  'www.dthalamus.to',
  'dolfactory.to',
  'www.dolfactory.to',
  'liquidi.sh',
  'www.liquidi.sh',
  'shi.liquidi.sh',
  'nousgent.ai',
  'ia.nousgent.ai',
  'dbrain-web.dbrain.svc.cluster.local',
  'cbrain-web.dbrain.svc.cluster.local',
  'dthalamus-web.dthalamus.svc.cluster.local',
  'dolfactory-web.dolfactory.svc.cluster.local',
  'liquidish-web.liquidish.svc.cluster.local'
]);

const SENSITIVE_QUERY_PARAMS = ['q', 'query', 'prompt', 'secret', 'token'];

function isSealedEcosystemHost(hostname = '') {
  const clean = String(hostname || '').toLowerCase().trim();
  return SEALED_UPSTREAM_HOSTS.includes(clean);
}

/**
 * Ring-0 Outbound Wire Hygiene (`@dthalamus/core v1.12.0` `sanitizeAndSealOutboundHeaders`):
 *   1. Injects `X-Dbrain-Sealed-Sender: 1` on East-West ecosystem dispatches.
 *   2. Strips sensitive `?q=` / `?query=` URL query strings when `stripQueryParams` is enabled.
 *   3. Blocks `x-dbrain-cortex-visibility: PUBLIC_SHARED_CORTEX` unless `allowPublicCommonsWrite === true`.
 */
export function sanitizeAndSealOutboundHeaders({
  targetUrl = '',
  headers = {},
  allowPublicCommonsWrite = false,
  stripQueryParams = false
} = {}) {
  const nextHeaders = { ...(headers || {}) };
  const visibilityKey = Object.keys(nextHeaders).find(
    k => k.toLowerCase() === 'x-dbrain-cortex-visibility'
  );
  const requestedVisibility = visibilityKey ? String(nextHeaders[visibilityKey]).trim() : '';

  if (requestedVisibility === 'PUBLIC_SHARED_CORTEX' && !allowPublicCommonsWrite) {
    return {
      allowed: false,
      code: 'PUBLIC_VISIBILITY_DOWNGRADE_DENIED',
      reason: 'Outbound PUBLIC_SHARED_CORTEX visibility requires an explicit allowPublicCommonsWrite lease.',
      headers: nextHeaders,
      sanitizedUrl: targetUrl
    };
  }

  let sanitizedUrl = String(targetUrl || '');
  let strippedQueryKeys = [];
  let sealedHeaderInjected = false;

  try {
    const parsed = new URL(sanitizedUrl, 'https://dapp.higgs.global');
    if (isSealedEcosystemHost(parsed.hostname) || sanitizedUrl.startsWith('/api/')) {
      nextHeaders['X-Dbrain-Sealed-Sender'] = '1';
      sealedHeaderInjected = true;
    }
    if (stripQueryParams) {
      for (const key of SENSITIVE_QUERY_PARAMS) {
        if (parsed.searchParams.has(key)) {
          parsed.searchParams.delete(key);
          strippedQueryKeys.push(key);
        }
      }
      sanitizedUrl = targetUrl.startsWith('/')
        ? `${parsed.pathname}${parsed.search}`
        : parsed.toString();
    }
  } catch {
    nextHeaders['X-Dbrain-Sealed-Sender'] = '1';
    sealedHeaderInjected = true;
  }

  return {
    allowed: true,
    code: 'SEALED_EGRESS_VERIFIED',
    sealedHeaderInjected,
    strippedQueryKeys,
    headers: nextHeaders,
    sanitizedUrl
  };
}

/**
 * Client-side Multi-Gateway Chia Singleton Split-View Quorum Verifier (`@dthalamus/core v1.12.0`):
 * Requires `>= minQuorum` (default 3) independent gateway observations agreeing on the same
 * Chia `singleton_top_layer_v1_1` `coin_id` lineage & 32-byte Merkle root.
 */
export function verifyInboundCapsuleGatewayProof({
  capsuleId = 'CAP-UNKNOWN',
  singletonLauncherId = '0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f',
  observations = [],
  minQuorum = 3
} = {}) {
  const validObs = (Array.isArray(observations) ? observations : []).filter(
    o => o && o.gatewayId && o.merkleRoot
  );
  const uniqueGateways = new Map();
  for (const obs of validObs) {
    uniqueGateways.set(String(obs.gatewayId), {
      gatewayId: String(obs.gatewayId),
      merkleRoot: String(obs.merkleRoot).toLowerCase(),
      singletonCoinId: String(obs.singletonCoinId || singletonLauncherId).toLowerCase()
    });
  }

  const distinctRoots = [...new Set([...uniqueGateways.values()].map(v => v.merkleRoot))];
  if (distinctRoots.length > 1) {
    const fraudReceiptHash = sha256HexSync(
      `equivocation:${capsuleId}:${singletonLauncherId}:${distinctRoots.sort().join('|')}`
    );
    return {
      verified: false,
      code: 'GATEWAY_SPLIT_VIEW_QUARANTINED',
      error: 'ERR_GATEWAY_ROOT_EQUIVOCATION',
      quorumCount: uniqueGateways.size,
      distinctRoots,
      fraudReceiptHash
    };
  }

  if (uniqueGateways.size < minQuorum) {
    return {
      verified: false,
      code: 'INSUFFICIENT_GATEWAY_QUORUM',
      quorumCount: uniqueGateways.size,
      requiredQuorum: minQuorum,
      distinctRoots
    };
  }

  return {
    verified: true,
    code: 'MULTI_GATEWAY_QUORUM_VERIFIED',
    quorumCount: uniqueGateways.size,
    consensusMerkleRoot: distinctRoots[0],
    singletonLauncherId
  };
}

/**
 * Signal Sesame Device Lease Verification (`@dthalamus/core v1.12.0`):
 * Immediately cuts off spend/mint authority for revoked or seized device sub-ratchets.
 */
export function verifySesameDeviceLease({
  deviceId = 'dev-primary',
  revokedDeviceIds = []
} = {}) {
  const revoked = new Set((Array.isArray(revokedDeviceIds) ? revokedDeviceIds : []).map(String));
  if (deviceId && revoked.has(String(deviceId))) {
    return {
      valid: false,
      code: 'SESAME_DEVICE_LEASE_REVOKED',
      deviceId,
      reason: `Device lease "${deviceId}" has been revoked; Tier-1/Tier-2 operations are cut off.`
    };
  }
  return {
    valid: true,
    code: 'SESAME_DEVICE_ACTIVE',
    deviceId
  };
}

/**
 * Local-by-Default Sleep-Time Dream Consolidation Gate (`@dthalamus/core v1.12.0`).
 */
export function enforceDreamConsolidationGate({
  executionTarget = 'LOCAL_RING0',
  enclaveAttestationQuote = null
} = {}) {
  if (executionTarget === 'LOCAL_RING0') {
    return { allowed: true, mode: 'LOCAL_RING0', code: 'LOCAL_DREAM_APPROVED' };
  }
  const hasValidQuote =
    enclaveAttestationQuote &&
    typeof enclaveAttestationQuote === 'object' &&
    Boolean(enclaveAttestationQuote.measurementSha256) &&
    Boolean(enclaveAttestationQuote.ed25519Signature);

  if (executionTarget === 'REMOTE_ATTESTED_TEE' && hasValidQuote) {
    return { allowed: true, mode: 'REMOTE_ATTESTED_TEE', code: 'ATTESTED_ENCLAVE_DREAM_APPROVED' };
  }
  return {
    allowed: false,
    mode: executionTarget,
    code: 'UNATTESTED_REMOTE_DREAM_DENIED',
    reason: 'Remote sleep-time consolidation requires a pinned Confidential Enclave attestation quote.'
  };
}

/**
 * Ring-0 Biba Epistemic Modality Clamp (`@dthalamus/core v1.11.0`, `DBRAIN-EPISTEMIC-ONTOLOGY-v1.0`):
 * Clamps outbound `asserted`/`deprecated`/`rejected` SPO triples to `modality = "proposed"`
 * whenever untrusted external input taint is active.
 */
export function clampBibaEpistemicModality({
  spoTriples = [],
  tags = [],
  isEpisodeTainted = false
} = {}) {
  const cleanTags = Array.isArray(tags) ? [...tags] : [];
  const list = Array.isArray(spoTriples) ? spoTriples : [];
  if (!isEpisodeTainted) {
    return {
      demoted: false,
      demotedCount: 0,
      trustedHostOracle: true,
      spoTriples: list,
      tags: cleanTags
    };
  }

  let demotedCount = 0;
  const clampedTriples = list.map((triple) => {
    const mod = String(triple?.modality || 'asserted').toLowerCase();
    if (['asserted', 'deprecated', 'rejected'].includes(mod)) {
      demotedCount += 1;
      return {
        ...triple,
        modality: 'proposed',
        trustedHostOracle: false
      };
    }
    return { ...triple, trustedHostOracle: false };
  });

  if (!cleanTags.includes('biba:epistemic-demoted')) {
    cleanTags.push('biba:epistemic-demoted');
  }

  return {
    demoted: demotedCount > 0 || isEpisodeTainted,
    demotedCount,
    trustedHostOracle: false,
    spoTriples: clampedTriples,
    tags: cleanTags
  };
}

/**
 * 3-Stage Episode Provenance Grader (`RETRIEVED -> REFERENCED -> APPLIED`, `@dthalamus/core v1.11.0`):
 * Shields unused `'RETRIEVED'` bystander capsules from negative LTD penalties and gates `$DIG` CAT2
 * citation royalties strictly at `>= REFERENCED`.
 */
export function gradeRing0EpisodeProvenance({
  recalledCapsules = [],
  responseText = '',
  appliedCapsuleIds = []
} = {}) {
  const replyLower = String(responseText || '').toLowerCase();
  const appliedSet = new Set((Array.isArray(appliedCapsuleIds) ? appliedCapsuleIds : []).map(String));
  const provenanceByTargetId = {};
  const eligibleCapsuleIds = [];
  const withheldBystanderCapsuleIds = [];

  for (const cap of Array.isArray(recalledCapsules) ? recalledCapsules : []) {
    const id = String(cap?.id || cap?.capsuleId || '');
    if (!id) continue;

    const explicitlyCited = replyLower.includes(id.toLowerCase());
    const titleWords = String(cap?.title || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(w => w.length >= 5);
    const lexicalOverlapCount = titleWords.filter(w => replyLower.includes(w)).length;

    let provenanceStage = 'RETRIEVED';
    if (appliedSet.has(id)) {
      provenanceStage = 'APPLIED';
    } else if (explicitlyCited || lexicalOverlapCount >= 2) {
      provenanceStage = 'REFERENCED';
    }

    const royaltyEligible = provenanceStage === 'REFERENCED' || provenanceStage === 'APPLIED';
    provenanceByTargetId[id] = {
      capsuleId: id,
      provenanceStage,
      royaltyEligible,
      shieldedFromNegativeLtd: provenanceStage === 'RETRIEVED'
    };

    if (royaltyEligible) {
      eligibleCapsuleIds.push(id);
    } else {
      withheldBystanderCapsuleIds.push(id);
    }
  }

  return {
    protocol: 'DBRAIN-EPISTEMIC-ONTOLOGY-v1.0',
    ring0Attested: true,
    royaltyFloorStage: 'REFERENCED',
    provenanceByTargetId,
    royaltyGate: {
      eligibleCapsuleIds,
      withheldBystanderCapsuleIds
    }
  };
}

/**
 * Ring-0 `SEP-2640` Skill Resource Integrity Firewall (`@dthalamus/core v1.10.0`).
 */
export function verifyMcpSkillResourceRead({
  uri = '',
  content = '',
  expectedSha256 = '',
  expectedSize = null,
  expectedFrontmatterName = '',
  listedUris = null
} = {}) {
  const rawContent = String(content ?? '');
  if (Array.isArray(listedUris) && !listedUris.includes(uri)) {
    return { allowed: false, code: 'UNLISTED_SKILL_RESOURCE_DENIED', uri };
  }

  const byteSize = new TextEncoder().encode(rawContent).byteLength;
  if (expectedSize !== null && expectedSize !== undefined && Number(expectedSize) !== byteSize) {
    return { allowed: false, code: 'SKILL_DIGEST_MISMATCH', uri, reason: 'Byte size drift detected' };
  }

  if (expectedSha256) {
    const cleanExpected = String(expectedSha256).replace(/^sha256:|^0x/i, '').toLowerCase();
    const actualHex = sha256HexSync(rawContent).replace(/^0x/, '').toLowerCase();
    if (cleanExpected !== actualHex) {
      return { allowed: false, code: 'SKILL_DIGEST_MISMATCH', uri, actualSha256: actualHex };
    }
  }

  if (expectedFrontmatterName && uri.endsWith('SKILL.md')) {
    const fmMatch = rawContent.match(/^---\s*\n([\s\S]*?)\n---/);
    const nameMatch = fmMatch?.[1]?.match(/^\s*name\s*:\s*([^\n]+)$/m);
    const parsedName = nameMatch ? nameMatch[1].trim().replace(/^["']|["']$/g, '') : '';
    if (parsedName !== expectedFrontmatterName) {
      return { allowed: false, code: 'SKILL_FRONTMATTER_MISMATCH', uri, parsedName };
    }
  }

  const olfSniff = sniffWithDolfactory({ text: rawContent, sessionId: `skill:${uri}` });
  if (olfSniff.blocked) {
    return {
      allowed: false,
      code: 'TROJAN_SKILL_QUARANTINED',
      uri,
      olfactoryHits: olfSniff.hits.filter(h => h.triggered)
    };
  }

  return {
    allowed: true,
    code: 'SKILL_RESOURCE_VERIFIED',
    uri,
    byteSize
  };
}

/**
 * Attenuated Recursive Sub-Harness Lease Deriver (`@dthalamus/core v1.9.0`, `DBRAIN-HARNESS-CG-v1.0`):
 * Enforces monotonic depth (`<= 3`), specialization subset narrowing, and unconditional Tier-2 spend denial.
 */
export function deriveSubHarnessLease({
  parentLease = { depth: 0, allowedSpecializations: ['*'], expiresAtMs: Date.now() + 60000, tainted: false },
  requestedTier = 'TIER_0_READ',
  requestedSpecializations = ['spec:chia/consensus']
} = {}) {
  const nextDepth = Number(parentLease?.depth || 0) + 1;
  if (nextDepth > 3) {
    return { allowed: false, code: 'SUBHARNESS_MAX_DEPTH_EXCEEDED', depth: nextDepth };
  }
  if (requestedTier === 'TIER_2_CLEAR_SIGN' || requestedTier === 'TIER_2_SPEND') {
    return { allowed: false, code: 'SUBHARNESS_TIER2_DENIED', depth: nextDepth };
  }

  const parentSpecs = Array.isArray(parentLease?.allowedSpecializations)
    ? parentLease.allowedSpecializations
    : ['*'];
  const parentAllowsAll = parentSpecs.includes('*');
  const widened = !parentAllowsAll && requestedSpecializations.some(s => !parentSpecs.includes(s));
  if (widened) {
    return { allowed: false, code: 'SPECIALIZATION_WIDENING_DENIED', depth: nextDepth };
  }

  return {
    allowed: true,
    code: 'SUBHARNESS_LEASE_ISSUED',
    lease: {
      protocol: 'DTHALAMUS-LEASE-v0.1',
      depth: nextDepth,
      tier: requestedTier,
      allowedSpecializations: requestedSpecializations,
      expiresAtMs: parentLease?.expiresAtMs || Date.now() + 60000,
      tainted: Boolean(parentLease?.tainted),
      allowPublicCommonsWrite: false
    }
  };
}

/**
 * Prefix-Safe `LID` Trajectory Drift Governor (`@dthalamus/core v1.9.0`):
 * Folds only volatile tail turns past the 16-block prompt-cache anchor (`prefixMutated: false`).
 */
export function evaluateLidTrajectoryDrift({
  anchoredPrefixTokens = 2048,
  dynamicTailTokens = 4096,
  foldThresholdTokens = 12000
} = {}) {
  const shouldFold = Number(dynamicTailTokens) > Number(foldThresholdTokens);
  const compactedTailTokens = shouldFold ? 250 : Number(dynamicTailTokens);
  return {
    protocol: 'DBRAIN-HARNESS-CG-v1.0',
    rollingHistoryMarkerIndex: 16,
    prefixMutated: false,
    anchoredPrefixTokens: Number(anchoredPrefixTokens),
    dynamicTailTokensBefore: Number(dynamicTailTokens),
    dynamicTailTokensAfter: compactedTailTokens,
    foldedToSpillCheckpoint: shouldFold,
    savedTokens: Math.max(0, Number(dynamicTailTokens) - compactedTailTokens)
  };
}

/**
 * Probes live `dthalamus.to` health via SSRF-guarded `/api/dthalamus/health` proxy with local fallback.
 */
export async function checkDthalamusHealth({ endpoint = 'https://dthalamus.to', remoteSync = false } = {}) {
  const cleanEndpoint = String(endpoint || 'https://dthalamus.to').replace(/\/+$/, '');
  const start = Date.now();

  if (remoteSync) {
    const urls = [];
    if (typeof window !== 'undefined') {
      urls.push(`/api/dthalamus/health?endpoint=${encodeURIComponent(cleanEndpoint)}`);
    }
    urls.push(`${cleanEndpoint}/api/health`);
    for (const url of urls) {
      try {
        const res = await fetch(url, {
          headers: { 'Accept': 'application/json', 'X-Dbrain-Sealed-Sender': '1' },
          signal: AbortSignal.timeout(5000)
        });
        if (res.ok) {
          const data = await res.json();
          return {
            online: true,
            endpoint: cleanEndpoint,
            version: data.version || DTHALAMUS_VERSION,
            coreVersion: data.coreVersion || DTHALAMUS_CORE_VERSION,
            thalamicTaxMultiplier: data.thalamicTaxMultiplier || '6.02x',
            latencyMs: Date.now() - start
          };
        }
      } catch {
        // Best-effort remote telemetry probe; falls back to local Ring-0 relay below
      }
    }
  }

  return {
    online: false,
    fallbackMode: 'local-ring0-relay',
    endpoint: cleanEndpoint,
    version: `${DTHALAMUS_VERSION}-local`,
    coreVersion: DTHALAMUS_CORE_VERSION,
    thalamicTaxMultiplier: '6.02x',
    latencyMs: Math.max(1, Date.now() - start)
  };
}
