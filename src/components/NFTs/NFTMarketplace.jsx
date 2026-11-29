import { useState, useEffect, useRef, useMemo } from 'react';
import { Shield, ArrowUpRight, CheckCircle2, Copy, Sparkles, RefreshCw, Search, Tag, Star, ArrowLeft, BarChart, ShieldCheck, History, Layers, Check, X, Download } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { parseChiaOffer, inspectChiaOfferOnChain } from '../../services/chiaOfferService';
import { mergeNftLists } from '../../services/digStorageService';
import { getExplorerUrl, estimateDynamicChiaFee } from '../../services/chiaRpcService';
import { QRCodeSVG } from 'qrcode.react';
import QRCode from 'qrcode';
import { slugify, buildHashRoute, formatMerkleRoot } from '../../utils/urlUtils';
import {
  getNftCollections,
  createNftCollection,
  getNftBids,
  placeNftBid,
  burnNftItem,
  getBurnedNftIds
} from '../../services/web2ParityService';
import {
  LIQUIDISH_VERSION,
  LIQUIDISH_ASSET_CLASSES,
  getLiquidishOrderbook,
  getAntibodyUnderwritingStakes,
  stakeAntibodyUnderwritingBond,
  computeLiquidishRoyaltyWaterfall
} from '../../services/cognitiveEcosystemService';

export default function NFTMarketplace({ initialTab = 'offers', initialSlug = '' }) {
  const { isConnected, dataStores, executeOffer, connectWallet, activeNetwork, isChiaWalletInstalled } = useWallet();
  
  const [activeTab] = useState(initialTab); // 'offers' | 'create' | 'import'
  const [activeView, setActiveView] = useState('list'); // 'list' | 'detail'
  const [selectedNft, setSelectedNft] = useState(null);

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedField, setSelectedField] = useState('all');
  const [selectedAssetCategory, setSelectedAssetCategory] = useState('all'); // 'all' | 'nfts' | 'datastores'
  const [selectedStatus, setSelectedStatus] = useState('all'); // 'all' | 'buy_now' | 'auctions'


  // Import / Accept Offer State
  const [inputOfferStr, setInputOfferStr] = useState('');
  const [parsedOfferInfo, setParsedOfferInfo] = useState(null);
  const [offerInspection, setOfferInspection] = useState(null);
  const [isInspectingOffer, setIsInspectingOffer] = useState(false);
  const [dynamicTakeOfferFee, setDynamicTakeOfferFee] = useState(null);
  const [acceptStatus, setAcceptStatus] = useState(null);
  const [offerParseError, setOfferParseError] = useState(null);
  const [copiedLauncherId, setCopiedLauncherId] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);

  // Confirmation modal: the NFT whose offer the user is about to accept.
  // Set by the show-view "ACCEPT OFFER" button; cleared on Confirm or Cancel.
  const [pendingAcceptNft, setPendingAcceptNft] = useState(null);

  // Web2-to-Web3 Parity + liquidi.sh States
  const [collections, setCollections] = useState(() => getNftCollections());
  const [showCreateColModal, setShowCreateColModal] = useState(false);
  const [colName, setColName] = useState('');
  const [colSymbol, setColSymbol] = useState('HNFT');
  const [colRoyalty, setColRoyalty] = useState('500');
  const [bidAmountInput, setBidAmountInput] = useState('');
  const [bidError, setBidError] = useState('');
  const [parityTick, setParityTick] = useState(0);
  const [pendingBurnNft, setPendingBurnNft] = useState(null);

  // liquidi.sh 4-Class Orderbook & Antibody Staking State
  const [liquidishAssetFilter, setLiquidishAssetFilter] = useState('ALL');
  const [abPatternInput, setAbPatternInput] = useState('');
  const [abStakeDigInput, setAbStakeDigInput] = useState('250');
  const [abStakeMsg, setAbStakeMsg] = useState('');

  const fieldsList = [
    'Physics', 'Simulation', 'Mathematics', 'Engineering', 'Astrophysics', 'DeFi Protocols', 'DataLayer'
  ];

  // Dynamically extract initial marketplace items from DIG DataStores if available
  const nftProvenanceStore = dataStores?.find(ds => ds.storeName === 'Higgs NFT Provenance Ledger');
  const bosonsFeedStore = dataStores?.find(ds => ds.storeName === 'Bosons Feed Store' || ds.kvPairs?.type === 'social_feed');
  let initialNftsFromDig = [];
  if (nftProvenanceStore?.kvPairs?.payload) {
    try {
      initialNftsFromDig = typeof nftProvenanceStore.kvPairs.payload === 'string'
        ? JSON.parse(nftProvenanceStore.kvPairs.payload)
        : nftProvenanceStore.kvPairs.payload;
      if (!Array.isArray(initialNftsFromDig)) initialNftsFromDig = [];
    } catch (e) {}
  }
  if (bosonsFeedStore?.kvPairs?.payload) {
    try {
      const bosonsArr = typeof bosonsFeedStore.kvPairs.payload === 'string'
        ? JSON.parse(bosonsFeedStore.kvPairs.payload)
        : bosonsFeedStore.kvPairs.payload;
      if (Array.isArray(bosonsArr)) {
        const bosonNfts = bosonsArr
          .filter(b => b.nft && (b.nft.forSale || b.nft.isForSale))
          .map(b => {
            const nftItem = b.nft;
            const priceVal = String(nftItem.price || '1.5');
            const makerAddr = nftItem.maker || b.author || 'txch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0';
            const rawOffer = (typeof nftItem.rawOffer === 'string' && nftItem.rawOffer.startsWith('offer1'))
              ? nftItem.rawOffer
              : null; // Honest: no real offer payload → no listing offer. Never fabricated.
            return {
              ...nftItem,
              id: nftItem.id || `nft_boson_${b.id}`,
              collection: nftItem.collection || 'Higgs Boson Community NFTs',
              field: nftItem.field || 'DataLayer',
              assetType: 'nft',
              maker: makerAddr,
              makerName: nftItem.makerName || b.authorName || 'Node Operator',
              price: priceVal,
              rawOffer,
              listingType: nftItem.listingType || 'buy_now',
              description: nftItem.description || b.content || 'Chia NFT listed for sale via Boson feed emission.',
              forSale: Boolean(!nftItem.isSold && (nftItem.forSale || nftItem.isForSale)),
              isForSale: Boolean(!nftItem.isSold && (nftItem.forSale || nftItem.isForSale)),
              isSold: Boolean(nftItem.isSold)
            };
          });
        if (bosonNfts.length > 0) {
          initialNftsFromDig = mergeNftLists(initialNftsFromDig, bosonNfts);
        }
      }
    } catch (e) {}
  }

  const [marketplaceOffers, setMarketplaceOffers] = useState(() => {
    const fallbackList = [
    {
      id: 'offer_1',
      title: 'Quantum Entanglement #007',
      collection: 'Higgs Quantum Superposition',
      field: 'DataLayer',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      makerName: 'Dr. Quantum',
      price: '1.5',
      listingType: 'buy_now',
      rarity: 'Legendary',
      popularityScore: 98,
      chiaNftId: 'nft1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0q9w8e7r6t5y4u3i2',
      chiaCoinId: '0x9a8f4e12b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0',
      royaltyPercentage: 5,
      mintTimestamp: '2026-07-15',
      description: 'Authentic 3D Quantum Entanglement digital artifact (local catalog entry, not minted on-chain) with zero-escrow P2P atomic swap rules.',
      attributes: [
        { trait_type: 'Quantum Spin', value: '1/2' },
        { trait_type: 'Entanglement State', value: 'Bell State 1' },
        { trait_type: 'Lattice Layer', value: 'DIG Node #142' },
        { trait_type: 'Decoherence Uptime', value: '99.9%' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x1a2b...3c4d', date: '2026-07-15', sender: 'did:chia:drquantum' },
        { event: 'DataLayer Store Anchor', txId: '0x5e6f...7a8b', date: '2026-07-18', sender: '0x9a8f...4e12' },
        { event: 'Atomic Offer Listed', txId: '0x9c0d...1e2f', date: '2026-08-01', sender: 'xch1q8x9...j1k0' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_2',
      title: 'Higgs Field Superposition #042',
      collection: 'Dimensional Wavefunctions',
      field: 'Physics',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
      makerName: 'ChiaBuilder_99',
      price: '3.0',
      listingType: 'auction',
      rarity: 'Rare',
      popularityScore: 84,
      chiaNftId: 'nft1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8o7i6u5y4t3r2e1w0q9a8',
      chiaCoinId: '0x3b128c90d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e01a2b3c4d5e6f7a8',
      royaltyPercentage: 3.5,
      mintTimestamp: '2026-07-20',
      description: 'Superposition wave-function particle metadata stored across decentralized P2P DIG mirrors.',
      attributes: [
        { trait_type: 'Wave Frequency', value: '142.8 MHz' },
        { trait_type: 'Superposition Phase', value: 'Phase Alpha' },
        { trait_type: 'Coherence Index', value: '0.9998' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x3c4d...5e6f', date: '2026-07-20', sender: 'did:chia:chiabuilder' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_3',
      title: 'Dark Matter Halo Simulation #101',
      collection: 'Astrophysics Data Stores',
      field: 'Astrophysics',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1astro1234567890abcdefghijklmnopqrstuvwx',
      makerName: 'AstroPhysic_Lab',
      price: '5.0',
      listingType: 'buy_now',
      rarity: 'Epic',
      popularityScore: 92,
      chiaNftId: 'nft1astro1234567890abcdefghijklmnopqrstuvwx1234567890abcdef',
      chiaCoinId: '0x8f125a90b1c2d3e4f5a6b7c8d9e01a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8',
      royaltyPercentage: 4.0,
      mintTimestamp: '2026-07-28',
      description: 'N-body dark matter galaxy simulation payload (local catalog entry, not anchored on-chain).',
      attributes: [
        { trait_type: 'Particle Count', value: '10^8 Particles' },
        { trait_type: 'Halos Computed', value: '1,420 Halos' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x7a8b...9c0d', date: '2026-07-28', sender: 'did:chia:astrolab' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_4',
      title: 'Cryogenic Qubit Coherence Pass #009',
      collection: 'Higgs Quantum Superposition',
      field: 'Physics',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1k8j7h6g5f4d3s2a1p0o9i8u7y6t5r4e3w2q1',
      makerName: 'SubAtomic_X',
      price: '0.8',
      listingType: 'buy_now',
      rarity: 'Rare',
      popularityScore: 79,
      chiaNftId: 'nft1k8j7h6g5f4d3s2a1p0o9i8u7y6t5r4e3w2q10987654321fedcba',
      chiaCoinId: '0x5d6e11f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2',
      royaltyPercentage: 2.5,
      mintTimestamp: '2026-07-30',
      description: 'Access key credential granting high-priority telemetry stream from Geneva Qubit laboratory array #09.',
      attributes: [
        { trait_type: 'Array ID', value: 'Qubit Array #09' },
        { trait_type: 'Access Tier', value: 'Level 3 VIP' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x2b3c...4d5e', date: '2026-07-30', sender: 'did:chia:subatomicx' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_5',
      title: 'Chialisp Curry Puzzle Artifact #088',
      collection: 'Chialisp Smart Coins',
      field: 'Mathematics',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1z9x8c7v6b5n4m3a2s1d0f9g8h7j6k5l4p3o2',
      makerName: 'ChialispGuru',
      price: '4.2',
      listingType: 'auction',
      rarity: 'Legendary',
      popularityScore: 95,
      chiaNftId: 'nft1z9x8c7v6b5n4m3a2s1d0f9g8h7j6k5l4p3o21234567890abcdef',
      chiaCoinId: '0x8c7b22e13f4e99d8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4',
      royaltyPercentage: 5.0,
      mintTimestamp: '2026-08-01',
      description: 'Formally verified Lisp-like smart coin puzzle template for automated research grant disbursement.',
      attributes: [
        { trait_type: 'Puzzle Tree', value: 'Curried Hash Tree' },
        { trait_type: 'CLVM Cost', value: '1,420,000' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x8c7b...22e1', date: '2026-08-01', sender: 'did:chia:chialispguru' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_6',
      title: 'DIG Mirror Node Access Voucher #142',
      collection: 'DIG Infrastructure Pass',
      field: 'Engineering',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2',
      makerName: 'NodeMaster_US',
      price: '1.2',
      listingType: 'buy_now',
      rarity: 'Common',
      popularityScore: 72,
      chiaNftId: 'nft1e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2abcdef1234567890',
      chiaCoinId: '0x55c233b488d911a277c8d22f18f9a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6',
      royaltyPercentage: 2.0,
      mintTimestamp: '2026-08-02',
      description: 'Unlimited 10 Gbps P2P mirroring bandwidth token for DIG DataLayer store #142.',
      attributes: [
        { trait_type: 'Bandwidth', value: '10 Gbps Dedicated' },
        { trait_type: 'Uptime Guarantee', value: '99.99%' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x55c2...33b4', date: '2026-08-02', sender: 'did:chia:nodemaster' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_7',
      title: 'Gravitational Interferometry NFT #003',
      collection: 'Astrophysics Data Stores',
      field: 'Astrophysics',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9',
      makerName: 'AstroPhysic_Lab',
      price: '2.8',
      listingType: 'buy_now',
      rarity: 'Rare',
      popularityScore: 88,
      chiaNftId: 'nft1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f99876543210fedcba',
      chiaCoinId: '0x22c177d844e399f01a2b5c6d8f9a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a',
      royaltyPercentage: 3.0,
      mintTimestamp: '2026-08-02',
      description: 'Recorded LIGO interferometry strain wave data (local catalog entry, not certified on-chain).',
      attributes: [
        { trait_type: 'Strain Detector', value: 'LIGO Hanford' },
        { trait_type: 'Event Code', value: 'GW260802' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x22c1...77d8', date: '2026-08-02', sender: 'did:chia:astrolab' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_8',
      title: 'Confidential ZK-SNARK Verifier #001',
      collection: 'Chialisp Smart Coins',
      field: 'Mathematics',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      makerName: 'Dr. Quantum',
      price: '6.0',
      listingType: 'auction',
      rarity: 'Legendary',
      popularityScore: 99,
      chiaNftId: 'nft1zk1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      chiaCoinId: '0x22a133b455c688d999e077f844d355c233b466c711e288f955c233b488d911a2',
      royaltyPercentage: 5.0,
      mintTimestamp: '2026-08-03',
      description: 'Zero-knowledge verifier Chialisp puzzle hash artifact for confidential data publishing.',
      attributes: [
        { trait_type: 'ZK Circuit', value: 'Groth16 / BN254' },
        { trait_type: 'Proof Size', value: '128 Bytes' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x22a1...33b4', date: '2026-08-03', sender: 'did:chia:drquantum' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_9',
      title: 'Decentralized W3C DID Soulbound Credential',
      collection: 'Identity Credentials',
      field: 'Simulation',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
      makerName: 'ChiaBuilder_99',
      price: '0.5',
      listingType: 'buy_now',
      rarity: 'Common',
      popularityScore: 65,
      chiaNftId: 'nft1did1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      chiaCoinId: '0x11e288f933b466c722a133b455c688d999e077f844d355c233b488d911a255c2',
      royaltyPercentage: 1.0,
      mintTimestamp: '2026-08-03',
      description: 'W3C-compliant decentralized identity credential token (local catalog entry, not issued on-chain).',
      attributes: [
        { trait_type: 'Credential Standard', value: 'W3C DID v1.0' },
        { trait_type: 'Revocation Scheme', value: 'DataLayer Tree Revocation' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x11e2...88f9', date: '2026-08-03', sender: 'did:chia:chiabuilder' }
      ],
      rawOffer: null
    },
    {
      id: 'offer_10',
      title: 'Quantum Wavefunction Phase Shifter #014',
      collection: 'Dimensional Wavefunctions',
      field: 'Physics',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      makerName: 'Dr. Quantum',
      price: '2.1',
      listingType: 'buy_now',
      rarity: 'Epic',
      popularityScore: 86,
      chiaNftId: 'nft1wave1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      chiaCoinId: '0x99e077f844d355c233b466c711e288f955c233b488d911a222a133b455c688d9',
      royaltyPercentage: 3.5,
      mintTimestamp: '2026-08-03',
      description: 'Interactive phase shift simulation payload encoded in vector graphic format.',
      attributes: [
        { trait_type: 'Phase Shift', value: '90 Degrees' },
        { trait_type: 'Wave Amplitude', value: '1.414' }
      ],
      provenance: [
        { event: 'Minted on Chia Testnet11', txId: '0x99e0...77f8', date: '2026-08-03', sender: 'did:chia:drquantum' }
      ],
      rawOffer: null
    }
    // Honest: seeded listings are a local catalog — no on-chain mint, coin, or
    // offer exists. Null the on-chain identity + history so the M14/M15
    // "not minted on-chain" / "No on-chain events" states can fire.
    ].map(n => ({
      ...n,
      chiaNftId: null,
      chiaCoinId: null,
      launcherId: null,
      rawOffer: null,
      mintTimestamp: null,
      anchored: false,
      provenance: []
    }));

    if (initialNftsFromDig.length > 0) {
      const existingKeys = new Set(initialNftsFromDig.map(n => String(n.id || n.title).toLowerCase()));
      const missing = fallbackList.filter(d => !existingKeys.has(String(d.id || d.title).toLowerCase()));
      return [...initialNftsFromDig, ...missing];
    }
    return fallbackList;
  });

  useEffect(() => {
    const handleReset = (e) => {
      if (e.detail?.tab === 'market' || e.detail?.tab === 'nfts') {
        setSelectedNft(null);
        setActiveView('list');
      }
    };
    window.addEventListener('higgs:reset-view', handleReset);
    return () => window.removeEventListener('higgs:reset-view', handleReset);
  }, []);

  useEffect(() => {
    let incoming = [];
    if (nftProvenanceStore?.kvPairs?.payload) {
      try {
        const parsed = typeof nftProvenanceStore.kvPairs.payload === 'string'
          ? JSON.parse(nftProvenanceStore.kvPairs.payload)
          : nftProvenanceStore.kvPairs.payload;
        if (Array.isArray(parsed) && parsed.length > 0) {
          incoming = mergeNftLists(incoming, parsed);
        }
      } catch (e) {
        console.error('Error syncing NFT offers from DIG store:', e);
      }
    }

    if (bosonsFeedStore?.kvPairs?.payload) {
      try {
        const bosonsArr = typeof bosonsFeedStore.kvPairs.payload === 'string'
          ? JSON.parse(bosonsFeedStore.kvPairs.payload)
          : bosonsFeedStore.kvPairs.payload;
        if (Array.isArray(bosonsArr)) {
          const bosonNfts = bosonsArr
            .filter(b => b.nft && (b.nft.forSale || b.nft.isForSale))
            .map(b => {
              const nftItem = b.nft;
              const priceVal = String(nftItem.price || '1.5');
              const makerAddr = nftItem.maker || b.author || (activeNetwork === 'testnet11' ? 'txch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' : 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0');
              const rawOffer = (typeof nftItem.rawOffer === 'string' && nftItem.rawOffer.startsWith('offer1'))
                ? nftItem.rawOffer
                : null; // Honest: no real offer payload → no listing offer. Never fabricated.
              return {
                ...nftItem,
                id: nftItem.id || `nft_boson_${b.id}`,
                collection: nftItem.collection || 'Higgs Boson Community NFTs',
                field: nftItem.field || 'DataLayer',
                assetType: 'nft',
                maker: makerAddr,
                makerName: nftItem.makerName || b.authorName || 'Node Operator',
                price: priceVal,
                rawOffer,
                listingType: nftItem.listingType || 'buy_now',
                description: nftItem.description || b.content || 'Chia NFT listed for sale via Boson feed emission.',
                forSale: Boolean(!nftItem.isSold && (nftItem.forSale || nftItem.isForSale)),
                isForSale: Boolean(!nftItem.isSold && (nftItem.forSale || nftItem.isForSale)),
                isSold: Boolean(nftItem.isSold)
              };
            });
          if (bosonNfts.length > 0) {
            incoming = mergeNftLists(incoming, bosonNfts);
          }
        }
      } catch (e) {}
    }

    if (incoming.length > 0) {
      setMarketplaceOffers(prev => mergeNftLists(prev, incoming));
    }
  }, [nftProvenanceStore?.kvPairs?.payload, bosonsFeedStore?.kvPairs?.payload]);

  // Listen for NFT sales to immediately update local marketplace offers
  useEffect(() => {
    const handleNftSold = (e) => {
      const soldNft = e?.detail;
      if (!soldNft) return;
      setMarketplaceOffers(prev => prev.map(n => {
        if (
          (n.id && n.id === soldNft.id) ||
          (n.chiaNftId && (n.chiaNftId === soldNft.chiaNftId || n.chiaNftId === soldNft.launcherId)) ||
          (n.title && n.title === soldNft.title)
        ) {
          return {
            ...n,
            isSold: true,
            forSale: false,
            isForSale: false,
            owner: soldNft.owner
          };
        }
        return n;
      }));
    };
    window.addEventListener('higgs:nft-sold', handleNftSold);
    return () => window.removeEventListener('higgs:nft-sold', handleNftSold);
  }, []);

  // Keep selectedNft in sync with marketplaceOffers if updated (e.g. swap executed or store synced)
  useEffect(() => {
    if (selectedNft && marketplaceOffers && marketplaceOffers.length > 0) {
      const currentSelectedKey = (selectedNft.id || selectedNft.title || '').toLowerCase();
      const updated = marketplaceOffers.find(n =>
        (n.id && n.id.toLowerCase() === currentSelectedKey) ||
        (n.title && n.title.toLowerCase() === currentSelectedKey)
      );
      if (updated && (
        updated.isSold !== selectedNft.isSold ||
        (updated.provenance?.length || 0) !== (selectedNft.provenance?.length || 0) ||
        updated.owner !== selectedNft.owner
      )) {
        setSelectedNft(updated);
      }
    }
  }, [marketplaceOffers, selectedNft]);

  useEffect(() => {
    if (initialSlug) {
      const s = initialSlug.toLowerCase();
      let match = (marketplaceOffers || []).find(nft => {
        const nftSlug = (nft.slug || slugify(nft.title || nft.id || '')).toLowerCase();
        const nftTitleSlug = slugify(nft.title || '').toLowerCase();
        if (nftSlug === s || nftTitleSlug === s || nft.id?.toLowerCase() === s) return true;
        if (nftSlug.includes(s) || s.includes(nftSlug) || nftTitleSlug.includes(s) || s.includes(nftTitleSlug)) return true;
        const keywords = s.split('-').filter(w => w.length > 3);
        if (keywords.length > 0 && keywords.some(k => nftSlug.includes(k) || nftTitleSlug.includes(k))) return true;
        return false;
      });

      if (!match) {
        const prettyTitle = initialSlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        match = {
          id: `offer_auto_${initialSlug}`,
          title: prettyTitle,
          collection: 'Higgs Quantum Superposition',
          field: 'Physics',
          assetType: 'nft',
          image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
          maker: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
          makerName: 'Dr. Quantum',
          price: '1.5',
          listingType: 'buy_now',
          rarity: 'Legendary',
          popularityScore: 92,
          chiaNftId: null,
          chiaCoinId: null,
          rawOffer: null,
          anchored: false,
          royaltyPercentage: 3.5,
          mintTimestamp: null,
          description: `Local catalog entry for ${prettyTitle} — not minted on-chain (no on-chain offer exists).`,
          attributes: [],
          provenance: []
        };
      }

      setSelectedNft(match);
      setActiveView('detail');
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
      }
    }
  }, [initialSlug, marketplaceOffers]);

  const handleOpenDetail = (nft) => {
    setSelectedNft(nft);
    setActiveView('detail');
    setCopiedLauncherId(false);
    if (typeof window !== 'undefined') {
      window.location.hash = buildHashRoute('market', nft.title);
      if (typeof window.scrollTo === 'function') {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
      }
    }
  };

  const runLiveOfferInspection = async (rawOffer, coinIds = [], claimedAssets = []) => {
    if (!rawOffer || !String(rawOffer).trim().startsWith('offer1')) {
      setOfferInspection(null);
      setDynamicTakeOfferFee(null);
      return;
    }
    setIsInspectingOffer(true);
    setOfferInspection(null);
    try {
      const [insp, feeQuote] = await Promise.all([
        inspectChiaOfferOnChain(rawOffer, {
          coinIds,
          claimedAssets,
          network: activeNetwork || 'testnet11'
        }),
        estimateDynamicChiaFee({
          opType: 'take_offer',
          network: activeNetwork || 'testnet11'
        })
      ]);
      setOfferInspection(insp);
      setDynamicTakeOfferFee(feeQuote);
    } catch {
      setOfferInspection(null);
    } finally {
      setIsInspectingOffer(false);
    }
  };

  const handleParseInputOffer = () => {
    try {
      const parsed = parseChiaOffer(inputOfferStr);
      setParsedOfferInfo(parsed);
      setOfferParseError(null);
      const claimed = [];
      if (parsed.offered?.type === 'CAT' || parsed.offered?.assetId) {
        claimed.push({ assetId: parsed.offered.assetId, ticker: parsed.offered.name });
      }
      if (parsed.requested?.type === 'CAT' || parsed.requested?.assetId) {
        claimed.push({ assetId: parsed.requested.assetId, ticker: parsed.requested.name });
      }
      void runLiveOfferInspection(parsed.raw, [], claimed);
    } catch (err) {
      setOfferParseError(err.message || 'Failed to parse offer payload');
      setParsedOfferInfo(null);
      setOfferInspection(null);
    }
  };

  const handleAcceptOffer = (rawOfferString, offerPrice = 0, nftObj = null, e = null) => {
    e && e.stopPropagation();
    if (!isConnected) {
      connectWallet();
      return;
    }
    if (isAccepting) return;

    const targetNft = nftObj || selectedNft;
    if (targetNft && targetNft.isSold) return;

    const priceNum = offerPrice || (targetNft ? parseFloat(targetNft.price) : 0.05);

    setIsAccepting(true);
    setAcceptStatus({
      pending: true,
      success: false,
      isError: false,
      txId: null,
      network: activeNetwork,
      summary: 'Executing atomic swap…'
    });

    // executeOffer is the single commit point (balances + provenance store +
    // bosons + higgs:nft-sold). This handler only mirrors its result to the
    // banner — no duplicated store writes, no fabricated tx ids.
    Promise.resolve(executeOffer(rawOfferString, priceNum, targetNft))
      .then((asyncRes) => {
        if (asyncRes) setAcceptStatus(asyncRes);
        if (typeof window !== 'undefined' && window.scrollTo) {
          try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (err) {}
        }
      })
      .catch((err) => {
        setAcceptStatus({
          success: false,
          isError: true,
          txId: null,
          network: activeNetwork,
          summary: err?.message || 'Atomic swap execution failed',
          error: err?.message || null
        });
      })
      .finally(() => {
        setTimeout(() => setIsAccepting(false), 1000);
      });
  };

  // Opens the "Accept Offer" confirmation modal from the show view. The modal
  // renders the parsed offer in human-readable form so the user can confirm the
  // details before the atomic swap is executed.
  const handleOpenAcceptConfirm = (nft, e = null) => {
    e && e.stopPropagation();
    if (isAccepting) return;
    const target = nft || selectedNft;
    if (target && target.isSold) return;
    setPendingAcceptNft(target);
    if (target?.rawOffer && String(target.rawOffer).startsWith('offer1')) {
      const coinHints = target.chiaCoinId ? [target.chiaCoinId] : [];
      void runLiveOfferInspection(target.rawOffer, coinHints, []);
    } else {
      setOfferInspection(null);
      setDynamicTakeOfferFee(null);
    }
  };

  // Closes the confirmation modal and executes the atomic swap for the pending offer.
  const handleConfirmAccept = () => {
    const nft = pendingAcceptNft;
    if (!nft) return;
    setPendingAcceptNft(null);
    handleAcceptOffer(nft.rawOffer, parseFloat(nft.price), nft);
  };

  // Downloads the raw .offer payload as a file for offline inspection or
  // manual acceptance. The modal no longer dumps the raw string on screen.
  const handleDownloadOffer = (nft, summary) => {
    if (!summary?.hasRawOffer || !summary?.rawOffer) return;
    const blob = new Blob([summary.rawOffer], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slugify(nft?.title || 'chia-offer')}.offer`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Builds a human-readable offer summary for the accept-confirmation modal.
  // Works even for partially-seeded listings (no raw .offer payload) by falling
  // back to the listing's own metadata. When a parseable rawOffer is present, the
  // parsed payload (maker, fee, nonce, timestamp) is merged in and the raw string
  // is retained for display/copy.
  const buildOfferSummary = (nft) => {
    let rawOffer = nft && typeof nft.rawOffer === 'string' && nft.rawOffer.startsWith('offer1') ? nft.rawOffer : null;
    // Honest: no raw offer means no offer — never auto-generated.

    const isTestnet = (activeNetwork || 'testnet11') !== 'mainnet';
    const summary = {
      hasRawOffer: rawOffer !== null,
      rawOffer,
      parseError: null,
      parsed: null,
      // Core fields — always sourced from the listing metadata.
      assetName: nft?.title || nft?.name || 'Unknown Asset',
      assetType: 'NFT',
      priceAmount: nft ? (parseFloat(nft.price) || 0) : 0,
      priceToken: isTestnet ? 'TXCH' : 'XCH',
      sellerName: nft?.makerName || 'Unknown Maker',
      sellerAddress: nft?.maker || (isTestnet ? 'txch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' : 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0'),
      // Optional fields — only populated when a raw offer payload parses.
      fee: null,
      nonce: null,
      timestamp: null,
    };
    if (rawOffer) {
      try {
        const parsed = parseChiaOffer(rawOffer);
        summary.parsed = parsed;
        summary.assetName = (parsed.offered && (parsed.offered.name || parsed.offered.type)) || summary.assetName;
        summary.assetType = (parsed.offered && parsed.offered.type) || summary.assetType;
        if (parsed.requested) {
          if (parsed.requested.amount != null) summary.priceAmount = parsed.requested.amount;
          summary.priceToken = parsed.requested.name || parsed.requested.type || summary.priceToken;
        }
        summary.sellerAddress = parsed.maker || summary.sellerAddress;
        summary.fee = parsed.fee ?? summary.fee;
        summary.nonce = parsed.nonce ?? null;
        summary.timestamp = parsed.timestamp ?? null;
      } catch (err) {
        summary.parseError = err.message || 'Failed to parse offer payload';
      }
    }
    return summary;
  };

  const copyToClipboard = (text, setFn) => {
    navigator.clipboard.writeText(text);
    setFn(true);
    setTimeout(() => setFn(false), 2000);
  };

  const burnedSet = new Set(getBurnedNftIds().map(b => b.id));
  void parityTick;

  // Filtered Listings
  const filteredOffers = marketplaceOffers.filter(nft => {
    // Exclude sold, burned, or unlisted NFTs from active market view
    if (nft.isSold || burnedSet.has(nft.id)) return false;
    if (nft.forSale === false || nft.isForSale === false) return false;

    if (selectedField !== 'all' && nft.field !== selectedField) return false;
    if (selectedStatus === 'buy_now' && nft.listingType !== 'buy_now') return false;
    if (selectedStatus === 'auctions' && nft.listingType !== 'auction') return false;

    if (selectedAssetCategory === 'nfts' && nft.assetType === 'datastore') return false;
    if (selectedAssetCategory === 'datastores' && nft.assetType !== 'datastore') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (nft.title || '').toLowerCase().includes(q);
      const matchDesc = (nft.description || '').toLowerCase().includes(q);
      const matchCollection = (nft.collection || '').toLowerCase().includes(q);
      const matchMaker = (nft.makerName || '').toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchCollection && !matchMaker) return false;
    }
    return true;
  });

  const [visibleCount, setVisibleCount] = useState(3);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const sentinelRef = useRef(null);

  const displayedOffers = filteredOffers.slice(0, visibleCount);
  const hasMore = visibleCount < filteredOffers.length;

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setTimeout(() => {
      setVisibleCount(prev => Math.min(prev + 3, filteredOffers.length));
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
  }, [hasMore, isLoadingMore, filteredOffers.length]);

  const handleBackToList = () => {
    setSelectedNft(null);
    setActiveView('list');
    if (typeof window !== 'undefined') {
      window.location.hash = '#/market';
    }
  };

  // Derived: human-readable offer summary for the accept-confirmation modal.
  const pendingOfferSummary = pendingAcceptNft ? buildOfferSummary(pendingAcceptNft) : null;

  // The offer file as a scannable QR code — accepted offline in a
  // third-party Chia wallet. Pre-checked against QR capacity; offers too
  // large to encode fall back to the Download .offer action.
  const offerQrValue = useMemo(() => {
    if (!pendingOfferSummary?.hasRawOffer || !pendingOfferSummary.rawOffer) return null;
    try {
      QRCode.create(pendingOfferSummary.rawOffer, { errorCorrectionLevel: 'L' });
      return pendingOfferSummary.rawOffer;
    } catch {
      return null;
    }
  }, [pendingOfferSummary]);

  return (
    <div className="w-full max-w-full space-y-4 pb-16 font-sans min-w-0 box-border relative z-10">
      {acceptStatus && (
        <div className={`p-4 rounded-2xl border font-mono text-xs space-y-1.5 ${acceptStatus.isError ? 'bg-red-950/80 border-red-500/50 text-red-300' : acceptStatus.txId ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300' : 'bg-amber-950/80 border-amber-500/50 text-amber-300'}`}>
          <div className="font-bold text-sm flex items-center justify-between">
            <span>{acceptStatus.isError ? 'Transaction Execution Failed' : acceptStatus.txId ? 'Transaction Successfully Executed!' : 'Atomic Swap In Progress…'}</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full bg-black/40 border font-mono ${acceptStatus.isError ? 'border-red-400/40 text-red-300' : acceptStatus.txId ? 'border-emerald-400/40 text-emerald-300' : 'border-amber-400/40 text-amber-300'}`}>
              {activeNetwork === 'mainnet' ? 'Chia Mainnet' : 'Chia Testnet11'}
            </span>
          </div>
          {acceptStatus.txId && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-slate-300">Tx ID: {acceptStatus.txId}</span>
              <a
                href={
                  acceptStatus.explorerUrl && !acceptStatus.explorerUrl.includes('/tx/')
                    ? acceptStatus.explorerUrl
                    : getExplorerUrl(acceptStatus.coinId || acceptStatus.txId, 'coin', acceptStatus.network || activeNetwork)
                }
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-400 underline hover:text-cyan-200 inline-flex items-center gap-1 font-bold ml-auto"
              >
                View on Spacescan ↗
              </a>
            </div>
          )}
          <div>Summary: {acceptStatus.summary}</div>
          {acceptStatus.error && <div className="text-[11px] opacity-90">Detail: {acceptStatus.error}</div>}
        </div>
      )}

      {/* VIEW 1: EXPLORE OFFERS & MARKETPLACE (Matching boson Pages/Nfts/Marketplace.jsx) */}
      {activeTab === 'offers' && activeView === 'list' && (
        <div className="space-y-4">
          {/* Synchronized Full-Width Auto-Search Bar */}
          <div className="relative w-full font-mono">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search marketplace for NFTs, Data Stores, price levels, or sellers..."
              className="w-full bg-black/60 border border-violet-500/30 rounded-2xl py-3.5 pl-12 pr-4 text-white focus:outline-none focus:border-cyan-400 transition-all font-mono text-xs placeholder-violet-300/40 shadow-[0_0_20px_rgba(139,92,246,0.1)]"
            />
          </div>

          {/* Synchronized Quantum Field Filter Pills & Status Switcher */}
          <div className="flex flex-col gap-2.5 font-mono text-xs">
            {/* Scientific Field Filters Bar */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
              <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                Field:
              </span>
              <button
                onClick={() => setSelectedField('all')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedField === 'all'
                    ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,255,255,0.4)]'
                    : 'bg-violet-950/40 border border-violet-500/30 text-violet-200 hover:text-white hover:bg-violet-900/60'
                }`}
              >
                All Assets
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

            {/* Asset Type Filters Bar (NFTs vs DataStores) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              <span className="text-[11px] font-bold text-violet-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Layers className="w-3.5 h-3.5 text-violet-400" />
                Asset:
              </span>
              <button
                onClick={() => setSelectedAssetCategory('all')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedAssetCategory === 'all'
                    ? 'bg-violet-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.5)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                All Asset Types
              </button>
              <button
                onClick={() => setSelectedAssetCategory('nfts')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedAssetCategory === 'nfts'
                    ? 'bg-cyan-400 text-black shadow-[0_0_12px_rgba(0,255,255,0.4)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                NFT Collectibles
              </button>
              <button
                onClick={() => setSelectedAssetCategory('datastores')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedAssetCategory === 'datastores'
                    ? 'bg-emerald-400 text-black shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                DataStores
              </button>
              <button
                type="button"
                onClick={() => setSelectedAssetCategory('liquidish')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedAssetCategory === 'liquidish'
                    ? 'bg-emerald-500 text-black shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                    : 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 hover:text-white'
                }`}
              >
                Liquid Intelligence (.dig)
              </button>
              <button
                type="button"
                onClick={() => setShowCreateColModal(true)}
                className="px-3.5 py-1 rounded-full text-xs font-bold shrink-0 bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900 cursor-pointer ml-auto"
              >
                + Create Collection ({collections.length})
              </button>
            </div>

            {/* Listing Status Filters Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              <span className="text-[11px] font-bold text-violet-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Tag className="w-3.5 h-3.5 text-violet-400" />
                Status:
              </span>
              <button
                onClick={() => setSelectedStatus('all')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedStatus === 'all'
                    ? 'bg-violet-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.5)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                All Listings
              </button>
              <button
                onClick={() => setSelectedStatus('buy_now')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedStatus === 'buy_now'
                    ? 'bg-cyan-400 text-black shadow-[0_0_12px_rgba(0,255,255,0.4)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                Buy Now
              </button>
              <button
                onClick={() => setSelectedStatus('auctions')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  selectedStatus === 'auctions'
                    ? 'bg-pink-500 text-white shadow-[0_0_12px_rgba(236,72,153,0.5)]'
                    : 'bg-black/50 border border-violet-500/30 text-violet-300 hover:text-white'
                }`}
              >
                Auctions
              </button>
            </div>
          </div>

          {/* liquidi.sh Liquid Intelligence (.dig) Orderbook & Ring-0 Antibody Staking Sanctuary */}
          {selectedAssetCategory === 'liquidish' && (
            <div className="space-y-6 font-mono text-xs">
              <div className="holographic-panel p-6 rounded-3xl border border-emerald-500/40 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-white font-sans">
                      liquidi.sh — P2P Liquid Intelligence (.dig) Orderbook
                    </h3>
                    <p className="text-xs text-slate-400 font-sans">
                      4 Asset Classes (Cortical • Thalamic • Antibody • Olfactory) • 60/25/10/5% Waterfall (&gt;= REFERENCED Floor) • OR-001..013 + SHI Verified
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-[10px]">
                    liquidi.sh v{LIQUIDISH_VERSION}
                  </span>
                </div>

                {/* Accessible 4-Class Intelligence Asset Filter (modern-web-guidance forms: 2-5 mutually exclusive radios in fieldset + legend) */}
                <fieldset className="flex flex-wrap items-center gap-2 pt-1">
                  <legend className="text-[11px] text-slate-300 font-sans font-bold mr-1">
                    Filter by Intelligence Asset Class:
                  </legend>
                  {LIQUIDISH_ASSET_CLASSES.map((cls) => {
                    const inputId = `liquidish-class-${cls.id.toLowerCase()}`;
                    const checked = liquidishAssetFilter === cls.id;
                    return (
                      <div key={cls.id} className="inline-flex items-center">
                        <input
                          type="radio"
                          id={inputId}
                          name="liquidishAssetClass"
                          value={cls.id}
                          checked={checked}
                          onChange={() => setLiquidishAssetFilter(cls.id)}
                          className="sr-only"
                        />
                        <label
                          htmlFor={inputId}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer border transition-colors ${
                            checked
                              ? 'bg-emerald-500 text-black border-emerald-400'
                              : 'bg-black/60 text-emerald-200 border-emerald-500/30 hover:border-emerald-400'
                          }`}
                        >
                          {cls.label}
                        </label>
                      </div>
                    );
                  })}
                </fieldset>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {getLiquidishOrderbook({ assetClass: liquidishAssetFilter }).map((ord) => {
                    const wf = computeLiquidishRoyaltyWaterfall({
                      grossAmountUnits: BigInt(Math.round(ord.priceDig * 1000)),
                      creatorDid: ord.creatorDid,
                      upstreamCitedDids: ord.upstreamCitedDids,
                      foundationalRootDid: ord.foundationalRootDid,
                      canaryVerifierDid: ord.canaryVerifierDid
                    });
                    return (
                      <div key={ord.id} className="p-4 rounded-2xl bg-black/60 border border-emerald-500/25 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-emerald-300 font-bold">{ord.capsuleId}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 border border-cyan-500/30 text-cyan-200 text-[10px]">
                              {(ord.assetClass || 'CORTICAL_ASSET').replace('_ASSET', '')}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/30 text-emerald-200 text-[10px]">
                              SHI {ord.shiScore}
                            </span>
                          </div>
                        </div>
                        <div className="font-bold text-white text-sm font-sans">{ord.title}</div>
                        <p className="text-slate-300 font-sans text-xs">{ord.summary}</p>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                          {ord.specialization && (
                            <span className="px-2 py-0.5 rounded bg-black/70 border border-white/10 text-cyan-300">
                              {ord.specialization}
                            </span>
                          )}
                          {ord.mcpSkillUri && (
                            <span className="px-2 py-0.5 rounded bg-black/70 border border-emerald-500/25 text-emerald-300">
                              SEP-2640 {ord.mcpSkillUri}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-cyan-300 flex flex-wrap justify-between gap-2 pt-1 border-t border-white/10">
                          <span>Creator: {ord.creatorHandle}</span>
                          <span title={ord.merkleRoot}>Root: {formatMerkleRoot(ord.merkleRoot)}</span>
                          <span className="text-amber-300 font-bold">{ord.priceDig} $DIG ({ord.priceXch} XCH)</span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Split: Creator {(Number(wf.allocations.directCreator.amount) / 1000).toFixed(1)} • Cited {(Number(wf.allocations.upstreamCited.totalAmount) / 1000).toFixed(1)} • Root {(Number(wf.allocations.foundationalRoot.amount) / 1000).toFixed(1)} • Canary {(Number(wf.allocations.canaryVerifier.amount) / 1000).toFixed(1)} $DIG
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Ring-0 Antibody Underwriting Bond Staking Sanctuary */}
              <div className="holographic-panel p-6 rounded-3xl border border-cyan-500/40 space-y-4">
                <div>
                  <h3 className="text-base font-extrabold text-white font-sans">
                    Ring-0 Antibody Staking Sanctuary ($DIG Underwriting Bonds)
                  </h3>
                  <p className="text-xs text-slate-400 font-sans">
                    Stake $DIG CAT2 bonds to underwrite Ring-0 prompt-injection &amp; safety antibodies (100% slash risk on false-positive censorship).
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    try {
                      stakeAntibodyUnderwritingBond({
                        antibodyId: `AB-RING0-${Date.now().toString(36).toUpperCase()}`,
                        patternSummary: abPatternInput || 'Indirect MCP tool escalation vector',
                        stakedDig: Number(abStakeDigInput)
                      });
                      setAbPatternInput('');
                      setAbStakeMsg('Staked Ring-0 Antibody Underwriting Bond intent.');
                      setParityTick(t => t + 1);
                    } catch (err) {
                      setAbStakeMsg(err.message);
                    }
                  }}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
                >
                  <input
                    type="text"
                    placeholder="Antibody signature summary..."
                    value={abPatternInput}
                    onChange={(e) => setAbPatternInput(e.target.value)}
                    className="sm:col-span-2 bg-slate-950 border border-cyan-500/30 rounded-xl px-3 py-2 text-white"
                  />
                  <input
                    type="number"
                    min="50"
                    value={abStakeDigInput}
                    onChange={(e) => setAbStakeDigInput(e.target.value)}
                    aria-label="Stake amount in DIG"
                    className="bg-slate-950 border border-cyan-500/30 rounded-xl px-3 py-2 text-amber-300"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-extrabold cursor-pointer"
                  >
                    Stake $DIG Bond
                  </button>
                </form>
                {abStakeMsg && <div className="text-emerald-300 text-xs">{abStakeMsg}</div>}

                <div className="space-y-2">
                  {getAntibodyUnderwritingStakes().map((st) => (
                    <div key={st.id} className="p-3 rounded-xl bg-black/50 border border-cyan-500/20 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-cyan-300 font-bold">{st.antibodyId}</span>
                        <span className="ml-2 text-slate-300 font-sans">{st.patternSummary}</span>
                      </div>
                      <span className="text-amber-300 font-bold">
                        {st.stakedDig} $DIG • {(st.aprBps / 100).toFixed(2)}% APR • {st.slashRiskPct}% FP Slash
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* NFT Grid (Matching boson Pages/Nfts/Marketplace.jsx) */}
          {selectedAssetCategory !== 'liquidish' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredOffers.length > 0 ? (
              <>
                {displayedOffers.map((nft) => (
                  <div
                    key={nft.id}
                    onClick={() => handleOpenDetail(nft)}
                    className="holographic-panel rounded-3xl overflow-hidden border border-violet-500/30 hover:border-cyan-400/60 shadow-[0_0_20px_rgba(139,92,246,0.15)] hover:shadow-[0_0_30px_rgba(0,255,255,0.25)] transition-all duration-500 flex flex-col justify-between group cursor-pointer"
                  >
                    <div className="space-y-4">
                      {/* High-Res Artwork Container */}
                      <div className="aspect-square bg-gradient-to-br from-violet-950 via-cyan-950 to-black relative overflow-hidden p-4 flex items-center justify-center">
                        <img
                          src={nft.image}
                          alt={nft.title}
                          className="w-full h-full object-cover rounded-2xl group-hover:scale-105 transition-transform duration-700 shadow-[0_0_25px_rgba(0,255,255,0.3)]"
                        />
                        <div className="absolute top-4 right-4 flex flex-col items-end gap-1.5 font-mono">
                          {nft.isSold ? (
                            <span className="bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1 shadow-[0_0_12px_rgba(16,185,129,0.5)]">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" /> SOLD
                            </span>
                          ) : nft.listingType === 'auction' ? (
                            <span className="bg-pink-950/90 border border-pink-500/60 text-pink-300 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                              AUCTION
                            </span>
                          ) : (
                            <span className="bg-cyan-950/90 border border-cyan-500/60 text-cyan-300 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                              FOR SALE
                            </span>
                          )}
                          <div className="bg-black/80 rounded-full px-2.5 py-1 flex items-center border border-yellow-500/30 text-yellow-300 text-[10px] font-bold">
                            <Star className="w-3 h-3 mr-1 fill-yellow-400" /> {nft.popularityScore}
                          </div>
                        </div>
                      </div>

                      {/* Card Body Details */}
                      <div className="px-5 space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="text-cyan-400 font-bold uppercase tracking-widest truncate">{nft.collection}</span>
                          <span className="text-violet-300 font-semibold">#{nft.field}</span>
                        </div>

                        <h3 className="font-extrabold text-white text-base group-hover:text-cyan-300 transition-colors font-sans truncate">
                          {nft.title}
                        </h3>

                        <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed font-sans">
                          {nft.description}
                        </p>
                      </div>
                    </div>

                    {/* Price & Action Bar */}
                    <div className="p-5 pt-3 space-y-3 font-mono">
                      <div className="flex items-center justify-between pt-3 border-t border-violet-500/20">
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase tracking-widest">Price</div>
                          <div className="font-bold text-cyan-300 text-sm">{nft.price} XCH</div>
                        </div>
                        <span className="text-xs font-bold text-cyan-400 group-hover:translate-x-1 transition-transform">
                          Provenance →
                        </span>
                      </div>

                      <button
                        onClick={(e) => handleOpenAcceptConfirm(nft, e)}
                        disabled={isAccepting || nft.isSold}
                        className={`w-full py-2.5 rounded-full text-xs font-extrabold uppercase flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          nft.isSold
                            ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-80'
                            : 'btn-quantum-primary shadow-[0_0_15px_rgba(0,255,255,0.3)] disabled:opacity-50 disabled:cursor-not-allowed'
                        }`}
                      >
                        {nft.isSold ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            <span>SWAP EXECUTED (SOLD)</span>
                          </>
                        ) : (
                          <>
                            <ArrowUpRight className="w-4 h-4 text-black" />
                            <span>{isAccepting ? 'Processing...' : 'Accept'}</span>
                          </>
                        )}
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
                      ↓ Load Next DIG DataStore Chunk ({filteredOffers.length - visibleCount} remaining)
                    </button>
                  ) : (
                    <div className="text-slate-400 text-xs flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>All local relay NFT offer files loaded</span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="col-span-full holographic-panel p-16 rounded-3xl border border-violet-500/20 text-center space-y-3 font-sans">
                <Shield className="w-12 h-12 text-cyan-400/40 mx-auto animate-pulse" />
                <h3 className="text-xl font-bold text-white">No Active Marketplace Listings</h3>
                <p className="text-slate-400 text-xs font-mono">No marketplace assets match your search query or filter criteria.</p>
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {/* VIEW 2: DETAILED NFT PROVENANCE INSPECTOR (Matching boson Pages/Nfts/Show.jsx) */}
      {activeTab === 'offers' && activeView === 'detail' && selectedNft && (
        <div className="space-y-6 font-mono">
          <button
            onClick={handleBackToList}
            className="flex items-center gap-2 text-xs text-cyan-400 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            ← Back to Marketplace & Offers
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Media & Identification Column (5 Cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Artwork Media Box */}
              <div className="holographic-panel p-4 rounded-3xl border border-cyan-400/40 shadow-[0_0_35px_rgba(0,255,255,0.2)] bg-black/90 relative">
                <img
                  src={selectedNft.image}
                  alt={selectedNft.title}
                  className="w-full h-auto object-contain max-h-[500px] rounded-2xl"
                />
                {selectedNft.rarity && (
                  <span className="absolute top-6 left-6 bg-black/80 backdrop-blur-md border border-amber-400/60 text-amber-300 text-xs font-bold px-3 py-1 rounded-full shadow-[0_0_15px_rgba(251,191,36,0.3)]">
                    {selectedNft.rarity} Rarity
                  </span>
                )}
              </div>

              {/* On-Chain Chia Technical Identifiers Card */}
              <div className="holographic-panel p-6 rounded-3xl border border-violet-500/30 space-y-4 text-xs">
                <h3 className="font-bold text-white flex items-center text-xs uppercase tracking-wider font-sans">
                  <ShieldCheck className="w-4 h-4 mr-2 text-cyan-400" />
                  On-Chain Chia Technical Identifiers
                </h3>

                <div className="space-y-3 font-mono">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 uppercase">Chia NFT Launcher ID</span>
                      {selectedNft.chiaNftId && (
                        <a
                          href={getExplorerUrl(selectedNft.chiaNftId, 'nft', activeNetwork)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-cyan-400 hover:underline hover:text-cyan-300 inline-flex items-center gap-1 font-sans"
                        >
                          View on Mintgarden ↗
                        </a>
                      )}
                    </div>
                    <div className="flex items-center justify-between bg-black/60 p-2.5 rounded-xl border border-violet-500/20 mt-1">
                      <span className="text-cyan-300 font-semibold truncate max-w-[260px]">
                        {selectedNft.chiaNftId || '— not minted on-chain (local asset)'}
                      </span>
                      {selectedNft.chiaNftId && (
                        <button
                          onClick={() => copyToClipboard(selectedNft.chiaNftId, setCopiedLauncherId)}
                          className="text-violet-300 hover:text-white p-1 cursor-pointer"
                          title="Copy Launcher ID"
                        >
                          {copiedLauncherId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between items-center bg-black/40 p-2.5 rounded-xl border border-violet-500/20">
                    <span className="text-slate-400 text-[11px]">Royalty Rate</span>
                    <span className="text-cyan-300 font-bold">{selectedNft.royaltyPercentage}%</span>
                  </div>

                  <div className="flex justify-between items-center bg-black/40 p-2.5 rounded-xl border border-violet-500/20">
                    <span className="text-slate-400 text-[11px]">Mint Timestamp</span>
                    <span className="text-slate-300">{selectedNft.mintTimestamp || '—'}</span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 uppercase">Coin ID</span>
                      {selectedNft.chiaCoinId && (
                        <a
                          href={getExplorerUrl(selectedNft.chiaCoinId, 'coin', activeNetwork)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-cyan-400 hover:underline hover:text-cyan-300 inline-flex items-center gap-1 font-sans"
                        >
                          View on Spacescan ↗
                        </a>
                      )}
                    </div>
                    <div className="text-slate-400 truncate bg-black/40 p-2 rounded-xl border border-violet-500/20 text-[11px] mt-1">
                      {selectedNft.chiaCoinId || '—'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Metadata, Traits, Provenance & Execution Column (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              {/* Asset Title & Description Header */}
              <div className="holographic-panel p-6 sm:p-8 rounded-3xl space-y-4 border-cyan-500/30">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-300 text-xs font-bold">
                    #{selectedNft.field}
                  </span>
                  <span className="text-xs text-slate-400">Creator: <span className="text-cyan-300">{selectedNft.makerName}</span></span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-sans">{selectedNft.title}</h1>
                <p className="text-slate-300 text-xs leading-relaxed font-sans">{selectedNft.description}</p>
              </div>

              {/* Attributes & Traits Grid Card */}
              <div className="holographic-panel p-6 rounded-3xl border border-violet-500/30 space-y-4">
                <h3 className="font-bold text-white flex items-center text-xs uppercase tracking-wider font-sans">
                  <BarChart className="w-4 h-4 mr-2 text-cyan-400" />
                  Attributes & Traits Metadata
                </h3>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  {selectedNft.attributes && selectedNft.attributes.map((attr, idx) => (
                    <div key={idx} className="bg-black/60 border border-violet-500/20 p-3.5 rounded-2xl text-center space-y-1">
                      <div className="text-[10px] text-cyan-400 uppercase font-mono">{attr.trait_type}</div>
                      <div className="font-extrabold text-white font-sans">{attr.value}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Provenance & Transaction History Ledger Card */}
              <div className="holographic-panel p-6 rounded-3xl border border-violet-500/30 space-y-4 text-xs">
                <h3 className="font-bold text-white flex items-center text-xs uppercase tracking-wider font-sans">
                  <History className="w-4 h-4 mr-2 text-cyan-400" />
                  Provenance & Blockchain Event Ledger
                </h3>

                <div className="space-y-3">
                  {selectedNft.provenance && selectedNft.provenance.map((prov, idx) => (
                    <div key={idx} className="bg-black/60 p-3.5 rounded-2xl border border-violet-500/20 flex items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="font-bold text-white font-sans">{prov.event}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                          <span>Tx / Coin:</span>
                          {prov.fullTxId || prov.coinId || prov.txId || selectedNft.chiaCoinId ? (
                            <a
                              href={
                                prov.explorerUrl && !prov.explorerUrl.includes('/tx/')
                                  ? prov.explorerUrl
                                  : getExplorerUrl(
                                      prov.fullTxId || prov.coinId || (prov.txId && !prov.txId.includes('...') ? prov.txId : selectedNft.chiaCoinId),
                                      'coin',
                                      prov.network || activeNetwork
                                    )
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-cyan-400 hover:underline hover:text-cyan-300 font-mono"
                              title={prov.fullTxId || prov.coinId || prov.txId || selectedNft.chiaCoinId}
                            >
                              {prov.txId || (prov.fullTxId ? `${prov.fullTxId.substring(0, 14)}...` : (selectedNft.chiaCoinId ? `${selectedNft.chiaCoinId.substring(0, 14)}...` : '—'))} ↗
                            </a>
                          ) : (
                            <span>—</span>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-cyan-300 shrink-0">{prov.date}</span>
                    </div>
                  ))}
                  {(!selectedNft.provenance || selectedNft.provenance.length === 0) && (
                    <div className="text-[11px] text-slate-500 font-mono">No on-chain events recorded for this local asset.</div>
                  )}
                </div>
              </div>

              {/* Atomic Offer Swap Execution Box */}
              <div className="holographic-panel p-6 rounded-3xl border-cyan-500/40 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 uppercase text-[10px]">
                    {selectedNft.listingType === 'auction' ? 'Auction Reserve / High Bid' : 'Atomic Swap Price'}
                  </span>
                  <span className="text-2xl font-extrabold text-cyan-300 font-mono">
                    {(() => {
                      const bids = getNftBids(selectedNft.id);
                      const top = bids[0]?.amountXch;
                      return top ? `${top} XCH` : `${selectedNft.price} XCH`;
                    })()}
                  </span>
                </div>

                {/* Timed Auction Bidding Panel */}
                {selectedNft.listingType === 'auction' && !selectedNft.isSold && (
                  <div className="p-4 rounded-2xl bg-pink-950/30 border border-pink-500/40 space-y-3 font-mono">
                    <div className="font-bold text-pink-300 uppercase text-[11px]">
                      Timed Chia .offer Auction Bidding
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Enter higher XCH bid..."
                        value={bidAmountInput}
                        onChange={(e) => setBidAmountInput(e.target.value)}
                        className="flex-1 bg-slate-950 border border-pink-500/40 rounded-xl px-3 py-2 text-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            setBidError('');
                            placeNftBid({
                              listingId: selectedNft.id,
                              currentFloorXch: Number(selectedNft.price) || 0,
                              bidAmountXch: Number(bidAmountInput),
                              bidder: '@citizen'
                            });
                            setBidAmountInput('');
                            setParityTick(t => t + 1);
                          } catch (err) {
                            setBidError(err.message);
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold cursor-pointer"
                      >
                        Place Bid
                      </button>
                    </div>
                    {bidError && <div className="text-rose-400 text-[11px]">{bidError}</div>}
                    {getNftBids(selectedNft.id).length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-pink-500/20 text-[11px]">
                        {getNftBids(selectedNft.id).slice(0, 3).map((b, idx) => (
                          <div key={b.id} className="flex justify-between text-slate-300">
                            <span>{idx === 0 ? '★ Leading' : 'Outbid'} • {b.bidder}</span>
                            <span className="text-pink-300 font-bold">{b.amountXch} XCH</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {selectedNft.isSold && (
                  <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 font-mono text-xs flex items-center gap-3 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                    <div>
                      <div className="font-bold text-sm text-white">ATOMIC SWAP COMPLETED</div>
                      <div className="text-slate-300 text-[11px]">This NFT asset has been transferred into your wallet balance. {selectedNft.price} XCH deducted.</div>
                    </div>
                  </div>
                )}

                <button
                  onClick={(e) => handleOpenAcceptConfirm(selectedNft, e)}
                  disabled={isAccepting || selectedNft.isSold}
                  className={`w-full py-3.5 rounded-2xl text-xs uppercase font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    selectedNft.isSold
                      ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-80'
                      : 'btn-quantum-primary shadow-[0_0_20px_rgba(0,255,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed'
                  }`}
                >
                  {selectedNft.isSold ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      OFFER COMPLETED (NFT IN WALLET)
                    </>
                  ) : (
                    <>
                      <ArrowUpRight className="w-4 h-4 text-black" />
                      {isAccepting ? 'Processing...' : 'Accept'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setPendingBurnNft(selectedNft)}
                  className="w-full py-2.5 rounded-2xl border border-rose-500/40 bg-rose-950/40 hover:bg-rose-950/70 text-rose-300 font-mono text-xs font-bold cursor-pointer"
                >
                  Provably Burn NFT (Zero-Puzzle Burn Address)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: CREATE OFFER FORM */}
      {activeTab === 'create' && (
        <div className="holographic-panel p-6 sm:p-8 rounded-3xl max-w-xl mx-auto space-y-6 border-cyan-500/40 font-mono text-xs">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white font-sans">Generate Chia Offer File (.offer)</h3>
            <p className="text-xs text-slate-400 font-mono">Offer your asset for swap without locking funds in smart contracts</p>
          </div>

          <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4 text-[11px] text-slate-300">
            <div className="text-amber-300 font-bold uppercase tracking-wider text-[10px]">Offer generation unavailable in-browser</div>
            <p className="leading-relaxed">
              A real non-custodial Chia `.offer` can only be produced by a synced, funded wallet
              (`create_offer_for_ids`). This client never fabricates offer payloads.
            </p>
            <p className="leading-relaxed">
              Use the Import tab to parse and execute a real `offer1...` string.
            </p>
          </div>
        </div>
      )}

      {/* VIEW 4: ACCEPT / IMPORT OFFER FILE */}
      {activeTab === 'import' && (
        <div className="holographic-panel p-6 sm:p-8 rounded-3xl max-w-xl mx-auto space-y-6 border-cyan-500/40 font-mono text-xs">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white font-sans">Accept / Import Atomic .offer File</h3>
            <p className="text-xs text-slate-400">Parse and execute zero-escrow P2P atomic swaps on testnet11</p>
          </div>

          <div className="space-y-3">
            <textarea
              rows={5}
              placeholder="Paste offer1... payload string here"
              value={inputOfferStr}
              onChange={(e) => setInputOfferStr(e.target.value)}
              className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-cyan-300 placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-mono"
            />
            <button
              onClick={handleParseInputOffer}
              disabled={!inputOfferStr.trim()}
              className="w-full btn-quantum-primary py-3 rounded-xl text-xs uppercase font-extrabold cursor-pointer disabled:opacity-50"
            >
              Parse Offer Payload
            </button>
          </div>

          {parsedOfferInfo && (
            <div className="p-4 rounded-2xl bg-black/60 border border-cyan-500/30 space-y-3">
              <div className="font-bold text-white text-sm font-sans">Parsed Atomic Offer Summary</div>
              {parsedOfferInfo.displayOnly ? (
                <div className="text-slate-300 text-xs leading-relaxed">
                  Valid Bech32m CLVM SpendBundle (<span className="text-cyan-300 font-mono">{parsedOfferInfo.encoding}</span>). Maker coin spends and CAT TAIL asset IDs are verified below via the Chia gateway without client-side payload fabrication.
                </div>
              ) : (
                <>
                  <div className="text-slate-300">
                    Offered Asset:{' '}
                    <span className="text-cyan-300">
                      {parsedOfferInfo.offered?.name || 'Unknown'} ({parsedOfferInfo.offered?.type || 'Asset'})
                    </span>
                  </div>
                  <div className="text-slate-300">
                    Requested Asset:{' '}
                    <span className="text-cyan-300">
                      {parsedOfferInfo.requested?.amount ?? '—'} {parsedOfferInfo.requested?.name || 'XCH'}
                    </span>
                  </div>
                </>
              )}

              {isInspectingOffer && (
                <div className="p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-[11px] text-cyan-200 flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Verifying maker coin liveness, expiry &amp; CAT2 asset_id on-chain…</span>
                  <progress className="sr-only">Inspecting on-chain offer</progress>
                </div>
              )}

              {!isInspectingOffer && offerInspection && (() => {
                const isCriticalHazard =
                  offerInspection.status === 'STALE_OR_TAKEN' ||
                  offerInspection.status === 'EXPIRED' ||
                  offerInspection.hasCounterfeitCat ||
                  offerInspection.bidiSpoofDetected ||
                  offerInspection.homoglyphSpoofDetected;

                return (
                  <div
                    role={isCriticalHazard ? 'alert' : 'status'}
                    aria-live={isCriticalHazard ? undefined : 'polite'}
                    className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${
                      isCriticalHazard
                        ? 'bg-rose-950/70 border-rose-500/50 text-rose-200'
                        : offerInspection.status === 'LIVE'
                          ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                          : 'bg-slate-900/80 border-violet-500/30 text-slate-300'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between gap-2">
                      <span>
                        On-Chain Offer Status: <span className="uppercase">{offerInspection.status}</span>
                      </span>
                      <span className="text-[10px] opacity-80">Source: {offerInspection.source}</span>
                    </div>
                    {offerInspection.alreadySpentCoins?.length > 0 && (
                      <div>
                        Spent Maker Coins: {offerInspection.alreadySpentCoins.map(c => formatMerkleRoot(c)).join(', ')}
                      </div>
                    )}
                    {(offerInspection.expiredByHeight || offerInspection.expiredByTime) && (
                      <div>Offer ASSERT_BEFORE_* expiration deadline has passed on-chain.</div>
                    )}
                    {offerInspection.hasCounterfeitCat && (
                      <div>Counterfeit CAT2 Warning: Claimed token ticker does not match the pinned TAIL asset_id!</div>
                    )}
                    {(offerInspection.bidiSpoofDetected || offerInspection.homoglyphSpoofDetected) && (
                      <div>Unicode Bidi or mixed-script homoglyph spoofing detected in offer metadata!</div>
                    )}
                    {dynamicTakeOfferFee?.ok && (
                      <div className="text-cyan-200">
                        Dynamic Fee Quote (721.4M CLVM cost): {dynamicTakeOfferFee.recommendedXch} XCH ({dynamicTakeOfferFee.recommendedMojos} mojos)
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400 pt-1">
                      Maker-only preview &amp; TOCTOU notice: confirm exact coin amounts in your wallet prompt before signing.
                    </div>
                  </div>
                );
              })()}

              <button
                onClick={() =>
                  handleAcceptOffer(
                    inputOfferStr,
                    dynamicTakeOfferFee?.ok ? Number(dynamicTakeOfferFee.recommendedXch) || 0 : 0
                  )
                }
                disabled={
                  isAccepting ||
                  offerInspection?.status === 'STALE_OR_TAKEN' ||
                  offerInspection?.status === 'EXPIRED' ||
                  offerInspection?.hasCounterfeitCat
                }
                className="w-full btn-quantum-primary py-3 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ArrowUpRight className="w-4 h-4 text-black" aria-hidden="true" />
                {isAccepting ? 'Executing Swap...' : 'Execute Atomic Swap On-Chain'}
              </button>
            </div>
          )}

          {offerParseError && (
            <div className="p-4 rounded-2xl bg-red-950/80 border border-red-500/50 text-red-300 font-mono text-xs">
              <div className="font-bold text-sm font-sans">Offer Parse Error</div>
              <div>{offerParseError}</div>
            </div>
          )}
        </div>
      )}

      {/* Accept Offer Confirmation Modal (Show View) */}
      {pendingAcceptNft && pendingOfferSummary && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div
            className="holographic-panel p-6 sm:p-8 rounded-3xl max-w-lg w-full space-y-4 border-cyan-500/40 relative shadow-[0_0_40px_rgba(0,255,255,0.3)] max-h-[90vh] overflow-y-auto"
            role="dialog"
            aria-label="Accept Atomic Offer"
          >
            <button
              onClick={() => setPendingAcceptNft(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-black/60 border border-cyan-500/40 text-slate-400 hover:text-white"
              aria-label="Close offer confirmation"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Network and Extension Target Badge */}
            <div className="flex items-center justify-between text-[11px] font-mono bg-black/60 p-2.5 rounded-xl border border-cyan-500/30">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                Network: <strong>{activeNetwork === 'mainnet' ? 'Chia Mainnet' : 'Chia Testnet11'}</strong>
              </span>
              {isChiaWalletInstalled ? (
                <span className="text-emerald-400 font-bold">Extension Ready</span>
              ) : (
                <span className="text-slate-400">P2P Node Relay</span>
              )}
            </div>

            {/* Asset to receive — top of the modal. The price pill overlays the
                artwork below; without artwork it renders inline here. */}
            <div className="pr-8">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Asset You Will Receive</div>
              <div className="flex items-center gap-2 flex-wrap">
                <Tag className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="text-base font-bold text-white">{pendingOfferSummary.assetName}</span>
                <span className="text-[10px] font-mono bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-500/40">{pendingOfferSummary.assetType}</span>
                {!pendingAcceptNft.image && (
                  <span className="ml-auto font-mono text-sm font-extrabold text-emerald-300">
                    {pendingOfferSummary.priceAmount} {pendingOfferSummary.priceToken}
                  </span>
                )}
              </div>
            </div>

            {/* NFT artwork — the backdrop fully covers the listing, so show the
                artwork to confirm the exact asset. Price pill overlays top-right. */}
            {pendingAcceptNft.image && (
              <div className="relative">
                <div className="rounded-2xl overflow-hidden border border-cyan-400/40 bg-gradient-to-br from-violet-950 via-cyan-950 to-black shadow-[0_0_25px_rgba(0,255,255,0.2)]">
                  <img
                    src={pendingAcceptNft.image}
                    alt={pendingAcceptNft.title || 'NFT artwork'}
                    className="w-full h-44 object-cover"
                  />
                </div>
                <span className="absolute top-3 right-3 bg-black/85 backdrop-blur-md border border-emerald-400/60 text-emerald-300 font-mono text-sm font-bold px-3 py-1.5 rounded-full shadow-[0_0_15px_rgba(16,185,129,0.4)]">
                  {pendingOfferSummary.priceAmount} {pendingOfferSummary.priceToken}
                </span>
              </div>
            )}

            {/* Seller + optional fee/nonce from the parsed payload */}
            <div className="p-3.5 rounded-2xl bg-black/60 border border-violet-500/30 space-y-1 font-mono text-xs">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Seller</div>
              <div className="font-bold text-white font-sans">{pendingOfferSummary.sellerName}</div>
              <div className="text-slate-400 break-all">{pendingOfferSummary.sellerAddress}</div>
              {pendingOfferSummary.fee != null && (
                <div className="text-slate-400">
                  Network Fee: <span className="text-slate-300">{pendingOfferSummary.fee} XCH</span>
                  {pendingOfferSummary.nonce != null && <> · Nonce: <span className="text-slate-300">{pendingOfferSummary.nonce}</span></>}
                </div>
              )}
              {dynamicTakeOfferFee?.ok && (
                <div className="text-cyan-300 text-[11px]">
                  Dynamic Est. (721.4M CLVM): {dynamicTakeOfferFee.recommendedXch} XCH
                </div>
              )}
            </div>

            {pendingOfferSummary.hasRawOffer && !isInspectingOffer && offerInspection && (
              <div
                role={
                  offerInspection.status === 'STALE_OR_TAKEN' ||
                  offerInspection.status === 'EXPIRED' ||
                  offerInspection.hasCounterfeitCat
                    ? 'alert'
                    : 'status'
                }
                className={`p-3 rounded-2xl border font-mono text-[11px] space-y-1 ${
                  offerInspection.status === 'STALE_OR_TAKEN' ||
                  offerInspection.status === 'EXPIRED' ||
                  offerInspection.hasCounterfeitCat
                    ? 'bg-rose-950/70 border-rose-500/50 text-rose-200'
                    : offerInspection.status === 'LIVE'
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                      : 'bg-black/60 border-cyan-500/30 text-slate-300'
                }`}
              >
                <div className="font-bold flex items-center justify-between">
                  <span>Chia-for-Agents Liveness: {offerInspection.status}</span>
                  <span className="text-[10px] opacity-80">{offerInspection.source}</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  Maker-only preview • Verify taker inputs in wallet prompt (TOCTOU DOUBLE_SPEND guarded).
                </div>
              </div>
            )}

            {/* Transparency notice if raw payload encounters a parse error */}
            {pendingOfferSummary.parseError && (
              <div className="text-[11px] text-amber-200/80 leading-snug">
                Raw .offer payload could not be parsed (<span className="font-mono text-amber-100">{pendingOfferSummary.parseError}</span>). Details derived from listing metadata.
              </div>
            )}

            {/* Fallback offer created row only if QR code cannot be rendered */}
            {!offerQrValue && pendingOfferSummary.timestamp != null && (
              <div className="text-[11px] text-slate-400 font-mono">
                Offer created: <span className="text-slate-300">{new Date(pendingOfferSummary.timestamp).toLocaleString()}</span>
              </div>
            )}

            {/* Offer file as a scannable QR — accept offline in a third-party Chia wallet */}
            {offerQrValue && (
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-black/60 border border-cyan-500/30">
                <div className="bg-white p-2 rounded-xl shrink-0">
                  <QRCodeSVG
                    value={offerQrValue}
                    size={132}
                    level="L"
                    marginSize={1}
                    title="Atomic offer file — scan to accept offline in a Chia wallet"
                    className="qrcode-offer block"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  {pendingOfferSummary.timestamp != null && (
                    <div className="text-[11px] text-slate-400 font-mono leading-tight">
                      Offer created: <span className="text-slate-300">{new Date(pendingOfferSummary.timestamp).toLocaleString()}</span>
                    </div>
                  )}
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 pt-0.5">Accept Offline</div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Scan with a third-party Chia wallet to sign and accept this offer offline.
                  </p>
                </div>
              </div>
            )}
            {/* Actions — download the offer file, or confirm the swap */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                onClick={() => setPendingAcceptNft(null)}
                disabled={isAccepting}
                className="flex-1 py-3 rounded-xl text-xs uppercase font-extrabold border border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              {pendingOfferSummary.hasRawOffer && (
                <button
                  onClick={() => handleDownloadOffer(pendingAcceptNft, pendingOfferSummary)}
                  className="flex-1 py-3 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-2 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10 hover:text-cyan-200 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              )}
              <button
                onClick={handleConfirmAccept}
                disabled={isAccepting}
                className="flex-1 btn-quantum-primary py-3 rounded-xl text-xs uppercase font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isAccepting ? (
                  'Executing Swap...'
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 text-black" />
                    Accept
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create CHIP-0007 NFT Collection Modal — Strictly anchored per AGENTS.md Rule 3.1 */}
      {showCreateColModal && (
        <div
          aria-labelledby="nft-create-col-title"
          className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overscroll-contain"
        >
          <div className="holographic-panel w-full max-w-md rounded-3xl p-6 border border-cyan-500/40 space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between">
              <h3 id="nft-create-col-title" className="text-base font-extrabold text-white font-sans">
                Register CHIP-0007 NFT Collection
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateColModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!colName.trim()) return;
                createNftCollection({
                  name: colName,
                  symbol: colSymbol,
                  royaltyBps: Number(colRoyalty) || 500
                });
                setCollections(getNftCollections());
                setColName('');
                setShowCreateColModal(false);
              }}
              className="space-y-3"
            >
              <input
                type="text"
                autoFocus
                placeholder="Collection Name"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                className="w-full bg-slate-950 border border-cyan-500/30 rounded-xl px-3 py-2 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Symbol (HNFT)"
                  value={colSymbol}
                  onChange={(e) => setColSymbol(e.target.value)}
                  className="bg-slate-950 border border-cyan-500/30 rounded-xl px-3 py-2 text-white"
                />
                <input
                  type="number"
                  placeholder="Royalty bps (500)"
                  value={colRoyalty}
                  onChange={(e) => setColRoyalty(e.target.value)}
                  className="bg-slate-950 border border-cyan-500/30 rounded-xl px-3 py-2 text-amber-300"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateColModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-cyan-400 text-black font-extrabold cursor-pointer"
                >
                  Create Collection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Provable Burn NFT Confirmation Modal — autoFocus on safe Cancel button per `dialog` guide */}
      {pendingBurnNft && (
        <div
          aria-labelledby="nft-burn-modal-title"
          className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overscroll-contain"
        >
          <div className="holographic-panel w-full max-w-md rounded-3xl p-6 border border-rose-500/40 space-y-4 font-mono text-xs">
            <h3 id="nft-burn-modal-title" className="text-base font-extrabold text-white font-sans">
              Provably Burn &ldquo;{pendingBurnNft.title}&rdquo;?
            </h3>
            <p className="text-slate-300 font-sans text-xs">
              Transfers the NFT intent to Chia&apos;s canonical unspendable zero-puzzle burn address (
              <code>xch1qqqq...e8mvy</code>) and removes it from active marketplace listings.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setPendingBurnNft(null)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  burnNftItem({ listingId: pendingBurnNft.id, nftId: pendingBurnNft.chiaNftId || pendingBurnNft.id });
                  setPendingBurnNft(null);
                  setSelectedNft(null);
                  setActiveView('list');
                  setParityTick(t => t + 1);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold cursor-pointer"
              >
                Confirm Burn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
