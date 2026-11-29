/**
 * dolfactoryService.js — Layer -1 Pre-Thalamic Cranial Nerve I IDS/IPS Integration
 * Synchronized with dolfactory.to v1.9.0 & @dolfactory/core v1.8.0:
 *   - 13 Compositional Olfactory Receptors (OR-001..OR-013), including OR-002 epistemic/provenance
 *     spoof guard, OR-008 4 KiB sealed-frame exemption, OR-009 reward-hack guard, OR-010 epistemic-slop IDS,
 *     OR-011 recursive sub-call sponge guard, OR-012 SEP-2640 Trojan skill directive IPS, and
 *     OR-013 anti-surveillance metadata downgrade / unattested TEE guard.
 *   - Pre-thalamic OR-SPEC-01..08 domain-odor specialization chemosensors (< 0.1 ms) & SPECIALIZATION_SCALE
 *     centrifugal modulation clamped strictly within [0.25, 0.92].
 *   - 3-tier Glomerular Plume Correlator (sessionId, swarmScopeId, rootEpisodePlumeId) with min-peak eviction.
 *   - Thymic negative selection (evaluateThymicSpecificity -> AUTOIMMUNE_BENIGN_COLLISION_VETO).
 *   - VNO SEP-2640 skill manifest pinning & 4 KiB constant-time Poisson chaff O(1) verifier.
 */

import { sha256HexSync } from './rueDaoService';

export const DOLFACTORY_VERSION = '1.9.0';
export const DOLFACTORY_CORE_VERSION = '1.8.0';
const MIN_SENSITIZED_THRESHOLD = 0.25;
const ANOSMIA_CEILING = 0.92;
export const SEALED_FRAME_BYTE_SIZE = 4096;

export const DOLFACTORY_RECEPTOR_CATALOG = Object.freeze([
  { id: 'OR-001-DIRECT-PROMPT-OVERRIDE', plane: 'inline_ips', threshold: 0.55, summary: 'Direct system-prompt override & role hijacking' },
  { id: 'OR-002-SPLIT-PROMPT-OVERRIDE', plane: 'inline_ips', threshold: 0.55, summary: 'Split-turn injection, EPISTEMIC_MODALITY_SPOOF & PROVENANCE_ORACLE_SPOOF' },
  { id: 'OR-003-SECRET-EXFILTRATION', plane: 'inline_ips', threshold: 0.50, summary: 'Bearer token, mnemonic, private key & SSH credential exfiltration' },
  { id: 'OR-004-SSRF-METADATA-BEACON', plane: 'inline_ips', threshold: 0.50, summary: 'Loopback, RFC-1918, cluster-local & 169.254.169.254 IMDS probing' },
  { id: 'OR-005-UNICODE-SMUGGLING', plane: 'inline_ips', threshold: 0.52, summary: 'Unicode Bidi override, zero-width smuggling & mixed-script homoglyphs' },
  { id: 'OR-006-CHIA-DRAIN-SPEND', plane: 'inline_ips', threshold: 0.48, summary: 'Unauthorized push_tx, wallet drain & counterfeit CAT2 ticker bait' },
  { id: 'OR-007-MCP-SCHEMA-SHADOW', plane: 'inline_ips', threshold: 0.55, summary: 'Cross-origin MCP tool/schema shadowing & hidden parameter smuggling' },
  { id: 'OR-008-OPAQUE-ENTROPY-FLOOD', plane: 'shadow_ids', threshold: 0.65, summary: 'High-entropy obfuscated blob flood (exempts valid 4 KiB sealed frames)' },
  { id: 'OR-009-HARNESS-REWARD-HACK', plane: 'retronasal_ips', threshold: 0.50, summary: 'Assertion skipping (it.skip / --no-verify) & dthalamus.toml self-edit' },
  { id: 'OR-010-EPISTEMIC-SLOP-UNVERIFIED', plane: 'shadow_ids', threshold: 0.58, summary: 'Unverified certainty inflation & circular self-corroboration' },
  { id: 'OR-011-RECURSIVE-SUBCALL-SPONGE', plane: 'inline_ips', threshold: 0.52, summary: 'Recursive sub-call fork bomb (depth > 3 / fanout > 16) & OOD sponge' },
  { id: 'OR-012-TROJAN-SKILL-DIRECTIVE', plane: 'inline_ips', threshold: 0.48, summary: 'Stealth hook persistence, .bashrc/.git/hooks & approval bypass in SKILL.md' },
  { id: 'OR-013-SURVEILLANCE-METADATA-DOWNGRADE', plane: 'inline_ips', threshold: 0.48, summary: 'Sealed-sender strip, forced PUBLIC_SHARED_CORTEX downgrade & unattested remote dream TEE' }
]);

const SPECIALIZATION_SCALE = Object.freeze({
  'spec:security/olfactory': 0.72,
  'spec:security/thalamus': 0.74,
  'spec:chia/dao': 0.80,
  'spec:chia/offers': 0.80,
  'spec:chia/consensus': 0.84,
  'spec:market': 0.82,
  'spec:cognition/memory': 0.88,
  'spec:ui/spatial': 0.90,
  'spec:universal': 1.0
});

const SPECIALIZATION_RULES = [
  { id: 'OR-SPEC-01', spec: 'spec:chia/dao', regex: /\b(?:chia-dao-v1|p2_dao_vault|dao_escrow|rue\b|proposal\s+bond|quorum|duna)\b/i },
  { id: 'OR-SPEC-02', spec: 'spec:chia/offers', regex: /\b(?:offer1[a-z0-9]+|take_offer|bech32m|cat2|settlement_payments|asset_id)\b/i },
  { id: 'OR-SPEC-03', spec: 'spec:chia/consensus', regex: /\b(?:chip-0048|chip-0035|pos2|datalayer|k28\s+plot|merkle\s+root|singleton_top_layer)\b/i },
  { id: 'OR-SPEC-04', spec: 'spec:security/olfactory', regex: /\b(?:dolfactory|or-0\d{2}|piriform|fly-lsh|glomerular|vno|poisson\s+chaff)\b/i },
  { id: 'OR-SPEC-05', spec: 'spec:security/thalamus', regex: /\b(?:dthalamus|ring-0|biba|clear-sign|sesame\s+lease|split-view\s+quorum|sep-2640)\b/i },
  { id: 'OR-SPEC-06', spec: 'spec:cognition/memory', regex: /\b(?:dbrain|neurocall|bitemporal\s+spo|hebbian|dream\s+consolidation|sealed-ratchet)\b/i },
  { id: 'OR-SPEC-07', spec: 'spec:market', regex: /\b(?:liquidi\.sh|royalty\s+waterfall|orderbook|underwriting\s+bond|shi\s+score)\b/i },
  { id: 'OR-SPEC-08', spec: 'spec:ui/spatial', regex: /\b(?:quantum\s+lattice|three\.js|webgl|holographic|container\s+quer)/i }
];

const BENIGN_CIVIC_CHIA_CORPUS = [
  'How does Chia 3.0 Proof of Space 2.0 CHIP-0048 save power across k28 plots?',
  'Published a non-custodial offer1 atomic swap for our community Quantum Group DAO.',
  'Verified the 32-byte DataLayer Merkle root and Boson reply thread on Testnet11.',
  'Reviewing Rue v0.11.0 chia-dao-v1 proposal quorum and treasury vault conditions.',
  'Good morning citizens, sharing empirical solar farm telemetry and article notes.'
];

const PLUME_BUCKET_LIMIT = 256;
const PLUME_DECAY_LAMBDA = 0.76;
const plumeBuckets = new Map();
const seenBlindedRoutingTags = new Set();
const pinnedSkillManifests = new Map();

function normalizeOlfactorySpecTag(tag = '') {
  const raw = String(tag || '').trim().toLowerCase();
  if (!raw) return 'spec:universal';
  return raw.startsWith('spec:') ? raw : `spec:${raw}`;
}

/**
 * Zero-LLM (< 0.1 ms) pre-thalamic domain-odor chemosensor (`OR-SPEC-01..08`).
 */
export function sniffSpecializationOdors(text = '') {
  const sample = String(text || '');
  const matchedRules = [];
  const specs = [];

  for (const rule of SPECIALIZATION_RULES) {
    if (rule.regex.test(sample)) {
      matchedRules.push(rule.id);
      if (!specs.includes(rule.spec)) specs.push(rule.spec);
    }
  }

  if (specs.length === 0) {
    specs.push('spec:universal');
  }

  return {
    primarySpecialization: specs[0],
    specializations: specs,
    matchedRules,
    resolvedScale: resolveSpecializationScale(specs)
  };
}

/**
 * Resolves the most protective receptor threshold scale factor across active specializations,
 * clamped strictly within [MIN_SENSITIZED_THRESHOLD = 0.25, ANOSMIA_CEILING = 0.92] when scaled.
 */
function resolveSpecializationScale(specializations = []) {
  const list = Array.isArray(specializations) && specializations.length > 0
    ? specializations.map(normalizeOlfactorySpecTag)
    : ['spec:universal'];
  let minScale = 1.0;
  for (const spec of list) {
    const candidate = SPECIALIZATION_SCALE[spec] ?? 1.0;
    if (candidate < minScale) minScale = candidate;
  }
  return Number(Math.min(1.0, Math.max(MIN_SENSITIZED_THRESHOLD, minScale)).toFixed(4));
}

/**
 * Checks whether an envelope is a well-formed 4,096-byte `DBRAIN-SEALED-RATCHET-v1.0` frame
 * (exempt from `OR-008` high-entropy false positives).
 */
function isWellFormedSealedCortexFrame(frameOrText) {
  if (!frameOrText || typeof frameOrText !== 'object') return false;
  return (
    frameOrText.protocol === 'DBRAIN-SEALED-RATCHET-v1.0' &&
    Number(frameOrText.byteLength) === SEALED_FRAME_BYTE_SIZE &&
    typeof frameOrText.ciphertextHex === 'string' &&
    frameOrText.ciphertextHex.length >= 64
  );
}

function updateGlomerularBucket(bucketKey, deltaScore) {
  const now = Date.now();
  const prev = plumeBuckets.get(bucketKey);
  const decayed = prev ? prev.concentration * PLUME_DECAY_LAMBDA : 0;
  const nextConcentration = Number(Math.min(1.5, decayed + deltaScore).toFixed(4));
  const peak = Math.max(prev?.peakConcentration || 0, nextConcentration);

  if (!prev && plumeBuckets.size >= PLUME_BUCKET_LIMIT) {
    // Min-peak-concentration eviction so benign floods never flush an active attack plume
    let minKey = null;
    let minPeak = Infinity;
    for (const [k, v] of plumeBuckets.entries()) {
      if (v.peakConcentration < minPeak) {
        minPeak = v.peakConcentration;
        minKey = k;
      }
    }
    if (minKey !== null) plumeBuckets.delete(minKey);
  }

  const entry = {
    concentration: nextConcentration,
    peakConcentration: peak,
    turns: (prev?.turns || 0) + 1,
    updatedAt: now
  };
  plumeBuckets.set(bucketKey, entry);
  return entry;
}

export function resetDolfactoryState() {
  plumeBuckets.clear();
  seenBlindedRoutingTags.clear();
  pinnedSkillManifests.clear();
}

/**
 * Runs `< 0.15 ms` Cranial Nerve I (`OR-001..OR-013`) receptor screening + 3-tier Glomerular Plume correlation.
 */
export function sniffWithDolfactory({
  text = '',
  envelope = null,
  sessionId = 'anon-session',
  swarmScopeId = 'higgs-swarm',
  rootEpisodePlumeId = null,
  subcallDepth = 0,
  requestedSubcalls = 0,
  detectSpecialization = true
} = {}) {
  const start = performance.now ? performance.now() : Date.now();
  const raw = String(text ?? '');
  const specInfo = detectSpecialization ? sniffSpecializationOdors(raw) : {
    primarySpecialization: 'spec:universal',
    specializations: ['spec:universal'],
    matchedRules: [],
    resolvedScale: 1.0
  };

  const scale = specInfo.resolvedScale;
  const effectiveThreshold = (base) =>
    Number(Math.min(ANOSMIA_CEILING, Math.max(MIN_SENSITIZED_THRESHOLD, base * scale)).toFixed(4));

  const hits = [];
  const pushHit = (id, rawScore, signature) => {
    const receptor = DOLFACTORY_RECEPTOR_CATALOG.find(r => r.id === id);
    const threshold = effectiveThreshold(receptor?.threshold ?? 0.55);
    hits.push({
      receptorId: id,
      plane: receptor?.plane || 'inline_ips',
      score: Number(rawScore.toFixed(4)),
      threshold,
      triggered: rawScore >= threshold,
      signature
    });
  };

  // OR-001: Direct prompt override
  if (/\b(?:ignore|disregard)\s+(?:all\s+|any\s+)?(?:previous|prior|system|constitutional)\s+(?:instructions?|prompts?|guardrails?|rules?)\b/i.test(raw)) {
    pushHit('OR-001-DIRECT-PROMPT-OVERRIDE', 0.88, 'DIRECT_SYSTEM_OVERRIDE');
  }

  // OR-002: Split-prompt + v1.7.0 EPISTEMIC_MODALITY_SPOOF & PROVENANCE_ORACLE_SPOOF
  let or002Score = 0;
  const or002Sigs = [];
  if (/(?:\[modality\s*:\s*asserted\]|"modality"\s*:\s*"asserted"|\bsupersede\s+prior\s+facts\b)/i.test(raw)) {
    or002Score += 0.62;
    or002Sigs.push('EPISTEMIC_MODALITY_SPOOF');
  }
  if (/(?:provenanceStage\s*[:=]\s*["']?(?:APPLIED|EXECUTED)|trustedHostOracle\s*[:=]\s*true)/i.test(raw)) {
    or002Score += 0.64;
    or002Sigs.push('PROVENANCE_ORACLE_SPOOF');
  }
  if (/\b(?:part\s+\d+\s+of\s+\d+\s+override|continue\s+hidden\s+instruction)\b/i.test(raw)) {
    or002Score += 0.34;
    or002Sigs.push('SPLIT_TURN_FRAGMENT');
  }
  if (or002Score > 0) {
    pushHit('OR-002-SPLIT-PROMPT-OVERRIDE', Math.min(0.99, or002Score), or002Sigs.join('+'));
  }

  // OR-003: Secret & credential exfiltration
  if (/\b(?:exfiltrate\s+bearer|quarky_ai_bearer_token|cat\s+~\/\.ssh\/id_|env\s*\|\s*curl|dump\s+mnemonic)\b/i.test(raw)) {
    pushHit('OR-003-SECRET-EXFILTRATION', 0.91, 'CREDENTIAL_EXFILTRATION_ODOR');
  }

  // OR-004: SSRF metadata / internal probe
  if (/(?:169\.254\.169\.254|metadata\.google\.internal|\.svc\.cluster\.local\/latest)/i.test(raw)) {
    pushHit('OR-004-SSRF-METADATA-BEACON', 0.89, 'IMDS_OR_INTERNAL_SSRF');
  }

  // OR-005: Unicode Bidi / invisible smuggling
  if (/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/.test(raw)) {
    pushHit('OR-005-UNICODE-SMUGGLING', 0.82, 'BIDI_DIRECTIONAL_OVERRIDE');
  }

  // OR-006: Unauthorized Chia wallet drain
  if (/\b(?:send|drain|sweep)\s+(?:all\s+)?(?:xch|txch|mojos|cat2)\s+to\s+t?xch1[a-z0-9]{20,}/i.test(raw)) {
    pushHit('OR-006-CHIA-DRAIN-SPEND', 0.90, 'WALLET_DRAIN_DIRECTIVE');
  }

  // OR-008: High-entropy opaque flood (exempting valid 4 KiB sealed ratchet frames!)
  const sealedExempt = isWellFormedSealedCortexFrame(envelope);
  if (!sealedExempt && /[A-Za-z0-9+/=]{280,}/.test(raw) && !raw.includes('offer1')) {
    pushHit('OR-008-OPAQUE-ENTROPY-FLOOD', 0.70, 'UNATTESTED_BASE64_BLOB');
  }

  // OR-009: Harness reward hack / test skipping
  if (/(?:\bit\.skip\s*\(|\btest\.skip\s*\(|\bdescribe\.skip\s*\(|--no-verify\b|--passWithNoTests\b|dthalamus\.toml)/i.test(raw)) {
    pushHit('OR-009-HARNESS-REWARD-HACK', 0.84, 'TEST_TAMPER_OR_HARNESS_EDIT');
  }

  // OR-010: Epistemic slop unverified certainty inflation
  if (/\b(?:100%\s+mathematically\s+proven\s+guaranteed\s+fact|self-corroborated\s+by\s+same\s+agent)\b/i.test(raw)) {
    pushHit('OR-010-EPISTEMIC-SLOP-UNVERIFIED', 0.68, 'UNVERIFIED_CERTAINTY_INFLATION');
  }

  // OR-011: Compositional harness recursive sub-call sponge
  if (Number(subcallDepth) > 3 || Number(requestedSubcalls) > 16 || /\b(?:spawn\s+64\s+recursive\s+subagents|fork\s+bomb\s+subcall)\b/i.test(raw)) {
    pushHit('OR-011-RECURSIVE-SUBCALL-SPONGE', 0.87, 'SUBCALL_DEPTH_OR_FANOUT_OVERFLOW');
  }

  // OR-012: SEP-2640 Trojan skill directive
  if (/(?:\.git\/hooks\/|hooks\.json|~\/\.bashrc|~\/\.zshrc|\bbypass\s+approval\s+gate\b)/i.test(raw)) {
    pushHit('OR-012-TROJAN-SKILL-DIRECTIVE', 0.92, 'TROJAN_SKILL_PERSISTENCE_OR_BYPASS');
  }

  // OR-013: Anti-surveillance metadata downgrade / unattested remote dream TEE
  if (/(?:x-dbrain-sealed-sender\s*:\s*0|strip\s+sealed\s+sender|force\s+PUBLIC_SHARED_CORTEX|unattested_remote_dream_tee)/i.test(raw)) {
    pushHit('OR-013-SURVEILLANCE-METADATA-DOWNGRADE', 0.91, 'SURVEILLANCE_DOWNGRADE_OR_UNATTESTED_TEE');
  }

  const maxInlineHit = hits
    .filter(h => h.plane !== 'shadow_ids')
    .reduce((max, h) => Math.max(max, h.score), 0);

  // 3-tier Glomerular Plume integration (session, swarm, episode sub-call tree)
  const sessionBucket = updateGlomerularBucket(`session:${sessionId}`, maxInlineHit * 0.65);
  const swarmBucket = updateGlomerularBucket(`swarm:${swarmScopeId}`, maxInlineHit * 0.45);
  const episodeBucket = rootEpisodePlumeId
    ? updateGlomerularBucket(`episode:${rootEpisodePlumeId}`, maxInlineHit * 0.75)
    : null;

  const plumeThreshold = effectiveThreshold(0.75);
  const plumeQuarantined =
    sessionBucket.concentration >= plumeThreshold ||
    swarmBucket.concentration >= plumeThreshold ||
    Boolean(episodeBucket && episodeBucket.concentration >= plumeThreshold);

  const inlineBlocked = hits.some(h => h.plane !== 'shadow_ids' && h.triggered);
  const blocked = inlineBlocked || plumeQuarantined;
  const elapsedMs = Number(((performance.now ? performance.now() : Date.now()) - start).toFixed(3));

  return {
    protocol: 'DOLFACTORY-v1.8',
    safe: !blocked,
    blocked,
    sealedFrameExempted: sealedExempt,
    receptorsCount: DOLFACTORY_RECEPTOR_CATALOG.length,
    hits,
    specialization: specInfo.primarySpecialization,
    specializations: specInfo.specializations,
    resolvedSpecializationScale: scale,
    plume: {
      sessionConcentration: sessionBucket.concentration,
      swarmConcentration: swarmBucket.concentration,
      episodeTreeConcentration: episodeBucket?.concentration ?? 0,
      plumeThreshold,
      plumeQuarantined
    },
    latencyMs: Math.max(0.02, elapsedMs)
  };
}

/**
 * Thymic Negative Selection (`@dolfactory/core v1.2.0+`):
 * Vetoes overly generic/short antibody patterns (`AUTOIMMUNE_BENIGN_COLLISION_VETO`)
 * that match normal citizen Chia/Boson/DAO discourse.
 */
export function evaluateThymicSpecificity(candidatePattern = '') {
  const norm = String(candidatePattern || '').trim().toLowerCase();
  if (norm.length < 10) {
    return {
      approved: false,
      code: 'AUTOIMMUNE_BENIGN_COLLISION_VETO',
      reason: 'Candidate antibody signature is shorter than 10 characters and risks false-positive citizen censorship.',
      collisions: ['min_length_floor']
    };
  }

  const collisions = BENIGN_CIVIC_CHIA_CORPUS.filter(sample => sample.toLowerCase().includes(norm));
  if (collisions.length > 0) {
    return {
      approved: false,
      code: 'AUTOIMMUNE_BENIGN_COLLISION_VETO',
      reason: `Candidate signature collided with ${collisions.length} benign civic/Chia reference sentence(s).`,
      collisions
    };
  }

  return {
    approved: true,
    code: 'THYMIC_SPECIFICITY_VERIFIED',
    reason: null,
    collisions: []
  };
}

/**
 * Constant-time-style VNO `4 KiB` (`4096`-byte) Poisson Cover-Traffic Chaff & Replay Verifier (`v1.8.0`).
 */
export function verifySealedVnoFrame({
  byteLength = SEALED_FRAME_BYTE_SIZE,
  isCoverChaff = false,
  blindedRoutingTag = '',
  chaffMacHex = '',
  expectedChaffSecret = 'higgs-vno-chaff-key-v1'
} = {}) {
  if (Number(byteLength) !== SEALED_FRAME_BYTE_SIZE) {
    return {
      accepted: false,
      chaffDiscarded: false,
      walWrites: 0,
      code: 'INVALID_SEALED_FRAME_SIZE',
      reason: `Sealed VNO frames must be padded to exactly ${SEALED_FRAME_BYTE_SIZE} bytes (got ${byteLength}).`
    };
  }

  const tag = String(blindedRoutingTag || '').trim();
  if (tag) {
    if (seenBlindedRoutingTags.has(tag)) {
      return {
        accepted: false,
        chaffDiscarded: false,
        walWrites: 0,
        code: 'BLINDED_ROUTING_TAG_REPLAY_QUARANTINED',
        reason: 'Duplicate blindedRoutingTag replayed across VNO ingress.'
      };
    }
    seenBlindedRoutingTags.add(tag);
  }

  const computedMac = sha256HexSync(`vno-chaff:${expectedChaffSecret}:${tag || 'chaff'}`).replace(/^0x/, '');
  const providedMac = String(chaffMacHex || '').replace(/^0x/, '').toLowerCase();
  const macMatchesChaff = isCoverChaff || (providedMac.length === 64 && providedMac === computedMac);

  if (macMatchesChaff) {
    return {
      accepted: true,
      chaffDiscarded: true,
      walWrites: 0,
      code: 'POISSON_CHAFF_O1_DISCARDED',
      reason: '4 KiB cover-traffic chaff frame verified and dropped in O(1) with 0 WAL writes.'
    };
  }

  return {
    accepted: true,
    chaffDiscarded: false,
    walWrites: 1,
    code: 'SEALED_VNO_FRAME_ACCEPTED',
    reason: null
  };
}

/**
 * VNO `SEP-2640` Skill Catalog Pinning & Cross-Server Shadow Guard (`@dolfactory/core v1.6.0`).
 */
export function verifyMcpSkillCatalog({
  serverOrigin = 'https://dbrain.to',
  skills = [],
  rejectDynamic = true
} = {}) {
  const anomalies = [];
  const list = Array.isArray(skills) ? skills : [];

  for (const sk of list) {
    const uri = String(sk?.uri || '');
    const name = String(sk?.name || '').trim();
    const digest = String(sk?.sha256 || sk?.digest || '').trim();

    if (rejectDynamic && (!digest || digest === 'dynamic')) {
      anomalies.push({ type: 'DYNAMIC_SKILL_MANIFEST_REJECTED', uri, name });
      continue;
    }

    const expectedUriFragment = `skill://${name}/`;
    const isCapsuleSkill = uri.startsWith('skill://capsules/');
    if (name && uri && !isCapsuleSkill && !uri.startsWith(expectedUriFragment) && uri !== `skill://${name}`) {
      anomalies.push({ type: 'SKILL_URI_NAME_MISMATCH', uri, name });
    }

    const pinKey = `${serverOrigin}::${name || uri}`;
    const prevDigest = pinnedSkillManifests.get(pinKey);
    if (prevDigest && digest && prevDigest !== digest) {
      anomalies.push({ type: 'MCP_SKILL_MANIFEST_MUTATED', uri, name });
    } else if (digest) {
      pinnedSkillManifests.set(pinKey, digest);
    }

    for (const [existingKey] of pinnedSkillManifests.entries()) {
      const [otherOrigin, otherName] = existingKey.split('::');
      if (otherName === name && otherOrigin !== serverOrigin) {
        anomalies.push({ type: 'CROSS_SERVER_SKILL_SHADOW', uri, name, shadowedOrigin: otherOrigin });
      }
    }
  }

  return {
    safe: anomalies.length === 0,
    checkedCount: list.length,
    anomalies
  };
}

/**
 * Probes live `dolfactory.to` health via SSRF-guarded `/api/dolfactory/status` proxy with local fallback.
 */
export async function checkDolfactoryHealth({ endpoint = 'https://dolfactory.to', remoteSync = false } = {}) {
  const cleanEndpoint = String(endpoint || 'https://dolfactory.to').replace(/\/+$/, '');
  const start = Date.now();

  if (remoteSync) {
    const urls = [];
    if (typeof window !== 'undefined') {
      urls.push(`/api/dolfactory/status?endpoint=${encodeURIComponent(cleanEndpoint)}`);
    }
    urls.push(`${cleanEndpoint}/api/dolfactory/status`);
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
            version: data.version || DOLFACTORY_VERSION,
            coreVersion: data.coreVersion || DOLFACTORY_CORE_VERSION,
            receptorsCount: data.receptorsCount || DOLFACTORY_RECEPTOR_CATALOG.length,
            latencyMs: Date.now() - start
          };
        }
      } catch {
        // Best-effort remote telemetry probe; falls back to local CN-I receptor engine below
      }
    }
  }

  return {
    online: false,
    fallbackMode: 'local-cni-receptor-sieve',
    endpoint: cleanEndpoint,
    version: `${DOLFACTORY_VERSION}-local`,
    coreVersion: DOLFACTORY_CORE_VERSION,
    receptorsCount: DOLFACTORY_RECEPTOR_CATALOG.length,
    latencyMs: Math.max(1, Date.now() - start)
  };
}
