import React, { useState } from 'react';
import { Bell, Check, Trash2, Shield, ArrowUpRight, Database, Users, MessageSquare, X, ExternalLink, CheckCircle2, Eye, Info, Sparkles } from 'lucide-react';

export default function NotificationCenter({ setActiveTab }) {
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedNotification, setSelectedNotification] = useState(null);

  const [notifications, setNotifications] = useState([
    {
      id: 'notif_1',
      type: 'Swaps',
      title: 'Chia Offer Executed Successfully',
      message: 'Your offer for Quantum Entanglement #007 was accepted for 1.5 XCH.',
      triggerDetails: 'Atomic swap executed via Chia Testnet11 smart coin spend puzzle. 1.5 XCH deducted from wallet balance; NFT transferred to your DataLayer provenance ledger.',
      txId: '0x9a8f4e12b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8',
      blockHeight: 421980,
      sender: 'Dr. Quantum (@drquantum)',
      timestamp: '5 minutes ago',
      read: false,
      icon: ArrowUpRight,
      targetTab: 'nfts',
      actionLabel: 'Inspect Purchased NFT in Market'
    },
    {
      id: 'notif_2',
      type: 'DataLayer',
      title: 'DataLayer Merkle Store Replicated',
      message: 'Personal Feed Store was synced to 12 new DIG P2P mirror nodes.',
      triggerDetails: 'Decentralized Information Asset Infrastructure (DIG) network relay completed full Merkle tree root hash reconciliation (0x4b12...8c90) across 12 active P2P peer nodes.',
      txId: '0x5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f',
      blockHeight: 421955,
      sender: 'DIG Peer Mirror Network (https://data.higgs.global)',
      timestamp: '30 minutes ago',
      read: false,
      icon: Database,
      targetTab: 'datalayer',
      actionLabel: 'Inspect DIG DataStore State'
    },
    {
      id: 'notif_3',
      type: 'Governance',
      title: 'New DAO Proposal Open for Voting',
      message: 'HIP-04: Allocate 5,000 HIGGS CAT Tokens to DIG Network Node Rewards.',
      triggerDetails: 'Higgs Global Quantum DAO governance contract initiated proposal #HIP-04. Requires minimum quorum of 50 Quantum Members to execute on-chain treasury spend.',
      txId: '0x7c341e8f9a0b1c2d3e4f5a6b7c8d9e01a2b3c4d5',
      blockHeight: 421910,
      sender: 'Higgs DAO Founder (@DrQuantum)',
      timestamp: '2 hours ago',
      read: true,
      icon: Users,
      targetTab: 'groups',
      actionLabel: 'Vote on Governance Proposal'
    },
    {
      id: 'notif_4',
      type: 'Mentions',
      title: 'Particle Mentioned in Superposition',
      message: 'Dr. Quantum mentioned your wallet in Boson #101.',
      triggerDetails: 'Dr. Quantum tagged your handle @QuantumExplorer in research particle signal "Atomic State Synchronization across DIG Mirrors".',
      txId: '0x3b128c90a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
      blockHeight: 421840,
      sender: 'Dr. Quantum (@drquantum)',
      timestamp: '1 day ago',
      read: true,
      icon: MessageSquare,
      targetTab: 'home',
      actionLabel: 'View Particle Signal Feed'
    }
  ]);

  const handleMarkAllRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })));
  };

  const handleClearAll = () => {
    setNotifications([]);
  };

  const handleToggleRead = (id, e) => {
    e && e.stopPropagation();
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: !n.read } : n));
  };

  const handleOpenNotificationModal = (notification) => {
    // Automatically mark as read when inspecting details
    setNotifications(prev => prev.map(n => n.id === notification.id ? { ...n, read: true } : n));
    setSelectedNotification({ ...notification, read: true });
  };

  const filteredNotifications = activeFilter === 'All'
    ? notifications
    : notifications.filter(n => n.type === activeFilter);

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Bell className="w-6 h-6 text-cyan-400" />
            Web3 Notification Signals
          </h2>
          <p className="text-xs font-mono text-slate-400">Real-time alerts for DataLayer store syncs, offer file swaps & DAO votes</p>
        </div>

        <div className="flex items-center gap-2 font-mono">
          <button
            onClick={handleMarkAllRead}
            className="px-3.5 py-1.5 rounded-full bg-cyan-950/80 border border-cyan-500/30 text-xs font-mono text-cyan-300 hover:border-cyan-400 transition-colors flex items-center gap-1 font-bold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Mark All Read
          </button>

          <button
            onClick={handleClearAll}
            className="px-3.5 py-1.5 rounded-full bg-red-950/40 border border-red-500/30 text-xs font-mono text-red-300 hover:border-red-400 transition-colors flex items-center gap-1 font-bold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 font-mono text-xs">
        {['All', 'Swaps', 'DataLayer', 'Governance', 'Mentions'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveFilter(tab)}
            className={`px-4 py-1.5 rounded-full font-bold transition-all cursor-pointer ${
              activeFilter === tab
                ? 'bg-cyan-400 text-black shadow-[0_0_12px_rgba(0,255,255,0.4)]'
                : 'bg-black/40 text-slate-400 hover:text-white border border-cyan-500/20 hover:border-cyan-500/40'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="space-y-3 font-mono">
        {filteredNotifications.length === 0 ? (
          <div className="holographic-panel p-8 rounded-2xl text-center text-xs font-mono text-slate-400 space-y-2">
            <div>No notification signals found for "{activeFilter}".</div>
          </div>
        ) : (
          filteredNotifications.map((n) => {
            const IconComponent = n.icon || Bell;
            return (
              <div 
                key={n.id}
                onClick={() => handleOpenNotificationModal(n)}
                className={`holographic-panel p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-4 cursor-pointer transition-all hover:border-cyan-400 group ${
                  n.read ? 'border-violet-500/20 opacity-75' : 'border-cyan-400 shadow-[0_0_15px_rgba(0,255,255,0.15)] bg-cyan-950/20'
                }`}
              >
                <div className="flex items-start gap-3.5 flex-1 pr-2">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                    n.read ? 'bg-black/60 border border-slate-700 text-slate-400' : 'bg-cyan-950 border border-cyan-500/50 text-cyan-300 shadow-[0_0_10px_rgba(0,255,255,0.3)]'
                  }`}>
                    <IconComponent className="w-5 h-5" />
                  </div>

                  <div className="space-y-1 font-sans">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-white text-sm group-hover:text-cyan-300 transition-colors">{n.title}</h3>
                      {!n.read && (
                        <span className="px-2 py-0.2 rounded-full text-[9px] font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 uppercase font-bold">
                          UNREAD
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed font-sans">{n.message}</p>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center gap-2 pt-0.5">
                      <span>{n.timestamp}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-cyan-300 font-bold hover:underline flex items-center gap-1">
                        <Eye className="w-3 h-3 text-cyan-400" />
                        Inspect Details & Trigger →
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-black/60 border border-violet-500/30 text-cyan-300 hidden sm:inline-block">
                    {n.type}
                  </span>

                  <button
                    onClick={(e) => handleToggleRead(n.id, e)}
                    title={n.read ? 'Mark as Unread' : 'Mark as Read'}
                    className={`p-2 rounded-xl border transition-all cursor-pointer ${
                      n.read
                        ? 'bg-black/40 border-slate-700 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/40'
                        : 'bg-cyan-950/80 border-cyan-500/40 text-cyan-300 hover:bg-cyan-900 shadow-[0_0_10px_rgba(0,255,255,0.2)]'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Notification Details & Trigger Inspection Modal */}
      {selectedNotification && (
        <div className="fixed inset-0 md:left-60 lg:left-64 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto font-sans animate-fadeIn">
          <div className="holographic-panel p-6 sm:p-8 rounded-3xl border border-cyan-500/40 max-w-xl w-full space-y-6 relative shadow-[0_0_40px_rgba(0,255,255,0.3)]">
            <button
              onClick={() => setSelectedNotification(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white transition-colors p-2 rounded-full bg-black/60 border border-violet-500/30 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-cyan-950/80 border border-cyan-500/50 flex items-center justify-center text-cyan-300 shrink-0 shadow-[0_0_15px_rgba(0,255,255,0.2)]">
                {React.createElement(selectedNotification.icon || Bell, { className: 'w-6 h-6' })}
              </div>
              <div className="space-y-1 font-mono flex-1 pr-6">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] uppercase font-bold text-cyan-400 bg-cyan-950/80 border border-cyan-500/30 px-2.5 py-0.5 rounded-full">
                    {selectedNotification.type} Signal
                  </span>
                  <span className="text-[10px] text-slate-400">{selectedNotification.timestamp}</span>
                </div>
                <h3 className="text-lg font-extrabold text-white font-sans">{selectedNotification.title}</h3>
              </div>
            </div>

            {/* Trigger & Context Description Box */}
            <div className="space-y-3 font-mono text-xs">
              <div className="p-4 rounded-2xl bg-black/60 border border-violet-500/30 space-y-2">
                <div className="text-[10px] uppercase text-cyan-400 font-bold flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Signal Trigger & On-Chain Event Summary</span>
                </div>
                <p className="text-slate-300 leading-relaxed font-sans text-xs">
                  {selectedNotification.triggerDetails || selectedNotification.message}
                </p>
              </div>

              {/* Cryptographic Trace Details */}
              <div className="p-4 rounded-2xl bg-black/40 border border-cyan-500/20 space-y-2">
                <div className="flex justify-between items-center text-[10px]">
                  <span className="text-slate-400">Trigger Source:</span>
                  <span className="text-cyan-300 font-bold">{selectedNotification.sender || 'System Relay'}</span>
                </div>
                {selectedNotification.txId && (
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-slate-400">Transaction ID:</span>
                    <span className="text-slate-200 select-all">{selectedNotification.txId.substring(0, 16)}...</span>
                  </div>
                )}
                {selectedNotification.blockHeight && (
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-slate-400">Chia Spend Height:</span>
                    <span className="text-emerald-400 font-bold">Block #{selectedNotification.blockHeight.toLocaleString()}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-violet-500/20 font-mono text-xs">
              <button
                onClick={() => {
                  handleToggleRead(selectedNotification.id);
                  setSelectedNotification(prev => prev ? { ...prev, read: !prev.read } : null);
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-cyan-500/30 text-cyan-300 hover:text-white hover:bg-cyan-950/40 transition-colors flex items-center justify-center gap-2 cursor-pointer font-mono"
              >
                <Check className="w-4 h-4 text-cyan-400" />
                <span>Mark as {selectedNotification.read ? 'Unread' : 'Read'}</span>
              </button>

              {selectedNotification.targetTab && (
                <button
                  onClick={() => {
                    setSelectedNotification(null);
                    if (setActiveTab) setActiveTab(selectedNotification.targetTab);
                  }}
                  className="w-full sm:w-auto btn-quantum-primary px-6 py-2.5 rounded-xl text-xs font-bold font-mono text-black flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.4)]"
                >
                  <span>{selectedNotification.actionLabel || 'Inspect Signal Details'}</span>
                  <ExternalLink className="w-4 h-4 text-black" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

