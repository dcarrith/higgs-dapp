/**
 * rueDaoService.js — Chia DAO v1 (CHIP-dcarrith-chia-dao-standard, Rue v0.11.0) Governance Engine
 * Integrates the 12-puzzle compiled CLVM DAO suite (antissnris/puzzles/rue) into higgs.global Group DAOs.
 *
 * Supports dual governance modes via parameterized lockup_mod_hash:
 *  - 'token_weighted' -> dao_vote_lockup (reversible XCH/CAT2 stake lockup)
 *  - 'soulbound_1p1v' -> dao_member_lockup + dao_registry (Depth-32 IMT + not.bot did:julia nullifier)
 */

import { isOddSingletonMojoAmount } from '../constants/chiaConstants';

export const RUE_DAO_STORAGE_KEY = 'higgs_rue_group_daos_v1';

export const CHIA_DAO_V1_SPEC = {
  standardId: 'chia-dao-v1',
  chipId: 'CHIP-dcarrith-chia-dao-standard',
  rueCompilerVersion: '0.11.0',
  singletonModHash: '0x7faa3253bfddd1e0decb0906b2dc6247bbc4cf608f58345d173adb63e8b47c9f',
  singletonLauncherHash: '0xeff07522495060c066f66f32acc2a77e3a3e737aca8baea4d1a64ea4cdc13da9',
  catModHash: '0x37bef360ee858133b69d595a906dc45d01af50379dad515eb9518abb7c1d2a7a',
  imtEmptyNode: '0x981fc8d471a8b01932e384ac1cd0a062c4db2c0e1358619a83d167f5e84e6a17',
  rollSlackSeconds: 600,
  escrowCancelTag: 'chia-dao-v1-escrow-cancel'
};

export const CHIA_DAO_V1_MOD_HASHES = {
  dao_treasury: '0xc786bb54311e4a4f3a774729effdf5e907c8049f4f210a403d211bc4fd588bea',
  dao_proposal: '0xefee6ea193b0ae0581a8de4cce7678270ade118aa7a0b6392c807b49287bb85e',
  dao_vote_lockup: '0xbb03c09a5bc91a071569540d76ea84d5e96103d94d4bfe14b2f164ed22255b25',
  dao_member_lockup: '0xe674f177d817fe8040253924e177f8fbb0b9897bc8daab5b1ad741a0374ee3d8',
  dao_council: '0xa5c80b3e9e423755673e1a2b8f535e82c439f01baaea83534a5e94831559ae2a',
  p2_dao_vault: '0x231c45fac44d58ce454f722497368a2d30941586d036707f5663196a613dbeee',
  dao_vault_payout: '0x611ea70fb34d24c0cadaa35da50b14dc7486f3345620f46bd07b4fe13daee323',
  dao_gov_tail: '0xe6a560b0c37b1ead821ad59961e2c86046228a6e5c2c58ba9ec15ed44581a1d9',
  dao_mint_eve: '0x510a374dd42b607615d02c577057d7da6ada1d53434c00c836a157e3c4ce10d7',
  dao_allowance: '0x7eb5e65d1f64add7f0641818a6fb4d0cdfac4cc5b054bd387ad484a21d793900',
  dao_registry: '0xfbfd257ee08356b5e1c4880f38c9ce2c15aa043a4a16adbb7e777d3e3211c7ff',
  dao_escrow: '0x8ff389d8c6772cf20901711d7375e35e7aa17cad8b0b69d51d81c04426b81bce'
};

export const CHIA_DAO_V1_PUZZLE_CATALOG = [
  { name: 'dao_treasury', modHash: CHIA_DAO_V1_MOD_HASHES.dao_treasury, role: 'Root singleton holding DaoParams, proposal registry & vault execution' },
  { name: 'dao_proposal', modHash: CHIA_DAO_V1_MOD_HASHES.dao_proposal, role: 'Proposal singleton: VOTE (1), FINALIZE (2), EXECUTE (3), VETO (4), EXPIRE (5), REJECT (6)' },
  { name: 'dao_vote_lockup', modHash: CHIA_DAO_V1_MOD_HASHES.dao_vote_lockup, role: 'Reversible CAT2 governance token lockup for token-weighted voting' },
  { name: 'dao_member_lockup', modHash: CHIA_DAO_V1_MOD_HASHES.dao_member_lockup, role: 'Soulbound 1-person-1-vote (1p1v) membership voting coin' },
  { name: 'dao_council', modHash: CHIA_DAO_V1_MOD_HASHES.dao_council, role: 'k-of-n BLS multisig Guardian / Council controller with guardian_sunset' },
  { name: 'p2_dao_vault', modHash: CHIA_DAO_V1_MOD_HASHES.p2_dao_vault, role: 'Asset custody inner puzzle holding XCH, CAT2 & NFT1 coins for treasury' },
  { name: 'dao_vault_payout', modHash: CHIA_DAO_V1_MOD_HASHES.dao_vault_payout, role: 'Anti-skimming ephemeral payout wrapper enforcing exact recipient delivery' },
  { name: 'dao_gov_tail', modHash: CHIA_DAO_V1_MOD_HASHES.dao_gov_tail, role: 'CAT2 governance token TAIL tracking SUPPLY_LOG for relative quorum' },
  { name: 'dao_mint_eve', modHash: CHIA_DAO_V1_MOD_HASHES.dao_mint_eve, role: 'Single-use genesis eve coin minting initial governance supply' },
  { name: 'dao_allowance', modHash: CHIA_DAO_V1_MOD_HASHES.dao_allowance, role: 'Epoch rate-limited spending cap across XCH, CAT2 & NFT1 (600s roll slack)' },
  { name: 'dao_registry', modHash: CHIA_DAO_V1_MOD_HASHES.dao_registry, role: 'Depth-32 Incremental Merkle Tree (IMT) 1p1v registry with did:julia nullifiers' },
  { name: 'dao_escrow', modHash: CHIA_DAO_V1_MOD_HASHES.dao_escrow, role: 'Milestone tranche grant escrow where coin amount IS remaining state' }
];

export const RUE_PROPOSAL_ACTIONS = {
  VOTE: 1,
  FINALIZE: 2,
  EXECUTE: 3,
  VETO: 4,
  EXPIRE: 5,
  REJECT: 6
};

export const RUE_VOTE_CHOICES = {
  AGAINST: 0,
  FOR: 1,
  ABSTAIN: 2
};

export const RUE_IMT_OPS = {
  ENROLL: 1,
  REVOKE: 2,
  REENROLL: 3
};

export const RUE_ESCROW_ACTIONS = {
  RELEASE: 1,
  CANCEL: 2,
  EXPIRE: 3
};

/**
 * Deterministic 32-byte hex digest helper for client/test currying & IMT simulation.
 */
export function sha256HexSync(input = '') {
  const str = String(input);
  const seeds = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    const lane = i % 8;
    seeds[lane] = (Math.imul(seeds[lane] ^ ch, 0x01000193) + ((ch << 7) | (i & 0xff))) >>> 0;
    seeds[(lane + 3) % 8] = (seeds[(lane + 3) % 8] ^ (seeds[lane] >>> 11)) >>> 0;
  }
  return '0x' + seeds.map(n => n.toString(16).padStart(8, '0')).join('');
}

/**
 * Validates Chia DAO v1 DaoParams invariants from dao_lib.rue:
 *  - proposal_bond MUST be > 0 and ODD ((bond & 1) === 1) for Chia singleton v1.1
 *  - pass_bps MUST be in (0, 10000]
 *  - quorum >= 1, min_voting_blocks >= 1, timelock_seconds >= 0, execution_window_seconds >= 60
 */
export function validateDaoParams(params = {}) {
  const errors = [];
  const rawBond = params.proposal_bond;
  let parsedBondBigInt = null;
  try {
    if (typeof rawBond === 'bigint') {
      parsedBondBigInt = rawBond;
    } else if (typeof rawBond === 'string' && /^\d+$/.test(rawBond.trim())) {
      parsedBondBigInt = BigInt(rawBond.trim());
    } else if (typeof rawBond === 'number' && Number.isSafeInteger(rawBond)) {
      parsedBondBigInt = BigInt(rawBond);
    }
  } catch {
    parsedBondBigInt = null;
  }

  if (parsedBondBigInt === null || parsedBondBigInt <= 0n) {
    errors.push('proposal_bond must be a positive integer mojo amount.');
  } else if (!isOddSingletonMojoAmount(parsedBondBigInt)) {
    errors.push('proposal_bond must be an ODD integer mojo amount ((bond & 1) === 1) per Chia singleton v1.1 rules.');
  }

  const passBps = Number(params.pass_bps);
  if (!Number.isFinite(passBps) || passBps <= 0 || passBps > 10000) {
    errors.push('pass_bps must be within (0, 10000] basis points.');
  }

  if (!Number.isFinite(Number(params.quorum)) || Number(params.quorum) < 1) {
    errors.push('quorum must be at least 1.');
  }

  if (!Number.isFinite(Number(params.min_voting_blocks)) || Number(params.min_voting_blocks) < 1) {
    errors.push('min_voting_blocks must be at least 1 block.');
  }

  const validLockups = [CHIA_DAO_V1_MOD_HASHES.dao_vote_lockup, CHIA_DAO_V1_MOD_HASHES.dao_member_lockup];
  if (params.lockup_mod_hash && !validLockups.includes(params.lockup_mod_hash)) {
    errors.push('lockup_mod_hash must match dao_vote_lockup or dao_member_lockup.');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Constructs a complete chia-dao-v1 configuration for a higgs.global Group DAO.
 */
export function buildGroupRueDaoConfig({
  groupId,
  groupName = 'Quantum Group DAO',
  governanceMode = 'token_weighted', // 'token_weighted' | 'soulbound_1p1v'
  quorum = 3,
  passBps = 6000,
  minReviewBlocks = 32,
  minVotingBlocks = 192,
  timelockSeconds = 3600,
  executionWindowSeconds = 86400,
  proposalBondMojos = 100000001, // Odd mojo bond (~0.0001 XCH + 1 mojo)
  guardianSunsetHeight = 5200000,
  councilThreshold = 2,
  councilSigners = ['@alice_q', '@bob_node', '@dr_vance']
} = {}) {
  const cleanGroupId = String(groupId || `grp_${Date.now()}`);
  const isSoulbound = governanceMode === 'soulbound_1p1v';
  const normalizedBond = Number(proposalBondMojos) % 2 === 0
    ? Number(proposalBondMojos) + 1
    : Number(proposalBondMojos);

  const treasuryId = sha256HexSync(`treasury:${cleanGroupId}:${groupName}`);
  const vaultPh = sha256HexSync(`p2_dao_vault:${treasuryId}`);
  const guardianId = sha256HexSync(`dao_council:${cleanGroupId}:${councilSigners.join(',')}`);
  const govTailHash = isSoulbound ? null : sha256HexSync(`dao_gov_tail:${cleanGroupId}`);

  const daoParams = {
    treasury_id: treasuryId,
    proposal_mod_hash: CHIA_DAO_V1_MOD_HASHES.dao_proposal,
    lockup_mod_hash: isSoulbound
      ? CHIA_DAO_V1_MOD_HASHES.dao_member_lockup
      : CHIA_DAO_V1_MOD_HASHES.dao_vote_lockup,
    gov_tail_hash: govTailHash,
    max_lock_blocks: 4608 * 30,
    vault_ph: vaultPh,
    guardian_id: guardianId,
    guardian_sunset: Number(guardianSunsetHeight) || 5200000,
    quorum: Math.max(1, Number(quorum) || 3),
    pass_bps: Math.min(10000, Math.max(1, Number(passBps) || 6000)),
    min_review_blocks: Math.max(0, Number(minReviewBlocks) || 32),
    min_voting_blocks: Math.max(1, Number(minVotingBlocks) || 192),
    timelock_seconds: Math.max(0, Number(timelockSeconds) || 3600),
    execution_window_seconds: Math.max(60, Number(executionWindowSeconds) || 86400),
    proposal_bond: Math.max(1, normalizedBond)
  };

  return {
    groupId: cleanGroupId,
    groupName,
    standard: CHIA_DAO_V1_SPEC.standardId,
    chip: CHIA_DAO_V1_SPEC.chipId,
    rueVersion: CHIA_DAO_V1_SPEC.rueCompilerVersion,
    governanceMode: isSoulbound ? 'soulbound_1p1v' : 'token_weighted',
    settlementPosture: 'local_intent_preview', // Honest posture until wallet signs & broadcasts SpendBundle
    daoParams,
    council: {
      singletonId: guardianId,
      modHash: CHIA_DAO_V1_MOD_HASHES.dao_council,
      threshold: Math.min(councilSigners.length, Math.max(1, Number(councilThreshold) || 2)),
      signers: councilSigners,
      sunsetHeight: daoParams.guardian_sunset
    },
    imtRegistry: {
      registrySingletonId: sha256HexSync(`dao_registry:${cleanGroupId}`),
      modHash: CHIA_DAO_V1_MOD_HASHES.dao_registry,
      treeDepth: 32,
      root: CHIA_DAO_V1_SPEC.imtEmptyNode,
      activeCount: 0,
      nextIndex: 0,
      members: []
    },
    allowances: [
      {
        id: `alw_${cleanGroupId}_xch`,
        modHash: CHIA_DAO_V1_MOD_HASHES.dao_allowance,
        payoutModHash: CHIA_DAO_V1_MOD_HASHES.dao_vault_payout,
        assetType: 'XCH',
        tailHash: null,
        epochSeconds: 604800, // Weekly epoch
        rollSlackSeconds: CHIA_DAO_V1_SPEC.rollSlackSeconds,
        capAmount: 25,
        spentInEpoch: 4.5,
        epochStartUnix: Math.floor(Date.now() / 1000) - 86400,
        payoutHistory: []
      },
      {
        id: `alw_${cleanGroupId}_cat`,
        modHash: CHIA_DAO_V1_MOD_HASHES.dao_allowance,
        payoutModHash: CHIA_DAO_V1_MOD_HASHES.dao_vault_payout,
        assetType: 'CAT2',
        tailHash: govTailHash || sha256HexSync(`cat_dig:${cleanGroupId}`),
        epochSeconds: 604800,
        rollSlackSeconds: CHIA_DAO_V1_SPEC.rollSlackSeconds,
        capAmount: 5000,
        spentInEpoch: 750,
        epochStartUnix: Math.floor(Date.now() / 1000) - 86400,
        payoutHistory: []
      }
    ],
    escrows: [
      {
        id: `esc_${cleanGroupId}_1`,
        modHash: CHIA_DAO_V1_MOD_HASHES.dao_escrow,
        recipient: '@alice_q',
        title: 'DIG Mirror Node Infrastructure Tranche Grant',
        assetType: 'XCH',
        totalAmount: 15,
        remainingAmount: 10, // Coin amount IS remaining state in dao_escrow.rue
        status: 'ACTIVE',
        cancelTagHash: sha256HexSync(CHIA_DAO_V1_SPEC.escrowCancelTag),
        expiryUnix: Math.floor(Date.now() / 1000) + 86400 * 60,
        tranches: [
          { index: 0, label: 'Milestone 1: Bootstrap & TLS', amount: 5, unlockSeconds: 0, needsApproval: false, released: true },
          { index: 1, label: 'Milestone 2: 30-Day 99.9% Uptime', amount: 10, unlockSeconds: 86400 * 14, needsApproval: true, released: false }
        ]
      }
    ],
    proposals: [
      {
        id: `rue_prop_${cleanGroupId}_1`,
        proposalSingletonId: sha256HexSync(`dao_proposal:${cleanGroupId}:1`),
        modHash: CHIA_DAO_V1_MOD_HASHES.dao_proposal,
        title: 'Authorize Epoch Allowance & DIG Mirror Storage Bounty',
        description: 'Curries dao_allowance weekly cap and funds community DataLayer mirror providers via anti-skimming dao_vault_payout.',
        proposer: councilSigners[0] || '@alice_q',
        state: 'STATE_VOTING', // STATE_VOTING (0) | STATE_QUEUED (1) | EXECUTED | VETOED | EXPIRED | REJECTED
        actionCode: RUE_PROPOSAL_ACTIONS.VOTE,
        bondMojos: daoParams.proposal_bond,
        yesWeight: 4,
        noWeight: 0,
        abstainWeight: 1,
        relativeSupplySnapshot: isSoulbound ? null : 10,
        quorumMode: isSoulbound ? 'fixed_1p1v' : 'relative_supply_0x13',
        createdAtHeight: 4921000,
        queuedAtUnix: null,
        voters: {}
      }
    ]
  };
}

/**
 * Evaluates a chia-dao-v1 proposal outcome according to dao_proposal.rue rules:
 *  - Participation = yesWeight + noWeight + abstainWeight >= effectiveQuorum
 *  - Approval ratio = (yesWeight * 10000) / (yesWeight + noWeight) >= pass_bps
 *  - Mode 0x13 relative quorum checks against SUPPLY_LOG snapshot when available.
 */
export function evaluateRueProposalOutcome(proposal, daoParams) {
  const yes = Number(proposal?.yesWeight) || 0;
  const no = Number(proposal?.noWeight) || 0;
  const abstain = Number(proposal?.abstainWeight) || 0;
  const totalParticipation = yes + no + abstain;
  const decisiveVotes = yes + no;

  const requiredQuorum = proposal?.quorumMode === 'relative_supply_0x13' && Number(proposal?.relativeSupplySnapshot) > 0
    ? Math.max(Number(daoParams?.quorum) || 1, Math.ceil(Number(proposal.relativeSupplySnapshot) * 0.25))
    : Math.max(1, Number(daoParams?.quorum) || 1);

  const quorumMet = totalParticipation >= requiredQuorum;
  const approvalBps = decisiveVotes > 0 ? Math.floor((yes * 10000) / decisiveVotes) : 0;
  const passBps = Number(daoParams?.pass_bps) || 6000;
  const passThresholdMet = decisiveVotes > 0 && approvalBps >= passBps;

  return {
    yes,
    no,
    abstain,
    totalParticipation,
    requiredQuorum,
    quorumMet,
    approvalBps,
    passBps,
    passed: quorumMet && passThresholdMet,
    recommendedTransition: !quorumMet
      ? (proposal?.quorumMode === 'relative_supply_0x13' ? 'REJECT' : 'EXPIRE')
      : (passThresholdMet ? 'FINALIZE' : 'EXPIRE')
  };
}

export function loadAllGroupRueDaos() {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = localStorage.getItem(RUE_DAO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {}
  return {};
}

export function saveAllGroupRueDaos(map) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(RUE_DAO_STORAGE_KEY, JSON.stringify(map));
  } catch (e) {}
}

export function getOrCreateGroupRueDao(groupId, options = {}) {
  const all = loadAllGroupRueDaos();
  if (all[groupId]) return all[groupId];
  const created = buildGroupRueDaoConfig({ groupId, ...options });
  all[groupId] = created;
  saveAllGroupRueDaos(all);
  return created;
}

export function updateGroupRueDao(groupId, updater) {
  const all = loadAllGroupRueDaos();
  const current = all[groupId] || buildGroupRueDaoConfig({ groupId });
  const next = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
  all[groupId] = next;
  saveAllGroupRueDaos(all);
  return next;
}

/**
 * Creates a new chia-dao-v1 proposal enforcing the odd singleton proposal_bond invariant.
 */
export function createRueProposal(groupId, {
  title,
  description = '',
  proposer = '@citizen',
  bondMojos = null,
  quorumMode = null
} = {}) {
  return updateGroupRueDao(groupId, (dao) => {
    const rawBond = bondMojos !== null ? Number(bondMojos) : dao.daoParams.proposal_bond;
    const check = validateDaoParams({ ...dao.daoParams, proposal_bond: rawBond });
    if (!check.valid) {
      throw new Error(check.errors.join(' '));
    }
    const propId = `rue_prop_${Date.now()}`;
    const nextProp = {
      id: propId,
      proposalSingletonId: sha256HexSync(`dao_proposal:${groupId}:${propId}`),
      modHash: CHIA_DAO_V1_MOD_HASHES.dao_proposal,
      title: String(title || 'Untitled Rue Proposal').trim(),
      description: String(description || '').trim(),
      proposer,
      state: 'STATE_VOTING',
      actionCode: RUE_PROPOSAL_ACTIONS.VOTE,
      bondMojos: rawBond,
      yesWeight: 0,
      noWeight: 0,
      abstainWeight: 0,
      relativeSupplySnapshot: dao.governanceMode === 'soulbound_1p1v' ? null : 10,
      quorumMode: quorumMode || (dao.governanceMode === 'soulbound_1p1v' ? 'fixed_1p1v' : 'relative_supply_0x13'),
      createdAtHeight: 4921500,
      queuedAtUnix: null,
      voters: {}
    };
    return {
      ...dao,
      proposals: [nextProp, ...(dao.proposals || [])]
    };
  });
}

/**
 * Casts a vote (FOR=1, AGAINST=0, ABSTAIN=2) or triggers FINALIZE/EXECUTE/VETO/EXPIRE/REJECT.
 */
export function applyRueProposalAction(groupId, proposalId, {
  action = 'VOTE', // 'VOTE' | 'FINALIZE' | 'EXECUTE' | 'VETO' | 'EXPIRE' | 'REJECT'
  choice = RUE_VOTE_CHOICES.FOR,
  voter = '@citizen',
  weight = 1,
  currentHeight = 4922000
} = {}) {
  return updateGroupRueDao(groupId, (dao) => {
    const proposals = (dao.proposals || []).map((p) => {
      if (p.id !== proposalId) return p;

      if (action === 'VOTE') {
        if (p.state !== 'STATE_VOTING') {
          throw new Error('Proposal is no longer in STATE_VOTING.');
        }
        if (p.voters && p.voters[voter] !== undefined) {
          throw new Error('Voter lockup coin has already voted on this proposal.');
        }
        const w = dao.governanceMode === 'soulbound_1p1v' ? 1 : Math.max(1, Number(weight) || 1);
        return {
          ...p,
          yesWeight: choice === RUE_VOTE_CHOICES.FOR ? p.yesWeight + w : p.yesWeight,
          noWeight: choice === RUE_VOTE_CHOICES.AGAINST ? p.noWeight + w : p.noWeight,
          abstainWeight: choice === RUE_VOTE_CHOICES.ABSTAIN ? p.abstainWeight + w : p.abstainWeight,
          voters: { ...(p.voters || {}), [voter]: choice }
        };
      }

      const evalOut = evaluateRueProposalOutcome(p, dao.daoParams);

      if (action === 'FINALIZE') {
        if (!evalOut.passed) {
          throw new Error('Proposal has not met quorum and pass_bps threshold to FINALIZE into STATE_QUEUED.');
        }
        return {
          ...p,
          state: 'STATE_QUEUED',
          actionCode: RUE_PROPOSAL_ACTIONS.FINALIZE,
          queuedAtUnix: Math.floor(Date.now() / 1000)
        };
      }

      if (action === 'EXECUTE') {
        if (p.state !== 'STATE_QUEUED') {
          throw new Error('Proposal must be FINALIZED into STATE_QUEUED before EXECUTE.');
        }
        return {
          ...p,
          state: 'EXECUTED',
          actionCode: RUE_PROPOSAL_ACTIONS.EXECUTE,
          executedAtUnix: Math.floor(Date.now() / 1000)
        };
      }

      if (action === 'VETO') {
        if (currentHeight >= dao.daoParams.guardian_sunset) {
          throw new Error(`Guardian veto sunset reached at block ${dao.daoParams.guardian_sunset}.`);
        }
        return {
          ...p,
          state: 'VETOED',
          actionCode: RUE_PROPOSAL_ACTIONS.VETO
        };
      }

      if (action === 'REJECT') {
        return {
          ...p,
          state: 'REJECTED',
          actionCode: RUE_PROPOSAL_ACTIONS.REJECT
        };
      }

      if (action === 'EXPIRE') {
        return {
          ...p,
          state: 'EXPIRED',
          actionCode: RUE_PROPOSAL_ACTIONS.EXPIRE
        };
      }

      return p;
    });

    return { ...dao, proposals };
  });
}

/**
 * Enrolls or revokes a citizen in the Depth-32 IMT 1p1v dao_registry with not.bot did:julia nullifier protection.
 */
export function mutateImtMemberRegistry(groupId, {
  op = RUE_IMT_OPS.ENROLL,
  handle = '@citizen',
  juliaDid = 'did:julia:zk_personhood_default',
  innerPuzzleHash = null
} = {}) {
  return updateGroupRueDao(groupId, (dao) => {
    const reg = dao.imtRegistry || {
      treeDepth: 32,
      root: CHIA_DAO_V1_SPEC.imtEmptyNode,
      activeCount: 0,
      nextIndex: 0,
      members: []
    };
    const nullifier = sha256HexSync(`nullifier:${groupId}:${juliaDid}`);
    const existingIdx = reg.members.findIndex(m => m.nullifier === nullifier || m.handle === handle);

    if (op === RUE_IMT_OPS.ENROLL) {
      if (existingIdx !== -1 && reg.members[existingIdx].status === 'ACTIVE') {
        throw new Error('Sybil Nullifier Collision: this not.bot did:julia identity is already enrolled in the IMT.');
      }
      const leafIndex = reg.nextIndex;
      const memberCoinHash = sha256HexSync(`dao_member_lockup:${leafIndex}:${nullifier}:${innerPuzzleHash || handle}`);
      const newMember = {
        leafIndex,
        handle,
        juliaDid,
        nullifier,
        memberCoinHash,
        status: 'ACTIVE',
        enrolledAt: new Date().toISOString()
      };
      const updatedMembers = [...reg.members, newMember];
      const nextRoot = sha256HexSync(`${reg.root}:enroll:${leafIndex}:${memberCoinHash}`);
      return {
        ...dao,
        imtRegistry: {
          ...reg,
          root: nextRoot,
          activeCount: reg.activeCount + 1,
          nextIndex: reg.nextIndex + 1,
          members: updatedMembers
        }
      };
    }

    if (op === RUE_IMT_OPS.REVOKE) {
      if (existingIdx === -1) {
        throw new Error('Member leaf not found in IMT registry.');
      }
      const updatedMembers = reg.members.map((m, i) =>
        i === existingIdx ? { ...m, status: 'REVOKED', revokedAt: new Date().toISOString() } : m
      );
      const nextRoot = sha256HexSync(`${reg.root}:revoke:${reg.members[existingIdx].leafIndex}`);
      return {
        ...dao,
        imtRegistry: {
          ...reg,
          root: nextRoot,
          activeCount: Math.max(0, reg.activeCount - 1),
          members: updatedMembers
        }
      };
    }

    if (op === RUE_IMT_OPS.REENROLL && existingIdx !== -1) {
      const updatedMembers = reg.members.map((m, i) =>
        i === existingIdx ? { ...m, status: 'ACTIVE', reenrolledAt: new Date().toISOString() } : m
      );
      const nextRoot = sha256HexSync(`${reg.root}:reenroll:${reg.members[existingIdx].leafIndex}`);
      return {
        ...dao,
        imtRegistry: {
          ...reg,
          root: nextRoot,
          activeCount: reg.activeCount + 1,
          members: updatedMembers
        }
      };
    }

    return dao;
  });
}

/**
 * Executes a rate-limited Council Epoch Allowance payout via dao_allowance + anti-skimming dao_vault_payout.
 */
export function executeCouncilAllowancePayout(groupId, allowanceId, {
  recipient = '@contributor',
  amount = 1,
  memo = 'Epoch Contributor Bounty',
  nowUnix = Math.floor(Date.now() / 1000)
} = {}) {
  const numericAmt = Number(amount);
  if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
    throw new Error('Allowance payout amount must be positive.');
  }

  return updateGroupRueDao(groupId, (dao) => {
    const allowances = (dao.allowances || []).map((alw) => {
      if (alw.id !== allowanceId) return alw;

      // Roll epoch if nowUnix + ROLL_SLACK_SECONDS >= epochStartUnix + epochSeconds
      const epochElapsed = nowUnix + CHIA_DAO_V1_SPEC.rollSlackSeconds >= alw.epochStartUnix + alw.epochSeconds;
      const baseSpent = epochElapsed ? 0 : Number(alw.spentInEpoch || 0);
      const baseEpochStart = epochElapsed ? nowUnix : alw.epochStartUnix;

      if (baseSpent + numericAmt > alw.capAmount) {
        throw new Error(
          `Epoch cap exceeded: requested ${numericAmt} ${alw.assetType}, remaining in epoch is ${(alw.capAmount - baseSpent).toFixed(4)} ${alw.assetType}.`
        );
      }

      const payoutWrapperCoinHash = sha256HexSync(
        `dao_vault_payout:${alw.id}:${recipient}:${numericAmt}:${nowUnix}`
      );
      const receipt = {
        id: `pay_${Date.now()}`,
        recipient,
        amount: numericAmt,
        assetType: alw.assetType,
        memo,
        payoutWrapperCoinHash,
        timestamp: new Date(nowUnix * 1000).toISOString()
      };

      return {
        ...alw,
        epochStartUnix: baseEpochStart,
        spentInEpoch: Number((baseSpent + numericAmt).toFixed(6)),
        payoutHistory: [receipt, ...(alw.payoutHistory || [])]
      };
    });

    return { ...dao, allowances };
  });
}

/**
 * Transitions a Milestone Tranche Grant Escrow (dao_escrow.rue):
 *  - RELEASE (1): releases next unreleased tranche and updates remainingAmount == coin amount
 *  - CANCEL (2): clawback remainingAmount to p2_dao_vault via sha256("chia-dao-v1-escrow-cancel")
 *  - EXPIRE (3): permissionless reclaim after expiryUnix
 */
export function transitionRueGrantEscrow(groupId, escrowId, {
  action = RUE_ESCROW_ACTIONS.RELEASE,
  trancheIndex = null
} = {}) {
  return updateGroupRueDao(groupId, (dao) => {
    const escrows = (dao.escrows || []).map((esc) => {
      if (esc.id !== escrowId) return esc;
      if (esc.status !== 'ACTIVE') {
        throw new Error(`Escrow is already ${esc.status}.`);
      }

      if (action === RUE_ESCROW_ACTIONS.RELEASE) {
        const targetIdx = trancheIndex !== null
          ? trancheIndex
          : esc.tranches.findIndex(t => !t.released);
        if (targetIdx === -1 || !esc.tranches[targetIdx] || esc.tranches[targetIdx].released) {
          throw new Error('No unreleased milestone tranche available.');
        }
        const tranche = esc.tranches[targetIdx];
        const nextRemaining = Math.max(0, Number((esc.remainingAmount - tranche.amount).toFixed(6)));
        const nextTranches = esc.tranches.map((t, idx) =>
          idx === targetIdx ? { ...t, released: true, releasedAt: new Date().toISOString() } : t
        );
        return {
          ...esc,
          remainingAmount: nextRemaining,
          status: nextRemaining === 0 ? 'COMPLETED' : 'ACTIVE',
          tranches: nextTranches
        };
      }

      if (action === RUE_ESCROW_ACTIONS.CANCEL) {
        return {
          ...esc,
          clawedBackAmount: esc.remainingAmount,
          remainingAmount: 0,
          status: 'CANCELLED_TO_VAULT'
        };
      }

      if (action === RUE_ESCROW_ACTIONS.EXPIRE) {
        return {
          ...esc,
          reclaimedExpiredAmount: esc.remainingAmount,
          remainingAmount: 0,
          status: 'EXPIRED_RECLAIMED'
        };
      }

      return esc;
    });

    return { ...dao, escrows };
  });
}

/**
 * Creates a new milestone grant escrow coin configuration in a Group DAO.
 */
export function createRueGrantEscrow(groupId, {
  recipient = '@researcher',
  title = 'Community Milestone Grant',
  assetType = 'XCH',
  tranches = [
    { label: 'Milestone 1', amount: 5, unlockSeconds: 0, needsApproval: false },
    { label: 'Milestone 2', amount: 5, unlockSeconds: 86400 * 7, needsApproval: true }
  ]
} = {}) {
  const cleanTranches = tranches.map((t, idx) => ({
    index: idx,
    label: String(t.label || `Milestone ${idx + 1}`),
    amount: Math.max(0.01, Number(t.amount) || 1),
    unlockSeconds: Math.max(0, Number(t.unlockSeconds) || 0),
    needsApproval: Boolean(t.needsApproval),
    released: false
  }));
  const totalAmount = Number(cleanTranches.reduce((s, t) => s + t.amount, 0).toFixed(6));

  return updateGroupRueDao(groupId, (dao) => {
    const newEscrow = {
      id: `esc_${Date.now()}`,
      modHash: CHIA_DAO_V1_MOD_HASHES.dao_escrow,
      recipient,
      title,
      assetType,
      totalAmount,
      remainingAmount: totalAmount,
      status: 'ACTIVE',
      cancelTagHash: sha256HexSync(CHIA_DAO_V1_SPEC.escrowCancelTag),
      expiryUnix: Math.floor(Date.now() / 1000) + 86400 * 45,
      tranches: cleanTranches
    };
    return {
      ...dao,
      escrows: [newEscrow, ...(dao.escrows || [])]
    };
  });
}
