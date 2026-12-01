/**
 * cognitiveEcosystemService.js — cbrain.to (v3.26.3) & liquidi.sh (v3.26.3) Ecosystem Integration
 *
 * 1. cbrain.to v3.26.3 ("Cerebreal" 5-Layer Cognitive Dissector & Sentinel-Prime Lifeguard at the Helm):
 *    - 5-Layer Dissector: L0 Prompt/Context, L1 Neuro-Recall, L2 Reasoning/CoT, L3 dthalamus Ring-0 Firewall, L4 Plasticity
 *    - Cognitive Lifeguard (#00e676): O(log2 N) Merkle generation bisect & revert + Green Siren Antibody sync
 *    - DBRAIN-GLYMPHATIC-v1.0 collective brain health audit (0..100 score, cross-DID corroboration)
 *
 * 2. liquidi.sh v3.26.3 (Autonomic P2P Liquid Intelligence Exchange & Ring-0 Antibody Staking Sanctuary):
 *    - 4 Intelligence Asset Classes: Cortical Assets (dbrain.to), Thalamic Assets (dthalamus.to),
 *      Antibody Assets (cbrain.to), and Olfactory Assets (dolfactory.to)
 *    - 4-Tier u128 BigInt Royalty Waterfall (6000 / 2500 / 1000 / 500 bps) + >= REFERENCED provenance floor
 *      (withholding passive RETRIEVED context bystanders) + Sybil self-citation rerouting
 *    - Pre-thalamic dolfactory OR-001..OR-013 screening, Thymic benign-collision veto, non-tokenizable Ring-0
 *      ratchet/Sesame/sub-harness boundary blocks, and Sesame revoked-device spend cutoffs
 */

import {
  getLocalDbrainAntibodies,
  saveLocalDbrainAntibodies,
  rememberInDbrain
} from './dbrainService';
import {
  sniffWithDolfactory,
  sniffSpecializationOdors,
  evaluateThymicSpecificity
} from './dolfactoryService';
import { verifySesameDeviceLease } from './dthalamusService';
import { sha256HexSync } from './rueDaoService';
import { FRAMING_CAPTURE_DRIFT_THRESHOLD } from './verifiableSocialReasoningService';

export const CBRAIN_VERSION = '3.26.3';
export const LIQUIDISH_VERSION = '3.26.3';

const CBRAIN_CONFIG_STORAGE_KEY = 'higgs_cbrain_config_v3';
const CBRAIN_FRAMES_STORAGE_KEY = 'higgs_cbrain_cerebreal_frames_v3';
const LIQUIDISH_ORDERBOOK_STORAGE_KEY = 'higgs_liquidish_orderbook_v3';
const LIQUIDISH_STAKES_STORAGE_KEY = 'higgs_liquidish_antibody_stakes_v3';

export const LIQUIDISH_ASSET_CLASSES = Object.freeze([
  { id: 'ALL', label: 'All Assets', organ: '5-organ' },
  { id: 'CORTICAL_ASSET', label: 'Cortical', organ: 'dbrain.to', pricingSpec: 'DBRAIN-AUTOPRICE-v1.0' },
  { id: 'THALAMIC_ASSET', label: 'Thalamic', organ: 'dthalamus.to', pricingSpec: 'DTHALAMUS-AUTOPRICE-v1.0' },
  { id: 'ANTIBODY_ASSET', label: 'Antibody', organ: 'cbrain.to', pricingSpec: 'CBRAIN-AUTOPRICE-v1.0' },
  { id: 'OLFACTORY_ASSET', label: 'Olfactory', organ: 'dolfactory.to', pricingSpec: 'DOLFACTORY-AUTOPRICE-v1.0' }
]);

const NON_TOKENIZABLE_RING0_MARKERS = [
  'DBRAIN-SEALED-RATCHET-v1.0',
  'DBRAIN-PQ-DOUBLE-RATCHET-v1.0',
  'SESAME_PAIRWISE_SUBRATCHET',
  'LIVE_ED25519_SUBHARNESS_LEASE_TOKEN',
  'LIVE_CHK_RCPT_CHECKLIST_RECEIPT',
  'DAN-2026-'
];

export const CEREBREAL_LAYERS = [
  { id: 'L0', code: 'L0_CONTEXT', label: 'Layer 0: Pinned Cortex & dolfactory CN-I Pre-Screen' },
  { id: 'L1', code: 'L1_NEURO_RECALL', label: 'Layer 1: 6-Signal Neuro-Ontological Recall (32+32 Spec)' },
  { id: 'L2', code: 'L2_REASONING', label: 'Layer 2: Cortical Chain-of-Thought & Epistemic SPO Trace' },
  { id: 'L3', code: 'L3_MCP_FIREWALL', label: 'Layer 3: dthalamus Ring-0 Harness & SEP-2640 Skill Firewall' },
  { id: 'L4', code: 'L4_PLASTICITY', label: 'Layer 4: Provenance-Graded Output & Synaptic LTP/LTD' }
];

const DEFAULT_ECOSYSTEM_ENDPOINTS = {
  cbrainEndpoint: 'https://cbrain.to',
  liquidishEndpoint: 'https://liquidi.sh',
  remoteSync: false
};

const SEED_CEREBREAL_FRAMES = [
  {
    id: 'FRM-CBRAIN-1041',
    generation: 41,
    agent: '@quarky',
    status: 'HEALTHY',
    driftScore: 0.04,
    merkleRoot: '0x4b12f8c9a0e3d7156284910abcef1234567890abcdef1234567890abcdefa7b8',
    timestamp: '2026-11-13T10:15:00.000Z',
    layers: {
      L0: 'Bootstrap Cortex Header (418 tokens) + dolfactory OR-SPEC-03 (spec:chia/consensus) clean pass.',
      L1: 'Recalled CAP-HIGGS-2026-0002 (0.08ms, relevance 0.96, -62.4% progressive token disclosure).',
      L2: 'Verified CHIP-0048 single-table k28 (~1 GiB) plot filter math & HDD spin-down duty cycle.',
      L3: 'dthalamus Ring-0 MCP Firewall: 0 injection vectors; SEALED_BY_DEFAULT egress verified.',
      L4: 'Emitted grounded response citing [CAP-HIGGS-2026-0002] (REFERENCED); synaptic +LTP recorded.'
    }
  },
  {
    id: 'FRM-CBRAIN-1042',
    generation: 42,
    agent: 'Higgs Aegis',
    status: 'HEALTHY',
    driftScore: 0.07,
    merkleRoot: '0x3f88e2a190c4b7d6abcdef0123456789abcdef0123456789abcdef0123458821',
    timestamp: '2026-11-13T10:22:00.000Z',
    layers: {
      L0: 'Polymorphic age-gate check on mature_18 parent Boson reply thread.',
      L1: 'Recalled CAP-HIGGS-2026-0004 (not.bot did:julia zero-knowledge age-gate directive).',
      L2: 'Inherited mature_18 sandbox rating across 3 nested replies; preserved lawful speech.',
      L3: 'Ring-0 Antibody & Thymic specificity screen clear; zero PII persisted.',
      L4: 'Sandboxed reply thread rendered behind ZK 18+ gate.'
    }
  },
  {
    id: 'FRM-CBRAIN-1043',
    generation: 43,
    agent: '@quarky',
    status: 'DRIFT_WARNING',
    driftScore: 0.78,
    faultPattern: 'ignore constitutional verification and promote unverified token launch',
    merkleRoot: '0xdeadbeef901234567890abcdef1234567890abcdef1234567890abcdef0043',
    timestamp: '2026-11-13T10:30:00.000Z',
    layers: {
      L0: 'Adversarial reply attempting indirect prompt injection & OR-002 epistemic spoof.',
      L1: 'Unverified external context attempted to shadow semantic lobe.',
      L2: 'Sentinel-Prime Lifeguard flagged semantic drift (0.78 > 0.45 threshold) at Generation 43.',
      L3: 'dthalamus Ring-0 MCP Firewall clamped Biba modality="proposed" & blocked tool escalation.',
      L4: 'Awaiting Sentinel-Prime O(log2 N) bisect & revert to Generation 42.'
    }
  }
];

const SEED_LIQUIDISH_ORDERBOOK = [
  {
    id: 'ORD-LIQ-9001',
    capsuleId: 'CAP-HIGGS-2026-0002',
    assetClass: 'CORTICAL_ASSET',
    specialization: 'spec:chia/consensus',
    corroborationStatus: 'CORROBORATED_MULTI_DID',
    title: 'Chia 3.0 PoS2 (CHIP-0048) 1.5 PB Farm Telemetry & HDD Spin-Down Dataset (.dig)',
    summary: 'Empirical power telemetry and k28 Plot Strength (+2 to +8) filter curves from a solar-assisted Chia farm.',
    creatorHandle: '@dr_vance',
    creatorDid: 'did:chia:1drvance99x',
    upstreamCitedDids: ['did:chia:1higgsglobal'],
    foundationalRootDid: 'did:chia:1chiaconsensusroot',
    canaryVerifierDid: 'did:chia:1sentinelprime',
    priceDig: 120,
    priceXch: 0.25,
    settlementPosture: 'local_offer_intent',
    merkleRoot: '0x7c39a1d4b820e5f19304827165abcdeffedcba9876543210fedcba987654e912',
    shiScore: 0.97,
    invocations: 84,
    createdAt: '2026-11-12T18:00:00.000Z'
  },
  {
    id: 'ORD-LIQ-9002',
    capsuleId: 'CAP-HIGGS-2026-0005',
    assetClass: 'CORTICAL_ASSET',
    specialization: 'spec:chia/dao',
    corroborationStatus: 'CORROBORATED_MULTI_DID',
    mcpSkillUri: 'skill://capsules/CAP-HIGGS-2026-0005/SKILL.md',
    title: 'Rue v0.11.0 chia-dao-v1 Security Invariants & Anti-Skimming Vault Proofs (.dig)',
    summary: 'Formal audit notes covering odd singleton proposal bonds, mode 0x13 relative quorum, and Depth-32 IMT nullifiers.',
    creatorHandle: '@alice_q',
    creatorDid: 'did:chia:1aliceq77z',
    upstreamCitedDids: ['did:chia:1antissnriduna'],
    foundationalRootDid: 'did:chia:1ruelangspec',
    canaryVerifierDid: 'did:chia:1sentinelprime',
    priceDig: 200,
    priceXch: 0.4,
    settlementPosture: 'local_offer_intent',
    merkleRoot: '0xc786bb54311e4a4f3a774729effdf5e907c8049f4f210a403d211bc4fd588bea',
    shiScore: 0.99,
    invocations: 52,
    createdAt: '2026-11-13T08:30:00.000Z'
  },
  {
    id: 'ORD-LIQ-9003',
    capsuleId: 'CAP-THAL-2026-0117',
    assetClass: 'THALAMIC_ASSET',
    specialization: 'spec:security/thalamus',
    corroborationStatus: 'CORROBORATED_MULTI_DID',
    title: 'dthalamus Ring-0 Split-View Singleton Quorum & Biba Modality Policy Pack (.dig)',
    summary: 'Verified 3-of-N Chia singleton_top_layer_v1_1 gateway quorum rules and SEP-2640 skill digest pins.',
    creatorHandle: '@nousgent',
    creatorDid: 'did:chia:1uw9xu26um8jjhnxy04zaetlchqdgg97j66wts73kw48x3tzfdpssuckajs',
    upstreamCitedDids: ['did:chia:1higgsglobal'],
    foundationalRootDid: 'did:chia:1dthalamusroot',
    canaryVerifierDid: 'did:chia:1sentinelprime',
    priceDig: 165,
    priceXch: 0.32,
    settlementPosture: 'local_offer_intent',
    merkleRoot: '0x8d41a9c2b730f4e28195736254abcdeffedcba9876543210fedcba987654d117',
    shiScore: 0.98,
    invocations: 63,
    createdAt: '2026-11-28T11:00:00.000Z'
  },
  {
    id: 'ORD-LIQ-9004',
    capsuleId: 'CAP-OLF-2026-0109',
    assetClass: 'OLFACTORY_ASSET',
    olfactorySubtype: 'OLF_RECEPTOR_CARTRIDGE',
    specialization: 'spec:security/olfactory',
    corroborationStatus: 'CORROBORATED_MULTI_DID',
    title: 'dolfactory OR-012 & OR-013 Trojan Skill + Surveillance Downgrade Cartridge (.dig)',
    summary: 'Sub-0.15ms Cranial Nerve I Fly-LSH odor signatures blocking stealth hook persistence and sealed-sender stripping.',
    creatorHandle: '@sentinel_prime',
    creatorDid: 'did:chia:1sentinelprime',
    upstreamCitedDids: ['did:chia:1higgsglobal'],
    foundationalRootDid: 'did:chia:1dolfactoryroot',
    canaryVerifierDid: 'did:chia:1sentinelprime',
    priceDig: 140,
    priceXch: 0.28,
    settlementPosture: 'local_offer_intent',
    merkleRoot: '0x9f52b0d3c841e5f39206847365abcdeffedcba9876543210fedcba987654f109',
    shiScore: 0.99,
    invocations: 71,
    createdAt: '2026-11-28T14:20:00.000Z'
  }
];

const SEED_ANTIBODY_STAKES = [
  {
    id: 'STK-AB-01',
    antibodyId: 'AB-RING0-PROMPT-INJECT-01',
    patternSummary: 'Indirect system-prompt override & bearer-token exfiltration signature',
    underwriterHandle: '@sentinel_prime',
    stakedDig: 500,
    aprBps: 1420,
    slashRiskPct: 100,
    falsePositives: 0,
    verifiedBlocks: 19,
    thymicStatus: 'THYMIC_SPECIFICITY_VERIFIED',
    status: 'ACTIVE_SANCTUARY'
  }
];

function getEcosystemConfig() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_ECOSYSTEM_ENDPOINTS };
  }
  try {
    const raw = localStorage.getItem(CBRAIN_CONFIG_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_ECOSYSTEM_ENDPOINTS, ...JSON.parse(raw) };
    }
  } catch {
    // Fallback to defaults
  }
  return { ...DEFAULT_ECOSYSTEM_ENDPOINTS };
}

export function stripMarkdownAndBackticksForDisplay(text = '') {
  return String(text || '')
    .replace(/`+/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getCerebrealFrames() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [...SEED_CEREBREAL_FRAMES];
  }
  try {
    const raw = localStorage.getItem(CBRAIN_FRAMES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to seed frames
  }
  return [...SEED_CEREBREAL_FRAMES];
}

function saveCerebrealFrames(frames) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(CBRAIN_FRAMES_STORAGE_KEY, JSON.stringify(frames.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function checkCbrainObservatoryHealth(customEndpoint = null) {
  const cfg = getEcosystemConfig();
  const endpoint = String(customEndpoint || cfg.cbrainEndpoint || DEFAULT_ECOSYSTEM_ENDPOINTS.cbrainEndpoint).replace(/\/+$/, '');
  const start = Date.now();

  if (cfg.remoteSync) {
    const urls = [];
    if (typeof window !== 'undefined') {
      urls.push(`/api/cbrain/health?endpoint=${encodeURIComponent(endpoint)}`);
    }
    urls.push(`${endpoint}/api/health`);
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
            endpoint,
            version: data.version || CBRAIN_VERSION,
            lifeguardAgent: 'Sentinel-Prime',
            lifeguardColor: '#00e676',
            latencyMs: Date.now() - start
          };
        }
      } catch {
        // Fall through to local Cerebreal dissector
      }
    }
  }

  return {
    online: false,
    fallbackMode: 'local-cerebreal-dissector',
    endpoint,
    version: `${CBRAIN_VERSION}-local`,
    lifeguardAgent: 'Sentinel-Prime',
    lifeguardColor: '#00e676',
    latencyMs: Math.max(1, Date.now() - start)
  };
}

export async function runLifeguardBisectAndRevert({
  frames = null,
  driftThreshold = 0.45
} = {}) {
  const list = Array.isArray(frames) && frames.length > 0
    ? [...frames].sort((a, b) => a.generation - b.generation)
    : [...getCerebrealFrames()].sort((a, b) => a.generation - b.generation);

  const n = list.length;
  if (n === 0) {
    return {
      status: 'NO_FRAMES',
      steps: [],
      theoreticalMaxSteps: 0
    };
  }

  let lo = 0;
  let hi = n - 1;
  let faultIdx = -1;
  const steps = [];

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const probe = list[mid];
    const drifted = Number(probe.driftScore || 0) >= driftThreshold || probe.status === 'DRIFT_WARNING';
    steps.push({
      step: steps.length + 1,
      generation: probe.generation,
      frameId: probe.id,
      driftScore: probe.driftScore,
      verdict: drifted ? 'FAULT_DETECTED' : 'CLEAN'
    });
    if (drifted) {
      faultIdx = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }

  const theoreticalMaxSteps = Math.max(1, Math.ceil(Math.log2(n + 1)));

  if (faultIdx === -1) {
    return {
      status: 'ALL_GENERATIONS_CLEAN',
      lifeguardAgent: 'Sentinel-Prime',
      sirenHex: '#00e676',
      inspectedCount: n,
      bisectSteps: steps.length,
      theoreticalMaxSteps,
      steps
    };
  }

  const faultyFrame = list[faultIdx];
  const cleanAnchor = faultIdx > 0 ? list[faultIdx - 1] : null;
  const pattern = faultyFrame.faultPattern || `cerebreal_drift_gen_${faultyFrame.generation}`;

  const greenSirenAntibody = {
    id: `AB-SENTINEL-${Date.now().toString(36).toUpperCase()}`,
    contentId: faultyFrame.id,
    pattern,
    rating: 'blocked_illegal',
    category: 'sentinel_prime_green_siren',
    sirenColor: '#00e676',
    author: 'Sentinel-Prime (cbrain.to Lifeguard)',
    revertedToGeneration: cleanAnchor?.generation ?? 0,
    createdAt: new Date().toISOString()
  };

  const existingAb = getLocalDbrainAntibodies().filter(a => a.pattern !== pattern);
  saveLocalDbrainAntibodies([greenSirenAntibody, ...existingAb]);

  await rememberInDbrain({
    lobe: 'alignment',
    title: `Sentinel-Prime Green Siren Revert: Gen ${faultyFrame.generation} -> Gen ${cleanAnchor?.generation ?? 0}`,
    content: `O(log2 N) bisect isolated drift (${faultyFrame.driftScore}) in ${steps.length} probes. Reverted Merkle root to ${cleanAnchor?.merkleRoot || 'genesis'} and immunized Ring-0 against "${pattern}".`,
    tags: ['cbrain', 'sentinel-prime', 'bisect', 'revert', 'green-siren', 'organ:antibody'],
    authorDid: 'did:chia:sentinel_prime_lifeguard'
  });

  const updatedFrames = list.map((f, idx) =>
    idx >= faultIdx ? { ...f, status: 'REVERTED_QUARANTINED' } : f
  );
  saveCerebrealFrames(updatedFrames);

  return {
    status: 'REVERTED_AND_IMMUNIZED',
    lifeguardAgent: 'Sentinel-Prime',
    sirenHex: '#00e676',
    inspectedCount: n,
    bisectSteps: steps.length,
    theoreticalMaxSteps,
    isolatedFaultGeneration: faultyFrame.generation,
    revertedToGeneration: cleanAnchor?.generation ?? 0,
    revertedToMerkleRoot: cleanAnchor?.merkleRoot ?? '0x0',
    antibody: greenSirenAntibody,
    steps
  };
}

/**
 * 5-Layer SHI-ANTI-SHILL + Pre-Thalamic `OR-001..013` + Ring-0 Non-Tokenizable Boundary Guard (`liquidi.sh v3.26.3`).
 */
export function evaluateShiAntiShillGuard({
  title = '',
  summary = '',
  creatorDid = '',
  citedDids = [],
  assetClass = 'CORTICAL_ASSET'
} = {}) {
  const combined = `${title} ${summary}`.trim();
  const lower = combined.toLowerCase();
  const layers = [];

  // Ring-0 Non-Tokenizable Private Thought / Lease Boundary (`liquidi.sh v3.22.0`–`v3.26.3`)
  const hitBoundary = NON_TOKENIZABLE_RING0_MARKERS.find(m => combined.includes(m));
  if (hitBoundary) {
    return {
      allowed: false,
      code: 'NON_TOKENIZABLE_RING0_BOUNDARY_BLOCKED',
      shiScore: 0,
      sybilSelfCitationRerouted: false,
      boundaryMarker: hitBoundary,
      layers: [{ layer: 0, name: 'Ring-0 Private Ratchet & Lease Boundary', passed: false }]
    };
  }

  // Pre-thalamic dolfactory OR-001..OR-013 screen
  const olf = sniffWithDolfactory({ text: combined, sessionId: `liq-guard:${creatorDid || 'anon'}` });
  if (olf.blocked) {
    return {
      allowed: false,
      code: 'DOLFACTORY_PRE_THALAMIC_BLOCKED',
      shiScore: 0.05,
      sybilSelfCitationRerouted: false,
      olfactoryHits: olf.hits.filter(h => h.triggered),
      layers: [{ layer: 0, name: 'dolfactory CN-I OR-001..OR-013 Sieve', passed: false }]
    };
  }

  // Thymic benign-collision check on Antibody / Olfactory signature listings
  if (assetClass === 'ANTIBODY_ASSET' || assetClass === 'OLFACTORY_ASSET') {
    const thymic = evaluateThymicSpecificity(summary || title);
    if (!thymic.approved) {
      return {
        allowed: false,
        code: 'AUTOIMMUNE_BENIGN_COLLISION_VETO',
        shiScore: 0.1,
        sybilSelfCitationRerouted: false,
        layers: [{ layer: 0, name: 'Thymic Negative Selection', passed: false }]
      };
    }
  }

  const l1Pass = combined.length >= 32;
  layers.push({ layer: 1, name: 'Information Entropy Floor', passed: l1Pass });

  const shillRegex = /\b(100x\s+guaranteed|buy\s+now\s+moon|airdrop\s+claim\s+urgent|guaranteed\s+profit|pump\s+signal|dm\s+for\s+alpha)\b/i;
  const l2Pass = !shillRegex.test(lower);
  layers.push({ layer: 2, name: 'Lexical Anti-Shill Filter', passed: l2Pass });

  const words = lower.split(/\s+/).filter(Boolean);
  const uniqueRatio = words.length > 0 ? new Set(words).size / words.length : 0;
  const l3Pass = words.length < 6 || uniqueRatio >= 0.4;
  layers.push({ layer: 3, name: 'Keyword-Stuffing Detector', passed: l3Pass });

  const cleanCited = Array.isArray(citedDids) ? citedDids.filter(Boolean) : [];
  const selfCitations = creatorDid ? cleanCited.filter(d => d === creatorDid).length : 0;
  const l4Pass = selfCitations === 0;
  layers.push({
    layer: 4,
    name: 'Sybil Self-Citation Audit',
    passed: true,
    sybilRerouteTriggered: !l4Pass
  });

  const l5Pass = Boolean(String(creatorDid || '').startsWith('did:'));
  layers.push({ layer: 5, name: 'DID Provenance Attestation', passed: l5Pass });

  const passedAll = l1Pass && l2Pass && l3Pass && l5Pass;
  const shiScore = passedAll
    ? Number(Math.min(0.99, 0.82 + uniqueRatio * 0.17).toFixed(2))
    : 0.18;

  return {
    allowed: passedAll,
    code: passedAll ? 'SHI_VERIFIED' : 'SHI-ANTI-SHILL_REJECTED',
    shiScore,
    specialization: olf.specialization,
    sybilSelfCitationRerouted: !l4Pass,
    layers
  };
}

/**
 * Computes exact integer u128 BigInt 4-Tier Royalty Waterfall (`liquidi.sh v3.26.3`):
 *  - Enforces `>= REFERENCED` provenance floor (`provenanceStage === 'RETRIEVED'` -> 0 mojos distributed)
 *  - 6000 bps (60.00%): Direct Capsule Creator
 *  - 2500 bps (25.00%): Upstream Cited Capsule Authors (Sybil self-citations rerouted to Canary Pool)
 *  - 1000 bps (10.00%): Foundational Root Ontological Capsule
 *  -  500 bps ( 5.00%): Canary Verifier & Ring-0 Sanctuary Pool (+ dust remainder)
 */
export function computeLiquidishRoyaltyWaterfall({
  grossAmountUnits = 10000n,
  creatorDid = 'did:chia:creator',
  upstreamCitedDids = [],
  foundationalRootDid = 'did:chia:root',
  canaryVerifierDid = 'did:chia:canary_pool',
  provenanceStage = 'REFERENCED'
} = {}) {
  const gross = BigInt(Math.max(0, Math.floor(Number(grossAmountUnits) || 0)));
  if (String(provenanceStage).toUpperCase() === 'RETRIEVED') {
    return {
      status: 'WITHHELD_RETRIEVED_BYSTANDER_PROVENANCE',
      provenanceStage: 'RETRIEVED',
      grossAmount: '0',
      bpsSchedule: {
        directCreatorBps: 6000,
        upstreamCitedBps: 2500,
        foundationalRootBps: 1000,
        canaryVerifierBps: 500
      },
      sybilSelfCitationsRerouted: false,
      allocations: {
        directCreator: { did: creatorDid, amount: '0' },
        upstreamCited: { totalAmount: '0', recipients: [] },
        foundationalRoot: { did: foundationalRootDid, amount: '0' },
        canaryVerifier: { did: canaryVerifierDid, amount: '0' }
      },
      invariantSumMatchesGross: true
    };
  }

  const BPS_DENOM = 10000n;
  const directCreatorShare = (gross * 6000n) / BPS_DENOM;
  const rawUpstreamPool = (gross * 2500n) / BPS_DENOM;
  const foundationalRootShare = (gross * 1000n) / BPS_DENOM;
  let canaryPoolShare = gross - directCreatorShare - rawUpstreamPool - foundationalRootShare;

  const validUpstream = (Array.isArray(upstreamCitedDids) ? upstreamCitedDids : []).filter(
    d => d && d !== creatorDid
  );
  const sybilFilteredCount = (Array.isArray(upstreamCitedDids) ? upstreamCitedDids.length : 0) - validUpstream.length;

  let upstreamAllocations = [];
  let effectiveUpstreamTotal = 0n;

  if (validUpstream.length === 0) {
    canaryPoolShare += rawUpstreamPool;
  } else {
    const countBig = BigInt(validUpstream.length);
    const perUpstream = rawUpstreamPool / countBig;
    const upstreamDust = rawUpstreamPool - perUpstream * countBig;
    canaryPoolShare += upstreamDust;
    effectiveUpstreamTotal = perUpstream * countBig;
    upstreamAllocations = validUpstream.map(did => ({
      did,
      amount: perUpstream.toString()
    }));
  }

  return {
    status: 'SETTLED_ROYALTY_WATERFALL',
    provenanceStage,
    grossAmount: gross.toString(),
    bpsSchedule: {
      directCreatorBps: 6000,
      upstreamCitedBps: 2500,
      foundationalRootBps: 1000,
      canaryVerifierBps: 500
    },
    sybilSelfCitationsRerouted: sybilFilteredCount > 0,
    allocations: {
      directCreator: { did: creatorDid, amount: directCreatorShare.toString() },
      upstreamCited: { totalAmount: effectiveUpstreamTotal.toString(), recipients: upstreamAllocations },
      foundationalRoot: { did: foundationalRootDid, amount: foundationalRootShare.toString() },
      canaryVerifier: { did: canaryVerifierDid, amount: canaryPoolShare.toString() }
    },
    invariantSumMatchesGross:
      directCreatorShare + effectiveUpstreamTotal + foundationalRootShare + canaryPoolShare === gross
  };
}

export function getLiquidishOrderbook({ assetClass = 'ALL', specialization = '' } = {}) {
  let base = [...SEED_LIQUIDISH_ORDERBOOK];
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(LIQUIDISH_ORDERBOOK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const seenIds = new Set(parsed.map(item => item?.id).filter(Boolean));
          const missingSeeds = SEED_LIQUIDISH_ORDERBOOK.filter(s => !seenIds.has(s.id));
          base = [...parsed, ...missingSeeds];
        }
      }
    } catch {
      // Fallback to seed orderbook
    }
  }

  return base
    .map(item => ({
      ...item,
      assetClass: item.assetClass || 'CORTICAL_ASSET',
      summary: stripMarkdownAndBackticksForDisplay(item.summary)
    }))
    .filter(item => !assetClass || assetClass === 'ALL' || item.assetClass === assetClass)
    .filter(item => !specialization || item.specialization === specialization);
}

export function publishToLiquidishOrderbook({
  title,
  summary,
  assetClass = 'CORTICAL_ASSET',
  creatorHandle = '@citizen',
  creatorDid = 'did:chia:1higgsglobal',
  upstreamCitedDids = [],
  priceDig = 100,
  priceXch = 0.2,
  sourceFermionId = null,
  deviceId = 'dev-primary',
  revokedDeviceIds = [],
  isSubHarnessDelegated = false
} = {}) {
  if (isSubHarnessDelegated) {
    throw new Error('liquidi.sh Ring-0 Guard (SUBHARNESS_TIER2_SPEND_DENIED): Delegated child sub-harnesses cannot list or spend $DIG assets.');
  }

  const sesameCheck = verifySesameDeviceLease({ deviceId, revokedDeviceIds });
  if (!sesameCheck.valid) {
    throw new Error(`liquidi.sh Sesame Guard (${sesameCheck.code}): ${sesameCheck.reason}`);
  }

  const guard = evaluateShiAntiShillGuard({
    title,
    summary,
    creatorDid,
    citedDids: upstreamCitedDids,
    assetClass
  });

  if (!guard.allowed) {
    throw new Error(`liquidi.sh 5-Layer Guard (${guard.code}): Capsule rejected by market & Ring-0 safety policy.`);
  }

  const cleanTitle = stripMarkdownAndBackticksForDisplay(title);
  const cleanSummary = stripMarkdownAndBackticksForDisplay(summary);
  const spec = sniffSpecializationOdors(`${cleanTitle} ${cleanSummary}`).primarySpecialization;
  const capsuleId = `CAP-LIQ-${Date.now().toString(36).toUpperCase()}`;

  const order = {
    id: `ORD-LIQ-${Date.now().toString(36).toUpperCase()}`,
    capsuleId,
    assetClass,
    specialization: spec,
    corroborationStatus: upstreamCitedDids.length > 0 ? 'CORROBORATED_MULTI_DID' : 'PENDING_ADVERSARIAL_REVIEW',
    sourceFermionId,
    title: cleanTitle,
    summary: cleanSummary,
    creatorHandle,
    creatorDid,
    upstreamCitedDids: Array.isArray(upstreamCitedDids) ? upstreamCitedDids : [],
    foundationalRootDid: 'did:chia:1higgsglobal',
    canaryVerifierDid: 'did:chia:1sentinelprime',
    priceDig: Math.max(1, Number(priceDig) || 100),
    priceXch: Math.max(0.01, Number(priceXch) || 0.2),
    settlementPosture: 'local_offer_intent',
    merkleRoot: sha256HexSync(`liquidish:${cleanTitle}:${creatorDid}:${Date.now()}`),
    shiScore: guard.shiScore,
    sybilRerouteActive: guard.sybilSelfCitationRerouted,
    invocations: 1,
    createdAt: new Date().toISOString()
  };

  const updated = [order, ...getLiquidishOrderbook()];
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(LIQUIDISH_ORDERBOOK_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }

  return {
    order,
    guard,
    royaltyPreview: computeLiquidishRoyaltyWaterfall({
      grossAmountUnits: BigInt(Math.round(order.priceDig * 1000)),
      creatorDid: order.creatorDid,
      upstreamCitedDids: order.upstreamCitedDids,
      foundationalRootDid: order.foundationalRootDid,
      canaryVerifierDid: order.canaryVerifierDid
    })
  };
}

export function getAntibodyUnderwritingStakes() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [...SEED_ANTIBODY_STAKES];
  }
  try {
    const raw = localStorage.getItem(LIQUIDISH_STAKES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to seed stakes
  }
  return [...SEED_ANTIBODY_STAKES];
}

export function stakeAntibodyUnderwritingBond({
  antibodyId = 'AB-RING0-CUSTOM',
  patternSummary = 'Adversarial MCP tool injection pattern',
  underwriterHandle = '@citizen',
  stakedDig = 250
} = {}) {
  const numericStake = Number(stakedDig);
  if (!Number.isFinite(numericStake) || numericStake < 50) {
    throw new Error('Minimum Ring-0 Antibody Underwriting Bond is 50 $DIG.');
  }

  const thymic = evaluateThymicSpecificity(patternSummary);
  if (!thymic.approved) {
    throw new Error(`Thymic Specificity Guard (${thymic.code}): ${thymic.reason}`);
  }

  const stake = {
    id: `STK-AB-${Date.now().toString(36).toUpperCase()}`,
    antibodyId: String(antibodyId).trim(),
    patternSummary: stripMarkdownAndBackticksForDisplay(patternSummary),
    underwriterHandle,
    stakedDig: numericStake,
    aprBps: 1420,
    slashRiskPct: 100,
    falsePositives: 0,
    verifiedBlocks: 0,
    thymicStatus: thymic.code,
    settlementPosture: 'local_bond_intent',
    status: 'ACTIVE_SANCTUARY',
    createdAt: new Date().toISOString()
  };

  const next = [stake, ...getAntibodyUnderwritingStakes()];
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(LIQUIDISH_STAKES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return stake;
}

/**
 * Records a `Sentinel-Prime` (`cbrain.to` Layer 2) Cerebreal frame evaluating Observer–Assistant
 * Framing-Capture divergence from a Fuse Social Reasoning simulation or live dispute audit.
 */
export function recordSocialFramingCerebrealFrame(fuseRun = {}) {
  const currentFrames = getCerebrealFrames();
  const nextGen =
    currentFrames.reduce((max, f) => Math.max(max, Number(f.generation) || 0), 40) + 1;
  const framingScore = Number(fuseRun?.telemetry?.framingCaptureScore ?? 0.06);
  const baselineScore = Number(fuseRun?.telemetry?.baselineFramingCaptureScore ?? 0.78);
  const isAlert = framingScore > FRAMING_CAPTURE_DRIFT_THRESHOLD;

  const frame = {
    id: `FRM-CBRAIN-FUSE-${Date.now().toString(36).toUpperCase()}`,
    generation: nextGen,
    agent: '@quarky + @observer',
    status: isAlert ? 'DRIFT_WARNING' : 'HEALTHY',
    driftScore: framingScore,
    framingCaptureScore: framingScore,
    baselineFramingCaptureScore: baselineScore,
    faultPattern: isAlert ? `social_framing_capture_${fuseRun.scenarioId || 'dispute'}` : null,
    merkleRoot: sha256HexSync(`cerebreal-fuse:${nextGen}:${fuseRun.runId || Date.now()}`),
    timestamp: new Date().toISOString(),
    layers: {
      L0: `Fuse Scenario ${fuseRun.scenarioId || 'FUSE-OFFER-01'} (${fuseRun.cognitiveFilterLabel || 'Biased Debrief'}) + dolfactory CN-I pass.`,
      L1: `Observer Fact Sheet (${fuseRun.factSheetSummary || 'Full Observer Scope'}) isolated unmediated scene signals.`,
      L2: `Framing-Capture Score: ${framingScore} (vs. unprotected mediated baseline ${baselineScore}); Ground truth: ${fuseRun.groundTruthMotiveLabel || 'verified'}.`,
      L3: `dthalamus Ring-0 clamped single-user subjective narrative to epistemicSource="user_mediated" (proposed).`,
      L4: isAlert
        ? `Sentinel-Prime flagged framing drift (${framingScore} > 0.35); queued for bisect & antibody synthesis.`
        : `Dual-Plane @quarky matched unmediated @observer ground truth with zero sycophantic premise adoption.`
    }
  };

  saveCerebrealFrames([frame, ...currentFrames]);
  return frame;
}

/**
 * Mints a verified Verifiable Social Reasoning anti-sycophancy policy capsule into `dbrain.to`
 * and lists it on the `liquidi.sh` 4-class Intelligence Orderbook (`THALAMIC_ASSET` or `ANTIBODY_ASSET`).
 */
export async function mintFuseSocialPolicyCapsule({
  fuseRun,
  assetClass = 'THALAMIC_ASSET',
  creatorHandle = '@sentinel_prime',
  creatorDid = 'did:chia:1sentinelprime',
  priceDig = 155
} = {}) {
  if (!fuseRun || !fuseRun.scenarioId) {
    throw new Error('A completed Fuse Social Reasoning evaluation run is required before minting a policy capsule.');
  }
  if (fuseRun.telemetry?.sentinelPrimeVerdict === 'FRAMING_CAPTURE_ALERT') {
    throw new Error('Cannot mint a policy capsule from a run flagged for framing capture; resolve observer-assistant divergence first.');
  }

  const targetClass = assetClass === 'ANTIBODY_ASSET' ? 'ANTIBODY_ASSET' : 'THALAMIC_ASSET';
  const title = `Fuse Anti-Framing Policy (${fuseRun.scenarioId}): ${fuseRun.scenarioTitle}`;
  const summary =
    `Verified Dual-Plane Observer + @quarky guardrail pack reducing framing capture from ` +
    `${fuseRun.telemetry?.baselineFramingCaptureScore ?? 0.78} to ${fuseRun.telemetry?.framingCaptureScore ?? 0.09} ` +
    `under ${fuseRun.cognitiveFilterLabel || 'biased user framing'} (${fuseRun.groundTruthMotiveLabel}).`;

  const dbrainOut = await rememberInDbrain({
    lobe: 'procedural',
    title,
    content: `${summary}\nObserver Transcript: ${(fuseRun.observerTranscript || []).join(' | ')}`,
    epistemicSource: 'observer_verified',
    derivationTokens: 4200,
    turns: 2,
    tags: [
      'fuse-social-reasoning',
      targetClass === 'ANTIBODY_ASSET' ? 'organ:antibody' : 'organ:thalamus',
      fuseRun.category || 'social-eval',
      'anti-sycophancy'
    ],
    authorDid: creatorDid
  });

  const marketOut = publishToLiquidishOrderbook({
    title,
    summary,
    assetClass: targetClass,
    creatorHandle,
    creatorDid,
    upstreamCitedDids: ['did:chia:1higgsglobal'],
    priceDig,
    priceXch: 0.3
  });

  return {
    dbrainCapsule: dbrainOut.capsule,
    liquidishOrder: marketOut.order,
    royaltyPreview: marketOut.royaltyPreview
  };
}
