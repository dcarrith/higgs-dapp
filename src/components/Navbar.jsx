import React, { useState } from 'react';
import { Hexagon, Wallet, Shield, Home, Database, Users, User, ShoppingBag, FileText, Compass, Server, Bell, PlusCircle, Menu, X, LogOut, Plus, ShieldCheck, UserCheck, Sparkles } from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { formatDisplayHandle } from '../services/xcHandleService';
import NotBotVerifyModal from './Identity/NotBotVerifyModal';

export default function Navbar({ activeTab, setActiveTab, onOpenComposer }) {
  const { isConnected, address, balances, connectWallet, disconnectWallet, isHiggsDaoFounder, profile, notBotIdentity } = useWallet();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotBotModalOpen, setIsNotBotModalOpen] = useState(false);

  // Reconciled Primary Sidebar Nav Items (Matching web2 boson Layouts/AppLayout.jsx)
  const navItems = [
    { id: 'feed', label: 'Feed', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'fermions', label: 'Particles', icon: FileText },
    { id: 'groups', label: 'Groups', icon: Users },
    { id: 'market', label: 'Market', icon: ShoppingBag },
    { id: 'datalayer', label: 'DataLayer', icon: Database },
    { id: 'dig-mirrors', label: 'DIG Mirrors', icon: Server }
  ];

  const handleNavClick = (id) => {
    setActiveTab(id);
    setIsMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('higgs:reset-view', { detail: { tab: id } }));
    }
  };

  const userDisplayName = profile?.displayName || (isConnected && address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : 'Guest Researcher');
  const userUsername = profile?.username ? `@${profile.username}` : (isConnected && address ? `@${address.substring(0, 6)}` : '@guest');
  const xcHandle = formatDisplayHandle(address, profile?.username);

  // Token-Gated DAO Admin Access: Conditional on HIGGS Governance Tokens (balances.catTokens > 0)
  const hasDaoGovernanceTokens = balances && (balances.catTokens > 0 || balances.xch > 0);

  return (
    <>
      {/* Mobile Sticky Top Navigation Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 holographic-panel z-50 flex items-center justify-between px-4 border-b border-cyan-500/20">
        <div 
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <img src="/assets/higgs-logo-transparent.png" alt="HIGGS GLOBAL Logo" className="w-7 h-7 object-contain animate-[spin_20s_linear_infinite] filter drop-shadow-[0_0_8px_rgba(0,255,255,0.6)]" />
          <span className="font-extrabold text-lg tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-violet-400">
            HIGGS<span className="text-cyan-400 text-[10px] ml-1 px-1 py-0.5 rounded bg-cyan-950 border border-cyan-500/30">dAPP</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-xl bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 hover:text-white cursor-pointer"
            aria-label="Toggle mobile menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Slide-Out Drawer Navigation */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/80 backdrop-blur-md pt-16 flex flex-col">
          <nav className="p-4 space-y-1.5 flex-1 overflow-y-auto font-sans">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id || (activeTab === 'hero' && item.id === 'home');
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-300 border-l-4 border-cyan-400 shadow-[0_0_15px_rgba(0,255,255,0.2)]'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Mobile Logged In User Profile Pill Container (Dual Row Layout) */}
          <div className="p-4 border-t border-cyan-500/20 bg-black/60 font-mono text-xs">
            {isConnected ? (
              <div
                onClick={() => handleNavClick('profile')}
                className="p-3 rounded-2xl bg-violet-950/40 border border-violet-500/20 hover:border-cyan-500/40 transition-colors cursor-pointer group space-y-2 font-mono"
                title="View Wallet & Profile"
              >
                {/* ROW 1: Avatar + Name + XCHandle */}
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-8 h-8 rounded-full bg-cyan-950 border border-cyan-400/50 flex items-center justify-center font-bold text-cyan-300 text-xs shrink-0 group-hover:border-cyan-300 transition-colors">
                    {userDisplayName.substring(0, 2)}
                  </div>
                  <div className="flex flex-col truncate flex-1">
                    <span className="text-xs font-bold text-gray-200 group-hover:text-cyan-300 transition-colors truncate font-sans">{userDisplayName}</span>
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-[10px] text-cyan-400 font-bold truncate">{xcHandle}</span>
                      <span className="px-1.5 py-0.2 text-[8px] rounded bg-cyan-950 border border-cyan-500/40 text-cyan-300 font-extrabold uppercase shrink-0" title="Yakuhito XCHandles (CHIP-0054)">CHIP-54</span>
                      <span className="text-[9px] text-slate-400 font-mono truncate">({address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : userUsername})</span>
                    </div>
                  </div>
                </div>

                {/* ROW 2: Icon Actions Bar Underneath Wallet ID */}
                <div 
                  onClick={(e) => e.stopPropagation()} 
                  className="flex items-center justify-between pt-2 border-t border-cyan-500/15"
                >
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleNavClick('notifications')}
                      className={`p-1.5 rounded-lg transition-colors relative cursor-pointer ${activeTab === 'notifications' ? 'text-cyan-300 bg-cyan-950/80' : 'text-gray-400 hover:text-cyan-400'}`}
                      title="Notifications"
                    >
                      <Bell className="w-4 h-4" />
                      <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_rgba(0,255,255,0.8)]" />
                    </button>

                    {(isHiggsDaoFounder || hasDaoGovernanceTokens) && (
                      <button
                        onClick={() => handleNavClick('admin')}
                        className="p-1.5 rounded-lg transition-colors cursor-pointer text-amber-400 hover:text-amber-300"
                        title="Admin Dashboard (Higgs Global DAO Member)"
                      >
                        <ShieldCheck className="w-4 h-4 text-amber-400" />
                      </button>
                    )}
                  </div>

                  <button
                    onClick={disconnectWallet}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-white/5 transition-colors cursor-pointer flex items-center justify-center"
                    title="Disconnect Wallet"
                    aria-label="Disconnect Wallet"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => { connectWallet(); setIsMobileMenuOpen(false); }}
                className="w-full btn-quantum-primary py-3 rounded-xl text-xs uppercase font-black cursor-pointer"
              >
                Connect Wallet
              </button>
            )}
          </div>
        </div>
      )}

      {/* Desktop Left Sidebar Navigation */}
      <aside className="hidden md:flex flex-col w-60 lg:w-64 fixed top-0 bottom-0 left-0 h-screen holographic-panel z-40 p-4 pt-6 pb-6 border-r border-cyan-500/20 shadow-[10px_0_30px_rgba(0,0,0,0.5)] overflow-y-auto">
        {/* Brand Header */}
        <div 
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-3 mb-6 px-2 cursor-pointer group shrink-0"
        >
          <div className="relative">
            <img src="/assets/higgs-logo-transparent.png" alt="HIGGS GLOBAL Logo" className="w-9 h-9 object-contain animate-[spin_20s_linear_infinite] group-hover:scale-105 transition-transform filter drop-shadow-[0_0_10px_rgba(0,255,255,0.7)]" />
            <div className="absolute inset-0 bg-cyan-400/20 blur-md rounded-full -z-10"></div>
          </div>
          <div>
            <div className="font-extrabold text-xl tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-violet-400">
              HIGGS<span className="text-cyan-400 text-xs ml-1.5 px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/30">dAPP</span>
            </div>
            <div className="text-[10px] font-mono text-cyan-400/70 tracking-widest uppercase">Chia Testnet11 Protocol</div>
          </div>
        </div>

        {/* Primary Navigation List */}
        <nav className="space-y-1 flex-1 font-sans">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id || (activeTab === 'hero' && item.id === 'home');
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-cyan-500/20 text-cyan-300 border-l-4 border-cyan-400 shadow-[0_0_12px_rgba(0,255,255,0.2)]'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Bottom Section: Dual Creator Buttons + Profile Pill Element */}
        <div className="pt-4 border-t border-cyan-500/20 space-y-3 shrink-0 font-mono text-xs">
          {/* Creator Quick Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOpenComposer}
              className="btn-quantum-primary py-2.5 px-2 rounded-xl text-[11px] font-extrabold uppercase flex items-center justify-center gap-1 cursor-pointer shadow-md shadow-[#00FFFF]/20 hover:shadow-[0_0_15px_rgba(0,255,255,0.5)]"
              title="Emit Boson"
            >
              <Plus className="w-3.5 h-3.5 text-black" />
              <span>Boson</span>
            </button>
            <button
              onClick={() => handleNavClick('fermions')}
              className="btn-quantum-primary py-2.5 px-2 rounded-xl text-[11px] font-extrabold uppercase flex items-center justify-center gap-1 cursor-pointer shadow-md shadow-[#8A2BE2]/20 hover:shadow-[0_0_15px_rgba(138,43,226,0.5)]"
              title="Write Fermion Article"
            >
              <FileText className="w-3.5 h-3.5 text-black" />
              <span>Fermion</span>
            </button>
          </div>

          {/* not.bot Zero-Knowledge Identity Status Trigger */}
          <button
            type="button"
            onClick={() => setIsNotBotModalOpen(true)}
            className={`w-full py-2 px-3 rounded-xl text-[11px] font-mono font-bold flex items-center justify-between transition-all cursor-pointer border ${
              notBotIdentity?.isHumanVerified
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60'
                : 'bg-cyan-950/60 border-cyan-500/30 text-cyan-300 hover:bg-cyan-900/60'
            }`}
          >
            <span className="flex items-center gap-1.5 truncate">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">
                {notBotIdentity?.isHumanVerified
                  ? (notBotIdentity?.isAgeOver18Verified ? 'not.bot Human 🔞 18+' : 'not.bot Human')
                  : 'Verify Identity (not.bot)'}
              </span>
            </span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-black/60 border border-cyan-500/30 text-cyan-400 font-extrabold shrink-0">
              did:julia
            </span>
          </button>

          {/* Logged In User Profile Card Element (Dual Row Layout) */}
          {isConnected ? (
            <div
              onClick={() => handleNavClick('profile')}
              className="p-3 rounded-2xl bg-violet-950/40 border border-violet-500/20 hover:border-cyan-500/40 transition-colors cursor-pointer group space-y-2 font-mono"
              title="View Wallet & Profile"
            >
              {/* ROW 1: Avatar + Name + XCHandle */}
              <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-cyan-950 border border-cyan-500/40 flex items-center justify-center font-bold text-cyan-300 text-xs shrink-0 group-hover:border-cyan-400 transition-colors">
                  {userDisplayName.substring(0, 2)}
                </div>
                <div className="flex flex-col overflow-hidden flex-1">
                  <span className="text-xs font-bold text-gray-200 group-hover:text-cyan-300 transition-colors truncate font-sans">{userDisplayName}</span>
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-[10px] text-cyan-400 font-bold truncate">{xcHandle}</span>
                    <span className="px-1.5 py-0.2 text-[8px] rounded bg-cyan-950 border border-cyan-500/40 text-cyan-300 font-extrabold uppercase shrink-0" title="Yakuhito XCHandles (CHIP-0054)">CHIP-54</span>
                    <span className="text-[9px] text-slate-400 font-mono truncate">({address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : userUsername})</span>
                  </div>
                </div>
              </div>

              {/* ROW 2: Icon Actions Bar Underneath Wallet ID */}
              <div 
                onClick={(e) => e.stopPropagation()} 
                className="flex items-center justify-between pt-2 border-t border-cyan-500/15"
              >
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleNavClick('notifications')}
                    className={`transition-colors p-1.5 rounded-lg relative cursor-pointer ${
                      activeTab === 'notifications' ? 'text-cyan-300 bg-cyan-950/80 border border-cyan-500/40' : 'text-gray-400 hover:text-cyan-400 hover:bg-white/5'
                    }`}
                    title="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_rgba(0,255,255,0.8)]" />
                  </button>

                  {/* Official Higgs.global DAO Founder / Admin Quarky AI Config Icon */}
                  {(isHiggsDaoFounder || hasDaoGovernanceTokens) && (
                    <button
                      onClick={() => handleNavClick('admin')}
                      className="transition-colors p-1.5 rounded-lg cursor-pointer text-amber-400 hover:text-amber-300 hover:bg-white/5"
                      title="Admin Dashboard (Higgs Global DAO Member)"
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-400" />
                    </button>
                  )}
                </div>

                <button
                  onClick={disconnectWallet}
                  className="text-gray-400 hover:text-red-400 hover:bg-white/5 transition-colors p-1.5 rounded-lg cursor-pointer flex items-center justify-center"
                  title="Disconnect Wallet"
                  aria-label="Disconnect Wallet"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={connectWallet}
              className="w-full btn-quantum-primary py-2.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.3)]"
            >
              <Wallet className="w-4 h-4 text-black" />
              <span>Connect Wallet</span>
            </button>
          )}
        </div>
      </aside>

      {/* not.bot Zero-Knowledge Identity Verification Modal */}
      <NotBotVerifyModal
        isOpen={isNotBotModalOpen}
        onClose={() => setIsNotBotModalOpen(false)}
      />
    </>
  );
}
