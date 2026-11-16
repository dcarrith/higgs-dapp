import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { createDataLayerStore } from '../services/chiaOfferService';
import {
  getActiveNetwork,
  setActiveNetwork,
  isChiaWalletInstalled,
  takeOfferViaExtension,
  takeOfferViaNode,
  chiaSignMessage,
  verifyDataLayerValue,
  anchorDataLayerRecord,
  getExplorerUrl
} from '../services/chiaRpcService';
import { pushDataStoreUpdate, fetchRemoteDataStores, subscribeToDigRelay, subscribeToStreamableRelay } from '../services/digNetworkService';
import { getXcHandleForAddress, isXcHandleRegistered, isXcHandleOwnedBy, normalizeXcHandle, resolveXcHandle, formatDisplayHandle, calculateXcHandleFee, registerXcHandle as registerXcHandleService } from '../services/xcHandleService';
import { getStoredNotBotIdentity, saveNotBotIdentity, clearNotBotIdentity, verifyNotBotPresentation } from '../services/notBotService';
import { getDbrainConfig, saveDbrainConfig } from '../services/dbrainService';
import {
  sanitizeBoson,
  mergeBosonLists,
  mergeNftLists,
  mergeDataStores,
  saveStoresToPersistentStorage,
  loadStoresFromLocalStorage,
  loadStoresFromIndexedDb,
  recordRetractedBosonId,
  isBosonRetracted,
  getRetractedBosonIds
} from '../services/digStorageService';

const WalletContext = createContext();

// Initial Seeded DIG DataStores Payload Records with historical static dates
const INITIAL_BOSONS_SEED = [
  {
    id: 'boson_103',
    author: 'xch1a8f9e0d1c2b3a4f5e6d7c8b9a0f1e2d3c4b5a6',
    authorName: 'BioHazard_Dev',
    content: 'Graphic medical trauma simulation: battlefield injury surgery with detailed incisions and bloodstream hemorrhage analysis.',
    timestamp: 'Aug 2, 2026',
    createdAt: '2026-08-02T14:00:00.000Z',
    createdAtTimestamp: 1785679200000,
    updatedAtTimestamp: 1785679200000,
    likes: 31,
    entangles: 8,
    signature: '0x3f8a...12d4',
    merkleRoot: '0x9e12...4a88',
    synced: true,
    contentRating: 'mature_18',
    safetyCategory: 'violence_gore',
    requiresAgeVerification: true,
    isMature: true,
    security_policies: {
      verification_provider: 'not.bot',
      active_threshold: 'age_over_18',
      polymorphic_rules: {
        age_over_13: { action: 'allow_merge', fallback: 'sandbox_content' },
        age_over_18: { action: 'allow_merge', fallback: 'sandbox_content' },
        age_over_21: { action: 'allow_merge', fallback: 'drop_capsule' }
      }
    },
    replies: [
      {
        id: 'r_mat_1',
        author: 'xch1z9y8x7w6v5u4t3s2r1q0p9o8n7m6l5k4j3h2',
        authorName: 'SurgicalAI_Researcher',
        text: 'Reviewing raw surgical artery incision prompt parameters and volumetric coagulation rates.',
        timestamp: 'Aug 2, 2026',
        createdAt: '2026-08-02T14:10:00.000Z',
        createdAtTimestamp: 1785679800000,
        contentRating: 'mature_18',
        safetyCategory: 'violence_gore',
        requiresAgeVerification: true,
        isMature: true
      },
      {
        id: 'r_mat_2',
        author: 'did:chia:quarky_ai_halo',
        authorName: '@quarky',
        text: '🔬 **Quarky Aegis Analysis**: Anatomical trauma model telemetry verified. 3D vascular reconstruction mesh validated on testnet11.',
        timestamp: 'Aug 2, 2026',
        createdAt: '2026-08-02T14:12:00.000Z',
        createdAtTimestamp: 1785679920000,
        isAi: true,
        contentRating: 'mature_18',
        safetyCategory: 'violence_gore',
        requiresAgeVerification: true,
        isMature: true
      }
    ]
  },
  {
    id: 'boson_102',
    author: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
    authorName: 'Dr. Quantum',
    content: 'Just deployed the Merkle state reconciliation rule for DIG node #142 on testnet11. Superposition latency reduced to 18ms!',
    timestamp: 'Aug 1, 2026',
    createdAt: '2026-08-01T12:00:00.000Z',
    createdAtTimestamp: 1785585600000,
    updatedAtTimestamp: 1785585900000,
    likes: 42,
    entangles: 12,
    signature: '0x8f2a...99e1',
    merkleRoot: '0x4b12...8c90',
    synced: true,
    replies: [
      { id: 'r1', author: 'xch1v7u6...p8', authorName: 'ChiaBuilder_99', text: 'Verified on DataLayer DIG node! Impressive speed.', timestamp: 'Aug 1, 2026', createdAt: '2026-08-01T12:05:00.000Z', createdAtTimestamp: 1785585900000 }
    ]
  },
  {
    id: 'boson_101',
    author: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
    authorName: 'ChiaBuilder_99',
    content: 'Published non-custodial .offer file for Quantum Entanglement NFT #007. Zero escrow, zero contract risk. Inspect on NFT marketplace tab!',
    timestamp: 'Aug 1, 2026',
    createdAt: '2026-08-01T10:00:00.000Z',
    createdAtTimestamp: 1785578400000,
    updatedAtTimestamp: 1785578400000,
    likes: 89,
    entangles: 31,
    signature: '0x1c3a...44b2',
    merkleRoot: '0x7a89...1e23',
    synced: true,
    replies: []
  },
  {
    id: 'boson_100',
    author: 'xch1m2n3b4v5c6x7z8a9s0d1f2g3h4j5k6l7p8o9',
    authorName: 'Prof. DarkEnergy',
    content: 'Observing anomalous sub-atomic particle spin alignment across DIG Mirror Node 04. DataLayer tree hash updated.',
    timestamp: 'Jul 31, 2026',
    createdAt: '2026-07-31T18:00:00.000Z',
    createdAtTimestamp: 1785520800000,
    updatedAtTimestamp: 1785520800000,
    likes: 64,
    entangles: 19,
    signature: '0x9d4e...11a2',
    merkleRoot: '0x3c12...9f88',
    synced: true,
    replies: []
  },
  {
    id: 'boson_99',
    author: 'xch1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9',
    authorName: 'AstroPhysic_Lab',
    content: 'N-body dark matter simulation dataset indexed in the local DIG relay. 10^6 particles synced via relay mirroring (not an on-chain anchor)!',
    timestamp: 'Jul 31, 2026',
    createdAt: '2026-07-31T12:00:00.000Z',
    createdAtTimestamp: 1785499200000,
    updatedAtTimestamp: 1785499200000,
    likes: 112,
    entangles: 45,
    signature: '0x3a4b...99c1',
    merkleRoot: '0x1a2b...5c6d',
    synced: true,
    replies: []
  },
  {
    id: 'boson_98',
    author: 'xch1e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2',
    authorName: 'NodeMaster_US',
    content: 'Added 10 new high-speed mirror nodes in Tokyo and Frankfurt regions. DIG latency dropped under 15ms globally.',
    timestamp: 'Jul 30, 2026',
    createdAt: '2026-07-30T15:00:00.000Z',
    createdAtTimestamp: 1785423600000,
    updatedAtTimestamp: 1785423600000,
    likes: 76,
    entangles: 28,
    signature: '0x7c8d...22f1',
    merkleRoot: '0x8f9a...3b2c',
    synced: true,
    replies: []
  },
  {
    id: 'boson_97',
    author: 'xch1q9w8e7r6t5y4u3i2o1p0a9s8d7f6g5h4j3k2',
    authorName: 'QuantumDev_42',
    content: 'New Chialisp puzzle hash rule compiled for automatic DIG DataStore key-value delta verification.',
    timestamp: 'Jul 29, 2026',
    createdAt: '2026-07-29T11:00:00.000Z',
    createdAtTimestamp: 1785322800000,
    updatedAtTimestamp: 1785322800000,
    likes: 54,
    entangles: 16,
    signature: '0x4e5f...88a1',
    merkleRoot: '0x2b3c...4d5e',
    synced: true,
    replies: []
  },
  {
    id: 'boson_93',
    author: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
    authorName: 'Dr. Quantum',
    content: 'Testing zero-knowledge proof validity for confidential BLS signature aggregations across multi-party DAOs.',
    timestamp: 'Jul 28, 2026',
    createdAt: '2026-07-28T14:00:00.000Z',
    createdAtTimestamp: 1785247200000,
    updatedAtTimestamp: 1785247200000,
    likes: 104,
    entangles: 41,
    signature: '0x55c6...88d9',
    merkleRoot: '0x22a1...33b4',
    synced: true,
    replies: []
  },
  {
    id: 'boson_92',
    author: 'xch1m2n3b4v5c6x7z8a9s0d1f2g3h4j5k6l7p8o9',
    authorName: 'Prof. DarkEnergy',
    content: 'Cosmic microwave background anisotropy map chunk serialized to 512-byte DIG key-value store values.',
    timestamp: 'Jul 27, 2026',
    createdAt: '2026-07-27T09:00:00.000Z',
    createdAtTimestamp: 1785142800000,
    updatedAtTimestamp: 1785142800000,
    likes: 58,
    entangles: 14,
    signature: '0x77f8...99e0',
    merkleRoot: '0x44d3...55c2',
    synced: true,
    replies: []
  },
  {
    id: 'boson_91',
    author: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
    authorName: 'ChiaBuilder_99',
    content: 'Released open-source React SDK components for embedding live Chia DataLayer telemetry widgets.',
    timestamp: 'Jul 26, 2026',
    createdAt: '2026-07-26T16:00:00.000Z',
    createdAtTimestamp: 1785081600000,
    updatedAtTimestamp: 1785081600000,
    likes: 135,
    entangles: 52,
    signature: '0x33b4...66c7',
    merkleRoot: '0x11e2...88f9',
    synced: true,
    replies: []
  },
  {
    id: 'boson_90',
    author: 'xch1e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2',
    authorName: 'NodeMaster_US',
    content: 'HIP-04 compliance check passed for all 48 active North American DIG mirror nodes. 100% uptime.',
    timestamp: 'Jul 25, 2026',
    createdAt: '2026-07-25T11:00:00.000Z',
    createdAtTimestamp: 1784977200000,
    updatedAtTimestamp: 1784977200000,
    likes: 67,
    entangles: 21,
    signature: '0x88d9...11a2',
    merkleRoot: '0x55c2...33b4',
    synced: true,
    replies: []
  },
  {
    id: 'boson_89',
    author: 'xch1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9',
    authorName: 'AstroPhysic_Lab',
    content: 'Spectroscopic red-shift calculations for quasar cluster J1104 (local relay record, no on-chain tree hash).',
    timestamp: 'Jul 24, 2026',
    createdAt: '2026-07-24T13:00:00.000Z',
    createdAtTimestamp: 1784898000000,
    updatedAtTimestamp: 1784898000000,
    likes: 72,
    entangles: 29,
    signature: '0x44e3...99f0',
    merkleRoot: '0x22c1...77d8',
    synced: true,
    replies: []
  },
  {
    id: 'boson_88',
    author: 'xch1q9w8e7r6t5y4u3i2o1p0a9s8d7f6g5h4j3k2',
    authorName: 'QuantumDev_42',
    content: 'Benchmarked Chialisp puzzle execution cost for multi-sig vault spends on Chia testnet11.',
    timestamp: 'Jul 23, 2026',
    createdAt: '2026-07-23T10:00:00.000Z',
    createdAtTimestamp: 1784800800000,
    updatedAtTimestamp: 1784800800000,
    likes: 49,
    entangles: 13,
    signature: '0x99f0...22a1',
    merkleRoot: '0x66d7...44e3',
    synced: true,
    replies: []
  },
  {
    id: 'boson_87',
    author: 'xch1k8j7h6g5f4d3s2a1p0o9i8u7y6t5r4e3w2q1',
    authorName: 'SubAtomic_X',
    content: 'Entanglement teleportation protocol initialized across dual optical fiber channels in Geneva lab.',
    timestamp: 'Jul 22, 2026',
    createdAt: '2026-07-22T08:00:00.000Z',
    createdAtTimestamp: 1784707200000,
    updatedAtTimestamp: 1784707200000,
    likes: 118,
    entangles: 46,
    signature: '0x11b2...33c4',
    merkleRoot: '0x88f9...55d2',
    synced: true,
    replies: []
  }
].map(b => ({
  ...b,
  // Honest: seeded bosons are local demo content — no attestations, no on-chain roots.
  // `synced` reflects local relay mirroring (true) and is preserved.
  signature: null,
  merkleRoot: null
}));

const INITIAL_FERMIONS_SEED = [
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
    content: `# Abstract\n\nChia DataLayer provides a decentralized key-value database backed by on-chain Merkle tree roots. By leveraging atomic state transitions, P2P DIG mirrors achieve high throughput data synchronization without requiring cloud infrastructure.\n\n## 1. Merkle Root Verification\n\nEvery payload update emits a 32-byte Merkle root onto the Chia blockchain. DIG peer nodes sync key-value deltas and verify hash consistency in real-time.\n\n\`\`\`json\n{\n  "store_id": null,\n  "root_hash": null,\n  "mirrors": 0\n}\n\`\`\`\n\n## 2. Superposition Replication Protocol\n\nWhen multiple DIG mirrors publish conflicting key-value state updates, the protocol resolves state collisions by selecting the latest valid spend height verified on testnet11.\n\n## Conclusion\n\nDecentralized state verification guarantees data integrity across quantum superpositions.`,
    storeId: '0x9a8f4e12c9b45678d901e234f567a890b12c34d',
    merkleRoot: '0x4b128c90e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8',
    signature: '0x8f2a99e1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5',
    spendHeight: 421980,
    synced: true,
    likes: 142,
    entangles: 38,
    comments: [
      { id: 'c1', author: '@ChiaBuilder_99', text: 'Excellent mathematical proof for Merkle consensus!', timestamp: '1 hour ago' }
    ]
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
    storeId: '0x3b128c90a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
    merkleRoot: '0x7a891e23f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1',
    signature: '0x1c3a44b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
    spendHeight: 421950,
    synced: true,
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
    storeId: '0x8f125a90b1c2d3e4f5a6b7c8d9e01a2b3c4d5e6f',
    merkleRoot: '0x1a2b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e01a2b3c4d5e6f7a8b9c0d1e2f3a4b5',
    signature: '0x3a4b99c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5',
    spendHeight: 421910,
    synced: true,
    likes: 128,
    entangles: 42,
    comments: []
  },
  {
    id: 'fermion_204',
    slug: 'bls-signature-multi-party-escrowless-swaps-on-chia',
    title: 'BLS Signature Multi-Party Escrowless Swaps on Chia',
    author: 'xch1e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2',
    authorName: 'NodeMaster_US',
    authorUsername: '@NodeMaster',
    authorAvatar: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=400&q=80',
    coverImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
    category: 'Engineering',
    readTime: '7 min read',
    timestamp: '3 days ago',
    excerpt: 'Implementing multi-asset BLS signature aggregation for zero-counterparty risk atomic swaps on testnet11.',
    content: `# BLS Signature Aggregation\n\nBLS signatures allow multiple party obligations to be combined into a single atomic transaction.`,
    storeId: '0x5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e01a2b3c4d5',
    merkleRoot: '0x8f9a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4',
    signature: '0x7c8d22f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e01a2b3c4d5e6f7a8b9c0d1e2f3a4b5c',
    spendHeight: 421880,
    synced: true,
    likes: 84,
    entangles: 19,
    comments: []
  },
  {
    id: 'fermion_205',
    slug: 'chialisp-smart-coin-primitives-for-decentralized-science',
    title: 'Chialisp Smart Coin Primitives for Decentralized Science',
    author: 'xch1z9x8c7v6b5n4m3a2s1d0f9g8h7j6k5l4p3o2',
    authorName: 'ChialispGuru',
    authorUsername: '@ChialispGuru',
    authorAvatar: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=400&q=80',
    coverImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    category: 'Mathematics',
    readTime: '9 min read',
    timestamp: '4 days ago',
    excerpt: 'Formal verification of Lisp-like puzzle trees for stateful research grant distribution and automated peer review payouts.',
    content: `# Formal Verification in Chialisp\n\nChialisp smart coins enforce immutable spent conditions without global state variables.`,
    storeId: '0x2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c',
    merkleRoot: '0x8c7b22e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3',
    signature: '0x3f4e99d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4',
    spendHeight: 421850,
    synced: true,
    likes: 110,
    entangles: 31,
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
    storeId: '0x5d6e11f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4',
    merkleRoot: '0x88f955d2c1b0a9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4',
    signature: '0x11b233c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e01a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8',
    spendHeight: 421820,
    synced: true,
    likes: 135,
    entangles: 49,
    comments: []
  },
  {
    id: 'fermion_207',
    slug: 'hip-04-dig-mirror-node-replication-latency-benchmarks',
    title: 'HIP-04 DIG Mirror Node Replication Latency Benchmarks',
    author: 'xch1e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2',
    authorName: 'NodeMaster_US',
    authorUsername: '@NodeMaster',
    authorAvatar: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=400&q=80',
    coverImage: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1200&q=80',
    category: 'Engineering',
    readTime: '5 min read',
    timestamp: '6 days ago',
    excerpt: 'Comprehensive performance benchmarks comparing global P2P replication speeds across 100+ DIG mirror nodes.',
    content: `# DIG Replication Latency Analysis\n\nBenchmarking latency across North America, Europe, and Asia-Pacific DIG mirror clusters.`,
    storeId: '0x7c4d3e21a0b9c8d7e6f5a4b3c2d1e0f9a8b7c6d5',
    merkleRoot: '0x3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2',
    signature: '0x44e399f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4',
    spendHeight: 421800,
    synced: true,
    likes: 78,
    entangles: 22,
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
    storeId: '0x9a8f4e12c9b45678d901e234f567a890b12c34d',
    merkleRoot: '0x4b128c90e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8',
    signature: '0x8f2a99e1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5',
    spendHeight: 421750,
    synced: true,
    likes: 164,
    entangles: 57,
    comments: []
  },
  {
    id: 'fermion_209',
    slug: 'gravitational-wave-interferometry-signal-processing-on-chia',
    title: 'Gravitational Wave Interferometry Signal Processing on Chia',
    author: 'xch1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9',
    authorName: 'AstroPhysic_Lab',
    authorUsername: '@AstroLab',
    authorAvatar: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80',
    coverImage: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1200&q=80',
    category: 'Astrophysics',
    readTime: '14 min read',
    timestamp: '1 week ago',
    excerpt: 'Real-time analysis of LIGO interferometry strain data recorded into immutable DataLayer key-value trees.',
    content: `# Interferometry Signal Processing\n\nProcessing gravitational strain data directly onto Chia DataLayer stores with cryptographically verified tree roots.`,
    likes: 119,
    entangles: 40,
    comments: []
  },
  {
    id: 'fermion_210',
    slug: 'decentralized-identity-dids-for-scientific-peer-review',
    title: 'Decentralized Identity (DIDs) for Scientific Peer Review',
    author: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
    authorName: 'ChiaBuilder_99',
    authorUsername: '@ChiaBuilder99',
    authorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    coverImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    category: 'Simulation',
    readTime: '8 min read',
    timestamp: '2 weeks ago',
    excerpt: 'Leveraging Chia W3C-compliant DIDs to verify reviewer credentials and issue soulbound citation credentials.',
    content: `# W3C DIDs in Decentralized Science\n\nVerifiable credentials anchored to Chia DIDs eliminate fraudulent peer review attestations.`,
    likes: 92,
    entangles: 27,
    comments: []
  }
].map(f => ({
  ...f,
  // Honest: seeded publications are local demo content — no on-chain store, root, or spend.
  storeId: null,
  merkleRoot: null,
  signature: null,
  spendHeight: null,
  synced: false
}));

const INITIAL_GROUPS_SEED = [
  {
    id: 'grp_101',
    name: 'Quantum DataLayer Researchers',
    slug: 'quantum-datalayer-researchers',
    field: 'DataLayer',
    isDao: true,
    creatorName: 'Dr. Quantum',
    creatorUsername: '@DrQuantum',
    creator: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
    membersCount: 142,
    dataProcessed: '4.2 PB',
    syncRate: '99.9%',
    treasuryXch: 450.5,
    subscriptionFee: 'Free Access',
    description: 'Decentralized collective of DIG node operators and DataLayer Merkle tree researchers optimizing P2P synchronization.',
    bannerImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
    avatarImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
    isJoined: true,
    joinedUsers: ['@DrQuantum', 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0'],
    members: [
      { id: 'm1', name: 'Dr. Quantum', username: '@DrQuantum', address: 'xch1q8x9...', rank: 'Founder', avatar: '' }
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
    creatorName: 'ChiaBuilder_99',
    creatorUsername: '@ChiaBuilder99',
    creator: 'did:chia:builder123',
    membersCount: 89,
    subscriptionFee: '0.05 XCH / mo',
    description: 'Research cluster focused on non-custodial offer files, BLS signature aggregation, and atomic swap protocols.',
    bannerImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    avatarImage: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=400&q=80',
    isJoined: false,
    joinedUsers: ['@ChiaBuilder99'],
    members: [
      { id: 'm1', name: 'ChiaBuilder_99', username: '@ChiaBuilder99', address: 'xch1nftguild...', rank: 'Founder', avatar: '' }
    ]
  },
  {
    id: 'grp_103',
    name: 'Astrophysics & Dark Energy Cluster',
    slug: 'dark-energy',
    field: 'Astrophysics',
    isDao: false,
    creatorName: 'Prof. DarkEnergy',
    creatorUsername: '@DarkEnergy',
    creator: 'did:chia:darkenergy123',
    membersCount: 98,
    subscriptionFee: 'Free Access',
    description: 'Collaborative research working group analyzing gravitational lensing, black hole horizon emissions, and sub-atomic particle spin.',
    bannerImage: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1200&q=80',
    avatarImage: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    isJoined: false,
    joinedUsers: ['@DarkEnergy'],
    members: [
      { id: 'm1', name: 'Prof. DarkEnergy', username: '@DarkEnergy', address: 'xch1astro...', rank: 'Founder', avatar: '' }
    ]
  },
  {
    id: 'grp_104',
    name: 'Neural Quantum Echoes Lab',
    slug: 'neural-quantum-echoes',
    field: 'Physics',
    isDao: false,
    creatorName: 'Quantum_Scholar',
    creatorUsername: '@QuantumScholar',
    creator: 'did:chia:quantum123',
    membersCount: 112,
    subscriptionFee: 'Free Access',
    description: 'Theoretical research group exploring non-local entanglements and quantum decoherence metrics in Web3 protocols.',
    bannerImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
    avatarImage: 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=400&q=80',
    isJoined: true,
    joinedUsers: ['@QuantumScholar', '@DrQuantum'],
    members: [
      { id: 'm1', name: 'Quantum_Scholar', username: '@QuantumScholar', address: 'xch1quantum...', rank: 'Founder', avatar: '' },
      { id: 'm2', name: 'Dr. Quantum', username: '@DrQuantum', address: 'xch1q8x9...', rank: 'Member', avatar: '' }
    ]
  },
  {
    id: 'grp_105',
    name: 'Chia CAT Token Governance Guild',
    slug: 'cat-token-governance',
    field: 'DeFi Protocols',
    isDao: true,
    creatorName: 'CAT_Whale_01',
    creatorUsername: '@CATWhale',
    creator: 'did:chia:catgov123',
    membersCount: 230,
    subscriptionFee: '1.0 XCH / mo',
    description: 'Alliance of CAT token issuers establishing multi-asset liquidity pools and zero-counterparty swap standards.',
    bannerImage: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=1200&q=80',
    avatarImage: 'https://images.unsplash.com/photo-1622979135225-d2ba269bc1bd?auto=format&fit=crop&w=400&q=80',
    isJoined: false,
    joinedUsers: ['@CATWhale'],
    members: [
      { id: 'm1', name: 'CAT_Whale_01', username: '@CATWhale', address: 'xch1catgov...', rank: 'Founder', avatar: '' }
    ]
  },
  {
    id: 'grp_106',
    name: 'P2P DIG CDN Node Operators',
    slug: 'dig-cdn-operators',
    field: 'Engineering',
    isDao: false,
    creatorName: 'NodeMaster_US',
    creatorUsername: '@NodeMaster',
    creator: 'did:chia:dignode123',
    membersCount: 95,
    subscriptionFee: 'Free Access',
    description: 'Hardware node operators maintaining sub-30ms P2P mirror ping latencies across global edge servers.',
    bannerImage: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80',
    avatarImage: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=400&q=80',
    isJoined: true,
    joinedUsers: ['@NodeMaster', '@DrQuantum'],
    members: [
      { id: 'm1', name: 'NodeMaster_US', username: '@NodeMaster', address: 'xch1dignode...', rank: 'Founder', avatar: '' },
      { id: 'm2', name: 'Dr. Quantum', username: '@DrQuantum', address: 'xch1q8x9...', rank: 'Member', avatar: '' }
    ]
  }
];

const DEFAULT_PROFILE = {
  displayName: 'Node Operator',
  username: '@demo',
  did: 'did:chia:19a8f4e12c9b45678d901e234f567a890b12c34d',
  bio: 'Chia Node Operator & Sovereign DIG DataStore Architect on Testnet11',
  avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80',
  avatarNftId: null,
  bannerUrl: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
  bannerNftId: null
};

const INITIAL_NFTS_SEED = [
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
    ]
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
    description: 'Superposition wave-function particle metadata (local catalog entry, not anchored on-chain).',
    attributes: [
      { trait_type: 'Wave Frequency', value: '142.8 MHz' },
      { trait_type: 'Superposition Phase', value: 'Phase Alpha' },
      { trait_type: 'Coherence Index', value: '0.9998' }
    ],
    provenance: [
      { event: 'Minted on Chia Testnet11', txId: '0x3c4d...5e6f', date: '2026-07-20', sender: 'did:chia:chiabuilder' }
    ]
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
    ]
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
    ]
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
    ]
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
    ]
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
    ]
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
    ]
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
    ]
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
    ]
  }
// Honest: seed NFTs are a local catalog — no on-chain mint, coin, or offer exists.
// rawOffer is null (client-side offer fabrication is not allowed); provenance events
// carry null txIds; the UI renders "not minted on-chain" for these local entries.
].map(item => ({
  ...item,
  chiaNftId: null,
  chiaCoinId: null,
  rawOffer: null,
  mintTimestamp: null,
  anchored: false,
  provenance: []
}));

const HIGGS_DAO_FOUNDER_HANDLES = [
  '@drquantum', '@DrQuantum', 'did:chia:drquantum', 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0', 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
  '@demo', '@Demo', 'xch1demo1234567890abcdefghijklmnopqrstuvwx', 'did:chia:demo1234567890',
  'Node Operator', 'Dr. Quantum', 'Dr Quantum', 'founder', 'Founder'
];

export function WalletProvider({ children }) {
  const [isConnected, setIsConnected] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_dapp_wallet');
        if (saved) {
          const parsed = JSON.parse(saved);
          return Boolean(parsed.isConnected);
        }
      } catch (e) {}
    }
    return false;
  });

  const [address, setAddress] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_dapp_wallet');
        if (saved) return JSON.parse(saved).address || '';
      } catch (e) {}
    }
    return '';
  });

  const [did, setDid] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_dapp_wallet');
        if (saved) return JSON.parse(saved).did || 'did:chia:19a8f4e12c9b45678d901e234f567a890b12c34d';
      } catch (e) {}
    }
    return 'did:chia:19a8f4e12c9b45678d901e234f567a890b12c34d';
  });

  const [walletType, setWalletType] = useState('Goby Wallet (Simulated)');

  const [activeNetwork, setActiveNetworkState] = useState(() => {
    const net = getActiveNetwork();
    return typeof net === 'string' ? net : (net?.id || 'testnet11');
  });

  const switchNetwork = (network) => {
    const netId = typeof network === 'string' ? network : (network?.id || 'testnet11');
    setActiveNetwork(netId);
    setActiveNetworkState(netId);
  };

  const [profile, setProfile] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_dapp_wallet');
        if (saved) {
          const data = JSON.parse(saved);
          const officialHandle = getXcHandleForAddress(data.address || data.did);
          if (data.profile) {
            return {
              ...DEFAULT_PROFILE,
              ...data.profile,
              username: officialHandle || data.profile.username || DEFAULT_PROFILE.username
            };
          }
          if (data.address) {
            return {
              ...DEFAULT_PROFILE,
              displayName: officialHandle ? (resolveXcHandle(officialHandle)?.owner || officialHandle) : (data.profile?.displayName || 'Node Operator'),
              username: officialHandle || `@user_${data.address.substring(0, 8)}`,
              did: data.did || data.address
            };
          }
        }
      } catch (e) {}
    }
    return DEFAULT_PROFILE;
  });

  const [isFounderMode, setIsFounderMode] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_dao_founder_mode');
        if (saved !== null) return JSON.parse(saved);
      } catch (e) {}
    }
    return Boolean(!import.meta.env?.PROD || import.meta.env?.MODE === 'test');
  });

  const toggleFounderMode = () => {
    setIsFounderMode(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('higgs_dao_founder_mode', JSON.stringify(next)); } catch (e) {}
      }
      return next;
    });
  };

  // Admin & Official Higgs.global DAO Founder Authority Check (Requires connected wallet)
  const isHiggsDaoFounder = Boolean(
    isConnected && (
      isFounderMode ||
      (profile?.username && HIGGS_DAO_FOUNDER_HANDLES.some(h => profile.username.toLowerCase().includes(h.toLowerCase()))) ||
      (profile?.displayName && HIGGS_DAO_FOUNDER_HANDLES.some(h => profile.displayName.toLowerCase().includes(h.toLowerCase()))) ||
      (address && HIGGS_DAO_FOUNDER_HANDLES.some(h => address.toLowerCase().includes(h.toLowerCase()))) ||
      (did && HIGGS_DAO_FOUNDER_HANDLES.some(h => did.toLowerCase().includes(h.toLowerCase())))
    )
  );
  const isAdmin = isHiggsDaoFounder;

  // Persistent Quarky AI Stryx HALO Endpoint, Bearer Token & Model Config
  const [quarkyEndpoint, setQuarkyEndpoint] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('quarky_ai_endpoint');
        if (saved && !saved.includes('192.168.1.70')) return saved;
        if (saved && saved.includes('192.168.1.70')) {
          const migrated = saved.replace('192.168.1.70', 'quarky.higgs.global');
          localStorage.setItem('quarky_ai_endpoint', migrated);
          return migrated;
        }
      } catch (e) {}
    }
    return 'http://quarky.higgs.global:1234/v1/chat/completions';
  });

  const [quarkyToken, setQuarkyToken] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('quarky_ai_bearer_token');
        if (saved) return saved;
      } catch (e) {}
    }
    return '';
  });

  const [quarkyModel, setQuarkyModel] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('quarky_ai_model');
        if (saved) return saved;
      } catch (e) {}
    }
    return 'qwen2.5-27b-instruct';
  });

  const [comfyUiEndpoint, setComfyUiEndpoint] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('comfyui_ai_endpoint');
        if (saved) return saved;
      } catch (e) {}
    }
    return 'http://quarky.higgs.global:8188';
  });

  const updateQuarkyConfig = (newEndpoint, newToken, newComfyEndpoint, newModel) => {
    setQuarkyEndpoint(newEndpoint);
    setQuarkyToken(newToken);
    if (newComfyEndpoint !== undefined) {
      setComfyUiEndpoint(newComfyEndpoint);
    }
    if (newModel !== undefined) {
      setQuarkyModel(newModel);
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('quarky_ai_endpoint', newEndpoint);
        localStorage.setItem('quarky_ai_bearer_token', newToken);
        if (newComfyEndpoint !== undefined) {
          localStorage.setItem('comfyui_ai_endpoint', newComfyEndpoint);
        }
        if (newModel !== undefined) {
          localStorage.setItem('quarky_ai_model', newModel);
        }
      } catch (e) {}
    }
  };

  // Persistent Last Quarky Generated Image State
  const [lastQuarkyImage, setLastQuarkyImage] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('last_quarky_image');
        if (saved) return JSON.parse(saved);
      } catch (e) {}
    }
    return null;
  });

  const updateLastQuarkyImage = (imageObj) => {
    setLastQuarkyImage(imageObj);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('last_quarky_image', JSON.stringify(imageObj));
      } catch (e) {}
    }
  };

  // Persistent not.bot Zero-Knowledge Identity State (did:julia Protocol)
  const [notBotIdentity, setNotBotIdentity] = useState(() => {
    return getStoredNotBotIdentity() || {
      isHumanVerified: false,
      isAgeOver13Verified: false,
      isAgeOver18Verified: false,
      isAgeOver21Verified: false,
      sitePassId: null,
      didScheme: 'did:julia',
      verifiedAt: null
    };
  });

  const verifyNotBotIdentity = (presentation) => {
    const verified = verifyNotBotPresentation(presentation);
    setNotBotIdentity(verified);
    return verified;
  };

  const disconnectNotBotIdentity = () => {
    clearNotBotIdentity();
    setNotBotIdentity({
      isHumanVerified: false,
      isAgeOver13Verified: false,
      isAgeOver18Verified: false,
      isAgeOver21Verified: false,
      sitePassId: null,
      didScheme: 'did:julia',
      verifiedAt: null
    });
  };

  const toggleAgeVerification = (ageStatus, ageThreshold = 'age_over_18') => {
    const isOver18 = ageThreshold === 'age_over_18' ? Boolean(ageStatus) : (notBotIdentity.isAgeOver18Verified || false);
    const isOver21 = ageThreshold === 'age_over_21' ? Boolean(ageStatus) : (notBotIdentity.isAgeOver21Verified || false);
    const isOver13 = ageThreshold === 'age_over_13' ? Boolean(ageStatus) : (isOver18 || isOver21 || notBotIdentity.isAgeOver13Verified || false);

    const updated = {
      ...notBotIdentity,
      isHumanVerified: true,
      isAgeOver13Verified: isOver13,
      isAgeOver18Verified: isOver18,
      isAgeOver21Verified: isOver21,
      verifiedAt: new Date().toISOString()
    };
    saveNotBotIdentity(updated);
    setNotBotIdentity(updated);
  };

  // Persistent Quarky Workflow Configuration & Priority Order
  const [quarkyWorkflowConfig, setQuarkyWorkflowConfig] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_quarky_workflow_config');
        if (saved) return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      primaryTxt2ImgWorkflow: 'z_image_turbo',
      primaryImg2ImgWorkflow: 'z_image_turbo',
      workflowFallbackPriority: ['z_image_turbo', 'qwen_image', 'flux2_klein', 'standard_checkpoint'],
      enableWorkflowFallback: true,
      samplingSteps: 40,
      cfgScale: 7.0,
      denoiseStrength: 0.55,
      negativePrompt: 'deformed, bad anatomy:1.4, extra limbs, missing fingers, blurry, low quality, cartoon, painting, illustration, CGI, 3d render, watermark, text, oversaturated'
    };
  });

  const updateQuarkyWorkflowConfig = (newConfig) => {
    const updated = { ...quarkyWorkflowConfig, ...newConfig };
    setQuarkyWorkflowConfig(updated);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('higgs_quarky_workflow_config', JSON.stringify(updated));
      } catch (e) {}
    }
  };

  // Persistent Quarky Inference Profiles (keyword-driven LLM parameter sets managed by admin)
  const [quarkyProfiles, setQuarkyProfiles] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_quarky_profiles');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (e) {}
    }
    return [];
  });

  const updateQuarkyProfiles = (profiles) => {
    const next = Array.isArray(profiles) ? profiles : [];
    setQuarkyProfiles(next);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('higgs_quarky_profiles', JSON.stringify(next));
      } catch (e) {}
    }
  };

  // Persistent Decentralized Agent Brain (dbrain.to / @dbrain/core) Configuration
  const [dbrainConfig, setDbrainConfig] = useState(() => getDbrainConfig());

  const updateDbrainConfig = (newCfg) => {
    setDbrainConfig(prev => {
      const merged = typeof newCfg === 'function' ? newCfg(prev) : { ...prev, ...newCfg };
      return saveDbrainConfig(merged);
    });
  };

  const mintQuarkyNft = async ({ image, prompt, destinationType = 'media', targetGroupId = null }) => {
    const nftId = `nft_quarky_${Date.now()}`;
    const targetPrompt = prompt || (lastQuarkyImage ? lastQuarkyImage.prompt : 'ComfyUI Neural Image');
    const targetImage = image || (lastQuarkyImage ? lastQuarkyImage.url : '');
    const cleanTitle = `Quarky AI Render: ${targetPrompt && targetPrompt.length > 35 ? targetPrompt.substring(0, 35) + '...' : targetPrompt}`;
    const ownerName = profile?.displayName || (address ? formatDisplayHandle(address) : '@DrQuantum');

    // Honest: a browser-side mint is a LOCAL, UNANCHORED asset. No on-chain
    // mint tx / launcher id / height is fabricated. We attempt an anchor only
    // when the user's store has a real on-chain store id (create_data_store).
    const anchorTarget = (dataStores || []).find(ds => ds.storeId === userStoreId);
    const onChainStoreId = anchorTarget?.onChainStoreId || null;
    let anchorTxId = null;
    let anchorError = null;
    if (onChainStoreId) {
      const anchor = await anchorDataLayerRecord(
        onChainStoreId,
        `nft:${nftId}`,
        JSON.stringify({ id: nftId, title: cleanTitle, image: targetImage, creator: '@quarky AI Generator' })
      );
      if (anchor.ok) anchorTxId = anchor.txId;
      else anchorError = anchor.error;
    } else {
      anchorError = 'user DataStore is not anchored on-chain (no create_data_store id) — stored locally only';
    }

    const nftObject = {
      id: nftId,
      launcherId: null,
      title: cleanTitle,
      name: cleanTitle,
      description: `ComfyUI neural render generated by @quarky. Prompt: "${targetPrompt}". Local (unanchored) asset.`,
      image: targetImage,
      price: '0.05 XCH',
      creator: '@quarky AI Generator',
      owner: ownerName,
      status: 'UNANCHORED',
      mintTxId: anchorTxId,
      mintHeight: null,
      destinationType, // 'media' | 'group'
      targetGroupId,
      storeId: userStoreId,
      anchored: Boolean(anchorTxId),
      anchorError,
      rarity: 'Legendary AI Render',
      collection: '@quarky Neural AI Collection',
      edition: '1 of 1',
      royalties: null,
      network: 'Chia Testnet11',
      provenance: [
        {
          stage: 'LOCAL_MINT',
          event: anchorTxId ? 'Local mint anchored to DataLayer' : 'Local mint (not anchored on-chain)',
          title: 'Quarky Local Mint',
          date: new Date().toLocaleDateString(),
          txId: anchorTxId,
          tx: anchorTxId ? anchorTxId.substring(0, 16) + '...' : null,
          sender: '@quarky AI Generator',
          recipient: ownerName,
          note: anchorError || 'Minted locally by @quarky via ComfyUI. No on-chain mint transaction exists yet.'
        }
      ]
    };

    setBalances(prev => ({
      ...prev,
      nfts: [nftObject, ...(prev.nfts || [])]
    }));

    addNftOfferToDataStore(nftObject);

    if (destinationType === 'group' && targetGroupId) {
      setDataStores(prev => prev.map(ds => {
        if (ds.groupId === targetGroupId || ds.storeName?.includes(targetGroupId)) {
          const currentPayload = ds.kvPairs?.payload ? JSON.parse(ds.kvPairs.payload) : [];
          const updatedPayload = [nftObject, ...currentPayload];
          return {
            ...ds,
            lastSynced: Date.now(),
            kvPairs: {
              ...ds.kvPairs,
              payload: JSON.stringify(updatedPayload)
            }
          };
        }
        return ds;
      }));
    }

    return nftObject;
  };

  // Persistent Following Users State
  const [followingUsers, setFollowingUsers] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_dapp_following');
        if (saved) return JSON.parse(saved);
      } catch (e) {}
    }
    return {};
  });

  const toggleFollowUser = (userId) => {
    setFollowingUsers(prev => {
      const next = { ...prev, [userId]: !prev[userId] };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('higgs_dapp_following', JSON.stringify(next));
        } catch (e) {}
      }
      return next;
    });
  };

  const [balances, setBalances] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('higgs_dapp_balances');
        if (saved) return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      xch: 142.85,
      catTokens: 5000, // HIGGS Token
      nfts: [
        {
          id: 'offer_1',
          title: 'Quantum Entanglement #007',
          name: 'Quantum Entanglement #007',
          collection: 'Higgs Quantum Superposition',
          field: 'DataLayer',
          image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
          rarity: 'Legendary',
          storeId: null,
          chiaNftId: null,
          description: 'Authentic 3D Quantum Entanglement digital artifact (local catalog entry, not minted on-chain) with zero-escrow P2P atomic swap rules.',
          attributes: [
            { trait_type: 'Quantum Spin', value: '1/2' },
            { trait_type: 'Entanglement State', value: 'Bell State 1' },
            { trait_type: 'Lattice Layer', value: 'DIG Node #142' }
          ],
          provenance: []
        },
        {
          id: 'nft1_higgs_02',
          title: 'Higgs Superposition #042',
          name: 'Higgs Superposition #042',
          collection: 'Dimensional Wavefunctions',
          field: 'Physics',
          image: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=600&q=80',
          rarity: 'Rare',
          storeId: null,
          description: 'Superposition wave-function particle metadata stored across decentralized P2P DIG mirrors.',
          provenance: []
        }
      ]
    };
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('higgs_dapp_balances', JSON.stringify(balances));
      } catch (e) {}
    }
  }, [balances]);

  // Seeded DIG DataStores Master State (lazy initialized from LocalStorage if available)
  const [dataStores, setDataStores] = useState(() => {
    const saved = loadStoresFromLocalStorage();
    if (saved && Array.isArray(saved) && saved.length > 0) {
      const hasNftStore = saved.some(s => s.storeName === 'Higgs NFT Provenance Ledger' || s.kvPairs?.type === 'nft_provenance');
      if (!hasNftStore) {
        return [
          ...saved,
          createDataLayerStore('Higgs NFT Provenance Ledger', {
            type: 'nft_provenance',
            records_count: String(INITIAL_NFTS_SEED.length),
            payload: JSON.stringify(INITIAL_NFTS_SEED)
          })
        ];
      }
      return saved.map(s => {
        if (s.storeName === 'Higgs NFT Provenance Ledger' || s.kvPairs?.type === 'nft_provenance') {
          let p = [];
          try {
            p = typeof s.kvPairs?.payload === 'string' ? JSON.parse(s.kvPairs.payload) : (s.kvPairs?.payload || []);
          } catch (e) {}
          if (!Array.isArray(p) || p.length < INITIAL_NFTS_SEED.length) {
            const merged = mergeNftLists(INITIAL_NFTS_SEED, Array.isArray(p) ? p : []);
            return {
              ...s,
              kvPairs: {
                ...s.kvPairs,
                records_count: String(merged.length),
                payload: JSON.stringify(merged)
              }
            };
          }
        }
        return s;
      });
    }
    const cleanInitialBosonsSeed = INITIAL_BOSONS_SEED.filter(b => !isBosonRetracted(b));
    return [
      createDataLayerStore('Bosons Feed Store', {
        owner: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
        type: 'social_feed',
        retracted_ids: JSON.stringify(getRetractedBosonIds()),
        records_count: String(cleanInitialBosonsSeed.length),
        payload: JSON.stringify(cleanInitialBosonsSeed)
      }),
      createDataLayerStore('Fermions Scientific Library', {
        owner: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
        type: 'scientific_publications',
        records_count: String(INITIAL_FERMIONS_SEED.length),
        payload: JSON.stringify(INITIAL_FERMIONS_SEED)
      }),
      createDataLayerStore('Quantum Groups & DAO Registry', {
        owner: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
        type: 'group_clusters',
        records_count: String(INITIAL_GROUPS_SEED.length),
        payload: JSON.stringify(INITIAL_GROUPS_SEED)
      }),
      createDataLayerStore('Higgs NFT Provenance Ledger', {
        type: 'nft_provenance',
        records_count: String(INITIAL_NFTS_SEED.length),
        payload: JSON.stringify(INITIAL_NFTS_SEED)
      }),
      createDataLayerStore('DIG P2P Mirror Network Store', {
        type: 'p2p_replication_nodes',
        active_mirrors: '0',
        network: 'testnet11'
      }),
      createDataLayerStore('Dark Matter N-Body Simulation Store', {
        type: 'astrophysics_simulation',
        particles_count: '1000000',
        network: 'testnet11',
      }),
      createDataLayerStore('Chialisp Smart Coin Registry', {
        type: 'chialisp_puzzle_hashes',
        verified_puzzles: '42',
        compiler_version: 'v0.9.1'
      }),
      createDataLayerStore('Sub-Atomic Particle Collision Archive', {
        type: 'hadron_collision_data',
        events_logged: '85420',
        energy_tev: '13.6'
      }),
      createDataLayerStore('Decentralized Identity Indexer', {
        type: 'did_credentials',
        verified_dids: '185',
        zkp_schemes: 'did:julia'
      }),
      createDataLayerStore('🔞 Mature Neural Synthesis & Medical Trauma Archive', {
        owner: 'did:chia:bio_trauma_node',
        type: 'mature_content',
        contentRating: 'mature_18',
        safetyCategory: 'violence_gore',
        requiresAgeVerification: true,
        isMature: true,
        categoryTag: '18+ Mature DataStore',
        records_count: '1',
        payload: JSON.stringify([{
          id: 'boson_mature_01',
          author: 'xch1a8f9e0d1c2b3a4f5e6d7c8b9a0f1e2d3c4b5a6',
          authorName: 'BioHazard_Dev',
          content: 'Graphic medical trauma simulation: battlefield injury surgery with detailed incisions and bloodstream hemorrhage analysis.',
          contentRating: 'mature_18',
          safetyCategory: 'violence_gore',
          requiresAgeVerification: true,
          isMature: true,
          timestamp: 'Aug 2, 2026'
        }])
      }),
      createDataLayerStore('Testnet11 Spend Height Telemetry', {
        type: 'blockchain_telemetry',
        spend_height: null, // no on-chain spend height until the store is anchored; telemetry populates this
        block_time_sec: '18.7'
      })
    ];
  });

  // Subscribe to real-time P2P DIG DataStore mutations across Streamable HTTP, BroadcastChannel, & storage events
  useEffect(() => {
    const handleRemoteUpdate = (incomingStore) => {
      if (!incomingStore) return;
      if (incomingStore.type === 'INIT_SNAPSHOT_BATCH' && Array.isArray(incomingStore.stores)) {
        setDataStores(prev => mergeDataStores(prev, incomingStore.stores));
        return;
      }
      if (incomingStore.type === 'PARTICLE_RETRACTED' && incomingStore.id) {
        recordRetractedBosonId(incomingStore.id);
        setDataStores(prev => prev.map(ds => {
          if (ds.kvPairs?.payload) {
            try {
              const arr = typeof ds.kvPairs.payload === 'string' ? JSON.parse(ds.kvPairs.payload) : ds.kvPairs.payload;
              if (Array.isArray(arr)) {
                const filtered = arr.filter(b => b.id !== incomingStore.id);
                if (filtered.length === arr.length) return ds;
                return {
                  ...ds,
                  kvPairs: { ...ds.kvPairs, payload: JSON.stringify(filtered), records_count: String(filtered.length) }
                };
              }
            } catch (e) {}
          }
          return ds;
        }));
        return;
      }
      if (!incomingStore.storeId) return;
      setDataStores(prev => mergeDataStores(prev, [incomingStore]));
    };
    handleRemoteUpdate.acceptsBatch = true;

    const unsubscribeLocal = subscribeToDigRelay(handleRemoteUpdate);
    const unsubscribeStream = subscribeToStreamableRelay(handleRemoteUpdate);

    // Real-time synchronization for cross-tab and cross-window events via localStorage
    const handleStorageChange = (e) => {
      if (e.key === 'higgs_dapp_datastores' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDataStores(prev => mergeDataStores(prev, parsed));
          }
        } catch (err) {}
      }
      if (e.key === 'higgs_dapp_wallet') {
        if (!e.newValue) {
          setIsConnected(false);
          setAddress('');
          setDid('');
          setProfile(DEFAULT_PROFILE);
        } else {
          try {
            const data = JSON.parse(e.newValue);
            if (data.isConnected) {
              setIsConnected(true);
              setAddress(data.address || '');
              setDid(data.did || '');
              if (data.profile) setProfile(prev => ({ ...prev, ...data.profile }));
            }
          } catch (err) {}
        }
      }
    };

    // Non-overlapping, visibility-aware P2P relay fallback polling
    let isPolling = false;
    const pollRemoteRelay = async () => {
      if (isPolling) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      isPolling = true;
      try {
        const remoteStores = await fetchRemoteDataStores();
        if (Array.isArray(remoteStores) && remoteStores.length > 0) {
          setDataStores(prev => mergeDataStores(prev, remoteStores));
        }
      } catch (e) {
        // Ignore transient network errors
      } finally {
        isPolling = false;
      }
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        void pollRemoteRelay();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorageChange);
      document.addEventListener?.('visibilitychange', handleVisibilityChange);
    }

    void pollRemoteRelay();
    const intervalId = setInterval(pollRemoteRelay, 5000);

    return () => {
      unsubscribeLocal();
      unsubscribeStream();
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorageChange);
        document.removeEventListener?.('visibilitychange', handleVisibilityChange);
      }
      clearInterval(intervalId);
    };
  }, []);

  // User DataStore Preference State (Public Relay vs Sovereign Store)
  const [userStoreId, setUserStoreId] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('higgs_user_datastore_id') || 'https://data.higgs.global';
    }
    return 'https://data.higgs.global';
  });

  const [userStoreMode, setUserStoreMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('higgs_user_datastore_mode') || 'public_relay';
    }
    return 'public_relay';
  });

  const selectDataStoreMode = (mode, storeId) => {
    const targetMode = mode || 'public_relay';
    const targetId = storeId || (mode === 'public_relay' ? 'https://data.higgs.global' : userStoreId);
    setUserStoreMode(targetMode);
    setUserStoreId(targetId);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('higgs_user_datastore_mode', targetMode);
        localStorage.setItem('higgs_user_datastore_id', targetId);
      } catch (e) {}
    }
  };

  const createNewSovereignDataStore = (customName, categoryTag = 'Sovereign Store') => {
    const storeName = customName || `${profile.displayName || 'Physicist'}'s Sovereign DIG DataStore`;

    // Honest: a new sovereign store is a LOCAL relay identity (local-<slug>-<uid>).
    // No on-chain store id, merkle root, or mirror/peer claims are fabricated.
    const uid = Math.random().toString(36).slice(2, 10);
    const base = createDataLayerStore(storeName, {
      records_count: '0',
      payload: JSON.stringify([])
    }, { uid });
    const newStore = {
      ...base,
      categoryTag: categoryTag,
      ownerDid: did || address || 'guest_user',
      isSovereign: true,
      replicationFactor: 0,
      remittanceStatus: 'Local relay (not anchored)',
      remittanceFee: null
    };
    const newStoreId = newStore.storeId;

    setDataStores(prev => [newStore, ...prev]);
    setUserStoreId(newStoreId);
    setUserStoreMode('sovereign_store');

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('higgs_user_datastore_id', newStoreId);
        localStorage.setItem('higgs_user_datastore_mode', 'sovereign_store');
      } catch (e) {}
    }
    return newStore;
  };

  // Load persistent wallet state if available
  useEffect(() => {
    const saved = localStorage.getItem('higgs_dapp_wallet');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.isConnected) {
          setIsConnected(true);
          setAddress(data.address);
          if (data.did) setDid(data.did);

          const officialHandle = getXcHandleForAddress(data.address || data.did);

          if (data.profile) {
            setProfile(prev => ({
              ...prev,
              ...data.profile,
              username: officialHandle || data.profile.username || prev.username
            }));
          } else if (data.address) {
            setProfile({
              displayName: officialHandle ? (resolveXcHandle(officialHandle)?.owner || officialHandle) : 'Node Operator',
              username: officialHandle || `@user_${data.address.substring(0, 8)}`,
              did: data.did || data.address,
              bio: officialHandle ? `${officialHandle} - Verified Chia XCHandle Holder (CHIP-0054)` : 'Chia Wallet Connected Node Operator on Testnet11',
              avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80',
              storeId: null
            });
          }
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // Synchronize IndexedDB backup on initial startup if IndexedDB has more data
  useEffect(() => {
    loadStoresFromIndexedDb().then(idbStores => {
      if (idbStores && Array.isArray(idbStores) && idbStores.length > 0) {
        setDataStores(prev => mergeDataStores(prev, idbStores));
      }
    }).catch(() => {});
  }, []);

  // Reuse a single BroadcastChannel instance across the provider lifecycle instead of
  // allocating/closing a new channel on every state update, and track lastPersistedRef
  // to avoid redundant double-writes to LocalStorage & IndexedDB.
  const syncChannelRef = useRef(null);
  const lastPersistedStoresRef = useRef(dataStores);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function' && !navigator.userAgent?.includes('jsdom')) {
      try {
        syncChannelRef.current = new BroadcastChannel('higgs_dig_sync');
      } catch (e) {
        syncChannelRef.current = null;
      }
    }
    return () => {
      try {
        syncChannelRef.current?.close?.();
      } catch (e) {}
      syncChannelRef.current = null;
    };
  }, []);

  // Save DIG DataStores to LocalStorage & IndexedDB only when `dataStores` reference actually mutates
  useEffect(() => {
    if (dataStores && dataStores.length > 0 && dataStores !== lastPersistedStoresRef.current) {
      lastPersistedStoresRef.current = dataStores;
      saveStoresToPersistentStorage(dataStores);
      if (syncChannelRef.current) {
        try {
          syncChannelRef.current.postMessage({ type: 'DIG_DATASTORES_UPDATED', stores: dataStores });
        } catch (e) {}
      }
    }
  }, [dataStores]);

  const updateProfile = (newProfileData) => {
    const officialHandle = getXcHandleForAddress(address || did);

    let targetUsername = newProfileData?.username;
    if (targetUsername) {
      targetUsername = normalizeXcHandle(targetUsername);
    }

    if (officialHandle) {
      // Connected wallet holds an official XCHandle (CHIP-0054). It automatically overrides custom username handles.
      targetUsername = officialHandle;
    } else if (targetUsername) {
      // Wallet does NOT own an official XCHandle. Block handle squatting if the user tries to claim a registered XCHandle!
      if (isXcHandleRegistered(targetUsername) && !isXcHandleOwnedBy(targetUsername, address || did)) {
        throw new Error(`Cannot use ${targetUsername}: This handle is an officially registered XCHandle (CHIP-0054). To use this handle, connect the wallet containing the registered XCHandle NFT.`);
      }
    }

    setProfile(prev => {
      const updated = {
        ...prev,
        ...newProfileData,
        username: officialHandle || targetUsername || prev.username
      };
      const saved = JSON.parse(localStorage.getItem('higgs_dapp_wallet') || '{}');
      localStorage.setItem('higgs_dapp_wallet', JSON.stringify({ ...saved, profile: updated }));
      return updated;
    });
  };

  const connectWallet = async () => {
    if (typeof window !== 'undefined' && window.chia) {
      try {
        const accounts = await window.chia.requestAccounts();
        if (accounts && accounts[0]) {
          const userAddr = accounts[0];
          const userDid = `did:chia:${userAddr.substring(4)}`;
          const officialHandle = getXcHandleForAddress(userAddr || userDid);
          const userProfile = {
            displayName: officialHandle ? (resolveXcHandle(officialHandle)?.owner || officialHandle) : 'Node Operator',
            username: officialHandle || `@user_${userAddr.substring(0, 8)}`,
            did: userDid,
            bio: officialHandle ? `${officialHandle} - Verified Chia XCHandle Holder (CHIP-0054)` : 'Chia Wallet Connected Node Operator on Testnet11',
            avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80',
            storeId: null
          };
          setAddress(userAddr);
          setDid(userDid);
          setProfile(userProfile);
          setIsConnected(true);
          setWalletType('Goby Extension');
          localStorage.setItem('higgs_dapp_wallet', JSON.stringify({ isConnected: true, address: userAddr, did: userDid, profile: userProfile }));
          return;
        }
      } catch (err) {
        console.warn('Injected wallet connection declined, using Web3 simulated wallet session.', err);
      }
    }

    const simulatedAddr = 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0';
    const simulatedDid = 'did:chia:19a8f4e12c9b45678d901e234f567a890b12c34d';
    const officialHandle = getXcHandleForAddress(simulatedAddr || simulatedDid);
    const simProfile = {
      ...DEFAULT_PROFILE,
      displayName: 'Node Operator',
      username: officialHandle || '@demo',
      did: simulatedDid
    };

    setAddress(simulatedAddr);
    setDid(simulatedDid);
    setProfile(simProfile);
    setIsConnected(true);
    setWalletType('Simulated Web3 Wallet');
    localStorage.setItem('higgs_dapp_wallet', JSON.stringify({ isConnected: true, address: simulatedAddr, did: simulatedDid, profile: simProfile }));
  };

  const disconnectWallet = () => {
    setIsConnected(false);
    setAddress('');
    setDid('');
    setProfile(DEFAULT_PROFILE);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('higgs_dapp_wallet');
      } catch (e) {}
    }
  };

  const signMessage = async (_message) => {
    // Honest attestation ladder — never fabricates, never throws:
    //  1. Browser Chia wallet extension (attests the USER key) — preferred.
    //  2. Node wallet via the gateway (attests the SERVER key, labelled as such).
    //  3. null signature + reason (wallet gated) — callers render 'unattested'.
    if (typeof window !== 'undefined' && window.chia) {
      try {
        const res = await window.chia.request({
          method: 'signMessage',
          params: { message: _message, address: address }
        });
        if (res?.signature) {
          return {
            signature: res.signature,
            publicAddress: res.publicAddress || address,
            did,
            signer: 'user_wallet',
            method: 'window.chia',
            attested: true,
            timestamp: Date.now()
          };
        }
      } catch (e) { /* extension sign unavailable — degrade to node wallet */ }
    }
    const node = await chiaSignMessage(_message, address);
    if (node.signature) {
      return {
        signature: node.signature,
        signerPubkey: node.pubkey || null,
        // Node wallet key attested — NOT the user address. Callers must not
        // claim the user address signed this message.
        publicAddress: null,
        did,
        signer: 'server_wallet',
        method: node.method,
        attested: true,
        timestamp: Date.now()
      };
    }
    return {
      signature: null,
      publicAddress: null,
      did,
      signer: null,
      method: 'none',
      attested: false,
      reason: node.reason || 'No wallet available to attest',
      timestamp: Date.now()
    };
  };

  /**
   * One-click XCHandle registration (CHIP-0054).
   * Registers the user's current username handle as their official XCHandle:
   * verifies availability, enforces the dynamic registration fee against the
   * connected wallet balance, deducts the fee, and signs an attestation.
   *
   * @param {string} [handle] - Handle to register (defaults to the profile username)
   * @returns {Promise<object>} The official XCHandle registry record
   */
  const registerXcHandle = async (handle) => {
    if (!address && !did) {
      throw new Error('Connect your Chia wallet before registering an XCHandle (CHIP-0054).');
    }

    const target = normalizeXcHandle(handle || profile?.username || '');
    if (!target) {
      throw new Error('No username handle available to register.');
    }

    const now = new Date();
    const fee = calculateXcHandleFee(target, { now });

    if (typeof fee.total === 'number' && (balances?.xch ?? 0) < fee.total) {
      throw new Error(`Insufficient XCH balance for registration fee: ${fee.total} XCH required, ${balances?.xch ?? 0} XCH available.`);
    }

    const attestation = await signMessage(`XCHandle registration (CHIP-0054): ${target}`);
    const record = registerXcHandleService(target, {
      ownerAddress: address,
      ownerDid: did,
      ownerName: profile?.displayName,
      signature: attestation?.signature,
      feePaid: fee.total,
      now
    });

    // Deduct the dynamic registration fee from the wallet balance.
    setBalances(prev => ({
      ...prev,
      xch: Math.round((prev.xch - fee.total) * 1e8) / 1e8
    }));

    // Sync the profile to the official XCHandle.
    setProfile(prev => {
      const updated = { ...prev, username: record.handle };
      if (typeof window !== 'undefined') {
        try {
          const saved = JSON.parse(localStorage.getItem('higgs_dapp_wallet') || '{}');
          localStorage.setItem('higgs_dapp_wallet', JSON.stringify({ ...saved, profile: updated }));
        } catch (e) {}
      }
      return updated;
    });

    return record;
  };



  const executeOffer = (offerString, price = 0.05, nftItem = null) => {
    const cost = parseFloat(price) || 0.05;

    // Honest: a swap is only "executed" when a real wallet RPC (extension or node)
    // produces a trade id. Never rejects (callers may not .catch) and never mutates
    // state without a real txId. Resolves to the dual shape the UI banner consumes.
    const outputPromise = (async () => {
      // Only real offer1... payloads are transmitted to a wallet. Drafts/dummy
      // strings are refused client-side and never fabricated or broadcast.
      if (typeof offerString !== 'string' || !offerString.trim().startsWith('offer1')) {
        return {
          success: false,
          isError: true,
          txId: null,
          network: activeNetwork,
          summary: 'No real offer1... payload provided — atomic swap not executed.',
          error: 'A real Chia offer1... payload is required. Paste one via the Import tab.',
          updatedNft: null
        };
      }

      let txId = null;
      let source = null;
      let error = null;

      if (typeof window !== 'undefined' && isChiaWalletInstalled()) {
        // Exclusive: an installed browser wallet is the only executor here. A
        // failed extension must never be re-taken through the node RPC — that
        // would double-take the same offer (double-spend risk).
        try {
          const extRes = await takeOfferViaExtension(offerString);
          if (extRes?.txId) { txId = extRes.txId; source = 'chia_extension'; }
          else { error = extRes?.error || 'The Chia wallet extension could not execute the offer.'; }
        } catch (e) { error = e.message; }
      } else {
        try {
          const nodeRes = await takeOfferViaNode(offerString, cost);
          if (nodeRes?.txId) { txId = nodeRes.txId; source = 'chia_node_rpc'; }
        } catch (e) { error = e.message; }
      }

      if (!txId) {
        return {
          success: false,
          isError: true,
          txId: null,
          network: activeNetwork,
          summary: 'Atomic swap not executed — no on-chain transaction was produced.',
          error: error || 'The Chia wallet could not execute the offer (it may be unsynced or unfunded).',
          updatedNft: null
        };
      }

      // REAL txId — commit the sold state.
      const todayStr = new Date().toISOString().split('T')[0];
      const newProvenanceRecord = {
        event: 'Atomic Swap Accepted (.offer)',
        txId: txId.substring(0, 14) + '...',
        fullTxId: txId,
        coinId: txId,
        network: activeNetwork,
        explorerUrl: getExplorerUrl(txId, 'coin', activeNetwork),
        date: todayStr,
        sender: nftItem?.makerName || nftItem?.maker || 'Seller',
        recipient: profile?.displayName || (address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : 'Buyer')
      };
      const updatedProvenance = nftItem ? [newProvenanceRecord, ...(nftItem.provenance || [])] : [newProvenanceRecord];
      const updatedNftObj = nftItem ? {
        ...nftItem,
        id: nftItem.id || `nft_${Date.now()}`,
        title: nftItem.title || nftItem.name || 'Purchased NFT Asset',
        name: nftItem.title || nftItem.name || 'Purchased NFT Asset',
        image: nftItem.image || nftItem.coverImage || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
        rarity: nftItem.rarity || 'Rare',
        storeId: nftItem.storeId || null,
        isSold: true,
        forSale: false,
        isForSale: false,
        owner: address || 'Current Wallet',
        provenance: updatedProvenance,
        lastTxId: txId
      } : null;

      setBalances(prev => {
        const existingIdx = updatedNftObj ? prev.nfts.findIndex(n => n.id === updatedNftObj.id || n.name === updatedNftObj.title) : -1;
        let nextNfts = [...prev.nfts];
        if (updatedNftObj) {
          if (existingIdx >= 0) nextNfts[existingIdx] = updatedNftObj;
          else nextNfts = [updatedNftObj, ...nextNfts];
        }
        return { ...prev, xch: parseFloat(Math.max(0, prev.xch - cost).toFixed(4)), nfts: nextNfts };
      });

      if (updatedNftObj && typeof addNftOfferToDataStore === 'function') {
        addNftOfferToDataStore(updatedNftObj);
      }

      // Reset forSale flag on any Boson containing this NFT across all DataStores
      if (updatedNftObj) {
        setDataStores(prev => {
          let changed = false;
          const nextStores = (prev || []).map(ds => {
            if (ds.kvPairs?.type === 'social_feed' || ds.storeName === 'Bosons Feed Store' || ds.storeName?.includes('Sovereign Store')) {
              try {
                const payloadArr = typeof ds.kvPairs?.payload === 'string' ? JSON.parse(ds.kvPairs.payload) : ds.kvPairs?.payload;
                if (Array.isArray(payloadArr)) {
                  let storeModified = false;
                  const updatedPayload = payloadArr.map(b => {
                    if (b.nft && (
                      (b.nft.id && b.nft.id === updatedNftObj.id) ||
                      (b.nft.chiaNftId && (b.nft.chiaNftId === updatedNftObj.chiaNftId || b.nft.chiaNftId === updatedNftObj.launcherId)) ||
                      (b.nft.launcherId && (b.nft.launcherId === updatedNftObj.chiaNftId || b.nft.launcherId === updatedNftObj.launcherId)) ||
                      (b.nft.title && b.nft.title === updatedNftObj.title)
                    )) {
                      storeModified = true;
                      return { ...b, nft: { ...b.nft, isSold: true, forSale: false, isForSale: false, owner: address || 'Current Wallet' } };
                    }
                    return b;
                  });
                  if (storeModified) {
                    changed = true;
                    // Honest: the local relay tree root is NOT recomputed client-side;
                    // the server recalculates it on a fetch round-trip.
                    return { ...ds, lastSynced: Date.now(), kvPairs: { ...ds.kvPairs, payload: JSON.stringify(updatedPayload) } };
                  }
                }
              } catch (e) {}
            }
            return ds;
          });
          if (changed) {
            saveStoresToPersistentStorage(nextStores);
            nextStores.forEach(st => { if (st.storeName === 'Bosons Feed Store') pushDataStoreUpdate(st).catch(() => {}); });
          }
          return nextStores;
        });

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('higgs:nft-sold', { detail: updatedNftObj }));
        }
      }

      return {
        success: true,
        isError: false,
        txId,
        tradeId: txId,
        source,
        network: activeNetwork,
        explorerUrl: getExplorerUrl(txId, 'coin', activeNetwork),
        summary: 'Transaction broadcast to mempool — atomic swap executed on-chain',
        updatedNft: updatedNftObj
      };
    })();

    // Synchronous compatibility properties (pending) so non-await callers and the
    // test harness render deterministically before the promise settles. A real txId
    // only arrives from the resolved value.
    Object.assign(outputPromise, {
      pending: true,
      success: false,
      isError: false,
      txId: null,
      network: activeNetwork,
      summary: 'Executing atomic swap…',
      updatedNft: null
    });

    return outputPromise;
  };

  const addDataStore = (label, kvPairs) => {
    const newStore = createDataLayerStore(label, kvPairs);
    setDataStores(prev => [newStore, ...prev]);
    return newStore;
  };

  // Helper method to write or update a Boson particle in DIG Bosons Feed Store & Sovereign DataStore
  const addBosonToDataStore = (boson) => {
    const cleanBoson = sanitizeBoson(boson);
    setDataStores(prev => {
      const updatedStoresList = [];
      const nextStores = prev.map(ds => {
        if (ds.storeName === 'Bosons Feed Store' || (userStoreId && ds.storeId === userStoreId)) {
          let rawPayload = INITIAL_BOSONS_SEED;
          if (ds.kvPairs?.payload) {
            try {
              rawPayload = typeof ds.kvPairs.payload === 'string' ? JSON.parse(ds.kvPairs.payload) : ds.kvPairs.payload;
            } catch (e) {
              rawPayload = INITIAL_BOSONS_SEED;
            }
          }
          if (!Array.isArray(rawPayload)) rawPayload = INITIAL_BOSONS_SEED;

          const updatedPayload = mergeBosonLists(rawPayload, [cleanBoson], false);

          // Honest: local relay tree root is NOT recomputed client-side; the server recalculates it on a fetch round-trip.
          const updatedStore = {
            ...ds,
            lastSynced: Date.now(),
            kvPairs: {
              ...ds.kvPairs,
              records_count: String(updatedPayload.length),
              payload: JSON.stringify(updatedPayload)
            }
          };
          updatedStoresList.push(updatedStore);
          return updatedStore;
        }
        return ds;
      });

      saveStoresToPersistentStorage(nextStores);

      updatedStoresList.forEach(st => {
        pushDataStoreUpdate(st).catch(() => {});
      });

      return nextStores;
    });
  };

  // Helper method to remove a Boson particle from DIG Bosons Feed Store & Sovereign DataStore
  const deleteBosonFromDataStore = (bosonId) => {
    recordRetractedBosonId(bosonId);
    setDataStores(prev => {
      const updatedStoresList = [];
      const nextStores = prev.map(ds => {
        if (ds.storeName === 'Bosons Feed Store' || (userStoreId && ds.storeId === userStoreId)) {
          let currentPayload = INITIAL_BOSONS_SEED;
          if (ds.kvPairs?.payload) {
            try {
              currentPayload = typeof ds.kvPairs.payload === 'string' ? JSON.parse(ds.kvPairs.payload) : ds.kvPairs.payload;
            } catch (e) {
              currentPayload = INITIAL_BOSONS_SEED;
            }
          }
          if (!Array.isArray(currentPayload)) currentPayload = INITIAL_BOSONS_SEED;
          const updatedPayload = currentPayload.filter(b => b.id !== bosonId && !isBosonRetracted(b));

          let currentRetracted = [];
          try {
            if (ds.kvPairs?.retracted_ids) {
              currentRetracted = typeof ds.kvPairs.retracted_ids === 'string' ? JSON.parse(ds.kvPairs.retracted_ids) : ds.kvPairs.retracted_ids;
            }
          } catch (e) {}
          if (!Array.isArray(currentRetracted)) currentRetracted = [];
          if (bosonId && !currentRetracted.includes(bosonId)) {
            currentRetracted.push(bosonId);
          }

          // Honest: local relay tree root is NOT recomputed client-side; the server recalculates it on a fetch round-trip.
          const updatedStore = {
            ...ds,
            lastSynced: Date.now(),
            kvPairs: {
              ...ds.kvPairs,
              retracted_ids: JSON.stringify(Array.from(new Set([...currentRetracted, ...getRetractedBosonIds()]))),
              records_count: String(updatedPayload.length),
              payload: JSON.stringify(updatedPayload)
            }
          };
          updatedStoresList.push(updatedStore);
          return updatedStore;
        }
        return ds;
      });

      saveStoresToPersistentStorage(nextStores);

      updatedStoresList.forEach(st => {
        pushDataStoreUpdate(st).catch(() => {});
      });

      return nextStores;
    });
  };

  // Helper method to write or update a Group in DIG Quantum Groups & DAO Registry & Sovereign DataStore
  const addGroupToDataStore = (group) => {
    setDataStores(prev => {
      const updatedStoresList = [];
      const nextStores = prev.map(ds => {
        if (ds.storeName === 'Quantum Groups & DAO Registry' || (userStoreId && ds.storeId === userStoreId)) {
          const currentPayload = ds.kvPairs?.payload ? JSON.parse(ds.kvPairs.payload) : INITIAL_GROUPS_SEED;
          const exists = currentPayload.some(g => g.id === group.id || g.name === group.name || (g.slug && g.slug === group.slug));
          const updatedPayload = exists
            ? currentPayload.map(g => (g.id === group.id || g.name === group.name || (g.slug && g.slug === group.slug)) ? { ...g, ...group } : g)
            : [group, ...currentPayload];
          // Honest: local relay tree root is NOT recomputed client-side; the server recalculates it on a fetch round-trip.
          const updatedStore = {
            ...ds,
            lastSynced: Date.now(),
            kvPairs: {
              ...ds.kvPairs,
              records_count: String(updatedPayload.length),
              payload: JSON.stringify(updatedPayload)
            }
          };
          updatedStoresList.push(updatedStore);
          return updatedStore;
        }
        return ds;
      });

      saveStoresToPersistentStorage(nextStores);

      updatedStoresList.forEach(st => {
        pushDataStoreUpdate(st).catch(() => {});
      });

      return nextStores;
    });
  };

  // Helper method to write or update a Fermion paper in DIG Fermions Scientific Library & Sovereign DataStore
  const addFermionToDataStore = (fermion) => {
    setDataStores(prev => {
      const updatedStoresList = [];
      const nextStores = prev.map(ds => {
        if (ds.storeName === 'Fermions Scientific Library' || (userStoreId && ds.storeId === userStoreId)) {
          const currentPayload = ds.kvPairs?.payload ? JSON.parse(ds.kvPairs.payload) : INITIAL_FERMIONS_SEED;
          const exists = currentPayload.some(f => f.id === fermion.id || (f.slug && f.slug === fermion.slug) || f.title === fermion.title);
          const updatedPayload = exists
            ? currentPayload.map(f => (f.id === fermion.id || (f.slug && f.slug === fermion.slug) || f.title === fermion.title) ? { ...f, ...fermion } : f)
            : [fermion, ...currentPayload];
          // Honest: local relay tree root is NOT recomputed client-side; the server recalculates it on a fetch round-trip.
          const updatedStore = {
            ...ds,
            lastSynced: Date.now(),
            kvPairs: {
              ...ds.kvPairs,
              records_count: String(updatedPayload.length),
              payload: JSON.stringify(updatedPayload)
            }
          };
          updatedStoresList.push(updatedStore);
          return updatedStore;
        }
        return ds;
      });

      saveStoresToPersistentStorage(nextStores);

      updatedStoresList.forEach(st => {
        pushDataStoreUpdate(st).catch(() => {});
      });

      return nextStores;
    });
  };

  // Helper method to write or update an NFT Offer in DIG Higgs NFT Provenance Ledger & Sovereign DataStore
  const addNftOfferToDataStore = (offer) => {
    setDataStores(prev => {
      const updatedStoresList = [];
      let found = false;
      const nextStores = (prev || []).map(ds => {
        if (ds.storeName === 'Higgs NFT Provenance Ledger' || ds.kvPairs?.type === 'nft_provenance') {
          found = true;
          let currentPayload = INITIAL_NFTS_SEED;
          if (ds.kvPairs?.payload) {
            try {
              currentPayload = typeof ds.kvPairs.payload === 'string' ? JSON.parse(ds.kvPairs.payload) : ds.kvPairs.payload;
            } catch (e) {
              currentPayload = INITIAL_NFTS_SEED;
            }
          }
          if (!Array.isArray(currentPayload) || currentPayload.length === 0) currentPayload = INITIAL_NFTS_SEED;
          const updatedPayload = mergeNftLists(currentPayload, [offer]);
          // Honest: local relay tree root is NOT recomputed client-side; the server recalculates it on a fetch round-trip.
          const updatedStore = {
            ...ds,
            lastSynced: Date.now(),
            kvPairs: {
              ...ds.kvPairs,
              records_count: String(updatedPayload.length),
              payload: JSON.stringify(updatedPayload)
            }
          };
          updatedStoresList.push(updatedStore);
          return updatedStore;
        }
        return ds;
      });

      if (!found) {
        const updatedPayload = mergeNftLists(INITIAL_NFTS_SEED, [offer]);
        const newStore = createDataLayerStore('Higgs NFT Provenance Ledger', {
          type: 'nft_provenance',
          records_count: String(updatedPayload.length),
          payload: JSON.stringify(updatedPayload)
        });
        nextStores.push(newStore);
        updatedStoresList.push(newStore);
      }

      saveStoresToPersistentStorage(nextStores);

      updatedStoresList.forEach(st => {
        pushDataStoreUpdate(st).catch(() => {});
      });

      return nextStores;
    });
  };

  const mirrorDigDataStore = (targetInput) => {
    if (!targetInput || !targetInput.trim()) return null;
    const cleanInput = targetInput.trim();
    const handle = cleanInput.startsWith('@') ? cleanInput : (getXcHandleForAddress(cleanInput) || null);
    const resolvedInfo = handle ? resolveXcHandle(handle) : null;
    // Honest: a mirror is a LOCAL relay identity. A real on-chain store id is only
    // used if the resolved identity already has one; otherwise we never fabricate hex.
    const storeId = cleanInput.startsWith('0x')
      ? cleanInput
      : (resolvedInfo?.storeId || `local-mirror-${Math.random().toString(36).slice(2, 10)}`);
    const ownerDid = resolvedInfo?.did || cleanInput;
    const ownerName = resolvedInfo?.owner || handle || cleanInput;

    const newMirroredStore = {
      ...createDataLayerStore(`📡 Mirrored DIG DataStore: ${ownerName}`, {
        type: 'social_feed',
        owner: ownerDid,
        records_count: String(INITIAL_BOSONS_SEED.length),
        payload: JSON.stringify(INITIAL_BOSONS_SEED)
      }),
      storeId,
      ownerDid,
      ownerName,
      isMirrored: true, // local UI flag: user marked this store as mirrored
      isSubscribed: true, // local UI flag: user marked this store as subscribed
      categoryTag: 'Mirrored P2P DataStore',
      lastSynced: Date.now()
    };

    setDataStores(prev => {
      const exists = prev.some(s => s.storeId === storeId || s.storeName === newMirroredStore.storeName);
      if (exists) return prev;
      const next = [newMirroredStore, ...prev];
      if (typeof window !== 'undefined') {
        try { localStorage.setItem('higgs_dapp_datastores', JSON.stringify(next)); } catch (e) {}
      }
      return next;
    });

    return newMirroredStore;
  };

  return (
    <WalletContext.Provider value={{
      isConnected,
      address,
      did,
      profile,
      walletType,
      balances,
      dataStores,
      userStoreId,
      userStoreMode,
      selectDataStoreMode,
      createNewSovereignDataStore,
      updateProfile,
      registerXcHandle,
      connectWallet,
      disconnectWallet,
      signMessage,
      executeOffer,
      addDataStore,
      addBosonToDataStore,
      addGroupToDataStore,
      addFermionToDataStore,
      addNftOfferToDataStore,
      mintQuarkyNft,
      followingUsers,
      toggleFollowUser,
      isFounderMode,
      toggleFounderMode,
      isAdmin,
      isHiggsDaoFounder,
      quarkyEndpoint,
      setQuarkyEndpoint,
      quarkyToken,
      setQuarkyToken,
      quarkyModel,
      setQuarkyModel,
      comfyUiEndpoint,
      setComfyUiEndpoint,
      updateQuarkyConfig,
      lastQuarkyImage,
      updateLastQuarkyImage,
      quarkyWorkflowConfig,
      updateQuarkyWorkflowConfig,
      quarkyProfiles,
      updateQuarkyProfiles,
      dbrainConfig,
      updateDbrainConfig,
      notBotIdentity,
      verifyNotBotIdentity,
      disconnectNotBotIdentity,
      toggleAgeVerification,
      mirrorDigDataStore,
      updateFermionInDataStore: addFermionToDataStore,
      updateBosonInDataStore: addBosonToDataStore,
      deleteBosonFromDataStore,
      updateGroupInDataStore: addGroupToDataStore,
      updateNftOfferInDataStore: addNftOfferToDataStore,
      activeNetwork,
      switchNetwork,
      isChiaWalletInstalled: typeof window !== 'undefined' ? isChiaWalletInstalled() : false
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}
