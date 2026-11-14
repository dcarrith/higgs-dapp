import { describe, it, expect, beforeEach } from 'vitest';
import {
  CHIA_DAO_V1_SPEC,
  CHIA_DAO_V1_MOD_HASHES,
  CHIA_DAO_V1_PUZZLE_CATALOG,
  RUE_VOTE_CHOICES,
  RUE_IMT_OPS,
  RUE_ESCROW_ACTIONS,
  validateDaoParams,
  buildGroupRueDaoConfig,
  createRueProposal,
  applyRueProposalAction,
  evaluateRueProposalOutcome,
  mutateImtMemberRegistry,
  executeCouncilAllowancePayout,
  createRueGrantEscrow,
  transitionRueGrantEscrow
} from './rueDaoService';

describe('rueDaoService — chia-dao-v1 (CHIP-dcarrith-chia-dao-standard, Rue v0.11.0)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('exposes all 12 compiled CLVM puzzle mod_hashes matching the Rue v0.11.0 specification', () => {
    expect(CHIA_DAO_V1_SPEC.standardId).toBe('chia-dao-v1');
    expect(CHIA_DAO_V1_SPEC.rueCompilerVersion).toBe('0.11.0');
    expect(CHIA_DAO_V1_PUZZLE_CATALOG).toHaveLength(12);
    for (const [name, hash] of Object.entries(CHIA_DAO_V1_MOD_HASHES)) {
      expect(name.length).toBeGreaterThan(3);
      expect(hash).toMatch(/^0x[0-9a-f]{64}$/);
    }
  });

  it('enforces odd singleton proposal_bond ((bond & 1) === 1) and valid pass_bps in validateDaoParams', () => {
    const evenBondCheck = validateDaoParams({
      proposal_bond: 100000000,
      pass_bps: 6000,
      quorum: 3,
      min_voting_blocks: 192
    });
    expect(evenBondCheck.valid).toBe(false);
    expect(evenBondCheck.errors[0]).toContain('ODD integer mojo amount');

    const oddBondCheck = validateDaoParams({
      proposal_bond: 100000001,
      pass_bps: 6667,
      quorum: 3,
      min_voting_blocks: 192,
      lockup_mod_hash: CHIA_DAO_V1_MOD_HASHES.dao_vote_lockup
    });
    expect(oddBondCheck.valid).toBe(true);
  });

  it('switches lockup_mod_hash between dao_vote_lockup (token_weighted) and dao_member_lockup (soulbound_1p1v)', () => {
    const tokenDao = buildGroupRueDaoConfig({ groupId: 'g_tok', governanceMode: 'token_weighted', proposalBondMojos: 100 });
    expect(tokenDao.daoParams.lockup_mod_hash).toBe(CHIA_DAO_V1_MOD_HASHES.dao_vote_lockup);
    expect(tokenDao.daoParams.proposal_bond % 2).toBe(1);
    expect(tokenDao.daoParams.gov_tail_hash).toMatch(/^0x[0-9a-f]{64}$/);

    const soulDao = buildGroupRueDaoConfig({ groupId: 'g_soul', governanceMode: 'soulbound_1p1v' });
    expect(soulDao.daoParams.lockup_mod_hash).toBe(CHIA_DAO_V1_MOD_HASHES.dao_member_lockup);
    expect(soulDao.daoParams.gov_tail_hash).toBeNull();
  });

  it('runs full proposal lifecycle VOTE -> FINALIZE -> EXECUTE and enforces guardian_sunset on VETO', () => {
    const groupId = 'g_lifecycle';
    expect(() => createRueProposal(groupId, { title: 'Even bond fail', bondMojos: 200 })).toThrow(/ODD/);

    const afterCreate = createRueProposal(groupId, {
      title: 'Fund Mirror Node Cluster',
      proposer: '@alice_q',
      bondMojos: 100000001
    });
    const propId = afterCreate.proposals[0].id;

    applyRueProposalAction(groupId, propId, { action: 'VOTE', choice: RUE_VOTE_CHOICES.FOR, voter: '@alice_q', weight: 3 });
    applyRueProposalAction(groupId, propId, { action: 'VOTE', choice: RUE_VOTE_CHOICES.ABSTAIN, voter: '@bob_node', weight: 1 });

    // Prevent double-voting by same lockup coin
    expect(() =>
      applyRueProposalAction(groupId, propId, { action: 'VOTE', choice: RUE_VOTE_CHOICES.FOR, voter: '@alice_q', weight: 1 })
    ).toThrow(/already voted/);

    const queued = applyRueProposalAction(groupId, propId, { action: 'FINALIZE' });
    const queuedProp = queued.proposals.find(p => p.id === propId);
    expect(queuedProp.state).toBe('STATE_QUEUED');
    expect(evaluateRueProposalOutcome(queuedProp, queued.daoParams).passed).toBe(true);

    // Veto after guardian_sunset height must fail
    expect(() =>
      applyRueProposalAction(groupId, propId, { action: 'VETO', currentHeight: 9999999 })
    ).toThrow(/sunset reached/);

    const executed = applyRueProposalAction(groupId, propId, { action: 'EXECUTE' });
    expect(executed.proposals.find(p => p.id === propId).state).toBe('EXECUTED');
  });

  it('enforces Depth-32 IMT ENROLL / REVOKE / REENROLL and blocks Sybil did:julia nullifier collisions', () => {
    const groupId = 'g_imt';
    const enrolled = mutateImtMemberRegistry(groupId, {
      op: RUE_IMT_OPS.ENROLL,
      handle: '@citizen_one',
      juliaDid: 'did:julia:human_9981'
    });
    expect(enrolled.imtRegistry.activeCount).toBe(1);
    expect(enrolled.imtRegistry.root).not.toBe(CHIA_DAO_V1_SPEC.imtEmptyNode);

    // Duplicate Sybil enrollment with same did:julia must throw
    expect(() =>
      mutateImtMemberRegistry(groupId, {
        op: RUE_IMT_OPS.ENROLL,
        handle: '@sockpuppet_two',
        juliaDid: 'did:julia:human_9981'
      })
    ).toThrow(/Sybil Nullifier Collision/);

    const revoked = mutateImtMemberRegistry(groupId, {
      op: RUE_IMT_OPS.REVOKE,
      handle: '@citizen_one',
      juliaDid: 'did:julia:human_9981'
    });
    expect(revoked.imtRegistry.activeCount).toBe(0);

    const reenrolled = mutateImtMemberRegistry(groupId, {
      op: RUE_IMT_OPS.REENROLL,
      handle: '@citizen_one',
      juliaDid: 'did:julia:human_9981'
    });
    expect(reenrolled.imtRegistry.activeCount).toBe(1);
  });

  it('enforces dao_allowance epoch cap + 600s roll slack and dao_escrow remainingAmount coin invariant', () => {
    const groupId = 'g_treasury';
    const initial = buildGroupRueDaoConfig({ groupId });
    const xchAllowanceId = initial.allowances[0].id;

    // Exceeding 25 XCH weekly cap (4.5 already spent) throws
    expect(() =>
      executeCouncilAllowancePayout(groupId, xchAllowanceId, { recipient: '@dev', amount: 22 })
    ).toThrow(/Epoch cap exceeded/);

    // Within epoch cap succeeds with anti-skimming dao_vault_payout wrapper hash
    const paid = executeCouncilAllowancePayout(groupId, xchAllowanceId, { recipient: '@dev', amount: 5 });
    expect(paid.allowances[0].spentInEpoch).toBe(9.5);
    expect(paid.allowances[0].payoutHistory[0].payoutWrapperCoinHash).toMatch(/^0x[0-9a-f]{64}$/);

    // Advancing time to epochEnd - 500s (within 600s rollSlackSeconds) resets epoch cap!
    const rollTs = paid.allowances[0].epochStartUnix + paid.allowances[0].epochSeconds - 500;
    const rolled = executeCouncilAllowancePayout(groupId, xchAllowanceId, {
      recipient: '@dev',
      amount: 24,
      nowUnix: rollTs
    });
    expect(rolled.allowances[0].spentInEpoch).toBe(24);

    // Create & transition milestone grant escrow
    const withEscrow = createRueGrantEscrow(groupId, {
      recipient: '@researcher',
      title: 'PoS2 Benchmark Grant',
      tranches: [
        { label: 'M1', amount: 4 },
        { label: 'M2', amount: 6 }
      ]
    });
    const escId = withEscrow.escrows[0].id;
    expect(withEscrow.escrows[0].remainingAmount).toBe(10);

    const afterM1 = transitionRueGrantEscrow(groupId, escId, { action: RUE_ESCROW_ACTIONS.RELEASE });
    expect(afterM1.escrows[0].remainingAmount).toBe(6);
    expect(afterM1.escrows[0].status).toBe('ACTIVE');

    const cancelled = transitionRueGrantEscrow(groupId, escId, { action: RUE_ESCROW_ACTIONS.CANCEL });
    expect(cancelled.escrows[0].remainingAmount).toBe(0);
    expect(cancelled.escrows[0].clawedBackAmount).toBe(6);
    expect(cancelled.escrows[0].status).toBe('CANCELLED_TO_VAULT');
  });
});
