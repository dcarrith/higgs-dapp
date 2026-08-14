import React, { useState, useEffect, useRef } from 'react';
import { Search, Compass, Zap, FileText, Database, Shield, Users, TrendingUp, Sparkles, Heart, MessageSquare, ArrowRight, UserPlus, Check, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';

export default function ExploreHub({ setActiveTab, onNavigate }) {
  const { isConnected, connectWallet, followingUsers = {}, toggleFollowUser, addBosonToDataStore } = useWallet();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedField, setSelectedField] = useState('all');

  // Local state for trending bosons likes updates
  const [tbLikes, setTbLikes] = useState({});

  const handleLikeTrending = (bosonId, currentLikes) => {
    const newCount = (tbLikes[bosonId] ?? currentLikes) + 1;
    setTbLikes(prev => ({ ...prev, [bosonId]: newCount }));
    if (typeof addBosonToDataStore === 'function') {
      addBosonToDataStore({ id: bosonId, likes: newCount });
    }
  };

  const popularFields = [
    'Physics', 'Simulation', 'Mathematics', 'Engineering', 'Astrophysics', 'DeFi Protocols', 'DataLayer'
  ];

  const trendingBosons = [
    {
      id: 'tb_1',
      author: 'Dr. Quantum',
      username: '@DrQuantum',
      avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
      date: '2 hours ago',
      content: 'Achieved sub-20ms Merkle tree reconciliation speed across 100 DIG mirror nodes on testnet11!',
      likes: 42,
      replies: 12,
      field: 'DataLayer'
    },
    {
      id: 'tb_2',
      author: 'ChiaBuilder_99',
      username: '@ChiaBuilder99',
      avatar: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=400&q=80',
      date: '5 hours ago',
      content: 'Published new atomic offer file template for zero-escrow multi-asset swaps on Chia blockchain.',
      likes: 38,
      replies: 9,
      field: 'DeFi Protocols'
    },
    {
      id: 'tb_3',
      author: 'AstroPhysic_Lab',
      username: '@AstroLab',
      avatar: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80',
      date: '1 day ago',
      content: 'N-body dark matter simulation dataset anchored to DataLayer store 0x8f12...5a90.',
      likes: 64,
      replies: 15,
      field: 'Astrophysics'
    }
  ];

  const suggestedExplorers = [
    {
      id: 'exp_usr_1',
      name: 'Dr. Quantum',
      username: '@DrQuantum',
      field: 'DataLayer',
      avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80'
    },
    {
      id: 'exp_usr_2',
      name: 'ChiaBuilder_99',
      username: '@ChiaBuilder99',
      field: 'DeFi Protocols',
      avatar: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=400&q=80'
    },
    {
      id: 'exp_usr_3',
      name: 'AstroPhysic_Lab',
      username: '@AstroLab',
      field: 'Astrophysics',
      avatar: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80'
    },
    {
      id: 'exp_usr_4',
      name: 'NodeMaster_US',
      username: '@NodeMaster',
      field: 'Engineering',
      avatar: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=400&q=80'
    }
  ];

  const exploreItems = [
    {
      id: 'exp_1',
      title: 'Quantum Superposition Metadata Store',
      category: 'DataLayer',
      field: 'DataLayer',
      type: 'DataLayer Store',
      description: 'Merkle tree root store for tracking 3D particle positions across DIG mirror nodes.',
      stats: '12 DIG Mirrors',
      badge: 'Active',
      tabTarget: 'datalayer',
      storeData: {
        label: 'Quantum Superposition Metadata Store',
        storeId: '0x8f1234567890abcdef1234567890abcdef12345678',
        rootHash: '0x9a8f7e6d5c4b3a2f1e0d9c8b7a6f5e4d3c2b1a0f',
        mirrors: 12,
        kvPairs: { particle_3d_positions: 'synced', merkle_nodes: 100, active_matrix: 'true' }
      }
    },
    {
      id: 'exp_2',
      title: 'Quantum Entanglement #007 Offer',
      category: 'Offers',
      field: 'DeFi Protocols',
      type: 'Chia .offer File',
      description: 'Non-custodial asset swap for Legendary Quantum NFT asking 1.5 XCH.',
      stats: '1.5 XCH',
      badge: 'Escrowless',
      tabTarget: 'market'
    },
    {
      id: 'exp_3',
      title: 'DataLayer Merkle Tree Reconciliations',
      category: 'Fermions',
      field: 'Physics',
      type: 'Fermion Paper',
      description: 'Research publication detailing zero-latency delta replication over P2P CDN.',
      stats: '8 min read',
      badge: 'Published',
      tabTarget: 'fermions'
    },
    {
      id: 'exp_4',
      title: 'HIP-04 DIG Node Incentive Program',
      category: 'DAOs',
      field: 'Physics',
      type: 'DAO Proposal',
      description: 'Governance proposal allocating 5,000 HIGGS CAT tokens to node operators.',
      stats: '14,200 FOR',
      badge: 'Active Vote',
      tabTarget: 'groups'
    },
    {
      id: 'exp_5',
      title: 'Dr. Quantum Particle Emission',
      category: 'Bosons',
      field: 'DataLayer',
      type: 'Boson Particle',
      description: 'Cryptographically signed message on testnet11 regarding DataLayer mirror state.',
      stats: '24 Likes',
      badge: 'On-Chain',
      tabTarget: 'feed'
    },
    {
      id: 'exp_6',
      title: 'Chia Escrowless NFT Guild Cluster',
      category: 'DAOs',
      field: 'DeFi Protocols',
      type: 'Quantum Group',
      description: 'Research cluster focused on non-custodial offer files and atomic swap protocols.',
      stats: '89 Members',
      badge: 'Public Group',
      tabTarget: 'groups'
    },
    {
      id: 'exp_7',
      title: 'Dark Matter Simulation DataStore',
      category: 'DataLayer',
      field: 'Astrophysics',
      type: 'DIG Mirror Node',
      description: 'High-throughput P2P dataset mirror tracking 10^6 galactic particles.',
      stats: '842 Nodes',
      badge: 'Synced',
      tabTarget: 'dig-mirrors',
      storeData: {
        label: 'Dark Matter Simulation DataStore',
        storeId: '0x3b9a8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b',
        rootHash: '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b',
        mirrors: 842,
        kvPairs: { n_body_particles: 1000000, galaxy_halo: 'synced', P2P_DIG_nodes: 842 }
      }
    },
    {
      id: 'exp_8',
      title: 'Non-Local Decoherence Analysis',
      category: 'Fermions',
      field: 'Physics',
      type: 'Fermion Paper',
      description: 'Experimental evidence for rapid phase coherence preservation in testnet11.',
      stats: '12 min read',
      badge: 'Peer Reviewed',
      tabTarget: 'fermions'
    },
    {
      id: 'exp_9',
      title: 'Chialisp Smart Coin Registry Store',
      category: 'DataLayer',
      field: 'Mathematics',
      type: 'DataLayer Store',
      description: 'Formally verified Lisp-like smart coin puzzle hashes and cost estimation metrics.',
      stats: '42 Verified Puzzles',
      badge: 'Active',
      tabTarget: 'datalayer',
      storeData: {
        label: 'Chialisp Smart Coin Registry Store',
        storeId: '0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b',
        rootHash: '0x3f4e99d88c7b22e11a2b3c4d5e6f7a8b9c0d1e2f',
        mirrors: 42,
        kvPairs: { verified_puzzles: 42, compiler_version: 'v0.9.1', clvm_cost_max: 1100000000 }
      }
    },
    {
      id: 'exp_10',
      title: 'Cryogenic Qubit Coherence Pass Offer',
      category: 'Offers',
      field: 'Physics',
      type: 'Chia .offer File',
      description: 'Zero-escrow atomic swap offer for Level 3 VIP laboratory access credential asking 0.8 XCH.',
      stats: '0.8 XCH',
      badge: 'Escrowless',
      tabTarget: 'market'
    },
    {
      id: 'exp_11',
      title: 'Chialisp Smart Coin Dev Lab',
      category: 'DAOs',
      field: 'Mathematics',
      type: 'Research Cluster',
      description: 'Developer workspace for building formally verified Chialisp smart coin puzzles and automated state transition conditions.',
      stats: '112 Members',
      badge: 'Free Access',
      tabTarget: 'groups'
    },
    {
      id: 'exp_12',
      title: 'Quantum Computing & Qubit Alliance',
      category: 'DAOs',
      field: 'Physics',
      type: 'Quantum DAO',
      description: 'International consortium developing open-source quantum circuit compilers and cryogenic error correction algorithms.',
      stats: '76 Researchers',
      badge: '0.2 XCH/mo',
      tabTarget: 'groups'
    },
    {
      id: 'exp_13',
      title: 'Decoherence Suppression in Cryogenic Qubit Arrays',
      category: 'Fermions',
      field: 'Physics',
      type: 'Fermion Paper',
      description: 'Active error correction feedback loops suppressing phase noise in 64-qubit superconducting processors.',
      stats: '11 min read',
      badge: 'Peer Reviewed',
      tabTarget: 'fermions'
    },
    {
      id: 'exp_14',
      title: 'Sub-Atomic Particle Collision Archive',
      category: 'DataLayer',
      field: 'Simulation',
      type: 'DataLayer Store',
      description: 'High-energy hadron collision event analysis log stored in 512-byte DataLayer chunks.',
      stats: '85,420 Events',
      badge: 'Active',
      tabTarget: 'datalayer',
      storeData: {
        label: 'Sub-Atomic Particle Collision Archive',
        storeId: '0x5d6e11f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4',
        rootHash: '0x8a9b77c25d6e11f03a4b5c6d7e8f9a0b1c2d3e4f',
        mirrors: 64,
        kvPairs: { events_logged: 85420, energy_tev: 13.6, CERN_sync: '100%' }
      }
    },
    {
      id: 'exp_15',
      title: 'Chialisp Curry Puzzle Artifact Offer',
      category: 'Offers',
      field: 'Mathematics',
      type: 'Chia .offer File',
      description: 'Atomic swap offer for Legendary curried puzzle hash artifact asking 4.2 XCH.',
      stats: '4.2 XCH',
      badge: 'Escrowless',
      tabTarget: 'market'
    },
    {
      id: 'exp_16',
      title: 'HIP-04 DIG Mirror Node Latency Benchmarks',
      category: 'Fermions',
      field: 'Engineering',
      type: 'Fermion Paper',
      description: 'Comprehensive performance benchmarks comparing global P2P replication speeds across 100+ DIG mirror nodes.',
      stats: '5 min read',
      badge: 'Benchmark',
      tabTarget: 'fermions'
    },
    {
      id: 'exp_17',
      title: 'Decentralized Identity Indexer Store',
      category: 'DataLayer',
      field: 'Simulation',
      type: 'DataLayer Store',
      description: 'W3C-compliant decentralized identity credential indexer anchored to Chia DataLayer tree roots.',
      stats: '185 Verified DIDs',
      badge: 'Active',
      tabTarget: 'datalayer',
      storeData: {
        label: 'Decentralized Identity Indexer Store',
        storeId: '0x11e288f933b466c722a133b455c688d999e077f8',
        rootHash: '0x99e077f844d355c233b466c711e288f955c233b4',
        mirrors: 185,
        kvPairs: { verified_dids: 185, schema_version: 'W3C-v1.0' }
      }
    },
    {
      id: 'exp_18',
      title: 'Zero-Knowledge Proofs in Confidential DataLayer Stores',
      category: 'Fermions',
      field: 'Mathematics',
      type: 'Fermion Paper',
      description: 'Integrating zk-SNARK verifiers into Chia puzzle hashes to prove dataset authenticity without revealing raw data values.',
      stats: '12 min read',
      badge: 'Peer Reviewed',
      tabTarget: 'fermions'
    }
  ];

  const toggleFollow = (userId) => {
    setFollowingUsers(prev => ({
      ...prev,
      [userId]: !prev[userId]
    }));
  };

  const filteredItems = exploreItems.filter(item => {
    const matchesFilter = activeFilter === 'All' || item.category === activeFilter;
    const matchesSearch = !searchTerm.trim() || 
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesField = selectedField === 'all' || 
      item.field?.toLowerCase() === selectedField.toLowerCase() ||
      item.category?.toLowerCase() === selectedField.toLowerCase();
    return matchesFilter && matchesSearch && matchesField;
  });

  const [visibleCount, setVisibleCount] = useState(6);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const sentinelRef = useRef(null);

  const displayedItems = filteredItems.slice(0, visibleCount);
  const hasMore = visibleCount < filteredItems.length;

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setTimeout(() => {
      setVisibleCount(prev => Math.min(prev + 3, filteredItems.length));
      setIsLoadingMore(false);
    }, 600);
  };

  useEffect(() => {
    if (!sentinelRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingMore) {
          handleLoadMore();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, filteredItems.length]);

  const filteredTrendingBosons = trendingBosons.filter(item => {
    if (selectedField === 'all') return true;
    return item.field?.toLowerCase() === selectedField.toLowerCase();
  });

  const getBosonTargetTab = (field) => {
    if (field === 'DataLayer') return 'datalayer';
    if (field === 'DeFi Protocols') return 'market';
    if (field === 'Astrophysics') return 'fermions';
    return 'feed';
  };

  return (
    <div className="w-full max-w-full space-y-4 pb-16 font-sans min-w-0 box-border relative z-10">
      {/* Search Input Bar at Top */}
      <div className="relative w-full font-mono z-10">
        <Search className="w-5 h-5 text-cyan-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          placeholder="Search keywords, Merkle hashes, or offer assets..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-black/60 border border-violet-500/30 rounded-2xl py-3.5 pl-12 pr-4 text-xs text-white placeholder-violet-300/40 focus:outline-none focus:border-cyan-400 transition-all font-mono shadow-[0_0_20px_rgba(139,92,246,0.1)]"
        />
      </div>

      {/* POPULAR SCIENTIFIC FIELD FILTER PILLS BAR */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar font-mono text-xs relative z-10">
        <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest mr-1 flex items-center gap-1 shrink-0">
          <Compass className="w-4 h-4 text-cyan-400" /> Fields:
        </span>
        <button
          onClick={() => setSelectedField('all')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
            selectedField === 'all'
              ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
              : 'bg-violet-950/40 border border-violet-500/30 text-violet-200 hover:text-white hover:bg-violet-900/60'
          }`}
        >
          All Fields
        </button>
        {popularFields.map((field) => (
          <button
            key={field}
            onClick={() => setSelectedField(field)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
              selectedField.toLowerCase() === field.toLowerCase()
                ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                : 'bg-violet-950/40 border border-violet-500/30 text-violet-200 hover:text-white hover:bg-violet-900/60'
            }`}
          >
            #{field}
          </button>
        ))}
      </div>

      {/* SECTION 2: TRENDING BOSONS GRID */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            <span>Trending Bosons</span>
          </h3>
          <button
            onClick={() => setActiveTab && setActiveTab('feed')}
            className="text-xs font-mono text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>View Galactic Feed</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {filteredTrendingBosons.map((tb) => (
            <div
              key={tb.id}
              onClick={() => {
                if (onNavigate) {
                  onNavigate('feed', tb.content || tb.author);
                } else if (setActiveTab) {
                  setActiveTab('feed', tb.content || tb.author);
                }
              }}
              className="holographic-panel p-5 rounded-2xl border border-violet-500/30 hover:border-cyan-400/60 transition-all cursor-pointer space-y-4 flex flex-col justify-between group"
            >
              <div className="space-y-3">
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onNavigate) {
                      onNavigate('profile', tb.username || tb.author);
                    } else if (setActiveTab) {
                      setActiveTab('profile', tb.username || tb.author);
                    }
                  }}
                  className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer w-fit"
                  title={`View ${tb.author}'s profile`}
                >
                  <img src={tb.avatar} alt={tb.author} className="w-10 h-10 rounded-full object-cover border border-cyan-500/40" />
                  <div>
                    <div className="font-bold text-white text-sm group-hover:text-cyan-300 transition-colors">{tb.author}</div>
                    <div className="text-[11px] font-mono text-cyan-400 hover:underline">{tb.username} • {tb.date}</div>
                  </div>
                </div>
                <p className="text-slate-300 text-xs leading-relaxed font-sans line-clamp-3">{tb.content}</p>
              </div>

              <div className="flex items-center gap-4 pt-3 border-t border-violet-500/20 font-mono text-xs text-slate-400">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLikeTrending(tb.id, tb.likes);
                  }}
                  className="flex items-center gap-1.5 text-pink-400 font-bold hover:text-pink-300 transition-colors cursor-pointer"
                  title="Like Boson"
                >
                  <Heart className="w-3.5 h-3.5 fill-pink-400/20" /> {tbLikes[tb.id] ?? tb.likes}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onNavigate) {
                      onNavigate('feed', tb.content || tb.author);
                    } else if (setActiveTab) {
                      setActiveTab('feed', tb.content || tb.author);
                    }
                  }}
                  className="flex items-center gap-1.5 text-cyan-400 font-bold hover:text-cyan-300 transition-colors cursor-pointer"
                  title="Reply / View Discussion"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> <span>{tb.replies}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 3: SUGGESTED EXPLORERS GRID */}
      <div className="space-y-4">
        <h3 className="text-xl font-bold text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-violet-400" />
          <span>Suggested Explorers</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {suggestedExplorers.map((usr) => {
            const isFollowing = !!followingUsers[usr.id];
            return (
              <div
                key={usr.id}
                onClick={() => {
                  if (onNavigate) {
                    onNavigate('profile', usr.username || usr.name);
                  } else if (setActiveTab) {
                    setActiveTab('profile', usr.username || usr.name);
                  }
                }}
                className="holographic-panel p-5 rounded-2xl border border-violet-500/30 hover:border-cyan-400/60 transition-all cursor-pointer text-center space-y-3 flex flex-col items-center justify-between group"
              >
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-cyan-400/60 shadow-[0_0_15px_rgba(0,255,255,0.2)] group-hover:scale-105 transition-transform">
                  <img src={usr.avatar} alt={usr.name} className="w-full h-full object-cover" />
                </div>
                <div className="space-y-0.5">
                  <h4 className="font-bold text-white text-sm group-hover:text-cyan-300 transition-colors">{usr.name}</h4>
                  <div className="text-[11px] font-mono text-cyan-400">{usr.username}</div>
                  <div className="text-[10px] font-mono text-slate-400">#{usr.field}</div>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isConnected) {
                      connectWallet();
                      return;
                    }
                    if (toggleFollowUser) {
                      toggleFollowUser(usr.id);
                    }
                  }}
                  className={`w-full py-2 rounded-full text-xs font-bold font-mono transition-all cursor-pointer ${
                    !isConnected
                      ? 'bg-black/50 border border-slate-700 text-slate-400 hover:border-cyan-500/50 hover:text-cyan-300'
                      : isFollowing
                      ? 'bg-slate-800 text-slate-200 border border-slate-600 hover:bg-slate-700 hover:text-red-300'
                      : 'btn-quantum-primary text-black'
                  }`}
                >
                  {!isConnected ? 'Connect to Follow' : isFollowing ? 'Unfollow' : 'Follow'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 4: UNIVERSAL MATRIX DISCOVERY GRID */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyan-400" />
            <span>Universal Discovery Matrix</span>
          </h3>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar font-mono text-xs">
            {['All', 'DataLayer', 'Offers', 'Fermions', 'DAOs', 'Bosons'].map((f) => (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className={`px-3 py-1 rounded-full font-bold transition-all cursor-pointer ${
                  activeFilter === f
                    ? 'bg-cyan-400 text-black shadow-[0_0_12px_rgba(0,255,255,0.4)]'
                    : 'bg-black/40 border border-violet-500/30 text-slate-300 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedItems.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                if (onNavigate) {
                  onNavigate(item.tabTarget, item.title);
                } else if (setActiveTab) {
                  setActiveTab(item.tabTarget, item.title);
                }
              }}
              className="holographic-panel p-5 rounded-2xl border border-violet-500/30 hover:border-cyan-400/60 transition-all cursor-pointer space-y-3 flex flex-col justify-between group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-cyan-400 font-bold uppercase">{item.type}</span>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-500/30 text-[10px]">{item.badge}</span>
                </div>
                <h4 className="font-bold text-white text-base group-hover:text-cyan-300 transition-colors">{item.title}</h4>
                <p className="text-slate-300 text-xs leading-relaxed line-clamp-2">{item.description}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-violet-500/20 text-xs font-mono text-slate-400">
                <span>{item.stats}</span>
                <ArrowRight className="w-4 h-4 text-cyan-400 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          ))}

          {/* DIG DATASTORE INFINITE SCROLL & LAZY LOADING STREAMING INDICATOR */}
          <div ref={sentinelRef} className="col-span-full pt-4 pb-8 text-center font-mono">
            {isLoadingMore ? (
              <div className="p-4 rounded-2xl bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs flex items-center justify-center gap-2 animate-pulse w-fit mx-auto shadow-[0_0_15px_rgba(0,255,255,0.2)]">
                <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin" />
                <span>Streaming next Universal Matrix DIG DataStore chunk...</span>
              </div>
            ) : hasMore ? (
              <button
                onClick={handleLoadMore}
                className="px-6 py-2.5 rounded-full bg-black/60 border border-cyan-500/30 text-cyan-400 hover:text-white hover:border-cyan-400 transition-all text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                ↓ Load Next DIG DataStore Chunk ({filteredItems.length - visibleCount} remaining)
              </button>
            ) : (
              <div className="text-slate-400 text-xs flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>All DIG DataStore discovery items synced across P2P DIG mirrors</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
