import { useState, useEffect } from 'react';
import { Activity, TrendingUp, Users, ShieldCheck, Plus, Cpu } from 'lucide-react';
import { fetchBlockchainState } from '../services/chiaRpcService';

export default function RightSidebar({ activeTab, setActiveTab }) {
  const [activeGroupDetail, setActiveGroupDetail] = useState(null);
  const [nodeHeight, setNodeHeight] = useState(null);

  useEffect(() => {
    const handleActiveGroupDetail = (e) => {
      setActiveGroupDetail(e.detail || null);
    };

    window.addEventListener('higgs:active-group-detail', handleActiveGroupDetail);
    return () => {
      window.removeEventListener('higgs:active-group-detail', handleActiveGroupDetail);
    };
  }, []);

  // Live peak height from the real synced node (via gateway) — never a fabricated constant.
  useEffect(() => {
    let alive = true;
    fetchBlockchainState().then(s => { if (alive && s && s.success && s.height != null) setNodeHeight(s.height); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const trendingTopics = [
    '#ChiaDataLayer',
    '#QuantumLattice',
    '#ZeroEscrow',
    '#P2P_DIG',
    '#Testnet11',
    '#HIGGS_CAT'
  ];

  const popularPods = [
    { name: 'Quantum DataLayer Researchers', members: '142 members', field: 'DataLayer' },
    { name: 'Chia Escrowless NFT Guild', members: '89 members', field: 'DeFi Protocols' },
    { name: 'Astrophysics Simulation Pod', members: '64 members', field: 'Astrophysics' }
  ];

  const handleCreateGroupClick = () => {
    window.dispatchEvent(new CustomEvent('higgs:create-group'));
  };

  const handleCreateFermionClick = () => {
    window.dispatchEvent(new CustomEvent('higgs:create-fermion'));
  };

  const getPopulatedMemberCount = (group) => {
    if (!group) return 1;
    if (Array.isArray(group.members) && group.members.length > 0) return group.members.length;
    return group.membersCount || 1;
  };

  return (
    <aside className="hidden xl:flex flex-col w-72 lg:w-80 fixed top-0 bottom-0 right-0 h-screen holographic-panel z-30 p-5 pt-6 pb-6 border-l border-cyan-500/20 overflow-y-auto space-y-6">
      {/* Primary Context-Aware Action Button at Top of Right Sidebar */}
      {(activeTab === 'groups' || activeTab === 'daos') && (
        <button
          onClick={handleCreateGroupClick}
          className="w-full btn-quantum-primary py-3.5 rounded-2xl text-xs font-extrabold uppercase flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(0,255,255,0.4)] text-black shrink-0 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4 text-black" />
          Establish New Group / DAO
        </button>
      )}

      {activeTab === 'fermions' && (
        <button
          onClick={handleCreateFermionClick}
          className="w-full btn-quantum-primary py-3.5 rounded-2xl text-xs font-extrabold uppercase flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(0,255,255,0.4)] text-black shrink-0 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4 text-black" />
          Publish New Particle
        </button>
      )}

      {/* DYNAMIC SIDEBAR CONTENT: GROUP DETAIL TELEMETRY vs UNIVERSAL PROTOCOL STATUS */}
      {activeGroupDetail && (activeTab === 'groups' || activeTab === 'daos') ? (
        <div className="space-y-6 font-mono text-xs">
          {/* Matrix Telemetry Widget */}
          <div className="holographic-panel p-5 rounded-3xl border-violet-500/30 space-y-4 font-mono">
            <h3 className="text-cyan-400 font-bold text-xs uppercase tracking-widest flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <span>Matrix Telemetry</span>
              </div>
              <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-500/30 font-extrabold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                LIVE DIG NODE
              </span>
            </h3>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-black/40 p-3 rounded-2xl border border-violet-500/20 space-y-0.5">
                <p className="text-xl font-extrabold text-white font-mono">{getPopulatedMemberCount(activeGroupDetail)}</p>
                <p className="text-[10px] text-violet-300/70 uppercase tracking-wider font-bold">Researchers</p>
              </div>
              <div className="bg-black/40 p-3 rounded-2xl border border-violet-500/20 space-y-0.5">
                <p className="text-xl font-extrabold text-white font-mono">{activeGroupDetail.subscribersCount != null ? activeGroupDetail.subscribersCount : (activeGroupDetail.membersCount ? Math.floor(activeGroupDetail.membersCount * 0.3) : 1)}</p>
                <p className="text-[10px] text-violet-300/70 uppercase tracking-wider font-bold">Subscribers</p>
              </div>
              <div className="bg-black/40 p-3 rounded-2xl border border-violet-500/20 space-y-0.5">
                <p className="text-xl font-extrabold text-white font-mono">{activeGroupDetail.dataProcessed || '4.2 PB'}</p>
                <p className="text-[10px] text-violet-300/70 uppercase tracking-wider font-bold">Data Processed</p>
              </div>
              <div className="bg-black/40 p-3 rounded-2xl border border-violet-500/20 space-y-0.5">
                <p className="text-xl font-extrabold text-emerald-400 font-mono">{activeGroupDetail.syncRate || '99.9%'}</p>
                <p className="text-[10px] text-violet-300/70 uppercase tracking-wider font-bold">Sync Rate</p>
              </div>
              <div className="bg-black/40 p-3 rounded-2xl border border-violet-500/20 space-y-0.5">
                <p className="text-xl font-extrabold text-amber-300 font-mono">{(activeGroupDetail.treasuryXch || 0.0).toFixed(1)} XCH</p>
                <p className="text-[10px] text-amber-400/80 uppercase tracking-wider font-bold">Treasury Reserve</p>
              </div>
              <div className="bg-black/40 p-3 rounded-2xl border border-violet-500/20 space-y-0.5">
                <p className="text-xl font-extrabold text-cyan-300 font-mono">{activeGroupDetail.aiModerators?.length || (activeGroupDetail.aiModerator ? 1 : 1)} Active</p>
                <p className="text-[10px] text-cyan-400/80 uppercase tracking-wider font-bold">AI Moderators</p>
              </div>
            </div>

            <div className="pt-3 border-t border-violet-500/20 space-y-2 text-[11px]">
              <div className="flex items-center justify-between text-slate-300">
                <span>Store Root ID:</span>
                <span className="font-bold text-cyan-300 font-mono">{activeGroupDetail.storeId || '— (not anchored on-chain)'}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>P2P Mirror Mesh:</span>
                <span className="font-bold text-emerald-400 font-mono">3 Synced Nodes</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Avg Response Latency:</span>
                <span className="font-bold text-violet-300 font-mono">14 ms</span>
              </div>
            </div>
          </div>

          {/* Cluster Founder Profile Card */}
          <div className="holographic-panel p-5 rounded-3xl border-violet-500/30 space-y-3">
            <h3 className="text-cyan-400 font-bold text-xs uppercase tracking-widest flex items-center gap-2 font-mono">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Cluster Founder</span>
            </h3>

            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-violet-950 border-2 border-cyan-400 flex items-center justify-center text-sm font-bold text-cyan-300 overflow-hidden shrink-0 shadow-[0_0_15px_rgba(0,255,255,0.3)]">
                {activeGroupDetail.creatorAvatar ? (
                  <img alt={activeGroupDetail.creatorName} className="w-full h-full object-cover" src={activeGroupDetail.creatorAvatar} />
                ) : (
                  (activeGroupDetail.creatorName || 'QF').substring(0, 2).toUpperCase()
                )}
              </div>
              <div className="overflow-hidden min-w-0">
                <div className="text-xs font-bold text-white truncate font-sans">{activeGroupDetail.creatorName || 'Quantum Founder'}</div>
                <p className="text-[10px] text-cyan-400 font-mono truncate">{activeGroupDetail.creatorUsername || '@founder'}</p>
                {activeGroupDetail.creator && (
                  <p className="text-[9px] text-slate-400 font-mono truncate">{activeGroupDetail.creator}</p>
                )}
              </div>
            </div>
          </div>

          {/* DAO Governance Rules Summary Card */}
          {activeGroupDetail.isDao && activeGroupDetail.daoRules && (
            <div className="holographic-panel p-5 rounded-3xl border-pink-500/30 space-y-3 font-mono">
              <h3 className="text-pink-400 font-bold text-xs uppercase tracking-widest flex items-center gap-2 font-sans">
                <Cpu className="w-4 h-4 text-pink-400" />
                <span>DAO Parameters</span>
              </h3>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Timelock:</span>
                  <span className="text-white font-bold">{activeGroupDetail.daoRules.timelockBlocks} Blocks</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Pass Threshold:</span>
                  <span className="text-pink-300 font-bold">{activeGroupDetail.daoRules.passPercentage}% Quorum</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Min Proposal:</span>
                  <span className="text-cyan-300 font-bold truncate max-w-[140px]">{activeGroupDetail.daoRules.minProposalAmount}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* STANDARD GLOBAL SIDEBAR CONTENT */
        <>
          {/* Network Protocol Status Card */}
          <div className="p-4 rounded-2xl bg-black/50 border border-cyan-500/30 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-cyan-300 flex items-center gap-1.5 uppercase text-[11px]">
                <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                Protocol Status
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 text-[9px] font-bold border border-emerald-500/30">
                HEALTHY
              </span>
            </div>

            <div className="space-y-1.5 text-[11px] pt-1">
              <div className="flex justify-between">
                <span className="text-slate-400">DIG Nodes:</span>
                <span className="text-white font-bold">842 Online</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Network Latency:</span>
                <span className="text-cyan-300 font-bold">28 ms</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Block Height:</span>
                <span className="text-violet-300 font-bold">{nodeHeight != null ? `#${nodeHeight.toLocaleString()}` : '— (node offline)'}</span>
              </div>
            </div>
          </div>

          {/* Trending Quantum Topics */}
          <div className="space-y-3 font-mono">
            <h4 className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              Trending Signals
            </h4>

            <div className="flex flex-wrap gap-1.5">
              {trendingTopics.map(topic => (
                <button
                  key={topic}
                  onClick={() => setActiveTab && setActiveTab('explore')}
                  className="px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-xs font-mono text-cyan-300 hover:border-cyan-400 transition-colors cursor-pointer"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          {/* Featured Research Clusters */}
          <div className="space-y-3 font-mono">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-violet-300 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-4 h-4 text-violet-400" />
                Popular Clusters
              </h4>
              <button
                onClick={() => setActiveTab && setActiveTab('groups')}
                className="text-[10px] text-cyan-400 hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="space-y-2.5">
              {popularPods.map((pod, idx) => (
                <div
                  key={idx}
                  onClick={() => setActiveTab && setActiveTab('groups')}
                  className="p-3 rounded-2xl bg-black/40 border border-violet-500/20 hover:border-violet-400 transition-all cursor-pointer space-y-1"
                >
                  <div className="font-bold text-white text-xs font-sans">{pod.name}</div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>#{pod.field}</span>
                    <span className="text-cyan-300">{pod.members}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
