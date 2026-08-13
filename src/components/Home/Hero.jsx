import React from 'react';
import { Hexagon, Zap, Network, Shield, ArrowRight, Database, Code, CheckCircle } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';

export default function Hero({ setActiveTab }) {
  const { isConnected, connectWallet } = useWallet();

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Header */}
      <div className="relative pt-12 pb-8 text-center max-w-4xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-mono mb-2 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
          <span>Web3 Autonomous Protocol • Powered by Chia DataLayer & DIG</span>
        </div>

        <img src="/assets/higgs-logo-transparent.png" alt="HIGGS GLOBAL Logo" className="w-28 h-28 mx-auto object-contain animate-[spin_25s_linear_infinite] filter drop-shadow-[0_0_25px_rgba(0,255,255,0.8)]" />

        <h1 className="text-5xl sm:text-7xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-violet-400 leading-tight">
          HIGGS.GLOBAL
        </h1>

        <p className="text-lg sm:text-xl text-slate-300 font-mono max-w-2xl mx-auto leading-relaxed">
          Decentralized quantum social protocol & asset marketplace. Entangle with creators, issue non-custodial Chia Offer Files, and sync data via P2P DIG nodes.
        </p>

        <div className="flex flex-wrap justify-center gap-4 pt-4">
          <button
            onClick={() => setActiveTab('feed')}
            className="btn-quantum-primary px-8 py-3.5 rounded-full text-xs uppercase font-extrabold flex items-center gap-2 cursor-pointer shadow-[0_0_25px_rgba(0,255,255,0.4)]"
          >
            <Zap className="w-4 h-4 text-black" />
            Observe the Feed
          </button>

          <button
            onClick={() => setActiveTab('nfts')}
            className="btn-quantum-secondary px-8 py-3.5 rounded-full text-xs uppercase font-bold flex items-center gap-2 cursor-pointer"
          >
            Explore the Fields
            <ArrowRight className="w-4 h-4 text-cyan-400" />
          </button>
        </div>
      </div>

      {/* Protocol Live Metrics */}
      <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'DataLayer Stores', val: '1,428', detail: 'Merkle Tree Roots' },
          { label: 'DIG Peer Nodes', val: '842', detail: 'Distributed CDN' },
          { label: 'Active Offer Files', val: '312', detail: 'Zero Counterparty' },
          { label: 'Signed Bosons', val: '14.8k', detail: 'On-Chain Verifiable' }
        ].map((m, i) => (
          <div key={i} className="holographic-panel p-5 rounded-2xl border-cyan-500/20 text-center space-y-1 hover:border-cyan-400/50 transition-colors">
            <div className="text-2xl sm:text-3xl font-mono font-extrabold text-cyan-300">{m.val}</div>
            <div className="text-xs font-bold text-slate-200">{m.label}</div>
            <div className="text-[10px] text-slate-400 font-mono">{m.detail}</div>
          </div>
        ))}
      </div>

      {/* Protocol Pillars */}
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-extrabold text-white">Quantum Superposition Pillars</h2>
          <p className="text-sm font-mono text-slate-400">Pure Web3 dApp execution without central cloud servers or Kubernetes dependencies</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="holographic-panel p-6 rounded-2xl space-y-4 hover:-translate-y-1 transition-transform">
            <div className="w-12 h-12 rounded-xl bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center">
              <Zap className="w-6 h-6 text-cyan-400" />
            </div>
            <h3 className="text-xl font-bold text-white">Bosons & Particles</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Cryptographically signed short-form bosons and long-form particles emitted directly from client wallets. No central database storage required.
            </p>
          </div>

          <div className="holographic-panel-violet p-6 rounded-2xl space-y-4 hover:-translate-y-1 transition-transform">
            <div className="w-12 h-12 rounded-xl bg-violet-950/80 border border-violet-500/40 flex items-center justify-center">
              <Shield className="w-6 h-6 text-violet-400" />
            </div>
            <h3 className="text-xl font-bold text-white">Non-Custodial Offer Files</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Atomic peer-to-peer asset swaps using Chia <code className="text-cyan-300 font-mono text-xs">.offer</code> standards. Trade NFTs and CAT tokens with zero counterparty risk.
            </p>
          </div>

          <div className="holographic-panel p-6 rounded-2xl space-y-4 hover:-translate-y-1 transition-transform">
            <div className="w-12 h-12 rounded-xl bg-emerald-950/80 border border-emerald-500/40 flex items-center justify-center">
              <Database className="w-6 h-6 text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-white">DIG Decentralized Storage</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Content indices and Merkle trees synced directly across Chia DataLayer and DIG node mirrors. Instant P2P replication.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
