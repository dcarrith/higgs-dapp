import { useState, useEffect } from 'react';
import { Wallet, ShieldCheck, Database, Layers, ExternalLink, ArrowRight, CheckCircle2, Key, Image as ImageIcon, Edit3, X, Sparkles, Check, ArrowLeft, User, Lock, Eye, Save, Coins, FileText, Heart, Repeat2, Users, Download, UserPlus, TrendingUp, Send, Zap, UserCheck, Trash2, Plus, Star } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { formatDisplayHandle, getXcHandleForAddress, isXcHandleRegistered, isXcHandleOwnedBy, normalizeXcHandle, calculateXcHandleFee } from '../../services/xcHandleService';
import { getLeadsForProfile, getLeadsSummaryMetrics } from '../../services/leadScoringService';
import {
  getUserMassedIds,
  getActiveSubscription,
  createOfferSubscription,
  cancelSubscription,
  toggleSubscriptionAutoRenew,
  getUserWallets,
  addUserWallet,
  setDefaultUserWallet,
  removeUserWallet
} from '../../services/web2ParityService';
import { DBRAIN_VERSION, getLocalDbrainCapsules, shredDbrainCapsuleDek } from '../../services/dbrainService';
import { updateSocialGraph, buildProfileSocialMetadata, SOCIAL_CARD_ASSETS } from '../../utils/socialGraph';
import MintQuarkyNftModal from '../NFTs/MintQuarkyNftModal';

export default function WalletProfile({ setActiveTab, targetUser = null }) {
  const { isConnected, address, did, profile, walletType, balances, dataStores, userStoreId, userStoreMode, selectDataStoreMode, createNewSovereignDataStore, connectWallet, updateProfile, registerXcHandle, signMessage, lastQuarkyImage, mirrorDigDataStore } = useWallet();

  const [mintModalOpen, setMintModalOpen] = useState(false);
  const [mirrorInput, setMirrorInput] = useState('');
  const [mirrorStatusMsg, setMirrorStatusMsg] = useState(null);

  // Known profiles lookup for Explorer navigation
  const explorerProfiles = {
    '@DrQuantum': {
      displayName: 'Dr. Quantum',
      username: '@DrQuantum',
      did: 'did:chia:19a8f4e12c9b45678d901e234f567a890b12c34d',
      bio: 'Quantum Web3 Researcher & Chia DataLayer Merkle Node Architect',
      field: 'DataLayer',
      avatarUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80'
    },
    '@ChiaBuilder99': {
      displayName: 'ChiaBuilder_99',
      username: '@ChiaBuilder99',
      did: 'did:chia:18c4e321a0b5f6789e01d23c456f789a0b12c34d',
      bio: 'Chia Chialisp Smart Coin Dev & Zero-Escrow Offer Protocol Creator',
      field: 'DeFi Protocols',
      avatarUrl: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=400&q=80'
    },
    '@AstroLab': {
      displayName: 'AstroPhysic_Lab',
      username: '@AstroLab',
      did: 'did:chia:17b12c90f4e1d23a5678b901c234d567e890f12a',
      bio: 'N-Body Dark Matter Astrophysicist & DataLayer Big Data Operator',
      field: 'Astrophysics',
      avatarUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80'
    },
    '@NodeMaster': {
      displayName: 'NodeMaster_US',
      username: '@NodeMaster',
      did: 'did:chia:16a34e89f12c34d5678e901a234b567c890d123e',
      bio: 'P2P DIG Infrastructure Engineer & High-Performance Mirror Operator',
      field: 'Engineering',
      avatarUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=400&q=80'
    }
  };

  // Resolved target profile object if viewing another user
  const resolvedTarget = typeof targetUser === 'string'
    ? (explorerProfiles[targetUser] || explorerProfiles[Object.keys(explorerProfiles).find(k => k.toLowerCase() === targetUser.toLowerCase())] || { name: targetUser, username: targetUser })
    : targetUser;

  useEffect(() => {
    const handleName = resolvedTarget ? (resolvedTarget.name || resolvedTarget.displayName || resolvedTarget.username) : (profile?.name || profile?.username || 'Quantum Researcher');
    const handleDid = resolvedTarget ? (resolvedTarget.did || resolvedTarget.username) : (did || profile?.handle || 'Chia DID');
    const handleBio = resolvedTarget ? resolvedTarget.bio : (profile?.bio || 'Sovereign Chia DID Identity & DataLayer profile on HIGGS.GLOBAL.');
    const handleAvatar = resolvedTarget ? (resolvedTarget.avatar || resolvedTarget.avatarUrl) : (profile?.avatar || SOCIAL_CARD_ASSETS.profile);

    updateSocialGraph(
      buildProfileSocialMetadata({
        handleName,
        handleDid,
        bio: handleBio,
        avatar: handleAvatar,
        username: resolvedTarget?.username || profile?.username || handleName
      })
    );
  }, [targetUser, profile, did]);

  const displayProfile = resolvedTarget || profile || explorerProfiles['@DrQuantum'];

  // Ownership & Permissions Guard: Determines if the connected wallet owns the profile being viewed
  const isSelfProfile = Boolean(
    !targetUser || (
      isConnected && (
        (resolvedTarget && ((resolvedTarget.did && did && resolvedTarget.did === did) || (resolvedTarget.address && address && resolvedTarget.address === address) || (resolvedTarget.username && profile?.username && resolvedTarget.username.toLowerCase() === profile.username.toLowerCase()))) ||
        (!targetUser && true)
      )
    )
  );

  const [isFollowing, setIsFollowing] = useState(false);

  // XCHandle One-Click Registration (CHIP-0054) — available to any connected wallet with a username handle
  const [xcReg, setXcReg] = useState({ status: 'idle', message: null });
  const xcOwnHandle = isConnected && isSelfProfile ? normalizeXcHandle(profile?.username || '') : '';
  const xcAlreadyOwned = Boolean(xcOwnHandle && isXcHandleOwnedBy(xcOwnHandle, address || did));
  const xcTaken = Boolean(xcOwnHandle && isXcHandleRegistered(xcOwnHandle) && !xcAlreadyOwned);
  let xcFee = null;
  if (xcOwnHandle && !xcAlreadyOwned && !xcTaken) {
    try { xcFee = calculateXcHandleFee(xcOwnHandle); } catch (e) { xcFee = null; }
  }
  const handleRegisterXcHandle = async () => {
    if (xcReg.status === 'busy') return;
    setXcReg({ status: 'busy', message: null });
    try {
      const record = await registerXcHandle(profile?.username);
      setXcReg({ status: 'success', message: `✓ ${record.handle} is now your official XCHandle (CHIP-0054) — paid ${record.feePaidXch} XCH dynamic registration fee.` });
    } catch (err) {
      setXcReg({ status: 'error', message: err?.message || 'XCHandle registration failed.' });
    }
  };

  // Full-Page View Mode State ('show' | 'edit')
  const [profileMode, setProfileMode] = useState('show');

  // Edit Profile Sub-Tab State ('identity' | 'security' | 'privacy')
  const [editTab, setEditTab] = useState('identity');

  // Show Profile Sub-Tab State ('bosons' | 'massed' | 'likes' | 'groups' | 'nfts' | 'datastores')
  const [showTab, setShowTab] = useState('bosons');

  // DataStore Modal & Detail Inspector State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newStoreNameInput, setNewStoreNameInput] = useState('');
  const [newStoreCategoryInput, setNewStoreCategoryInput] = useState('Campaign / Project Store');
  const [selectedStoreForDetail, setSelectedStoreForDetail] = useState(null);

  // Edit Profile Form State
  const [editDisplayName, setEditDisplayName] = useState(displayProfile?.displayName || 'Dr. Quantum');
  const [editUsername, setEditUsername] = useState(displayProfile?.username || '@DrQuantum');
  const [editEmail, setEditEmail] = useState('dr.quantum@higgs.global');
  const [editBio, setEditBio] = useState(displayProfile?.bio || 'Quantum Web3 Researcher & Chia DataLayer Merkle Node Architect');
  const [editSubscriptionFee, setEditSubscriptionFee] = useState('0.1');
  const [editAvatarUrl, setEditAvatarUrl] = useState(displayProfile?.avatarUrl || '');
  const [editBannerUrl, setEditBannerUrl] = useState(displayProfile?.bannerUrl || '');

  // Privacy Controls Form State
  const [privacySettings, setPrivacySettings] = useState({
    profileView: 'public',
    bosonsView: 'public',
    activityView: 'authenticated',
    assetsView: 'public'
  });

  // NFT Picker Target ('avatar' | 'banner' | null)
  const [nftPickerTarget, setNftPickerTarget] = useState(null);
  const [selectedProfileNft, setSelectedProfileNft] = useState(null);

  // Key Exporter & Verification State
  const [exportedKey, setExportedKey] = useState(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState(null);
  const [handleErrorMsg, setHandleErrorMsg] = useState(null);

  // Lead Intelligence CRM State
  const [invitedLead, setInvitedLead] = useState(null);
  const [inviteSuccessMsg, setInviteSuccessMsg] = useState(null);
  const [inviteGroupChoice, setInviteGroupChoice] = useState('g1');

  // Compute leads dataset using leadScoringService
  const profileLeads = getLeadsForProfile(did || address);
  const leadsMetrics = getLeadsSummaryMetrics(profileLeads);

  const officialXcHandle = getXcHandleForAddress(address || did);
  const viewerHandle = profile?.username || '@citizen';
  const creatorTargetKey = displayProfile.username || displayProfile.did || displayProfile.displayName || 'creator';

  // Web2 Parity: Creator .offer Subscriptions, Multi-Wallet Registry & GDPR Art. 17 DEK Shredding
  const [creatorSub, setCreatorSub] = useState(() => getActiveSubscription(creatorTargetKey, viewerHandle));
  const [subStatusMsg, setSubStatusMsg] = useState(null);
  const [userWallets, setUserWallets] = useState(() => getUserWallets(address));
  const [newWalletLabel, setNewWalletLabel] = useState('');
  const [newWalletAddress, setNewWalletAddress] = useState('');
  const [walletErrorMsg, setWalletErrorMsg] = useState(null);
  const [dbrainCapsules, setDbrainCapsules] = useState(() => getLocalDbrainCapsules());
  const [capsulePendingShred, setCapsulePendingShred] = useState(null);
  const [shredStatusMsg, setShredStatusMsg] = useState(null);

  useEffect(() => {
    setCreatorSub(getActiveSubscription(creatorTargetKey, viewerHandle));
  }, [creatorTargetKey, viewerHandle]);

  useEffect(() => {
    setUserWallets(getUserWallets(address));
  }, [address]);

  const handleSubscribeCreator = () => {
    const sub = createOfferSubscription({
      targetId: creatorTargetKey,
      targetType: 'creator',
      targetName: displayProfile.displayName || creatorTargetKey,
      subscriber: viewerHandle,
      priceXch: Number(editSubscriptionFee) || 0.25,
      intervalDays: 30,
      autoRenew: true
    });
    setCreatorSub(sub);
    setSubStatusMsg(`Local .offer subscription intent staged for ${displayProfile.displayName || creatorTargetKey} (${sub.priceXch} XCH / 30d).`);
    setTimeout(() => setSubStatusMsg(null), 5000);
  };

  const handleCancelCreatorSub = () => {
    if (!creatorSub) return;
    cancelSubscription(creatorSub.id);
    setCreatorSub(null);
    setSubStatusMsg('Subscription cancelled.');
    setTimeout(() => setSubStatusMsg(null), 4000);
  };

  const handleToggleCreatorAutoRenew = () => {
    if (!creatorSub) return;
    const updated = toggleSubscriptionAutoRenew(creatorSub.id);
    setCreatorSub(updated);
  };

  const handleAddSecondaryWallet = (e) => {
    e && e.preventDefault();
    setWalletErrorMsg(null);
    try {
      const next = addUserWallet(
        { label: newWalletLabel || 'Cold Vault Wallet', address: newWalletAddress },
        address
      );
      setUserWallets(next);
      setNewWalletLabel('');
      setNewWalletAddress('');
    } catch (err) {
      setWalletErrorMsg(err.message);
    }
  };

  const handleConfirmShredDek = () => {
    if (!capsulePendingShred) return;
    const receipt = shredDbrainCapsuleDek({
      capsuleId: capsulePendingShred.id,
      reason: 'Citizen GDPR Art. 17 Right-to-Erasure Request'
    });
    setDbrainCapsules(getLocalDbrainCapsules());
    setCapsulePendingShred(null);
    setShredStatusMsg(`AES-256-GCM DEK destroyed for ${receipt.capsuleId} — Chia DataLayer Merkle root (${receipt.merkleRoot?.slice(0, 12)}...) preserved intact.`);
    setTimeout(() => setShredStatusMsg(null), 6000);
  };

  // Seeded Datasets for @DrQuantum Profile Views
  const userBosons = [
    { id: 'b1', title: 'Atomic State Synchronization across DIG Mirrors', root: null, staked: '142.8 XCH', likes: 42, entangles: 12, time: '2 hours ago' },
    { id: 'b2', title: 'Chia DataLayer Merkle Root Reconciliations in Superposition', root: null, staked: '89.5 XCH', likes: 38, entangles: 9, time: '5 hours ago' },
    { id: 'b3', title: 'Zero-Escrow Non-Custodial .offer Swap Protocol v2.4', root: null, staked: '50.0 XCH', likes: 24, entangles: 6, time: '1 day ago' },
    { id: 'b4', title: 'Quantum Entanglement Sub-Atomic Particle Collision Analysis', root: null, staked: '120.0 XCH', likes: 56, entangles: 18, time: '3 days ago' }
  ];

  const dynamicMassed = getUserMassedIds(viewerHandle).map((itemId) => ({
    id: `mass_${itemId}`,
    title: `Citizen Massed Particle / Fermion (${itemId})`,
    author: viewerHandle,
    root: null,
    likes: 1,
    entangles: 1,
    time: 'Just now'
  }));

  const userMassed = [
    ...dynamicMassed,
    { id: 'm1', title: 'Sub-Atomic Particle Collision Data Mining via Decentralized Storage', author: '@ProfDarkEnergy', root: null, likes: 64, entangles: 19, time: '4 hours ago' },
    { id: 'm2', title: 'Mathematical Validation of Chia CAT Governance Tokens in DAOs', author: '@ChiaBuilder_99', root: null, likes: 92, entangles: 28, time: '1 day ago' },
    { id: 'm3', title: 'HIP-0002 DataLayer Key-Value Store Specification Deep Dive', author: '@ChiaNetwork', root: null, likes: 118, entangles: 45, time: '2 days ago' }
  ];

  const userLikes = [
    { id: 'l1', title: 'Non-Custodial .offer Files in Scientific Asset Exchanges', author: '@ChiaBuilder_99', category: 'DeFi Protocols', likes: 96, time: '1 day ago' },
    { id: 'l2', title: 'Dark Energy Singularity Detection in Testnet11', author: '@ProfDarkEnergy', category: 'Astrophysics', likes: 74, time: '2 days ago' },
    { id: 'l3', title: 'Atomic Swap Exchange Engine for Chia DataLayer Stores', author: '@QuantumDAO', category: 'DataLayer', likes: 110, time: '3 days ago' },
    { id: 'l4', title: 'BLS Signature Verification Benchmarks on Apple Silicon', author: '@DrQuantum', category: 'Quantum Physics', likes: 156, time: '4 days ago' }
  ];

  const userGroups = [
    { id: 'g1', name: 'Higgs Global Quantum DAO', isDao: true, members: 142, fee: '0.1 XCH / mo', desc: 'Flagship decentralized governance cluster for network parameters.' },
    { id: 'g2', name: 'Astrophysics & Dark Energy Cluster', isDao: false, members: 98, fee: 'Free Access', desc: 'Collaborative research working group analyzing gravitational lensing & black holes.' }
  ];

  const handleOpenEditPage = () => {
    if (!isSelfProfile) return;
    setEditDisplayName(displayProfile?.displayName || profile.displayName);
    setEditUsername(officialXcHandle || displayProfile?.username || profile.username);
    setEditBio(displayProfile?.bio || profile.bio);
    setEditAvatarUrl(displayProfile?.avatarUrl || profile.avatarUrl);
    setEditBannerUrl(displayProfile?.bannerUrl || profile.bannerUrl);
    setHandleErrorMsg(null);
    setProfileMode('edit');
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
    }
  };

  const handleSaveProfile = async (e) => {
    e && e.preventDefault();
    if (!isSelfProfile) return;
    setHandleErrorMsg(null);
    try {
      let signedProof = null;
      if (typeof signMessage === 'function') {
        const res = await signMessage(`Update Profile for Chia DID: ${did}`);
        if (res && res.signature) signedProof = res.signature;
      }

      const targetHandle = officialXcHandle || editUsername;

      updateProfile({
        displayName: editDisplayName,
        username: targetHandle,
        bio: editBio,
        avatarUrl: editAvatarUrl,
        bannerUrl: editBannerUrl,
        signature: signedProof
      });

      setSaveSuccessMsg('Physicist profile successfully updated via local relay');
      setProfileMode('show');
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Failed to save profile:', err);
      setHandleErrorMsg(err.message || 'Failed to update profile.');
    }
  };

  const handleSelectNFTForMedia = (nftImage) => {
    if (nftPickerTarget === 'avatar') {
      setEditAvatarUrl(nftImage);
    } else if (nftPickerTarget === 'banner') {
      setEditBannerUrl(nftImage);
    }
    setNftPickerTarget(null);
  };

  const handleExportPublicKey = async () => {
    try {
      let sig = null;
      if (typeof signMessage === 'function') {
        const res = await signMessage('Export Public Verification Key');
        if (res && res.signature) sig = res.signature;
      }
      setExportedKey({
        address,
        did,
        pubKey: null,
        signature: sig
      });
    } catch (err) {
      console.error('Failed to export key:', err);
    }
  };

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto holographic-panel p-6 sm:p-8 rounded-3xl text-center space-y-5 font-sans">
        <div className="w-14 h-14 rounded-full bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center mx-auto shadow-[0_0_15px_rgba(0,255,255,0.2)]">
          <Wallet className="w-7 h-7 text-cyan-400" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-white">Wallet Not Connected</h2>
          <p className="text-xs font-mono text-slate-400">Connect your Chia Goby/Silo wallet to access your Chia DID profile state, NFTs, & DataLayer stores.</p>
        </div>

        <button
          onClick={connectWallet}
          className="w-full btn-quantum-primary py-3 rounded-full text-xs uppercase font-black cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.3)] hover:scale-105 transition-all"
        >
          Connect Wallet Now
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 pb-12 font-sans">
      {saveSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-mono flex items-center gap-2 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          {saveSuccessMsg}
        </div>
      )}

      {/* FULL-PAGE VIEW 1: PROFILE SHOW VIEW */}
      {profileMode === 'show' && (
        <div className="space-y-6">
          {/* 1. Main Profile Identity Header Card */}
          <div className="holographic-panel rounded-3xl overflow-hidden border-cyan-500/30">
            {/* Banner Image Container */}
            <div className="h-44 sm:h-56 w-full relative bg-gradient-to-r from-violet-950 via-cyan-950 to-slate-900 overflow-hidden">
              {displayProfile.bannerUrl ? (
                <img src={displayProfile.bannerUrl} alt="Profile Banner" className="w-full h-full object-cover opacity-80" />
              ) : (
                <div className="w-full h-full bg-gradient-to-r from-violet-950 via-cyan-950 to-black"></div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
            </div>

            {/* Profile Identity Details */}
            <div className="p-6 sm:p-8 pt-0 relative -mt-16 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                {/* Avatar & Title Details */}
                <div className="flex items-end gap-4">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-black border-4 border-[#050520] p-1 shadow-[0_0_25px_rgba(0,255,255,0.4)] shrink-0 overflow-hidden relative">
                    {displayProfile.avatarUrl ? (
                      <img src={displayProfile.avatarUrl} alt="Avatar" className="w-full h-full object-cover rounded-2xl" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-cyan-500 to-violet-600 rounded-2xl flex items-center justify-center text-2xl font-bold text-white font-mono">
                        {(displayProfile.did || did)?.substring(9, 11).toUpperCase() || 'QC'}
                      </div>
                    )}
                    <div className="absolute bottom-1 right-1 bg-cyan-400 text-black p-1 rounded-full border-2 border-black" title="Chia DID Verified">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2">
                      <span>{displayProfile.displayName}</span>
                      <CheckCircle2 className="w-5 h-5 text-cyan-400 fill-cyan-400/20" />
                    </h1>
                    <div className="flex items-center gap-2 flex-wrap pt-0.5">
                      <div className="text-xs font-mono text-cyan-400 font-bold">{displayProfile.username}</div>
                      <div className="px-2.5 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-400 text-cyan-300 text-[10px] font-extrabold font-mono flex items-center gap-1 shadow-[0_0_8px_rgba(0,255,255,0.3)]">
                        <span>🏷️ {formatDisplayHandle(address, displayProfile.username)}</span>
                        <span className="text-[8px] bg-cyan-500/30 px-1 py-0.2 rounded text-cyan-200 uppercase font-black" title="Yakuhito XCHandles (CHIP-0054)">CHIP-54</span>
                      </div>
                    </div>
                    {isSelfProfile && isConnected && (
                      <div className="flex items-center gap-2 flex-wrap pt-1">
                        {xcAlreadyOwned ? (
                          <div className="px-2.5 py-1 rounded-full bg-emerald-950/80 border border-emerald-400/70 text-emerald-300 text-[10px] font-extrabold font-mono flex items-center gap-1.5">
                            <Check className="w-3 h-3" />
                            <span>✓ {normalizeXcHandle(profile?.username)} Registered — Official XCHandle (CHIP-0054)</span>
                          </div>
                        ) : xcTaken ? (
                          <div className="px-2.5 py-1 rounded-full bg-red-950/70 border border-red-500/50 text-red-300 text-[10px] font-bold font-mono">
                            ⚠️ {normalizeXcHandle(profile?.username)} is registered to another wallet
                          </div>
                        ) : (
                          <button
                            onClick={handleRegisterXcHandle}
                            disabled={xcReg.status === 'busy' || !xcFee}
                            className="px-3 py-1 rounded-full text-[10px] font-extrabold font-mono transition-all cursor-pointer flex items-center gap-1.5 bg-cyan-400/10 border border-cyan-400/60 text-cyan-200 hover:bg-cyan-400/20 shadow-[0_0_10px_rgba(0,255,255,0.25)] disabled:opacity-60 disabled:cursor-wait"
                            title={`Dynamic CHIP-0054 fee: ${xcFee ? `${xcFee.base} XCH base + ${xcFee.lengthPremium} XCH rarity premium × ${xcFee.timeFactor} time-of-registration factor` : 'handle unavailable'}`}
                          >
                            <Zap className="w-3 h-3" />
                            <span>{xcReg.status === 'busy' ? 'Registering…' : `Register XCHandle · ${xcFee ? `${xcFee.total.toFixed(4)} XCH` : 'fee unavailable'}`}</span>
                          </button>
                        )}
                        {xcReg.status === 'success' && (
                          <span className="text-[10px] font-mono text-emerald-300 font-bold">{xcReg.message}</span>
                        )}
                        {xcReg.status === 'error' && (
                          <span className="text-[10px] font-mono text-red-400 font-bold">{xcReg.message}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Profile Action Buttons: Follow/Unfollow & Mirror DataStore for other users; Edit Profile for self */}
                <div className="flex items-center gap-3">
                  {isSelfProfile ? (
                    <button
                      onClick={handleOpenEditPage}
                      className="btn-quantum-primary px-6 py-2.5 rounded-full text-xs font-bold font-mono transition-all cursor-pointer text-black flex items-center gap-2"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-black" />
                      <span>Edit Profile</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <button
                        onClick={() => setIsFollowing(prev => !prev)}
                        className={`px-5 py-2.5 rounded-full text-xs font-bold font-mono transition-all cursor-pointer flex items-center gap-2 ${
                          isFollowing
                            ? 'bg-cyan-950/80 border border-cyan-400 text-cyan-300 hover:bg-cyan-900/60 shadow-[0_0_12px_rgba(0,255,255,0.3)]'
                            : 'btn-quantum-primary text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                        }`}
                      >
                        {isFollowing ? <Check className="w-3.5 h-3.5 text-cyan-300" /> : <UserPlus className="w-3.5 h-3.5 text-black" />}
                        <span>{isFollowing ? 'Following' : 'Follow'}</span>
                      </button>

                      {(() => {
                        const isTargetMirrored = dataStores?.some(ds => (ds.ownerDid && displayProfile.did && ds.ownerDid === displayProfile.did) || (ds.storeName && displayProfile.displayName && ds.storeName.includes(displayProfile.displayName)));
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof mirrorDigDataStore === 'function') {
                                const target = displayProfile.username || displayProfile.did || displayProfile.displayName;
                                const store = mirrorDigDataStore(target);
                                if (store) {
                                  setMirrorStatusMsg(`✓ Mirrored ${displayProfile.displayName || target}'s Sovereign DIG DataStore into your feed!`);
                                  setTimeout(() => setMirrorStatusMsg(null), 6000);
                                }
                              }
                            }}
                            className={`px-5 py-2.5 rounded-full text-xs font-bold font-mono transition-all cursor-pointer flex items-center gap-2 ${
                              isTargetMirrored
                                ? 'bg-violet-950/80 border border-pink-500/80 text-pink-300 shadow-[0_0_12px_rgba(236,72,153,0.3)]'
                                : 'bg-gradient-to-r from-violet-900 via-cyan-950 to-black border border-cyan-400/60 text-cyan-200 hover:border-cyan-300 hover:bg-cyan-900/60 shadow-[0_0_15px_rgba(0,255,255,0.2)]'
                            }`}
                          >
                            <Layers className={`w-3.5 h-3.5 ${isTargetMirrored ? 'text-pink-400' : 'text-cyan-400'}`} />
                            <span>{isTargetMirrored ? '✓ DataStore Mirrored' : '📡 Mirror DataStore'}</span>
                          </button>
                        );
                      })()}

                      {creatorSub ? (
                        <div className="flex items-center gap-1.5 bg-emerald-950/70 border border-emerald-400/60 px-3 py-1.5 rounded-full text-[11px] font-mono text-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Subscribed ({creatorSub.priceXch} XCH)</span>
                          <button
                            type="button"
                            onClick={handleToggleCreatorAutoRenew}
                            className="px-2 py-0.5 rounded-full bg-black/60 border border-emerald-500/30 text-[10px] text-cyan-300 cursor-pointer"
                            title="Toggle .offer renewal reminder"
                          >
                            {creatorSub.autoRenew ? 'Auto-Renew: ON' : 'Auto-Renew: OFF'}
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelCreatorSub}
                            className="px-2 py-0.5 rounded-full bg-red-950/60 border border-red-500/40 text-[10px] text-red-300 hover:bg-red-900/60 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSubscribeCreator}
                          className="px-4 py-2.5 rounded-full text-xs font-bold font-mono bg-emerald-950/70 border border-emerald-400/60 text-emerald-200 hover:bg-emerald-900/70 transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <Coins className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Subscribe (.offer)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setActiveTab && setActiveTab('arena', displayProfile.username || displayProfile.displayName)}
                        className="px-4 py-2.5 rounded-full text-xs font-bold font-mono bg-amber-950/70 border border-amber-400/60 text-amber-200 hover:bg-amber-900/70 transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <span>⚔ Challenge in Arena</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {subStatusMsg && (
                <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs font-mono text-emerald-200">
                  {subStatusMsg}
                </div>
              )}

              {/* Bio & On-Chain Identifiers */}
              <div className="space-y-3 pt-1">
                <p className="text-slate-300 text-sm leading-relaxed max-w-3xl font-sans">{displayProfile.bio || 'Exploring the quantum universe across the Higgs matrix...'}</p>

                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-400">
                  <div className="flex items-center gap-1.5 bg-black/60 px-3 py-1.5 rounded-xl border border-violet-500/20">
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                    <span>DID: {(displayProfile.did || did || 'did:chia:19a8f4e12c9b...').substring(0, 16)}...</span>
                  </div>
                  <div className="flex items-center gap-1.5 bg-black/60 px-3 py-1.5 rounded-xl border border-violet-500/20">
                    <span className="text-violet-400 font-bold">Wallet:</span>
                    <span className="text-slate-200">{walletType}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Bento Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono">
            <div className="holographic-panel p-5 rounded-2xl border border-violet-500/30 flex flex-col gap-1">
              <span className="text-[10px] text-cyan-400 uppercase tracking-widest">Boson Signals</span>
              <span className="text-2xl sm:text-3xl font-bold text-white">12</span>
            </div>
            <div className="holographic-panel p-5 rounded-2xl border border-violet-500/30 flex flex-col gap-1">
              <span className="text-[10px] text-cyan-400 uppercase tracking-widest">Entangled Followers</span>
              <span className="text-2xl sm:text-3xl font-bold text-white">142</span>
            </div>
            <div className="holographic-panel p-5 rounded-2xl border border-violet-500/30 flex flex-col gap-1">
              <span className="text-[10px] text-cyan-400 uppercase tracking-widest">Following</span>
              <span className="text-2xl sm:text-3xl font-bold text-white">38</span>
            </div>
            <div className="holographic-panel p-5 rounded-2xl border border-violet-500/30 flex flex-col gap-1">
              <span className="text-[10px] text-cyan-400 uppercase tracking-widest">Quantum Resonance</span>
              <span className="text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-cyan-400">100%</span>
            </div>
          </div>

          {/* 3. Dedicated One-Word Sub-Tabs Card Container & Active Content */}
          <div className="space-y-6">
            {/* Holographic Sub-Tabs Bar Card Container */}
            <div className="holographic-panel p-4 sm:p-5 rounded-2xl border border-cyan-500/30 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                {[
                  { id: 'bosons', label: 'Bosons', icon: FileText },
                  { id: 'massed', label: 'Massed', icon: Repeat2 },
                  { id: 'likes', label: 'Likes', icon: Heart },
                  { id: 'groups', label: 'Groups', icon: Users },
                  { id: 'leads', label: 'Leads', icon: TrendingUp },
                  { id: 'nfts', label: 'NFTs', icon: Layers },
                  { id: 'datastores', label: 'DataStores', icon: Database }
                ].map(t => {
                  const Icon = t.icon;
                  const isActive = showTab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setShowTab(t.id)}
                      className={`px-4 py-2 rounded-full font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                          : 'bg-black/60 border border-violet-500/30 text-slate-300 hover:text-white hover:border-cyan-500/40 hover:bg-violet-950/60'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Sub-Tab Content Area with Clickable Drill-Down Navigation */}
            <div className="font-mono text-xs">
              {/* TAB CONTENT 1: BOSONS */}
              {showTab === 'bosons' && (
                <div className="space-y-3.5">
                  {userBosons.map(b => (
                    <div
                      key={b.id}
                      onClick={() => setActiveTab && setActiveTab('home')}
                      className="holographic-panel p-5 rounded-2xl border border-violet-500/30 hover:border-cyan-400/60 hover:bg-violet-950/40 transition-all cursor-pointer flex items-center justify-between font-sans group"
                    >
                      <div className="space-y-1.5 flex-1 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-cyan-400 uppercase font-bold bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-500/30">
                            {b.root ? `DataLayer Root #${b.root}` : 'Local relay record'}
                          </span>
                          <span className="text-xs font-mono text-slate-400">• {b.time}</span>
                        </div>
                        <h3 className="font-bold text-white text-base group-hover:text-cyan-300 transition-colors">{b.title}</h3>
                        <div className="text-xs font-mono text-slate-300 flex items-center gap-4 pt-1">
                          <span>Staked: <strong className="text-emerald-400">{b.staked}</strong></span>
                          <span>Likes: <strong className="text-pink-400">{b.likes}</strong></span>
                          <span>Entangles: <strong className="text-violet-400">{b.entangles}</strong></span>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-cyan-400 shrink-0 group-hover:translate-x-1 transition-transform" />
                    </div>
                  ))}
                </div>
              )}

              {/* TAB CONTENT 2: MASSED */}
              {showTab === 'massed' && (
                <div className="space-y-3.5">
                  {userMassed.map(m => (
                    <div
                      key={m.id}
                      onClick={() => setActiveTab && setActiveTab('home')}
                      className="holographic-panel p-5 rounded-2xl border border-violet-500/30 hover:border-cyan-400/60 hover:bg-violet-950/40 transition-all cursor-pointer flex items-center justify-between font-sans group"
                    >
                      <div className="space-y-1.5 flex-1 pr-4">
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span className="text-pink-400 font-bold flex items-center gap-1">
                            <Repeat2 className="w-3.5 h-3.5" />
                            Entangled from {m.author}
                          </span>
                          <span className="text-slate-400">• {m.time}</span>
                        </div>
                        <h3 className="font-bold text-white text-base group-hover:text-cyan-300 transition-colors">{m.title}</h3>
                        <div className="text-xs font-mono text-slate-400 flex items-center gap-4 pt-1">
                          <span>Merkle Root: <strong className="text-cyan-300">{m.root || '— (not anchored on-chain)'}</strong></span>
                          <span>Likes: <strong className="text-pink-400">{m.likes}</strong></span>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-cyan-400 shrink-0 group-hover:translate-x-1 transition-transform" />
                    </div>
                  ))}
                </div>
              )}

              {/* TAB CONTENT 3: LIKES */}
              {showTab === 'likes' && (
                <div className="space-y-3.5">
                  {userLikes.map(l => (
                    <div
                      key={l.id}
                      onClick={() => setActiveTab && setActiveTab('fermions')}
                      className="holographic-panel p-5 rounded-2xl border border-violet-500/30 hover:border-cyan-400/60 hover:bg-violet-950/40 transition-all cursor-pointer flex items-center justify-between font-sans group"
                    >
                      <div className="space-y-1.5 flex-1 pr-4">
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span className="px-2.5 py-0.5 rounded-full bg-violet-950 text-violet-300 border border-violet-500/30 text-[10px] font-bold">
                            {l.category}
                          </span>
                          <span className="text-slate-400">Authored by {l.author} • {l.time}</span>
                        </div>
                        <h3 className="font-bold text-white text-base group-hover:text-cyan-300 transition-colors">{l.title}</h3>
                        <div className="text-xs font-mono text-slate-300 flex items-center gap-2 pt-1">
                          <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-400" />
                          <span>{l.likes} Physicist Endorsements</span>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-cyan-400 shrink-0 group-hover:translate-x-1 transition-transform" />
                    </div>
                  ))}
                </div>
              )}

              {/* TAB CONTENT 4: GROUPS */}
              {showTab === 'groups' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {userGroups.map(g => (
                    <div
                      key={g.id}
                      onClick={() => setActiveTab && setActiveTab('groups')}
                      className="holographic-panel p-5 rounded-2xl border border-violet-500/30 hover:border-cyan-400/60 hover:bg-violet-950/40 transition-all cursor-pointer font-sans space-y-3 group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono text-cyan-400 font-bold uppercase bg-cyan-950/60 px-2.5 py-1 rounded-full border border-cyan-500/30">
                          {g.isDao ? 'DAO Cluster' : 'Research Group'}
                        </span>
                        <span className="text-xs font-mono text-slate-400">{g.fee}</span>
                      </div>
                      <h3 className="font-bold text-white text-lg group-hover:text-cyan-300 transition-colors flex items-center justify-between">
                        <span>{g.name}</span>
                        <ArrowRight className="w-4 h-4 text-cyan-400 group-hover:translate-x-1 transition-transform" />
                      </h3>
                      <p className="text-slate-300 text-xs leading-relaxed">{g.desc}</p>
                      <div className="text-xs font-mono text-cyan-300 font-bold pt-1">
                        {g.members} Quantum Members
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB CONTENT 4.5: LEADS INTELLIGENCE & GAMIFIED ENGAGEMENT */}
              {showTab === 'leads' && (
                <div className="space-y-6 font-sans">
                  {/* Leads CRM Header & KPI Stats */}
                  <div className="holographic-panel p-6 rounded-3xl border border-cyan-500/40 bg-gradient-to-br from-violet-950/60 via-black/90 to-cyan-950/40 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-violet-500/20 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <TrendingUp className="w-6 h-6 text-cyan-400" />
                          <h3 className="text-xl font-extrabold text-white">Lead Intelligence & Engagement CRM</h3>
                        </div>
                        <p className="text-xs text-slate-300 font-mono mt-1">
                          Gamified leads calculated via Quantum Engagement Index (QEI). Convert high-intent researchers into DAO co-founders & business partners.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="bg-cyan-950/80 text-cyan-300 border border-cyan-500/40 px-3 py-1.5 rounded-full font-bold shadow-[0_0_12px_rgba(0,255,255,0.3)]">
                          🎯 QEI Engine Active
                        </span>
                      </div>
                    </div>

                    {/* KPI BENTO CARDS */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono">
                      <div className="bg-black/60 p-4 rounded-2xl border border-cyan-500/20 space-y-1">
                        <span className="text-[10px] text-cyan-400 uppercase font-bold tracking-widest">Total Leads</span>
                        <div className="text-2xl font-extrabold text-white">{leadsMetrics.totalLeads}</div>
                      </div>
                      <div className="bg-black/60 p-4 rounded-2xl border border-amber-500/30 space-y-1 shadow-[0_0_15px_rgba(245,158,11,0.1)]">
                        <span className="text-[10px] text-amber-400 uppercase font-bold tracking-widest">🔥 Hot Synergy Leads</span>
                        <div className="text-2xl font-extrabold text-amber-300">{leadsMetrics.hotLeadsCount}</div>
                      </div>
                      <div className="bg-black/60 p-4 rounded-2xl border border-violet-500/20 space-y-1">
                        <span className="text-[10px] text-violet-400 uppercase font-bold tracking-widest">Avg QEI Score</span>
                        <div className="text-2xl font-extrabold text-violet-300">{leadsMetrics.avgQEI} / 100</div>
                      </div>
                      <div className="bg-black/60 p-4 rounded-2xl border border-emerald-500/30 space-y-1">
                        <span className="text-[10px] text-emerald-400 uppercase font-bold tracking-widest">Top Field</span>
                        <div className="text-xs font-bold text-emerald-300 truncate pt-1">{leadsMetrics.topCategory}</div>
                      </div>
                    </div>
                  </div>

                  {inviteSuccessMsg && (
                    <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 text-xs font-mono flex items-center justify-between shadow-[0_0_20px_rgba(16,185,129,0.3)] animate-fadeIn">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        <span>{inviteSuccessMsg}</span>
                      </div>
                      <button onClick={() => setInviteSuccessMsg(null)} className="text-slate-400 hover:text-white">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Lead Cards List */}
                  <div className="space-y-4">
                    {profileLeads.map((lead) => (
                      <div
                        key={lead.handle}
                        className="holographic-panel p-5 rounded-2xl border border-cyan-500/30 hover:border-cyan-400 transition-all space-y-4 group"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          {/* Lead Identity */}
                          <div className="flex items-center gap-3.5">
                            <img src={lead.avatarUrl} alt={lead.name} className="w-12 h-12 rounded-2xl object-cover border border-cyan-500/40 shrink-0" />
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <h4 className="font-extrabold text-white text-base group-hover:text-cyan-300 transition-colors">{lead.name}</h4>
                                <span className={`text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full border ${lead.tierInfo.badgeColor}`}>
                                  {lead.tierInfo.tag}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
                                <span>{lead.handle}</span>
                                <span className="text-slate-500">•</span>
                                <span className="text-slate-400">{lead.field}</span>
                                <span className="text-slate-500">•</span>
                                <span className="text-slate-500">Active {lead.lastActive}</span>
                              </div>
                            </div>
                          </div>

                          {/* QEI Engagement Score Meter */}
                          <div className="flex items-center gap-4 bg-black/60 px-4 py-2.5 rounded-2xl border border-violet-500/20 font-mono text-xs shrink-0 justify-between sm:justify-end">
                            <div className="space-y-1 text-right">
                              <div className="text-[10px] text-slate-400 uppercase font-bold">Quantum Engagement Index</div>
                              <div className="text-lg font-black text-cyan-300 flex items-center justify-end gap-1">
                                <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                                <span>{lead.qeiScore} / 100</span>
                              </div>
                            </div>

                            <div className="w-16 bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
                              <div
                                className="bg-gradient-to-r from-violet-500 via-cyan-400 to-amber-400 h-full rounded-full transition-all duration-500"
                                style={{ width: `${lead.qeiScore}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <p className="text-slate-300 text-xs leading-relaxed font-sans">{lead.bio}</p>

                        {/* Interactions Breakdown Chips & Action CTA */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-violet-500/20 font-mono text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] text-slate-400 uppercase font-bold mr-1">Engagement Signals:</span>
                            <span className="px-2.5 py-1 rounded-lg bg-black/60 border border-violet-500/30 text-cyan-300 text-[11px]">
                              ❤️ {lead.interactions.likes} Likes
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-black/60 border border-violet-500/30 text-amber-300 text-[11px]">
                              🔁 {lead.interactions.massed} Massed Particles
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-black/60 border border-violet-500/30 text-emerald-300 text-[11px]">
                              💬 {lead.interactions.replies} Replies
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-black/60 border border-violet-500/30 text-pink-300 text-[11px]">
                              🗳️ {lead.interactions.daoVotes} DAO Votes
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => setInvitedLead(lead)}
                              className="btn-quantum-primary px-4 py-2 rounded-xl text-xs font-bold font-mono text-black flex items-center gap-1.5 cursor-pointer shadow-[0_0_12px_rgba(0,255,255,0.3)] hover:scale-105 transition-all"
                            >
                              <UserCheck className="w-3.5 h-3.5 text-black" />
                              <span>Invite to Group / DAO</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* DAO / Group Recruitment Invitation Modal */}
                  {invitedLead && (
                    <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto font-sans animate-fadeIn">
                      <div className="holographic-panel p-6 sm:p-8 rounded-3xl border border-cyan-500/40 max-w-lg w-full space-y-6 relative shadow-[0_0_40px_rgba(0,255,255,0.3)] font-mono text-xs">
                        <button
                          onClick={() => setInvitedLead(null)}
                          className="absolute top-5 right-5 text-slate-400 hover:text-white transition-colors p-2 rounded-full bg-black/60 border border-violet-500/30 cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>

                        <div className="space-y-1 border-b border-violet-500/20 pb-4">
                          <div className="flex items-center gap-2">
                            <UserCheck className="w-5 h-5 text-cyan-400" />
                            <h3 className="text-lg font-bold text-white font-sans">Recruit Lead to Group / DAO</h3>
                          </div>
                          <p className="text-slate-300 text-xs font-mono">
                            Dispatch an official recruitment proposal to <strong className="text-cyan-300">{invitedLead.name} ({invitedLead.handle})</strong>.
                          </p>
                        </div>

                        <div className="bg-black/60 p-4 rounded-2xl border border-cyan-500/20 space-y-2">
                          <div className="flex items-center gap-3">
                            <img src={invitedLead.avatarUrl} alt={invitedLead.name} className="w-10 h-10 rounded-xl object-cover" />
                            <div>
                              <div className="font-bold text-white font-sans">{invitedLead.name}</div>
                              <div className="text-[10px] text-cyan-400">{invitedLead.tierInfo.tag} • QEI: {invitedLead.qeiScore}</div>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-slate-300 font-sans font-bold">Select Destination Group or DAO</label>
                          <select
                            value={inviteGroupChoice}
                            onChange={(e) => setInviteGroupChoice(e.target.value)}
                            className="w-full bg-black/80 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                          >
                            <option value="g1">Higgs Global Quantum DAO (DAO Governance)</option>
                            <option value="g2">Astrophysics & Dark Energy Cluster (Research Working Group)</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-2">
                          <button
                            onClick={() => setInvitedLead(null)}
                            className="px-4 py-2.5 rounded-xl border border-violet-500/30 text-slate-300 hover:text-white font-mono"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => {
                              const groupName = inviteGroupChoice === 'g1' ? 'Higgs Global Quantum DAO' : 'Astrophysics & Dark Energy Cluster';
                              setInviteSuccessMsg(`Recruitment invitation proposal successfully dispatched to ${invitedLead.name} (${invitedLead.handle}) for ${groupName}!`);
                              setInvitedLead(null);
                              setTimeout(() => setInviteSuccessMsg(null), 5000);
                            }}
                            className="btn-quantum-primary px-6 py-2.5 rounded-xl text-xs font-bold uppercase font-mono text-black cursor-pointer flex items-center gap-2 shadow-[0_0_15px_rgba(0,255,255,0.4)]"
                          >
                            <span>Send Recruitment Invite</span>
                            <Send className="w-4 h-4 text-black" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB CONTENT 5: NFTS */}
              {showTab === 'nfts' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                  {lastQuarkyImage && (
                    <div className="col-span-full holographic-panel p-5 rounded-3xl border border-cyan-500/40 bg-gradient-to-r from-cyan-950/70 via-black to-violet-950/60 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-[0_0_30px_rgba(0,255,255,0.2)] mb-2">
                      <div className="flex items-center gap-4">
                        <img src={lastQuarkyImage.url} alt="Last @quarky Render" className="w-20 h-20 rounded-2xl object-cover border border-cyan-500/40 shrink-0 shadow-lg" />
                        <div className="space-y-1 font-sans">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-950 border border-cyan-400 text-cyan-300 text-[10px] font-mono font-bold uppercase">
                            <Sparkles className="w-3 h-3 text-cyan-400 animate-pulse" />
                            <span>Last @quarky AI Render</span>
                          </div>
                          <h4 className="font-bold text-white text-sm line-clamp-1">&quot;{lastQuarkyImage.prompt}&quot;</h4>
                          <p className="text-xs text-slate-300 font-mono">Ready for 1-click NFT Minting on Chia Testnet11</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMintModalOpen(true)}
                        className="btn-quantum-primary px-5 py-2.5 rounded-full text-xs font-black uppercase text-black shrink-0 flex items-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(0,255,255,0.4)]"
                      >
                        <span>💎 Mint as Chia NFT</span>
                        <ArrowRight className="w-4 h-4 text-black" />
                      </button>
                    </div>
                  )}
                  {balances.nfts.map((nft) => (
                    <div
                      key={nft.id}
                      onClick={() => setSelectedProfileNft(nft)}
                      className="holographic-panel p-4 rounded-2xl space-y-3 border border-violet-500/30 hover:border-cyan-400/60 hover:bg-violet-950/40 transition-all cursor-pointer group"
                    >
                      <div className="h-40 rounded-xl overflow-hidden bg-black relative">
                        <img src={nft.image} alt={nft.name || nft.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        <div className="absolute top-2 right-2 bg-black/80 px-2.5 py-1 rounded-full text-[10px] font-mono text-cyan-300 font-bold border border-cyan-500/30">
                          {nft.rarity || 'Legendary'}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <h4 className="font-bold text-white font-sans group-hover:text-cyan-300 transition-colors">{nft.name || nft.title}</h4>
                        <ArrowRight className="w-4 h-4 text-cyan-400 group-hover:translate-x-1 transition-transform" />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <div className="text-[10px] text-slate-500">Store: {nft.storeId || '— (local catalog)'}</div>
                        <span className="text-cyan-300 font-bold hover:underline">View Provenance →</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB CONTENT 6: DATASTORES */}
              {showTab === 'datastores' && (
                <div className="space-y-6">
                  {/* Sovereign DataStore Control Panel */}
                  <div className="holographic-panel p-6 rounded-3xl border border-cyan-500/40 bg-gradient-to-br from-violet-950/60 via-black/80 to-cyan-950/40 font-sans space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-violet-500/20 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <Database className="w-5 h-5 text-cyan-400" />
                          <h3 className="text-lg font-bold text-white">DIG DataStore Control Center</h3>
                        </div>
                        <p className="text-xs text-slate-300 font-mono mt-0.5">
                          Choose how your publications & activity are stored on the decentralized DIG network.
                        </p>
                      </div>

                      {(() => {
                        const hasExistingSovereign = dataStores && dataStores.some(d => d.isSovereign || d.ownerDid === did || d.ownerDid === address);
                        return (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => {
                                setNewStoreNameInput(hasExistingSovereign ? 'Marketing Campaign 2026' : `${profile.displayName || 'Physicist'}'s Sovereign DIG DataStore`);
                                setNewStoreCategoryInput(hasExistingSovereign ? 'Campaign / Project Store' : 'Primary Sovereign Store');
                                setIsCreateModalOpen(true);
                              }}
                              className="btn-quantum-primary px-4 py-2.5 rounded-full text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-2 cursor-pointer hover:scale-105 transition-all shadow-[0_0_15px_rgba(0,255,255,0.3)] shrink-0 text-black"
                            >
                              <Sparkles className="w-4 h-4 text-black fill-black" />
                              <span>{hasExistingSovereign ? '+ Create Campaign / Project Store' : '+ 1-Click Create Sovereign Store'}</span>
                            </button>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Mode Selector Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Mode A: Public Relay */}
                      <div
                        onClick={() => selectDataStoreMode && selectDataStoreMode('public_relay', 'https://data.higgs.global')}
                        className={`p-5 rounded-2xl border transition-all cursor-pointer space-y-3 font-sans relative ${
                          userStoreMode === 'public_relay'
                            ? 'bg-cyan-950/60 border-cyan-400 shadow-[0_0_15px_rgba(0,255,255,0.3)]'
                            : 'bg-black/60 border-violet-500/30 hover:border-cyan-500/40 hover:bg-violet-950/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-300">
                            Default Public Relay
                          </span>
                          {userStoreMode === 'public_relay' && (
                            <span className="flex items-center gap-1 text-xs font-mono font-bold text-emerald-400">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Active Write Mode
                            </span>
                          )}
                        </div>

                        <div>
                          <h4 className="font-bold text-white text-base">Community Relay Node</h4>
                          <div className="text-xs font-mono text-cyan-400 truncate mt-0.5">https://data.higgs.global</div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed font-sans">
                          Publish content directly to the public community seed store hosted at <code className="text-cyan-300 font-mono text-[11px]">data.higgs.global</code>. Ideal for instant publishing with zero storage cost.
                        </p>
                      </div>

                      {/* Mode B: Sovereign DIG Store */}
                      <div
                        onClick={() => {
                          const existingSov = dataStores.find(d => d.isSovereign || d.ownerDid === did || d.ownerDid === address);
                          if (existingSov) {
                            selectDataStoreMode && selectDataStoreMode('sovereign_store', existingSov.storeId);
                          } else if (createNewSovereignDataStore) {
                            createNewSovereignDataStore();
                          }
                        }}
                        className={`p-5 rounded-2xl border transition-all cursor-pointer space-y-3 font-sans relative ${
                          userStoreMode === 'sovereign_store'
                            ? 'bg-violet-950/80 border-pink-500/80 shadow-[0_0_15px_rgba(236,72,153,0.3)]'
                            : 'bg-black/60 border-violet-500/30 hover:border-pink-500/40 hover:bg-violet-950/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded-full bg-pink-950 border border-pink-500/40 text-pink-300">
                            Sovereign DataStore
                          </span>
                          {userStoreMode === 'sovereign_store' && (
                            <span className="flex items-center gap-1 text-xs font-mono font-bold text-pink-400">
                              <CheckCircle2 className="w-4 h-4 text-pink-400" /> Active Write Mode
                            </span>
                          )}
                        </div>

                        <div>
                          <h4 className="font-bold text-white text-base">User-Owned DIG DataStore</h4>
                          <div className="text-xs font-mono text-pink-300 truncate mt-0.5">
                            {userStoreId !== 'https://data.higgs.global' ? userStoreId : 'Connect / Activate Store'}
                          </div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed font-sans">
                          Publish content directly into your own sovereign DIG DataStore bound to your Chia DID (<code className="text-pink-300 font-mono text-[11px]">{did ? `${did.substring(0, 14)}...` : 'did:chia...'}</code>). You own 100% of your data.
                        </p>
                      </div>
                    </div>

                    {/* Replication Remittance & Network Mesh Info */}
                    <div className="p-4 rounded-2xl bg-black/60 border border-violet-500/30 text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-slate-300">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Peer Replication Factor: <strong className="text-emerald-400">3 Nodes Synced</strong></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Remittance Escrow: <strong className="text-amber-300">0.05 XCH / mo (Active)</strong></span>
                      </div>
                    </div>

                    {/* Mirror & Subscribe to Remote DIG DataStore Panel */}
                    <div className="p-5 rounded-2xl bg-gradient-to-r from-cyan-950/60 via-black/80 to-violet-950/60 border border-cyan-500/40 space-y-4 font-mono">
                      <div className="space-y-1 font-sans">
                        <h4 className="font-extrabold text-white text-sm flex items-center gap-2">
                          <Layers className="w-4 h-4 text-cyan-400" />
                          <span>Mirror & Subscribe to Decentralized DIG DataStore</span>
                        </h4>
                        <p className="text-xs text-slate-300">
                          Enter a <strong>@handle</strong>, <strong>Chia DID (did:chia:...)</strong>, or <strong>Store ID (0x...)</strong> to mirror their sovereign DataStore. All mirrored posts, papers, and NFTs are merged live into your feed.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="e.g. @drquantum, did:chia:drquantum, or 0x8a9b1c2d..."
                          value={mirrorInput}
                          onChange={(e) => setMirrorInput(e.target.value)}
                          className="flex-1 bg-black/80 border border-cyan-500/40 rounded-xl px-3.5 py-2 text-xs text-cyan-200 font-mono focus:outline-none focus:border-cyan-400 placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!mirrorInput.trim()) return;
                            if (typeof mirrorDigDataStore === 'function') {
                              const store = mirrorDigDataStore(mirrorInput);
                              if (store) {
                                setMirrorStatusMsg(`✓ Successfully mirrored DIG DataStore '${store.storeName}'. Feed merged!`);
                                setMirrorInput('');
                                setTimeout(() => setMirrorStatusMsg(null), 6000);
                              }
                            }
                          }}
                          className="btn-quantum-primary px-4 py-2 rounded-xl text-xs font-bold uppercase text-black cursor-pointer shadow-[0_0_12px_rgba(0,255,255,0.3)] shrink-0 flex items-center justify-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-black" />
                          <span>Mirror DataStore</span>
                        </button>
                      </div>

                      {mirrorStatusMsg && (
                        <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-xs font-mono animate-fadeIn">
                          {mirrorStatusMsg}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Registered DIG DataStores List */}
                  <div className="space-y-3 font-mono">
                    <div className="text-xs font-bold text-slate-300 uppercase tracking-widest px-1">Registered Active DataStores</div>
                    {(dataStores && dataStores.length > 0 ? dataStores : [
                      { storeId: 'ds_1', label: 'Bosons Feed Store', rootHash: null },
                      { storeId: 'ds_2', label: 'Fermions Scientific Library', rootHash: null }
                    ]).map((ds) => {
                      const isCurrentActive = userStoreId === ds.storeId;
                      const tag = ds.categoryTag || (ds.isSovereign ? 'Sovereign Store' : 'Community Store');
                      return (
                        <div
                          key={ds.storeId}
                          onClick={() => {
                            selectDataStoreMode && selectDataStoreMode(ds.isSovereign ? 'sovereign_store' : 'public_relay', ds.storeId);
                            setSelectedStoreForDetail(ds);
                            if (typeof setActiveTab === 'function') {
                              setActiveTab('datalayer');
                            }
                          }}
                          className={`holographic-panel p-5 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group ${
                            isCurrentActive
                              ? 'border-cyan-400/80 bg-violet-950/60 shadow-[0_0_12px_rgba(0,255,255,0.3)]'
                              : 'border-violet-500/30 hover:border-cyan-400/60 hover:bg-violet-950/40'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-cyan-300 font-bold text-base group-hover:text-white transition-colors">
                                {ds.storeName || ds.label}
                              </span>
                              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                                ds.isSovereign
                                  ? 'bg-pink-950 text-pink-300 border-pink-500/30'
                                  : 'bg-cyan-950 text-cyan-300 border-cyan-500/30'
                              }`}>
                                {tag}
                              </span>
                            </div>
                            <div className="text-xs text-slate-400">Store ID: <span className="text-slate-200">{ds.storeId}</span></div>
                            <div className="text-[10px] text-slate-400">Merkle Root: <span className="text-cyan-400">{ds.rootHash || '— (not anchored on-chain)'}</span></div>
                          </div>

                          <div className="flex items-center gap-3">
                            {isCurrentActive ? (
                              <span className="px-3 py-1 rounded-full bg-cyan-950 text-cyan-300 text-xs font-bold border border-cyan-500/40 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Active Target
                              </span>
                            ) : (
                              <span className="px-3 py-1 rounded-full bg-emerald-950 text-emerald-300 text-xs font-bold border border-emerald-500/30">
                                Merkle Synced
                              </span>
                            )}
                            <ArrowRight className="w-5 h-5 text-cyan-400 group-hover:translate-x-1 transition-transform" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1-CLICK / CUSTOM DATASTORE CREATION MODAL OVERLAY */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <div className="max-w-lg w-full holographic-panel p-6 rounded-3xl border border-cyan-500/40 space-y-5 relative shadow-[0_0_30px_rgba(0,255,255,0.2)]">
            <button
              onClick={() => setIsCreateModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-full bg-black/40 border border-violet-500/30 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider font-bold">
                <Sparkles className="w-4 h-4 fill-cyan-400 text-cyan-400" />
                <span>Provision DIG DataStore</span>
              </div>
              <h3 className="text-xl font-bold text-white">Create New DataStore</h3>
              <p className="text-xs text-slate-300 font-mono">
                Provision a sovereign, censorship-proof DIG DataStore on the Chia network.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newStoreNameInput.trim()) return;
                const newStore = createNewSovereignDataStore && createNewSovereignDataStore(newStoreNameInput.trim(), newStoreCategoryInput);
                if (newStore) {
                  setSaveSuccessMsg(`DataStore "${newStore.storeName}" created & activated! Store ID: ${newStore.storeId.substring(0, 14)}...`);
                  setTimeout(() => setSaveSuccessMsg(null), 4000);
                  setIsCreateModalOpen(false);
                  setSelectedStoreForDetail(newStore);
                }
              }}
              className="space-y-4 font-mono text-xs"
            >
              <div className="space-y-1.5">
                <label className="text-slate-300 font-bold">DataStore Name / Campaign Title</label>
                <input
                  type="text"
                  value={newStoreNameInput}
                  onChange={(e) => setNewStoreNameInput(e.target.value)}
                  placeholder="e.g. Marketing Campaign 2026, Q3 Physics Archive..."
                  className="w-full px-4 py-3 rounded-xl bg-black/60 border border-violet-500/40 text-white focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-bold">DataStore Category</label>
                <div className="grid grid-cols-2 gap-2 font-sans">
                  {[
                    'Campaign / Project Store',
                    'Primary Sovereign Store',
                    'Research Dataset',
                    'DAO & Community Group'
                  ].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewStoreCategoryInput(cat)}
                      className={`p-2.5 rounded-xl border text-xs text-left font-bold transition-all cursor-pointer ${
                        newStoreCategoryInput === cat
                          ? 'bg-cyan-950 text-cyan-300 border-cyan-400 shadow-[0_0_10px_rgba(0,255,255,0.2)]'
                          : 'bg-black/40 text-slate-300 border-violet-500/20 hover:border-cyan-500/30'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-violet-950/40 border border-violet-500/30 text-[11px] text-slate-300 space-y-1 font-sans">
                <div className="flex items-center justify-between font-mono">
                  <span>Replication Target:</span>
                  <strong className="text-emerald-400">3 Peer Mirrors</strong>
                </div>
                <div className="flex items-center justify-between font-mono">
                  <span>Remittance Escrow Fee:</span>
                  <strong className="text-amber-300">0.05 XCH / mo</strong>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 rounded-full border border-violet-500/30 text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-quantum-primary px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.3)] hover:scale-105 transition-all text-black"
                >
                  Launch DataStore
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DATASTORE DETAIL & PAYLOAD MANAGER MODAL OVERLAY */}
      {selectedStoreForDetail && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <div className="max-w-2xl w-full holographic-panel p-6 sm:p-8 rounded-3xl border border-cyan-500/40 space-y-6 relative shadow-[0_0_30px_rgba(0,255,255,0.3)] max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedStoreForDetail(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1.5 rounded-full bg-black/40 border border-violet-500/30 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="space-y-2 border-b border-violet-500/20 pb-4">
              <div className="flex items-center gap-2">
                <Database className="w-6 h-6 text-cyan-400 shrink-0" />
                <h3 className="text-xl font-bold text-white">{selectedStoreForDetail.storeName || selectedStoreForDetail.label}</h3>
                <span className="text-[10px] font-mono font-bold bg-pink-950 text-pink-300 border border-pink-500/30 px-2.5 py-0.5 rounded-full">
                  {selectedStoreForDetail.categoryTag || 'Sovereign Store'}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-300">
                Store ID: <span className="text-cyan-300 select-all">{selectedStoreForDetail.storeId}</span>
              </p>
            </div>

            {/* Telemetry Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
              <div className="p-3 rounded-xl bg-black/60 border border-violet-500/30 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase">Records</span>
                <div className="text-white font-bold text-sm">
                  {selectedStoreForDetail.kvPairs?.records_count || '12'} items
                </div>
              </div>
              <div className="p-3 rounded-xl bg-black/60 border border-violet-500/30 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase">Replication</span>
                <div className="text-emerald-400 font-bold text-sm">3 Nodes</div>
              </div>
              <div className="p-3 rounded-xl bg-black/60 border border-violet-500/30 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase">Escrow Status</span>
                <div className="text-amber-300 font-bold text-xs">0.05 XCH/mo</div>
              </div>
              <div className="p-3 rounded-xl bg-black/60 border border-violet-500/30 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase">Merkle Status</span>
                <div className="text-cyan-300 font-bold text-xs">Synced</div>
              </div>
            </div>

            {/* Merkle Root */}
            <div className="p-3.5 rounded-xl bg-black/60 border border-violet-500/30 font-mono text-xs space-y-1">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Chia DataLayer Root Hash</div>
              <div className="text-cyan-300 select-all break-all">{selectedStoreForDetail.rootHash || '— (not anchored on-chain)'}</div>
            </div>

            {/* Payload Inspector */}
            <div className="space-y-2 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white uppercase tracking-wider">Payload Content Inspector</span>
                <span className="text-[11px] text-slate-400">JSON Tree View</span>
              </div>
              <div className="p-4 rounded-xl bg-black/80 border border-violet-500/40 text-emerald-300 max-h-48 overflow-y-auto text-[11px] leading-relaxed font-mono whitespace-pre-wrap select-all">
                {selectedStoreForDetail.kvPairs?.payload
                  ? JSON.stringify(JSON.parse(selectedStoreForDetail.kvPairs.payload), null, 2)
                  : JSON.stringify(selectedStoreForDetail, null, 2)}
              </div>
            </div>

            {/* Actions Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-violet-500/20">
              <button
                onClick={() => {
                  selectDataStoreMode && selectDataStoreMode(selectedStoreForDetail.isSovereign ? 'sovereign_store' : 'public_relay', selectedStoreForDetail.storeId);
                  setSaveSuccessMsg(`Set "${selectedStoreForDetail.storeName}" as active write target!`);
                  setTimeout(() => setSaveSuccessMsg(null), 4000);
                  setSelectedStoreForDetail(null);
                }}
                className={`w-full sm:w-auto px-5 py-2.5 rounded-full text-xs font-bold font-mono uppercase tracking-wider cursor-pointer transition-all ${
                  userStoreId === selectedStoreForDetail.storeId
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                    : 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.3)] hover:scale-105'
                }`}
              >
                {userStoreId === selectedStoreForDetail.storeId ? '✓ Currently Active Target' : 'Set as Active Target'}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    selectDataStoreMode && selectDataStoreMode(selectedStoreForDetail.isSovereign ? 'sovereign_store' : 'public_relay', selectedStoreForDetail.storeId);
                    if (typeof setActiveTab === 'function') {
                      setActiveTab('datalayer');
                    }
                    setSelectedStoreForDetail(null);
                  }}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-violet-950/80 border border-cyan-500/40 text-cyan-300 hover:text-white text-xs font-mono font-bold flex items-center justify-center gap-2 cursor-pointer hover:border-cyan-400"
                >
                  <ExternalLink className="w-4 h-4 text-cyan-400" />
                  <span>Inspect in Explorer</span>
                </button>

                <button
                  onClick={() => {
                    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(selectedStoreForDetail, null, 2));
                    const downloadAnchor = document.createElement('a');
                    downloadAnchor.setAttribute("href", dataStr);
                    downloadAnchor.setAttribute("download", `datastore_${selectedStoreForDetail.storeId.substring(0, 10)}.json`);
                    document.body.appendChild(downloadAnchor);
                    downloadAnchor.click();
                    downloadAnchor.remove();
                  }}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-black/60 border border-violet-500/40 text-slate-200 hover:text-white text-xs font-mono font-bold flex items-center justify-center gap-2 cursor-pointer hover:border-cyan-400"
                >
                  <Download className="w-4 h-4 text-cyan-400" />
                  <span>Export JSON Snapshot</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULL-PAGE VIEW 2: PROFILE EDIT VIEW */}
      {profileMode === 'edit' && isSelfProfile && (
        <div className="space-y-6 font-mono text-xs">
          {/* Header Card for Edit View */}
          <div className="holographic-panel rounded-3xl p-6 sm:p-8 space-y-6 border-cyan-500/30">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5 font-sans tracking-tight">
                  <User className="w-7 h-7 text-cyan-400" />
                  <span>Physicist Profile & Settings</span>
                </h1>
                <p className="text-slate-400 text-xs font-mono mt-1">
                  Customize your identity, quantum keys, encryption privacy, and subscription parameters.
                </p>
              </div>

              <button
                onClick={() => setProfileMode('show')}
                className="px-4 py-2 rounded-full bg-black/40 border border-violet-500/30 text-cyan-300 font-mono text-xs font-bold hover:bg-violet-900/60 hover:text-white transition-all flex items-center gap-2 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>View Public Profile</span>
              </button>
            </div>

            {/* One-Word Edit Sub-Navigation Tabs Bar (WCAG 1.4.1 non-color underline shape + single-row scroll) */}
            <div
              className="flex overflow-x-auto items-center gap-2 border-t border-cyan-500/20 pt-4 font-mono text-xs"
            >
              {[
                { id: 'identity', label: 'Identity', icon: User },
                { id: 'wallets', label: 'Wallets', icon: Wallet },
                { id: 'security', label: 'Security', icon: Lock },
                { id: 'privacy', label: 'Privacy', icon: Eye }
              ].map(t => {
                const Icon = t.icon;
                const isActive = editTab === t.id;
                return (
                  <button
                    key={t.id}
                    id={`profile-edit-tab-${t.id}`}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setEditTab(t.id)}
                    className={`relative flex-none px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer border ${
                      isActive
                        ? 'bg-cyan-950/80 border-cyan-300/80 text-cyan-200 shadow-[0_0_15px_rgba(0,255,255,0.25)] after:content-[""] after:absolute after:inset-x-3 after:bottom-0.5 after:h-0.5 after:bg-cyan-300'
                        : 'bg-black/60 border-slate-800 text-slate-300 hover:text-white hover:border-cyan-500/40 hover:bg-violet-950/60'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* EDIT SUB-TAB 1: PROFILE IDENTITY */}
          {editTab === 'identity' && (
            <form onSubmit={handleSaveProfile} className="space-y-5 max-w-4xl">
              <div className="holographic-panel p-5 sm:p-6 rounded-2xl border border-violet-500/30 space-y-5">
                <h2 className="text-base font-bold text-white uppercase tracking-wider border-b border-violet-500/20 pb-2.5 flex items-center gap-2 font-sans">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <span>Quantum Identity Details</span>
                </h2>

                {/* Avatar & Banner Selection Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {/* Avatar Media Box */}
                  <div className="space-y-2">
                    <label className="text-cyan-400 font-bold uppercase tracking-wider text-[11px]">Profile Avatar Image</label>
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-16 rounded-full border-2 border-cyan-400 overflow-hidden bg-black/60 shrink-0">
                        {editAvatarUrl ? (
                          <img src={editAvatarUrl} alt="Avatar Preview" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-lg font-bold text-cyan-300 bg-violet-950">
                            {editDisplayName.substring(0, 2)}
                          </div>
                        )}
                      </div>
                      <div className="space-y-1.5 flex-1">
                        <input
                          type="text"
                          value={editAvatarUrl}
                          onChange={(e) => setEditAvatarUrl(e.target.value)}
                          placeholder="Avatar Image URL..."
                          className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                        />
                        <button
                          type="button"
                          onClick={() => setNftPickerTarget('avatar')}
                          className="px-3 py-1.5 rounded-xl bg-violet-950/80 border border-violet-500/40 text-cyan-300 hover:text-white hover:bg-violet-900/80 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Use NFT for Avatar</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Banner Media Box */}
                  <div className="space-y-2">
                    <label className="text-cyan-400 font-bold uppercase tracking-wider text-[11px]">Header Banner Image</label>
                    <div className="space-y-1.5">
                      <div className="h-16 w-full rounded-xl overflow-hidden border border-cyan-500/30 bg-black/60 relative">
                        {editBannerUrl ? (
                          <img src={editBannerUrl} alt="Banner Preview" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-r from-violet-950 to-cyan-950"></div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editBannerUrl}
                          onChange={(e) => setEditBannerUrl(e.target.value)}
                          placeholder="Banner Image URL..."
                          className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                        />
                        <button
                          type="button"
                          onClick={() => setNftPickerTarget('banner')}
                          className="px-3 py-1.5 rounded-xl bg-violet-950/80 border border-violet-500/40 text-cyan-300 hover:text-white hover:bg-violet-900/80 text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Use NFT</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* NFT Selection Drawer */}
                {nftPickerTarget && (
                  <div className="p-4 rounded-2xl bg-black/80 border border-cyan-500/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white font-sans text-sm">Select Chia NFT Collectible for {nftPickerTarget.toUpperCase()}</span>
                      <button onClick={() => setNftPickerTarget(null)} className="text-slate-400 hover:text-white">Cancel</button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {balances.nfts.map((nft) => (
                        <div
                          key={nft.id}
                          onClick={() => handleSelectNFTForMedia(nft.image)}
                          className="p-2 rounded-xl bg-violet-950/40 border border-violet-500/30 hover:border-cyan-400 cursor-pointer space-y-1 text-center"
                        >
                          <img src={nft.image} alt={nft.name} className="w-full h-20 object-cover rounded-lg" />
                          <div className="text-[10px] text-cyan-300 font-bold truncate">{nft.name}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {handleErrorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-950/90 border border-red-500/60 text-red-300 text-xs font-mono flex items-center gap-2.5 shadow-[0_0_15px_rgba(239,68,68,0.3)]">
                    <X className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{handleErrorMsg}</span>
                  </div>
                )}

                {/* Identity Inputs Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-slate-300">Display Name</label>
                    <input
                      type="text"
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-cyan-400 font-sans"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-slate-300">Username Handle</label>
                      {officialXcHandle && (
                        <span className="text-[10px] font-mono text-cyan-300 font-bold bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-500/30">
                          🏷️ Official XCHandle Locked
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={officialXcHandle || editUsername}
                      onChange={(e) => {
                        setEditUsername(e.target.value);
                        setHandleErrorMsg(null);
                      }}
                      disabled={Boolean(officialXcHandle)}
                      className={`w-full bg-black/60 border rounded-xl p-2.5 text-xs text-white focus:outline-none ${
                        officialXcHandle
                          ? 'border-cyan-500/50 bg-cyan-950/20 text-cyan-200 cursor-not-allowed font-mono font-bold'
                          : isXcHandleRegistered(editUsername) && !isXcHandleOwnedBy(editUsername, address || did)
                            ? 'border-red-500 text-red-300 bg-red-950/20'
                            : 'border-cyan-500/30 focus:border-cyan-400'
                      }`}
                    />
                    {officialXcHandle ? (
                      <p className="text-[10px] font-mono text-cyan-400">
                        ✨ Connected wallet holds official XCHandle <strong className="text-white">{officialXcHandle}</strong> (CHIP-0054). Handle is locked to your wallet NFT.
                      </p>
                    ) : isXcHandleRegistered(editUsername) && !isXcHandleOwnedBy(editUsername, address || did) ? (
                      <p className="text-[10px] font-mono text-red-400 flex items-center gap-1 font-bold">
                        ⚠️ Cannot squat on {normalizeXcHandle(editUsername)}: Officially registered XCHandle (CHIP-0054). Connect the wallet containing the registered XCHandle NFT to use this handle.
                      </p>
                    ) : (
                      <p className="text-[10px] font-mono text-slate-400">
                        Custom username handle for profile display.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-slate-300">Encrypted Email Contact</label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-slate-300">Monthly Peer Subscription Fee (XCH)</label>
                    <input
                      type="number"
                      step="0.05"
                      value={editSubscriptionFee}
                      onChange={(e) => setEditSubscriptionFee(e.target.value)}
                      className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-slate-300">Biography Excerpt</label>
                  <textarea
                    rows={3}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-cyan-400 font-sans"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-slate-300">Chia Primary Address</label>
                    <input
                      type="text"
                      readOnly
                      value={address}
                      className="w-full bg-black/80 border border-cyan-500/20 rounded-xl p-2.5 text-xs text-cyan-300 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-slate-300">Chia Decentralized Identifier (DID)</label>
                    <input
                      type="text"
                      readOnly
                      value={did}
                      className="w-full bg-black/80 border border-cyan-500/20 rounded-xl p-2.5 text-xs text-cyan-300 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full btn-quantum-primary py-3 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.3)] hover:scale-105 transition-all text-black"
                >
                  <Save className="w-4 h-4 text-black" />
                  <span>Save & Update Physicist Profile</span>
                </button>
              </div>
            </form>
          )}

          {/* EDIT SUB-TAB 2: SECURITY & KEY */}
          {editTab === 'security' && (
            <div className="space-y-5 max-w-4xl font-mono">
              <div className="holographic-panel p-5 sm:p-6 rounded-2xl border border-violet-500/30 space-y-5">
                <h2 className="text-base font-bold text-white uppercase tracking-wider border-b border-violet-500/20 pb-2.5 flex items-center gap-2 font-sans">
                  <Lock className="w-4 h-4 text-cyan-400" />
                  <span>Security Credentials & Cryptographic Keys</span>
                </h2>

                <div className="p-4 rounded-xl bg-violet-950/40 border border-violet-500/20 space-y-2">
                  <div className="font-bold text-white font-sans text-sm">Chia BLS Verification Key Exporter</div>
                  <p className="text-slate-400 text-xs">Export your public BLS signature key anchored to your Chia DID profile payload.</p>
                  <button
                    onClick={handleExportPublicKey}
                    className="btn-quantum-primary px-4 py-2 rounded-xl text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer shadow-[0_0_12px_rgba(0,255,255,0.2)] hover:scale-105 transition-all text-black"
                  >
                    <Key className="w-3.5 h-3.5 text-black" />
                    <span>Export Public Key Signature</span>
                  </button>
                </div>

                {exportedKey && (
                  <div className="p-4 rounded-xl bg-black/80 border border-cyan-500/40 space-y-2.5 font-mono">
                    <div className="font-bold text-cyan-300 font-sans text-sm">Key Export Payload</div>
                    <div>Wallet Address: <span className="text-white">{exportedKey.address || '—'}</span></div>
                    <div>DID: <span className="text-white">{exportedKey.did || '—'}</span></div>
                    <div>Public Key: <span className="text-cyan-400">{exportedKey.pubKey || '— (not attested on-chain)'}</span></div>
                    <div className="text-[10px] text-slate-400 truncate">Signature: {exportedKey.signature || '— (not attested)'}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* EDIT SUB-TAB 3: PRIVACY CONTROLS */}
          {editTab === 'privacy' && (
            <div className="space-y-5 max-w-4xl font-mono">
              <div className="holographic-panel p-5 sm:p-6 rounded-2xl border border-violet-500/30 space-y-5">
                <h2 className="text-base font-bold text-white uppercase tracking-wider border-b border-violet-500/20 pb-2.5 flex items-center gap-2 font-sans">
                  <Eye className="w-4 h-4 text-cyan-400" />
                  <span>Decentralized Privacy & Matrix Visibility</span>
                </h2>

                <div className="space-y-3">
                  {[
                    { key: 'profileView', label: 'Profile Identity Visibility' },
                    { key: 'bosonsView', label: 'Authored Bosons & Particles' },
                    { key: 'activityView', label: 'Activity & Transaction Ledger' },
                    { key: 'assetsView', label: 'NFT Collectibles & Assets' }
                  ].map((setting) => (
                    <div key={setting.key} className="flex items-center justify-between p-3.5 rounded-xl bg-black/60 border border-violet-500/20">
                      <span className="text-slate-300">{setting.label}</span>
                      <select
                        value={privacySettings[setting.key]}
                        onChange={(e) => setPrivacySettings({ ...privacySettings, [setting.key]: e.target.value })}
                        className="bg-violet-950 border border-cyan-500/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none cursor-pointer"
                      >
                        <option value="public">Public (Everyone)</option>
                        <option value="authenticated">Authenticated (DID Members)</option>
                        <option value="private">Private (Only Me)</option>
                      </select>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleSaveProfile}
                  className="w-full btn-quantum-primary py-3 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.3)] hover:scale-105 transition-all text-black"
                >
                  <Save className="w-4 h-4 text-black" />
                  <span>Save Privacy Controls</span>
                </button>
              </div>

              {/* GDPR Art. 17 Cryptographic Right-to-Erasure (Per-Capsule AES-256-GCM DEK Key-Shredding) */}
              <div className="holographic-panel p-5 sm:p-6 rounded-2xl border border-pink-500/30 space-y-4">
                <div className="flex items-center justify-between border-b border-pink-500/20 pb-2.5">
                  <h2 className="text-base font-bold text-white uppercase tracking-wider flex items-center gap-2 font-sans">
                    <ShieldCheck className="w-4 h-4 text-pink-400" />
                    <span>GDPR Art. 17 Cryptographic Right-to-Erasure (dbrain v{DBRAIN_VERSION})</span>
                  </h2>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-pink-500/20 border border-pink-500/40 text-pink-200">
                    AES-256-GCM DEK Shred + Blinded Tombstone
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-sans leading-relaxed">
                  Destroy the per-capsule <code className="text-pink-300">AES-256-GCM</code> Data Encryption Key (DEK) and emit a <code className="text-cyan-300">DBRAIN-SEALED-RATCHET-v1.0</code> blinded tombstone nullifier (0 outer DID/tag leakage) while preserving the immutable 32-byte Chia DataLayer Merkle root intact.
                </p>

                {shredStatusMsg && (
                  <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200">
                    {shredStatusMsg}
                  </div>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {dbrainCapsules.map((cap) => (
                    <div key={cap.id} className="p-3 rounded-xl bg-black/60 border border-pink-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="font-bold text-pink-300">[{cap.id}]</span>
                          <span className="text-slate-400 uppercase">{cap.lobe}</span>
                          {cap.dekShredded && (
                            <span className="px-1.5 py-0.5 rounded bg-red-950 border border-red-500/40 text-[10px] text-red-300 font-bold">
                              DEK DESTROYED
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-white font-sans truncate">{cap.title}</div>
                        <div className="text-[10px] text-cyan-400/80 truncate">
                          Merkle Root: {cap.merkleRoot || '0x—'}
                          {cap.blindedTombstoneNullifier ? ` • Nullifier: ${cap.blindedTombstoneNullifier.slice(0, 14)}...` : ''}
                        </div>
                      </div>
                      {!cap.dekShredded && (
                        <button
                          type="button"
                          onClick={() => setCapsulePendingShred(cap)}
                          className="px-3 py-1.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 hover:bg-red-900/60 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          <span>Shred DEK</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* EDIT SUB-TAB 4: MULTI-WALLET REGISTRY */}
          {editTab === 'wallets' && (
            <div aria-labelledby="profile-edit-tab-wallets">
              <div className="space-y-5 max-w-4xl font-mono">
                <div className="holographic-panel p-5 sm:p-6 rounded-2xl border border-cyan-500/30 space-y-5">
                  <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5">
                    <h2 className="text-base font-bold text-white uppercase tracking-wider flex items-center gap-2 font-sans">
                      <Wallet className="w-4 h-4 text-cyan-400" />
                      <span>Sovereign Multi-Wallet Registry</span>
                    </h2>
                    <span className="text-[10px] text-cyan-300">{userWallets.length} Linked Address(es)</span>
                  </div>
                  <p className="text-xs text-slate-300 font-sans">
                    Register secondary Chia <code className="text-cyan-300">xch1...</code> / <code className="text-cyan-300">txch1...</code> cold vaults, DID payout addresses, and creator royalty targets.
                  </p>

                  <form onSubmit={handleAddSecondaryWallet} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={newWalletLabel}
                      onChange={(e) => setNewWalletLabel(e.target.value)}
                      placeholder="Label (e.g. Cold Hardware Vault)"
                      className="px-3 py-2 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={newWalletAddress}
                      onChange={(e) => setNewWalletAddress(e.target.value)}
                      placeholder="xch1... or txch1..."
                      className="px-3 py-2 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-cyan-200"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-cyan-500/30"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Link Chia Address</span>
                    </button>
                  </form>

                  {walletErrorMsg && (
                    <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-300">
                      {walletErrorMsg}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {userWallets.map((w) => (
                      <div key={w.id} className="p-3.5 rounded-xl bg-black/60 border border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white font-sans">{w.label}</span>
                            {w.isDefault && (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[10px] text-emerald-300 font-bold">
                                PRIMARY PAYOUT
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-cyan-300 truncate">{w.address}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {!w.isDefault && (
                            <button
                              type="button"
                              onClick={() => setUserWallets(setDefaultUserWallet(w.id, address))}
                              className="px-2.5 py-1 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-[10px] text-cyan-200 hover:bg-cyan-900/60 cursor-pointer flex items-center gap-1"
                            >
                              <Star className="w-3 h-3 text-cyan-300" />
                              <span>Set Primary</span>
                            </button>
                          )}
                          {userWallets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setUserWallets(removeUserWallet(w.id, address))}
                              className="px-2.5 py-1 rounded-lg bg-red-950/50 border border-red-500/30 text-[10px] text-red-300 hover:bg-red-900/50 cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* GDPR Art. 17 DEK Destruction Confirmation Modal (AGENTS.md Rule 3.1 Centered + Safe Cancel AutoFocus) */}
      {capsulePendingShred && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shred-dek-dialog-title"
          className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overscroll-contain"
        >
          <div className="holographic-panel p-6 rounded-3xl border border-red-500/50 max-w-md w-full space-y-4 font-sans">
            <h3 id="shred-dek-dialog-title" className="text-lg font-extrabold text-white flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-red-400" />
              <span>Destroy Per-Capsule AES-256-GCM DEK?</span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              You are permanently destroying the Data Encryption Key for capsule <strong className="text-pink-300 font-mono">{capsulePendingShred.id}</strong>. Its encrypted payload becomes mathematically unrecoverable while its 32-byte Chia DataLayer Merkle root remains valid.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2 font-mono text-xs">
              <button
                type="button"
                autoFocus
                onClick={() => setCapsulePendingShred(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-600 text-slate-200 hover:bg-slate-800 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmShredDek}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer"
              >
                Shred DEK Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NFT Provenance Detail Modal */}
      {selectedProfileNft && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto font-sans animate-fadeIn">
          <div className="holographic-panel p-6 sm:p-8 rounded-3xl border border-cyan-500/40 max-w-2xl w-full space-y-6 relative max-h-[90vh] overflow-y-auto shadow-[0_0_40px_rgba(0,255,255,0.2)]">
            <button
              onClick={() => setSelectedProfileNft(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white transition-colors p-2 rounded-full bg-black/60 border border-violet-500/30 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-2xl overflow-hidden bg-black border border-cyan-500/40 shrink-0 relative">
                <img src={selectedProfileNft.image} alt={selectedProfileNft.name || selectedProfileNft.title} className="w-full h-full object-cover" />
                <div className="absolute top-2 right-2 bg-black/80 px-2.5 py-1 rounded-full text-[10px] font-mono text-cyan-300 font-bold border border-cyan-500/30">
                  {selectedProfileNft.rarity || 'Legendary'}
                </div>
              </div>

              <div className="space-y-2 text-center sm:text-left flex-1 font-mono">
                <span className="text-[10px] uppercase font-bold text-cyan-400 tracking-wider bg-cyan-950/60 px-2.5 py-1 rounded-full border border-cyan-500/30">
                  {selectedProfileNft.collection || 'Higgs Quantum Superposition'}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white font-sans pt-1">
                  {selectedProfileNft.name || selectedProfileNft.title}
                </h2>
                <div className="text-xs text-slate-300 flex items-center justify-center sm:justify-start gap-2 pt-0.5">
                  <span>Owner: <strong className="text-cyan-300 font-bold">{selectedProfileNft.owner || (address ? `${address.substring(0, 6)}...` : 'Current Wallet')}</strong></span>
                  <span className="text-slate-500">•</span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Verified Asset
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate space-y-0.5">
                  <div>Store ID: <span className="text-cyan-300 font-mono">{selectedProfileNft.storeId || (userStoreId && userStoreId !== 'https://data.higgs.global' ? userStoreId : '— (local relay)')}</span></div>
                  {selectedProfileNft.launcherId && (
                    <div>Launcher ID: <span className="text-slate-300 font-mono">{selectedProfileNft.launcherId.substring(0, 18)}...</span></div>
                  )}
                </div>
              </div>
            </div>

            {/* Metadata Bento Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="bg-black/60 p-3 rounded-xl border border-cyan-500/20 space-y-0.5">
                <span className="text-[9px] text-cyan-400 uppercase font-bold">Network</span>
                <div className="text-white font-bold truncate">{selectedProfileNft.network || 'Chia Testnet11'}</div>
              </div>
              <div className="bg-black/60 p-3 rounded-xl border border-cyan-500/20 space-y-0.5">
                <span className="text-[9px] text-cyan-400 uppercase font-bold">Mint Height</span>
                <div className="text-emerald-400 font-bold truncate">{selectedProfileNft.mintHeight != null ? `#${selectedProfileNft.mintHeight}` : '— (local, unanchored)'}</div>
              </div>
              <div className="bg-black/60 p-3 rounded-xl border border-cyan-500/20 space-y-0.5">
                <span className="text-[9px] text-cyan-400 uppercase font-bold">Edition</span>
                <div className="text-violet-300 font-bold truncate">{selectedProfileNft.edition || '1 of 1'}</div>
              </div>
              <div className="bg-black/60 p-3 rounded-xl border border-cyan-500/20 space-y-0.5">
                <span className="text-[9px] text-cyan-400 uppercase font-bold">Royalties</span>
                <div className="text-pink-400 font-bold truncate">{selectedProfileNft.royalties || '3.0%'}</div>
              </div>
            </div>

            {/* Description */}
            {selectedProfileNft.description && (
              <p className="text-slate-300 text-xs leading-relaxed bg-black/40 p-4 rounded-xl border border-violet-500/20">
                {selectedProfileNft.description}
              </p>
            )}

            {/* Provenance & Blockchain Event Ledger */}
            <div className="space-y-3 font-mono text-xs">
              <h3 className="font-bold text-white flex items-center text-xs uppercase tracking-wider font-sans">
                <ShieldCheck className="w-4 h-4 mr-2 text-cyan-400" />
                Provenance & On-Chain Event Ledger
              </h3>

              {selectedProfileNft.provenance && selectedProfileNft.provenance.length > 0 ? (
                <div className="space-y-2.5">
                  {selectedProfileNft.provenance.map((prov, idx) => (
                    <div key={idx} className="bg-black/60 p-3.5 rounded-2xl border border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="font-bold text-white font-sans flex items-center gap-2">
                          <span>{prov.event || prov.title}</span>
                          {idx === 0 && <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.2 rounded uppercase font-bold">Latest Transfer</span>}
                        </div>
                        <div className="text-[10px] text-cyan-400/80 font-mono">Tx ID: {prov.txId || prov.tx || prov.fullTxId || '—'}</div>
                        {(prov.sender || prov.recipient) && (
                          <div className="text-[10px] text-slate-400">
                            From: {prov.sender || 'Seller'} → To: {prov.recipient || 'Buyer'}
                          </div>
                        )}
                        {prov.note && <div className="text-[10px] text-slate-300 italic pt-0.5">{prov.note}</div>}
                      </div>
                      <span className="text-[10px] text-violet-300 font-bold shrink-0">{prov.date || new Date().toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-700/40 text-slate-400 text-xs font-mono">
                  No on-chain events recorded for this listing — local catalog entry.
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => {
                  setSelectedProfileNft(null);
                  if (setActiveTab) setActiveTab('nfts');
                }}
                className="btn-quantum-primary px-6 py-2.5 rounded-xl text-xs font-bold uppercase cursor-pointer flex items-center gap-2 shadow-[0_0_15px_rgba(0,255,255,0.4)] text-black"
              >
                <span>View in NFT Marketplace</span>
                <ArrowRight className="w-4 h-4 text-black" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quarky AI NFT Minting Modal */}
      <MintQuarkyNftModal
        isOpen={mintModalOpen}
        onClose={() => setMintModalOpen(false)}
        imageObj={lastQuarkyImage}
      />
    </div>
  );
}
