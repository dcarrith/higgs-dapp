import { useState } from 'react';
import { Users, CheckCircle2, Plus } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import RueGroupDaoPanel from './RueGroupDaoPanel';

export default function QuantumDAOs() {
  const { isConnected, balances, signMessage, connectWallet } = useWallet();
  const [proposals, setProposals] = useState([
    {
      id: 'prop_1',
      title: 'HIP-04: Allocate 5,000 HIGGS CAT Tokens to DIG Network Node Rewards',
      description: 'Incentivize community members running local DIG storage mirrors for Higgs Bosons data stores.',
      proposer: 'xch1q8x9...4g3h',
      votesFor: 14200,
      votesAgainst: 850,
      status: 'Active',
      userVoted: null
    },
    {
      id: 'prop_2',
      title: 'HIP-05: Enable Non-Custodial Chia Offer File Fee Rebates for Creators',
      description: 'Rebate on-chain transaction fees for users listing offer files on the Higgs marketplace.',
      proposer: 'xch1v7u6...9p8',
      votesFor: 9800,
      votesAgainst: 120,
      status: 'Active',
      userVoted: null
    }
  ]);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const handleVote = async (id, choice) => {
    if (!isConnected) {
      connectWallet();
      return;
    }
    // Sign vote message
    await signMessage(`Vote ${choice} on proposal ${id}`);

    setProposals(proposals.map(p => {
      if (p.id === id) {
        return {
          ...p,
          votesFor: choice === 'for' ? p.votesFor + balances.catTokens : p.votesFor,
          votesAgainst: choice === 'against' ? p.votesAgainst + balances.catTokens : p.votesAgainst,
          userVoted: choice
        };
      }
      return p;
    }));
  };

  const handleCreateProposal = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const prop = {
      id: `prop_${Date.now()}`,
      title: newTitle.trim(),
      description: newDesc.trim() || 'No description provided.',
      proposer: isConnected ? 'You' : 'Anonymous',
      votesFor: 0,
      votesAgainst: 0,
      status: 'Active',
      userVoted: null
    };
    setProposals([prop, ...proposals]);
    setNewTitle('');
    setNewDesc('');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-violet-400" />
            Quantum DAOs & Governance
          </h2>
          <p className="text-xs font-mono text-slate-400">Vote on protocol proposals with cryptographically signed CAT tokens</p>
        </div>
      </div>

      {/* Create Proposal Card */}
      <div className="holographic-panel p-5 rounded-2xl border-violet-500/30 space-y-4">
        <h3 className="text-sm font-bold text-violet-300 uppercase tracking-wider flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Submit On-Chain Governance Proposal
        </h3>

        <form onSubmit={handleCreateProposal} className="space-y-3">
          <input
            type="text"
            placeholder="Proposal Title (e.g. HIP-06 Upgrade DataLayer Schema)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="w-full bg-black/60 border border-violet-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-violet-400"
          />
          <textarea
            placeholder="Proposal details & rationale..."
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            rows={2}
            className="w-full bg-black/60 border border-violet-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-violet-400"
          />
          <button
            type="submit"
            className="btn-quantum-primary px-6 py-2.5 rounded-xl text-xs uppercase font-black cursor-pointer"
          >
            Submit Proposal
          </button>
        </form>
      </div>

      {/* Proposals List */}
      <div className="space-y-4">
        {proposals.map((prop) => (
          <div key={prop.id} className="holographic-panel-violet p-6 rounded-2xl space-y-4 border-violet-500/30">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/80 px-2.5 py-1 rounded-full border border-cyan-500/30">
                {prop.status}
              </span>
              <span className="text-[10px] font-mono text-slate-400">Proposer: {prop.proposer}</span>
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">{prop.title}</h3>
              <p className="text-xs text-slate-300">{prop.description}</p>
            </div>

            <div className="flex items-center justify-between text-xs font-mono pt-2 border-t border-violet-500/20">
              <div className="flex gap-4">
                <span className="text-emerald-400 font-bold">For: {prop.votesFor.toLocaleString()} HIGGS</span>
                <span className="text-pink-400 font-bold">Against: {prop.votesAgainst.toLocaleString()} HIGGS</span>
              </div>

              {prop.userVoted ? (
                <div className="text-cyan-300 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Voted {prop.userVoted.toUpperCase()}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleVote(prop.id, 'for')}
                    className="px-4 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-800/80 transition-colors font-bold"
                  >
                    Vote FOR
                  </button>
                  <button
                    onClick={() => handleVote(prop.id, 'against')}
                    className="px-4 py-1.5 rounded-full bg-pink-950/80 border border-pink-500/40 text-pink-300 hover:bg-pink-800/80 transition-colors font-bold"
                  >
                    Vote AGAINST
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Chia DAO v1 (Rue v0.11.0 12-Puzzle Standard) Suite */}
      <RueGroupDaoPanel group={{ id: 'grp_higgs_protocol_dao', name: 'Higgs Protocol Governance DAO' }} />
    </div>
  );
}
