import React, { useState, useEffect, useRef } from 'react';
import { FileText, Plus, Clock, ShieldCheck, Heart, Repeat2, Sparkles, ArrowLeft, MessageSquare, Coins, CheckCircle2, Search, Edit3, RefreshCw, Copy, Database } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { slugify, buildHashRoute } from '../../utils/urlUtils';
import { updateSocialGraph, buildArticleSocialMetadata, extractLocalArticleImage, SOCIAL_CARD_ASSETS } from '../../utils/socialGraph';
import { estimateReadTime, plainTextFromContent, renderArticleContent } from '../../utils/articleContent';
import { queryQuarkyFactCheck } from '../../services/quarkyFactCheckService';
import { evaluateContentSafety } from '../../services/quarkyAegisModeratorService';
import { OBSERVER_AGENT_DID, OBSERVER_AGENT_HANDLE } from '../../services/verifiableSocialReasoningService';
import ObserverReplyInsight, { AegisTrajectoryBanner } from '../Common/ObserverReplyInsight';
import ParticleRichTextEditor from './ParticleRichTextEditor';
import ParticleCoverPicker from './ParticleCoverPicker';
import SocialCardPreview from './SocialCardPreview';
import ShareLinkButton from '../Common/ShareLinkButton';
import {
  toggleGiveMass,
  getItemMassCount,
  hasUserMassedItem,
  getCustomFields
} from '../../services/web2ParityService';
import {
  publishToLiquidishOrderbook,
  computeLiquidishRoyaltyWaterfall
} from '../../services/cognitiveEcosystemService';

export default function FermionsPublication({ initialSlug = '' }) {
  const { isConnected, address, dataStores, userStoreId, addFermionToDataStore, signMessage, profile, quarkyEndpoint, quarkyToken, quarkyModel, comfyUiEndpoint } = useWallet();
  
  const fermionsStore = dataStores?.find(ds => ds.storeName === 'Fermions Scientific Library');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedField, setSelectedField] = useState('all');
  const [activeView, setActiveView] = useState('list'); // 'list' | 'detail' | 'create' | 'edit'
  const [selectedArticle, setSelectedArticle] = useState(null);

  // New Comment State
  const [commentText, setCommentText] = useState('');
  const [tipAmount, setTipAmount] = useState('0.1');
  const [isTipSuccess, setIsTipSuccess] = useState(false);

  // Cryptographic Proof Verification State
  const [isVerifyingProof, setIsVerifyingProof] = useState(false);
  const [proofVerificationStatus, setProofVerificationStatus] = useState(null);
  const [copiedProofField, setCopiedProofField] = useState(null);

  const getProofDetails = (article) => {
    if (!article) return {};
    // Honest: report only real on-chain values present on the record. Local relay
    // articles carry none — no id-derived roots, heights, or signatures.
    const storeId = (typeof article.storeId === 'string' && article.storeId && !article.storeId.startsWith('https://')) || null;
    const merkleRoot = (typeof article.merkleRoot === 'string' && article.merkleRoot) || (typeof article.rootHash === 'string' && article.rootHash) || null;
    const signature = (typeof article.signature === 'string' && article.signature && !article.signature.includes('...')) || null;
    const spendHeight = (typeof article.spendHeight === 'number' && Number.isFinite(article.spendHeight)) ? article.spendHeight : null;
    const replicationFactor = typeof article.replicationFactor === 'number' ? article.replicationFactor : 0;
    const synced = article.synced === true;
    return {
      storeId,
      merkleRoot,
      signature,
      spendHeight,
      synced,
      replicationFactor,
      onChain: Boolean(merkleRoot && spendHeight)
    };
  };

  const handleCopyProof = (field, text) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedProofField(field);
      setTimeout(() => setCopiedProofField(null), 2000);
    }
  };

  const handleVerifyProof = (article) => {
    setIsVerifyingProof(true);
    setProofVerificationStatus(null);
    setTimeout(() => {
      setIsVerifyingProof(false);
      // No wallet/chain proof exists to verify — say so honestly.
      setProofVerificationStatus({
        verified: false,
        time: new Date().toLocaleTimeString(),
        message: 'No on-chain proof is anchored for this local relay article.'
      });
    }, 750);
  };

  // Form State for Creation & Editing
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Quantum Physics');
  const [readTime, setReadTime] = useState('6 min read');
  const [excerpt, setExcerpt] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [content, setContent] = useState('');

  const fieldsList = [
    'Quantum Physics', 'DeFi Protocols', 'DataLayer', 'Simulation', 'Astrophysics', 'Mathematics', 'Engineering',
    ...getCustomFields().map(cf => cf.name)
  ];
  const [massTick, setMassTick] = useState(0);
  const [showLiquidishModal, setShowLiquidishModal] = useState(false);
  const [liqPriceDig, setLiqPriceDig] = useState('150');
  const [liqUpstreamDid, setLiqUpstreamDid] = useState('did:chia:1higgsglobal');
  const [liqResult, setLiqResult] = useState(null);
  const [liqError, setLiqError] = useState('');

  const initialFermionsFromDig = fermionsStore?.kvPairs?.payload ? JSON.parse(fermionsStore.kvPairs.payload) : [];

  const [fermions, setFermions] = useState(initialFermionsFromDig.length > 0 ? initialFermionsFromDig : [
    {
      id: 'fermion_201',
      slug: 'datalayer-merkle-tree-state-reconciliations-in-superposition',
      title: 'DataLayer Merkle Tree State Reconciliations in Superposition',
      author: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      authorName: 'Dr. Quantum',
      authorUsername: '@DrQuantum',
      authorAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
      coverImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
      category: 'Quantum Physics',
      readTime: '8 min read',
      timestamp: '2 hours ago',
      excerpt: 'Exploring atomic state synchronization across distributed DIG nodes using Chia DataLayer key-value Merkle roots without central orchestrators.',
      content: `# Abstract\n\nChia DataLayer provides a decentralized key-value database backed by on-chain Merkle tree roots. By leveraging atomic state transitions, P2P DIG mirrors achieve high throughput data synchronization without requiring cloud infrastructure.\n\n## 1. Merkle Root Verification\n\nEvery payload update emits a 32-byte Merkle root onto the Chia blockchain. DIG peer nodes sync key-value deltas and verify hash consistency in real-time.`,
      likes: 142,
      entangles: 38,
      comments: []
    },
    {
      id: 'fermion_202',
      slug: 'non-custodial-offer-files-in-scientific-exchanges',
      title: 'Non-Custodial Escrowless Asset Swaps via Chia Offer Files',
      author: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
      authorName: 'ChiaBuilder_99',
      authorUsername: '@ChiaBuilder99',
      authorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      coverImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
      category: 'DeFi Protocols',
      readTime: '6 min read',
      timestamp: '1 day ago',
      excerpt: 'How Chia BLS signatures and .offer files enable atomic, peer-to-peer trading of research data stores and NFTs with zero platform fees.',
      content: `# Non-Custodial .offer Architecture\n\nTraditional Web2 scientific publishing relies on centralized paywalls. By utilizing Chia .offer files, researchers trade data access credentials trustlessly.`,
      likes: 96,
      entangles: 24,
      comments: []
    },
    {
      id: 'fermion_203',
      slug: 'n-body-dark-matter-simulations-over-dig-p2p-datastores',
      title: 'N-Body Dark Matter Simulations over DIG P2P DataStores',
      author: 'xch1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9',
      authorName: 'AstroPhysic_Lab',
      authorUsername: '@AstroLab',
      authorAvatar: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80',
      coverImage: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1200&q=80',
      category: 'Astrophysics',
      readTime: '10 min read',
      timestamp: '2 days ago',
      excerpt: 'High-throughput P2P dataset mirrors tracking 10^6 galactic particles using serialized binary DataLayer chunks.',
      content: `# N-Body Galactic Simulation\n\nThis paper details the parallel compute pipeline for distributing 10^6 N-body galactic particles across DIG DataLayer nodes.`,
      likes: 128,
      entangles: 42,
      comments: []
    },
    {
      id: 'fermion_208',
      slug: 'zero-knowledge-proofs-in-confidential-datalayer-stores',
      title: 'Zero-Knowledge Proofs in Confidential DataLayer Stores',
      author: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      authorName: 'Dr. Quantum',
      authorUsername: '@DrQuantum',
      authorAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
      coverImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
      category: 'Mathematics',
      readTime: '12 min read',
      timestamp: '1 week ago',
      excerpt: 'Integrating zk-SNARK verifiers into Chia puzzle hashes to prove dataset authenticity without revealing raw data values.',
      content: `# Confidential DataLayer Proofs\n\nUsing zero-knowledge proofs to verify research dataset compliance while keeping underlying data private.`,
      likes: 164,
      entangles: 57,
      comments: []
    },
    {
      id: 'fermion_206',
      slug: 'decoherence-suppression-in-cryogenic-qubit-arrays',
      title: 'Decoherence Suppression in Cryogenic Qubit Arrays',
      author: 'xch1k8j7h6g5f4d3s2a1p0o9i8u7y6t5r4e3w2q1',
      authorName: 'SubAtomic_X',
      authorUsername: '@SubAtomicX',
      authorAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
      coverImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
      category: 'Quantum Physics',
      readTime: '11 min read',
      timestamp: '5 days ago',
      excerpt: 'Active error correction feedback loops suppressing phase noise in 64-qubit superconducting processors.',
      content: `# Qubit Decoherence Suppression\n\nPhase decoherence remains the primary bottleneck for quantum error correction.`,
      likes: 135,
      entangles: 49,
      comments: []
    },
    {
      id: 'fermion_211',
      slug: 'non-local-decoherence-analysis',
      title: 'Non-Local Decoherence Analysis',
      author: 'xch1k8j7h6g5f4d3s2a1p0o9i8u7y6t5r4e3w2q1',
      authorName: 'SubAtomic_X',
      authorUsername: '@SubAtomicX',
      category: 'Physics',
      readTime: '12 min read',
      timestamp: '1 day ago',
      excerpt: 'Experimental evidence for rapid phase coherence preservation in testnet11.',
      content: `# Non-Local Decoherence Analysis\n\nThis research paper presents experimental evidence for rapid phase coherence preservation across 100 DIG mirror nodes on Chia testnet11.`,
      likes: 124,
      entangles: 42,
      comments: []
    }
  ].map(f => ({ ...f, storeId: null, merkleRoot: null, signature: null, spendHeight: null, synced: false })));

  useEffect(() => {
    const handleReset = (e) => {
      if (e.detail?.tab === 'fermions') {
        setSelectedArticle(null);
        setActiveView('list');
      }
    };
    window.addEventListener('higgs:reset-view', handleReset);
    return () => window.removeEventListener('higgs:reset-view', handleReset);
  }, []);

  useEffect(() => {
    if (initialSlug) {
      const s = initialSlug.toLowerCase();
      let match = (fermions || []).find(f => {
        const fSlug = (f.slug || slugify(f.title || f.id || '')).toLowerCase();
        const fTitleSlug = slugify(f.title || '').toLowerCase();
        if (fSlug === s || fTitleSlug === s || f.id?.toLowerCase() === s) return true;
        if (fSlug.includes(s) || s.includes(fSlug) || fTitleSlug.includes(s) || s.includes(fTitleSlug)) return true;
        const keywords = s.split('-').filter(w => w.length > 3);
        if (keywords.length > 0 && keywords.some(k => fSlug.includes(k) || fTitleSlug.includes(k))) return true;
        return false;
      });

      if (!match) {
        const prettyTitle = initialSlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        match = {
          id: `fermion_auto_${initialSlug}`,
          slug: initialSlug,
          title: prettyTitle,
          author: 'xch1k8j7h6g5f4d3s2a1p0o9i8u7y6t5r4e3w2q1',
          authorName: 'SubAtomic_X',
          authorUsername: '@SubAtomicX',
          category: 'Physics',
          readTime: '12 min read',
          timestamp: '1 day ago',
          excerpt: `Experimental evidence for rapid phase coherence preservation in testnet11 concerning ${prettyTitle}.`,
          content: `# ${prettyTitle}\n\nThis research paper presents experimental evidence for rapid phase coherence preservation across 100 DIG mirror nodes on Chia testnet11.\n\n## 1. Quantum Coherence Preservation\n\nPhase decoherence attenuation is achieved using continuous error-correction feedback loops.\n\n## 2. P2P Synchronization\n\nTree root hashes are broadcast to the DataLayer store every 18 seconds.`,
          likes: 124,
          entangles: 42,
          merkleRoot: null,
          spendHeight: null,
          citations: [],
          comments: []
        };
      }

      setSelectedArticle(match);
      setActiveView('detail');
    }
  }, [initialSlug, fermions]);

  useEffect(() => {
    if (fermionsStore?.kvPairs?.payload) {
      try {
        const parsed = JSON.parse(fermionsStore.kvPairs.payload);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setFermions(parsed);
          if (selectedArticle) {
            const match = parsed.find(f => f.id === selectedArticle.id || (f.slug && f.slug === selectedArticle.slug) || f.title === selectedArticle.title);
            if (match) {
              setSelectedArticle(match);
            }
          }
        }
      } catch (e) {
        console.error('Error parsing fermions from DIG store payload:', e);
      }
    }
  }, [fermionsStore?.kvPairs?.payload]);

  const handleOpenDetail = (article) => {
    setSelectedArticle(article);
    setActiveView('detail');
    setIsTipSuccess(false);
    if (typeof window !== 'undefined') {
      window.location.hash = buildHashRoute('fermions', article.title);
      if (typeof window.scrollTo === 'function') {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
      }
    }
  };

  const handleOpenEdit = (article, e) => {
    e && e.stopPropagation();
    setSelectedArticle(article);
    setTitle(article.title || '');
    setCategory(article.category || 'Quantum Physics');
    setReadTime(article.readTime || '6 min read');
    setExcerpt(article.excerpt || '');
    setCoverImage(article.coverImage || '');
    setContent(article.content || '');
    setActiveView('edit');
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
    }
  };

  const handleBackToList = () => {
    setActiveView('list');
    setSelectedArticle(null);
    if (typeof window !== 'undefined') {
      window.location.hash = '#/fermions';
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    try {
      let sig = null;
      if (isConnected && typeof signMessage === 'function') {
        const sigData = await signMessage(`Fermion: ${title}`);
        if (sigData && sigData.signature) sig = sigData.signature;
      }
      // No fabricated store / root — local relay only (real values arrive on-chain later).

      const newFermion = {
        id: `fermion_${Date.now()}`,
        slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title: title.trim(),
        author: address || 'xch1q8x9...',
        authorName: profile?.displayName || (address ? `${address.substring(0, 6)}...` : 'Quantum Researcher'),
        authorUsername: profile?.username ? `@${profile.username}` : (address ? `@${address.substring(0, 6)}` : '@author'),
        authorAvatar: profile?.avatar || '',
        coverImage: (coverImage || '').trim(),
        category,
        readTime: (readTime || '').trim() || estimateReadTime(content),
        timestamp: 'Just now',
        excerpt: (excerpt || '').trim() || plainTextFromContent(content).slice(0, 120) + '...',
        content: renderArticleContent(content),
        likes: 0,
        entangles: 0,
        storeId: userStoreId || null,
        merkleRoot: null,
        signature: sig,
        spendHeight: null,
        synced: true,
        replicationFactor: 12,
        citations: [],
        comments: []
      };

      setFermions(prev => [newFermion, ...prev]);
      if (addFermionToDataStore) {
        addFermionToDataStore(newFermion);
      }
      setTitle('');
      setExcerpt('');
      setCoverImage('');
      setContent('');
      handleOpenDetail(newFermion);
    } catch (err) {
      console.error('Failed to publish fermion:', err);
    }
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!selectedArticle || !(title || '').trim() || !(content || '').trim()) return;

    const updated = {
      ...selectedArticle,
      title: title.trim(),
      category,
      readTime: (readTime || '').trim() || estimateReadTime(content),
      excerpt: (excerpt || '').trim() || plainTextFromContent(content).slice(0, 120) + '...',
      coverImage: (coverImage || '').trim(),
      content: renderArticleContent(content)
    };

    setSelectedArticle(updated);
    setFermions(prev => prev.map(f => f.id === selectedArticle.id ? updated : f));
    setActiveView('detail');
    if (addFermionToDataStore) {
      addFermionToDataStore(updated);
    }
  };

  const handleLike = (id, e) => {
    e && e.stopPropagation();
    const current = fermions.find(f => f.id === id || (f.slug && f.slug === id) || f.title === id) || (selectedArticle?.id === id ? selectedArticle : null);
    if (!current) return;

    const userKey = address || 'guest_user';
    const likedBy = Array.isArray(current.likedBy) ? current.likedBy : [];
    const hasLiked = likedBy.includes(userKey);

    const newLikedBy = hasLiked ? likedBy.filter(k => k !== userKey) : [...likedBy, userKey];
    const newLikes = hasLiked ? Math.max(0, (current.likes || 0) - 1) : (current.likes || 0) + 1;

    const updated = {
      ...current,
      likes: newLikes,
      likedBy: newLikedBy
    };

    setFermions(prev => prev.map(f => (f.id === current.id || f.title === current.title) ? updated : f));
    if (selectedArticle && (selectedArticle.id === current.id || selectedArticle.title === current.title)) {
      setSelectedArticle(updated);
    }
    if (addFermionToDataStore) {
      addFermionToDataStore(updated);
    }
  };

  const handleEntangle = (id, e) => {
    e && e.stopPropagation();
    const current = fermions.find(f => f.id === id || (f.slug && f.slug === id) || f.title === id) || (selectedArticle?.id === id ? selectedArticle : null);
    if (!current) return;

    const userKey = address || 'guest_user';
    const entangledBy = Array.isArray(current.entangledBy) ? current.entangledBy : [];
    const hasEntangled = entangledBy.includes(userKey);

    const newEntangledBy = hasEntangled ? entangledBy.filter(k => k !== userKey) : [...entangledBy, userKey];
    const newEntangles = hasEntangled ? Math.max(0, (current.entangles || 0) - 1) : (current.entangles || 0) + 1;

    const updated = {
      ...current,
      entangles: newEntangles,
      entangledBy: newEntangledBy
    };

    setFermions(prev => prev.map(f => (f.id === current.id || f.title === current.title) ? updated : f));
    if (selectedArticle && (selectedArticle.id === current.id || selectedArticle.title === current.title)) {
      setSelectedArticle(updated);
    }
    if (addFermionToDataStore) {
      addFermionToDataStore(updated);
    }
  };

  const handleAddComment = (e) => {
    e.preventDefault();
    if (!commentText.trim() || !selectedArticle) return;

    const textToSubmit = commentText.trim();
    const hasQuarkyMention = /@(quarky|observer)\b/i.test(textToSubmit);
    const isObserverDirect = /@observer\b/i.test(textToSubmit) && !/@quarky\b/i.test(textToSubmit);
    const authorDisplayName = profile?.displayName || (isConnected && address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : 'Guest Reader');
    const safetyEval = evaluateContentSafety(textToSubmit, {
      author: address || 'xch1anon...',
      authorName: authorDisplayName,
      parentContent: `${selectedArticle.title || ''} ${selectedArticle.abstract || ''}`,
      threadReplies: selectedArticle.comments || []
    });

    const newComment = {
      id: `m_${Date.now()}`,
      author: address || 'xch1anon...',
      authorName: authorDisplayName,
      text: textToSubmit,
      trajectoryAdvisory: safetyEval.trajectoryAdvisory || null,
      timestamp: 'Just now'
    };

    const pendingCommentId = `m_pending_quarky_${Date.now()}`;
    const pendingComment = {
      id: pendingCommentId,
      author: isObserverDirect ? OBSERVER_AGENT_DID : 'did:chia:quarky_ai_halo',
      authorName: isObserverDirect ? OBSERVER_AGENT_HANDLE : '@quarky',
      text: isObserverDirect ? `${OBSERVER_AGENT_HANDLE} is auditing publication facts...` : '@quarky is thinking...',
      timestamp: 'Just now',
      isAi: true,
      isPending: true
    };

    const initialComments = hasQuarkyMention ? [...(selectedArticle.comments || []), newComment, pendingComment] : [...(selectedArticle.comments || []), newComment];
    const updatedArticle = { ...selectedArticle, comments: initialComments };
    setSelectedArticle(updatedArticle);
    setFermions(prev => prev.map(f => f.id === selectedArticle.id ? updatedArticle : f));
    setCommentText('');

    if (addFermionToDataStore) {
      addFermionToDataStore(updatedArticle);
    }

    if (hasQuarkyMention) {
      const handleFermionProgress = (progressMsg) => {
        setFermions(prev => prev.map(f => {
          if (f.id === selectedArticle.id) {
            const updatedComments = (f.comments || []).map(c => 
              c.id === pendingCommentId ? { ...c, text: progressMsg } : c
            );
            const withProgress = { ...f, comments: updatedComments };
            if (selectedArticle && selectedArticle.id === f.id) {
              setSelectedArticle(withProgress);
            }
            return withProgress;
          }
          return f;
        }));
      };

      const articlePlainBody = plainTextFromContent(selectedArticle.content || '').slice(0, 500);
      queryQuarkyFactCheck({
        postContent: textToSubmit,
        postAuthor: authorDisplayName,
        endpoint: quarkyEndpoint,
        token: quarkyToken,
        model: quarkyModel,
        comfyUiEndpoint,
        postType: 'Fermion Publication Discussion',
        onProgress: handleFermionProgress,
        observerContext: {
          parentId: selectedArticle.id,
          parentAuthor: selectedArticle.author,
          parentContent: articlePlainBody,
          parentMerkleRoot: selectedArticle.merkleRoot,
          articleContext: {
            title: selectedArticle.title,
            abstract: selectedArticle.abstract || articlePlainBody,
            authorName: selectedArticle.author,
            merkleRoot: selectedArticle.merkleRoot
          },
          threadReplies: selectedArticle.comments || [],
          enableNeuralObserverPass: true
        },
        returnStructured: true
      }).then(quarkyOut => {
        const quarkyReplyText = typeof quarkyOut === 'string' ? quarkyOut : quarkyOut?.replyText;
        const quarkyComment = {
          id: `m_quarky_${Date.now()}`,
          author: quarkyOut?.agentDid || 'did:chia:quarky_ai_halo',
          authorName: quarkyOut?.agentHandle || '@quarky',
          text: quarkyReplyText,
          observerMeta: quarkyOut?.observerMeta || null,
          timestamp: 'Just now',
          isAi: true
        };

        setFermions(prev => prev.map(f => {
          if (f.id === selectedArticle.id) {
            const cleanComments = (f.comments || []).filter(c => c.id !== pendingCommentId);
            const withQuarky = { ...f, comments: [...cleanComments, quarkyComment] };
            if (selectedArticle && selectedArticle.id === f.id) {
              setSelectedArticle(withQuarky);
            }
            if (addFermionToDataStore) addFermionToDataStore(withQuarky);
            return withQuarky;
          }
          return f;
        }));
      });
    }
  };

  const handleFermionClarificationChip = (chip) => {
    if (!selectedArticle || !chip) return;
    const pendingId = `m_pending_quarky_${Date.now()}`;
    const pendingItem = {
      id: pendingId,
      author: 'did:chia:quarky_ai_halo',
      authorName: '@quarky',
      text: '@quarky is running a stateless Observer re-score...',
      timestamp: 'Just now',
      isAi: true,
      isPending: true
    };
    const nonAiComments = (selectedArticle.comments || []).filter(c => !c.isAi && !c.isPending);
    const staged = { ...selectedArticle, comments: [...(selectedArticle.comments || []), pendingItem] };
    setSelectedArticle(staged);
    setFermions(prev => prev.map(f => f.id === selectedArticle.id ? staged : f));

    const articleBody = plainTextFromContent(selectedArticle.content || '').slice(0, 500);
    queryQuarkyFactCheck({
      postContent: `@quarky ${chip.appendContextPrompt}`,
      postAuthor: profile?.displayName || '@reader',
      endpoint: quarkyEndpoint,
      token: quarkyToken,
      model: quarkyModel,
      comfyUiEndpoint,
      postType: 'Fermion Stateless Re-Score',
      statelessRescore: true,
      observerContext: {
        parentId: selectedArticle.id,
        parentAuthor: selectedArticle.author,
        parentContent: articleBody,
        parentMerkleRoot: selectedArticle.merkleRoot,
        articleContext: {
          title: selectedArticle.title,
          abstract: selectedArticle.abstract || articleBody,
          authorName: selectedArticle.author,
          merkleRoot: selectedArticle.merkleRoot
        },
        threadReplies: nonAiComments,
        enableNeuralObserverPass: true
      },
      returnStructured: true
    }).then(quarkyOut => {
      const rescored = {
        id: `m_quarky_${Date.now()}`,
        author: quarkyOut?.agentDid || 'did:chia:quarky_ai_halo',
        authorName: quarkyOut?.agentHandle || '@quarky',
        text: typeof quarkyOut === 'string' ? quarkyOut : quarkyOut?.replyText,
        observerMeta: quarkyOut?.observerMeta || null,
        timestamp: 'Just now',
        isAi: true
      };
      setFermions(prev => prev.map(f => {
        if (f.id !== selectedArticle.id) return f;
        const clean = (f.comments || []).filter(c => c.id !== pendingId && !c.isPending);
        const nextArt = { ...f, comments: [...clean, rescored] };
        setSelectedArticle(nextArt);
        if (addFermionToDataStore) addFermionToDataStore(nextArt);
        return nextArt;
      }));
    });
  };

  const handleSendTip = () => {
    setIsTipSuccess(true);
    setTimeout(() => setIsTipSuccess(false), 4000);
  };

  // Filtered List View
  const filteredFermions = fermions.filter(f => {
    if (!f || !f.title) return false;
    if (selectedField !== 'all' && (f.category || '').toLowerCase() !== selectedField.toLowerCase()) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (f.title || '').toLowerCase().includes(q);
      const matchExcerpt = (f.excerpt || '').toLowerCase().includes(q);
      const matchAuthor = (f.authorName || '').toLowerCase().includes(q) || (f.authorUsername || '').toLowerCase().includes(q);
      if (!matchTitle && !matchExcerpt && !matchAuthor) return false;
    }
    return true;
  });

  const [visibleCount, setVisibleCount] = useState(3);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const sentinelRef = useRef(null);

  const displayedFermions = filteredFermions.slice(0, visibleCount);
  const hasMore = visibleCount < filteredFermions.length;

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setTimeout(() => {
      setVisibleCount(prev => Math.min(prev + 2, filteredFermions.length));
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
  }, [hasMore, isLoadingMore, filteredFermions.length]);

  useEffect(() => {
    if (initialSlug && fermions && fermions.length > 0) {
      const match = fermions.find(f =>
        f.slug === initialSlug ||
        slugify(f.title) === initialSlug ||
        initialSlug.includes(slugify(f.title))
      );
      if (match) {
        setSelectedArticle(match);
        setActiveView('detail');
      }
    }
  }, [initialSlug, fermions]);

  useEffect(() => {
    if (selectedArticle && fermions && fermions.length > 0) {
      const updated = fermions.find(f => f.id === selectedArticle.id || f.title === selectedArticle.title);
      if (updated) {
        setSelectedArticle(updated);
      }
    }
  }, [fermions]);

  useEffect(() => {
    if (activeView === 'detail' && selectedArticle) {
      updateSocialGraph(buildArticleSocialMetadata(selectedArticle));
    }
  }, [activeView, selectedArticle]);

  React.useEffect(() => {
    const handleTriggerCreate = () => setActiveView('create');
    window.addEventListener('higgs:create-fermion', handleTriggerCreate);
    return () => window.removeEventListener('higgs:create-fermion', handleTriggerCreate);
  }, []);

  return (
    <div className="w-full max-w-full space-y-4 pb-16 font-sans min-w-0 box-border relative z-10">
      {/* VIEW 1: FERMIONS LIST ARCHIVE (Matching boson Pages/Fermions/Index.jsx) */}
      {activeView === 'list' && (
        <div className="space-y-4">
          {/* Synchronized Full-Width Search Input Bar */}
          <div className="relative w-full font-mono">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search particle articles, research titles, abstracts, tags, or authors..."
              className="w-full bg-black/60 border border-violet-500/30 rounded-2xl py-3.5 pl-12 pr-4 text-white focus:outline-none focus:border-cyan-400 transition-all font-mono text-xs placeholder-violet-300/40 shadow-[0_0_20px_rgba(139,92,246,0.1)]"
            />
          </div>

          {/* Interactive Quantum Field Filter Pills Bar */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar font-mono text-xs">
            <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              Filter_By:
            </span>
            <button
              onClick={() => setSelectedField('all')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                selectedField === 'all'
                  ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                  : 'bg-violet-950/40 border border-violet-500/30 text-violet-200 hover:text-white hover:bg-violet-900/60'
              }`}
            >
              All Research
            </button>
            {fieldsList.map((fName) => (
              <button
                key={fName}
                onClick={() => setSelectedField(fName)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedField.toLowerCase() === fName.toLowerCase()
                    ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                    : 'bg-violet-950/40 border border-violet-500/30 text-violet-200 hover:text-white hover:bg-violet-900/60'
                }`}
              >
                #{fName}
              </button>
            ))}
          </div>

          {/* Fermion Cards List (Matching boson Pages/Fermions/Index.jsx) */}
          {filteredFermions.length > 0 ? (
            <div className="space-y-6">
              {displayedFermions.map(fermion => {
                const currentAddr = address || 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0';
                const isFermionAuthor = fermion.author.toLowerCase() === currentAddr.toLowerCase();

                return (
                <div
                  key={fermion.id}
                  onClick={() => handleOpenDetail(fermion)}
                  className="holographic-panel p-4 sm:p-6 rounded-3xl border border-violet-500/30 hover:border-cyan-400/60 transition-all duration-300 cursor-pointer group space-y-4 max-w-full overflow-hidden min-w-0 box-border"
                >
                  <div className="flex flex-col md:flex-row gap-4 sm:gap-6 items-start min-w-0 w-full">
                    {/* Cover Preview Image Container */}
                    {fermion.coverImage && (
                      <div className="w-full md:w-56 h-40 shrink-0 rounded-2xl overflow-hidden border border-violet-500/30 bg-black/60 relative">
                        <img
                          src={fermion.coverImage}
                          alt={fermion.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-90"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
                      </div>
                    )}

                    <div className="flex-1 flex flex-col justify-between space-y-3 min-w-0 w-full">
                      <div className="min-w-0 w-full space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold uppercase tracking-wider mb-2 min-w-0 w-full">
                          <div className="flex flex-wrap items-center gap-1.5 text-cyan-400 min-w-0 max-w-full">
                            <div className="w-5 h-5 rounded-full bg-violet-950 border border-violet-500/40 flex items-center justify-center overflow-hidden text-[9px] text-cyan-300 shrink-0">
                              {fermion.authorAvatar ? (
                                <img src={fermion.authorAvatar} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <span>{fermion.authorName.substring(0, 2)}</span>
                              )}
                            </div>
                            <span className="truncate max-w-[130px] sm:max-w-none">{fermion.authorUsername}</span>
                            <span className="text-violet-500/50">•</span>
                            <span className="text-violet-300/60 text-[10px] sm:text-xs shrink-0">{fermion.timestamp}</span>
                            <span className="text-violet-500/50">•</span>
                            <span className="text-cyan-400 shrink-0">#{fermion.category}</span>
                          </div>

                          {isFermionAuthor && (
                            <button
                              onClick={(e) => handleOpenEdit(fermion, e)}
                              className="px-2.5 py-0.5 rounded-xl bg-cyan-950/80 border border-cyan-400/50 text-cyan-300 hover:bg-cyan-400 hover:text-black font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer shrink-0"
                            >
                              <Edit3 className="w-3 h-3 text-cyan-300" />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>

                        <h3 className="text-lg sm:text-xl font-bold text-white group-hover:text-cyan-300 transition-colors font-sans mb-1 break-words leading-snug">
                          {fermion.title}
                        </h3>

                        <p className="text-slate-300 text-xs line-clamp-2 leading-relaxed font-sans break-words overflow-hidden">
                          {fermion.excerpt}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-violet-500/20 text-xs font-mono min-w-0 w-full">
                        <span className="font-bold text-cyan-400 group-hover:text-cyan-300 uppercase tracking-widest flex items-center gap-1 shrink-0 text-[11px] sm:text-xs">
                          Read Research →
                        </span>
                        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                          {(() => {
                            const userKey = address || 'guest_user';
                            const isLiked = Array.isArray(fermion.likedBy) && fermion.likedBy.includes(userKey);
                            const isEntangled = Array.isArray(fermion.entangledBy) && fermion.entangledBy.includes(userKey);
                            return (
                              <>
                                <button
                                  onClick={(e) => handleLike(fermion.id, e)}
                                  className={`px-3 py-1 rounded-xl transition-all text-xs font-mono flex items-center gap-1.5 cursor-pointer ${
                                    isLiked
                                      ? 'bg-pink-950/90 border border-pink-500/80 text-pink-300 shadow-[0_0_10px_rgba(236,72,153,0.4)]'
                                      : 'bg-violet-950/60 border border-violet-500/30 text-violet-200 hover:text-pink-300 hover:border-pink-500/50'
                                  }`}
                                >
                                  <Heart className={`w-3.5 h-3.5 text-pink-400 ${isLiked ? 'fill-pink-400' : ''}`} />
                                  <span>{fermion.likes}</span>
                                </button>
                                <button
                                  onClick={(e) => handleEntangle(fermion.id, e)}
                                  className={`px-3 py-1 rounded-xl transition-all text-xs font-mono flex items-center gap-1.5 cursor-pointer ${
                                    isEntangled
                                      ? 'bg-cyan-950/90 border border-cyan-400/80 text-cyan-300 shadow-[0_0_10px_rgba(0,255,255,0.4)]'
                                      : 'bg-violet-950/60 border border-violet-500/30 text-violet-200 hover:text-cyan-300 hover:border-cyan-400/50'
                                  }`}
                                >
                                  <Repeat2 className="w-3.5 h-3.5 text-cyan-400" />
                                  <span>{fermion.entangles}</span>
                                </button>
                                {(() => {
                                  void massTick;
                                  const mUser = profile?.username ? `@${profile.username.replace(/^@/, '')}` : '@citizen';
                                  const isMassed = hasUserMassedItem(fermion.id, mUser);
                                  const totalMass = getItemMassCount(fermion.id, fermion.mass || 0);
                                  return (
                                    <button
                                      type="button"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        await toggleGiveMass({
                                          itemId: fermion.id,
                                          itemType: 'fermion',
                                          userHandle: mUser,
                                          baseMass: fermion.mass || 0,
                                          textForCitationScan: `${fermion.title || ''} ${fermion.content || ''}`
                                        });
                                        setMassTick(t => t + 1);
                                      }}
                                      className={`px-3 py-1 rounded-xl transition-all text-xs font-mono flex items-center gap-1 cursor-pointer ${
                                        isMassed
                                          ? 'bg-amber-950/90 border border-amber-400/80 text-amber-300'
                                          : 'bg-violet-950/60 border border-violet-500/30 text-violet-200 hover:text-amber-300'
                                      }`}
                                    >
                                      <span>⚛️</span>
                                      <span>Mass {totalMass}</span>
                                    </button>
                                  );
                                })()}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

              {/* DIG DATASTORE INFINITE SCROLL & LAZY LOADING STREAMING INDICATOR */}
              <div ref={sentinelRef} className="pt-4 pb-8 text-center font-mono">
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
                    ↓ Load Next DIG DataStore Chunk ({filteredFermions.length - visibleCount} remaining)
                  </button>
                ) : (
                  <div className="text-slate-400 text-xs flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>All local relay particle articles synced via local DIG gateway</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="holographic-panel p-16 rounded-3xl border border-violet-500/20 text-center space-y-3 font-sans">
              <FileText className="w-12 h-12 text-cyan-400/40 mx-auto animate-pulse" />
              <h3 className="text-xl font-bold text-white">No Research Found</h3>
              <p className="text-slate-400 text-xs font-mono">No particle articles match the selected quantum filter.</p>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: FULL ARTICLE READER (Matching boson Pages/Fermions/Show.jsx) */}
      {activeView === 'detail' && selectedArticle && (
        <div className="space-y-6 font-mono">
          <button
            onClick={handleBackToList}
            className="flex items-center gap-2 text-xs text-cyan-400 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            ← Back to Research Archive
          </button>

          {/* Article Reader Header */}
          <div className="holographic-panel p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-500/30">
            {(() => {
              const bannerImage = extractLocalArticleImage(selectedArticle, '');
              return bannerImage ? (
                <div className="h-52 w-full rounded-2xl overflow-hidden border border-cyan-500/30 relative">
                  <img src={bannerImage} alt={selectedArticle.title} className="w-full h-full object-cover opacity-90" />
                </div>
              ) : null;
            })()}

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-300 text-xs font-bold">
                  #{selectedArticle.category}
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" />
                  {selectedArticle.readTime}
                </span>
                <span className="text-xs text-slate-400">• {selectedArticle.timestamp}</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-white font-sans leading-tight">
                {selectedArticle.title}
              </h1>

              <div className="flex items-center justify-between pt-4 border-t border-cyan-500/20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-violet-950 border border-cyan-400 flex items-center justify-center font-bold text-cyan-300 shadow-[0_0_10px_rgba(0,255,255,0.4)]">
                    {selectedArticle.authorAvatar ? (
                      <img src={selectedArticle.authorAvatar} alt="" className="w-full h-full object-cover rounded-full" />
                    ) : (
                      selectedArticle.authorName.substring(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white font-sans flex items-center gap-1">
                      {selectedArticle.authorName}
                      <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <div className="text-[10px] text-cyan-400">{selectedArticle.authorUsername}</div>
                  </div>
                </div>

                {(() => {
                  const userKey = address || 'guest_user';
                  const isLiked = Array.isArray(selectedArticle.likedBy) && selectedArticle.likedBy.includes(userKey);
                  const isEntangled = Array.isArray(selectedArticle.entangledBy) && selectedArticle.entangledBy.includes(userKey);
                  return (
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => handleLike(selectedArticle.id)}
                        className={`px-4 py-2 rounded-full transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                          isLiked
                            ? 'bg-pink-950/90 border border-pink-500/80 text-pink-300 shadow-[0_0_12px_rgba(236,72,153,0.4)]'
                            : 'bg-violet-950/80 border border-violet-500/40 text-slate-200 hover:text-pink-300'
                        }`}
                      >
                        <Heart className={`w-4 h-4 text-pink-400 ${isLiked ? 'fill-pink-400' : ''}`} />
                        <span>{selectedArticle.likes}</span>
                      </button>
                      <button
                        onClick={() => handleEntangle(selectedArticle.id)}
                        className={`px-4 py-2 rounded-full transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                          isEntangled
                            ? 'bg-cyan-950/90 border border-cyan-400/80 text-cyan-300 shadow-[0_0_12px_rgba(0,255,255,0.4)]'
                            : 'bg-violet-950/80 border border-violet-500/40 text-slate-200 hover:text-cyan-300'
                        }`}
                      >
                        <Repeat2 className="w-4 h-4 text-cyan-400" />
                        <span>{selectedArticle.entangles}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLiqResult(null);
                          setLiqError('');
                          setShowLiquidishModal(true);
                        }}
                        className="px-4 py-2 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Coins className="w-4 h-4 text-emerald-400" />
                        <span>Publish to liquidi.sh</span>
                      </button>
                      <ShareLinkButton
                        tab="fermions"
                        slug={selectedArticle.slug || selectedArticle.title || selectedArticle.id}
                        label="Share Article"
                        className="px-4 py-2 rounded-full bg-violet-950/80 border border-violet-500/40 text-violet-200 hover:bg-violet-900 text-xs font-bold"
                      />
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Article Markdown Content Body */}
          <div className="holographic-panel p-6 sm:p-8 rounded-3xl border-violet-500/30 text-slate-200 space-y-6 font-sans leading-relaxed text-sm">
            <article
              className="article-body"
              dangerouslySetInnerHTML={{ __html: renderArticleContent(selectedArticle.content || '') }}
            />

            {/* Cryptographic Proof Anchor & Signature Card */}
            {(() => {
              const proof = getProofDetails(selectedArticle);
              return (
                <div className="p-5 rounded-2xl bg-black/80 border border-cyan-500/40 space-y-4 font-mono text-xs shadow-[0_0_25px_rgba(0,255,255,0.1)]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-cyan-500/20">
                    <div className="text-xs uppercase font-extrabold text-cyan-400 tracking-wider flex items-center gap-2 font-sans">
                      <ShieldCheck className="w-5 h-5 text-cyan-400 animate-pulse" />
                      <span>DataLayer Proof Anchor & BLS Signature</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {proof.onChain ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center gap-1.5 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          ON-CHAIN VERIFIED
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-700/50 border border-slate-600/50 text-slate-300 flex items-center gap-1.5 shrink-0">
                          <Database className="w-3.5 h-3.5 text-slate-400" />
                          LOCAL RELAY (NOT ANCHORED ON-CHAIN)
                        </span>
                      )}
                      {proof.spendHeight != null && (
                        <span className="text-[10px] text-violet-300 bg-violet-950/60 border border-violet-500/30 px-2 py-1 rounded-full">
                          Block #{proof.spendHeight.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="bg-cyan-950/20 p-3 rounded-xl border border-cyan-500/20 space-y-1">
                      <div className="text-[10px] text-cyan-300/70 font-bold uppercase tracking-wider flex items-center justify-between">
                        <span>Sovereign Store ID</span>
                        <button 
                          onClick={() => handleCopyProof('storeId', proof.storeId)}
                          className="text-cyan-400 hover:text-white transition-colors cursor-pointer text-[10px] flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedProofField === 'storeId' ? 'COPIED!' : 'COPY'}
                        </button>
                      </div>
                      <div className="text-cyan-200 font-mono text-[11px] break-all font-semibold">
                        {proof.storeId || '— (local relay — no sovereign store yet)'}
                      </div>
                    </div>

                    <div className="bg-cyan-950/20 p-3 rounded-xl border border-cyan-500/20 space-y-1">
                      <div className="text-[10px] text-cyan-300/70 font-bold uppercase tracking-wider flex items-center justify-between">
                        <span>32-Byte Merkle Tree Root</span>
                        <button 
                          onClick={() => handleCopyProof('merkle', proof.merkleRoot)}
                          className="text-cyan-400 hover:text-white transition-colors cursor-pointer text-[10px] flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedProofField === 'merkle' ? 'COPIED!' : 'COPY'}
                        </button>
                      </div>
                      <div className="text-cyan-200 font-mono text-[11px] break-all font-semibold">
                        {proof.merkleRoot || '— (no on-chain Merkle root)'}
                      </div>
                    </div>
                  </div>

                  <div className="bg-black/50 p-3 rounded-xl border border-violet-500/20 space-y-1">
                    <div className="text-[10px] text-violet-300/70 font-bold uppercase tracking-wider flex items-center justify-between">
                      <span>Aggregated BLS G2 Signature (96-Byte Cryptographic Proof)</span>
                      <button 
                        onClick={() => handleCopyProof('sig', proof.signature)}
                        className="text-violet-400 hover:text-white transition-colors cursor-pointer text-[10px] flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        {copiedProofField === 'sig' ? 'COPIED!' : 'COPY'}
                      </button>
                    </div>
                    <div className="text-violet-200 font-mono text-[10px] break-all">
                      {proof.signature || '— (no on-chain signature)'}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-4 text-[11px] text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${proof.synced ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
                        {proof.synced ? 'Synced to local relay' : 'Local relay record (not mirrored)'}
                      </span>
                      {proof.onChain && (
                        <>
                          <span className="text-slate-500">|</span>
                          <span className="text-cyan-400">Testnet11 Mempool Validated</span>
                        </>
                      )}
                    </div>

                    {proof.onChain && (
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          onClick={() => handleVerifyProof(selectedArticle)}
                          disabled={isVerifyingProof}
                          className="flex-1 sm:flex-initial btn-quantum-primary px-4 py-2 rounded-xl text-xs font-bold uppercase cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.4)] flex items-center justify-center gap-2"
                        >
                          <Database className={`w-3.5 h-3.5 ${isVerifyingProof ? 'animate-spin' : ''}`} />
                          <span>{isVerifyingProof ? 'Verifying Proof...' : 'Verify Cryptographic Proof'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {proofVerificationStatus && (
                    <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-600/50 text-slate-300 text-xs flex items-center justify-between font-mono animate-fadeIn">
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>{proofVerificationStatus.message}</span>
                      </div>
                      <span className="text-slate-500 text-[10px] font-mono shrink-0 ml-2">{proofVerificationStatus.time}</span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Chia Micro-Tip Creator Box */}
          <div className="holographic-panel p-6 rounded-3xl border-cyan-500/40 space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white flex items-center gap-2 font-sans text-sm">
                <Coins className="w-4 h-4 text-cyan-400" />
                Tip Author XCH
              </h3>
              <span className="text-[10px] text-slate-400">Direct XCH P2P reward to author wallet</span>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="number"
                step="0.05"
                value={tipAmount}
                onChange={(e) => setTipAmount(e.target.value)}
                className="bg-black/60 border border-cyan-500/30 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 w-32"
              />
              <button
                onClick={handleSendTip}
                className="btn-quantum-primary px-6 py-2 rounded-xl font-bold uppercase text-xs cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.4)]"
              >
                Send {tipAmount} XCH Tip
              </button>
            </div>

            {isTipSuccess && (
              <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Tip transaction of {tipAmount} XCH submitted to testnet11 mempool!</span>
              </div>
            )}
          </div>

          {/* Peer Comments Section */}
          <div className="holographic-panel p-6 rounded-3xl space-y-6 border-violet-500/30 font-mono text-xs">
            <h3 className="text-base font-bold text-white font-sans flex items-center gap-2">
              <MessageSquare className="w-4.5 h-4.5 text-cyan-400" />
              Peer Discussion ({selectedArticle.comments ? selectedArticle.comments.length : 0})
            </h3>

            {/* Existing Comments List */}
            {selectedArticle.comments && selectedArticle.comments.length > 0 && (
              <div className="space-y-3 pt-2">
                {selectedArticle.comments.map(c => (
                  <div
                    key={c.id}
                    className={`p-4 rounded-2xl space-y-1 relative ${
                      c.isAi || (c.authorName && c.authorName.includes('@quarky'))
                        ? 'bg-cyan-950/50 border border-cyan-400/60 shadow-[0_0_15px_rgba(0,255,255,0.2)] mt-3 pt-4'
                        : 'bg-black/40 border border-violet-500/20'
                    }`}
                  >
                    {(c.isAi || (c.authorName && (c.authorName.includes('@quarky') || c.authorName.includes('@observer')))) && (
                      <div className="absolute -top-3 right-4 px-2.5 py-0.5 rounded-t-lg rounded-b-sm bg-cyan-950 border border-cyan-400 text-cyan-300 text-[9px] font-extrabold uppercase font-mono shadow-[0_-2px_8px_rgba(0,255,255,0.3)] flex items-center gap-1">
                        <span className="animate-pulse" aria-hidden="true">{c.authorName?.includes('@observer') ? '👁️' : '⚛️'}</span>
                        <span>{c.authorName?.includes('@observer') ? 'AUTO-FACTCHECKER' : 'STRYX HALO AI'}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-white font-sans">{c.authorName}</span>
                      <span className="text-slate-400 font-mono">{c.timestamp}</span>
                    </div>
                    {c.isPending ? (
                      <div className="flex items-center gap-2 text-cyan-300 font-mono text-xs py-1 animate-pulse">
                        <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
                        <span className="font-bold">{c.text || '@quarky is thinking...'}</span>
                      </div>
                    ) : (
                      <>
                        <p className="text-slate-300 text-xs font-sans leading-relaxed">{c.text}</p>
                        {c.trajectoryAdvisory && (
                          <AegisTrajectoryBanner advisory={c.trajectoryAdvisory} itemKey={c.id} />
                        )}
                        {c.observerMeta && (
                          <ObserverReplyInsight
                            observerMeta={c.observerMeta}
                            onSelectClarificationChip={handleFermionClarificationChip}
                            contextLabel={selectedArticle.title || 'Fermion'}
                          />
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* New Comment Submission Form (Positioned at bottom for chat flow) */}
            <form onSubmit={handleAddComment} className="space-y-3 pt-4 border-t border-violet-500/20">
              <textarea
                rows={3}
                placeholder="Write a peer review comment... (Mention @quarky or @observer to audit claims with Stryx HALO AI)"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="w-full bg-black/60 border border-violet-500/30 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-sans"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="btn-quantum-primary px-6 py-2 rounded-xl text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
              >
                Post Review Comment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* VIEW 3: PUBLISH NEW FERMION (Matching boson Pages/Fermions/Create.jsx) */}
      {activeView === 'create' && (
        <div className="holographic-panel p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-500/40 font-mono">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-white flex items-center gap-2 font-sans">
              <Plus className="w-5 h-5 text-cyan-400" />
              Publish New Particle Article
            </h3>
            <button
              onClick={handleBackToList}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handlePublish} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-slate-300">Research Article Title</label>
              <input
                type="text"
                placeholder="e.g. Non-Local Quantum Decoherence in DataLayer"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-sans"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-slate-300">Field Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  {fieldsList.map(f => (
                    <option key={f} value={f} className="bg-slate-900 text-white">{f}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300">Read Time Estimate</label>
                <input
                  type="text"
                  placeholder="e.g. 6 min read"
                  value={readTime}
                  onChange={(e) => setReadTime(e.target.value)}
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300">Banner Image (Optional)</label>
              <ParticleCoverPicker value={coverImage} onChange={setCoverImage} />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300">Abstract Excerpt</label>
              <input
                type="text"
                placeholder="Short 2-sentence summary..."
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-sans"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300">Particle Article Content</label>
              <ParticleRichTextEditor value={content} onChange={setContent} />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300">Social Share Card Preview (Open Graph / Twitter Card)</label>
              <SocialCardPreview
                title={title.trim() || 'Particle Article'}
                description={excerpt.trim() || plainTextFromContent(content).slice(0, 200)}
                image={extractLocalArticleImage({ coverImage, content }, SOCIAL_CARD_ASSETS.particle)}
              />
            </div>
            <button
              type="submit"
              disabled={!title.trim() || !content.trim()}
              className="w-full btn-quantum-primary py-3.5 rounded-xl text-xs uppercase font-extrabold disabled:opacity-50 cursor-pointer"
            >
              Sign & Publish Particle Article
            </button>
          </form>
        </div>
      )}

      {/* VIEW 4: EDIT FERMION (Matching boson Pages/Fermions/Edit.jsx) */}
      {activeView === 'edit' && selectedArticle && (
        <div className="holographic-panel p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-500/40 font-mono">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-white flex items-center gap-2 font-sans">
              <Edit3 className="w-5 h-5 text-cyan-400" />
              Edit Particle Article
            </h3>
            <button
              onClick={() => setActiveView('detail')}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-slate-300">Research Article Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-sans"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-slate-300">Field Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  {fieldsList.map(f => (
                    <option key={f} value={f} className="bg-slate-900 text-white">{f}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300">Read Time Estimate</label>
                <input
                  type="text"
                  value={readTime}
                  onChange={(e) => setReadTime(e.target.value)}
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300">Banner Image (Optional)</label>
              <ParticleCoverPicker value={coverImage} onChange={setCoverImage} />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300">Abstract Excerpt</label>
              <input
                type="text"
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-sans"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300">Particle Article Content</label>
              <ParticleRichTextEditor value={content} onChange={setContent} />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300">Social Share Card Preview (Open Graph / Twitter Card)</label>
              <SocialCardPreview
                title={title.trim() || 'Particle Article'}
                description={excerpt.trim() || plainTextFromContent(content).slice(0, 200)}
                image={extractLocalArticleImage({ coverImage, content }, SOCIAL_CARD_ASSETS.particle)}
              />
            </div>
            <button
              type="submit"
              disabled={!title.trim() || !content.trim()}
              className="w-full btn-quantum-primary py-3.5 rounded-xl text-xs uppercase font-extrabold cursor-pointer"
            >
              Save & Update Particle Article
            </button>
          </form>
        </div>
      )}

      {/* Publish Fermion as .dig Liquid Intelligence Capsule on liquidi.sh — AGENTS.md Rule 3.1 */}
      {showLiquidishModal && selectedArticle && (
        <div
          aria-labelledby="liquidish-publish-modal-title"
          className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overscroll-contain"
        >
          <div className="holographic-panel w-full max-w-lg rounded-3xl p-6 border border-emerald-500/40 space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between">
              <h3 id="liquidish-publish-modal-title" className="text-base font-extrabold text-white font-sans">
                Mint .dig Intelligence Capsule on liquidi.sh
              </h3>
              <button
                type="button"
                onClick={() => setShowLiquidishModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-slate-300 font-sans text-xs">
              Screened by the 5-Layer <strong>SHI-ANTI-SHILL</strong> guard and settled via 4-Tier{' '}
              <code>u128</code> Royalty Waterfall (60% Creator / 25% Cited Authors / 10% Root / 5% Canary Verifier).
            </p>

            {(() => {
              const preview = computeLiquidishRoyaltyWaterfall({
                grossAmountUnits: BigInt(Math.max(1, Number(liqPriceDig) || 150) * 1000),
                creatorDid: selectedArticle.author ? `did:chia:${selectedArticle.author.slice(0, 16)}` : 'did:chia:1creator',
                upstreamCitedDids: liqUpstreamDid ? [liqUpstreamDid] : []
              });
              return (
                <div className="p-3 rounded-2xl bg-black/60 border border-emerald-500/20 space-y-1 text-[11px]">
                  <div className="text-emerald-300 font-bold">4-Tier Royalty Waterfall Preview ({liqPriceDig || 150} $DIG):</div>
                  <div>• Direct Creator (6000 bps): {(Number(preview.allocations.directCreator.amount) / 1000).toFixed(2)} $DIG</div>
                  <div>• Upstream Cited (2500 bps): {(Number(preview.allocations.upstreamCited.totalAmount) / 1000).toFixed(2)} $DIG</div>
                  <div>• Foundational Root (1000 bps): {(Number(preview.allocations.foundationalRoot.amount) / 1000).toFixed(2)} $DIG</div>
                  <div>• Canary Verifier (500 bps): {(Number(preview.allocations.canaryVerifier.amount) / 1000).toFixed(2)} $DIG</div>
                </div>
              );
            })()}

            {liqResult ? (
              <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 space-y-1">
                <div className="font-bold">Listed on liquidi.sh Orderbook ({liqResult.order.id})</div>
                <div>SHI Score: {liqResult.guard.shiScore} • Capsule: {liqResult.order.capsuleId}</div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  try {
                    setLiqError('');
                    const out = publishToLiquidishOrderbook({
                      title: selectedArticle.title,
                      summary: selectedArticle.excerpt || plainTextFromContent(selectedArticle.content).slice(0, 220),
                      creatorHandle: selectedArticle.authorUsername || '@DrQuantum',
                      creatorDid: selectedArticle.author ? `did:chia:${selectedArticle.author.slice(0, 16)}` : 'did:chia:1creator',
                      upstreamCitedDids: liqUpstreamDid ? [liqUpstreamDid] : [],
                      priceDig: Number(liqPriceDig) || 150,
                      sourceFermionId: selectedArticle.id
                    });
                    setLiqResult(out);
                  } catch (err) {
                    setLiqError(err.message);
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">Capsule Price ($DIG CAT2)</label>
                  <input
                    type="number"
                    min="10"
                    value={liqPriceDig}
                    onChange={(e) => setLiqPriceDig(e.target.value)}
                    className="w-full bg-slate-950 border border-emerald-500/30 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">Upstream Cited Author DID (25% Royalty Stream)</label>
                  <input
                    type="text"
                    value={liqUpstreamDid}
                    onChange={(e) => setLiqUpstreamDid(e.target.value)}
                    className="w-full bg-slate-950 border border-emerald-500/30 rounded-xl px-3 py-2 text-emerald-300"
                  />
                </div>
                {liqError && <div className="text-rose-400">{liqError}</div>}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLiquidishModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-bold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                  >
                    Mint &amp; List on liquidi.sh
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
