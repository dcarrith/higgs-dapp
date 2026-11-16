import { useState, useEffect } from 'react';
import { ShieldCheck, Users, Coins, Layers, FileCode, Plus, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { formatDisplayHandle } from '../../services/xcHandleService';
import { formatMerkleRoot } from '../../utils/urlUtils';
import { isOddSingletonMojoAmount } from '../../constants/chiaConstants';
import {
  CHIA_DAO_V1_SPEC,
  CHIA_DAO_V1_PUZZLE_CATALOG,
  RUE_VOTE_CHOICES,
  RUE_IMT_OPS,
  RUE_ESCROW_ACTIONS,
  getOrCreateGroupRueDao,
  updateGroupRueDao,
  createRueProposal,
  applyRueProposalAction,
  evaluateRueProposalOutcome,
  mutateImtMemberRegistry,
  executeCouncilAllowancePayout,
  transitionRueGrantEscrow,
  createRueGrantEscrow
} from '../../services/rueDaoService';

const SUB_TABS = [
  { id: 'proposals', label: 'Rue Proposals' },
  { id: 'registry', label: '1p1v IMT Registry' },
  { id: 'allowances', label: 'Epoch Allowances' },
  { id: 'escrows', label: 'Grant Escrows' },
  { id: 'manifest', label: '12-Puzzle Manifest' }
];

export default function RueGroupDaoPanel({ group }) {
  const { address, profile, notBotIdentity } = useWallet();
  const citizenHandle = formatDisplayHandle(address, profile?.username) || '@citizen';
  const defaultJuliaDid = notBotIdentity?.did || `did:julia:zk_${citizenHandle.replace(/^@/, '')}`;

  const groupId = group?.id || 'grp_higgs_official';
  const groupName = group?.name || 'Higgs Group DAO';

  const [dao, setDao] = useState(() =>
    getOrCreateGroupRueDao(groupId, {
      groupName,
      governanceMode: group?.rueGovernanceMode || 'token_weighted'
    })
  );
  const [subTab, setSubTab] = useState('proposals');
  const [feedback, setFeedback] = useState(null);

  // Proposal form
  const [propTitle, setPropTitle] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [propBond, setPropBond] = useState(String(dao?.daoParams?.proposal_bond || 100000001));

  // IMT Member form
  const [memberHandle, setMemberHandle] = useState(citizenHandle);
  const [memberJuliaDid, setMemberJuliaDid] = useState(defaultJuliaDid);

  // Allowance payout form
  const [payoutRecipient, setPayoutRecipient] = useState('@bob_node');
  const [payoutAmount, setPayoutAmount] = useState('1.5');
  const [payoutMemo, setPayoutMemo] = useState('DIG Mirror Epoch Maintenance');

  // Escrow creation form
  const [escrowRecipient, setEscrowRecipient] = useState('@dr_vance');
  const [escrowTitle, setEscrowTitle] = useState('PoS2 Telemetry Verification Grant');
  const [escrowTranche1, setEscrowTranche1] = useState('4');
  const [escrowTranche2, setEscrowTranche2] = useState('6');

  useEffect(() => {
    const loaded = getOrCreateGroupRueDao(groupId, {
      groupName,
      governanceMode: group?.rueGovernanceMode || 'token_weighted'
    });
    setDao(loaded);
    setPropBond(String(loaded.daoParams.proposal_bond));
  }, [groupId, groupName, group?.rueGovernanceMode]);

  const handleTabKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const idx = SUB_TABS.findIndex(t => t.id === subTab);
    const nextIdx = e.key === 'ArrowRight'
      ? (idx + 1) % SUB_TABS.length
      : (idx - 1 + SUB_TABS.length) % SUB_TABS.length;
    setSubTab(SUB_TABS[nextIdx].id);
  };

  const handleToggleGovMode = (mode) => {
    const next = updateGroupRueDao(groupId, (curr) => ({
      ...curr,
      governanceMode: mode,
      daoParams: {
        ...curr.daoParams,
        lockup_mod_hash:
          mode === 'soulbound_1p1v'
            ? CHIA_DAO_V1_PUZZLE_CATALOG.find(p => p.name === 'dao_member_lockup').modHash
            : CHIA_DAO_V1_PUZZLE_CATALOG.find(p => p.name === 'dao_vote_lockup').modHash
      }
    }));
    setDao(next);
    setFeedback({ type: 'ok', text: `Switched lockup_mod_hash to ${mode === 'soulbound_1p1v' ? 'dao_member_lockup (1p1v Soulbound)' : 'dao_vote_lockup (Token-Weighted)'}.` });
  };

  const handleCreateProposal = (e) => {
    e.preventDefault();
    try {
      const updated = createRueProposal(groupId, {
        title: propTitle,
        description: propDesc,
        proposer: citizenHandle,
        bondMojos: Number(propBond)
      });
      setDao(updated);
      setPropTitle('');
      setPropDesc('');
      setFeedback({ type: 'ok', text: 'Created chia-dao-v1 singleton proposal intent (odd mojo bond verified).' });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleProposalAction = (proposalId, action, choice = RUE_VOTE_CHOICES.FOR) => {
    try {
      const updated = applyRueProposalAction(groupId, proposalId, {
        action,
        choice,
        voter: citizenHandle,
        weight: dao.governanceMode === 'soulbound_1p1v' ? 1 : 3
      });
      setDao(updated);
      setFeedback({ type: 'ok', text: `Applied Rue proposal action: ${action}.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleImtOp = (op, targetHandle = memberHandle, targetDid = memberJuliaDid) => {
    try {
      const updated = mutateImtMemberRegistry(groupId, {
        op,
        handle: targetHandle,
        juliaDid: targetDid
      });
      setDao(updated);
      setFeedback({ type: 'ok', text: `Updated Depth-32 IMT dao_registry root (${formatMerkleRoot(updated.imtRegistry.root)}).` });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleAllowancePayout = (allowanceId) => {
    try {
      const updated = executeCouncilAllowancePayout(groupId, allowanceId, {
        recipient: payoutRecipient,
        amount: Number(payoutAmount),
        memo: payoutMemo
      });
      setDao(updated);
      setFeedback({ type: 'ok', text: `Dispatched anti-skimming dao_vault_payout wrapper for ${payoutAmount} to ${payoutRecipient}.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleCreateEscrow = (e) => {
    e.preventDefault();
    try {
      const updated = createRueGrantEscrow(groupId, {
        recipient: escrowRecipient,
        title: escrowTitle,
        assetType: 'XCH',
        tranches: [
          { label: 'Milestone 1: Initial Deliverable', amount: Number(escrowTranche1) || 4, unlockSeconds: 0, needsApproval: false },
          { label: 'Milestone 2: Final Verification', amount: Number(escrowTranche2) || 6, unlockSeconds: 86400 * 7, needsApproval: true }
        ]
      });
      setDao(updated);
      setFeedback({ type: 'ok', text: 'Created dao_escrow milestone tranche coin configuration.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleEscrowAction = (escrowId, action) => {
    try {
      const updated = transitionRueGrantEscrow(groupId, escrowId, { action });
      setDao(updated);
      setFeedback({ type: 'ok', text: 'Updated dao_escrow state (coin amount == remaining invariant preserved).' });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  return (
    <div className="holographic-panel p-6 rounded-3xl border border-cyan-500/40 space-y-5 font-mono text-xs">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-cyan-500/20">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-extrabold text-white font-sans">
              Chia DAO v1 Standard (Rue v{CHIA_DAO_V1_SPEC.rueCompilerVersion} • 12-Puzzle Suite)
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-300 text-[10px]">
              {CHIA_DAO_V1_SPEC.chipId}
            </span>
            <span
              title="Chia-for-Agents Governance Guardrail: Singleton v1.1 odd-mojo bond verified via BigInt; wait >=6 blocks (~2m) for ordinary actions and >=192 blocks (~1h) for high-value treasury execution."
              className="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px]"
            >
              {isOddSingletonMojoAmount(dao.daoParams.proposal_bond) ? 'Odd-Mojo Bond ✓' : 'Check Bond Parity'} • 192-Blk Treasury Finality
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 font-sans">
            Treasury Singleton:{' '}
            <span title={dao.daoParams.treasury_id} className="font-mono text-cyan-300">
              {formatMerkleRoot(dao.daoParams.treasury_id)}
            </span>{' '}
            • Vault PH:{' '}
            <span title={dao.daoParams.vault_ph} className="font-mono text-violet-300">
              {formatMerkleRoot(dao.daoParams.vault_ph)}
            </span>{' '}
            • Posture: Local Spend Intent Preview
          </p>
        </div>

        {/* Dual Governance Mode Selector */}
        <div className="flex items-center gap-1.5 bg-black/60 p-1 rounded-xl border border-cyan-500/30 shrink-0">
          <button
            type="button"
            onClick={() => handleToggleGovMode('token_weighted')}
            className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
              dao.governanceMode === 'token_weighted'
                ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Token-Weighted (dao_vote_lockup)
          </button>
          <button
            type="button"
            onClick={() => handleToggleGovMode('soulbound_1p1v')}
            className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
              dao.governanceMode === 'soulbound_1p1v'
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            1p1v Soulbound (dao_member_lockup)
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl flex items-center gap-2 text-xs ${
            feedback.type === 'err'
              ? 'bg-rose-950/70 border border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-200'
          }`}
        >
          {feedback.type === 'err' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Accessible Single-Row Tablist (`tabs` guide compliant) */}
      <div
        role="tablist"
        aria-label="Chia DAO v1 governance modules"
        onKeyDown={handleTabKeyDown}
        className="flex overflow-x-auto border-b border-cyan-500/20"
      >
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`rue-dao-tab-${t.id}`}
            aria-selected={subTab === t.id}
            tabIndex={subTab === t.id ? 0 : -1}
            onClick={() => setSubTab(t.id)}
            className={`flex-none px-4 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
              subTab === t.id
                ? 'text-cyan-300 border-b-2 border-cyan-400'
                : 'text-slate-400 hover:text-white border-b-2 border-transparent'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* PANEL 1: RUE PROPOSALS */}
      <div role="tabpanel" aria-labelledby="rue-dao-tab-proposals" hidden={subTab !== 'proposals'}>
        <div className="pt-3 space-y-4">
          <form onSubmit={handleCreateProposal} className="p-4 rounded-2xl bg-black/50 border border-cyan-500/20 space-y-3">
            <div className="font-bold text-cyan-300 text-xs">
              Create Singleton Proposal (dao_proposal.rue • Odd Mojo Bond Required)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Rue Singleton Motion Headline..."
                value={propTitle}
                onChange={(e) => setPropTitle(e.target.value)}
                className="sm:col-span-2 bg-slate-950 border border-cyan-500/30 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                step="2"
                value={propBond}
                onChange={(e) => setPropBond(e.target.value)}
                aria-label="Odd singleton proposal bond in mojos"
                title="proposal_bond in mojos (must be ODD for Chia singleton v1.1)"
                className="bg-slate-950 border border-cyan-500/30 rounded-xl px-3 py-2 text-xs text-amber-300"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Vault spend conditions / governance rationale..."
              value={propDesc}
              onChange={(e) => setPropDesc(e.target.value)}
              className="w-full bg-slate-950 border border-cyan-500/30 rounded-xl px-3 py-2 text-xs text-white font-sans"
            />
            <button
              type="submit"
              disabled={!propTitle.trim()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white font-bold text-xs disabled:opacity-40 cursor-pointer"
            >
              Launch Rue Proposal Singleton
            </button>
          </form>

          <div className="space-y-3">
            {(dao.proposals || []).map((p) => {
              const evalOut = evaluateRueProposalOutcome(p, dao.daoParams);
              return (
                <div key={p.id} className="p-4 rounded-2xl bg-black/60 border border-cyan-500/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-white text-sm font-sans">{p.title}</h4>
                      <span className="text-[10px] text-slate-400" title={p.proposalSingletonId}>
                        Singleton: {formatMerkleRoot(p.proposalSingletonId)} • Bond: {p.bondMojos} mojos (odd) • Quorum Mode: {p.quorumMode}
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-300 text-[10px] font-bold">
                      {p.state}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 font-sans">{p.description}</p>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="p-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300">
                      FOR (1): <strong>{p.yesWeight}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300">
                      AGAINST (0): <strong>{p.noWeight}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-700 text-slate-300">
                      ABSTAIN (2): <strong>{p.abstainWeight}</strong>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Participation: {evalOut.totalParticipation}/{evalOut.requiredQuorum} • Approval: {(evalOut.approvalBps / 100).toFixed(1)}% (Pass: {(evalOut.passBps / 100).toFixed(1)}%)
                    </span>
                    <span className={evalOut.passed ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                      Next Rue Action: {evalOut.recommendedTransition}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {p.state === 'STATE_VOTING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleProposalAction(p.id, 'VOTE', RUE_VOTE_CHOICES.FOR)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                        >
                          Vote FOR
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProposalAction(p.id, 'VOTE', RUE_VOTE_CHOICES.AGAINST)}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                        >
                          Vote AGAINST
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProposalAction(p.id, 'VOTE', RUE_VOTE_CHOICES.ABSTAIN)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                        >
                          ABSTAIN
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProposalAction(p.id, 'FINALIZE')}
                          className="px-3 py-1.5 rounded-xl bg-cyan-950 border border-cyan-400 text-cyan-200 font-bold cursor-pointer"
                        >
                          2: FINALIZE
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProposalAction(p.id, 'VETO')}
                          className="px-3 py-1.5 rounded-xl bg-amber-950 border border-amber-500/50 text-amber-300 font-bold cursor-pointer"
                        >
                          4: Council VETO
                        </button>
                      </>
                    )}
                    {p.state === 'STATE_QUEUED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleProposalAction(p.id, 'EXECUTE')}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                        >
                          3: EXECUTE Spend
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProposalAction(p.id, 'VETO')}
                          className="px-3 py-1.5 rounded-xl bg-amber-950 border border-amber-500/50 text-amber-300 font-bold cursor-pointer"
                        >
                          4: Guardian VETO
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PANEL 2: DEPTH-32 IMT 1P1V REGISTRY */}
      <div role="tabpanel" aria-labelledby="rue-dao-tab-registry" hidden={subTab !== 'registry'}>
        <div className="pt-3 space-y-4">
          <div className="p-4 rounded-2xl bg-black/50 border border-emerald-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                dao_registry.rue — Depth-32 Incremental Merkle Tree (not.bot did:julia Sybil Nullifiers)
              </div>
              <span title={dao.imtRegistry?.root} className="text-[11px] text-cyan-300">
                IMT Root: {formatMerkleRoot(dao.imtRegistry?.root)} • Active Leaves: {dao.imtRegistry?.activeCount || 0}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={memberHandle}
                onChange={(e) => setMemberHandle(e.target.value)}
                placeholder="@handle"
                className="bg-slate-950 border border-emerald-500/30 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                value={memberJuliaDid}
                onChange={(e) => setMemberJuliaDid(e.target.value)}
                placeholder="did:julia:zk_..."
                className="bg-slate-950 border border-emerald-500/30 rounded-xl px-3 py-2 text-emerald-300"
              />
              <button
                type="button"
                onClick={() => handleImtOp(RUE_IMT_OPS.ENROLL)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                OP_ENROLL (1p1v Leaf)
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {(dao.imtRegistry?.members || []).length === 0 ? (
              <div className="p-4 rounded-2xl bg-black/40 border border-slate-800 text-slate-400 text-center">
                IMT initialized at canonical IMT_EMPTY_NODE ({formatMerkleRoot(CHIA_DAO_V1_SPEC.imtEmptyNode)}). Enroll a verified not.bot citizen above.
              </div>
            ) : (
              dao.imtRegistry.members.map((m) => (
                <div key={m.leafIndex} className="p-3 rounded-xl bg-black/60 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-white">Leaf #{m.leafIndex}: {m.handle}</span>
                    <span className="ml-2 text-[10px] text-emerald-300" title={m.nullifier}>
                      Nullifier: {formatMerkleRoot(m.nullifier)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-[10px] text-cyan-300">{m.status}</span>
                    {m.status === 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() => handleImtOp(RUE_IMT_OPS.REVOKE, m.handle, m.juliaDid)}
                        className="px-2.5 py-1 rounded-lg bg-rose-950 border border-rose-500/40 text-rose-300 text-[10px] font-bold cursor-pointer"
                      >
                        OP_REVOKE
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleImtOp(RUE_IMT_OPS.REENROLL, m.handle, m.juliaDid)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold cursor-pointer"
                      >
                        OP_REENROLL
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* PANEL 3: EPOCH ALLOWANCES */}
      <div role="tabpanel" aria-labelledby="rue-dao-tab-allowances" hidden={subTab !== 'allowances'}>
        <div className="pt-3 space-y-4">
          <div className="p-4 rounded-2xl bg-black/50 border border-violet-500/30 space-y-2.5">
            <div className="font-bold text-violet-300 flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              dao_allowance.rue + dao_vault_payout.rue (600s Epoch Roll Slack • Anti-Skimming Payout)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={payoutRecipient}
                onChange={(e) => setPayoutRecipient(e.target.value)}
                placeholder="@recipient"
                className="bg-slate-950 border border-violet-500/30 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="number"
                step="0.1"
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                placeholder="Amount"
                className="bg-slate-950 border border-violet-500/30 rounded-xl px-3 py-2 text-amber-300"
              />
              <input
                type="text"
                value={payoutMemo}
                onChange={(e) => setPayoutMemo(e.target.value)}
                placeholder="Memo"
                className="bg-slate-950 border border-violet-500/30 rounded-xl px-3 py-2 text-slate-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(dao.allowances || []).map((alw) => {
              const pct = Math.min(100, Math.round((alw.spentInEpoch / alw.capAmount) * 100));
              return (
                <div key={alw.id} className="p-4 rounded-2xl bg-black/60 border border-violet-500/25 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{alw.assetType} Weekly Epoch Cap</span>
                    <span className="text-cyan-300">
                      {alw.spentInEpoch} / {alw.capAmount} {alw.assetType}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-cyan-400 to-violet-500" style={{ width: `${pct}%` }} />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAllowancePayout(alw.id)}
                    className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold cursor-pointer"
                  >
                    Disburse via dao_vault_payout
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PANEL 4: MILESTONE GRANT ESCROWS */}
      <div role="tabpanel" aria-labelledby="rue-dao-tab-escrows" hidden={subTab !== 'escrows'}>
        <div className="pt-3 space-y-4">
          <form onSubmit={handleCreateEscrow} className="p-4 rounded-2xl bg-black/50 border border-amber-500/30 space-y-3">
            <div className="font-bold text-amber-300 flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              dao_escrow.rue — Milestone Tranche Grant (Coin Amount == Remaining State)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={escrowRecipient}
                onChange={(e) => setEscrowRecipient(e.target.value)}
                placeholder="@recipient"
                className="bg-slate-950 border border-amber-500/30 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                value={escrowTitle}
                onChange={(e) => setEscrowTitle(e.target.value)}
                placeholder="Grant Title"
                className="bg-slate-950 border border-amber-500/30 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="number"
                value={escrowTranche1}
                onChange={(e) => setEscrowTranche1(e.target.value)}
                aria-label="Milestone 1 XCH"
                className="bg-slate-950 border border-amber-500/30 rounded-xl px-3 py-2 text-amber-300"
              />
              <input
                type="number"
                value={escrowTranche2}
                onChange={(e) => setEscrowTranche2(e.target.value)}
                aria-label="Milestone 2 XCH"
                className="bg-slate-950 border border-amber-500/30 rounded-xl px-3 py-2 text-amber-300"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
            >
              Lock Milestone Grant Escrow
            </button>
          </form>

          <div className="space-y-3">
            {(dao.escrows || []).map((esc) => (
              <div key={esc.id} className="p-4 rounded-2xl bg-black/60 border border-amber-500/25 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white font-sans">{esc.title}</div>
                    <div className="text-[10px] text-slate-400">
                      Recipient: {esc.recipient} • Remaining Coin State: <strong className="text-amber-300">{esc.remainingAmount} / {esc.totalAmount} {esc.assetType}</strong>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded bg-slate-900 text-amber-300 text-[10px] font-bold">{esc.status}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {esc.tranches.map((tr) => (
                    <div key={tr.index} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <span>{tr.label} ({tr.amount} {esc.assetType})</span>
                      <span className={tr.released ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                        {tr.released ? 'RELEASED' : 'LOCKED'}
                      </span>
                    </div>
                  ))}
                </div>

                {esc.status === 'ACTIVE' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleEscrowAction(esc.id, RUE_ESCROW_ACTIONS.RELEASE)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                    >
                      ACT_RELEASE Next Tranche
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEscrowAction(esc.id, RUE_ESCROW_ACTIONS.CANCEL)}
                      className="px-3 py-1.5 rounded-xl bg-rose-950 border border-rose-500/40 text-rose-300 font-bold cursor-pointer"
                    >
                      ACT_CANCEL (Clawback to Vault)
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* PANEL 5: 12-PUZZLE CLVM MANIFEST */}
      <div role="tabpanel" aria-labelledby="rue-dao-tab-manifest" hidden={subTab !== 'manifest'}>
        <div className="pt-3 space-y-2">
          {CHIA_DAO_V1_PUZZLE_CATALOG.map((pz) => (
            <div key={pz.name} className="p-3 rounded-xl bg-black/60 border border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                  <FileCode className="w-3.5 h-3.5" />
                  {pz.name}.rue
                </div>
                <div className="text-[11px] text-slate-400 font-sans">{pz.role}</div>
              </div>
              <span title={pz.modHash} className="px-2.5 py-1 rounded-lg bg-slate-950 border border-cyan-500/30 text-[11px] text-emerald-300 shrink-0">
                mod_hash: {formatMerkleRoot(pz.modHash, 8, 6)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
