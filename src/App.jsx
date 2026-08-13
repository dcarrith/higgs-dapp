import React, { useState, useEffect } from 'react';
import { WalletProvider } from './context/WalletContext';
import QuantumLattice from './components/3D/QuantumLattice';
import Navbar from './components/Navbar';
import RightSidebar from './components/RightSidebar';
import Hero from './components/Home/Hero';
import BosonFeed from './components/Feed/BosonFeed';
import FermionsPublication from './components/Fermions/FermionsPublication';
import ExploreHub from './components/Explore/ExploreHub';
import NFTMarketplace from './components/NFTs/NFTMarketplace';
import DataLayerInspector from './components/DataLayer/DataLayerInspector';
import DigMirrorsInspector from './components/DataLayer/DigMirrorsInspector';
import QuantumGroups from './components/Groups/QuantumGroups';
import AdminDashboard from './components/Admin/AdminDashboard';
import NotificationCenter from './components/Notifications/NotificationCenter';
import WalletProfile from './components/Profile/WalletProfile';
import UniversalParticleComposer from './components/Composer/UniversalParticleComposer';
import { parseHashRoute, buildHashRoute, slugify } from './utils/urlUtils';
import { updateSocialGraph } from './utils/socialGraph';
import { Hexagon } from 'lucide-react';

function AppContent() {
  const [{ tab: activeTab, slug: activeSlug }, setRoute] = useState(parseHashRoute);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedStore, setSelectedStore] = useState(null);

  const navigateTo = (tab, titleOrSlug = '', pushHistory = true) => {
    const slug = slugify(titleOrSlug);
    setRoute({ tab, slug });
    if (pushHistory && typeof window !== 'undefined') {
      const newHash = buildHashRoute(tab, slug);
      if (window.location.hash !== newHash) {
        window.history.pushState({ tab, slug }, '', newHash);
      }
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseHashRoute();
      setRoute(parsed);
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  useEffect(() => {
    switch (activeTab) {
      case 'home':
      case 'hero':
        updateSocialGraph();
        break;
      case 'feed':
        updateSocialGraph({
          title: 'Quantum Boson Stream | HIGGS.GLOBAL',
          description: 'Live P2P Boson state broadcast feed on Chia Testnet11. Emit short-form messages, tip authors in XCH, and interact with Stryx HALO AI.'
        });
        break;
      case 'fermions':
        if (!activeSlug) {
          updateSocialGraph({
            title: 'Particle Articles Archive | HIGGS.GLOBAL',
            description: 'Peer-reviewed particle articles, quantum physics research papers, and Chia DataLayer synchronization specifications.'
          });
        }
        break;
      case 'groups':
      case 'daos':
        if (!activeSlug) {
          updateSocialGraph({
            title: 'Quantum Groups & DAOs | HIGGS.GLOBAL',
            description: 'Explore research pods, collective DataStores, and on-chain Quantum DAO governance parameters on Chia Testnet11.'
          });
        }
        break;
      case 'explore':
        updateSocialGraph({
          title: 'Quantum Lattice Explorer | HIGGS.GLOBAL',
          description: 'Interactive 3D graph representation of non-local particle entanglements, node pings, and DataLayer Merkle roots.'
        });
        break;
      case 'nfts':
      case 'market':
        updateSocialGraph({
          title: 'Escrowless NFT & Offer Files Hub | HIGGS.GLOBAL',
          description: 'Non-custodial zero-escrow asset swaps via Chia Offer Files and CAT token liquidity reserves.'
        });
        break;
      case 'datalayer':
        updateSocialGraph({
          title: 'DataLayer Merkle Inspector | HIGGS.GLOBAL',
          description: 'Audit 32-byte Merkle tree root hashes, inspect key-value diffs, and verify P2P DIG node replication.'
        });
        break;
      case 'admin':
        updateSocialGraph({
          title: 'Admin Protocol Shield | HIGGS.GLOBAL',
          description: 'Protocol shield telemetry, Stryx HALO AI model parameters, and node administration dashboard.'
        });
        break;
      case 'profile':
        if (!activeSlug) {
          updateSocialGraph({
            title: 'Quantum Wallet Profile | HIGGS.GLOBAL',
            description: 'Chia DID identity, CHIP-0054 handle resolution, and published particle research archive.'
          });
        }
        break;
      default:
        updateSocialGraph();
    }
  }, [activeTab, activeSlug]);

  return (
    <div className="min-h-screen flex flex-col relative z-10 md:pl-64 xl:pr-80 pt-16 md:pt-6 font-sans text-[#D0D0D0] min-w-0 box-border">
      {/* 3D Quantum Lattice Grid Background that shifts on scroll */}
      <QuantumLattice />

      {/* Left Sidebar Navigation */}
      <Navbar 
        activeTab={activeTab} 
        setActiveTab={(tab) => {
          if (tab !== 'profile') setSelectedUser(null);
          if (tab !== 'datalayer') setSelectedStore(null);
          navigateTo(tab);
        }} 
        onOpenComposer={() => setIsComposerOpen(true)}
      />

      {/* Main Content View Switcher */}
      <main className="flex-1 w-full max-w-full min-w-0 px-4 md:px-6 py-4 space-y-6 box-border overflow-x-hidden relative z-10">
        {(activeTab === 'home' || activeTab === 'hero') && (
          <Hero setActiveTab={navigateTo} />
        )}
        {activeTab === 'feed' && <BosonFeed initialSlug={activeSlug} />}
        {activeTab === 'fermions' && <FermionsPublication initialSlug={activeSlug} />}
        {activeTab === 'explore' && (
          <ExploreHub 
            setActiveTab={navigateTo} 
            onNavigate={navigateTo}
          />
        )}
        {(activeTab === 'market' || activeTab === 'nfts') && <NFTMarketplace initialSlug={activeSlug} />}
        {activeTab === 'datalayer' && <DataLayerInspector initialSlug={activeSlug} initialStore={selectedStore} />}
        {activeTab === 'dig-mirrors' && <DigMirrorsInspector />}
        {(activeTab === 'groups' || activeTab === 'daos') && <QuantumGroups initialSlug={activeSlug} />}
        {activeTab === 'admin' && <AdminDashboard />}
        {activeTab === 'notifications' && <NotificationCenter setActiveTab={navigateTo} />}
        {activeTab === 'profile' && <WalletProfile setActiveTab={navigateTo} targetUser={activeSlug || selectedUser} />}
      </main>

      {/* Right Sidebar Network Diagnostics & Trending Widget */}
      <RightSidebar activeTab={activeTab} setActiveTab={navigateTo} />

      {/* Universal Particle Composer Modal */}
      <UniversalParticleComposer 
        isOpen={isComposerOpen} 
        onClose={() => setIsComposerOpen(false)} 
      />

      {/* Footer */}
      <footer className="holographic-panel border-t border-cyan-500/20 py-6 px-4 mt-auto text-xs font-mono text-slate-400">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src="/assets/higgs-logo-transparent.png" alt="HIGGS Logo" className="w-5 h-5 object-contain" />
            <span className="text-white font-bold font-sans">HIGGS NETWORK dAPP</span>
            <span>•</span>
            <span>Chia Testnet11 Protocol v2.5.3</span>
          </div>

          <div className="flex items-center gap-6 text-[11px]">
            <span className="text-emerald-400">DIG Nodes: 842 Online</span>
            <span>DataLayer Merkle Protocol</span>
            <span>Non-Custodial .offer v1</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <WalletProvider>
      <AppContent />
    </WalletProvider>
  );
}
