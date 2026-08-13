import React, { useState } from 'react';
import { Server, Activity, Plus, RefreshCw, ShieldCheck, Globe, Wifi } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';

export default function DigMirrorsInspector() {
  const { dataStores } = useWallet();
  const [isPinging, setIsPinging] = useState(false);
  const [newIp, setNewIp] = useState('');
  const [newRegion, setNewRegion] = useState('');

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
                  {node.status}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
