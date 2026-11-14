import { useState, useEffect } from 'react';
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
import ChiaGamingArena from './components/Arena/ChiaGamingArena';
import UniversalParticleComposer from './components/Composer/UniversalParticleComposer';
import { parseHashRoute, buildHashRoute, slugify } from './utils/urlUtils';
import {
  updateSocialGraph,
  SOCIAL_CARD_ASSETS,
  buildArenaSocialMetadata,
  buildOfferSocialMetadata
} from './utils/socialGraph';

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
          title: 'Sovereign Boson Stream | HIGGS.GLOBAL',
          description: 'Live P2P Boson social feed on Chia DataLayer & DIG. Own your social graph, tip creators in XCH, and query @quarky AI.',
          image: SOCIAL_CARD_ASSETS.boson
        });
        break;
      case 'fermions':
        if (!activeSlug) {
          updateSocialGraph({
            title: 'Particle Articles & Sovereign Publishing | HIGGS.GLOBAL',
            description: 'Censorship-resistant long-form Particle essays, research manifestos, and zero-tax creator publishing on Chia DataLayer.',
            image: SOCIAL_CARD_ASSETS.particle
          });
        }
        break;
      case 'groups':
      case 'daos':
        if (!activeSlug) {
          updateSocialGraph({
            title: 'Sovereign Groups & On-Chain DAOs | HIGGS.GLOBAL',
            description: 'Explore community collectives, sovereign DataStores, and Rue/Chialisp DAO governance proposals on HIGGS.GLOBAL.',
            image: SOCIAL_CARD_ASSETS.dao
          });
        }
        break;
      case 'explore':
        updateSocialGraph({
          title: 'Quantum Lattice & Social Graph Explorer | HIGGS.GLOBAL',
          description: 'Interactive 3D graph of sovereign DataStores, peer mirrors, and Chia DataLayer Merkle roots.',
          image: SOCIAL_CARD_ASSETS.hero
        });
        break;
      case 'nfts':
      case 'market':
        updateSocialGraph(
          buildOfferSocialMetadata({
            title: 'Escrowless NFT & .Offer Vault',
            description: 'Non-custodial zero-escrow asset swaps via Chia .offer files and CAT token liquidity reserves.',
            slug: activeSlug
          })
        );
        break;
      case 'datalayer':
        updateSocialGraph({
          title: 'DataLayer Merkle Inspector | HIGGS.GLOBAL',
          description: 'Audit 32-byte Merkle tree root hashes, inspect key-value diffs, and verify P2P DIG node replication.',
          image: SOCIAL_CARD_ASSETS.hero
        });
        break;
      case 'admin':
        updateSocialGraph({
          title: 'Admin Protocol Shield | HIGGS.GLOBAL',
          description: 'Protocol shield telemetry, Quarky & Aegis AI parameters, and sovereign node administration.',
          image: SOCIAL_CARD_ASSETS.hero
        });
        break;
      case 'arena':
      case 'poker':
        updateSocialGraph(
          buildArenaSocialMetadata({
            gameId: activeSlug,
            gameName: 'Chia P2P Gaming Arena'
          })
        );
        break;
      case 'profile':
        if (!activeSlug) {
          updateSocialGraph({
            title: 'Sovereign Citizen Profile | HIGGS.GLOBAL',
            description: 'Chia DID identity, CHIP-0054 .xch handle resolution, not.bot personhood, and sovereign DataStore archive.',
            image: SOCIAL_CARD_ASSETS.profile,
            type: 'profile'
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
        {(activeTab === 'arena' || activeTab === 'poker') && (
          <ChiaGamingArena initialTargetOpponent={activeSlug ? `@${activeSlug.replace(/^@/, '')}` : ''} />
        )}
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
