import { useState } from 'react';
import { Server, Activity, Plus, ShieldCheck, Wifi, Coins, X } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { formatMerkleRoot } from '../../utils/urlUtils';
import {
  getMirrorBounties,
  createMirrorBounty,
  stopMirrorSubscription,
  getUnsubscribedMirrorIds
} from '../../services/web2ParityService';

export default function DigMirrorsInspector() {
  const { dataStores } = useWallet();
  const [isPinging, setIsPinging] = useState(false);
  const [newIp, setNewIp] = useState('');
  const [newRegion, setNewRegion] = useState('');
  const [bountyStoreId, setBountyStoreId] = useState('');
  const [bountyRewardXch, setBountyRewardXch] = useState('0.25');
  const [bounties, setBounties] = useState(() => getMirrorBounties());
  const [unsubIds, setUnsubIds] = useState(() => getUnsubscribedMirrorIds());

  const [digNodes, setDigNodes] = useState([
    { id: 'node_101', ip: '192.168.2.208:8888', location: 'North America (US-East)', latency: 24, status: 'Online', mirroredStores: 142 },
    { id: 'node_102', ip: '96.231.135.166:8889', location: 'Europe (EU-Central)', latency: 85, status: 'Online', mirroredStores: 98 },
    { id: 'node_103', ip: '172.16.42.10:8888', location: 'Asia Pacific (JP-East)', latency: 140, status: 'Online', mirroredStores: 64 }
  ]);

  const handlePingNodes = () => {
    setIsPinging(true);
    setTimeout(() => {
      setDigNodes(nodes => nodes.map(n => ({
        ...n,
        latency: Math.floor(Math.random() * 40) + 15
      })));
      setIsPinging(false);
    }, 600);
  };

  const handleAddMirror = (e) => {
    e.preventDefault();
    if (!newIp.trim()) return;
    const newNode = {
      id: `node_${Date.now()}`,
      ip: newIp.trim(),
      location: newRegion.trim() || 'Global P2P Node',
      latency: 32,
      status: 'Online',
      mirroredStores: 1
    };
    setDigNodes([newNode, ...digNodes]);
    setNewIp('');
    setNewRegion('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Server className="w-6 h-6 text-emerald-400" />
            DIG P2P Mirror Nodes Diagnostics
          </h2>
          <p className="text-xs font-mono text-slate-400">Monitor latency, node uptime & DataLayer store mirrors across the P2P CDN</p>
        </div>

        <button
          onClick={handlePingNodes}
          disabled={isPinging}
          className="btn-quantum-secondary px-5 py-2.5 rounded-full text-xs font-bold uppercase flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Activity className={`w-4 h-4 text-emerald-400 ${isPinging ? 'animate-spin' : ''}`} />
          {isPinging ? 'Pinging Nodes...' : 'Run Diagnostics Ping'}
        </button>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono">
        <div className="holographic-panel p-4 rounded-2xl border-emerald-500/20 text-center space-y-1">
          <div className="text-2xl font-extrabold text-emerald-300">842</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold">DIG Nodes Online</div>
        </div>
        <div className="holographic-panel p-4 rounded-2xl border-cyan-500/20 text-center space-y-1">
          <div className="text-2xl font-extrabold text-cyan-300">28 ms</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold">Avg Latency</div>
        </div>
        <div className="holographic-panel p-4 rounded-2xl border-violet-500/20 text-center space-y-1">
          <div className="text-2xl font-extrabold text-violet-300">100%</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold">Network Uptime</div>
        </div>
        <div className="holographic-panel p-4 rounded-2xl border-pink-500/20 text-center space-y-1">
          <div className="text-2xl font-extrabold text-pink-300">{dataStores.length}</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold">Local Datastores</div>
        </div>
      </div>

      {/* Add Mirror Node Form */}
      <div className="holographic-panel p-5 rounded-2xl border-emerald-500/30 space-y-4">
        <h3 className="text-sm font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Register New P2P DIG Mirror Node
        </h3>

        <form onSubmit={handleAddMirror} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Node Endpoint IP (e.g. 192.168.1.50:8888)"
            value={newIp}
            onChange={(e) => setNewIp(e.target.value)}
            className="bg-black/60 border border-emerald-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-400"
          />
          <input
            type="text"
            placeholder="Region / Location (e.g. US-West)"
            value={newRegion}
            onChange={(e) => setNewRegion(e.target.value)}
            className="bg-black/60 border border-emerald-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            className="btn-quantum-primary px-6 py-2.5 rounded-xl text-xs uppercase font-black"
          >
            Connect Node
          </button>
        </form>
      </div>

      {/* Nodes List */}
      <div className="space-y-4 font-mono">
        <h3 className="text-lg font-bold text-white font-sans">Active P2P Mirror Nodes ({digNodes.length})</h3>

        <div className="space-y-3">
          {digNodes.map((node) => (
            <div key={node.id} className="holographic-panel p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-emerald-500/20 hover:border-emerald-400 transition-colors text-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-500/40 flex items-center justify-center">
                  <Wifi className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <div className="font-bold text-white text-sm font-sans flex items-center gap-2">
                    {node.ip}
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-[10px] text-slate-400">{node.location}</div>
                </div>
              </div>

              <div className="flex items-center gap-6">
                <div className="text-right">
                  <div className="text-cyan-300 font-bold">{node.latency} ms</div>
                  <div className="text-[10px] text-slate-400">Ping Latency</div>
                </div>
                <div className="text-right">
                  <div className="text-violet-300 font-bold">{node.mirroredStores} Stores</div>
                  <div className="text-[10px] text-slate-400">Mirrors</div>
                </div>
                <div className="px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 font-bold text-[10px]">
                  {unsubIds.includes(node.id) ? 'Unsubscribed' : node.status}
                </div>
                {!unsubIds.includes(node.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = stopMirrorSubscription(node.id);
                      setUnsubIds(next);
                      setDigNodes(prev => prev.filter(n => n.id !== node.id));
                    }}
                    title="Unsubscribe Mirror"
                    className="px-2.5 py-1 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    Unsubscribe
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* DataLayer Mirror Bounty .offer Marketplace */}
      <div className="holographic-panel p-6 rounded-2xl border-cyan-500/30 space-y-4 font-mono text-xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white font-sans flex items-center gap-2">
              <Coins className="w-5 h-5 text-cyan-400" />
              DataLayer Mirror Storage Bounties (.offer Intents)
            </h3>
            <p className="text-[11px] text-slate-400 font-sans">
              Sponsor P2P mirror operators to pin your sovereign CHIP-0035 DataStore across geo-distributed nodes.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const targetStore = bountyStoreId.trim() || dataStores?.[0]?.storeId || '0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f';
            createMirrorBounty({
              storeId: targetStore,
              rewardXchPerEpoch: Number(bountyRewardXch) || 0.25
            });
            setBounties(getMirrorBounties());
            setBountyStoreId('');
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <input
            type="text"
            placeholder="DataStore ID (0x...)"
            value={bountyStoreId}
            onChange={(e) => setBountyStoreId(e.target.value)}
            className="bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white"
          />
          <input
            type="number"
            step="0.05"
            min="0.05"
            value={bountyRewardXch}
            onChange={(e) => setBountyRewardXch(e.target.value)}
            aria-label="Epoch reward in XCH"
            className="bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-amber-300"
          />
          <button
            type="submit"
            className="btn-quantum-primary px-6 py-2.5 rounded-xl text-xs uppercase font-black cursor-pointer"
          >
            Post Mirror Bounty (.offer)
          </button>
        </form>

        <div className="space-y-2">
          {bounties.map((b) => (
            <div key={b.id} className="p-3 rounded-xl bg-black/50 border border-cyan-500/20 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-cyan-300 font-bold" title={b.storeId}>
                  Store {formatMerkleRoot(b.storeId)}
                </span>
                <span className="ml-2 text-slate-400">Sponsor: {b.sponsor}</span>
              </div>
              <div className="text-amber-300 font-bold">
                {b.rewardXchPerEpoch} XCH / Epoch • {b.minBandwidthMbps} Mbps Min
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
