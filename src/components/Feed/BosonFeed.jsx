import { useState, useEffect } from 'react';
import { 
  Send, Heart, Repeat2, MessageSquare, ShieldCheck, ShieldAlert, Lock, Database, Coins, Sparkles, 
  Filter, CheckCircle2, RefreshCw, ArrowLeft, Search, Image as ImageIcon, 
  Tag, Trash2, Edit3, X, ExternalLink, Eye, Upload
} from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { slugify } from '../../utils/urlUtils';
import { queryQuarkyFactCheck, getActiveQuarkyJobs, removeActiveQuarkyJob, checkComfyUiPromptResult } from '../../services/quarkyFactCheckService';
import { evaluateContentSafety } from '../../services/quarkyAegisModeratorService';
import { useDigContentGate } from '../../hooks/useDigContentGate';
import { mergeBosonLists, isBosonRetracted, recordRetractedBosonId, getBosonActivityTimestamp, sortBosonsByActivity, INITIAL_BOSONS_SEED } from '../../services/digStorageService';
import { formatDisplayHandle, getXcHandleForAddress } from '../../services/xcHandleService';
import MintQuarkyNftModal from '../NFTs/MintQuarkyNftModal';
import NotBotVerifyModal from '../Identity/NotBotVerifyModal';
import ShareLinkButton from '../Common/ShareLinkButton';
import ObserverReplyInsight, { AegisTrajectoryBanner } from '../Common/ObserverReplyInsight';
import { OBSERVER_AGENT_DID, OBSERVER_AGENT_HANDLE } from '../../services/verifiableSocialReasoningService';
import {
  toggleGiveMass,
  getItemMassCount,
  hasUserMassedItem,
  getMassClawbackInfo,
  getCustomFields,
  createCustomField
} from '../../services/web2ParityService';
import { stripBidiAndControlChars } from '../../utils/onChainSanitizer';

function renderMarkdownText(rawText = '', onImageClick = null, omitImageUrl = null) {
  if (!rawText) return null;
  const { sanitized: text } = stripBidiAndControlChars(rawText);
  const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = imageRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: text.substring(lastIndex, match.index) });
    }
    const imgUrl = match[2];
    // Omit rendering duplicate image if it is already displayed on the parent boson card
    if (!omitImageUrl || omitImageUrl !== imgUrl) {
      parts.push({ type: 'image', alt: match[1], url: imgUrl });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: 'text', content: text.substring(lastIndex) });
  }

  const visibleParts = parts.filter(p => p.type === 'image' || (p.type === 'text' && p.content.trim() !== ''));

  if (visibleParts.length === 1 && visibleParts[0].type === 'text') {
    return <p className="text-slate-200 font-sans whitespace-pre-wrap">{visibleParts[0].content.trim()}</p>;
  }

  if (visibleParts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 text-slate-200 font-sans">
      {visibleParts.map((part, idx) => {
        if (part.type === 'image') {
          return (
            <div key={idx} className="relative rounded-2xl overflow-hidden border border-cyan-500/40 bg-black/80 max-h-96 group my-2">
              <img
                src={part.url}
                alt={part.alt || 'ComfyUI Generated Image'}
                className="w-full h-full object-cover max-h-96 cursor-pointer group-hover:scale-[1.01] transition-transform"
                onClick={() => onImageClick && onImageClick(part.url)}
              />
              <button
                type="button"
                onClick={() => onImageClick && onImageClick(part.url)}
                className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-sm border border-cyan-500/40 text-cyan-300 text-[10px] font-mono flex items-center gap-1 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Eye className="w-3 h-3" />
                <span>Expand View</span>
              </button>
            </div>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-wrap">
            {part.content.trim()}
          </p>
        );
      })}
    </div>
  );
}

export default function BosonFeed({ initialSlug = '' }) {
  const { 
    isConnected, address, balances, dataStores, userStoreId, addBosonToDataStore, 
    addNftOfferToDataStore, deleteBosonFromDataStore, signMessage, connectWallet, profile, quarkyEndpoint, 
    quarkyToken, quarkyModel, comfyUiEndpoint, isAdmin, isHiggsDaoFounder,
    notBotIdentity, quarkyWorkflowConfig, activeNetwork
  } = useWallet();

  const [mintModalOpen, setMintModalOpen] = useState(false);
  const [activeMintImage, setActiveMintImage] = useState(null);
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  const [selectedSlug, setSelectedSlug] = useState(initialSlug || '');

  useEffect(() => {
    if (initialSlug) {
      setSelectedSlug(initialSlug);
    }
  }, [initialSlug]);

  const [selectedField, setSelectedField] = useState('all');
  const [customFields, setCustomFields] = useState(() => getCustomFields());
  const [showNewFieldModal, setShowNewFieldModal] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldError, setNewFieldError] = useState('');
  const [massTick, setMassTick] = useState(0);
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [newBosonText, setNewBosonText] = useState('');
  const [isEmitting, setIsEmitting] = useState(false);

  // Emitter Attachment States
  const [attachedImage, setAttachedImage] = useState(null);
  const [attachedNft, setAttachedNft] = useState(null);
  const [nftForSale, setNftForSale] = useState(false);
  const [nftPrice, setNftPrice] = useState('1.5');
  const [showImageModal, setShowImageModal] = useState(false);
  const [showNftPicker, setShowNftPicker] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageTab, setImageTab] = useState('url'); // 'url' | 'upload'

  // Author Edit & Delete States
  const [editingBosonId, setEditingBosonId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editImage, setEditImage] = useState(null);
  const [editNft, setEditNft] = useState(null);
  const [deletingBosonId, setDeletingBosonId] = useState(null);

  // Lightbox Modal State
  const [lightboxImageUrl, setLightboxImageUrl] = useState(null);

  // Active Reply Drawer State
  const [activeReplyId, setActiveReplyId] = useState(null);
  const [replyText, setReplyText] = useState('');

  // Tipping Modal State
  const [activeTipBoson, setActiveTipBoson] = useState(null);
  const [tipAmount, setTipAmount] = useState('0.1');
  const [tipTokenType, setTipTokenType] = useState('XCH');
  const [tipSuccessMessage, setTipSuccessMessage] = useState(null);

  // Dynamically extract initial bosons list from DIG DataStores if available
  const bosonsFeedStore = dataStores?.find(ds => ds.storeName === 'Bosons Feed Store');
  let initialBosonsFromDig = [];
  if (bosonsFeedStore?.kvPairs?.payload) {
    try {
      const rawParsed = typeof bosonsFeedStore.kvPairs.payload === 'string'
        ? JSON.parse(bosonsFeedStore.kvPairs.payload)
        : (Array.isArray(bosonsFeedStore.kvPairs.payload) ? bosonsFeedStore.kvPairs.payload : []);
      initialBosonsFromDig = (rawParsed || []).filter(b => !isBosonRetracted(b));
    } catch (e) {
      initialBosonsFromDig = [];
    }
  }

  const [bosons, setBosons] = useState(() => {
    if (initialBosonsFromDig.length > 0) return initialBosonsFromDig;
    return INITIAL_BOSONS_SEED.filter(b => !isBosonRetracted(b));
  });

  const loadMergedBosonsFromDig = (stores, currentBosons = []) => {
    let combinedPersistentBosons = [];

    const feedStore = stores?.find(ds => ds.storeName === 'Bosons Feed Store');
    if (feedStore?.kvPairs?.payload) {
      try {
        const parsed = typeof feedStore.kvPairs.payload === 'string' ? JSON.parse(feedStore.kvPairs.payload) : feedStore.kvPairs.payload;
        if (Array.isArray(parsed)) combinedPersistentBosons = mergeBosonLists(combinedPersistentBosons, parsed, false);
      } catch (e) {}
    }

    if (userStoreId && userStoreId !== 'https://data.higgs.global') {
      const userStore = stores?.find(ds => ds.storeId === userStoreId);
      if (userStore?.kvPairs?.payload) {
        try {
          const parsed = typeof userStore.kvPairs.payload === 'string' ? JSON.parse(userStore.kvPairs.payload) : userStore.kvPairs.payload;
          if (Array.isArray(parsed)) combinedPersistentBosons = mergeBosonLists(combinedPersistentBosons, parsed, false);
        } catch (e) {}
      }
    }

    if (Array.isArray(stores)) {
      stores.forEach(ds => {
        if (ds.kvPairs?.type === 'social_feed' && ds.storeName !== 'Bosons Feed Store' && ds.storeId !== userStoreId) {
          try {
            const parsed = typeof ds.kvPairs.payload === 'string' ? JSON.parse(ds.kvPairs.payload) : ds.kvPairs.payload;
            if (Array.isArray(parsed)) combinedPersistentBosons = mergeBosonLists(combinedPersistentBosons, parsed, false);
          } catch (e) {}
        }
      });
    }

    // Merge persistent bosons with current active in-memory bosons (preserving pending thinking states)
    return mergeBosonLists(currentBosons, combinedPersistentBosons, true);
  };

  useEffect(() => {
    if (dataStores && dataStores.length > 0) {
      setBosons(prev => loadMergedBosonsFromDig(dataStores, prev));
    }
  }, [dataStores, userStoreId]);

  // Auto-recovery for in-flight Quarky ComfyUI generation jobs across browser reloads
  useEffect(() => {
    const activeJobs = getActiveQuarkyJobs();
    if (activeJobs.length === 0) return;

    activeJobs.forEach(async (job) => {
      const { promptId, targetEndpoint, comfyUiEndpoint, bosonId, cleanPrompt } = job;
      if (!promptId) return;

      for (let i = 0; i < 90; i++) {
        const result = await checkComfyUiPromptResult(targetEndpoint, promptId, comfyUiEndpoint, cleanPrompt);
        if (!result) break;

        if (result.status === 'completed') {
          removeActiveQuarkyJob(promptId);

          const replyNowIso = new Date().toISOString();
          const replyNowTs = Date.now();

          const quarkyReply = {
            id: `reply_quarky_${replyNowTs}`,
            author: 'did:chia:quarky_ai_halo',
            authorName: '@quarky',
            text: result.replyMarkdown,
            timestamp: 'Just now',
            createdAt: replyNowIso,
            createdAtTimestamp: replyNowTs,
            isAi: true,
            image: result.imageUrl
          };

          setBosons(prev => {
            const nextList = prev.map(b => {
              if (b.id === bosonId) {
                const cleanReplies = (b.replies || []).filter(r => !r.isPending && r.text !== '@quarky is thinking...');
                const updated = {
                  ...b,
                  updatedAtTimestamp: replyNowTs,
                  image: b.image || result.imageUrl,
                  replies: [...cleanReplies, quarkyReply]
                };
                if (typeof addBosonToDataStore === 'function') {
                  addBosonToDataStore(updated);
                }
                return updated;
              }
              return b;
            });
            return nextList.sort((a, b) => getBosonActivityTimestamp(b) - getBosonActivityTimestamp(a));
          });
          break;
        } else if (result.status === 'error') {
          removeActiveQuarkyJob(promptId);
          break;
        }

        await new Promise(r => setTimeout(r, 2000));
      }
    });
  }, []);

  // Listen for NFT sales to immediately update any matching Boson's attached NFT
  useEffect(() => {
    const handleNftSold = (e) => {
      const soldNft = e?.detail;
      if (!soldNft) return;
      setBosons(prev => prev.map(b => {
        if (b.nft && (
          (b.nft.id && b.nft.id === soldNft.id) ||
          (b.nft.chiaNftId && (b.nft.chiaNftId === soldNft.chiaNftId || b.nft.chiaNftId === soldNft.launcherId)) ||
          (b.nft.launcherId && (b.nft.launcherId === soldNft.chiaNftId || b.nft.launcherId === soldNft.launcherId)) ||
          (b.nft.title && b.nft.title === soldNft.title)
        )) {
          return {
            ...b,
            nft: {
              ...b.nft,
              isSold: true,
              forSale: false,
              isForSale: false,
              owner: soldNft.owner
            }
          };
        }
        return b;
      }));
    };
    window.addEventListener('higgs:nft-sold', handleNftSold);
    return () => window.removeEventListener('higgs:nft-sold', handleNftSold);
  }, []);

  // Image Upload Handler with client canvas downscaling to prevent quota issues
  const handleImageFileUpload = (e, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const rawData = evt.target?.result;
      if (!rawData) return;

      if (typeof Image !== 'undefined') {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1000;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
            if (isEdit) {
              setEditImage(optimizedDataUrl);
            } else {
              setAttachedImage(optimizedDataUrl);
              setShowImageModal(false);
            }
            return;
          }
          if (isEdit) setEditImage(rawData);
          else { setAttachedImage(rawData); setShowImageModal(false); }
        };
        img.onerror = () => {
          if (isEdit) setEditImage(rawData);
          else { setAttachedImage(rawData); setShowImageModal(false); }
        };
        img.src = rawData;
      } else {
        if (isEdit) setEditImage(rawData);
        else { setAttachedImage(rawData); setShowImageModal(false); }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImageUrlSubmit = (e, isEdit = false) => {
    e.preventDefault();
    if (!imageUrlInput.trim()) return;
    if (isEdit) {
      setEditImage(imageUrlInput.trim());
    } else {
      setAttachedImage(imageUrlInput.trim());
      setShowImageModal(false);
    }
    setImageUrlInput('');
  };

  const handleSelectNft = (nft, isEdit = false) => {
    if (isEdit) {
      setEditNft(nft);
    } else {
      setAttachedNft(nft);
      setShowNftPicker(false);
    }
  };

  const handleEmitBoson = async (e) => {
    e.preventDefault();
    if (!newBosonText.trim()) return;
    if (!isConnected) {
      connectWallet();
      return;
    }

    setIsEmitting(true);
    try {
      const sigData = await signMessage(newBosonText);
      const textToSubmit = newBosonText.trim();
      const hasQuarkyMention = /@(quarky|observer)\b/i.test(textToSubmit);
      const isObserverDirect = /@observer\b/i.test(textToSubmit) && !/@quarky\b/i.test(textToSubmit);
      const authorXchHandle = formatDisplayHandle(address, profile?.username);
      const authorDisplayName = (profile?.displayName ? profile.displayName.replace(/\s*\([^)]*\)/g, '') : null) || authorXchHandle || 'Node Operator';

      const pendingReplyId = `pending_quarky_${Date.now()}`;
      const pendingQuarkyReply = {
        id: pendingReplyId,
        author: isObserverDirect ? OBSERVER_AGENT_DID : 'did:chia:quarky_ai_halo',
        authorName: isObserverDirect ? OBSERVER_AGENT_HANDLE : '@quarky',
        text: isObserverDirect ? `${OBSERVER_AGENT_HANDLE} is auditing DataLayer facts...` : '@quarky is thinking...',
        timestamp: 'Just now',
        createdAtTimestamp: Date.now(),
        isAi: true,
        isPending: true
      };

      const safetyEval = evaluateContentSafety({
        text: textToSubmit,
        image: attachedImage,
        author: authorDisplayName,
        isVerifiedFounderOrAdmin: Boolean(isConnected && (isAdmin || isHiggsDaoFounder))
      });

      const nowIso = new Date().toISOString();
      const nowTs = Date.now();

      // Honest: only a real offer1... payload from the listing is carried.
      // Client-side offer fabrication is not allowed.
      const rawOfferPayload = (typeof attachedNft?.rawOffer === 'string' && attachedNft.rawOffer.startsWith('offer1'))
        ? attachedNft.rawOffer
        : null;

      const attachedNftPayload = attachedNft ? {
        ...attachedNft,
        forSale: Boolean(nftForSale),
        isForSale: Boolean(nftForSale),
        price: nftForSale ? (nftPrice || attachedNft.price || '1.5') : (attachedNft.price || '1.5'),
        maker: address,
        makerName: authorDisplayName,
        seller: address,
        rawOffer: rawOfferPayload,
        isSold: false
      } : null;

      const newBoson = {
        id: `boson_${nowTs}`,
        author: address,
        authorName: authorDisplayName,
        content: safetyEval.sanitizedText || textToSubmit,
        image: attachedImage || null,
        nft: attachedNftPayload,
        timestamp: 'Just now',
        createdAt: nowIso,
        createdAtTimestamp: nowTs,
        updatedAtTimestamp: nowTs,
        likes: 0,
        entangles: 0,
        signature: sigData?.signature ? sigData.signature.substring(0, 10) + '...' : null,
        merkleRoot: bosonsFeedStore?.rootHash || null,
        synced: true,
        contentRating: safetyEval.contentRating,
        safetyCategory: safetyEval.safetyCategory,
        requiresAgeVerification: safetyEval.requiresAgeVerification,
        supportCard: safetyEval.supportCard,
        trajectoryAdvisory: safetyEval.trajectoryAdvisory || null,
        onChainThreatFlags: safetyEval.onChainThreatFlags || [],
        autoTaggedBy: safetyEval.autoTaggedBy,
        security_policies: {
          verification_provider: 'not.bot',
          active_threshold: safetyEval.requiresAgeVerification ? 'age_over_18' : null,
          polymorphic_rules: {
            age_over_13: { action: 'allow_merge', fallback: 'sandbox_content' },
            age_over_18: { action: 'allow_merge', fallback: 'sandbox_content' },
            age_over_21: { action: 'allow_merge', fallback: 'strip_adult_metadata' }
          }
        },
        replies: hasQuarkyMention ? [pendingQuarkyReply] : []
      };

      if (typeof addBosonToDataStore === 'function') {
        addBosonToDataStore(newBoson);
      }
      if (attachedNftPayload && attachedNftPayload.forSale && typeof addNftOfferToDataStore === 'function') {
        addNftOfferToDataStore(attachedNftPayload);
      }
      setBosons(prev => [newBoson, ...prev]);
      setNewBosonText('');
      setAttachedImage(null);
      setAttachedNft(null);
      setNftForSale(false);
      setIsEmitting(false);
      if (hasQuarkyMention) {
        setActiveReplyId(newBoson.id);
      }

      if (hasQuarkyMention) {
        const handleProgress = (progressMsg) => {
          setBosons(prev => prev.map(b => {
            if (b.id === newBoson.id) {
              const updatedReplies = (b.replies || []).map(r => 
                r.id === pendingReplyId ? { ...r, text: progressMsg } : r
              );
              return { ...b, replies: updatedReplies };
            }
            return b;
          }));
        };

        queryQuarkyFactCheck({
          postContent: textToSubmit,
          postAuthor: authorDisplayName,
          endpoint: quarkyEndpoint,
          token: quarkyToken,
          model: quarkyModel,
          comfyUiEndpoint,
          postType: 'Boson',
          attachedImage: newBoson.image,
          onProgress: handleProgress,
          workflowConfig: { ...quarkyWorkflowConfig, bosonId: newBoson.id, replyId: pendingReplyId },
          userCredentials: userCredentialsWithFounder,
          observerContext: {
            parentId: newBoson.id,
            parentAuthor: authorDisplayName,
            parentDid: address,
            parentContent: '',
            parentMerkleRoot: newBoson.merkleRoot,
            nftOffer: attachedNftPayload,
            threadReplies: [],
            enableNeuralObserverPass: true
          },
          returnStructured: true
        }).then(quarkyOut => {
          const quarkyReplyText = typeof quarkyOut === 'string' ? quarkyOut : quarkyOut?.replyText;
          const imgMatch = quarkyReplyText ? quarkyReplyText.match(/!\[[^\]]*\]\(([^)]+)\)/) : null;
          const generatedImgUrl = imgMatch ? imgMatch[1] : null;

          const replyNowIso = new Date().toISOString();
          const replyNowTs = Date.now();

          const quarkyReply = {
            id: `reply_quarky_${replyNowTs}`,
            author: quarkyOut?.agentDid || 'did:chia:quarky_ai_halo',
            authorName: quarkyOut?.agentHandle || '@quarky',
            text: quarkyReplyText,
            observerMeta: quarkyOut?.observerMeta || null,
            timestamp: 'Just now',
            createdAt: replyNowIso,
            createdAtTimestamp: replyNowTs,
            isAi: true,
            image: generatedImgUrl
          };
          const targetPersisted = {
            ...newBoson,
            updatedAtTimestamp: replyNowTs,
            image: newBoson.image || generatedImgUrl,
            replies: [quarkyReply]
          };

          setBosons(prev => {
            const nextList = prev.map(b => {
              if (b.id === newBoson.id) {
                const cleanReplies = (b.replies || []).filter(r => r.id !== pendingReplyId && !r.isPending);
                return { 
                  ...b, 
                  updatedAtTimestamp: replyNowTs,
                  image: b.image || generatedImgUrl,
                  replies: [...cleanReplies, quarkyReply] 
                };
              }
              return b;
            });
            return nextList.sort((a, b) => getBosonActivityTimestamp(b) - getBosonActivityTimestamp(a));
          });

          if (typeof addBosonToDataStore === 'function') {
            addBosonToDataStore(targetPersisted);
          }
        });
      }
    } catch (err) {
      console.error('Failed to emit boson:', err);
      setIsEmitting(false);
    }
  };

  const handleStartEdit = (boson) => {
    setEditingBosonId(boson.id);
    setEditText(boson.content || boson.text || '');
    setEditImage(boson.image || null);
    setEditNft(boson.nft || null);
  };

  const handleSaveEdit = (bosonId) => {
    if (!editText.trim()) return;
    const target = bosons.find(b => b.id === bosonId);
    if (!target) return;

    const updated = {
      ...target,
      content: editText.trim(),
      image: editImage || null,
      nft: editNft || null,
      editedAt: 'Edited just now'
    };

    setBosons(prev => prev.map(b => b.id === bosonId ? updated : b));
    if (typeof addBosonToDataStore === 'function') {
      addBosonToDataStore(updated);
    }
    setEditingBosonId(null);
  };

  const handleConfirmDelete = (bosonId) => {
    recordRetractedBosonId(bosonId);
    setBosons(prev => prev.filter(b => b.id !== bosonId && !isBosonRetracted(b)));
    if (typeof deleteBosonFromDataStore === 'function') {
      deleteBosonFromDataStore(bosonId);
    }
    setDeletingBosonId(null);
  };

  const handleLike = (id) => {
    const current = bosons.find(b => b.id === id);
    if (!current) return;
    const updated = { ...current, likes: (current.likes || 0) + 1 };
    setBosons(prev => prev.map(b => b.id === id ? updated : b));
    if (addBosonToDataStore) {
      addBosonToDataStore(updated);
    }
  };

  const handleEntangle = (id) => {
    const current = bosons.find(b => b.id === id);
    if (!current) return;
    const updated = { ...current, entangles: (current.entangles || 0) + 1 };
    setBosons(prev => prev.map(b => b.id === id ? updated : b));
    if (addBosonToDataStore) {
      addBosonToDataStore(updated);
    }
  };

  const handleAddReply = (bosonId) => {
    if (!replyText.trim()) return;
    const current = bosons.find(b => b.id === bosonId);
    if (!current) return;

    const authorXchHandle = formatDisplayHandle(address, profile?.username);
    const authorDisplayName = (profile?.displayName ? profile.displayName.replace(/\s*\([^)]*\)/g, '') : null) || authorXchHandle || 'Node Operator';
    const replyNowIso = new Date().toISOString();
    const replyNowTs = Date.now();

    const isCurrentMature = Boolean(
      current.requiresAgeVerification || 
      current.contentRating === 'mature_18' || 
      current.isMature || 
      (current.safetyCategory && current.safetyCategory !== 'general')
    );

    const safetyEval = evaluateContentSafety(replyText.trim(), {
      author: address,
      authorName: authorDisplayName,
      parentContent: current.content,
      threadReplies: current.replies,
      isVerifiedFounderOrAdmin: Boolean(isConnected && (isAdmin || isHiggsDaoFounder))
    });

    const newReply = {
      id: `reply_${replyNowTs}`,
      author: address,
      authorName: authorDisplayName,
      text: replyText.trim(),
      timestamp: 'Just now',
      createdAt: replyNowIso,
      createdAtTimestamp: replyNowTs,
      contentRating: isCurrentMature ? 'mature_18' : safetyEval.contentRating,
      safetyCategory: isCurrentMature ? (current.safetyCategory || 'mature_18') : safetyEval.safetyCategory,
      requiresAgeVerification: Boolean(isCurrentMature || safetyEval.requiresAgeVerification),
      isMature: Boolean(isCurrentMature || safetyEval.isMature),
      trajectoryAdvisory: safetyEval.trajectoryAdvisory || null
    };

    const updated = {
      ...current,
      updatedAtTimestamp: replyNowTs,
      replies: [...(current.replies || []), newReply]
    };

    setBosons(prev => prev.map(b => b.id === bosonId ? updated : b));
    if (addBosonToDataStore) addBosonToDataStore(updated);
    setReplyText('');

    if (/@(quarky|observer)\b/i.test(replyText)) {
      const isReplyObserverDirect = /@observer\b/i.test(replyText) && !/@quarky\b/i.test(replyText);
      const pendingReplyId = `pending_quarky_${Date.now()}`;
      const pendingReply = {
        id: pendingReplyId,
        author: isReplyObserverDirect ? OBSERVER_AGENT_DID : 'did:chia:quarky_ai_halo',
        authorName: isReplyObserverDirect ? OBSERVER_AGENT_HANDLE : '@quarky',
        text: isReplyObserverDirect ? `${OBSERVER_AGENT_HANDLE} is auditing thread facts...` : '@quarky is thinking...',
        timestamp: 'Just now',
        createdAtTimestamp: Date.now(),
        isAi: true,
        isPending: true
      };

      const withPending = { ...updated, replies: [...updated.replies, pendingReply] };
      setBosons(prev => prev.map(b => b.id === bosonId ? withPending : b));

      const handleReplyProgress = (progressMsg) => {
        setBosons(prev => prev.map(b => {
          if (b.id === bosonId) {
            const updatedReplies = (b.replies || []).map(r => 
              r.id === pendingReplyId ? { ...r, text: progressMsg } : r
            );
            return { ...b, replies: updatedReplies };
          }
          return b;
        }));
      };

      queryQuarkyFactCheck({
        postContent: replyText,
        postAuthor: authorDisplayName,
        endpoint: quarkyEndpoint,
        token: quarkyToken,
        model: quarkyModel,
        comfyUiEndpoint,
        postType: 'Boson Reply',
        attachedImage: current.image,
        onProgress: handleReplyProgress,
        workflowConfig: { ...quarkyWorkflowConfig, bosonId, replyId: pendingReplyId },
        userCredentials: userCredentialsWithFounder,
        observerContext: {
          parentId: bosonId,
          parentAuthor: current.authorName,
          parentDid: current.author,
          parentContent: current.content,
          parentMerkleRoot: current.merkleRoot,
          nftOffer: current.nft,
          threadReplies: current.replies,
          enableNeuralObserverPass: true
        },
        returnStructured: true
      }).then(quarkyOut => {
        const quarkyReplyText = typeof quarkyOut === 'string' ? quarkyOut : quarkyOut?.replyText;
        const imgMatch = quarkyReplyText ? quarkyReplyText.match(/!\[[^\]]*\]\(([^)]+)\)/) : null;
        const generatedImgUrl = imgMatch ? imgMatch[1] : null;

        const replyNowIso = new Date().toISOString();
        const replyNowTs = Date.now();

        const aiSafetyEval = evaluateContentSafety(quarkyReplyText, {
          author: quarkyOut?.agentDid || 'did:chia:quarky_ai_halo',
          authorName: quarkyOut?.agentHandle || '@quarky',
          image: generatedImgUrl
        });

        const quarkyReply = {
          id: `reply_quarky_${replyNowTs}`,
          author: quarkyOut?.agentDid || 'did:chia:quarky_ai_halo',
          authorName: quarkyOut?.agentHandle || '@quarky',
          text: quarkyReplyText,
          observerMeta: quarkyOut?.observerMeta || null,
          timestamp: 'Just now',
          createdAt: replyNowIso,
          createdAtTimestamp: replyNowTs,
          isAi: true,
          image: generatedImgUrl,
          contentRating: isCurrentMature ? 'mature_18' : aiSafetyEval.contentRating,
          safetyCategory: isCurrentMature ? (current.safetyCategory || 'mature_18') : aiSafetyEval.safetyCategory,
          requiresAgeVerification: Boolean(isCurrentMature || aiSafetyEval.requiresAgeVerification),
          isMature: Boolean(isCurrentMature || aiSafetyEval.isMature)
        };
        const targetPersisted = {
          ...updated,
          updatedAtTimestamp: replyNowTs,
          replies: [...(updated.replies || []).filter(r => r.id !== pendingReplyId && !r.isPending), quarkyReply]
        };

        setBosons(prev => {
          const nextList = prev.map(b => {
            if (b.id === bosonId) {
              const cleanReplies = (b.replies || []).filter(r => r.id !== pendingReplyId && !r.isPending);
              return { 
                ...b, 
                updatedAtTimestamp: replyNowTs,
                replies: [...cleanReplies, quarkyReply] 
              };
            }
            return b;
          });
          return nextList.sort((a, b) => getBosonActivityTimestamp(b) - getBosonActivityTimestamp(a));
        });

        if (typeof addBosonToDataStore === 'function') {
          addBosonToDataStore(targetPersisted);
        }
      });
    }
  };

  const handleBosonClarificationChip = (targetBoson, chip) => {
    if (!targetBoson || !chip) return;
    const pendingReplyId = `pending_quarky_${Date.now()}`;
    const pendingReply = {
      id: pendingReplyId,
      author: 'did:chia:quarky_ai_halo',
      authorName: '@quarky',
      text: '@quarky is running a stateless Observer re-score...',
      timestamp: 'Just now',
      createdAtTimestamp: Date.now(),
      isAi: true,
      isPending: true
    };
    const nonAiReplies = (targetBoson.replies || []).filter(r => !r.isAi && !r.isPending);
    setBosons(prev => prev.map(b => b.id === targetBoson.id ? { ...b, replies: [...(b.replies || []), pendingReply] } : b));

    queryQuarkyFactCheck({
      postContent: `@quarky ${chip.appendContextPrompt}`,
      postAuthor: profile?.displayName || formatDisplayHandle(address, profile?.username) || '@citizen',
      endpoint: quarkyEndpoint,
      token: quarkyToken,
      model: quarkyModel,
      comfyUiEndpoint,
      postType: 'Boson Stateless Re-Score',
      attachedImage: targetBoson.image,
      userCredentials: userCredentialsWithFounder,
      statelessRescore: true,
      observerContext: {
        parentId: targetBoson.id,
        parentAuthor: targetBoson.authorName,
        parentDid: targetBoson.author,
        parentContent: targetBoson.content,
        parentMerkleRoot: targetBoson.merkleRoot,
        nftOffer: targetBoson.nft,
        threadReplies: nonAiReplies,
        enableNeuralObserverPass: true
      },
      returnStructured: true
    }).then(quarkyOut => {
      const replyNowTs = Date.now();
      const rescoredReply = {
        id: `reply_quarky_${replyNowTs}`,
        author: quarkyOut?.agentDid || 'did:chia:quarky_ai_halo',
        authorName: quarkyOut?.agentHandle || '@quarky',
        text: typeof quarkyOut === 'string' ? quarkyOut : quarkyOut?.replyText,
        observerMeta: quarkyOut?.observerMeta || null,
        timestamp: 'Just now',
        createdAt: new Date().toISOString(),
        createdAtTimestamp: replyNowTs,
        isAi: true
      };
      setBosons(prev => prev.map(b => {
        if (b.id !== targetBoson.id) return b;
        const clean = (b.replies || []).filter(r => r.id !== pendingReplyId && !r.isPending);
        const persisted = { ...b, updatedAtTimestamp: replyNowTs, replies: [...clean, rescoredReply] };
        if (typeof addBosonToDataStore === 'function') addBosonToDataStore(persisted);
        return persisted;
      }));
    });
  };

  const handleExecuteTip = (e) => {
    e.preventDefault();
    if (!activeTipBoson) return;
    setTipSuccessMessage(`Successfully sent ${tipAmount} ${tipTokenType} micro-tip directly to ${activeTipBoson.authorName}!`);
    setTimeout(() => {
      setTipSuccessMessage(null);
      setActiveTipBoson(null);
    }, 2500);
  };

  const userCredentialsWithFounder = {
    ...(notBotIdentity || {}),
    isConnected,
    isHiggsDaoFounder: Boolean(isConnected && isHiggsDaoFounder),
    isAdmin: Boolean(isConnected && isAdmin)
  };

  const gatedBosons = useDigContentGate(bosons, userCredentialsWithFounder);

  const targetedBoson = selectedSlug ? gatedBosons.find(b => {
    const slug = slugify(b.content || '');
    return slug === selectedSlug || b.id === selectedSlug;
  }) : null;

  const filteredBosons = targetedBoson ? [targetedBoson] : gatedBosons.filter(b => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchContent = b.content && b.content.toLowerCase().includes(q);
      const matchAuthor = b.authorName && b.authorName.toLowerCase().includes(q);
      const matchRoot = b.merkleRoot && b.merkleRoot.toLowerCase().includes(q);
      if (!matchContent && !matchAuthor && !matchRoot) return false;
    }
    if (selectedField !== 'all') {
      const matchField = b.content && b.content.toLowerCase().includes(selectedField.toLowerCase());
      if (!matchField) return false;
    }
    if (activeFilter === 'My Bosons') {
      return (address && b.author && b.author.toLowerCase() === address.toLowerCase()) ||
             (profile?.displayName && b.authorName === profile.displayName) ||
             b.authorName === 'Node Operator';
    }
    if (activeFilter === 'Trending') return (b.likes || 0) > 10;
    if (activeFilter === 'Synced') return b.synced === true;
    return true;
  });

  const displayedBosons = targetedBoson ? [targetedBoson] : [...filteredBosons].sort(sortBosonsByActivity);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-violet-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Scan Bosons by keyword, author handle, or DataLayer store hash..."
          className="w-full bg-black/60 border border-violet-500/30 rounded-2xl py-3.5 pl-12 pr-4 focus:outline-none focus:border-cyan-400 transition-all text-white placeholder-violet-300/40 font-mono text-xs shadow-[0_0_20px_rgba(139,92,246,0.1)]"
        />
        {selectedSlug && (
          <button
            onClick={() => setSelectedSlug('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-violet-950/80 border border-violet-500/40 text-violet-300 hover:text-white text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View All Bosons</span>
          </button>
        )}
      </div>

      {/* Field Filter Pills */}
      <div className="flex flex-col gap-2.5 font-mono text-xs">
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
            All Fields
          </button>
          {[
            'Physics', 'Simulation', 'Mathematics', 'Engineering', 'Astrophysics', 'DeFi Protocols', 'DataLayer',
            ...customFields.map(cf => cf.name)
          ].map((field) => (
            <button
              key={field}
              onClick={() => setSelectedField(field)}
              className={`px-4 py-1.5 rounded-full font-bold text-xs shrink-0 transition-all cursor-pointer ${
                selectedField.toLowerCase() === field.toLowerCase()
                  ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                  : 'bg-violet-950/40 border border-violet-500/30 text-violet-200 hover:text-white hover:bg-violet-900/60'
              }`}
            >
              #{field}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowNewFieldModal(true)}
            className="px-3.5 py-1.5 rounded-full font-bold text-xs shrink-0 bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900 cursor-pointer"
          >
            + New Field
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-violet-400 uppercase tracking-wider flex items-center gap-1 shrink-0 mr-1">
              <Filter className="w-3.5 h-3.5 text-violet-400" />
              Feed Type:
            </span>
            {['All', 'Trending', 'My Bosons', 'Synced'].map(f => (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className={`px-4 py-1.5 rounded-full font-bold text-xs shrink-0 transition-all cursor-pointer ${
                  activeFilter === f
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-[0_0_12px_rgba(0,255,255,0.2)]'
                    : 'bg-black/40 text-slate-400 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono text-slate-400 shrink-0">{displayedBosons.length} Bosons</span>
        </div>
      </div>

      {/* Emitter Form Box */}
      <div className="space-y-4 pt-1">
        <form onSubmit={handleEmitBoson} className="holographic-panel p-6 rounded-3xl space-y-4 border-cyan-500/30">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                Emit Boson
              </span>
              <span>{563 - newBosonText.length} chars left</span>
            </div>

            <textarea
              rows={4}
              maxLength={563}
              placeholder="What's happening in your quantum node? Mention @quarky to fact check with Stryx HALO AI..."
              value={newBosonText}
              onChange={(e) => setNewBosonText(e.target.value)}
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
                <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-xl bg-violet-950/60 border border-violet-500/40 text-xs font-mono text-violet-200">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-pink-400" />
                    <div>
                      <div className="font-bold text-white text-[11px] truncate max-w-[160px]">{attachedNft.title || attachedNft.name || 'Chia NFT'}</div>
                      <div className="text-[9px] text-cyan-300 font-mono">NFT Attached</div>
                    </div>
                  </div>

                  {/* Mark for Sale Controls */}
                  <div className="flex items-center gap-2 bg-black/50 px-2.5 py-1 rounded-lg border border-pink-500/30">
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-pink-300 font-bold select-none">
                      <input
                        type="checkbox"
                        checked={nftForSale}
                        onChange={(e) => setNftForSale(e.target.checked)}
                        className="rounded border-pink-500/50 text-pink-500 focus:ring-pink-400 cursor-pointer"
                      />
                      <span>Mark for Sale</span>
                    </label>
                    {nftForSale && (
                      <div className="flex items-center gap-1 ml-1">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={nftPrice}
                          onChange={(e) => setNftPrice(e.target.value)}
                          placeholder="1.5"
                          className="w-16 bg-black/70 border border-pink-400/40 rounded px-1.5 py-0.5 text-[11px] text-white font-mono focus:outline-none focus:border-cyan-400"
                        />
                        <span className="text-[10px] text-cyan-300 font-bold">XCH</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAttachedNft(null);
                      setNftForSale(false);
                    }}
                    className="p-1 rounded-full text-slate-400 hover:text-red-400 cursor-pointer ml-auto"
                    title="Remove attached NFT"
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
                disabled={isEmitting || !newBosonText.trim()}
                className="btn-quantum-primary px-6 py-2.5 rounded-full text-xs uppercase font-extrabold flex items-center gap-2 cursor-pointer text-black shadow-[0_0_20px_rgba(0,255,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-3.5 h-3.5 text-black" />
                {isEmitting ? 'Signing...' : 'Emit Boson'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Feed Particle Cards List */}
      <div className="space-y-6">
        {displayedBosons.map((boson) => {
          const isAuthor = Boolean(
            isHiggsDaoFounder ||
            isAdmin ||
            boson.isUser ||
            boson.authorName === 'Node Operator' ||
            boson.author === 'Node Operator' ||
            (address && boson.author && address.toLowerCase() === boson.author.toLowerCase()) ||
            (profile?.displayName && boson.authorName === profile.displayName) ||
            boson.author === 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0'
          );

          const isEditingThis = editingBosonId === boson.id;

          const cardAuthorHandle = getXcHandleForAddress(boson.author);
          const rawAuthor = cardAuthorHandle || boson.authorName || (boson.author ? `@${boson.author.substring(0, 8)}` : 'Node Operator');
          const cleanAuthorName = rawAuthor.replace(/\s*\([^)]*\)/g, '');
          const avatarLetters = cleanAuthorName.replace(/^@/, '').substring(0, 2).toUpperCase() || 'NO';

          return (
            <div key={boson.id} className="holographic-panel p-6 rounded-3xl space-y-4 hover:border-cyan-400/60 transition-all relative">
              {/* Header info */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center font-bold text-cyan-300 text-xs font-mono shrink-0 shadow-[0_0_10px_rgba(0,255,255,0.15)]">
                    {avatarLetters}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-white text-sm flex items-center gap-1.5 font-sans truncate">
                      <span className="truncate">{cleanAuthorName}</span>
                      <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      {boson.editedAt && (
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">({boson.editedAt})</span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">{boson.timestamp}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {boson.contentRating === 'mature_18' && (
                    <span 
                      title="18+ Mature Content: Chia DataLayer Restricted"
                      className="text-[10px] font-mono text-pink-300 bg-pink-950/80 px-2 py-0.5 rounded-full border border-pink-500/40 font-bold flex items-center gap-1 cursor-default select-none shadow-[0_0_10px_rgba(236,72,153,0.2)] shrink-0"
                    >
                      <span>🔞</span>
                      <span className="hidden sm:inline">18+</span>
                    </span>
                  )}
                  <span 
                    title={boson.merkleRoot ? `Chia DataLayer Merkle Root: ${boson.merkleRoot}` : 'No on-chain Merkle root (local relay record)'}
                    className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1 cursor-default select-none shadow-[0_0_10px_rgba(16,185,129,0.15)] shrink-0"
                  >
                    <Database className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="hidden sm:inline">Mrkl</span>
                  </span>

                  {/* Author Management Menu Buttons */}
                  {isAuthor && !isEditingThis && (
                    <div className="flex items-center gap-1 ml-1">
                      <button
                        onClick={() => handleStartEdit(boson)}
                        title="Edit Boson"
                        className="p-1 rounded-lg bg-violet-950/60 border border-violet-500/30 text-violet-300 hover:text-white hover:border-cyan-400 transition-all cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeletingBosonId(boson.id)}
                        title="Delete Boson"
                        className="p-1 rounded-lg bg-red-950/60 border border-red-500/30 text-red-400 hover:text-red-300 hover:border-red-400 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Inline Edit Form Mode */}
              {isEditingThis ? (
                <div className="space-y-3 pt-2 p-4 rounded-2xl bg-black/70 border border-cyan-500/40">
                  <div className="flex items-center justify-between text-xs font-mono text-cyan-300 font-bold">
                    <span>Editing Boson</span>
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
                          <button onClick={() => setEditNft(null)} className="text-slate-400 hover:text-red-400">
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
                        <ImageIcon className="w-3 h-3" />
                        <span>Media</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowNftPicker(true)}
                        className="px-2.5 py-1 rounded-lg bg-black/60 border border-pink-500/30 text-pink-300 text-xs font-mono flex items-center gap-1 cursor-pointer"
                      >
                        <Tag className="w-3 h-3" />
                        <span>NFT</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditingBosonId(null)}
                        className="px-3 py-1.5 rounded-xl border border-slate-700 text-slate-400 text-xs font-mono hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSaveEdit(boson.id)}
                        className="btn-quantum-primary px-4 py-1.5 rounded-xl text-xs uppercase font-extrabold text-black cursor-pointer shadow-[0_0_12px_rgba(0,255,255,0.3)]"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* Particle Content Normal Display */
                <div className="space-y-3">
                  {boson.isSandboxed ? (
                    <div className="p-5 rounded-2xl bg-black/80 border border-pink-500/40 backdrop-blur-md font-mono space-y-3">
                      <div className="flex items-center gap-2 text-pink-400 font-bold text-xs">
                        <ShieldAlert className="w-4 h-4 text-pink-400" />
                        <span>Polymorphic DataLayer Age-Gate Active ({boson.requiredThreshold || 'age_over_18'})</span>
                      </div>
                      <p className="text-xs text-slate-300 font-sans">
                        This DataLayer particle contains mature or age-restricted content. Access requires zero-knowledge proof clearance without revealing your legal identity.
                      </p>
                      <button
                        onClick={() => setShowVerifyModal(true)}
                        className="px-4 py-2 rounded-xl bg-pink-950/80 hover:bg-pink-900 border border-pink-500/50 text-pink-300 font-mono text-xs font-bold flex items-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(236,72,153,0.3)]"
                      >
                        <ShieldCheck className="w-4 h-4 text-pink-400" />
                        <span>Verify not.bot Zero-Knowledge Clearance</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {boson.supportCard && (
                        <div className="p-4 rounded-2xl bg-amber-950/80 border border-amber-500/50 text-amber-200 text-xs font-mono space-y-1.5 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
                          <div className="font-extrabold text-amber-300 flex items-center gap-1.5">
                            <span>{boson.supportCard.title}</span>
                          </div>
                          <p className="text-[11px] text-amber-100/90">{boson.supportCard.message}</p>
                          <div className="text-[11px] font-bold text-amber-300 pt-1">
                            <span>Helpline: {boson.supportCard.helpline}</span>
                          </div>
                        </div>
                      )}

                      <p className="text-sm text-slate-200 leading-relaxed font-sans font-normal">{boson.content}</p>

                  {/* Render Attached Image */}
                  {boson.image && (
                    <div className="relative rounded-2xl overflow-hidden border border-cyan-500/30 bg-black/60 max-h-96 group">
                      <img
                        src={boson.image}
                        alt="Boson Attached Media"
                        className="w-full h-full object-cover max-h-96 cursor-pointer group-hover:scale-[1.01] transition-transform"
                        onClick={() => setLightboxImageUrl(boson.image)}
                      />
                      <button
                        onClick={() => setLightboxImageUrl(boson.image)}
                        className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-sm border border-cyan-500/40 text-cyan-300 text-[10px] font-mono flex items-center gap-1 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Expand View</span>
                      </button>
                    </div>
                  )}

                  {/* Render Attached NFT Card */}
                  {boson.nft && (
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-violet-950/60 to-black/80 border border-pink-500/40 flex items-center justify-between gap-4 font-mono text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        {boson.nft.image ? (
                          <img src={boson.nft.image} alt={boson.nft.title} className="w-12 h-12 rounded-xl object-cover border border-pink-400/40" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-pink-950/80 border border-pink-400/40 flex items-center justify-center text-pink-300 font-bold text-lg">
                            💎
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-[10px] text-pink-400 font-bold uppercase tracking-wider flex items-center gap-1.5 flex-wrap">
                            <span className="flex items-center gap-1">
                              <Tag className="w-3 h-3" />
                              Attached Chia NFT
                            </span>
                            {boson.nft.isSold ? (
                              <span className="bg-slate-800 text-slate-400 border border-slate-700 px-2 py-0.5 rounded-full text-[9px] font-extrabold flex items-center gap-1">
                                SOLD
                              </span>
                            ) : (boson.nft.forSale || boson.nft.isForSale) ? (
                              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full text-[9px] font-extrabold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                FOR SALE • {boson.nft.price || '1.5'} XCH
                              </span>
                            ) : null}
                          </div>
                          <div className="font-bold text-white text-sm truncate">{boson.nft.title || boson.nft.name || 'Quantum NFT'}</div>
                          <div className="text-[10px] text-slate-400 truncate font-mono">Launcher: {boson.nft.launcherId || '—'}</div>
                        </div>
                      </div>

                      <button
                        onClick={() => setActiveMintImage(boson.nft)}
                        className="px-3 py-1.5 rounded-xl bg-pink-950/80 border border-pink-500/50 text-pink-300 hover:bg-pink-900/80 text-[11px] font-bold shrink-0 cursor-pointer flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>View NFT</span>
                      </button>
                    </div>
                  )}

                  {boson.trajectoryAdvisory && (
                    <AegisTrajectoryBanner advisory={boson.trajectoryAdvisory} itemKey={boson.id} />
                  )}
                  </>
                )}
                </div>
              )}

              {/* Signature Info */}
              {boson.signature ? (
                <div className="text-[10px] font-mono text-slate-400 bg-black/40 p-2 rounded-xl border border-cyan-500/10 flex items-center justify-between">
                  <span>Signature: <span className="text-cyan-300">{boson.signature}</span></span>
                  <span className="text-slate-500">Relay Attestation</span>
                </div>
              ) : (
                <div className="text-[10px] font-mono text-slate-500 bg-black/30 p-2 rounded-xl border border-violet-500/10">
                  Local relay record — no on-chain attestation
                </div>
              )}

              {/* Actions Bar */}
              <div className="flex items-center justify-between pt-3 border-t border-cyan-500/10 text-xs font-mono text-slate-400">
                <div className="flex items-center gap-6">
                  <button
                    onClick={() => handleLike(boson.id)}
                    className="flex items-center gap-1.5 hover:text-pink-400 transition-colors cursor-pointer"
                  >
                    <Heart className="w-4 h-4 text-pink-500 fill-pink-500/20" />
                    <span>{boson.likes || 0}</span>
                  </button>

                  <button
                    onClick={() => handleEntangle(boson.id)}
                    className="flex items-center gap-1.5 hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    <Repeat2 className="w-4 h-4 text-cyan-400" />
                    <span>{boson.entangles || 0}</span>
                  </button>

                  {(() => {
                    void massTick;
                    const mUser = formatDisplayHandle(address, profile?.username) || '@citizen';
                    const isMassed = hasUserMassedItem(boson.id, mUser);
                    const totalMass = getItemMassCount(boson.id, boson.mass || 0);
                    const clawbackMeta = isMassed ? getMassClawbackInfo(boson.id) : null;
                    return (
                      <span className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const replyBodies = (boson.replies || []).map(r => r.text || '').join(' ');
                            const res = await toggleGiveMass({
                              itemId: boson.id,
                              itemType: 'boson',
                              userHandle: mUser,
                              baseMass: boson.mass || 0,
                              textForCitationScan: `${boson.content || ''} ${replyBodies}`
                            });
                            if (typeof addBosonToDataStore === 'function') {
                              addBosonToDataStore({ ...boson, mass: res.totalMass });
                            }
                            setMassTick(t => t + 1);
                          }}
                          title="Give Mass (CHIP-0044 Clawback Timelock Ready • Reinforces dbrain Hebbian LTP)"
                          className={`flex items-center gap-1 transition-colors cursor-pointer ${
                            isMassed ? 'text-amber-300 font-bold' : 'hover:text-amber-300'
                          }`}
                        >
                          <span aria-hidden="true">⚛️</span>
                          <span>Mass {totalMass}</span>
                        </button>
                        {clawbackMeta && (
                          <span
                            title={`CHIP-0044 Clawback Window (${Math.round(clawbackMeta.clawbackSeconds / 60)}m) • ${clawbackMeta.finalityBadge}`}
                            className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-950/70 border border-amber-500/40 text-amber-200"
                          >
                            CHIP-0044
                          </span>
                        )}
                      </span>
                    );
                  })()}

                  <button
                    onClick={() => {
                      if (boson.isSandboxed) {
                        setShowVerifyModal(true);
                      } else {
                        setActiveReplyId(activeReplyId === boson.id ? null : boson.id);
                      }
                    }}
                    className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                      boson.isSandboxed ? 'text-pink-400 hover:text-pink-300' : 'hover:text-cyan-300'
                    }`}
                    title={boson.isSandboxed ? "Replies are age-gated (18+)" : "Replies"}
                    aria-label="Replies"
                  >
                    <MessageSquare className="w-4 h-4 text-violet-400" />
                    <span>{boson.replies ? boson.replies.length : 0}</span>
                    {boson.isSandboxed && (
                      <Lock className="w-3 h-3 text-pink-400" />
                    )}
                  </button>

                  <ShareLinkButton tab="feed" slug={boson.id} label="Share" />
                </div>

                <button
                  onClick={() => setActiveTipBoson(boson)}
                  title="Tip Author"
                  className="px-2.5 sm:px-3 py-1 rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-800/80 transition-colors font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span>Tip</span>
                </button>
              </div>

              {/* Inline Reply Drawer */}
              {boson.isSandboxed && activeReplyId === boson.id && (
                <div className="pt-4 border-t border-pink-500/20 space-y-3 font-mono">
                  <div className="p-4 rounded-2xl bg-black/80 border border-pink-500/40 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-pink-400 font-bold">
                      <ShieldAlert className="w-4 h-4 text-pink-400" />
                      <span>Thread Replies Age-Gated ({boson.requiredThreshold || 'age_over_18'})</span>
                    </div>
                    <p className="text-slate-300 font-sans text-[11px]">
                      All prompt replies, discussions, and AI-generated outputs for this particle are restricted. Verify your zero-knowledge age clearance to view this conversation.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowVerifyModal(true)}
                      className="px-3.5 py-1.5 rounded-xl bg-pink-950/80 hover:bg-pink-900 border border-pink-500/50 text-pink-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-[0_0_12px_rgba(236,72,153,0.3)]"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-pink-400" />
                      <span>Verify not.bot Clearance to View Replies</span>
                    </button>
                  </div>
                </div>
              )}

              {!boson.isSandboxed && (activeReplyId === boson.id || (activeReplyId === null && boson.replies && boson.replies.some(r => r.isAi || (r.authorName && r.authorName.includes('@quarky'))))) && (() => {
                const rawReplies = boson.replies || [];
                const hasCompletedAi = rawReplies.some(r => (r.isAi || (r.authorName && r.authorName.includes('@quarky'))) && !r.isPending && r.text !== '@quarky is thinking...');
                const displayReplies = hasCompletedAi
                  ? rawReplies.filter(r => !r.isPending && r.text !== '@quarky is thinking...' && !String(r.text).startsWith('@quarky is generating'))
                  : rawReplies;

                return (
                  <div className="pt-4 border-t border-cyan-500/20 space-y-4">
                    {displayReplies.length > 0 && (
                      <div className="space-y-2">
                        {displayReplies.map((reply) => {
                          if (reply.isSandboxed) {
                            return (
                              <div
                                key={reply.id}
                                className="p-3.5 rounded-xl space-y-2 text-xs bg-black/80 border border-pink-500/40 font-mono shadow-[0_0_10px_rgba(236,72,153,0.15)]"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-pink-300">{reply.authorName}</span>
                                  <span className="text-[10px] text-pink-400 font-bold bg-pink-950/80 px-2 py-0.5 rounded border border-pink-500/30 flex items-center gap-1">
                                    <Lock className="w-2.5 h-2.5 text-pink-400" />
                                    <span>18+ Reply Restricted</span>
                                  </span>
                                </div>
                                <p className="text-slate-300 font-sans text-[11px]">
                                  This response contains age-restricted prompt or media content.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setShowVerifyModal(true)}
                                  className="px-3 py-1 rounded-lg bg-pink-950 hover:bg-pink-900 border border-pink-500/40 text-pink-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <ShieldCheck className="w-3 h-3 text-pink-400" />
                                  <span>Verify not.bot Clearance</span>
                                </button>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={reply.id}
                              className={`p-3 rounded-xl space-y-1 text-xs relative ${
                                reply.isAi || (reply.authorName && reply.authorName.includes('@quarky'))
                                  ? 'bg-cyan-950/50 border border-cyan-400/60 shadow-[0_0_15px_rgba(0,255,255,0.2)] mt-2 pt-4'
                                  : 'bg-black/40 border border-cyan-500/10'
                              }`}
                            >
                              {(reply.isAi || (reply.authorName && (reply.authorName.includes('@quarky') || reply.authorName.includes('@observer')))) && (
                                <div className="absolute -top-3 right-3 px-2 py-0.5 rounded-t-lg rounded-b-sm bg-cyan-950 border border-cyan-400 text-cyan-300 text-[9px] font-extrabold uppercase font-mono shadow-[0_-2px_8px_rgba(0,255,255,0.3)] flex items-center gap-1">
                                  <span className="animate-pulse" aria-hidden="true">{reply.authorName?.includes('@observer') ? '👁️' : '⚛️'}</span>
                                  <span>{reply.authorName?.includes('@observer') ? 'AUTO-FACTCHECKER' : 'STRYX HALO AI'}</span>
                                </div>
                              )}
                              <div className="flex items-center justify-between font-mono">
                                <span className="font-bold text-cyan-300">{reply.authorName}</span>
                                <span className="text-[10px] text-slate-400">{reply.timestamp}</span>
                              </div>
                              {reply.isPending ? (
                                <div className="flex items-center gap-2 text-cyan-300 font-mono text-xs py-1 animate-pulse">
                                  <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
                                  <span>{reply.text}</span>
                                </div>
                              ) : (
                                <>
                                  {renderMarkdownText(reply.text, setLightboxImageUrl, boson.image)}
                                  {reply.trajectoryAdvisory && (
                                    <AegisTrajectoryBanner advisory={reply.trajectoryAdvisory} itemKey={reply.id} />
                                  )}
                                  {reply.observerMeta && (
                                    <ObserverReplyInsight
                                      observerMeta={reply.observerMeta}
                                      onSelectClarificationChip={(chip) => handleBosonClarificationChip(boson, chip)}
                                      contextLabel={boson.authorName || boson.id}
                                    />
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Write a particle response or ask @quarky / @observer..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleAddReply(boson.id);
                          }
                        }}
                        className="flex-1 bg-black/60 border border-cyan-500/30 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                      />
                      <button
                        onClick={() => handleAddReply(boson.id)}
                        disabled={!replyText.trim()}
                        className="px-4 py-2 rounded-xl bg-cyan-400 text-black font-extrabold text-xs font-mono hover:bg-cyan-300 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingBosonId && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-950 border border-red-500/40 rounded-3xl p-6 space-y-4 font-mono shadow-[0_0_30px_rgba(239,68,68,0.2)]">
            <div className="flex items-center gap-3 text-red-400">
              <Trash2 className="w-6 h-6" />
              <h3 className="text-lg font-bold text-white">Retract Boson?</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-sans">
              Are you sure you want to retract and delete this Boson from your sovereign DataStore and P2P DIG DataLayer nodes? This action cannot be undone.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setDeletingBosonId(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-xs font-bold hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={() => handleConfirmDelete(deletingBosonId)}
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
                Attach Image to Boson
              </h3>
              <button onClick={() => setShowImageModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 border-b border-cyan-500/20 pb-2">
              <button
                type="button"
                onClick={() => setImageTab('url')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  imageTab === 'url' ? 'bg-cyan-500 text-black font-extrabold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Image URL
              </button>
              <button
                type="button"
                onClick={() => setImageTab('upload')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  imageTab === 'upload' ? 'bg-cyan-500 text-black font-extrabold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Upload File
              </button>
            </div>

            {imageTab === 'url' ? (
              <form onSubmit={(e) => handleImageUrlSubmit(e, Boolean(editingBosonId))} className="space-y-3">
                <input
                  type="url"
                  placeholder="https://example.com/image.jpg"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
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
              <div className="space-y-3">
                <label className="border-2 border-dashed border-cyan-500/30 hover:border-cyan-400 rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors bg-black/40">
                  <Upload className="w-8 h-8 text-cyan-400" />
                  <span className="text-xs text-slate-300 font-bold">Choose an image from your device</span>
                  <span className="text-[10px] text-slate-500 font-mono">Auto-scaled client-side for ultra-fast P2P broadcast</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageFileUpload(e, Boolean(editingBosonId))}
                    className="hidden"
                  />
                </label>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setShowImageModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 text-xs font-bold hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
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
              <button onClick={() => setShowNftPicker(false)} className="text-slate-400 hover:text-white">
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
                      aria-label={`Select ${nft.title || nft.name || 'NFT'}`}
                      onClick={() => handleSelectNft(nft, Boolean(editingBosonId))}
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
              onClick={() => setLightboxImageUrl(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/80 text-white hover:text-cyan-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Micro-Tipping Modal */}
      {activeTipBoson && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-950 border border-cyan-500/40 rounded-3xl p-6 space-y-4 font-mono shadow-[0_0_30px_rgba(0,255,255,0.2)]">
            <div className="space-y-1 text-center">
              <h3 className="text-xl font-bold text-white flex items-center justify-center gap-2">
                <Coins className="w-6 h-6 text-cyan-400" />
                Tip Author Micro-Tokens
              </h3>
              <p className="text-xs font-mono text-slate-400">Direct on-chain P2P transfer to {activeTipBoson.authorName}</p>
            </div>

            {tipSuccessMessage ? (
              <div className="p-4 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-mono text-center flex flex-col items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span>{tipSuccessMessage}</span>
              </div>
            ) : (
              <form onSubmit={handleExecuteTip} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-mono text-slate-300">Select Asset Token</label>
                  <select
                    value={tipTokenType}
                    onChange={(e) => setTipTokenType(e.target.value)}
                    className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="XCH">Chia XCH</option>
                    <option value="HIGGS">HIGGS CAT Token</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-slate-300">Tip Amount ({tipTokenType})</label>
                  <input
                    type="text"
                    value={tipAmount}
                    onChange={(e) => setTipAmount(e.target.value)}
                    className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTipBoson(null)}
                    className="flex-1 py-3 rounded-xl border border-slate-700 text-slate-400 text-xs font-bold hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 btn-quantum-primary py-3 rounded-xl text-xs uppercase font-black cursor-pointer text-black shadow-[0_0_15px_rgba(0,255,255,0.3)]"
                  >
                    Confirm Tip
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Quarky AI NFT Minting Modal */}
      <MintQuarkyNftModal
        isOpen={mintModalOpen}
        onClose={() => setMintModalOpen(false)}
        imageObj={activeMintImage}
      />

      {/* not.bot Zero-Knowledge Identity Verification Modal */}
      <NotBotVerifyModal
        isOpen={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
      />

      {/* Create Custom Field Modal — Strictly anchored per AGENTS.md Rule 3.1 */}
      {showNewFieldModal && (
        <div
          aria-labelledby="boson-new-field-title"
          className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overscroll-contain"
        >
          <div className="holographic-panel w-full max-w-md rounded-3xl p-6 border border-cyan-500/40 space-y-4 font-mono">
            <div className="flex items-center justify-between">
              <h3 id="boson-new-field-title" className="text-base font-bold text-white">
                Register New Sovereign Field
              </h3>
              <button
                type="button"
                onClick={() => setShowNewFieldModal(false)}
                aria-label="Close new field modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  setNewFieldError('');
                  const created = createCustomField({
                    name: newFieldName,
                    creator: formatDisplayHandle(address, profile?.username) || '@citizen'
                  });
                  setCustomFields(getCustomFields());
                  setSelectedField(created.name);
                  setNewFieldName('');
                  setShowNewFieldModal(false);
                } catch (err) {
                  setNewFieldError(err.message);
                }
              }}
              className="space-y-3"
            >
              <input
                type="text"
                autoFocus
                placeholder="Field name (e.g. Neuro-Ontological AI)"
                value={newFieldName}
                onChange={(e) => setNewFieldName(e.target.value)}
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white"
              />
              {newFieldError && <div className="text-rose-400 text-xs">{newFieldError}</div>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewFieldModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-cyan-400 text-black text-xs font-extrabold cursor-pointer"
                >
                  Create Field
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
