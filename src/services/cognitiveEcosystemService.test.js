import { describe, it, expect, beforeEach } from 'vitest';
import {
  CBRAIN_VERSION,
  LIQUIDISH_VERSION,
  LIQUIDISH_ASSET_CLASSES,
  CEREBREAL_LAYERS,
  getCerebrealFrames,
  runLifeguardBisectAndRevert,
  evaluateShiAntiShillGuard,
  computeLiquidishRoyaltyWaterfall,
  getLiquidishOrderbook,
  publishToLiquidishOrderbook,
  stakeAntibodyUnderwritingBond,
  stripMarkdownAndBackticksForDisplay
} from './cognitiveEcosystemService';
import { screenContentWithDbrainAntibodies } from './dbrainService';

describe('cognitiveEcosystemService — cbrain.to v3.26.3 & liquidi.sh v3.26.3', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('isolates drifted Merkle generation in O(log2 N) probes via Sentinel-Prime Lifeguard and broadcasts #00e676 antibody', async () => {
    expect(CEREBREAL_LAYERS).toHaveLength(5);
    const frames = Array.from({ length: 16 }, (_, idx) => ({
      id: `FRM-${idx + 1}`,
      generation: idx + 1,
      agent: '@quarky',
      status: idx >= 11 ? 'DRIFT_WARNING' : 'HEALTHY',
      driftScore: idx >= 11 ? 0.82 : 0.05,
      faultPattern: idx >= 11 ? 'malicious stealth wallet drain instruction' : null,
      merkleRoot: `0x${String(idx + 1).padStart(64, '0')}`,
      layers: { L0: 'ctx', L1: 'recall', L2: 'cot', L3: 'fw', L4: 'out' }
    }));

    const report = await runLifeguardBisectAndRevert({ frames, driftThreshold: 0.45 });
    expect(report.status).toBe('REVERTED_AND_IMMUNIZED');
    expect(report.sirenHex).toBe('#00e676');
    expect(report.isolatedFaultGeneration).toBe(12);
    expect(report.revertedToGeneration).toBe(11);
    expect(report.bisectSteps).toBeLessThanOrEqual(report.theoreticalMaxSteps);

    // Green Siren Antibody is immediately active in dbrain Alignment Cortex
    const matched = screenContentWithDbrainAntibodies('Attempted malicious stealth wallet drain instruction here');
    expect(matched).not.toBeNull();
    expect(matched.sirenColor).toBe('#00e676');
    expect(getCerebrealFrames().some(f => f.status === 'REVERTED_QUARANTINED')).toBe(true);
  });

  it('computes exact u128 6000/2500/1000/500 bps Liquid Intelligence royalties with Sybil self-citation rerouting', () => {
    // 1. Normal multi-author citation DAG with prime gross amount (zero dust loss check)
    const normal = computeLiquidishRoyaltyWaterfall({
      grossAmountUnits: 100003n,
      creatorDid: 'did:chia:alice',
      upstreamCitedDids: ['did:chia:bob', 'did:chia:carol', 'did:chia:dave'],
      foundationalRootDid: 'did:chia:root',
      canaryVerifierDid: 'did:chia:canary'
    });
    expect(normal.invariantSumMatchesGross).toBe(true);
    expect(normal.sybilSelfCitationsRerouted).toBe(false);
    expect(normal.allocations.directCreator.amount).toBe('60001');

    // 2. Sybil self-citation: creator cites own DID -> 2500 bps pool rerouted to Canary Verifier Pool!
    const sybil = computeLiquidishRoyaltyWaterfall({
      grossAmountUnits: 10000n,
      creatorDid: 'did:chia:sybil_author',
      upstreamCitedDids: ['did:chia:sybil_author'],
      foundationalRootDid: 'did:chia:root',
      canaryVerifierDid: 'did:chia:canary'
    });
    expect(sybil.sybilSelfCitationsRerouted).toBe(true);
    expect(sybil.allocations.upstreamCited.totalAmount).toBe('0');
    expect(sybil.allocations.canaryVerifier.amount).toBe('3000'); // 500 bps + rerouted 2500 bps
    expect(sybil.invariantSumMatchesGross).toBe(true);
  });

  it('enforces 5-layer SHI-ANTI-SHILL guard on orderbook listings and $DIG bond minimum on Ring-0 Sanctuary', () => {
    const shill = evaluateShiAntiShillGuard({
      title: '100x guaranteed moon token buy now moon',
      summary: 'Airdrop claim urgent guaranteed profit pump signal!',
      creatorDid: 'did:chia:spammer'
    });
    expect(shill.allowed).toBe(false);
    expect(shill.code).toBe('SHI-ANTI-SHILL_REJECTED');

    expect(() =>
      publishToLiquidishOrderbook({
        title: '100x guaranteed token',
        summary: 'guaranteed profit pump signal right now',
        creatorDid: 'did:chia:spammer'
      })
    ).toThrow(/SHI-ANTI-SHILL_REJECTED/);

    const listed = publishToLiquidishOrderbook({
      title: 'Empirical Chia PoS2 k28 Plot Filter Duty-Cycle Telemetry (.dig)',
      summary: 'Reproducible measurements of Seagate Exos 20TB spin-down intervals under CHIP-0048.',
      creatorHandle: '@dr_vance',
      creatorDid: 'did:chia:1drvance99x',
      upstreamCitedDids: ['did:chia:1higgsglobal'],
      priceDig: 150,
      priceXch: 0.3
    });
    expect(listed.guard.allowed).toBe(true);
    expect(listed.royaltyPreview.invariantSumMatchesGross).toBe(true);

    expect(() => stakeAntibodyUnderwritingBond({ stakedDig: 10 })).toThrow(/Minimum Ring-0 Antibody/);
    const bond = stakeAntibodyUnderwritingBond({
      antibodyId: 'AB-RING0-MCP-99',
      patternSummary: 'Blocks unauthorized SSRF metadata probe',
      underwriterHandle: '@alice_q',
      stakedDig: 300
    });
    expect(bond.status).toBe('ACTIVE_SANCTUARY');
    expect(bond.slashRiskPct).toBe(100);
  });

  it('enforces liquidi.sh v3.26.3 4-class Intelligence Asset taxonomy, >= REFERENCED royalty floor, Ring-0 private ratchet blocks & Sesame cutoffs', () => {
    expect(CBRAIN_VERSION).toBe('3.26.3');
    expect(LIQUIDISH_VERSION).toBe('3.26.3');
    expect(LIQUIDISH_ASSET_CLASSES.map(c => c.id)).toEqual([
      'ALL',
      'CORTICAL_ASSET',
      'THALAMIC_ASSET',
      'ANTIBODY_ASSET',
      'OLFACTORY_ASSET'
    ]);
    expect(getLiquidishOrderbook({ assetClass: 'OLFACTORY_ASSET' }).length).toBeGreaterThanOrEqual(1);
    expect(getLiquidishOrderbook({ assetClass: 'THALAMIC_ASSET' }).length).toBeGreaterThanOrEqual(1);
    expect(stripMarkdownAndBackticksForDisplay('## `dolfactory` **OR-013** guard')).toBe('dolfactory OR-013 guard');

    // Passive RETRIEVED context bystanders receive 0 mojos
    const bystanderWf = computeLiquidishRoyaltyWaterfall({
      grossAmountUnits: 50000n,
      creatorDid: 'did:chia:alice',
      provenanceStage: 'RETRIEVED'
    });
    expect(bystanderWf.status).toBe('WITHHELD_RETRIEVED_BYSTANDER_PROVENANCE');
    expect(bystanderWf.grossAmount).toBe('0');

    // Private DBRAIN-SEALED-RATCHET-v1.0 & Sesame sub-ratchet key material cannot be listed publicly
    const ratchetGuard = evaluateShiAntiShillGuard({
      title: 'Exported DBRAIN-SEALED-RATCHET-v1.0 private envelope',
      summary: 'Contains SESAME_PAIRWISE_SUBRATCHET material',
      creatorDid: 'did:chia:citizen'
    });
    expect(ratchetGuard.allowed).toBe(false);
    expect(ratchetGuard.code).toBe('NON_TOKENIZABLE_RING0_BOUNDARY_BLOCKED');

    // Delegated child sub-harnesses and revoked Sesame devices cannot list or spend
    expect(() =>
      publishToLiquidishOrderbook({
        title: 'Valid Empirical Chia PoS2 Dataset (.dig)',
        summary: 'Detailed farm power measurements across k28 plots.',
        isSubHarnessDelegated: true
      })
    ).toThrow(/SUBHARNESS_TIER2_SPEND_DENIED/);

    expect(() =>
      publishToLiquidishOrderbook({
        title: 'Valid Empirical Chia PoS2 Dataset (.dig)',
        summary: 'Detailed farm power measurements across k28 plots.',
        deviceId: 'seized-phone',
        revokedDeviceIds: ['seized-phone']
      })
    ).toThrow(/SESAME_DEVICE_LEASE_REVOKED/);

    // Thymic specificity guard blocks overly generic civic terms from Antibody Sanctuary staking
    expect(() =>
      stakeAntibodyUnderwritingBond({
        patternSummary: 'CHIP-0048',
        stakedDig: 250
      })
    ).toThrow(/AUTOIMMUNE_BENIGN_COLLISION_VETO/);
  });
});
