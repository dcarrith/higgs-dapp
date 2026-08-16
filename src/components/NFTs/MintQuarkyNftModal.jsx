import React, { useState, useEffect } from 'react';
import { X, Sparkles, CheckCircle2, ShieldCheck, Layers, Users, HardDrive, ArrowRight, Coins } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';

export default function MintQuarkyNftModal({ isOpen, onClose, imageObj }) {
  const { isConnected, address, profile, dataStores, mintQuarkyNft, lastQuarkyImage } = useWallet();

  const activeImage = imageObj || lastQuarkyImage;
  const [destinationType, setDestinationType] = useState('media'); // 'media' | 'group'
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [isMinting, setIsMinting] = useState(false);
  const [mintedNft, setMintedNft] = useState(null);

  // Reset modal state whenever modal opens or imageObj changes
  useEffect(() => {
    if (isOpen) {
      setMintedNft(null);
      setIsMinting(false);
    }
  }, [isOpen, imageObj?.url]);

  if (!isOpen || !activeImage) return null;

  const handleCloseModal = () => {
    setMintedNft(null);
    setIsMinting(false);
    onClose();
  };

  // Filter joined groups from DataStores or preset list
  const groupDataStores = (dataStores || []).filter(ds => ds.storeName?.includes('Group') || ds.groupId);

  const getImageUrl = (img) => {
    if (!img) return '';
    if (typeof img === 'string') return img;
    return img.url || img.image || img.src || '';
  };

  const getImagePrompt = (img) => {
    if (!img) return 'ComfyUI Neural Image';
    if (typeof img === 'string') return 'ComfyUI Neural Image';
    return img.prompt || img.title || img.alt || 'ComfyUI Neural Image';
  };

  const handleExecuteMint = (e) => {
    e.preventDefault();
    setIsMinting(true);

    setTimeout(() => {
      try {
        const imageUrl = getImageUrl(activeImage);
        const imagePrompt = getImagePrompt(activeImage);

        const nft = mintQuarkyNft({
          image: imageUrl,
          prompt: imagePrompt,
          destinationType,
          targetGroupId: destinationType === 'group' ? selectedGroupId : null
        });

        if (nft) {
          setMintedNft(nft);
        }
      } catch (err) {
        console.error("Error minting Quarky AI NFT:", err);
      } finally {
        setIsMinting(false);
      }
    }, 1200);
  };

  return (
    <div className="fixed inset-0 md:left-60 lg:left-64 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="holographic-panel p-6 sm:p-8 rounded-3xl max-w-lg w-full space-y-6 border-cyan-500/40 relative shadow-[0_0_50px_rgba(0,255,255,0.3)]">
        
        {/* Close Button */}
        <button
          onClick={handleCloseModal}
          className="absolute top-5 right-5 p-2 rounded-full bg-black/60 border border-slate-700 text-slate-400 hover:text-white hover:border-cyan-400 transition-all cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="space-y-1 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-400/50 text-cyan-300 text-xs font-mono font-bold uppercase shadow-[0_0_15px_rgba(0,255,255,0.25)]">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span>@quarky AI NFT Minter</span>
          </div>
          <h2 className="text-xl font-black text-white font-sans tracking-tight pt-1">
            Mint AI Render to Chia Blockchain
          </h2>
          <p className="text-xs font-mono text-slate-400">
            Anchor non-custodial CHIP-0007 / CHIP-0054 digital asset to DataLayer
          </p>
        </div>

        {/* Image Preview Card */}
        <div className="rounded-2xl border border-cyan-500/40 bg-black/70 p-3 space-y-2.5 shadow-inner">
          <div className="relative rounded-xl overflow-hidden aspect-video border border-cyan-500/30">
            <img src={getImageUrl(activeImage)} alt="Generated AI NFT" className="w-full h-full object-cover" />
            <div className="absolute bottom-2 left-2 right-2 p-2 rounded-lg bg-black/80 backdrop-blur-sm border border-cyan-500/30 text-[10px] font-mono text-cyan-300 flex items-center justify-between">
              <span className="truncate pr-2">Prompt: "{getImagePrompt(activeImage)}"</span>
              <span className="shrink-0 text-emerald-400 font-bold">1024 x 1024</span>
            </div>
          </div>
        </div>

        {/* Mint Success State */}
        {mintedNft ? (
          <div className="space-y-4 p-4 rounded-2xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-300 text-xs font-mono animate-fadeIn text-center">
            <div className="flex items-center justify-center gap-2 text-sm font-bold text-emerald-400">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 animate-bounce" />
              <span>Chia NFT Successfully Minted!</span>
            </div>

            <div className="space-y-1.5 text-[11px] text-slate-300 text-left bg-black/60 p-3 rounded-xl border border-emerald-500/30">
              <div><strong className="text-emerald-400">NFT ID:</strong> <span className="font-mono text-cyan-300">{mintedNft.id}</span></div>
              <div><strong className="text-emerald-400">Launcher ID:</strong> <span className="font-mono text-slate-400">{mintedNft.launcherId.substring(0, 16)}...</span></div>
              <div><strong className="text-emerald-400">Mint Height:</strong> <span className="font-mono text-slate-300">#{mintedNft.mintHeight}</span></div>
              <div><strong className="text-emerald-400">Destination:</strong> <span className="font-mono text-cyan-300">{destinationType === 'group' ? 'Quantum Group Asset Store' : 'Sovereign Media Store'}</span></div>
            </div>

            <button
              onClick={handleCloseModal}
              className="w-full btn-quantum-primary py-3 rounded-xl text-xs uppercase font-black cursor-pointer text-black shadow-[0_0_20px_rgba(16,185,129,0.4)]"
            >
              Done & View NFT Asset
            </button>
          </div>
        ) : (
          <form onSubmit={handleExecuteMint} className="space-y-4">
            
            {/* Destination Selector */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold text-cyan-300 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
                <span>Select Target Storage Destination</span>
              </label>

              <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => setDestinationType('media')}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                    destinationType === 'media'
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-[0_0_15px_rgba(0,255,255,0.25)]'
                      : 'bg-black/60 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span>Sovereign Media Store</span>
                    <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  </div>
                  <span className="text-[10px] text-slate-400 font-sans">Personal DataStore Ledger</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDestinationType('group')}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                    destinationType === 'group'
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-[0_0_15px_rgba(0,255,255,0.25)]'
                      : 'bg-black/60 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span>Quantum Group Store</span>
                    <Users className="w-4 h-4 text-violet-400" />
                  </div>
                  <span className="text-[10px] text-slate-400 font-sans">Shared DAO Collective Treasury</span>
                </button>
              </div>
            </div>

            {/* Group Selection Dropdown */}
            {destinationType === 'group' && (
              <div className="space-y-1.5 animate-fadeIn font-mono text-xs">
                <label className="text-xs text-slate-300">Choose Group DAO Asset Store</label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="w-full bg-black/60 border border-cyan-500/40 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="group_quantum_gravity_lab">Quantum Gravity Lab (DAO #01)</option>
                  <option value="group_clvm_guild">Chia CLVM Puzzle Guild</option>
                  <option value="group_datalayer_mesh">DataLayer Mesh Operators</option>
                </select>
              </div>
            )}

            {/* Mint Confirmation Actions */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl border border-slate-700 text-slate-400 text-xs font-bold font-mono hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isMinting}
                className="flex-1 btn-quantum-primary py-3 rounded-xl text-xs uppercase font-black cursor-pointer text-black shadow-[0_0_20px_rgba(0,255,255,0.4)] flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isMinting ? (
                  <span>Minting on Testnet11...</span>
                ) : (
                  <>
                    <span>Confirm NFT Mint</span>
                    <ArrowRight className="w-3.5 h-3.5 text-black" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
