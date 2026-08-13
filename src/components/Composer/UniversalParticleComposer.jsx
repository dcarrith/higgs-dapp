import React, { useState } from 'react';
import { Sparkles, Send, FileText, Zap, X, ShieldCheck } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';

export default function UniversalParticleComposer({ isOpen, onClose }) {
  const { isConnected, address, signMessage, connectWallet } = useWallet();
  const [mode, setMode] = useState('boson'); // 'boson' | 'fermion'
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Quantum Physics');
  const [isEmitting, setIsEmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    if (!isConnected) {
      connectWallet();
      return;
    }

    setIsEmitting(true);
    try {
      await signMessage(mode === 'fermion' ? `Fermion: ${title}` : content);
      setTitle('');
      setContent('');
      setIsEmitting(false);
      onClose();
    } catch (err) {
      console.error('Failed to emit quantum particle:', err);
      setIsEmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="holographic-panel p-6 sm:p-8 rounded-3xl max-w-xl w-full space-y-6 border-cyan-500/40 relative">
        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-2 rounded-full bg-black/60 border border-cyan-500/40 text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyan-400" />
            Universal Quantum Particle Composer
          </h3>
          <p className="text-xs font-mono text-slate-400">Cryptographically sign and emit particles across DataLayer & DIG nodes</p>
        </div>

        {/* Mode Selector */}
        <div className="flex items-center gap-2 bg-black/50 p-1 rounded-full border border-cyan-500/30">
          <button
            type="button"
            onClick={() => setMode('boson')}
            className={`flex-1 py-2 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-2 ${
              mode === 'boson'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-[0_0_12px_rgba(0,255,255,0.2)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Boson Particle (Short)
          </button>

          <button
            type="button"
            onClick={() => setMode('fermion')}
            className={`flex-1 py-2 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-2 ${
              mode === 'fermion'
                ? 'bg-violet-500/20 text-violet-300 border border-violet-500/50 shadow-[0_0_12px_rgba(138,43,226,0.3)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Particle Article (Long)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'fermion' && (
            <div className="space-y-1">
              <label className="text-xs font-mono text-slate-300">Article Title</label>
              <input
                type="text"
                placeholder="Publication title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-mono text-slate-300">
              <label>
                {mode === 'fermion' ? 'Research Content (Markdown Supported)' : 'Boson Particle Message'}
              </label>
              {mode === 'boson' && <span className="text-[10px] text-cyan-400">{563 - content.length} chars left</span>}
            </div>
            <textarea
              rows={mode === 'fermion' ? 6 : 4}
              maxLength={mode === 'boson' ? 563 : undefined}
              placeholder={mode === 'fermion' ? 'Write research paper...' : 'Emit message into superposition...'}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-sans"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="text-[11px] font-mono text-slate-400">
              {isConnected ? (
                <span className="text-cyan-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Signing with wallet
                </span>
              ) : (
                <span>Connect wallet to sign particle</span>
              )}
            </div>

            <button
              type="submit"
              disabled={isEmitting}
              className="btn-quantum-primary px-6 py-2.5 rounded-full text-xs uppercase font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 text-black" />
              {isEmitting ? 'Signing...' : mode === 'fermion' ? 'Publish Particle' : 'Emit Boson'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
