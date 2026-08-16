import React, { useState } from 'react';
import { ShieldCheck, QrCode, Lock, CheckCircle2, AlertCircle, X, Sparkles, UserCheck, ShieldAlert, RefreshCw } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { generateNotBotChallenge, simulateNotBotVerification } from '../../services/notBotService';

export default function NotBotVerifyModal({ isOpen, onClose }) {
  const { notBotIdentity, verifyNotBotIdentity, disconnectNotBotIdentity, toggleAgeVerification } = useWallet();
  const [challenge, setChallenge] = useState(() => generateNotBotChallenge());
  const [isVerifying, setIsVerifying] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);

  if (!isOpen) return null;

  const handleSimulateVerify = (verifyAge = true) => {
    setIsVerifying(true);
    setTimeout(() => {
      const result = simulateNotBotVerification(verifyAge);
      verifyNotBotIdentity(result);
      setIsVerifying(false);
      setSuccessMessage(verifyAge ? 'Verified Human & Adult (18+) via did:julia' : 'Verified Human (Proof of Personhood) via did:julia');
      setTimeout(() => setSuccessMessage(null), 3000);
    }, 600);
  };

  const handleRefreshChallenge = () => {
    setChallenge(generateNotBotChallenge());
  };

  return (
    <div className="fixed inset-0 md:left-60 lg:left-64 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-lg holographic-panel p-6 sm:p-8 rounded-3xl border-cyan-500/40 shadow-[0_0_50px_rgba(0,255,255,0.2)] text-white space-y-6">
        
        {/* Header & Close Button */}
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
              <ShieldCheck className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                not.bot Identity Verification
              </h2>
              <p className="text-xs font-mono text-cyan-300">
                did:julia Protocol • Zero-Knowledge Proofs
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Modal"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Banner */}
        {successMessage && (
          <div className="p-3.5 rounded-2xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-xs font-mono flex items-center gap-2 animate-bounce">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Current Verified Status Card */}
        <div className="p-4 rounded-2xl bg-black/60 border border-cyan-500/30 space-y-3 font-mono text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span>Status:</span>
            {notBotIdentity?.isHumanVerified ? (
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verified Human (did:julia)
              </span>
            ) : (
              <span className="text-amber-400 font-bold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Unverified Guest
              </span>
            )}
          </div>

          <div className="flex items-center justify-between text-slate-400">
            <span>Age Qualification:</span>
            {notBotIdentity?.isAgeOver18Verified ? (
              <span className="px-2.5 py-0.5 rounded-full bg-pink-950 text-pink-300 border border-pink-500/40 text-[10px] font-bold">
                🔞 Adult (AgeOver18 Verified)
              </span>
            ) : (
              <span className="text-slate-400 text-[10px]">
                Underaged / Unverified
              </span>
            )}
          </div>

          {notBotIdentity?.sitePassId && (
            <div className="flex items-center justify-between text-[10px] text-cyan-400/80 pt-1 border-t border-cyan-500/20 truncate">
              <span>SitePass ID:</span>
              <span className="truncate max-w-[200px] font-mono">{notBotIdentity.sitePassId}</span>
            </div>
          )}
        </div>

        {/* QR Code & Scan Instructions */}
        <div className="space-y-4 text-center">
          <div className="p-4 rounded-2xl bg-black/80 border border-cyan-500/20 flex flex-col items-center justify-center space-y-2">
            <div className="p-3 bg-white rounded-2xl shadow-lg">
              <QrCode className="w-28 h-28 text-black" />
            </div>
            <p className="text-[11px] font-mono text-slate-400 max-w-xs pt-1">
              Scan with the <span className="text-cyan-300 font-bold">not.bot app</span> on your phone to present your zero-knowledge passport attestation.
            </p>
            <div className="flex items-center gap-2 pt-1 text-[10px] font-mono text-slate-500">
              <span>Token: {challenge.challengeId.substring(0, 14)}...</span>
              <button
                type="button"
                onClick={handleRefreshChallenge}
                className="p-1 text-cyan-400 hover:text-cyan-300 cursor-pointer"
                title="Refresh QR Challenge"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Privacy Notice */}
        <div className="p-3 rounded-xl bg-violet-950/40 border border-violet-500/30 text-[11px] font-mono text-violet-200 space-y-1">
          <div className="flex items-center gap-1.5 text-violet-300 font-bold">
            <Lock className="w-3.5 h-3.5 text-pink-400" />
            <span>Zero-Knowledge Privacy Guarantee</span>
          </div>
          <p className="text-slate-300 text-[10px] leading-relaxed">
            `not.bot` verifies proof of personhood and age qualifications off-chain using the `did:julia` protocol. No name, passport number, birthdate, or identity data is collected or revealed.
          </p>
        </div>

        {/* Action Buttons & Simulators */}
        <div className="space-y-2 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isVerifying}
              onClick={() => handleSimulateVerify(false)}
              className="px-4 py-2.5 rounded-xl bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200 text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <UserCheck className="w-4 h-4 text-cyan-400" />
              <span>Verify Human</span>
            </button>

            <button
              type="button"
              disabled={isVerifying}
              onClick={() => handleSimulateVerify(true)}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-900 to-pink-900 hover:from-violet-800 hover:to-pink-800 border border-pink-500/40 text-white text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-[0_0_15px_rgba(236,72,153,0.3)]"
            >
              <Sparkles className="w-4 h-4 text-pink-300" />
              <span>Verify Adult (18+)</span>
            </button>
          </div>

          {notBotIdentity?.isHumanVerified && (
            <button
              type="button"
              onClick={disconnectNotBotIdentity}
              className="w-full py-2 rounded-xl text-[11px] font-mono text-red-400 hover:text-red-300 hover:bg-red-950/40 transition-all cursor-pointer"
            >
              Disconnect not.bot Identity Attestation
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
