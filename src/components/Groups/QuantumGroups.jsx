import React, { useState, useEffect, useRef } from 'react';
import { Users, Search, Plus, ShieldCheck, Database, Sparkles, CheckCircle2, ArrowLeft, Coins, Lock, Activity, Info, Layers, Cpu, Send, Copy, Check, Image as ImageIcon, Tag, ArrowRight, RefreshCw, X, Bot, Award, ShieldAlert, Terminal, Trash2, Edit3, Upload } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { slugify, buildHashRoute } from '../../utils/urlUtils';
import { updateSocialGraph, buildGroupSocialMetadata } from '../../utils/socialGraph';
import { queryQuarkyFactCheck } from '../../services/quarkyFactCheckService';
import { evaluateContentSafety } from '../../services/quarkyAegisModeratorService';
import {
  OBSERVER_AGENT_DID,
  OBSERVER_AGENT_HANDLE,
  detectSocialOrDisputeQuery,
  assembleObserverFactSheet
} from '../../services/verifiableSocialReasoningService';
import ObserverReplyInsight, { AegisTrajectoryBanner } from '../Common/ObserverReplyInsight';
import { getXcHandleForAddress } from '../../services/xcHandleService';
import RueGroupDaoPanel from '../DAO/RueGroupDaoPanel';
import { getOrCreateGroupRueDao } from '../../services/rueDaoService';
import {
  getActiveSubscription,
  createOfferSubscription,
  cancelSubscription,
  toggleSubscriptionAutoRenew,
  getGroupWallets,
  addGroupWallet
} from '../../services/web2ParityService';

const AI_AGENT_MODELS = [
  {
    id: 'Quarky AI (AMD Ryzen Stryx HALO)',
    name: 'Quarky AI Agent',
    role: 'Stryx HALO Research & Fact-Check Companion',
    avatar: '⚛️',
    defaultRules: 'Queries AMD Ryzen Stryx HALO LLM for research assistance and cross-domain fact-checking.'
  },
  {
    id: 'Higgs Aegis (Rule-Enforcer v3.2)',
    name: 'Higgs Aegis Agent',
    role: 'Protocol Rule Enforcement & Safety Shield',
    avatar: '🛡️',
    defaultRules: 'Enforces Higgs.global protocol rules, quarantines abusive payloads and flags policy violations.'
  },
  {
    id: 'Auto-FactChecker (Chia DataLayer Verified)',
    name: 'Auto-FactChecker Agent',
    role: 'DataLayer Verified Claim Auditor',
    avatar: '✅',
    defaultRules: 'Verifies claims against Chia DataLayer Merkle store records before allowing propagation.'
  }
];

const SAMPLE_RESEARCHER_POOL = [
  {
    name: 'Dr. Quantum',
    username: '@DrQuantum',
    address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
    rank: 'CHIEF ARCHITECT',
    level: 10,
    xp: 12500,
    badge: 'FOUNDER & CHIEF ARCHITECT',
    badgeIcon: '🛡️',
    proposalsVoted: 28,
    signalsEmitted: 54,
    swapsExecuted: 14,
    reliability: '99.9%',
    badgesEarned: [
      { id: 'b1', name: 'Founding Pioneer', icon: '🛡️', desc: 'Created cluster DataLayer store' },
      { id: 'b2', name: 'Governance Sentinel', icon: '🏛️', desc: 'Voted on >20 DAO proposals' },
      { id: 'b3', name: 'Chialisp Lisp Master', icon: '⚡', desc: 'Executed 10+ smart coin spends' },
      { id: 'b4', name: 'Merkle Tree Seeder', icon: '🌳', desc: 'Maintained 99.9% DIG sync uptime' }
    ]
  },
  {
    name: 'ChiaBuilder_99',
    username: '@ChiaBuilder99',
    address: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
    rank: 'SMART COIN ARCHITECT',
    level: 8,
    xp: 6800,
    badge: 'SMART COIN ARCHITECT',
    badgeIcon: '⚡',
    proposalsVoted: 21,
    signalsEmitted: 36,
    swapsExecuted: 9,
    reliability: '99.7%',
    badgesEarned: [
      { id: 'b3', name: 'Chialisp Lisp Master', icon: '⚡', desc: 'Executed 10+ smart coin spends' },
      { id: 'b2', name: 'Governance Sentinel', icon: '🏛️', desc: 'Voted on >20 DAO proposals' }
    ]
  },
  {
    name: 'AstroPhysic_Lab',
    username: '@AstroLab',
    address: 'xch1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9',
    rank: 'QUANTUM PROVER',
    level: 7,
    xp: 4900,
    badge: 'QUANTUM PROVER',
    badgeIcon: '⚛️',
    proposalsVoted: 16,
    signalsEmitted: 24,
    swapsExecuted: 6,
    reliability: '99.5%',
    badgesEarned: [
      { id: 'b5', name: 'ZK Proof Verifier', icon: '⚛️', desc: 'Verified 15+ zk-SNARK payloads' }
    ]
  },
  {
    name: 'NodeMaster_US',
    username: '@NodeMaster',
    address: 'xch1e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2',
    rank: 'VALIDATOR & GOVERNOR',
    level: 6,
    xp: 3400,
    badge: 'VALIDATOR & GOVERNOR',
    badgeIcon: '🏛️',
    proposalsVoted: 19,
    signalsEmitted: 18,
    swapsExecuted: 4,
    reliability: '99.8%',
    badgesEarned: [
      { id: 'b2', name: 'Governance Sentinel', icon: '🏛️', desc: 'Voted on >20 DAO proposals' }
    ]
  },
  {
    name: 'ChialispGuru',
    username: '@ChialispGuru',
    address: 'xch1z9x8c7v6b5n4m3a2s1d0f9g8h7j6k5l4p3o2',
    rank: 'DATA-LAYER ARCHITECT',
    level: 5,
    xp: 2200,
    badge: 'DATA-LAYER ARCHITECT',
    badgeIcon: '🌳',
    proposalsVoted: 11,
    signalsEmitted: 17,
    swapsExecuted: 3,
    reliability: '99.2%',
    badgesEarned: [
      { id: 'b4', name: 'Merkle Tree Seeder', icon: '🌳', desc: 'Maintained 99.9% DIG sync uptime' }
    ]
  },
  {
    name: 'SubAtomic_X',
    username: '@SubAtomicX',
    address: 'xch1k8j7h6g5f4d3s2a1p0o9i8u7y6t5r4e3w2q1',
    rank: 'COHERENCE SCHOLAR',
    level: 3,
    xp: 980,
    badge: 'COHERENCE SCHOLAR',
    badgeIcon: '🔬',
    proposalsVoted: 7,
    signalsEmitted: 12,
    swapsExecuted: 2,
    reliability: '98.9%',
    badgesEarned: [
      { id: 'b6', name: 'Coherence Scholar', icon: '🔬', desc: 'Published research citations' }
    ]
  }
];

export default function QuantumGroups({ initialSlug = '' }) {
  const { isConnected, address, did, profile, dataStores, userStoreId, addGroupToDataStore, signMessage, connectWallet, balances, quarkyEndpoint, quarkyToken, quarkyModel, comfyUiEndpoint, isAdmin, isHiggsDaoFounder } = useWallet();

  const quantumGroupsStore = dataStores?.find(ds => ds.storeName === 'Quantum Groups & DAO Registry');

  // Search & Filter Pill States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedField, setSelectedField] = useState('all'); // 'all' | 'Physics' | 'Simulation' | 'Mathematics' | 'Engineering' | 'Astrophysics' | 'DeFi Protocols' | 'DataLayer'
  const [selectedType, setSelectedType] = useState('all'); // 'all' | 'standard' | 'dao' | 'joined'

  const [activeView, setActiveView] = useState('list'); // 'list' | 'detail' | 'create'
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [detailSubTab, setDetailSubTab] = useState('feed'); // 'feed' | 'members' | 'about' | 'assets' | 'dao'

  // Tracks the last slug for which we auto-scrolled to top on entering its detail
  // view. The 3s P2P relay re-syncs `groups` with a fresh array reference, which
  // re-runs the initialSlug effect below; without this guard the user would be
  // yanked back to the top every few seconds, preventing manual scroll-down.
  const slugScrollRef = useRef('');

  // Modal States
  const [selectedMemberModal, setSelectedMemberModal] = useState(null);
  const [selectedAiAgentModal, setSelectedAiAgentModal] = useState(null);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiFormAgent, setAiFormAgent] = useState('Quarky AI (AMD Ryzen Stryx HALO)');
  const [aiFormAutonomy, setAiFormAutonomy] = useState('Active Moderation');
  const [aiFormDirectives, setAiFormDirectives] = useState('');
  const [aiFormError, setAiFormError] = useState(null);

  // Emitter Attachment & Modal States inside Group Feed
  const [attachedImage, setAttachedImage] = useState(null);
  const [attachedNft, setAttachedNft] = useState(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showNftPicker, setShowNftPicker] = useState(false);
  const [imageTab, setImageTab] = useState('url'); // 'url' | 'upload'
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isEmitting, setIsEmitting] = useState(false);

  // Author Edit & Delete States inside Group Feed
  const [editingActivityId, setEditingActivityId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editImage, setEditImage] = useState(null);
  const [editNft, setEditNft] = useState(null);
  const [deletingActivityId, setDeletingActivityId] = useState(null);
  const [lightboxImageUrl, setLightboxImageUrl] = useState(null);

  const getAgentActionLogs = (agent) => {
    if (!agent) return [];
    if (Array.isArray(agent.actionLogs) && agent.actionLogs.length > 0) {
      return agent.actionLogs;
    }
    return [
      { id: 'log_1', type: 'VERIFIED', text: `Verified 32-byte Merkle tree root hash for proposal HIP-04`, time: '2 mins ago', status: 'SUCCESS' },
      { id: 'log_2', type: 'AUDITED', text: `Audited Chialisp smart coin puzzle hash spent condition`, time: '18 mins ago', status: 'SUCCESS' },
      { id: 'log_3', type: 'ENFORCED', text: `Quarantined unverified payload injection from untrusted DIG peer`, time: '42 mins ago', status: 'SHIELDED' },
      { id: 'log_4', type: 'REPUTATION', text: `Evaluated contribution XP score & rank progression for cluster members`, time: '1 hour ago', status: 'INFO' },
      { id: 'log_5', type: 'TIMELOCK', text: `Verified 6-block timelock delay condition on proposal consensus script`, time: '2 hours ago', status: 'SUCCESS' }
    ];
  };

  // Broadcast Form State inside Group Feed
  const [broadcastText, setBroadcastText] = useState('');
  const [isSubmittingBroadcast, setIsSubmittingBroadcast] = useState(false);

  // Group Creation Form State
  const [isDaoType, setIsDaoType] = useState(false);
  const [rueGovernanceMode, setRueGovernanceMode] = useState('token_weighted');
  const [groupName, setGroupName] = useState('');
  const [groupField, setGroupField] = useState('Physics');
  const [groupDescription, setGroupDescription] = useState('');
  const [treasuryXch, setTreasuryXch] = useState('10.0');

  // Group Subscription & Multi-Wallet Registry State
  const [subRefreshTick, setSubRefreshTick] = useState(0);
  const [groupWalletLabel, setGroupWalletLabel] = useState('');
  const [groupWalletAddr, setGroupWalletAddr] = useState('');
  const [groupWalletErr, setGroupWalletErr] = useState('');

  // Proposal Creation State for DAOs
  const [newPropTitle, setNewPropTitle] = useState('');
  const [newPropDesc, setNewPropDesc] = useState('');

  const [copiedAddr, setCopiedAddr] = useState(false);

  const fieldsList = [
    'Physics', 'Simulation', 'Mathematics', 'Engineering', 'Astrophysics', 'DeFi Protocols', 'DataLayer'
  ];

  const initialGroupsFromDig = quantumGroupsStore?.kvPairs?.payload ? JSON.parse(quantumGroupsStore.kvPairs.payload) : [];

  const [groups, setGroups] = useState(initialGroupsFromDig.length > 0 ? initialGroupsFromDig : [
    {
      id: 'grp_higgs_official',
      name: 'Higgs.global Official DAO',
      slug: 'higgs-global-official-dao',
      field: 'Physics',
      isDao: true,
      membersCount: 1420,
      subscriptionFee: 'Free Access',
      description: 'The official founding governance collective for Higgs.global. Governing protocol parameters, P2P DIG DataLayer node incentives, and Quarky AI HALO LLM verification.',
      bannerImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
      avatarImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
      dataProcessed: '100.0 PB',
      syncRate: '100.0%',
      isJoined: true,
      joinFee: 'No Join Fee',
      treasuryXch: 1000000.0,
      chiaAddress: 'xch1higgsofficialdao1234567890abcdefghijklmn',
      creator: 'did:chia:drquantum',
      creatorName: 'Dr. Quantum',
      creatorUsername: '@DrQuantum',
      storeId: 'local-higgs-global-official-dao', // local relay identity — sovereign store allocated at anchor time
      daoRules: { timelockBlocks: 6, passPercentage: 66, minProposalAmount: '1,000,000 mojos' },
      members: [
        { id: 'm_quantum', name: 'Dr. Quantum', username: '@DrQuantum', address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0', rank: 'FOUNDER & CHIEF ARCHITECT', badge: 'FOUNDER & CHIEF ARCHITECT', badgeIcon: '🛡️', level: 10, xp: 25000, proposalsVoted: 142, signalsEmitted: 320, swapsExecuted: 45, reliability: '100.0%' },
        { id: 'm_demo', name: 'Demo Researcher', username: '@demo', address: 'xch1demo1234567890abcdefghijklmnopqrstuvwx', rank: 'FOUNDER & GOVERNOR', badge: 'FOUNDER & GOVERNOR', badgeIcon: '👑', level: 10, xp: 24500, proposalsVoted: 138, signalsEmitted: 295, swapsExecuted: 40, reliability: '99.9%' }
      ],
      aiModerators: [
        {
          id: 'ai_mod_quarky',
          name: 'Quarky AI Agent',
          role: 'Stryx AI HALO General Research & Fact-Check Companion',
          avatar: '⚛️',
          status: 'ACTIVE',
          rulesEnforced: 'Listens for @quarky mentions. Queries AMD Ryzen Stryx HALO LLM to answer any question, aid in research, and perform fact-checks across all domains.',
          activityCount: 520,
          lastAction: 'Answered research inquiry via Stryx HALO LLM (Just now)'
        }
      ],
      activity: [
        { id: 'act_higgs_1', author: 'Dr. Quantum', username: '@DrQuantum', text: 'Official Higgs.global DAO governance token allocation & DIG DataStore verification initialized.', time: '1 hour ago', likes: 250 }
      ],
      assets: [],
      proposals: []
    },
    {
      id: 'grp_101',
      name: 'Quantum DataLayer Researchers',
      slug: 'quantum-datalayer-researchers',
      field: 'DataLayer',
      isDao: true,
      membersCount: 142,
      subscribersCount: 42,
      subscriptionFee: 'Free Access',
      description: 'Decentralized collective of DIG node operators and DataLayer Merkle tree researchers optimizing P2P synchronization.',
      bannerImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
      avatarImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
      dataProcessed: '4.2 PB',
      syncRate: '99.9%',
      isJoined: true,
      joinFee: 'No Join Fee',
      treasuryXch: 450.5,
      chiaAddress: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      creator: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      creatorName: 'Dr. Quantum',
      creatorUsername: '@DrQuantum',
      creatorAvatar: '',
      storeId: 'local-quantum-datalayer-researchers',
      daoRules: { timelockBlocks: 6, passPercentage: 66, minProposalAmount: '1,000,000 mojos' },
      members: [
        { id: 'm1', name: 'Dr. Quantum', username: '@DrQuantum', address: 'xch1q8x9...', rank: 'Founder', avatar: '' }
      ],
      activity: [
        { id: 'act_1', author: 'Dr. Quantum', username: '@DrQuantum', text: 'Merkle tree sync completed for DIG Node #142.', time: '10 mins ago', likes: 12 }
      ],
      assets: [
        { id: 'ast_1', type: 'DataStore', name: 'DIG Synchronization Protocol Feed', storeId: 'local-quantum-datalayer-researchers', image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80' },
        { id: 'ast_2', type: 'NFT Offer', name: 'Quantum Boson #001 (.offer)', price: '1.5 XCH', image: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=400&q=80' }
      ],
      proposals: [
        {
          id: 'prop_1',
          title: 'HIP-04 DIG Node Incentive Program',
          description: 'Allocate 5,000 HIGGS CAT tokens to node operators maintaining >99.9% uptime across the P2P CDN.',
          votesFor: 14200,
          votesAgainst: 850,
          status: 'Active',
          userVoted: null
        }
      ]
    },
    {
      id: 'grp_102',
      name: 'Chia Escrowless NFT Guild',
      slug: 'chia-escrowless-nft-guild',
      field: 'DeFi Protocols',
      isDao: false,
      description: 'Guild focused on non-custodial offer files, BLS signature aggregation, and atomic swap protocols.',
      bannerImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
      avatarImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=400&q=80',
      membersCount: 89,
      subscribersCount: 30,
      dataProcessed: '1.2 PB',
      syncRate: '98.5%',
      isJoined: false,
      subscriptionFee: '0.05 XCH / mo',
      joinFee: 'No Join Fee',
      treasuryXch: 0,
      chiaAddress: 'xch1nftguild1234567890abcdefghijklmnopqrstuv',
      creator: 'did:chia:builder123',
      creatorName: 'ChiaBuilder_99',
      creatorUsername: '@ChiaBuilder99',
      creatorAvatar: '',
      storeId: 'local-chia-escrowless-nft-guild',
      daoRules: null,
      members: [
        { id: 'm1', name: 'ChiaBuilder_99', username: '@ChiaBuilder99', address: 'xch1nftguild...', rank: 'Founder', avatar: '' }
      ],
      activity: [],
      assets: [],
      proposals: []
    },
    {
      id: 'grp_103',
      name: 'Astrophysics Simulation Pod',
      slug: 'astrophysics-simulation-pod',
      field: 'Astrophysics',
      isDao: true,
      description: 'Distributed supercomputing cluster simulating N-body dark matter halos and black hole accretion disks on DataLayer.',
      bannerImage: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1200&q=80',
      avatarImage: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80',
      membersCount: 64,
      subscribersCount: 28,
      dataProcessed: '12.4 PB',
      syncRate: '99.8%',
      isJoined: false,
      subscriptionFee: 'Free Access',
      joinFee: 'No Join Fee',
      treasuryXch: 120.0,
      chiaAddress: 'xch1astro1234567890abcdefghijklmnopqrstuvwx',
      creator: 'did:chia:astro123',
      creatorName: 'AstroPhysic_Lab',
      creatorUsername: '@AstroLab',
      creatorAvatar: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80',
      storeId: 'local-astrophysics-simulation-pod',
      daoRules: { timelockBlocks: 5, passPercentage: 60, minProposalAmount: '500,000 mojos' },
      members: [
        { id: 'm1', name: 'AstroPhysic_Lab', username: '@AstroLab', address: 'xch1astro...', rank: 'Founder', avatar: '' }
      ],
      activity: [
        { id: 'act_4', author: 'AstroPhysic_Lab', username: '@AstroLab', text: 'Completed 10^6 particle simulation of Andromeda collision.', time: '3 hours ago', likes: 19 }
      ],
      assets: [],
      proposals: [
        {
          id: 'prop_2',
          title: 'GPU Cluster Upgrade Grant',
          description: 'Fund 50 XCH from treasury for high-performance GPU nodes.',
          votesFor: 8500,
          votesAgainst: 120,
          status: 'Active',
          userVoted: null
        }
      ]
    },
    {
      id: 'grp_104',
      name: 'Neural Quantum Echoes Lab',
      slug: 'neural-quantum-echoes',
      field: 'Physics',
      isDao: false,
      description: 'Theoretical research group exploring non-local entanglements and quantum decoherence metrics in Web3 protocols.',
      bannerImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
      avatarImage: 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=400&q=80',
      membersCount: 112,
      subscribersCount: 45,
      dataProcessed: '3.1 PB',
      syncRate: '100.0%',
      isJoined: true,
      subscriptionFee: 'Free Access',
      joinFee: 'No Join Fee',
      treasuryXch: 0,
      chiaAddress: 'xch1quantum1234567890abcdefghijklmnopqrstuv',
      creator: 'did:chia:quantum123',
      creatorName: 'Quantum_Scholar',
      creatorUsername: '@QuantumScholar',
      creatorAvatar: '',
      storeId: 'local-neural-quantum-echoes',
      daoRules: null,
      members: [
        { id: 'm1', name: 'Quantum_Scholar', username: '@QuantumScholar', address: 'xch1quantum...', rank: 'Founder', avatar: '' }
      ],
      activity: [
        { id: 'act_5', author: 'Quantum_Scholar', username: '@QuantumScholar', text: 'New Fermion pre-print on wave-function collapse published.', time: '1 day ago', likes: 31 }
      ],
      assets: [],
      proposals: []
    },
    {
      id: 'grp_105',
      name: 'Chia CAT Token Governance Guild',
      slug: 'cat-token-governance',
      field: 'DeFi Protocols',
      isDao: true,
      description: 'Alliance of CAT token issuers establishing multi-asset liquidity pools and zero-counterparty swap standards.',
      bannerImage: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=1200&q=80',
      avatarImage: 'https://images.unsplash.com/photo-1622979135225-d2ba269bc1bd?auto=format&fit=crop&w=400&q=80',
      membersCount: 230,
      subscribersCount: 98,
      dataProcessed: '8.7 PB',
      syncRate: '99.9%',
      isJoined: false,
      subscriptionFee: '1.0 XCH / mo',
      joinFee: '2.0 XCH',
      treasuryXch: 890.0,
      chiaAddress: 'xch1catgov1234567890abcdefghijklmnopqrstuvw',
      creator: 'did:chia:catgov123',
      creatorName: 'CAT_Whale_01',
      creatorUsername: '@CATWhale',
      creatorAvatar: '',
      storeId: 'local-cat-token-governance',
      daoRules: { timelockBlocks: 2, passPercentage: 51, minProposalAmount: '2,000,000 mojos' },
      members: [
        { id: 'm1', name: 'CAT_Whale_01', username: '@CATWhale', address: 'xch1catgov...', rank: 'Founder', avatar: '' }
      ],
      activity: [
        { id: 'act_6', author: 'CAT_Whale_01', username: '@CATWhale', text: 'HIGGS CAT token pool reserve rebalanced.', time: '4 hours ago', likes: 25 }
      ],
      assets: [],
      proposals: []
    },
    {
      id: 'grp_106',
      name: 'P2P DIG CDN Node Operators',
      slug: 'dig-cdn-operators',
      field: 'Engineering',
      isDao: false,
      description: 'Hardware node operators maintaining sub-30ms P2P mirror ping latencies across global edge servers.',
      bannerImage: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80',
      avatarImage: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=400&q=80',
      membersCount: 95,
      subscribersCount: 40,
      dataProcessed: '15.1 PB',
      syncRate: '100.0%',
      isJoined: true,
      subscriptionFee: 'Free Access',
      joinFee: 'No Join Fee',
      treasuryXch: 0,
      chiaAddress: 'xch1dignode1234567890abcdefghijklmnopqrstuv',
      creator: 'did:chia:dignode123',
      creatorName: 'NodeMaster_US',
      creatorUsername: '@NodeMaster',
      creatorAvatar: '',
      storeId: 'local-dig-cdn-operators',
      daoRules: null,
      members: [
        { id: 'm1', name: 'NodeMaster_US', username: '@NodeMaster', address: 'xch1dignode...', rank: 'Founder', avatar: '' }
      ],
      activity: [
        { id: 'act_7', author: 'NodeMaster_US', username: '@NodeMaster', text: 'Added 10 new high-speed mirror nodes in Tokyo region.', time: '6 hours ago', likes: 18 }
      ],
      assets: [],
      proposals: []
    }
  ]);

  // Merge and deduplicate group payloads across primary registry store, active sovereign store, and all subscribed DataStores
  const loadMergedGroupsFromDig = (stores, initialSeedFallback = []) => {
    const map = new Map();

    const processGroupList = (groupList) => {
      if (!Array.isArray(groupList)) return;
      for (const g of groupList) {
        if (!g || !g.name) continue;
        const key = (g.slug || slugify(g.name || '') || g.id || '').toLowerCase();
        const existing = map.get(key);

        const joinedUsersArr = Array.isArray(g.joinedUsers) ? [...g.joinedUsers] : [];
        const membersArr = Array.isArray(g.members) ? [...g.members] : [];

        if (!existing) {
          map.set(key, {
            ...g,
            joinedUsers: joinedUsersArr,
            members: membersArr
          });
        } else {
          // Combine joinedUsers without duplicates
          const combinedJoined = Array.from(new Set([
            ...(existing.joinedUsers || []),
            ...joinedUsersArr
          ]));

          // Deduplicate members array by username or ID
          const membersMap = new Map();
          (existing.members || []).forEach(m => membersMap.set(m.username || m.id, m));
          membersArr.forEach(m => membersMap.set(m.username || m.id, m));

          // Deduplicate activity stream by id or text (incoming g overwrites existing)
          const activityMap = new Map();
          (existing.activity || []).forEach(a => activityMap.set(a.id || a.text, a));
          (g.activity || []).forEach(a => activityMap.set(a.id || a.text, a));

          // Deduplicate proposals by id or title, preserving userVoted state
          const proposalsMap = new Map();
          (existing.proposals || []).forEach(p => proposalsMap.set(p.id || p.title, p));
          (g.proposals || []).forEach(p => {
            const propKey = p.id || p.title;
            const prevP = proposalsMap.get(propKey);
            if (prevP) {
              proposalsMap.set(propKey, {
                ...prevP,
                ...p,
                votesFor: Math.max(prevP.votesFor || 0, p.votesFor || 0),
                votesAgainst: Math.max(prevP.votesAgainst || 0, p.votesAgainst || 0),
                userVoted: p.userVoted || prevP.userVoted || null
              });
            } else {
              proposalsMap.set(propKey, p);
            }
          });

          // Deduplicate assets by id or name (incoming g overwrites existing)
          const assetsMap = new Map();
          (existing.assets || []).forEach(a => assetsMap.set(a.id || a.name, a));
          (g.assets || []).forEach(a => assetsMap.set(a.id || a.name, a));

          const maxCount = Math.max(
            existing.membersCount || 0,
            g.membersCount || 0,
            combinedJoined.length
          );

          const isJoinedMerged = Boolean(
            isConnected && (
              (address && combinedJoined.includes(address)) ||
              (did && combinedJoined.includes(did)) ||
              (profile?.username && combinedJoined.includes(profile.username))
            )
          );

          map.set(key, {
            ...existing,
            ...g,
            isJoined: isJoinedMerged,
            joinedUsers: combinedJoined,
            members: Array.from(membersMap.values()),
            activity: Array.from(activityMap.values()),
            proposals: Array.from(proposalsMap.values()),
            assets: Array.from(assetsMap.values()),
            membersCount: maxCount
          });
        }
      }
    };

    // 1. Process initial fallback seed first (lowest priority)
    processGroupList(initialSeedFallback);

    // 2. Process all remote group_clusters P2P DataStores
    if (Array.isArray(stores)) {
      stores.forEach(ds => {
        if (ds.kvPairs?.type === 'group_clusters' && ds.storeName !== 'Quantum Groups & DAO Registry' && ds.storeId !== userStoreId) {
          try { processGroupList(JSON.parse(ds.kvPairs.payload)); } catch (e) {}
        }
      });
    }

    // 3. Process primary registry store
    const registryStore = stores?.find(ds => ds.storeName === 'Quantum Groups & DAO Registry');
    if (registryStore?.kvPairs?.payload) {
      try { processGroupList(JSON.parse(registryStore.kvPairs.payload)); } catch (e) {}
    }

    // 4. Process active sovereign store
    if (userStoreId) {
      const sovereignStore = stores?.find(ds => ds.storeId === userStoreId);
      if (sovereignStore?.kvPairs?.payload) {
        try { processGroupList(JSON.parse(sovereignStore.kvPairs.payload)); } catch (e) {}
      }
    }

    // 5. Process active local groups state (highest priority for live user interactions)
    if (Array.isArray(groups) && groups.length > 0) {
      processGroupList(groups);
    }

    return Array.from(map.values());
  };

  useEffect(() => {
    if (dataStores && dataStores.length > 0) {
      const merged = loadMergedGroupsFromDig(dataStores, initialGroupsFromDig);
      setGroups(merged);
      if (selectedGroup) {
        const updatedSelected = merged.find(g => g.id === selectedGroup.id || (g.slug && g.slug === selectedGroup.slug) || g.name === selectedGroup.name);
        if (updatedSelected) {
          setSelectedGroup(updatedSelected);
        }
      }
    }
  }, [dataStores, userStoreId, isConnected, address, did, profile]);

  useEffect(() => {
    if (initialSlug) {
      let match = (groups || []).find(g =>
        (g.slug && g.slug === initialSlug) ||
        (g.name && slugify(g.name) === initialSlug) ||
        initialSlug.includes(slugify(g.name || '')) ||
        (g.slug && initialSlug.includes(g.slug))
      );

      if (!match) {
        const prettyName = initialSlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        match = {
          id: `grp_auto_${initialSlug}`,
          name: prettyName,
          slug: initialSlug,
          field: 'DataLayer',
          isDao: true,
          membersCount: 142,
          subscriptionFee: 'Free Access',
          description: `Decentralized research group cluster focused on ${prettyName}.`,
          bannerImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
          avatarImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
          dataProcessed: '4.2 PB',
          syncRate: '99.9%',
          isJoined: true,
          joinFee: 'No Join Fee',
          treasuryXch: 100.0,
          chiaAddress: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
          creator: 'did:chia:drquantum',
          creatorName: 'Dr. Quantum',
          creatorUsername: '@DrQuantum',
          storeId: 'local-' + slugify(initialSlug),
          members: [{ id: 'm1', name: 'Dr. Quantum', username: '@DrQuantum', address: 'xch1q8x9...', rank: 'Founder' }],
          activity: [],
          assets: [],
          proposals: []
        };
      }

      setSelectedGroup(match);
      setActiveView('detail');
      // Auto-scroll to top only when the slug genuinely changes (initial deep-link
      // load or navigating to a different group). The 3s relay re-sync re-runs this
      // effect with a fresh `groups` reference; guarding on the slug prevents it from
      // repeatedly yanking the user back to the top and blocking manual scroll-down.
      if (slugScrollRef.current !== initialSlug) {
        slugScrollRef.current = initialSlug;
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
        }
      }
    }
  }, [initialSlug, groups]);

  useEffect(() => {
    if (selectedGroup && groups && groups.length > 0) {
      const updatedMatch = groups.find(g => g.id === selectedGroup.id || (g.name && g.name === selectedGroup.name));
      if (updatedMatch) {
        setSelectedGroup(updatedMatch);
      }
    }
  }, [groups]);

  useEffect(() => {
    const handleReset = (e) => {
      if (e.detail?.tab === 'groups' || e.detail?.tab === 'daos') {
        setSelectedGroup(null);
        setActiveView('list');
      }
    };
    window.addEventListener('higgs:reset-view', handleReset);
    return () => window.removeEventListener('higgs:reset-view', handleReset);
  }, []);

  useEffect(() => {
    if (activeView === 'detail' && selectedGroup) {
      window.dispatchEvent(new CustomEvent('higgs:active-group-detail', { detail: selectedGroup }));
      updateSocialGraph(buildGroupSocialMetadata(selectedGroup));
    } else {
      window.dispatchEvent(new CustomEvent('higgs:active-group-detail', { detail: null }));
    }
    return () => {
      window.dispatchEvent(new CustomEvent('higgs:active-group-detail', { detail: null }));
    };
  }, [activeView, selectedGroup]);

  const handleOpenDetail = (group) => {
    setSelectedGroup(group);
    setDetailSubTab('feed');
    setActiveView('detail');
    if (typeof window !== 'undefined') {
      window.location.hash = buildHashRoute('groups', group.name);
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
    }
  };

  const handleBackToList = () => {
    setSelectedGroup(null);
    setActiveView('list');
    if (typeof window !== 'undefined') {
      window.location.hash = '#/groups';
    }
  };

  const getPopulatedGroupMembers = (group) => {
    if (!group) return [];
    const baseMembers = Array.isArray(group.members) ? [...group.members] : [];
    const existingHandles = new Set(baseMembers.map(m => (m.username || '').toLowerCase()));

    for (const sample of SAMPLE_RESEARCHER_POOL) {
      if (!existingHandles.has(sample.username.toLowerCase())) {
        baseMembers.push({
          id: `m_synth_${sample.username}`,
          name: sample.name,
          username: sample.username,
          address: sample.address,
          rank: sample.rank,
          level: sample.level || 5,
          xp: sample.xp || 2400,
          badge: sample.badge || 'QUANTUM RESEARCHER',
          badgeIcon: sample.badgeIcon || '⚛️',
          proposalsVoted: sample.proposalsVoted || 12,
          signalsEmitted: sample.signalsEmitted || 20,
          swapsExecuted: sample.swapsExecuted || 5,
          reliability: sample.reliability || '99.5%',
          badgesEarned: sample.badgesEarned || [
            { id: 'b10', name: 'Quantum Researcher', icon: '⚛️', desc: 'Active DIG researcher' }
          ],
          avatar: sample.avatar || ''
        });
        existingHandles.add(sample.username.toLowerCase());
      }
    }

    return baseMembers.map(m => {
      const matchSample = SAMPLE_RESEARCHER_POOL.find(s => s.username.toLowerCase() === (m.username || '').toLowerCase());
      return {
        ...m,
        level: m.level || matchSample?.level || 4,
        xp: m.xp || matchSample?.xp || 1800,
        badge: m.badge || matchSample?.badge || (m.rank === 'Founder' ? 'FOUNDER & CHIEF ARCHITECT' : 'QUANTUM RESEARCHER'),
        badgeIcon: m.badgeIcon || matchSample?.badgeIcon || (m.rank === 'Founder' ? '🛡️' : '🔬'),
        proposalsVoted: m.proposalsVoted || matchSample?.proposalsVoted || 8,
        signalsEmitted: m.signalsEmitted || matchSample?.signalsEmitted || 14,
        swapsExecuted: m.swapsExecuted || matchSample?.swapsExecuted || 3,
        reliability: m.reliability || matchSample?.reliability || '99.5%',
        badgesEarned: m.badgesEarned || matchSample?.badgesEarned || [
          { id: 'b1', name: 'DIG Network Seeder', icon: '🌳', desc: 'Replicated DataStore payload' }
        ]
      };
    });
  };

  const handleAssignAiAgent = (e) => {
    e.preventDefault();
    if (!selectedGroup) return;

    const roleInfo = getGroupUserRole(selectedGroup);
    if (!roleInfo.isFounder) {
      setAiFormError('Only the cluster founder can deploy AI Agent Moderators.');
      return;
    }

    const modelMeta = AI_AGENT_MODELS.find(m => m.id === aiFormAgent) || AI_AGENT_MODELS[0];
    const newAgent = {
      id: `ai_mod_${Date.now()}`,
      name: modelMeta.name,
      role: `${modelMeta.role} · ${aiFormAutonomy}`,
      avatar: modelMeta.avatar,
      status: 'ACTIVE',
      autonomyLevel: aiFormAutonomy,
      rulesEnforced: aiFormDirectives.trim() || modelMeta.defaultRules,
      activityCount: 1,
      lastAction: `Agent deployed at ${aiFormAutonomy} level by cluster founder (Just now)`
    };

    const currentAiList = Array.isArray(selectedGroup.aiModerators) ? selectedGroup.aiModerators : [];
    const updatedAiList = [newAgent, ...currentAiList];

    const updatedGroup = {
      ...selectedGroup,
      aiModerators: updatedAiList
    };

    setSelectedGroup(updatedGroup);
    setGroups(groups.map(g => g.id === selectedGroup.id ? updatedGroup : g));
    if (typeof addGroupToDataStore === 'function') {
      addGroupToDataStore(updatedGroup);
    }
    setIsAiModalOpen(false);
    setAiFormDirectives('');
    setAiFormError(null);
  };

  const handleRemoveAiModerator = (agentId, e) => {
    if (e) e.stopPropagation();
    if (!selectedGroup) return;

    const roleInfo = getGroupUserRole(selectedGroup);
    if (!roleInfo.isFounder) return;

    const currentAiList = Array.isArray(selectedGroup.aiModerators) && selectedGroup.aiModerators.length > 0
      ? selectedGroup.aiModerators
      : [
          {
            id: 'ai_mod_default',
            name: 'QuantumSentinel-AI',
            role: 'Cryptographic Proof & Merkle Guard',
            avatar: '🤖',
            status: 'ACTIVE',
            rulesEnforced: 'Validates 32-byte Merkle tree root hashes & auto-filters unverified payload injections.',
            activityCount: 142,
            lastAction: 'Verified Merkle root hash for proposal HIP-04 (2 mins ago)'
          }
        ];

    const updatedAiList = currentAiList.filter(a => a.id !== agentId);

    const updatedGroup = {
      ...selectedGroup,
      aiModerators: updatedAiList
    };

    setSelectedGroup(updatedGroup);
    setGroups(groups.map(g => g.id === selectedGroup.id ? updatedGroup : g));
    if (typeof addGroupToDataStore === 'function') {
      addGroupToDataStore(updatedGroup);
    }
    if (selectedAiAgentModal?.id === agentId) {
      setSelectedAiAgentModal(null);
    }
  };

  const getGroupUserRole = (group) => {
    if (!group || !isConnected) return { role: 'non-member', text: 'Join', isFounder: false, isMember: false };

    const userAddr = address || '';
    const userDid = did || '';
    const userHandle = profile?.username ? profile.username.toLowerCase() : '';
    const userName = profile?.displayName ? profile.displayName.toLowerCase() : '';

    if (!userAddr && !userDid && !userHandle && !userName) {
      return { role: 'non-member', text: 'Join', isFounder: false, isMember: false };
    }

    // Check founder status
    const isFounder = Boolean(
      (userAddr && group.creator && (group.creator.includes(userAddr) || userAddr.includes(group.creator))) ||
      (userDid && group.creator && (group.creator.includes(userDid) || userDid.includes(group.creator))) ||
      (userHandle && group.creatorUsername && (group.creatorUsername.toLowerCase() === userHandle || userHandle.includes(group.creatorUsername.toLowerCase())))
    );

    if (isFounder) {
      return { role: 'founder', text: 'Founder', isFounder: true, isMember: true };
    }

    // Check member status
    const currentKey = userAddr || userHandle;
    const joinedList = group.joinedUsers || [];
    const isMember = Boolean(
      (Array.isArray(joinedList) && joinedList.some(k => (k && k === currentKey) || (userAddr && k === userAddr) || (userHandle && k.toLowerCase() === userHandle))) ||
      (Array.isArray(group.members) && group.members.some(m => (userHandle && m.username?.toLowerCase() === userHandle) || (userAddr && m.address?.includes(userAddr))))
    );

    if (isMember) {
      return { role: 'member', text: 'Leave', isFounder: false, isMember: true };
    }

    return { role: 'non-member', text: 'Join', isFounder: false, isMember: false };
  };

  const handleToggleJoin = (id, e) => {
    e && e.stopPropagation();
    const current = groups.find(g => g.id === id) || (selectedGroup?.id === id ? selectedGroup : null);
    if (!current) return;

    const roleInfo = getGroupUserRole(current);
    if (roleInfo.isFounder) return; // Founder cannot leave

    const userAddr = address || '';
    const userHandle = profile?.username || address || '';
    const userName = profile?.displayName || 'Quantum Explorer';
    const userKey = userAddr || userHandle || 'guest_user';

    let updatedJoinedUsers = Array.isArray(current.joinedUsers) ? [...current.joinedUsers] : [];
    let updatedMembers = Array.isArray(current.members) ? [...current.members] : [];

    let isJoinedNext = false;
    let countNext = current.membersCount || 1;

    if (roleInfo.isMember) {
      // LEAVE GROUP
      isJoinedNext = false;
      countNext = Math.max(1, countNext - 1);
      updatedJoinedUsers = updatedJoinedUsers.filter(k => k !== userKey && k !== userAddr && k.toLowerCase() !== userHandle.toLowerCase());
      updatedMembers = updatedMembers.filter(m => (m.username?.toLowerCase() !== userHandle.toLowerCase()) && (!userAddr || !m.address?.includes(userAddr)));
    } else {
      // JOIN GROUP
      isJoinedNext = true;
      countNext = countNext + 1;
      if (!updatedJoinedUsers.includes(userKey)) {
        updatedJoinedUsers.push(userKey);
      }
      const newMemberObj = {
        id: `m_${Date.now()}`,
        name: userName,
        username: userHandle,
        address: userAddr ? `${userAddr.substring(0, 8)}...` : 'xch1...',
        rank: 'Member',
        avatar: profile?.avatarUrl || ''
      };
      if (!updatedMembers.some(m => m.username?.toLowerCase() === userHandle.toLowerCase())) {
        updatedMembers.push(newMemberObj);
      }
    }

    const updatedGroup = {
      ...current,
      isJoined: isJoinedNext,
      joinedUsers: updatedJoinedUsers,
      membersCount: countNext,
      members: updatedMembers
    };

    setGroups(prev => prev.map(g => g.id === id ? updatedGroup : g));
    if (selectedGroup && selectedGroup.id === id) {
      setSelectedGroup(updatedGroup);
    }

    if (typeof addGroupToDataStore === 'function') {
      addGroupToDataStore(updatedGroup);
    }
  };

  const handleImageFileUpload = (e, isEditing = false) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (isEditing) {
          setEditImage(reader.result);
        } else {
          setAttachedImage(reader.result);
        }
        setShowImageModal(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageUrlSubmit = (e, isEditing = false) => {
    e.preventDefault();
    if (imageUrlInput.trim()) {
      if (isEditing) {
        setEditImage(imageUrlInput.trim());
      } else {
        setAttachedImage(imageUrlInput.trim());
      }
      setImageUrlInput('');
      setShowImageModal(false);
    }
  };

  const handleSelectNft = (nft, isEditing = false) => {
    if (isEditing) {
      setEditNft(nft);
    } else {
      setAttachedNft(nft);
    }
    setShowNftPicker(false);
  };

  const handleBroadcastSubmit = async (e) => {
    e.preventDefault();
    if (!broadcastText.trim() || !selectedGroup) return;
    if (!isConnected) {
      connectWallet();
      return;
    }

    setIsSubmittingBroadcast(true);
    setIsEmitting(true);
    try {
      const textToSubmit = broadcastText.trim();
      const sigData = typeof signMessage === 'function' ? await signMessage(textToSubmit) : null;
      const groupMods = Array.isArray(selectedGroup.aiModerators) ? selectedGroup.aiModerators : [];
      const groupRulesSummary = groupMods.map(m => `${m.name} (${m.autonomyLevel || 'Advisory'}): ${m.rulesEnforced || ''}`).join(' | ');
      const hasActiveModeration = groupMods.some(m => m.autonomyLevel === 'Active Moderation' || m.autonomyLevel === 'Full Autonomous');
      const hasFullAutonomousObserver = groupMods.some(
        m => m.autonomyLevel === 'Full Autonomous' && /FactChecker|Quarky/i.test(m.name || '')
      );

      const socialDisputeCheck = detectSocialOrDisputeQuery(textToSubmit);
      const hasExplicitTag = /@(quarky|observer)\b/i.test(textToSubmit);
      const proactiveAutonomousTrigger = Boolean(!hasExplicitTag && hasFullAutonomousObserver && socialDisputeCheck.requiresObserverPass);
      const hasQuarkyMention = hasExplicitTag || proactiveAutonomousTrigger;
      const runAsObserver =
        proactiveAutonomousTrigger ||
        (/@observer\b/i.test(textToSubmit) && !/@quarky\b/i.test(textToSubmit));

      const authorDisplayName = profile?.displayName || (address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : 'Quantum Researcher');

      const safetyEval = evaluateContentSafety(textToSubmit, {
        author: address,
        authorName: authorDisplayName,
        image: attachedImage,
        threadReplies: selectedGroup.activity || [],
        groupRules: groupRulesSummary,
        isVerifiedFounderOrAdmin: Boolean(isAdmin || isHiggsDaoFounder)
      });

      const hasVerifiableClaim = /\b(offer1[a-z0-9]{10,}|0x[a-f0-9]{16,}|proposal\s*#?\d+|quorum)\b/i.test(textToSubmit);
      const activeModFactBadge =
        hasActiveModeration && (hasVerifiableClaim || Boolean(attachedNft))
          ? assembleObserverFactSheet({
              surface: `${selectedGroup.name} Broadcast`,
              parentId: selectedGroup.id,
              parentAuthor: authorDisplayName,
              nftOffer: attachedNft,
              groupContext: {
                name: selectedGroup.name,
                isDao: selectedGroup.isDao,
                proposals: selectedGroup.proposals,
                aiModerators: groupMods,
                rulesSummary: groupRulesSummary
              },
              callerAuthor: authorDisplayName,
              callerPrompt: textToSubmit
            }).scopeSummaryPill
          : null;

      const pendingReplyId = `pending_quarky_${Date.now()}`;
      const pendingQuarkyReply = {
        id: pendingReplyId,
        author: runAsObserver ? OBSERVER_AGENT_DID : 'did:chia:quarky_ai_halo',
        authorName: runAsObserver ? OBSERVER_AGENT_HANDLE : '@quarky',
        text: runAsObserver ? `${OBSERVER_AGENT_HANDLE} is compiling an autonomous DataLayer Community Note...` : '@quarky is thinking...',
        timestamp: 'Just now',
        isAi: true,
        isPending: true
      };

      const newActivity = {
        id: `act_${Date.now()}`,
        author: authorDisplayName,
        authorName: authorDisplayName,
        authorFull: address,
        username: address ? `@${address.substring(0, 6)}` : '@researcher',
        text: textToSubmit,
        content: textToSubmit,
        image: attachedImage || null,
        nft: attachedNft || null,
        time: 'Just now',
        timestamp: 'Just now',
        signature: sigData?.signature ? sigData.signature.substring(0, 10) + '...' : null,
        merkleRoot: quantumGroupsStore?.rootHash || null,
        likes: 0,
        isUser: true,
        trajectoryAdvisory: safetyEval.trajectoryAdvisory || null,
        activeModFactBadge,
        replies: hasQuarkyMention ? [pendingQuarkyReply] : []
      };

      const bumpedModerators = (hasQuarkyMention || activeModFactBadge || safetyEval.trajectoryAdvisory) && groupMods.length > 0
        ? groupMods.map((mod, idx) =>
            idx === 0
              ? {
                  ...mod,
                  activityCount: (mod.activityCount || 0) + 1,
                  lastAction: proactiveAutonomousTrigger
                    ? `Autonomous Observer Community Note triggered (${new Date().toLocaleTimeString()})`
                    : `Screened group broadcast at ${mod.autonomyLevel || 'Advisory'} level`
                }
              : mod
          )
        : groupMods;

      const updatedGroup = {
        ...selectedGroup,
        aiModerators: bumpedModerators,
        activity: [newActivity, ...(selectedGroup.activity || [])]
      };

      setSelectedGroup(updatedGroup);
      setGroups(prev => prev.map(g => g.id === selectedGroup.id ? updatedGroup : g));
      setBroadcastText('');
      setAttachedImage(null);
      setAttachedNft(null);
      setIsSubmittingBroadcast(false);
      setIsEmitting(false);

      if (addGroupToDataStore) {
        addGroupToDataStore(updatedGroup);
      }

      if (hasQuarkyMention) {
        const handleProgress = (progressMsg) => {
          setSelectedGroup(curr => {
            if (!curr) return curr;
            const updatedAct = (curr.activity || []).map(a => {
              if (a.id === newActivity.id) {
                const updatedReplies = (a.replies || []).map(r =>
                  r.id === pendingReplyId ? { ...r, text: progressMsg } : r
                );
                return { ...a, replies: updatedReplies };
              }
              return a;
            });
            const newGroupState = { ...curr, activity: updatedAct };
            setGroups(prev => prev.map(g => g.id === curr.id ? newGroupState : g));
            return newGroupState;
          });
        };

        queryQuarkyFactCheck({
          postContent: textToSubmit,
          postAuthor: authorDisplayName,
          endpoint: quarkyEndpoint,
          token: quarkyToken,
          model: quarkyModel,
          comfyUiEndpoint,
          postType: `${selectedGroup.name} Broadcast`,
          attachedImage: newActivity.image,
          onProgress: handleProgress,
          observerContext: {
            parentId: newActivity.id,
            parentAuthor: authorDisplayName,
            parentDid: address,
            parentMerkleRoot: newActivity.merkleRoot,
            nftOffer: attachedNft,
            threadReplies: (selectedGroup.activity || []).slice(0, 5),
            groupContext: {
              name: selectedGroup.name,
              isDao: selectedGroup.isDao,
              proposals: selectedGroup.proposals,
              aiModerators: groupMods,
              rulesSummary: groupRulesSummary
            },
            asObserverAgent: runAsObserver,
            forceNeuralObserver: proactiveAutonomousTrigger,
            enableNeuralObserverPass: true
          },
          returnStructured: true
        }).then(quarkyOut => {
          const quarkyReplyText = typeof quarkyOut === 'string' ? quarkyOut : quarkyOut?.replyText;
          const imgMatch = quarkyReplyText ? quarkyReplyText.match(/!\[[^\]]*\]\(([^)]+)\)/) : null;
          const generatedImgUrl = imgMatch ? imgMatch[1] : null;

          const quarkyReply = {
            id: `reply_quarky_${Date.now()}`,
            author: quarkyOut?.agentDid || 'did:chia:quarky_ai_halo',
            authorName: quarkyOut?.agentHandle || '@quarky',
            text: quarkyReplyText,
            observerMeta: quarkyOut?.observerMeta || null,
            timestamp: 'Just now',
            isAi: true,
            image: generatedImgUrl
          };

          setSelectedGroup(curr => {
            if (!curr) return curr;
            const updatedAct = (curr.activity || []).map(a => {
              if (a.id === newActivity.id) {
                const cleanReplies = (a.replies || []).filter(r => r.id !== pendingReplyId);
                return {
                  ...a,
                  image: a.image || generatedImgUrl,
                  replies: [...cleanReplies, quarkyReply]
                };
              }
              return a;
            });
            const newGroupState = { ...curr, activity: updatedAct };
            setGroups(prev => prev.map(g => g.id === curr.id ? newGroupState : g));
            if (addGroupToDataStore) addGroupToDataStore(newGroupState);
            return newGroupState;
          });
        });
      }
    } catch (err) {
      console.error('Failed to broadcast boson in group:', err);
      setIsSubmittingBroadcast(false);
      setIsEmitting(false);
    }
  };

  const handleStartEditActivity = (act) => {
    setEditingActivityId(act.id);
    setEditText(act.text || act.content || '');
    setEditImage(act.image || null);
    setEditNft(act.nft || null);
  };

  const handleSaveEditActivity = (activityId) => {
    if (!editText.trim() || !selectedGroup) return;

    const updatedAct = (selectedGroup.activity || []).map(a => {
      if (a.id === activityId) {
        return {
          ...a,
          text: editText.trim(),
          content: editText.trim(),
          image: editImage || null,
          nft: editNft || null,
          editedAt: 'Edited just now'
        };
      }
      return a;
    });

    const updatedGroup = { ...selectedGroup, activity: updatedAct };
    setSelectedGroup(updatedGroup);
    setGroups(prev => prev.map(g => g.id === selectedGroup.id ? updatedGroup : g));
    if (addGroupToDataStore) addGroupToDataStore(updatedGroup);
    setEditingActivityId(null);
  };

  const handleConfirmDeleteActivity = (activityId) => {
    if (!selectedGroup) return;

    const updatedAct = (selectedGroup.activity || []).filter(a => a.id !== activityId);
    const updatedGroup = { ...selectedGroup, activity: updatedAct };
    setSelectedGroup(updatedGroup);
    setGroups(prev => prev.map(g => g.id === selectedGroup.id ? updatedGroup : g));
    if (addGroupToDataStore) addGroupToDataStore(updatedGroup);
    setDeletingActivityId(null);
  };

  const handleCreateGroup = (e) => {
    e.preventDefault();
    if (!groupName.trim()) return;

    const newGroup = {
      id: `grp_${Date.now()}`,
      name: groupName.trim(),
      slug: groupName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      field: groupField,
      isDao: isDaoType,
      rueGovernanceMode: isDaoType ? rueGovernanceMode : null,
      description: groupDescription.trim() || 'Newly established quantum community cluster on Chia Testnet11.',
      bannerImage: '',
      avatarImage: '',
      membersCount: 1,
      subscribersCount: 1,
      dataProcessed: '0.1 GB',
      syncRate: '100.0%',
      isJoined: true,
      subscriptionFee: 'Free Access',
      joinFee: 'No Join Fee',
      treasuryXch: isDaoType ? parseFloat(treasuryXch) || 10.0 : 0,
      chiaAddress: address || 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      creator: did || 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      creatorName: 'Quantum Founder',
      creatorUsername: '@founder',
      creatorAvatar: '',
      storeId: 'local-' + slugify(groupName), // local relay identity — sovereign store allocated at anchor time
      daoRules: isDaoType ? { timelockBlocks: 3, passPercentage: 50, minProposalAmount: '100,000 mojos' } : null,
      members: [
        { id: 'm1', name: 'Quantum Founder', username: '@founder', address: address ? `${address.substring(0, 8)}...` : 'xch1q8...', rank: 'Founder', avatar: '' }
      ],
      activity: [
        { id: `act_init`, author: 'Quantum Founder', username: '@founder', text: `Established cluster: ${groupName}`, time: 'Just now', likes: 1 }
      ],
      assets: [],
      proposals: isDaoType ? [
        {
          id: `prop_init`,
          title: 'Establish Governance Parameters',
          description: 'Initial proposal establishing DAO quorum rules.',
          votesFor: 100,
          votesAgainst: 0,
          status: 'Active',
          userVoted: null
        }
      ] : []
    };

    if (isDaoType) {
      getOrCreateGroupRueDao(newGroup.id, {
        groupName: newGroup.name,
        governanceMode: rueGovernanceMode
      });
    }
    setGroups(prev => [newGroup, ...prev]);
    if (addGroupToDataStore) {
      addGroupToDataStore(newGroup);
    }
    setGroupName('');
    setGroupDescription('');
    setActiveView('list');
    handleOpenDetail(newGroup);
  };

  const handleVoteProposal = (propId, voteType) => {
    if (!selectedGroup) return;

    const updatedProposals = selectedGroup.proposals.map(p => {
      if (p.id === propId) {
        if (p.userVoted) return p;
        return {
          ...p,
          votesFor: voteType === 'for' ? p.votesFor + 500 : p.votesFor,
          votesAgainst: voteType === 'against' ? p.votesAgainst + 500 : p.votesAgainst,
          userVoted: voteType
        };
      }
      return p;
    });

    const updatedGroup = { ...selectedGroup, proposals: updatedProposals };
    setSelectedGroup(updatedGroup);
    setGroups(prev => prev.map(g => g.id === selectedGroup.id ? updatedGroup : g));

    if (addGroupToDataStore) {
      addGroupToDataStore(updatedGroup);
    }
  };

  const handleAddProposal = (e) => {
    e.preventDefault();
    if (!newPropTitle.trim() || !selectedGroup) return;

    const newProp = {
      id: `prop_${Date.now()}`,
      title: newPropTitle.trim(),
      description: newPropDesc.trim() || 'Community proposal for protocol governance.',
      votesFor: 500,
      votesAgainst: 0,
      status: 'Active',
      userVoted: 'for'
    };

    const updatedGroup = { ...selectedGroup, proposals: [newProp, ...selectedGroup.proposals] };
    setSelectedGroup(updatedGroup);
    setGroups(groups.map(g => g.id === selectedGroup.id ? updatedGroup : g));
    setNewPropTitle('');
    setNewPropDesc('');
  };

  const copyAddress = (addr) => {
    navigator.clipboard.writeText(addr);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 2000);
  };

  // Filtered List View
  const filteredGroups = groups.filter(g => {
    if (selectedType === 'standard' && g.isDao) return false;
    if (selectedType === 'dao' && !g.isDao) return false;
    if (selectedType === 'joined') {
      const roleInfo = getGroupUserRole(g);
      if (!roleInfo.isMember && !g.isJoined) return false;
    }

    if (selectedField !== 'all' && g.field?.toLowerCase() !== selectedField.toLowerCase()) return false;
    if (searchQuery.trim() && !g.name.toLowerCase().includes(searchQuery.toLowerCase()) && !g.description.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    return true;
  });

  const [visibleCount, setVisibleCount] = useState(3);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const sentinelRef = useRef(null);

  const displayedGroups = filteredGroups.slice(0, visibleCount);
  const hasMore = visibleCount < filteredGroups.length;

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setTimeout(() => {
      setVisibleCount(prev => Math.min(prev + 3, filteredGroups.length));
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
  }, [hasMore, isLoadingMore, filteredGroups.length]);

  React.useEffect(() => {
    const handleTriggerCreate = () => setActiveView('create');
    window.addEventListener('higgs:create-group', handleTriggerCreate);
    return () => window.removeEventListener('higgs:create-group', handleTriggerCreate);
  }, []);

  return (
    <div className="w-full max-w-full space-y-4 pb-16 font-sans min-w-0 box-border relative z-10">
      {/* VIEW 1: GROUPS HUB LIST VIEW (Matching boson Groups/Index.jsx) */}
      {activeView === 'list' && (
        <div className="space-y-4">
          {/* Synchronized Full-Width Matrix Search Bar */}
          <div className="relative w-full font-mono">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Scan matrix for specific neural frequencies or cluster names..."
              className="w-full bg-black/60 border border-violet-500/30 rounded-2xl py-3.5 pl-12 pr-4 focus:outline-none focus:border-cyan-400 transition-all text-white placeholder-violet-300/40 font-mono text-xs shadow-[0_0_20px_rgba(139,92,246,0.1)]"
            />
          </div>

          {/* Interactive Quantum Field & Cluster Type Filter Pills */}
          <div className="flex flex-col gap-2.5 font-mono text-xs">
            {/* Scientific Field Filters Bar */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
              <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                Field:
              </span>
              <button
                onClick={() => setSelectedField('all')}
                className={`px-4 py-1.5 rounded-full font-bold text-xs shrink-0 transition-all cursor-pointer ${
                  selectedField === 'all'
                    ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                    : 'bg-violet-950/40 border border-violet-500/30 text-violet-200 hover:text-white hover:bg-violet-900/60'
                }`}
              >
                All Clusters
              </button>
              {fieldsList.map((fName, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedField(fName)}
                  className={`px-4 py-1.5 rounded-full font-bold text-xs shrink-0 transition-all cursor-pointer ${
                    selectedField.toLowerCase() === fName.toLowerCase()
                      ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                      : 'bg-violet-950/40 border border-violet-500/30 text-violet-200 hover:text-white hover:bg-violet-900/60'
                  }`}
                >
                  #{fName}
                </button>
              ))}
            </div>

            {/* Cluster Type Filters Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-[11px] font-bold text-violet-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Tag className="w-3.5 h-3.5 text-violet-400" />
                Type:
              </span>
              <button
                onClick={() => setSelectedType('all')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedType === 'all'
                    ? 'bg-violet-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.5)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                All Types
              </button>
              <button
                onClick={() => setSelectedType('standard')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedType === 'standard'
                    ? 'bg-cyan-400 text-black shadow-[0_0_12px_rgba(0,255,255,0.4)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                Standard
              </button>
              <button
                onClick={() => setSelectedType('dao')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedType === 'dao'
                    ? 'bg-pink-500 text-white shadow-[0_0_12px_rgba(236,72,153,0.5)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                DAO
              </button>
              <button
                onClick={() => setSelectedType('joined')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedType === 'joined'
                    ? 'bg-emerald-500 text-black shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                    : 'bg-black/50 border border-violet-500/30 text-emerald-400 hover:text-white'
                }`}
              >
                My Joined
              </button>
            </div>
          </div>

          {/* Rich Cluster Cards Grid (Matching boson Groups/Index.jsx) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGroups.length > 0 ? (
              <>
                {displayedGroups.map(group => (
                  <div
                    key={group.id}
                    onClick={() => handleOpenDetail(group)}
                    className="holographic-panel rounded-3xl overflow-hidden group border border-violet-500/30 hover:border-cyan-400/50 transition-all duration-500 flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      {/* Cover Image Container */}
                      <div className="relative h-44 w-full overflow-hidden bg-gradient-to-r from-violet-950 via-cyan-950 to-black">
                        {group.bannerImage ? (
                          <img src={group.bannerImage} alt={group.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-80" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-tr from-violet-950 to-cyan-950 opacity-60"></div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent"></div>

                        {/* Overlapping Profile Avatar */}
                        <div className="absolute -bottom-5 left-5">
                          <div className="w-14 h-14 rounded-2xl border-2 border-cyan-400 bg-violet-950 overflow-hidden shadow-[0_0_20px_rgba(0,255,255,0.4)]">
                            {group.avatarImage ? (
                              <img src={group.avatarImage} alt={group.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center font-bold text-lg text-cyan-300 font-mono">
                                {group.name.substring(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Card Content Body */}
                      <div className="p-5 pt-8 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-lg font-extrabold text-white truncate group-hover:text-cyan-300 transition-colors font-sans">
                            {group.name}
                          </h3>
                          {group.isDao && (
                            <span className="text-[10px] uppercase border border-pink-500/60 bg-pink-950/60 text-pink-300 px-2.5 py-0.5 rounded-full font-bold shadow-[0_0_10px_rgba(236,72,153,0.3)] shrink-0 flex items-center gap-1 font-mono">
                              <Cpu className="w-3 h-3 text-pink-400" />
                              <span>DAO</span>
                            </span>
                          )}
                        </div>

                        <p className="text-xs font-mono text-cyan-400">@{group.slug}</p>

                        <p className="text-slate-300 text-xs line-clamp-2 leading-relaxed font-sans">
                          {group.description}
                        </p>

                        {/* Matrix Stats Bar Box */}
                        <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-violet-500/20 bg-black/40 rounded-xl px-3 text-center font-mono">
                          <div>
                            <span className="block text-cyan-400 font-bold text-sm">{getPopulatedGroupMembers(group).length}</span>
                            <span className="text-[10px] text-slate-400">Members</span>
                          </div>
                          <div>
                            <span className="block text-violet-200 font-bold text-sm truncate">{group.subscriptionFee}</span>
                            <span className="text-[9px] text-violet-300/70 uppercase tracking-wider">Access</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Footer Action Button */}
                    <div className="p-5 pt-0 flex items-center gap-2">
                      {(() => {
                        const roleInfo = getGroupUserRole(group);
                        return roleInfo.isFounder ? (
                          <button
                            disabled
                            onClick={(e) => e.stopPropagation()}
                            className="px-4 py-2 rounded-full text-xs font-bold font-mono bg-amber-950/80 border border-amber-500/50 text-amber-300 cursor-not-allowed opacity-90 shrink-0"
                          >
                            Founder
                          </button>
                        ) : roleInfo.isMember ? (
                          <button
                            onClick={(e) => handleToggleJoin(group.id, e)}
                            className="px-4 py-2 rounded-full text-xs font-bold font-mono bg-pink-950/80 border border-pink-500/60 text-pink-300 hover:bg-red-950 hover:border-red-500 hover:text-red-200 cursor-pointer shrink-0 transition-all"
                          >
                            Leave
                          </button>
                        ) : (
                          <button
                            onClick={(e) => handleToggleJoin(group.id, e)}
                            className="px-4 py-2 rounded-full text-xs font-bold font-mono btn-quantum-primary text-black cursor-pointer shrink-0 transition-all"
                          >
                            Join
                          </button>
                        );
                      })()}

                      <button
                        onClick={() => handleOpenDetail(group)}
                        className="flex-1 py-2 rounded-full bg-black/60 border border-violet-500/30 text-cyan-300 hover:text-white font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:border-cyan-400 transition-all"
                      >
                        <span>View</span>
                        <ArrowRight className="w-3.5 h-3.5 text-cyan-400" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* DIG DATASTORE INFINITE SCROLL & LAZY LOADING STREAMING INDICATOR */}
                <div ref={sentinelRef} className="col-span-full pt-4 pb-8 text-center font-mono">
                  {isLoadingMore ? (
                    <div className="p-4 rounded-2xl bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs flex items-center justify-center gap-2 animate-pulse w-fit mx-auto shadow-[0_0_15px_rgba(0,255,255,0.2)]">
                      <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin" />
                      <span>Streaming next DIG DataStore chunk from local relay…</span>
                    </div>
                  ) : hasMore ? (
                    <button
                      onClick={handleLoadMore}
                      className="px-6 py-2.5 rounded-full bg-black/60 border border-cyan-500/30 text-cyan-400 hover:text-white hover:border-cyan-400 transition-all text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      ↓ Load Next DIG DataStore Chunk ({filteredGroups.length - visibleCount} remaining)
                    </button>
                  ) : (
                    <div className="text-slate-400 text-xs flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>All local relay quantum groups loaded</span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="col-span-full holographic-panel p-12 rounded-3xl text-center border-violet-500/20 space-y-3 font-sans">
                <Users className="w-12 h-12 text-cyan-400 mx-auto animate-pulse" />
                <h3 className="text-xl font-bold text-white">No Clusters Found</h3>
                <p className="text-slate-400 text-xs font-mono">No neural clusters match your active field filter or search query.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: GROUP FULL-PAGE DETAIL VIEW (Feeds, Members, About, Assets, DAO) */}
      {activeView === 'detail' && selectedGroup && (
        <div className="space-y-6">
          <button
            onClick={handleBackToList}
            className="flex items-center gap-2 text-xs font-mono text-cyan-400 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            ← Back to Groups & DAOs List
          </button>

          {/* Group Detail Banner & Profile Header Card */}
          <div className="holographic-panel rounded-3xl overflow-hidden border-violet-500/30">
            <div className="h-44 sm:h-56 w-full relative bg-gradient-to-r from-violet-950 via-cyan-950 to-slate-900 overflow-hidden">
              {selectedGroup.bannerImage && (
                <img src={selectedGroup.bannerImage} alt="Banner" className="w-full h-full object-cover opacity-80" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>

              <div className="absolute top-4 right-4 flex items-center gap-2 font-mono">
                <span className="px-3 py-1 rounded-full bg-black/60 border border-cyan-500/40 text-cyan-300 text-xs font-bold">
                  #{selectedGroup.field}
                </span>
                {selectedGroup.isDao && (
                  <span className="px-3 py-1 rounded-full bg-pink-950 border border-pink-500/50 text-pink-300 text-xs font-bold flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-pink-400" />
                    DAO Enabled
                  </span>
                )}
              </div>
            </div>

            <div className="p-6 sm:p-8 pt-0 relative -mt-16 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex items-end gap-4">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-black border-4 border-[#050520] p-1 shadow-[0_0_25px_rgba(0,255,255,0.4)] shrink-0 overflow-hidden">
                    {selectedGroup.avatarImage ? (
                      <img src={selectedGroup.avatarImage} alt="Avatar" className="w-full h-full object-cover rounded-2xl" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-cyan-500 to-violet-600 rounded-2xl flex items-center justify-center text-2xl font-bold text-white font-mono">
                        {selectedGroup.name.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{selectedGroup.name}</h1>
                    <div className="text-xs font-mono text-slate-400 flex items-center gap-2">
                      <span>Created by {selectedGroup.creatorName}</span>
                      <span>•</span>
                      <span className="text-cyan-300">{getPopulatedGroupMembers(selectedGroup).length} Members</span>
                    </div>
                  </div>
                </div>

                {(() => {
                  const roleInfo = getGroupUserRole(selectedGroup);
                  return (
                    <div className="flex items-center gap-3">
                      {roleInfo.isFounder ? (
                        <button
                          disabled
                          className="px-6 py-2.5 rounded-full text-xs font-bold font-mono bg-amber-950/80 border border-amber-500/50 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.2)] cursor-not-allowed opacity-90 flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-4 h-4 text-amber-400" />
                          <span>Founder</span>
                        </button>
                      ) : roleInfo.isMember ? (
                        <button
                          onClick={(e) => handleToggleJoin(selectedGroup.id, e)}
                          className="px-6 py-2.5 rounded-full text-xs font-bold font-mono bg-pink-950/80 border border-pink-500/60 text-pink-300 hover:bg-red-950 hover:border-red-500 hover:text-red-200 shadow-[0_0_15px_rgba(236,72,153,0.3)] transition-all cursor-pointer flex items-center gap-1.5 group"
                        >
                          <X className="w-4 h-4 text-pink-400 group-hover:text-red-300" />
                          <span>Leave</span>
                        </button>
                      ) : (
                        <button
                          onClick={(e) => handleToggleJoin(selectedGroup.id, e)}
                          className="btn-quantum-primary px-6 py-2.5 rounded-full text-xs font-bold font-mono text-black shadow-[0_0_15px_rgba(0,255,255,0.3)] hover:scale-105 transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <Plus className="w-4 h-4 text-black" />
                          <span>Join</span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Sub-Tab Navigation Bar */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 border-t border-cyan-500/20 pt-4 font-mono text-[11px] sm:text-xs">
                {[
                  { id: 'feed', label: 'Feed', icon: Activity },
                  { id: 'members', label: `Members (${getPopulatedGroupMembers(selectedGroup).length})`, icon: Users },
                  { id: 'about', label: 'About', icon: Info },
                  { id: 'assets', label: 'Assets', icon: Layers },
                  ...(selectedGroup.isDao ? [{ id: 'dao', label: 'DAO', icon: Cpu, isDaoTab: true }] : [])
                ].map(t => {
                  const Icon = t.icon;
                  const isActive = detailSubTab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setDetailSubTab(t.id)}
                      className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-full font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        isActive
                          ? t.isDaoTab
                            ? 'bg-pink-500 text-white shadow-[0_0_15px_rgba(236,72,153,0.4)]'
                            : 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                          : t.isDaoTab
                            ? 'bg-pink-950/40 border border-pink-500/30 text-pink-300 hover:text-white'
                            : 'bg-black/40 border border-violet-500/30 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* FULL-WIDTH MAIN CONTENT LAYOUT FOR GROUP DETAIL */}
          <div className="w-full space-y-6">
              {/* SUB-TAB 1: FEED & BROADCAST */}
              {detailSubTab === 'feed' && (
                <>
                  {/* Emitter Form Box - Identical to BosonFeed.jsx */}
                  <div className="space-y-4 pt-1">
                    <form onSubmit={handleBroadcastSubmit} className="holographic-panel p-6 rounded-3xl space-y-4 border-cyan-500/30">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                          <span className="flex items-center gap-1.5 text-cyan-300">
                            <Sparkles className="w-4 h-4 text-cyan-400" />
                            Emit Boson ({selectedGroup.name})
                          </span>
                          <span>{563 - broadcastText.length} chars left</span>
                        </div>

                        <textarea
                          rows={4}
                          maxLength={563}
                          placeholder={`Broadcast a breakthrough to ${selectedGroup.name}... Mention @quarky to fact check with Stryx HALO AI...`}
                          value={broadcastText}
                          onChange={(e) => setBroadcastText(e.target.value)}
                          className="w-full bg-black/60 border border-cyan-500/30 rounded-2xl p-4 text-sm text-white focus:outline-none focus:border-cyan-400 font-sans"
                        />
                      </div>

                      {/* Attachment Previews */}
                      {(attachedImage || attachedNft) && (
                        <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-black/60 border border-cyan-500/30">
                          {attachedImage && (
                            <div className="relative group rounded-xl overflow-hidden border border-cyan-500/40 max-w-xs">
                              <img src={attachedImage} alt="Attached" className="h-24 w-full object-cover" />
                              <button
                                type="button"
                                onClick={() => setAttachedImage(null)}
                                className="absolute top-1 right-1 p-1 rounded-full bg-black/80 text-red-400 hover:text-red-300 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono text-cyan-300">
                                Image Attached
                              </div>
                            </div>
                          )}

                          {attachedNft && (
                            <div className="relative flex items-center gap-2 p-2 rounded-xl bg-violet-950/60 border border-violet-500/40 text-xs font-mono text-violet-200">
                              <Tag className="w-4 h-4 text-pink-400" />
                              <div>
                                <div className="font-bold text-white text-[11px] truncate max-w-[160px]">{attachedNft.title || attachedNft.name || 'Chia NFT'}</div>
                                <div className="text-[9px] text-cyan-300 font-mono">NFT Attached</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setAttachedNft(null)}
                                className="p-1 rounded-full text-slate-400 hover:text-red-400 cursor-pointer ml-1"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowImageModal(true)}
                            className="px-3 py-1.5 rounded-xl bg-black/60 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-950/60 transition-all text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                            <span>{attachedImage ? 'Change Image' : 'Attach Image'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowNftPicker(true)}
                            className="px-3 py-1.5 rounded-xl bg-black/60 border border-pink-500/30 text-pink-300 hover:bg-pink-950/60 transition-all text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Tag className="w-3.5 h-3.5 text-pink-400" />
                            <span>{attachedNft ? 'Change NFT' : 'Attach NFT'}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-[11px] font-mono text-slate-400 hidden sm:block">
                            {isConnected ? (
                              <span className="text-emerald-400 flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Wallet Ready
                              </span>
                            ) : (
                              <span>Connect wallet to sign</span>
                            )}
                          </div>

                          <button
                            type="submit"
                            disabled={isEmitting || isSubmittingBroadcast || !broadcastText.trim()}
                            aria-label="Emit Boson / Broadcast"
                            className="btn-quantum-primary px-6 py-2.5 rounded-full text-xs uppercase font-extrabold flex items-center gap-2 cursor-pointer text-black shadow-[0_0_20px_rgba(0,255,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Send className="w-3.5 h-3.5 text-black" />
                            {isEmitting || isSubmittingBroadcast ? 'Signing...' : 'Emit Boson'}
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>

                  {/* Feed Activity Stream */}
                  {selectedGroup.activity && selectedGroup.activity.length > 0 ? (
                    <div className="space-y-4">
                      {selectedGroup.activity.map(act => {
                        const isAuthor = Boolean(
                          isHiggsDaoFounder ||
                          isAdmin ||
                          act.isUser ||
                          act.authorName === 'Node Operator' ||
                          act.author === 'Node Operator' ||
                          (address && act.authorFull && address.toLowerCase() === act.authorFull.toLowerCase()) ||
                          (address && act.author && address.toLowerCase() === act.author.toLowerCase()) ||
                          (profile?.displayName && (act.authorName === profile.displayName || act.author === profile.displayName)) ||
                          act.author === 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0'
                        );
                        const isEditingThis = editingActivityId === act.id;

                        return (
                          <div key={act.id} className="holographic-panel p-6 rounded-3xl space-y-4 hover:border-cyan-400/60 transition-all relative">
                            {/* Card Header */}
                            {(() => {
                              const actAuthorHandle = getXcHandleForAddress(act.author);
                              const rawAuthor = actAuthorHandle || act.authorName || act.author || 'Node Operator';
                              const cleanActAuthor = rawAuthor.replace(/\s*\([^)]*\)/g, '');
                              const actAvatarLetters = cleanActAuthor.replace(/^@/, '').substring(0, 2).toUpperCase() || 'NO';

                              return (
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-2xl bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center font-bold text-cyan-300 text-xs font-mono shrink-0 shadow-[0_0_10px_rgba(0,255,255,0.15)]">
                                      {actAvatarLetters}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-bold text-white text-sm flex items-center gap-1.5 font-sans truncate">
                                        <span className="truncate">{cleanActAuthor}</span>
                                        <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                        {act.editedAt && (
                                          <span className="text-[10px] font-mono text-slate-500 shrink-0">({act.editedAt})</span>
                                        )}
                                      </div>
                                      <div className="text-[10px] font-mono text-slate-400 truncate">{act.time || act.timestamp || 'Just now'}</div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span 
                                      title={act.merkleRoot ? `Chia DataLayer Merkle Root: ${act.merkleRoot}` : 'No on-chain Merkle root (local relay record)'}
                                      className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1 cursor-default select-none shadow-[0_0_10px_rgba(16,185,129,0.15)] shrink-0"
                                    >
                                      <Database className="w-3 h-3 text-emerald-400 shrink-0" />
                                      <span className="hidden sm:inline">Mrkl</span>
                                    </span>

                                {/* Author Edit & Delete Action Buttons */}
                                {isAuthor && !isEditingThis && (
                                  <div className="flex items-center gap-1 ml-2">
                                    <button
                                      onClick={() => handleStartEditActivity(act)}
                                      title="Edit Boson"
                                      className="p-1.5 rounded-lg bg-violet-950/60 border border-violet-500/30 text-violet-300 hover:text-white hover:border-cyan-400 transition-all cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => setDeletingActivityId(act.id)}
                                      title="Delete Boson"
                                      className="p-1.5 rounded-lg bg-red-950/60 border border-red-500/30 text-red-400 hover:text-red-300 hover:border-red-400 transition-all cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                            {/* Inline Edit Form Mode */}
                            {isEditingThis ? (
                              <div className="space-y-3 pt-2 p-4 rounded-2xl bg-black/70 border border-cyan-500/40 font-mono">
                                <div className="flex items-center justify-between text-xs font-mono text-cyan-300 font-bold">
                                  <span>Editing Group Boson</span>
                                  <span>{563 - editText.length} chars left</span>
                                </div>
                                <textarea
                                  rows={3}
                                  maxLength={563}
                                  value={editText}
                                  onChange={(e) => setEditText(e.target.value)}
                                  className="w-full bg-black/80 border border-cyan-500/30 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-cyan-400 font-sans"
                                />

                                {/* Edit Attachment Previews */}
                                {(editImage || editNft) && (
                                  <div className="flex flex-wrap items-center gap-3 p-2 rounded-xl bg-black/50 border border-cyan-500/20">
                                    {editImage && (
                                      <div className="relative rounded-lg overflow-hidden border border-cyan-500/30 max-w-[140px]">
                                        <img src={editImage} alt="Edit attached" className="h-16 w-full object-cover" />
                                        <button
                                          type="button"
                                          onClick={() => setEditImage(null)}
                                          className="absolute top-1 right-1 p-0.5 rounded-full bg-black/80 text-red-400"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </div>
                                    )}
                                    {editNft && (
                                      <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-violet-950/60 border border-violet-500/30 text-[10px] font-mono text-violet-200">
                                        <Tag className="w-3 h-3 text-pink-400" />
                                        <span className="truncate max-w-[120px]">{editNft.title || editNft.name}</span>
                                        <button type="button" onClick={() => setEditNft(null)} className="text-slate-400 hover:text-red-400">
                                          <X className="w-3 h-3" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div className="flex items-center justify-between pt-2">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setShowImageModal(true)}
                                      className="px-2.5 py-1 rounded-lg bg-black/60 border border-cyan-500/30 text-cyan-300 text-xs font-mono flex items-center gap-1 cursor-pointer"
                                    >
                                      <ImageIcon className="w-3 h-3 text-cyan-400" />
                                      <span>Media</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setShowNftPicker(true)}
                                      className="px-2.5 py-1 rounded-lg bg-black/60 border border-pink-500/30 text-pink-300 text-xs font-mono flex items-center gap-1 cursor-pointer"
                                    >
                                      <Tag className="w-3 h-3 text-pink-400" />
                                      <span>NFT</span>
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingActivityId(null)}
                                      className="px-3 py-1.5 rounded-xl border border-slate-700 text-slate-400 text-xs font-mono hover:text-white"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveEditActivity(act.id)}
                                      className="btn-quantum-primary px-4 py-1.5 rounded-xl text-xs uppercase font-extrabold text-black cursor-pointer shadow-[0_0_12px_rgba(0,255,255,0.3)]"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              /* Normal Particle Content Display Mode */
                              <div className="space-y-3">
                                <p className="text-sm text-slate-200 leading-relaxed font-sans font-normal">{act.text || act.content}</p>

                                {act.activeModFactBadge && (
                                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-bold">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
                                    <span>Auto-FactChecker Active Moderation · {act.activeModFactBadge}</span>
                                  </div>
                                )}

                                {act.trajectoryAdvisory && (
                                  <AegisTrajectoryBanner advisory={act.trajectoryAdvisory} itemKey={act.id} />
                                )}

                                {/* Render Attached Image */}
                                {act.image && (
                                  <div className="relative rounded-2xl overflow-hidden border border-cyan-500/30 bg-black/60 max-h-96 group">
                                    <img
                                      src={act.image}
                                      alt="Boson Attached Media"
                                      className="w-full h-full object-cover max-h-96 hover:scale-102 transition-transform duration-300 cursor-pointer"
                                      onClick={() => setLightboxImageUrl(act.image)}
                                    />
                                  </div>
                                )}

                                {/* Render Attached NFT */}
                                {act.nft && (
                                  <div className="p-3 rounded-2xl bg-violet-950/40 border border-violet-500/30 flex items-center gap-3 font-mono">
                                    {act.nft.image ? (
                                      <img src={act.nft.image} alt={act.nft.title} className="w-12 h-12 rounded-xl object-cover border border-violet-400/40" />
                                    ) : (
                                      <div className="w-12 h-12 rounded-xl bg-violet-900/60 border border-violet-400/40 flex items-center justify-center text-pink-300 font-bold">💎</div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="font-bold text-white text-xs truncate font-sans">{act.nft.title || act.nft.name || 'Chia NFT'}</div>
                                      <div className="text-[10px] text-cyan-300 font-mono">Chia NFT Attached</div>
                                    </div>
                                  </div>
                                )}

                                {/* AI Replies & @quarky responses */}
                                {act.replies && act.replies.length > 0 && (
                                  <div className="space-y-2 pt-2 border-t border-cyan-500/20 font-mono">
                                    {act.replies.map(reply => (
                                      <div key={reply.id} className={`p-3 rounded-2xl ${reply.isAi ? 'bg-cyan-950/30 border border-cyan-500/30' : 'bg-black/40 border border-slate-800'}`}>
                                        <div className="flex items-center justify-between text-xs mb-1 font-sans">
                                          <span className={`font-bold flex items-center gap-1 ${reply.isAi ? 'text-cyan-300' : 'text-slate-300'}`}>
                                            {reply.isAi && <Sparkles className="w-3.5 h-3.5 text-cyan-400" />}
                                            {reply.authorName}
                                          </span>
                                          <span className="text-[10px] text-slate-500">{reply.timestamp}</span>
                                        </div>
                                        <p className="text-xs text-slate-300 leading-relaxed font-sans whitespace-pre-line">{reply.text}</p>
                                        {reply.observerMeta && !reply.isPending && (
                                          <ObserverReplyInsight
                                            observerMeta={reply.observerMeta}
                                            contextLabel={selectedGroup.name || act.id}
                                          />
                                        )}
                                        {reply.image && (
                                          <div className="mt-2 rounded-xl overflow-hidden border border-cyan-500/30 max-w-sm">
                                            <img
                                              src={reply.image}
                                              alt="AI Generated"
                                              className="w-full h-auto object-cover cursor-pointer hover:scale-102 transition-transform"
                                              onClick={() => setLightboxImageUrl(reply.image)}
                                            />
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="holographic-panel p-12 text-center border-violet-500/20 rounded-3xl space-y-3">
                      <Sparkles className="w-12 h-12 text-cyan-400 mx-auto animate-pulse" />
                      <h3 className="text-lg text-white font-bold font-sans">No Cluster Broadcasts Yet</h3>
                      <p className="text-slate-400 max-w-md mx-auto text-xs font-sans">
                        Be the first researcher to broadcast a quantum signal or project update to {selectedGroup.name}.
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* SUB-TAB 2: MEMBERS ROSTER & AI MODERATORS */}
              {detailSubTab === 'members' && (() => {
                const roleInfo = getGroupUserRole(selectedGroup);
                const displayMembers = getPopulatedGroupMembers(selectedGroup);
                const aiModsList = Array.isArray(selectedGroup.aiModerators) && selectedGroup.aiModerators.length > 0
                  ? selectedGroup.aiModerators
                  : [
                      {
                        id: 'ai_mod_default',
                        name: 'QuantumSentinel-AI',
                        role: 'Cryptographic Proof & Merkle Guard',
                        avatar: '🤖',
                        status: 'ACTIVE',
                        rulesEnforced: 'Validates 32-byte Merkle tree root hashes & auto-filters unverified payload injections.',
                        activityCount: 142,
                        lastAction: 'Verified Merkle root hash for proposal HIP-04 (2 mins ago)'
                      }
                    ];

                return (
                  <div className="space-y-6">
                    {/* AI AGENT MODERATORS PANEL */}
                    <div className="holographic-panel p-6 rounded-3xl space-y-4 border-cyan-500/30 font-mono text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-cyan-500/20">
                        <div>
                          <h4 className="text-base font-bold text-white flex items-center gap-2 font-sans">
                            <Bot className="w-5 h-5 text-cyan-400" />
                            <span>AI Agent Moderators ({aiModsList.length})</span>
                          </h4>
                          <p className="text-slate-400 text-[11px] font-mono mt-0.5">
                            Autonomous agents assigned to enforce DAO rules, audit BLS proofs, and moderate broadcasts
                          </p>
                        </div>

                        {roleInfo.isFounder ? (
                          <button
                            onClick={() => setIsAiModalOpen(true)}
                            className="px-4 py-2 rounded-xl bg-cyan-950 border border-cyan-400 text-cyan-300 hover:bg-cyan-800/80 transition-all font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.2)] shrink-0"
                          >
                            <Plus className="w-4 h-4 text-cyan-400" />
                            <span>Assign</span>
                          </button>
                        ) : (
                          <span className="px-3.5 py-1.5 rounded-xl bg-black/60 border border-slate-700/60 text-slate-400 text-[11px] font-mono flex items-center gap-1.5 shrink-0 cursor-not-allowed" title="Only cluster founders can deploy AI moderators">
                            <Lock className="w-3.5 h-3.5 text-amber-400" />
                            <span>Founder Authority Required</span>
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-6 pt-2">
                        {aiModsList.map(agent => (
                          <div
                            key={agent.id}
                            onClick={() => setSelectedAiAgentModal(agent)}
                            className="p-4 pt-5 rounded-2xl bg-black/60 border border-cyan-500/30 space-y-2.5 relative mt-2 group hover:border-cyan-400/60 transition-all shadow-[0_0_15px_rgba(0,255,255,0.1)] cursor-pointer min-w-0 max-w-full box-border"
                          >
                            {/* Rising Top Tab Status Badge Floating Above Top Edge */}
                            <div className="absolute -top-3.5 right-4 z-10 px-3 py-1 rounded-t-xl rounded-b-md bg-emerald-950 border border-emerald-400/80 text-emerald-400 shadow-[0_-4px_12px_rgba(16,185,129,0.3)] flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-wider group-hover:scale-105 transition-transform">
                              <span className="animate-pulse">●</span>
                              <span>{agent.status}</span>
                            </div>

                            <div className="flex items-center gap-3 min-w-0 w-full">
                              <span className="text-2xl p-1.5 bg-cyan-950/80 border border-cyan-500/40 rounded-xl shrink-0">{agent.avatar}</span>
                              <div className="overflow-hidden min-w-0 flex-1">
                                <div className="font-bold text-white text-xs font-sans group-hover:text-cyan-300 transition-colors truncate">{agent.name}</div>
                                <div className="text-[10px] text-cyan-300 font-mono truncate break-all">{agent.role}</div>
                              </div>
                            </div>

                            <div className="text-[11px] text-slate-300 bg-black/40 p-2.5 rounded-xl border border-cyan-500/10 leading-relaxed font-sans break-words max-w-full overflow-hidden min-w-0">
                              <span className="text-cyan-400 font-bold font-mono">Enforced Rules: </span>
                              {agent.rulesEnforced}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400 pt-1 border-t border-cyan-500/10 font-mono min-w-0 w-full overflow-hidden">
                              <span className="truncate pr-2 min-w-0 max-w-[200px] sm:max-w-none break-all">Log: {agent.lastAction}</span>
                              <div className="flex items-center gap-2 shrink-0 ml-auto">
                                <span className="text-cyan-300 font-bold">{agent.activityCount} Actions</span>
                                {roleInfo.isFounder && (
                                  <button
                                    onClick={(e) => handleRemoveAiModerator(agent.id, e)}
                                    className="p-1 rounded-lg bg-red-950/60 border border-red-500/40 text-red-400 hover:text-red-200 hover:bg-red-900/80 transition-colors cursor-pointer"
                                    title="Remove AI Moderator Agent"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* GAMIFIED MEMBERS ROSTER PANEL */}
                    <div className="holographic-panel p-6 rounded-3xl space-y-6 border-violet-500/30 font-mono">
                      <div className="flex justify-between items-center pb-4 border-b border-violet-500/20">
                        <div>
                          <h3 className="text-lg font-bold text-white flex items-center gap-2 font-sans">
                            <Award className="w-5 h-5 text-cyan-400" />
                            <span>Cluster Members & Gamified Contribution XP</span>
                          </h3>
                          <p className="text-xs text-slate-400 font-mono mt-0.5">
                            Showing {displayMembers.length} active researchers ranked by proposals voted, emissions, and on-chain swaps
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-6 pt-2">
                        {displayMembers.map((member) => (
                          <div
                            key={member.id}
                            onClick={() => setSelectedMemberModal(member)}
                            className="bg-black/50 p-4 pt-5 rounded-2xl border border-violet-500/30 hover:border-cyan-400/60 transition-all cursor-pointer space-y-3 group shadow-[0_0_15px_rgba(139,92,246,0.1)] relative mt-2"
                          >
                            {/* Rising Rounded Tab Badge Floating Above Top Boundary */}
                            <div className="absolute -top-3.5 right-4 z-10 px-3 py-1 rounded-t-xl rounded-b-md bg-cyan-950 border border-cyan-400/80 text-cyan-300 shadow-[0_-4px_12px_rgba(0,255,255,0.3)] flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider group-hover:scale-105 transition-transform">
                              <span>{member.badgeIcon || '⚛️'}</span>
                              <span>{member.rank || 'Member'}</span>
                            </div>

                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 overflow-hidden min-w-0">
                                <div className="w-11 h-11 rounded-full bg-violet-950 border border-cyan-400/50 flex items-center justify-center font-bold text-cyan-300 text-sm overflow-hidden shrink-0 shadow-inner group-hover:border-cyan-300 transition-colors">
                                  {member.avatar ? (
                                    <img alt={member.name} className="w-full h-full object-cover" src={member.avatar} />
                                  ) : (
                                    member.name.substring(0, 2).toUpperCase()
                                  )}
                                </div>
                                <div className="overflow-hidden min-w-0">
                                  <div className="text-xs font-bold text-white font-sans group-hover:text-cyan-300 transition-colors truncate pr-2">{member.name}</div>
                                  <p className="text-[10px] text-cyan-400 font-mono truncate">{member.username}</p>
                                </div>
                              </div>

                              <div className="flex flex-col items-end shrink-0 pt-1">
                                <span className="text-[10px] font-bold text-slate-200 font-mono">
                                  Lvl {member.level || 5}
                                </span>
                                <span className="text-[9px] font-mono text-cyan-400/80">
                                  {member.xp?.toLocaleString() || '1,200'} XP
                                </span>
                              </div>
                            </div>

                            {/* XP Progress Bar */}
                            <div className="space-y-1 pt-1">
                              <div className="flex justify-between text-[9px] font-mono text-slate-400">
                                <span>Progress to Lvl {(member.level || 5) + 1}</span>
                                <span className="text-cyan-300">{(member.xp || 1200) % 1000} / 1000 XP</span>
                              </div>
                              <div className="w-full h-1.5 bg-black/60 rounded-full overflow-hidden border border-violet-500/20">
                                <div
                                  className="h-full bg-gradient-to-r from-cyan-400 to-violet-400 rounded-full transition-all"
                                  style={{ width: `${Math.min(100, Math.max(15, ((member.xp || 1200) % 1000) / 10))}%` }}
                                />
                              </div>
                            </div>

                            {/* Contribution Metrics Badges Footer */}
                            <div className="grid grid-cols-4 gap-1 text-[9px] font-mono text-center pt-2 border-t border-violet-500/20">
                              <div className="bg-black/40 p-1 rounded-lg">
                                <div className="text-slate-400">Votes</div>
                                <div className="text-cyan-300 font-bold">{member.proposalsVoted || 12}</div>
                              </div>
                              <div className="bg-black/40 p-1 rounded-lg">
                                <div className="text-slate-400">Signals</div>
                                <div className="text-cyan-300 font-bold">{member.signalsEmitted || 24}</div>
                              </div>
                              <div className="bg-black/40 p-1 rounded-lg">
                                <div className="text-slate-400">Swaps</div>
                                <div className="text-cyan-300 font-bold">{member.swapsExecuted || 5}</div>
                              </div>
                              <div className="bg-black/40 p-1 rounded-lg">
                                <div className="text-slate-400">Uptime</div>
                                <div className="text-emerald-400 font-bold">{member.reliability || '99.5%'}</div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* SUB-TAB 3: ABOUT */}
              {detailSubTab === 'about' && (
                <div className="space-y-6">
                  {/* Overview Card */}
                  <div className="holographic-panel p-6 rounded-3xl space-y-4 border-violet-500/30 font-mono text-xs">
                    <h3 className="text-lg font-bold text-white font-sans flex items-center gap-2">
                      <Info className="w-5 h-5 text-cyan-400" />
                      About {selectedGroup.name}
                    </h3>
                    <p className="text-slate-300 leading-relaxed font-sans text-xs">{selectedGroup.description}</p>
                    
                    <div className="pt-4 border-t border-violet-500/20">
                      <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-3">Associated Scientific Field</h4>
                      <div className="flex flex-wrap gap-2">
                        <span className="px-3.5 py-1.5 rounded-xl bg-violet-950/60 border border-violet-500/40 text-violet-200 text-xs font-semibold">
                          #{selectedGroup.field}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Financial & Economic Specs Card */}
                  <div className="holographic-panel p-6 rounded-3xl space-y-4 border-violet-500/30 font-mono text-xs">
                    <h3 className="text-lg font-bold text-white font-sans flex items-center gap-2">
                      <Coins className="w-5 h-5 text-cyan-400" />
                      Economic & Treasury Model
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-black/40 p-4 rounded-2xl border border-violet-500/20">
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Subscription Fee</p>
                        <p className="text-lg font-bold text-white font-mono mt-1">{selectedGroup.subscriptionFee}</p>
                      </div>
                      <div className="bg-black/40 p-4 rounded-2xl border border-violet-500/20">
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Join Fee</p>
                        <p className="text-lg font-bold text-white font-mono mt-1">{selectedGroup.joinFee}</p>
                      </div>
                    </div>

                    {selectedGroup.chiaAddress && (
                      <div className="p-4 rounded-2xl bg-black/40 border border-violet-500/30 flex items-center justify-between gap-4">
                        <div className="space-y-1 overflow-hidden">
                          <p className="text-[10px] text-slate-400 uppercase font-semibold">Chia Wallet Address</p>
                          <p className="text-xs font-mono text-cyan-300 truncate">{selectedGroup.chiaAddress}</p>
                        </div>
                        <button
                          onClick={() => copyAddress(selectedGroup.chiaAddress)}
                          className="p-2.5 rounded-xl bg-violet-950/80 border border-violet-500/40 text-violet-300 hover:text-white shrink-0 cursor-pointer"
                        >
                          {copiedAddr ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                    )}

                    {/* Non-Custodial Group Subscription (.offer Intent) */}
                    {(() => {
                      void subRefreshTick;
                      const subHandle = profile?.username ? `@${profile.username.replace(/^@/, '')}` : '@citizen';
                      const activeSub = getActiveSubscription(selectedGroup.id, subHandle);
                      const groupWallets = getGroupWallets(selectedGroup.id);
                      return (
                        <div className="space-y-4 pt-4 border-t border-violet-500/20">
                          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-cyan-950/30 border border-cyan-500/30">
                            <div>
                              <div className="font-bold text-white font-sans text-sm">
                                Sovereign Group Subscription (.offer Intent)
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {activeSub
                                  ? `Subscribed (${activeSub.priceXch} XCH / 30d) • Auto-Renew: ${activeSub.autoRenew ? 'ON' : 'OFF'}`
                                  : 'Support cluster mirrors & research via peer-to-peer Chia .offer intent'}
                              </div>
                            </div>
                            {activeSub ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    toggleSubscriptionAutoRenew(activeSub.id);
                                    setSubRefreshTick(t => t + 1);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-slate-900 border border-cyan-500/40 text-cyan-300 text-xs font-bold cursor-pointer"
                                >
                                  {activeSub.autoRenew ? 'Disable Auto-Renew' : 'Enable Auto-Renew'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    cancelSubscription(activeSub.id);
                                    setSubRefreshTick(t => t + 1);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-300 text-xs font-bold cursor-pointer"
                                >
                                  Cancel Sub
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  createOfferSubscription({
                                    targetId: selectedGroup.id,
                                    targetType: 'group',
                                    targetName: selectedGroup.name,
                                    subscriber: subHandle,
                                    priceXch: 0.25
                                  });
                                  setSubRefreshTick(t => t + 1);
                                }}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Subscribe (0.25 XCH .offer)
                              </button>
                            )}
                          </div>

                          {/* Group Multi-Wallet Registry */}
                          <div className="p-4 rounded-2xl bg-black/40 border border-violet-500/20 space-y-3">
                            <div className="font-bold text-violet-300 text-xs uppercase">
                              Group Multi-Wallet Registry ({groupWallets.length + (selectedGroup.chiaAddress ? 1 : 0)})
                            </div>
                            {groupWallets.map((gw) => (
                              <div key={gw.id} className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-950 border border-slate-800">
                                <span className="text-white font-bold">{gw.label}</span>
                                <span className="text-cyan-300 truncate max-w-[220px]">{gw.address}</span>
                              </div>
                            ))}
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                placeholder="Vault Label (e.g. CAT Liquidity Vault)"
                                value={groupWalletLabel}
                                onChange={(e) => setGroupWalletLabel(e.target.value)}
                                className="bg-slate-950 border border-violet-500/30 rounded-xl px-3 py-2 text-xs text-white"
                              />
                              <input
                                type="text"
                                placeholder="xch1... or txch1..."
                                value={groupWalletAddr}
                                onChange={(e) => setGroupWalletAddr(e.target.value)}
                                className="flex-1 bg-slate-950 border border-violet-500/30 rounded-xl px-3 py-2 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  try {
                                    setGroupWalletErr('');
                                    addGroupWallet(selectedGroup.id, { label: groupWalletLabel, address: groupWalletAddr });
                                    setGroupWalletLabel('');
                                    setGroupWalletAddr('');
                                    setSubRefreshTick(t => t + 1);
                                  } catch (err) {
                                    setGroupWalletErr(err.message);
                                  }
                                }}
                                className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                              >
                                + Add Vault
                              </button>
                            </div>
                            {groupWalletErr && <div className="text-rose-400 text-[11px]">{groupWalletErr}</div>}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* SUB-TAB 4: ASSETS */}
              {detailSubTab === 'assets' && (
                <div className="holographic-panel p-6 rounded-3xl space-y-6 border-violet-500/30 font-mono">
                  <h3 className="text-lg font-bold text-white font-sans flex items-center gap-2">
                    <Layers className="w-5 h-5 text-cyan-400" />
                    Cluster Digital Assets
                  </h3>

                  {selectedGroup.assets && selectedGroup.assets.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {selectedGroup.assets.map((asset) => (
                        <div key={asset.id} className="bg-black/40 rounded-2xl overflow-hidden border border-violet-500/20 hover:border-cyan-400/50 transition-all group">
                          <div className="aspect-square bg-violet-950 overflow-hidden relative">
                            {asset.image ? (
                              <img alt={asset.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" src={asset.image} />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-violet-400">Asset</div>
                            )}
                          </div>
                          <div className="p-3">
                            <p className="text-xs font-bold text-white truncate font-sans">{asset.name}</p>
                            <p className="text-[10px] text-cyan-400">{asset.price || asset.type}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400 space-y-2">
                      <Layers className="w-10 h-10 text-violet-400 mx-auto opacity-60" />
                      <p className="text-xs font-semibold">No assets registered to this cluster yet.</p>
                    </div>
                  )}
                </div>
              )}

              {/* SUB-TAB 5: DAO */}
              {detailSubTab === 'dao' && selectedGroup.isDao && (
                <div className="space-y-6">
                  {/* Chia DAO v1 (Rue v0.11.0 12-Puzzle Standard) Suite */}
                  <RueGroupDaoPanel group={selectedGroup} />

                  {/* DAO Rules Consensus Card */}
                  <div className="holographic-panel p-6 rounded-3xl space-y-4 border-pink-500/30 font-mono text-xs">
                    <h3 className="text-lg font-bold text-white font-sans flex items-center gap-2">
                      <Cpu className="w-5 h-5 text-pink-400" />
                      DAO Governance & Consensus Rules
                    </h3>

                    {selectedGroup.daoRules && (
                      <div className="grid grid-cols-3 gap-4 pt-2">
                        <div className="bg-black/40 p-4 rounded-2xl border border-pink-500/20">
                          <p className="text-[10px] text-pink-300 uppercase font-mono">Timelock</p>
                          <p className="text-lg font-bold text-white font-mono mt-1">{selectedGroup.daoRules.timelockBlocks} Blocks</p>
                        </div>
                        <div className="bg-black/40 p-4 rounded-2xl border border-pink-500/20">
                          <p className="text-[10px] text-pink-300 uppercase font-mono">Pass Threshold</p>
                          <p className="text-lg font-bold text-white font-mono mt-1">{selectedGroup.daoRules.passPercentage}%</p>
                        </div>
                        <div className="bg-black/40 p-4 rounded-2xl border border-pink-500/20">
                          <p className="text-[10px] text-pink-300 uppercase font-mono">Min Proposal</p>
                          <p className="text-lg font-bold text-white font-mono mt-1">{selectedGroup.daoRules.minProposalAmount}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Treasury & Proposal Form */}
                  <div className="holographic-panel p-6 rounded-3xl border-pink-500/30 space-y-4 font-mono text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-pink-300 uppercase text-xs flex items-center gap-2">
                        <Coins className="w-4 h-4 text-pink-400" />
                        Multi-Sig Treasury: {selectedGroup.treasuryXch} XCH
                      </span>
                    </div>

                    <form onSubmit={handleAddProposal} className="space-y-3 pt-2 border-t border-pink-500/20">
                      <input
                        type="text"
                        placeholder="Proposal Title (e.g. HIP-05 Network Expansion)"
                        value={newPropTitle}
                        onChange={(e) => setNewPropTitle(e.target.value)}
                        className="w-full bg-black/60 border border-pink-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-pink-400"
                      />
                      <textarea
                        rows={3}
                        placeholder="Detailed proposal rationale..."
                        value={newPropDesc}
                        onChange={(e) => setNewPropDesc(e.target.value)}
                        className="w-full bg-black/60 border border-pink-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-pink-400 font-sans"
                      />
                      <button
                        type="submit"
                        disabled={!newPropTitle.trim()}
                        className="btn-quantum-primary px-6 py-2.5 rounded-xl text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                      >
                        Submit Proposal On-Chain
                      </button>
                    </form>
                  </div>

                  {/* Proposals List */}
                  <div className="space-y-4 font-mono text-xs">
                    <h3 className="text-base font-bold text-white font-sans">Active Governance Proposals ({selectedGroup.proposals.length})</h3>
                    {selectedGroup.proposals.map(prop => (
                      <div key={prop.id} className="holographic-panel p-5 rounded-2xl space-y-4 border-pink-500/20">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-white text-base font-sans">{prop.title}</h4>
                          <span className="px-3 py-1 rounded-full bg-pink-950 text-pink-300 border border-pink-500/40 text-[10px] font-bold">
                            {prop.status}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed font-sans">{prop.description}</p>

                        <div className="space-y-2 pt-2 border-t border-pink-500/10 text-xs">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-emerald-400">FOR: {prop.votesFor.toLocaleString()} CAT</span>
                            <span className="text-red-400">AGAINST: {prop.votesAgainst.toLocaleString()} CAT</span>
                          </div>

                          <div className="flex gap-3">
                            <button
                              onClick={() => handleVoteProposal(prop.id, 'for')}
                              disabled={prop.userVoted !== null}
                              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                prop.userVoted === 'for'
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                              }`}
                            >
                              {prop.userVoted === 'for' ? '✓ Voted FOR' : 'Vote FOR (+500 CAT)'}
                            </button>
                            <button
                              onClick={() => handleVoteProposal(prop.id, 'against')}
                              disabled={prop.userVoted !== null}
                              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                prop.userVoted === 'against'
                                  ? 'bg-red-950 text-red-300 border border-red-500/40'
                                  : 'bg-red-600 text-white hover:bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                              }`}
                            >
                              {prop.userVoted === 'against' ? '✓ Voted AGAINST' : 'Vote AGAINST (+500 CAT)'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>
        </div>
      )}

      {/* VIEW 3: ESTABLISH NEW GROUP / DAO MODAL */}
      {activeView === 'create' && (
        <div className="holographic-panel p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-500/40">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Plus className="w-5 h-5 text-cyan-400" />
              Establish New Cluster or Quantum DAO
            </h3>
            <button
              onClick={() => setActiveView('list')}
              className="text-xs font-mono text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleCreateGroup} className="space-y-4 font-mono">
            {/* DAO Checkbox Switch */}
            <div className="p-4 rounded-2xl bg-black/60 border border-cyan-500/30 flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="font-bold text-white text-sm font-sans">Enable Quantum DAO Governance Layer</div>
                <div className="text-[10px] text-slate-400">Adds multi-sig XCH treasury wallet & CAT governance voting</div>
              </div>
              <input
                type="checkbox"
                checked={isDaoType}
                onChange={(e) => setIsDaoType(e.target.checked)}
                className="w-5 h-5 accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-300">Group / DAO Name</label>
              <input
                type="text"
                placeholder="e.g. Astrophysics Simulation Pod"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-300">Field / Domain Category</label>
              <select
                value={groupField}
                onChange={(e) => setGroupField(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
              >
                {fieldsList.map(f => (
                  <option key={f} value={f} className="bg-slate-900 text-white">{f}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-300">Group Description</label>
              <textarea
                rows={4}
                placeholder="Describe the research goals and collaboration purpose..."
                value={groupDescription}
                onChange={(e) => setGroupDescription(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-sans"
              />
            </div>

            {isDaoType && (
              <div className="space-y-3 p-4 rounded-2xl bg-pink-950/40 border border-pink-500/30">
                <div className="space-y-1.5">
                  <label className="text-xs text-pink-300 font-bold">Initial Treasury Funding (XCH)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={treasuryXch}
                    onChange={(e) => setTreasuryXch(e.target.value)}
                    className="w-full bg-black/60 border border-pink-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-pink-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-cyan-300 font-bold">
                    Chia DAO v1 (Rue v0.11.0) Governance Mode
                  </label>
                  <select
                    value={rueGovernanceMode}
                    onChange={(e) => setRueGovernanceMode(e.target.value)}
                    className="w-full bg-black/60 border border-cyan-500/40 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="token_weighted">Token-Weighted CAT2 Lockup (dao_vote_lockup.rue)</option>
                    <option value="soulbound_1p1v">1p1v Soulbound + Depth-32 IMT not.bot Registry (dao_member_lockup.rue + dao_registry.rue)</option>
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={!groupName.trim()}
              className="w-full btn-quantum-primary py-3.5 rounded-xl text-xs uppercase font-extrabold disabled:opacity-50 cursor-pointer"
            >
              Establish Group & Anchor DataLayer Store
            </button>
          </form>
        </div>
      )}

      {/* MEMBER CONTRIBUTION & GAMIFIED BADGES MODAL */}
      {selectedMemberModal && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="holographic-panel w-full max-w-lg p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-400/60 shadow-[0_0_30px_rgba(0,255,255,0.3)] relative font-mono">
            <button
              onClick={() => setSelectedMemberModal(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-black/60 border border-violet-500/30 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Member Header */}
            <div className="flex items-center gap-4 border-b border-cyan-500/20 pb-4">
              <div className="w-16 h-16 rounded-full bg-cyan-950 border-2 border-cyan-400 flex items-center justify-center font-bold text-cyan-300 text-xl overflow-hidden shrink-0 shadow-[0_0_20px_rgba(0,255,255,0.4)]">
                {selectedMemberModal.avatar ? (
                  <img alt={selectedMemberModal.name} className="w-full h-full object-cover" src={selectedMemberModal.avatar} />
                ) : (
                  selectedMemberModal.name.substring(0, 2).toUpperCase()
                )}
              </div>

              <div className="space-y-1 overflow-hidden">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-extrabold text-white font-sans truncate">{selectedMemberModal.name}</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-950 border border-cyan-400 text-cyan-300 text-[10px] font-bold">
                    Lvl {selectedMemberModal.level || 5}
                  </span>
                </div>
                <p className="text-xs text-cyan-400 font-mono truncate">{selectedMemberModal.username}</p>
                <p className="text-[10px] text-slate-400 truncate">{selectedMemberModal.address}</p>
              </div>
            </div>

            {/* XP Progress & Level Progression */}
            <div className="p-4 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 uppercase">Contribution Rank</span>
                <span className="text-cyan-300 font-bold">{selectedMemberModal.badge || selectedMemberModal.rank}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 uppercase">Experience Points</span>
                <span className="text-white font-bold">{selectedMemberModal.xp?.toLocaleString() || '1,200'} XP</span>
              </div>
              <div className="w-full h-2 bg-black/80 rounded-full overflow-hidden border border-cyan-500/30">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-violet-400 rounded-full"
                  style={{ width: `${Math.min(100, Math.max(15, ((selectedMemberModal.xp || 1200) % 1000) / 10))}%` }}
                />
              </div>
            </div>

            {/* Badges Earned Grid */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-widest flex items-center gap-1.5">
                <Award className="w-4 h-4 text-cyan-400" />
                Earned Web3 Badges ({selectedMemberModal.badgesEarned?.length || 1})
              </h4>

              <div className="grid grid-cols-2 gap-2.5">
                {selectedMemberModal.badgesEarned?.map((b, idx) => (
                  <div key={idx} className="p-3 rounded-2xl bg-black/60 border border-violet-500/30 flex items-center gap-2.5">
                    <span className="text-xl p-1 bg-violet-950/80 border border-violet-500/40 rounded-xl">{b.icon}</span>
                    <div className="overflow-hidden">
                      <div className="text-xs font-bold text-white font-sans truncate">{b.name}</div>
                      <div className="text-[9px] text-slate-400 truncate">{b.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Contribution Ledger */}
            <div className="grid grid-cols-4 gap-2 text-center text-xs border-t border-cyan-500/20 pt-4">
              <div className="p-2 bg-black/60 rounded-xl border border-cyan-500/10">
                <div className="text-[10px] text-slate-400">Proposals</div>
                <div className="text-cyan-300 font-bold text-sm">{selectedMemberModal.proposalsVoted || 12}</div>
              </div>
              <div className="p-2 bg-black/60 rounded-xl border border-cyan-500/10">
                <div className="text-[10px] text-slate-400">Signals</div>
                <div className="text-cyan-300 font-bold text-sm">{selectedMemberModal.signalsEmitted || 24}</div>
              </div>
              <div className="p-2 bg-black/60 rounded-xl border border-cyan-500/10">
                <div className="text-[10px] text-slate-400">Swaps</div>
                <div className="text-cyan-300 font-bold text-sm">{selectedMemberModal.swapsExecuted || 5}</div>
              </div>
              <div className="p-2 bg-black/60 rounded-xl border border-cyan-500/10">
                <div className="text-[10px] text-slate-400">Uptime</div>
                <div className="text-emerald-400 font-bold text-sm">{selectedMemberModal.reliability || '99.5%'}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ASSIGN AI AGENT MODERATOR MODAL */}
      {isAiModalOpen && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="holographic-panel w-full max-w-xl p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-400/60 shadow-[0_0_30px_rgba(0,255,255,0.3)] relative font-mono">
            <button
              onClick={() => setIsAiModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full bg-black/60 border border-cyan-500/30 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-white font-sans flex items-center gap-2">
                <Bot className="w-6 h-6 text-cyan-400" />
                Assign AI Agent Moderator
              </h3>
              <p className="text-xs text-slate-400">Deploy an autonomous AI agent to safeguard this Quantum Group</p>
            </div>

            <form onSubmit={handleAssignAiAgent} className="space-y-4 pt-2">
              {aiFormError && (
                <div className="p-3 rounded-xl border border-red-500/40 bg-red-950/60 text-red-300 text-xs font-mono">{aiFormError}</div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">Select Agent Model</label>
                <select
                  value={aiFormAgent}
                  onChange={(e) => setAiFormAgent(e.target.value)}
                  className="w-full bg-black/80 border border-cyan-500/40 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                >
                  <option value="Quarky AI (AMD Ryzen Stryx HALO)">Quarky AI (AMD Ryzen Stryx HALO - 80 TOPS)</option>
                  <option value="Higgs Aegis (Rule-Enforcer v3.2)">Higgs Aegis (Rule-Enforcer v3.2)</option>
                  <option value="Auto-FactChecker (Chia DataLayer Verified)">Auto-FactChecker (Chia DataLayer Verified)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">Autonomy Level</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Advisory', 'Active Moderation', 'Full Autonomous'].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setAiFormAutonomy(level)}
                      className={`p-2.5 rounded-xl border text-[11px] font-bold transition-all text-center ${
                        aiFormAutonomy === level
                          ? 'bg-cyan-950/80 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(0,255,255,0.4)]'
                          : 'bg-black/60 border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 font-bold uppercase tracking-wider block">Moderation Directives & Rules</label>
                <textarea
                  value={aiFormDirectives}
                  onChange={(e) => setAiFormDirectives(e.target.value)}
                  placeholder="e.g. Ensure strict scientific rigor. Flag speculative math and reject abusive content."
                  rows={3}
                  className="w-full bg-black/80 border border-cyan-500/40 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-sans resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAiModalOpen(false)}
                  className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 text-xs font-bold hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-quantum-primary py-2.5 px-6 rounded-xl text-xs uppercase font-extrabold text-black flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,255,255,0.4)]"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Deploy Agent</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI AGENT MODERATOR ACTION LOG AUDIT LEDGER MODAL */}
      {selectedAiAgentModal && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="holographic-panel w-full max-w-xl p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-400/60 shadow-[0_0_30px_rgba(0,255,255,0.3)] relative font-mono mt-4">
            <button
              onClick={() => setSelectedAiAgentModal(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-black/60 border border-cyan-500/30 text-slate-400 hover:text-white cursor-pointer z-20"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Rising Top Status Tab on Modal */}
            <div className="absolute -top-3.5 left-8 z-10 px-4 py-1 rounded-t-xl rounded-b-md bg-emerald-950 border border-emerald-400 text-emerald-400 shadow-[0_-4px_12px_rgba(16,185,129,0.3)] flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
              <span className="animate-pulse">●</span>
              <span>{selectedAiAgentModal.status || 'ACTIVE'}</span>
            </div>

            {/* Agent Header */}
            <div className="flex items-center gap-4 border-b border-cyan-500/20 pb-4 pt-2">
              <span className="text-4xl p-2.5 bg-cyan-950/80 border border-cyan-500/40 rounded-2xl shrink-0 shadow-[0_0_15px_rgba(0,255,255,0.3)]">
                {selectedAiAgentModal.avatar || '🤖'}
              </span>
              <div className="space-y-1 overflow-hidden min-w-0">
                <h3 className="text-xl font-extrabold text-white font-sans truncate">{selectedAiAgentModal.name}</h3>
                <p className="text-xs text-cyan-300 font-mono truncate">{selectedAiAgentModal.role}</p>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                  <span>Autonomous DAO Moderator</span>
                  <span>•</span>
                  <span className="text-emerald-400 font-bold">{selectedAiAgentModal.activityCount || 142} Actions Logged</span>
                </div>
              </div>
            </div>

            {/* Enforced Rules & Policy Parameters */}
            <div className="p-4 rounded-2xl bg-black/60 border border-cyan-500/30 space-y-2 text-xs min-w-0 max-w-full overflow-hidden">
              <div className="text-cyan-400 font-bold uppercase tracking-wider flex items-center gap-1.5 text-[11px]">
                <ShieldAlert className="w-4 h-4 text-cyan-400" />
                <span>Enforced Policy & Guidelines</span>
              </div>
              <p className="text-slate-200 leading-relaxed font-sans text-xs break-words max-w-full overflow-hidden">
                {selectedAiAgentModal.rulesEnforced}
              </p>
            </div>

            {/* Real-time Moderation Activity Log Audit Ledger */}
            <div className="space-y-3 min-w-0 max-w-full">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-cyan-400" />
                  <span>Moderation Activity Log Ledger</span>
                </h4>
                <span className="text-[10px] text-slate-400 font-mono">Live P2P Event Stream</span>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {getAgentActionLogs(selectedAiAgentModal).map((log) => (
                  <div key={log.id} className="p-3 rounded-xl bg-black/50 border border-cyan-500/10 space-y-1 text-xs font-mono min-w-0 max-w-full overflow-hidden">
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-500/30 font-bold text-[9px] shrink-0">
                          {log.type}
                        </span>
                        <span className="text-slate-400 shrink-0">{log.time}</span>
                      </div>
                      <span className="text-emerald-400 font-bold text-[9px] shrink-0">✓ {log.status}</span>
                    </div>
                    <p className="text-slate-200 text-xs font-sans pl-1 break-words max-w-full overflow-hidden">{log.text}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono">
              <span className="text-[10px] text-slate-400">
                Logged & verified via DIG Merkle tree roots
              </span>
              {selectedGroup && getGroupUserRole(selectedGroup).isFounder && (
                <button
                  onClick={(e) => handleRemoveAiModerator(selectedAiAgentModal.id, e)}
                  className="px-3.5 py-1.5 rounded-xl bg-red-950/80 border border-red-500/50 text-red-300 hover:bg-red-900 hover:text-white transition-all font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_12px_rgba(239,68,68,0.2)] shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  <span>Dismiss AI Moderator</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Retract/Delete Boson Particle Confirmation Modal */}
      {deletingActivityId && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-950 border border-red-500/40 rounded-3xl p-6 space-y-4 font-mono shadow-[0_0_30px_rgba(239,68,68,0.2)]">
            <div className="flex items-center gap-3 text-red-400">
              <Trash2 className="w-6 h-6" />
              <h3 className="text-lg font-bold text-white">Retract Boson?</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-sans">
              Are you sure you want to retract and delete this Boson from this Group cluster? This action cannot be undone.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingActivityId(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-xs font-bold hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDeleteActivity(deletingActivityId)}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold uppercase cursor-pointer shadow-[0_0_15px_rgba(239,68,68,0.4)]"
              >
                Retract Boson
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Attach Modal */}
      {showImageModal && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-lg bg-slate-950 border border-cyan-500/40 rounded-3xl p-6 space-y-4 font-mono shadow-[0_0_30px_rgba(0,255,255,0.2)]">
            <div className="flex items-center justify-between text-white">
              <h3 className="text-base font-bold flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-cyan-400" />
                Attach Image to Group Boson
              </h3>
              <button type="button" onClick={() => setShowImageModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 border-b border-cyan-500/20 pb-2">
              <button
                type="button"
                onClick={() => setImageTab('url')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${imageTab === 'url' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'}`}
              >
                Image URL
              </button>
              <button
                type="button"
                onClick={() => setImageTab('upload')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${imageTab === 'upload' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'}`}
              >
                Upload File
              </button>
            </div>

            {imageTab === 'url' ? (
              <form onSubmit={(e) => handleImageUrlSubmit(e, Boolean(editingActivityId))} className="space-y-3">
                <input
                  type="url"
                  placeholder="https://example.com/image.jpg"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
                  required
                />
                <button
                  type="submit"
                  className="w-full btn-quantum-primary py-2.5 rounded-xl text-xs uppercase font-extrabold text-black"
                >
                  Attach Image URL
                </button>
              </form>
            ) : (
              <div className="space-y-3 text-center">
                <label className="block p-6 rounded-2xl border-2 border-dashed border-cyan-500/40 hover:border-cyan-400 bg-black/40 cursor-pointer">
                  <Upload className="w-8 h-8 text-cyan-400 mx-auto mb-2" />
                  <span className="text-xs text-slate-300 block">Click to select image file from your device</span>
                  <input type="file" accept="image/*" onChange={(e) => handleImageFileUpload(e, Boolean(editingActivityId))} className="hidden" />
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {/* NFT Picker Modal */}
      {showNftPicker && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-xl bg-slate-950 border border-pink-500/40 rounded-3xl p-6 space-y-4 font-mono shadow-[0_0_30px_rgba(236,72,153,0.2)] max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between text-white shrink-0">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Tag className="w-5 h-5 text-pink-400" />
                Select Chia NFT from Wallet
              </h3>
              <button type="button" onClick={() => setShowNftPicker(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pr-1 flex-1">
              {balances && balances.nfts && balances.nfts.length > 0 ? (
                balances.nfts.map((nft) => (
                  <div key={nft.id || nft.launcherId} className="p-3 rounded-2xl bg-black/60 border border-pink-500/30 flex items-center justify-between gap-3 hover:border-pink-400 transition-all">
                    <div className="flex items-center gap-3 min-w-0">
                      {nft.image ? (
                        <img src={nft.image} alt={nft.title} className="w-12 h-12 rounded-xl object-cover border border-pink-400/40" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-pink-950/80 border border-pink-400/40 flex items-center justify-center text-pink-300 font-bold">
                          💎
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-white text-xs truncate">{nft.title || nft.name || 'Chia NFT'}</div>
                        <div className="text-[10px] text-slate-400 truncate">Launcher: {nft.launcherId || nft.id}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectNft(nft, Boolean(editingActivityId))}
                      className="px-3 py-1.5 rounded-xl bg-pink-500 text-black font-extrabold text-xs hover:bg-pink-400 cursor-pointer shrink-0"
                    >
                      Attach
                    </button>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No NFTs found in connected wallet balance. Mint an AI render or NFT first!
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxImageUrl && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md" onClick={() => setLightboxImageUrl(null)}>
          <div className="relative max-w-4xl max-h-[90vh] rounded-3xl overflow-hidden border border-cyan-500/40" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImageUrl} alt="Full view" className="max-w-full max-h-[85vh] object-contain" />
            <button
              type="button"
              onClick={() => setLightboxImageUrl(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/80 text-white hover:text-cyan-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
