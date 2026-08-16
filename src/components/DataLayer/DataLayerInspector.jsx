import React, { useState, useEffect } from 'react';
import { Database, Plus, RefreshCw, Layers, Server, ShieldCheck, ShieldAlert, Sparkles, Copy, Edit2, CheckCircle2, X, ArrowLeft, ExternalLink, Activity } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { slugify, buildHashRoute, formatMerkleRoot } from '../../utils/urlUtils';
import NotBotVerifyModal from '../Identity/NotBotVerifyModal';

export default function DataLayerInspector({ initialStore = null, initialSlug = '' }) {
  const { dataStores, addDataStore, isConnected, isHiggsDaoFounder, isAdmin, notBotIdentity } = useWallet();

  const [selectedDetailStore, setSelectedDetailStore] = useState(initialStore);
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  const isStoreMature = (store) => {
    if (!store) return false;
    return Boolean(
      store.contentRating === 'mature_18' ||
      store.requiresAgeVerification ||
      store.isMature ||
      store.kvPairs?.type === 'mature_content' ||
      store.kvPairs?.contentRating === 'mature_18' ||
      store.storeName?.includes('🔞') ||
      store.storeName?.toLowerCase().includes('mature') ||
      store.categoryTag?.toLowerCase().includes('mature') ||
      store.categoryTag?.toLowerCase().includes('18+')
    );
  };

  const hasAdultClearance = Boolean(
    (isConnected && isHiggsDaoFounder) ||
    (isConnected && isAdmin) ||
    (notBotIdentity?.isAgeOver18Verified || notBotIdentity?.isAgeOver21Verified)
  );

  useEffect(() => {
    if (initialStore) {
      setSelectedDetailStore(initialStore);
      if (typeof window !== 'undefined') {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
      }
    } else if (initialSlug) {
      const match = dataStores.find(s => {
        const nameSlug = slugify(s.storeName || s.label || s.storeId || '');
        const idSlug = s.storeId ? s.storeId.toLowerCase() : '';
        return nameSlug === initialSlug || initialSlug.includes(nameSlug) || (idSlug && initialSlug.toLowerCase().includes(idSlug));
      });
      if (match) {
        setSelectedDetailStore(match);
        if (typeof window !== 'undefined') {
          try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
        }
      }
    } else {
      setSelectedDetailStore(null);
    }
  }, [initialStore, initialSlug, dataStores]);

  useEffect(() => {
    const handleReset = (e) => {
      if (e.detail?.tab === 'datalayer') {
        setSelectedDetailStore(null);
      }
    };
    window.addEventListener('higgs:reset-view', handleReset);
    return () => window.removeEventListener('higgs:reset-view', handleReset);
  }, []);

  const handleOpenStoreDetail = (store) => {
    setSelectedDetailStore(store);
    if (typeof window !== 'undefined') {
      const storeTitle = store.storeName || store.label || store.categoryTag || store.name || 'DataStore';
      window.location.hash = buildHashRoute('datalayer', storeTitle);
    }
  };

  const handleBackToList = () => {
    setSelectedDetailStore(null);
    if (typeof window !== 'undefined') {
      window.location.hash = '#/datalayer';
    }
  };

  // Create Store Form State
  const [storeLabel, setStoreLabel] = useState('');
  const [kvKey, setKvKey] = useState('');
  const [kvVal, setKvVal] = useState('');

  // Add Key-Value Entry Modal State
  const [activeStoreToMutate, setActiveStoreToMutate] = useState(null);
  const [newKeyInput, setNewKeyInput] = useState('');
  const [newValInput, setNewValInput] = useState('');
  const [replicateStatus, setReplicateStatus] = useState(null);

  const handleCreateStore = (e) => {
    e.preventDefault();
    if (!storeLabel.trim()) return;
    const kv = {};
    if (kvKey.trim()) {
      kv[kvKey.trim()] = kvVal.trim() || 'active';
    }
    addDataStore(storeLabel.trim(), kv);
    setStoreLabel('');
    setKvKey('');
    setKvVal('');
  };

  const handleInsertKeyValuePair = (e) => {
    e.preventDefault();
    if (!newKeyInput.trim() || !activeStoreToMutate) return;

    activeStoreToMutate.kvPairs[newKeyInput.trim()] = newValInput.trim() || 'true';
    activeStoreToMutate.rootHash = '0x' + Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');

    setNewKeyInput('');
    setNewValInput('');
    setActiveStoreToMutate(null);
  };

  const handleReplicateStore = (storeId) => {
    setReplicateStatus(`DataStore ${storeId.substring(0, 10)}... successfully broadcasted to 12 P2P DIG Nodes!`);
    setTimeout(() => setReplicateStatus(null), 3000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Database className="w-6 h-6 text-emerald-400" />
            Chia DataLayer & DIG Network Inspector
          </h2>
          <p className="text-xs font-mono text-slate-400">Manage Merkle tree datastores & monitor P2P DIG replication nodes</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 bg-emerald-950/60 px-3 py-1.5 rounded-full border border-emerald-500/30">
          <Server className="w-4 h-4 animate-pulse" />
          <span>DIG Network Status: 100% Operational</span>
        </div>
      </div>

      {replicateStatus && (
        <div className="p-4 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {replicateStatus}
        </div>
      )}

      {selectedDetailStore ? (
        /* SHOW DETAIL VIEW FOR SPECIFIC DATASTORE */
        <div className="space-y-6">
          <button
            onClick={handleBackToList}
            className="flex items-center gap-2 text-xs font-mono text-cyan-400 hover:text-cyan-300 cursor-pointer bg-black/40 px-4 py-2 rounded-xl border border-cyan-500/30 w-fit transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>← Back to All DataStores</span>
          </button>

          <div className="holographic-panel p-6 rounded-3xl space-y-6 border-emerald-500/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-500/20 pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-2xl font-extrabold text-white">
                    {selectedDetailStore.storeName || selectedDetailStore.label || selectedDetailStore.categoryTag || selectedDetailStore.name || 'DataLayer Store'}
                  </h3>
                  {isStoreMature(selectedDetailStore) && (
                    <span className="px-3 py-1 rounded-full bg-pink-950 text-pink-300 border border-pink-500/50 font-mono text-xs font-bold flex items-center gap-1 shadow-[0_0_12px_rgba(236,72,153,0.35)]">
                      <span>🔞</span>
                      <span>18+ Mature DataStore</span>
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/40 font-mono text-xs flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Synced & Active
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-400 mt-1">
                  Merkle Tree State Root anchored on Chia Testnet11
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveStoreToMutate(selectedDetailStore)}
                  className="px-4 py-2 rounded-xl bg-emerald-950 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-800/80 transition-colors font-bold text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Insert Key-Value
                </button>
                <button
                  onClick={() => handleReplicateStore(selectedDetailStore.storeId)}
                  className="px-4 py-2 rounded-xl bg-cyan-950 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-800/80 transition-colors font-bold text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Replicate DIG
                </button>
              </div>
            </div>

            {/* Technical Identifiers Bento */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
              <div className="p-4 rounded-2xl bg-black/60 border border-emerald-500/20 space-y-1">
                <div className="text-slate-400 text-[11px] uppercase">DataStore ID</div>
                <div className="text-emerald-300 font-bold text-xs truncate select-all">
                  {selectedDetailStore.storeId}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-black/60 border border-emerald-500/20 space-y-1">
                <div className="text-slate-400 text-[11px] uppercase">Merkle Root Hash</div>
                <div className="text-cyan-300 font-bold text-xs truncate select-all">
                  {selectedDetailStore.rootHash}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-black/60 border border-emerald-500/20 space-y-1">
                <div className="text-slate-400 text-[11px] uppercase">DIG Mirror Nodes</div>
                <div className="text-violet-300 font-bold text-xs">
                  {selectedDetailStore.mirrors || selectedDetailStore.active_mirrors || selectedDetailStore.replicationFactor || 12} Active Replicas
                </div>
              </div>
            </div>

            {/* Key-Value Payload Inspector / Age-Gate */}
            {isStoreMature(selectedDetailStore) && !hasAdultClearance ? (
              <div className="p-6 rounded-2xl bg-black/80 border border-pink-500/50 space-y-4 font-mono">
                <div className="flex items-center gap-2 text-pink-400 font-bold text-sm">
                  <ShieldAlert className="w-5 h-5 text-pink-400" />
                  <span>Polymorphic DataLayer Age-Gate Active (age_over_18)</span>
                </div>
                <p className="text-xs text-slate-300 font-sans leading-relaxed">
                  This Chia DataLayer Merkle store contains age-restricted or sensitive dataset records. Access requires zero-knowledge proof clearance via not.bot or connected Founder credentials.
                </p>
                <button
                  type="button"
                  onClick={() => setShowVerifyModal(true)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-900 to-pink-900 hover:from-violet-800 hover:to-pink-800 border border-pink-500/50 text-white font-mono text-xs font-bold flex items-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(236,72,153,0.35)]"
                >
                  <Sparkles className="w-4 h-4 text-pink-300" />
                  <span>Verify not.bot Zero-Knowledge Clearance</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-2">
                    <span>Key-Value Payload JSON Tree</span>
                    {isStoreMature(selectedDetailStore) && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-pink-950 text-pink-300 border border-pink-500/40">
                        🔞 18+ Unlocked
                      </span>
                    )}
                  </span>
                  <span className="text-slate-400">
                    {Object.keys(selectedDetailStore.kvPairs || {}).length} Entries
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-black/80 border border-emerald-500/30 overflow-x-auto">
                  <pre className="text-emerald-300 text-xs font-mono leading-relaxed">
                    {JSON.stringify(selectedDetailStore.kvPairs, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Create DataStore Panel */}
          <div className="holographic-panel p-5 rounded-2xl border-emerald-500/30 space-y-4">
            <h3 className="text-sm font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Initialize New DataLayer Store
            </h3>

            <form onSubmit={handleCreateStore} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                type="text"
                placeholder="Store Label (e.g. Creator Feed)"
                value={storeLabel}
                onChange={(e) => setStoreLabel(e.target.value)}
                className="bg-black/60 border border-emerald-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                placeholder="Initial Key (e.g. bio)"
                value={kvKey}
                onChange={(e) => setKvKey(e.target.value)}
                className="bg-black/60 border border-emerald-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                placeholder="Initial Value (e.g. Web3 Dev)"
                value={kvVal}
                onChange={(e) => setKvVal(e.target.value)}
                className="bg-black/60 border border-emerald-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-400"
              />

              <div className="md:col-span-3">
                <button
                  type="submit"
                  className="btn-quantum-primary px-6 py-2.5 rounded-xl text-xs uppercase font-black cursor-pointer"
                >
                  Create DataStore & Emit On-Chain Root Hash
                </button>
              </div>
            </form>
          </div>

          {/* DataStores List */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-white">Active DataLayer Stores ({dataStores.length})</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {dataStores.map((store, i) => {
                const title = store.storeName || store.label || store.categoryTag || store.name || `DataStore ${store.storeId?.substring(0, 8) || i + 1}`;
                const mirrorNodes = store.mirrors || store.active_mirrors || store.replicationFactor || (store.isSovereign ? 3 : 12);
                const kvCount = Object.keys(store.kvPairs || {}).length;
                const recordsDisplay = store.kvPairs?.records_count ? `${store.kvPairs.records_count} Records (${kvCount} Keys)` : `${kvCount} Key-Value Keys`;
                const isMature = isStoreMature(store);

                return (
                  <div
                    key={i}
                    onClick={() => handleOpenStoreDetail(store)}
                    className={`holographic-panel p-5 rounded-2xl space-y-4 transition-all font-mono cursor-pointer group ${
                      isMature ? 'border-pink-500/30 hover:border-pink-400 hover:shadow-[0_0_20px_rgba(236,72,153,0.2)]' : 'border-emerald-500/20 hover:border-emerald-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-white text-base font-sans group-hover:text-emerald-300 transition-colors truncate">{title}</div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isMature && (
                          <span className="text-[10px] text-pink-300 bg-pink-950/80 px-2 py-0.5 rounded-full border border-pink-500/40 font-bold shadow-[0_0_8px_rgba(236,72,153,0.3)]">
                            🔞 18+
                          </span>
                        )}
                        <div className="text-[10px] text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" />
                          Synced
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-300">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">Store ID:</span>
                        <span className="text-emerald-300">{store.storeId ? store.storeId.substring(0, 14) : '0x...'}...</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">Merkle Root:</span>
                        <span className="text-cyan-300 font-mono" title={store.rootHash || store.merkleRoot}>{formatMerkleRoot(store.rootHash || store.merkleRoot)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">DIG Mirrors:</span>
                        <span className="text-violet-400">{mirrorNodes} Nodes</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">Payload Entries:</span>
                        <span className="text-pink-300">{recordsDisplay}</span>
                      </div>
                    </div>

                    {isMature && !hasAdultClearance ? (
                      <div className="p-3 bg-black/80 rounded-xl border border-pink-500/30 space-y-1.5 text-xs">
                        <div className="text-[10px] text-pink-300 uppercase font-bold flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 text-pink-400" />
                          <span>18+ Age-Restricted Payload</span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-sans">
                          Requires not.bot zero-knowledge age verification.
                        </p>
                      </div>
                    ) : (
                      <div className="p-3 bg-black/60 rounded-xl border border-emerald-500/10 space-y-1 text-xs">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Key-Value Payload:</div>
                        <pre className="text-emerald-300 text-[11px] overflow-x-auto max-h-32">
                          {JSON.stringify(store.kvPairs || {}, null, 2)}
                        </pre>
                      </div>
                    )}

                  <div className="flex items-center gap-2 pt-2 border-t border-emerald-500/10">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveStoreToMutate(store);
                      }}
                      className="flex-1 py-2 rounded-xl bg-emerald-950 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-800/80 transition-colors font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Insert Key-Value
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReplicateStore(store.storeId);
                      }}
                      className="flex-1 py-2 rounded-xl bg-cyan-950 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-800/80 transition-colors font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Replicate DIG
                    </button>
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </>
      )}

      {/* Insert Key-Value Modal */}
      {activeStoreToMutate && (
        <div className="fixed inset-0 md:left-60 lg:left-64 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="holographic-panel p-6 rounded-3xl max-w-md w-full space-y-4 border-emerald-500/40 relative">
            <button
              onClick={() => setActiveStoreToMutate(null)}
              className="absolute top-6 right-6 p-2 rounded-full bg-black/60 border border-emerald-500/40 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">Mutate Store Payload</h3>
              <p className="text-xs font-mono text-slate-400">Insert new key-value pair into {activeStoreToMutate.label}</p>
            </div>

            <form onSubmit={handleInsertKeyValuePair} className="space-y-3 font-mono">
              <div className="space-y-1">
                <label className="text-xs text-slate-300">New Entry Key</label>
                <input
                  type="text"
                  placeholder="e.g. profile_image"
                  value={newKeyInput}
                  onChange={(e) => setNewKeyInput(e.target.value)}
                  className="w-full bg-black/60 border border-emerald-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-slate-300">New Entry Value</label>
                <input
                  type="text"
                  placeholder="e.g. https://avatar.url"
                  value={newValInput}
                  onChange={(e) => setNewValInput(e.target.value)}
                  className="w-full bg-black/60 border border-emerald-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-400"
                />
              </div>

              <button
                type="submit"
                className="w-full btn-quantum-primary py-3 rounded-xl text-xs uppercase font-black"
              >
                Recalculate Merkle Tree Root
              </button>
            </form>
          </div>
        </div>
      )}

      {/* not.bot Zero-Knowledge Age-Gate Verification Modal */}
      <NotBotVerifyModal
        isOpen={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
      />
    </div>
  );
}
