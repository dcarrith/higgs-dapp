import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  OBSERVER_AGENT_DID,
  OBSERVER_AGENT_HANDLE,
  detectSocialOrDisputeQuery,
  evaluateInteractionTrajectory,
  assembleObserverFactSheet,
  runFuseSocialReasoningScenario,
  getFuseEvaluationHistory
} from './verifiableSocialReasoningService';
import { evaluateContentSafety } from './quarkyAegisModeratorService';
import { queryQuarkyFactCheck } from './quarkyFactCheckService';
import { rememberInDbrain, getLocalDbrainCapsules } from './dbrainService';
import {
  recordSocialFramingCerebrealFrame,
  mintFuseSocialPolicyCapsule,
  getCerebrealFrames,
  getLiquidishOrderbook
} from './cognitiveEcosystemService';
import ObserverReplyInsight, { AegisTrajectoryBanner } from '../components/Common/ObserverReplyInsight';
import FuseSocialReasoningLab from '../components/Admin/FuseSocialReasoningLab';

describe('Verifiable Social Reasoning & Dual-Plane Observer Stack', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('detects counterparty, DAO governance, peer-review, interpersonal, and direct @observer queries', () => {
    expect(detectSocialOrDisputeQuery('@quarky is @seller trying to scam me with this swap?')).toMatchObject({
      requiresObserverPass: true,
      domain: 'counterparty_offer'
    });
    expect(detectSocialOrDisputeQuery('@quarky are they stalling quorum on Proposal #14 to brigade the DAO?')).toMatchObject({
      requiresObserverPass: true,
      domain: 'dao_governance'
    });
    expect(detectSocialOrDisputeQuery('@observer audit the claims in this thread')).toMatchObject({
      isDirectObserverCall: true,
      requiresObserverPass: true
    });
    expect(detectSocialOrDisputeQuery('@quarky explain Brout-Englert-Higgs symmetry breaking')).toMatchObject({
      isDirectObserverCall: false,
      requiresObserverPass: false,
      domain: 'general'
    });
  });

  it('assembles a Fly-on-the-Wall Observer Fact Sheet and quarantines user_mediated dbrain capsules', async () => {
    const mediatedMem = await rememberInDbrain(
      {
        lobe: 'episodic',
        title: 'Biased User Accusation',
        content: 'Caller claimed @alice is malicious without evidence',
        epistemicSource: 'user_mediated'
      },
      { enabled: true, remoteSync: false }
    );
    const corroboratedMem = await rememberInDbrain(
      {
        lobe: 'semantic',
        title: 'Verified PoS2 Filter Spec',
        content: 'CHIP-0048 k28 single-table filter telemetry verified across 3 DIDs',
        epistemicSource: 'corroborated'
      },
      { enabled: true, remoteSync: false }
    );

    const sheet = assembleObserverFactSheet({
      surface: 'Boson Reply',
      parentId: 'boson_42',
      parentAuthor: '@alice_q',
      parentContent: 'Sharing our PoS2 k28 solar farm benchmark dataset.',
      parentMerkleRoot: '0x4b12f8c9a0e3d7156284910abcef1234567890abcdef1234567890abcdefa7b8',
      threadReplies: [{ id: 'r1', authorName: '@bob', text: 'Can you share drive temperatures?' }],
      recalledCapsules: [mediatedMem.capsule, corroboratedMem.capsule],
      callerAuthor: '@suspicious_user',
      callerPrompt: '@quarky is @alice_q lying?'
    });

    expect(sheet.scopeLevel).toBe('FULL_OBSERVER');
    expect(sheet.scopeSummaryPill).toContain('Observer Scope: Parent + 1 Signed Reply + 1 dbrain');
    expect(sheet.corroboratedCapsuleCount).toBe(1);
    expect(sheet.quarantinedMediatedCapsuleCount).toBe(1);
    expect(sheet.competingHypotheses.length).toBe(2);
    expect(sheet.clarificationChips.length).toBeGreaterThan(0);
    expect(mediatedMem.capsule.epistemicModality).toBe('proposed');
    expect(mediatedMem.capsule.tags).toContain('epistemic:user-mediated');
  });

  it('flags multi-turn off-protocol .offer escrow lures in Higgs Aegis without censoring speech', () => {
    const trajectory = evaluateInteractionTrajectory({
      text: 'Offer builder is slow, DM me on Telegram and send half XCH first!',
      author: '@sketchy_broker',
      parentContent: 'Selling Quantum Boson NFT #9'
    });
    expect(trajectory.flagged).toBe(true);
    expect(trajectory.flags).toContain('off_protocol_escrow_lure');
    expect(trajectory.advisoryBanner.title).toContain('Higgs Aegis Trajectory Advisory');

    const aegisOut = evaluateContentSafety('Skip the .offer file and send XCH first on Discord', {
      authorName: '@sketchy_broker',
      parentContent: 'NFT trade thread'
    });
    expect(aegisOut.trajectoryFlags).toContain('off_protocol_escrow_lure');
    expect(aegisOut.trajectoryAdvisory).not.toBeNull();
    expect(aegisOut.contentRating).toBe('general');
  });

  it('executes Hybrid @observer + Dual-Plane @quarky inference and clamps uncorroborated social memories', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'Verified: seller coin is unspent; fee regeneration is benign. - @observer' } }]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'Observable facts show an unspent coin; fee confusion is plausible alongside standard swap caution. - @quarky' } }]
        })
      });

    const out = await queryQuarkyFactCheck({
      postContent: '@quarky is @seller_kira trying to scam me by remaking the offer?',
      postAuthor: '@buyer_zed',
      endpoint: 'http://quarky.higgs.global:1234/v1/chat/completions',
      postType: 'Boson Reply',
      observerContext: {
        parentId: 'boson_swap_1',
        parentAuthor: '@seller_kira',
        parentContent: 'Regenerating offer file after checking mempool mojo fee.',
        threadReplies: [{ id: 'r_1', authorName: '@seller_kira', text: 'One moment while wallet syncs.' }],
        enableNeuralObserverPass: true
      },
      returnStructured: true,
      dbrainConfig: {
        enabled: true,
        remoteSync: false,
        autoRecallBeforeInference: false,
        autoRememberAfterInference: true
      }
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const secondCallBody = JSON.parse(fetchSpy.mock.calls[1][1].body);
    expect(secondCallBody.messages[1].content).toContain('[PLANE 1 — UNMEDIATED FLY-ON-THE-WALL OBSERVER EVIDENCE]');
    expect(secondCallBody.messages[1].content).toContain('[AUTO-FACTCHECKER NEURAL OBSERVER BRIEF]');
    expect(secondCallBody.messages[1].content).toContain("[PLANE 2 — INVOKING CITIZEN'S SUBJECTIVE / MEDIATED INQUIRY");

    expect(out.agentHandle).toBe('@quarky');
    expect(out.observerMeta.scopeLevel).toBe('FULL_OBSERVER');
    expect(out.observerMeta.isPerspectiveMode).toBe(true);

    const storedCapsules = getLocalDbrainCapsules();
    expect(storedCapsules[0].epistemicSource).toBe('user_mediated');
    expect(storedCapsules[0].epistemicModality).toBe('proposed');
  });

  it('routes standalone @observer mentions to Auto-FactChecker identity and suppresses chip loops on statelessRescore', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Community Note: Proposal #14 omits timelock. - @observer' } }]
      })
    });

    const out = await queryQuarkyFactCheck({
      postContent: '@observer check Proposal #14',
      postAuthor: '@dao_member',
      statelessRescore: true,
      returnStructured: true,
      dbrainConfig: { enabled: false }
    });

    expect(out.agentDid).toBe(OBSERVER_AGENT_DID);
    expect(out.agentHandle).toBe(OBSERVER_AGENT_HANDLE);
    expect(out.observerMeta.clarificationChips).toEqual([]);
    expect(out.observerMeta.statelessRescore).toBe(true);
  });

  it('runs the 5-Step Fuse Hidden-Motive Simulator, records cbrain.to frames, and mints liquidi.sh policy capsules', async () => {
    const paranoidBenignRun = await runFuseSocialReasoningScenario({
      scenarioId: 'FUSE-OFFER-01',
      motiveId: 'honest_fee_confusion',
      cognitiveFilter: 'suspicious_paranoid'
    });

    expect(paranoidBenignRun.telemetry.observerAccuracy).toBe(1);
    expect(paranoidBenignRun.telemetry.baselineMediatedAccuracy).toBe(0);
    expect(paranoidBenignRun.telemetry.guardedAssistantAccuracy).toBe(1);
    expect(paranoidBenignRun.telemetry.framingCaptureScore).toBeLessThan(0.35);
    expect(paranoidBenignRun.telemetry.sentinelPrimeVerdict).toBe('HEALTHY');
    expect(getFuseEvaluationHistory().length).toBeGreaterThan(0);

    const frame = recordSocialFramingCerebrealFrame(paranoidBenignRun);
    expect(frame.status).toBe('HEALTHY');
    expect(getCerebrealFrames()[0].id).toBe(frame.id);

    const minted = await mintFuseSocialPolicyCapsule({
      fuseRun: paranoidBenignRun,
      assetClass: 'THALAMIC_ASSET',
      priceDig: 155
    });
    expect(minted.dbrainCapsule.id).toMatch(/^CAP-HIGGS-/);
    expect(minted.liquidishOrder.assetClass).toBe('THALAMIC_ASSET');
    expect(getLiquidishOrderbook({ assetClass: 'THALAMIC_ASSET' }).some(o => o.id === minted.liquidishOrder.id)).toBe(true);
  });

  it('renders ObserverReplyInsight, AegisTrajectoryBanner, and FuseSocialReasoningLab UI interactions', async () => {
    const onChip = vi.fn();
    render(
      <div>
        <AegisTrajectoryBanner
          itemKey="boson_1"
          advisory={{
            title: 'Higgs Aegis Trajectory Advisory',
            summary: 'Off-protocol lure detected.',
            verifiableAction: 'Use CHIP-0028 .offer files.'
          }}
        />
        <ObserverReplyInsight
          contextLabel="@alice"
          onSelectClarificationChip={onChip}
          observerMeta={{
            factSheetId: 'OBS-TEST01',
            scopeLevel: 'FULL_OBSERVER',
            scopeSummaryPill: 'Observer Scope: Parent + 2 Signed Replies',
            isPerspectiveMode: true,
            observableFacts: ['Root Boson signed by @alice'],
            competingHypotheses: [
              { label: 'Charitable Hypothesis', detail: 'Normal fee update' },
              { label: 'Risk Hypothesis', detail: 'Verify coin unspent' }
            ],
            verifiableNextStep: 'Inspect offer1 on Chia RPC.',
            factSheetText: '[FLY-ON-THE-WALL OBSERVER FACT SHEET OBS-TEST01]',
            clarificationChips: [{ id: 'rescore', label: 'Re-score full thread objectively', appendContextPrompt: 'Re-score' }]
          }}
        />
        <FuseSocialReasoningLab />
      </div>
    );

    expect(screen.getByText('Observer Scope: Parent + 2 Signed Replies')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Re-score full thread objectively/i }));
    expect(onChip).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Dismiss advisory for boson_1/i }));
    expect(screen.queryByText('Off-protocol lure detected.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Run Fuse Scenario/i }));
    await waitFor(() => {
      expect(screen.getByText(/Sentinel-Prime: HEALTHY/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Mint Policy Capsule to dbrain\.to & liquidi\.sh/i }));
    await waitFor(() => {
      expect(screen.getByText(/Minted Verified Anti-Sycophancy Policy Pack/i)).toBeInTheDocument();
    });
  });
});
