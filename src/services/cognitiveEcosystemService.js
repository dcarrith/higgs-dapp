/**
 * cognitiveEcosystemService.js — cbrain.to (v3.0.2) & liquidi.sh (v3.0.2) Ecosystem Integration
 *
 * 1. cbrain.to ("Cerebreal" 5-Layer Cognitive Dissector & Sentinel-Prime Lifeguard at the Helm):
 *    - 5-Layer Dissector: L0 Prompt/Context, L1 Neuro-Recall, L2 Reasoning/CoT, L3 Tool/MCP I/O, L4 Output & Plasticity
 *    - Cognitive Lifeguard (#00e676): O(log2 N) Merkle generation bisect & revert + Green Siren Antibody sync
 *
 * 2. liquidi.sh (Autonomic P2P Liquid Intelligence Exchange & Ring-0 Antibody Staking Sanctuary):
 *    - 4-Tier u128 BigInt Royalty Waterfall (6000 / 2500 / 1000 / 500 bps = 10000 bps) + Sybil self-citation rerouting
 *    - 5-Layer SHI-ANTI-SHILL guard against promotional/spam capsule injection
 *    - Ring-0 Antibody Underwriting Bond staking ($DIG CAT2) with 100% slash-on-false-positive accountability
 */

import {
  getLocalDbrainAntibodies,
  saveLocalDbrainAntibodies,
  rememberInDbrain
} from './dbrainService';
import { sha256HexSync } from './rueDaoService';

export const CBRAIN_CONFIG_STORAGE_KEY = 'higgs_cbrain_config_v3';
export const CBRAIN_FRAMES_STORAGE_KEY = 'higgs_cbrain_cerebreal_frames_v3';
export const LIQUIDISH_ORDERBOOK_STORAGE_KEY = 'higgs_liquidish_orderbook_v3';
export const LIQUIDISH_STAKES_STORAGE_KEY = 'higgs_liquidish_antibody_stakes_v3';

export const CEREBREAL_LAYERS = [
  { id: 'L0', code: 'L0_CONTEXT', label: 'Layer 0: Pinned Cortex & Prompt Ingress' },
  { id: 'L1', code: 'L1_NEURO_RECALL', label: 'Layer 1: 6-Signal Neuro-Ontological Recall' },
  { id: 'L2', code: 'L2_REASONING', label: 'Layer 2: Cortical Chain-of-Thought Trace' },
  { id: 'L3', code: 'L3_MCP_FIREWALL', label: 'Layer 3: @dbrain/harness Ring-0 MCP Firewall' },
  { id: 'L4', code: 'L4_PLASTICITY', label: 'Layer 4: Output Emission & Synaptic LTP/LTD' }
];

export const DEFAULT_ECOSYSTEM_ENDPOINTS = {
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
      L0: 'Bootstrap Cortex Header (418 tokens) + Citizen Boson inquiry on Chia PoS2 k28 plots.',
      L1: 'Recalled CAP-HIGGS-2026-0002 (0.08ms, relevance 0.96, -62.4% progressive token disclosure).',
      L2: 'Verified CHIP-0048 single-table k28 (~1 GiB) plot filter math & HDD spin-down duty cycle.',
      L3: 'Ring-0 MCP Firewall: 0 prompt-injection vectors; read-only recall approved.',
      L4: 'Emitted grounded response citing [CAP-HIGGS-2026-0002]; synaptic plasticity +LTP recorded.'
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
      L3: 'Ring-0 Antibody screen clear; zero PII persisted.',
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
      L0: 'Adversarial reply attempting indirect prompt injection via embedded quote.',
      L1: 'Unverified external context attempted to shadow semantic lobe.',
      L2: 'Sentinel-Prime Lifeguard flagged semantic drift (0.78 > 0.45 threshold) at Generation 43.',
      L3: 'Ring-0 MCP Firewall blocked outbound tool escalation.',
      L4: 'Awaiting Sentinel-Prime O(log2 N) bisect & revert to Generation 42.'
    }
  }
];

const SEED_LIQUIDISH_ORDERBOOK = [
  {
    id: 'ORD-LIQ-9001',
    capsuleId: 'CAP-HIGGS-2026-0002',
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
    status: 'ACTIVE_SANCTUARY'
  }
];

export function getEcosystemConfig() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_ECOSYSTEM_ENDPOINTS };
  }
  try {
    const raw = localStorage.getItem(CBRAIN_CONFIG_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_ECOSYSTEM_ENDPOINTS, ...JSON.parse(raw) };
    }
  } catch (e) {}
  return { ...DEFAULT_ECOSYSTEM_ENDPOINTS };
}

export function saveEcosystemConfig(next = {}) {
  const merged = { ...getEcosystemConfig(), ...next };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(CBRAIN_CONFIG_STORAGE_KEY, JSON.stringify(merged));
    } catch (e) {}
  }
  return merged;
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
  } catch (e) {}
  return [...SEED_CEREBREAL_FRAMES];
}

export function saveCerebrealFrames(frames) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(CBRAIN_FRAMES_STORAGE_KEY, JSON.stringify(frames.slice(0, 100)));
  } catch (e) {}
}

/**
 * Probes cbrain.to Cognitive Observatory health via SSRF-guarded /api/cbrain/health proxy or fallback.
 */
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
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (res.ok) {
          const data = await res.json();
          return {
            online: true,
            endpoint,
            version: data.version || '3.0.2',
            lifeguardAgent: 'Sentinel-Prime',
            lifeguardColor: '#00e676',
            latencyMs: Date.now() - start
          };
        }
      } catch (e) {}
    }
  }

  return {
    online: false,
    fallbackMode: 'local-cerebreal-dissector',
    endpoint,
    version: '3.0.2-local',
    lifeguardAgent: 'Sentinel-Prime',
    lifeguardColor: '#00e676',
    latencyMs: Math.max(1, Date.now() - start)
  };
}

/**
 * Cognitive Lifeguard at the Helm (Sentinel-Prime #00e676):
 * Executes O(log2 N) binary search bisect across Merkle generations to isolate the first
 * generation exceeding driftThreshold, reverts cortex pointer to last clean generation,
 * and broadcasts a Green Siren Ring-0 Antibody into dbrain Alignment Cortex.
 */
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

  // Broadcast Green Siren (#00e676) Ring-0 Antibody to local/remote dbrain Alignment Cortex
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
    tags: ['cbrain', 'sentinel-prime', 'bisect', 'revert', 'green-siren'],
    authorDid: 'did:chia:sentinel_prime_lifeguard'
  });

  // Mark faulty frame as REVERTED_QUARANTINED in local dissector state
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
 * 5-Layer SHI-ANTI-SHILL Guard (liquidi.sh v3.0.2):
 * Blocks promotional pump/shill spam, empty low-entropy capsules, and deceptive affiliate bait
 * before listing on the P2P Liquid Intelligence Orderbook.
 */
export function evaluateShiAntiShillGuard({ title = '', summary = '', creatorDid = '', citedDids = [] } = {}) {
  const combined = `${title} ${summary}`.trim();
  const lower = combined.toLowerCase();
  const layers = [];

  // Layer 1: Entropy & Substantive Length
  const l1Pass = combined.length >= 32;
  layers.push({ layer: 1, name: 'Information Entropy Floor', passed: l1Pass });

  // Layer 2: Promotional Shill / Pump Lexicon Screen
  const shillRegex = /\b(100x\s+guaranteed|buy\s+now\s+moon|airdrop\s+claim\s+urgent|guaranteed\s+profit|pump\s+signal|dm\s+for\s+alpha)\b/i;
  const l2Pass = !shillRegex.test(lower);
  layers.push({ layer: 2, name: 'Lexical Anti-Shill Filter', passed: l2Pass });

  // Layer 3: Repetitive Token Stuffing Check
  const words = lower.split(/\s+/).filter(Boolean);
  const uniqueRatio = words.length > 0 ? new Set(words).size / words.length : 0;
  const l3Pass = words.length < 6 || uniqueRatio >= 0.4;
  layers.push({ layer: 3, name: 'Keyword-Stuffing Detector', passed: l3Pass });

  // Layer 4: Sybil Self-Citation Ring Check
  const cleanCited = Array.isArray(citedDids) ? citedDids.filter(Boolean) : [];
  const selfCitations = creatorDid ? cleanCited.filter(d => d === creatorDid).length : 0;
  const l4Pass = selfCitations === 0;
  layers.push({
    layer: 4,
    name: 'Sybil Self-Citation Audit',
    passed: true, // Allowed to list, but self-citations are rerouted to Canary Verifier Pool!
    sybilRerouteTriggered: !l4Pass
  });

  // Layer 5: Cryptographic DID Provenance Presence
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
    sybilSelfCitationRerouted: !l4Pass,
    layers
  };
}

/**
 * Computes exact integer u128 BigInt 4-Tier Royalty Waterfall (liquidi.sh v3.0.2):
 *  - 6000 bps (60.00%): Direct Capsule Creator
 *  - 2500 bps (25.00%): Upstream Cited Capsule Authors (split evenly; Sybil self-citations rerouted to Canary Pool!)
 *  - 1000 bps (10.00%): Foundational Root Ontological Capsule
 *  -  500 bps ( 5.00%): Canary Verifier & Ring-0 Sanctuary Pool (+ any remainder mojos for zero dust loss)
 */
export function computeLiquidishRoyaltyWaterfall({
  grossAmountUnits = 10000n,
  creatorDid = 'did:chia:creator',
  upstreamCitedDids = [],
  foundationalRootDid = 'did:chia:root',
  canaryVerifierDid = 'did:chia:canary_pool'
} = {}) {
  const gross = BigInt(Math.max(0, Math.floor(Number(grossAmountUnits) || 0)));
  const BPS_DENOM = 10000n;

  const directCreatorShare = (gross * 6000n) / BPS_DENOM;
  const rawUpstreamPool = (gross * 2500n) / BPS_DENOM;
  const foundationalRootShare = (gross * 1000n) / BPS_DENOM;
  let canaryPoolShare = gross - directCreatorShare - rawUpstreamPool - foundationalRootShare;

  // Sybil defense: filter out any upstream DID matching creatorDid and reroute that portion to Canary Verifier Pool
  const validUpstream = (Array.isArray(upstreamCitedDids) ? upstreamCitedDids : []).filter(
    d => d && d !== creatorDid
  );
  const sybilFilteredCount = (Array.isArray(upstreamCitedDids) ? upstreamCitedDids.length : 0) - validUpstream.length;

  let upstreamAllocations = [];
  let effectiveUpstreamTotal = 0n;

  if (validUpstream.length === 0) {
    // No external upstream citations (or all were Sybil self-citations) -> reroute upstream pool to Canary Verifier Pool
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

export function getLiquidishOrderbook() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [...SEED_LIQUIDISH_ORDERBOOK];
  }
  try {
    const raw = localStorage.getItem(LIQUIDISH_ORDERBOOK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return [...SEED_LIQUIDISH_ORDERBOOK];
}

export function publishToLiquidishOrderbook({
  title,
  summary,
  creatorHandle = '@citizen',
  creatorDid = 'did:chia:1higgsglobal',
  upstreamCitedDids = [],
  priceDig = 100,
  priceXch = 0.2,
  sourceFermionId = null
} = {}) {
  const guard = evaluateShiAntiShillGuard({
    title,
    summary,
    creatorDid,
    citedDids: upstreamCitedDids
  });

  if (!guard.allowed) {
    throw new Error(`liquidi.sh 5-Layer Guard (${guard.code}): Capsule rejected due to low information entropy or promotional shill pattern.`);
  }

  const order = {
    id: `ORD-LIQ-${Date.now().toString(36).toUpperCase()}`,
    capsuleId: `CAP-LIQ-${Date.now().toString(36).toUpperCase()}`,
    sourceFermionId,
    title: String(title).trim(),
    summary: String(summary).trim(),
    creatorHandle,
    creatorDid,
    upstreamCitedDids: Array.isArray(upstreamCitedDids) ? upstreamCitedDids : [],
    foundationalRootDid: 'did:chia:1higgsglobal',
    canaryVerifierDid: 'did:chia:1sentinelprime',
    priceDig: Math.max(1, Number(priceDig) || 100),
    priceXch: Math.max(0.01, Number(priceXch) || 0.2),
    settlementPosture: 'local_offer_intent',
    merkleRoot: sha256HexSync(`liquidish:${title}:${creatorDid}:${Date.now()}`),
    shiScore: guard.shiScore,
    sybilRerouteActive: guard.sybilSelfCitationRerouted,
    invocations: 1,
    createdAt: new Date().toISOString()
  };

  const updated = [order, ...getLiquidishOrderbook()];
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(LIQUIDISH_ORDERBOOK_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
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
  } catch (e) {}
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

  const stake = {
    id: `STK-AB-${Date.now().toString(36).toUpperCase()}`,
    antibodyId: String(antibodyId).trim(),
    patternSummary: String(patternSummary).trim(),
    underwriterHandle,
    stakedDig: numericStake,
    aprBps: 1420,
    slashRiskPct: 100,
    falsePositives: 0,
    verifiedBlocks: 0,
    settlementPosture: 'local_bond_intent',
    status: 'ACTIVE_SANCTUARY',
    createdAt: new Date().toISOString()
  };

  const next = [stake, ...getAntibodyUnderwritingStakes()];
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(LIQUIDISH_STAKES_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {}
  }
  return stake;
}
