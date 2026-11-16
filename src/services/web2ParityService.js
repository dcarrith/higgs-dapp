/**
 * web2ParityService.js — Sovereign Web3 Equivalents of Legacy Higgs Boson Web2 Capabilities
 *
 * Bridges every feature from the unfinished Laravel/Inertia Web2 site (/higgs/boson) into pure
 * non-custodial Chia DataLayer + Bech32m .offer intent workflows:
 *  1. Give Mass (Boson & Fermion massing + Hebbian LTP plasticity reinforcement on cited capsules)
 *  2. Custom Fields Registry (+ New Field creation across Feed, Explore & Fermions)
 *  3. Creator & Group Paid Subscriptions (Subscribe, Cancel, Auto-Renew via .offer intent)
 *  4. NFT Collections, Timed Auction Bidding & Provable Burn Registry
 *  5. Multi-Wallet Registry (User & Group Chia addresses with Primary/Default selector)
 *  6. DataLayer Mirror Bounties & Mirror Unsubscribe controls
 *  7. P2P Chia .offer Heads-Up Texas Hold'em Poker Challenges & Hand Engine
 */

import { recordDbrainPlasticity } from './dbrainService';
import {
  parseXchToMojosBigInt,
  classifyBlockFinality
} from '../constants/chiaConstants';
import { sha256HexSync } from './rueDaoService';

export const STORAGE_KEYS = {
  MASS_LEDGER: 'higgs_parity_mass_ledger_v1',
  CUSTOM_FIELDS: 'higgs_parity_custom_fields_v1',
  SUBSCRIPTIONS: 'higgs_parity_subscriptions_v1',
  NFT_COLLECTIONS: 'higgs_parity_nft_collections_v1',
  NFT_BIDS: 'higgs_parity_nft_bids_v1',
  BURNED_NFTS: 'higgs_parity_burned_nfts_v1',
  USER_WALLETS: 'higgs_parity_user_wallets_v1',
  GROUP_WALLETS: 'higgs_parity_group_wallets_v1',
  MIRROR_BOUNTIES: 'higgs_parity_mirror_bounties_v1',
  UNSUBSCRIBED_MIRRORS: 'higgs_parity_unsub_mirrors_v1',
  POKER_CHALLENGES: 'higgs_parity_poker_challenges_v1',
  POKER_ACTIVE_HAND: 'higgs_parity_poker_active_hand_v1'
};

export const DEFAULT_HIGGS_FIELDS = [
  { id: 'All', name: 'All', description: 'Unified sovereign public square' },
  { id: 'Quantum Computing', name: 'Quantum Computing', description: 'Qubits, error correction & lattice cryptography' },
  { id: 'Chia Blockchain', name: 'Chia Blockchain', description: 'PoS2 CHIP-0048, DataLayer, Rue CLVM & .offer swaps' },
  { id: 'Particle Physics', name: 'Particle Physics', description: 'Standard Model, symmetry breaking & collider research' },
  { id: 'Zero-Knowledge Proofs', name: 'Zero-Knowledge Proofs', description: 'not.bot did:julia, Groth16 & privacy circuits' },
  { id: 'Astrophysics', name: 'Astrophysics', description: 'Cosmology, dark matter & orbital telemetry' },
  { id: 'Decentralized Science', name: 'Decentralized Science', description: 'Open peer review, Fermion preprints & Liquid Intelligence' }
];

function readJson(key, fallback) {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    }
  } catch (e) {}
  return fallback;
}

function writeJson(key, value) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}

// ============================================================================
// 1. Give Mass (Boson & Fermion Massing + Hebbian LTP Plasticity)
// ============================================================================

export function getMassLedger() {
  return readJson(STORAGE_KEYS.MASS_LEDGER, {});
}

export function hasUserMassedItem(itemId, userHandle = '@citizen') {
  const ledger = getMassLedger();
  const entry = ledger[itemId];
  return Boolean(entry && Array.isArray(entry.users) && entry.users.includes(userHandle));
}

export function getItemMassCount(itemId, baseMass = 0) {
  const ledger = getMassLedger();
  const delta = ledger[itemId]?.users?.length || 0;
  return Math.max(0, (Number(baseMass) || 0) + delta);
}

export function getUserMassedIds(userHandle = '@citizen') {
  const ledger = getMassLedger();
  return Object.keys(ledger).filter(id => ledger[id]?.users?.includes(userHandle));
}

export function getMassClawbackInfo(itemId) {
  const ledger = getMassLedger();
  return ledger[itemId]?.clawback || null;
}

export async function toggleGiveMass({
  itemId,
  itemType = 'boson', // 'boson' | 'fermion'
  userHandle = '@citizen',
  baseMass = 0,
  textForCitationScan = '',
  tipXch = '0.001',
  clawbackSeconds = 900,
  confirmedBlockIndex = 0,
  peakHeight = 0
} = {}) {
  if (!itemId) throw new Error('itemId is required to Give Mass.');
  const ledger = getMassLedger();
  const prev = ledger[itemId] || { itemType, users: [] };
  const alreadyMassed = prev.users.includes(userHandle);
  const nextUsers = alreadyMassed
    ? prev.users.filter(u => u !== userHandle)
    : [...prev.users, userHandle];

  const tipMojos = parseXchToMojosBigInt(tipXch).toString(10);
  const finality = classifyBlockFinality({ confirmedBlockIndex, peakHeight });
  const clawbackWindowSec = Math.max(0, Number(clawbackSeconds) || 0);
  const clawback = !alreadyMassed && clawbackWindowSec > 0
    ? {
        standard: 'CHIP-0044',
        clawbackSeconds: clawbackWindowSec,
        tipMojos,
        expiresAt: new Date(Date.now() + clawbackWindowSec * 1000).toISOString(),
        finalityTier: finality.tier,
        finalityBadge: finality.badgeLabel
      }
    : null;

  ledger[itemId] = {
    itemType,
    users: nextUsers,
    clawback,
    updatedAt: new Date().toISOString()
  };
  writeJson(STORAGE_KEYS.MASS_LEDGER, ledger);

  // If citizen added Mass and content cites dbrain capsules ([CAP-...]), reinforce via Hebbian LTP!
  let plasticityReceipt = null;
  if (!alreadyMassed && textForCitationScan) {
    const matches = String(textForCitationScan).match(/CAP-[A-Z0-9-]+/g) || [];
    const uniqueCapIds = [...new Set(matches)];
    if (uniqueCapIds.length > 0) {
      plasticityReceipt = await recordDbrainPlasticity({
        capsuleIds: uniqueCapIds,
        outcome: 'ltp',
        executionExitCode: 0
      });
    }
  }

  return {
    itemId,
    massed: !alreadyMassed,
    totalMass: Math.max(0, (Number(baseMass) || 0) + nextUsers.length),
    clawback,
    finality,
    plasticityReceipt
  };
}

// ============================================================================
// 2. Custom Fields Registry (+ New Field)
// ============================================================================

export function getCustomFields() {
  return readJson(STORAGE_KEYS.CUSTOM_FIELDS, []);
}

export function getAllFields() {
  const custom = getCustomFields();
  const existingNames = new Set(DEFAULT_HIGGS_FIELDS.map(f => f.name.toLowerCase()));
  const dedupedCustom = custom.filter(c => c?.name && !existingNames.has(c.name.toLowerCase()));
  return [...DEFAULT_HIGGS_FIELDS, ...dedupedCustom];
}

export function getAllFieldNames() {
  return getAllFields().map(f => f.name);
}

export function createCustomField({ name, description = '', creator = '@citizen' } = {}) {
  const cleanName = String(name || '').trim().slice(0, 40);
  if (cleanName.length < 2) {
    throw new Error('Field name must be at least 2 characters.');
  }
  const all = getAllFields();
  if (all.some(f => f.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error(`Field "${cleanName}" already exists.`);
  }
  const newField = {
    id: cleanName,
    name: cleanName,
    description: String(description || `Sovereign citizen field curated by ${creator}`).trim(),
    creator,
    isCustom: true,
    createdAt: new Date().toISOString()
  };
  writeJson(STORAGE_KEYS.CUSTOM_FIELDS, [...getCustomFields(), newField]);
  return newField;
}

// ============================================================================
// 3. Creator & Group Paid Subscriptions (.offer Intent)
// ============================================================================

export function getSubscriptions() {
  return readJson(STORAGE_KEYS.SUBSCRIPTIONS, []);
}

export function getActiveSubscription(targetId, subscriber = '@citizen') {
  return getSubscriptions().find(
    s => s.targetId === targetId && s.subscriber === subscriber && s.status === 'ACTIVE'
  ) || null;
}

export function createOfferSubscription({
  targetId,
  targetType = 'creator', // 'creator' | 'group'
  targetName = '',
  subscriber = '@citizen',
  priceXch = 0.5,
  intervalDays = 30,
  autoRenew = true
} = {}) {
  if (!targetId) throw new Error('targetId is required for subscription.');
  const subs = getSubscriptions().filter(
    s => !(s.targetId === targetId && s.subscriber === subscriber && s.status === 'ACTIVE')
  );
  const sub = {
    id: `sub_${Date.now().toString(36)}`,
    targetId,
    targetType,
    targetName: targetName || targetId,
    subscriber,
    priceXch: Math.max(0.01, Number(priceXch) || 0.5),
    intervalDays: Math.max(1, Number(intervalDays) || 30),
    autoRenew: Boolean(autoRenew),
    status: 'ACTIVE',
    settlementPosture: 'local_offer_intent',
    intentDigest: sha256HexSync(`sub:${targetType}:${targetId}:${subscriber}:${Date.now()}`),
    startedAt: new Date().toISOString(),
    renewsAt: new Date(Date.now() + (Number(intervalDays) || 30) * 86400000).toISOString()
  };
  writeJson(STORAGE_KEYS.SUBSCRIPTIONS, [sub, ...subs]);
  return sub;
}

export function cancelSubscription(subscriptionId) {
  const subs = getSubscriptions().map(s =>
    s.id === subscriptionId ? { ...s, status: 'CANCELLED', autoRenew: false, cancelledAt: new Date().toISOString() } : s
  );
  writeJson(STORAGE_KEYS.SUBSCRIPTIONS, subs);
  return subs.find(s => s.id === subscriptionId) || null;
}

export function toggleSubscriptionAutoRenew(subscriptionId) {
  const subs = getSubscriptions().map(s =>
    s.id === subscriptionId ? { ...s, autoRenew: !s.autoRenew } : s
  );
  writeJson(STORAGE_KEYS.SUBSCRIPTIONS, subs);
  return subs.find(s => s.id === subscriptionId) || null;
}

// ============================================================================
// 4. NFT Collections, Timed Auction Bidding & Provable Burn
// ============================================================================

const SEED_NFT_COLLECTIONS = [
  {
    id: 'col_genesis_quanta',
    name: 'Genesis Quanta CHIP-0007',
    symbol: 'GQNT',
    royaltyBps: 500,
    creator: '@alice_q',
    description: 'Foundational scientific & quantum field visualizations minted on Chia NFT1.'
  },
  {
    id: 'col_pos2_harvesters',
    name: 'Chia 3.0 PoS2 Plot Relics',
    symbol: 'POS2',
    royaltyBps: 400,
    creator: '@dr_vance',
    description: 'Commemorative k28 single-table Proof of Space 2.0 farm artifacts.'
  }
];

export function getNftCollections() {
  const stored = readJson(STORAGE_KEYS.NFT_COLLECTIONS, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : [...SEED_NFT_COLLECTIONS];
}

export function createNftCollection({
  name,
  symbol = 'HNFT',
  royaltyBps = 500,
  description = '',
  creator = '@citizen'
} = {}) {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) throw new Error('Collection name must be at least 2 characters.');
  const col = {
    id: `col_${Date.now().toString(36)}`,
    name: cleanName,
    symbol: String(symbol || 'HNFT').trim().toUpperCase().slice(0, 8),
    royaltyBps: Math.min(2500, Math.max(0, Number(royaltyBps) || 500)),
    description: String(description || '').trim(),
    creator,
    didAttested: true,
    createdAt: new Date().toISOString()
  };
  writeJson(STORAGE_KEYS.NFT_COLLECTIONS, [col, ...getNftCollections()]);
  return col;
}

export function getNftBids(listingId = null) {
  const all = readJson(STORAGE_KEYS.NFT_BIDS, {});
  if (!listingId) return all;
  return Array.isArray(all[listingId]) ? all[listingId] : [];
}

export function placeNftBid({
  listingId,
  currentFloorXch = 0,
  bidAmountXch,
  bidder = '@citizen'
} = {}) {
  if (!listingId) throw new Error('listingId is required to place an auction bid.');
  const amount = Number(bidAmountXch);
  const existing = getNftBids(listingId);
  const highest = existing.length > 0
    ? Math.max(...existing.map(b => Number(b.amountXch) || 0))
    : Number(currentFloorXch) || 0;

  if (!Number.isFinite(amount) || amount <= highest) {
    throw new Error(`Bid must exceed current high/reserve price of ${highest} XCH.`);
  }

  const bid = {
    id: `bid_${Date.now().toString(36)}`,
    listingId,
    bidder,
    amountXch: Number(amount.toFixed(4)),
    settlementPosture: 'local_offer_bid_intent',
    bidDigest: sha256HexSync(`nft_bid:${listingId}:${bidder}:${amount}`),
    createdAt: new Date().toISOString()
  };

  const all = getNftBids();
  const updatedList = [bid, ...existing.map(b => ({ ...b, status: 'OUTBID' }))];
  all[listingId] = updatedList;
  writeJson(STORAGE_KEYS.NFT_BIDS, all);
  return bid;
}

export function getBurnedNftIds() {
  return readJson(STORAGE_KEYS.BURNED_NFTS, []);
}

export function burnNftItem({ listingId, nftId = '', burner = '@citizen' } = {}) {
  const id = listingId || nftId;
  if (!id) throw new Error('NFT identifier required to burn.');
  const burned = getBurnedNftIds();
  const burnAddress = 'xch1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqm6ks6e8mvy';
  if (!burned.some(b => b.id === id)) {
    const record = {
      id,
      nftId: nftId || id,
      burner,
      burnAddress,
      settlementPosture: 'local_burn_intent',
      burnedAt: new Date().toISOString()
    };
    writeJson(STORAGE_KEYS.BURNED_NFTS, [record, ...burned]);
    return record;
  }
  return burned.find(b => b.id === id);
}

// ============================================================================
// 5. Multi-Wallet Registry (User & Group Wallets)
// ============================================================================

export function getUserWallets(primaryAddress = null) {
  const stored = readJson(STORAGE_KEYS.USER_WALLETS, []);
  if (stored.length > 0) return stored;
  if (primaryAddress) {
    return [{
      id: 'wal_primary',
      label: 'Connected Primary Chia Wallet',
      address: primaryAddress,
      isDefault: true,
      addedAt: '2026-11-01T00:00:00.000Z'
    }];
  }
  return [];
}

export function addUserWallet({ label = 'Cold Vault Wallet', address = '' } = {}, primaryAddress = null) {
  const cleanAddr = String(address || '').trim();
  if (!/^(xch1|txch1)[a-z0-9]{20,}$/i.test(cleanAddr)) {
    throw new Error('Address must be a valid Chia Bech32m xch1... or txch1... puzzle hash address.');
  }
  const current = getUserWallets(primaryAddress);
  if (current.some(w => w.address.toLowerCase() === cleanAddr.toLowerCase())) {
    throw new Error('This wallet address is already registered.');
  }
  const entry = {
    id: `wal_${Date.now().toString(36)}`,
    label: String(label || 'Secondary Chia Wallet').trim(),
    address: cleanAddr,
    isDefault: current.length === 0,
    addedAt: new Date().toISOString()
  };
  const next = [...current, entry];
  writeJson(STORAGE_KEYS.USER_WALLETS, next);
  return next;
}

export function setDefaultUserWallet(walletId, primaryAddress = null) {
  const next = getUserWallets(primaryAddress).map(w => ({
    ...w,
    isDefault: w.id === walletId
  }));
  writeJson(STORAGE_KEYS.USER_WALLETS, next);
  return next;
}

export function removeUserWallet(walletId, primaryAddress = null) {
  const filtered = getUserWallets(primaryAddress).filter(w => w.id !== walletId);
  if (filtered.length > 0 && !filtered.some(w => w.isDefault)) {
    filtered[0] = { ...filtered[0], isDefault: true };
  }
  writeJson(STORAGE_KEYS.USER_WALLETS, filtered);
  return filtered;
}

export function getGroupWallets(groupId) {
  const all = readJson(STORAGE_KEYS.GROUP_WALLETS, {});
  return Array.isArray(all[groupId]) ? all[groupId] : [];
}

export function addGroupWallet(groupId, { label = 'Treasury Cold Vault', address = '', assetType = 'XCH' } = {}) {
  const cleanAddr = String(address || '').trim();
  if (!/^(xch1|txch1)[a-z0-9]{20,}$/i.test(cleanAddr)) {
    throw new Error('Group wallet must be a valid xch1... or txch1... address.');
  }
  const all = readJson(STORAGE_KEYS.GROUP_WALLETS, {});
  const list = Array.isArray(all[groupId]) ? all[groupId] : [];
  const item = {
    id: `gwal_${Date.now().toString(36)}`,
    label: String(label || 'Group Vault').trim(),
    address: cleanAddr,
    assetType,
    isPrimary: list.length === 0,
    addedAt: new Date().toISOString()
  };
  all[groupId] = [...list, item];
  writeJson(STORAGE_KEYS.GROUP_WALLETS, all);
  return all[groupId];
}

// ============================================================================
// 6. DataLayer Mirror Bounties & Mirror Unsubscribe
// ============================================================================

export function getMirrorBounties() {
  return readJson(STORAGE_KEYS.MIRROR_BOUNTIES, [
    {
      id: 'bty_seed_1',
      storeId: '0x9f81c3a04d2e7b1185901234abcdef567890abcdef1234567890abcdef4410',
      rewardXchPerEpoch: 0.35,
      minBandwidthMbps: 100,
      sponsor: '@alice_q',
      settlementPosture: 'local_offer_bounty_intent',
      status: 'OPEN',
      createdAt: '2026-11-12T14:00:00.000Z'
    }
  ]);
}

export function createMirrorBounty({
  storeId,
  rewardXchPerEpoch = 0.25,
  minBandwidthMbps = 100,
  sponsor = '@citizen'
} = {}) {
  const cleanStore = String(storeId || '').trim();
  if (!cleanStore) throw new Error('DataLayer Store ID is required to post a Mirror Bounty.');
  const bounty = {
    id: `bty_${Date.now().toString(36)}`,
    storeId: cleanStore,
    rewardXchPerEpoch: Math.max(0.01, Number(rewardXchPerEpoch) || 0.25),
    minBandwidthMbps: Math.max(10, Number(minBandwidthMbps) || 100),
    sponsor,
    settlementPosture: 'local_offer_bounty_intent',
    intentDigest: sha256HexSync(`mirror_bounty:${cleanStore}:${sponsor}:${rewardXchPerEpoch}`),
    status: 'OPEN',
    createdAt: new Date().toISOString()
  };
  const next = [bounty, ...getMirrorBounties()];
  writeJson(STORAGE_KEYS.MIRROR_BOUNTIES, next);
  return bounty;
}

export function getUnsubscribedMirrorIds() {
  return readJson(STORAGE_KEYS.UNSUBSCRIBED_MIRRORS, []);
}

export function stopMirrorSubscription(mirrorId) {
  const list = getUnsubscribedMirrorIds();
  if (!list.includes(mirrorId)) {
    const next = [...list, mirrorId];
    writeJson(STORAGE_KEYS.UNSUBSCRIBED_MIRRORS, next);
    return next;
  }
  return list;
}

// ============================================================================
// 7. P2P Chia .offer Heads-Up Texas Hold'em Poker Engine
// ============================================================================

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = [
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4', value: 4 },
  { label: '5', value: 5 },
  { label: '6', value: 6 },
  { label: '7', value: 7 },
  { label: '8', value: 8 },
  { label: '9', value: 9 },
  { label: '10', value: 10 },
  { label: 'J', value: 11 },
  { label: 'Q', value: 12 },
  { label: 'K', value: 13 },
  { label: 'A', value: 14 }
];

const SEED_POKER_CHALLENGES = [
  {
    id: 'pkr_ch_101',
    challenger: '@dr_vance',
    opponent: '@open_table',
    stakeType: 'XCH',
    stakeAmountXch: 1.5,
    stakeNftTitle: null,
    blinds: '0.05 / 0.10 XCH',
    status: 'OPEN_CHALLENGE',
    settlementPosture: 'local_offer_escrow_intent',
    intentDigest: '0x88f12904ac71e2b3901234567890abcdef1234567890abcdef12345678901101',
    createdAt: '2026-11-13T09:15:00.000Z'
  },
  {
    id: 'pkr_ch_102',
    challenger: '@alice_q',
    opponent: '@bob_node',
    stakeType: 'NFT_AND_XCH',
    stakeAmountXch: 2.0,
    stakeNftTitle: 'PoS2 k28 Relic #04',
    blinds: '0.10 / 0.20 XCH',
    status: 'OPEN_CHALLENGE',
    settlementPosture: 'local_offer_escrow_intent',
    intentDigest: '0x99a45102bc81e2b3901234567890abcdef1234567890abcdef12345678902202',
    createdAt: '2026-11-13T09:45:00.000Z'
  }
];

export function getPokerChallenges() {
  const stored = readJson(STORAGE_KEYS.POKER_CHALLENGES, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : [...SEED_POKER_CHALLENGES];
}

export function createPokerChallenge({
  challenger = '@citizen',
  opponent = '@open_table',
  stakeType = 'XCH',
  stakeAmountXch = 1.0,
  stakeNftTitle = ''
} = {}) {
  const amt = Number(stakeAmountXch);
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new Error('Poker stake must be a positive XCH amount.');
  }
  const challenge = {
    id: `pkr_ch_${Date.now().toString(36)}`,
    challenger,
    opponent: String(opponent || '@open_table').trim() || '@open_table',
    stakeType,
    stakeAmountXch: Number(amt.toFixed(4)),
    stakeNftTitle: stakeNftTitle ? String(stakeNftTitle).trim() : null,
    blinds: `${(amt / 20).toFixed(2)} / ${(amt / 10).toFixed(2)} XCH`,
    status: 'OPEN_CHALLENGE',
    settlementPosture: 'local_offer_escrow_intent',
    intentDigest: sha256HexSync(`poker_offer:${challenger}:${opponent}:${amt}:${Date.now()}`),
    createdAt: new Date().toISOString()
  };
  const next = [challenge, ...getPokerChallenges()];
  writeJson(STORAGE_KEYS.POKER_CHALLENGES, next);
  return challenge;
}

export function respondPokerChallenge(challengeId, { decision = 'ACCEPT', responder = '@citizen' } = {}) {
  const list = getPokerChallenges().map(c => {
    if (c.id !== challengeId) return c;
    if (decision === 'DECLINE') {
      return { ...c, status: 'DECLINED', respondedBy: responder };
    }
    return {
      ...c,
      status: 'IN_PROGRESS',
      opponent: c.opponent === '@open_table' ? responder : c.opponent,
      acceptedAt: new Date().toISOString()
    };
  });
  writeJson(STORAGE_KEYS.POKER_CHALLENGES, list);
  const matched = list.find(c => c.id === challengeId);
  if (matched && decision === 'ACCEPT') {
    startNewPokerHand({
      challengeId: matched.id,
      playerHandle: responder,
      opponentHandle: matched.challenger === responder ? '@dr_vance' : matched.challenger,
      buyInChips: Math.round(matched.stakeAmountXch * 1000)
    });
  }
  return matched;
}

function buildShuffledDeck(seedOffset = 0) {
  const deck = [];
  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({ rank: r.label, value: r.value, suit: s, id: `${r.label}${s}` });
    }
  }
  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor((Math.random() + (seedOffset ? 0 : 0)) * (i + 1)) % (i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

/**
 * Evaluates exact 5-card Poker hand category & tiebreaker score:
 * 8: Straight Flush, 7: Four of a Kind, 6: Full House, 5: Flush,
 * 4: Straight, 3: Three of a Kind, 2: Two Pair, 1: One Pair, 0: High Card
 */
export function evaluateFiveCardHand(cards = []) {
  if (!Array.isArray(cards) || cards.length !== 5) {
    return { category: 0, name: 'High Card', score: 0 };
  }
  const vals = cards.map(c => c.value).sort((a, b) => b - a);
  const suits = cards.map(c => c.suit);
  const isFlush = suits.every(s => s === suits[0]);

  const uniqueVals = [...new Set(vals)];
  let isStraight = false;
  let straightHigh = vals[0];
  if (uniqueVals.length === 5) {
    if (vals[0] - vals[4] === 4) {
      isStraight = true;
      straightHigh = vals[0];
    } else if (vals[0] === 14 && vals[1] === 5 && vals[4] === 2) {
      // Wheel straight A-2-3-4-5
      isStraight = true;
      straightHigh = 5;
    }
  }

  const freq = {};
  for (const v of vals) freq[v] = (freq[v] || 0) + 1;
  const groups = Object.entries(freq)
    .map(([v, count]) => ({ val: Number(v), count }))
    .sort((a, b) => b.count - a.count || b.val - a.val);

  let category = 0;
  let name = 'High Card';
  if (isStraight && isFlush) {
    category = 8;
    name = straightHigh === 14 ? 'Royal Flush' : 'Straight Flush';
  } else if (groups[0].count === 4) {
    category = 7;
    name = 'Four of a Kind';
  } else if (groups[0].count === 3 && groups[1]?.count === 2) {
    category = 6;
    name = 'Full House';
  } else if (isFlush) {
    category = 5;
    name = 'Flush';
  } else if (isStraight) {
    category = 4;
    name = 'Straight';
  } else if (groups[0].count === 3) {
    category = 3;
    name = 'Three of a Kind';
  } else if (groups[0].count === 2 && groups[1]?.count === 2) {
    category = 2;
    name = 'Two Pair';
  } else if (groups[0].count === 2) {
    category = 1;
    name = 'One Pair';
  }

  const tiebreaker = isStraight
    ? straightHigh * 100000
    : groups.reduce((acc, g, idx) => acc + g.val * Math.pow(15, 4 - idx), 0);

  return {
    category,
    name,
    score: category * 1e8 + tiebreaker
  };
}

export function evaluateSevenCardHoldem(sevenCards = []) {
  if (sevenCards.length < 5) return { category: 0, name: 'High Card', score: 0 };
  if (sevenCards.length === 5) return evaluateFiveCardHand(sevenCards);

  let best = { category: -1, name: 'High Card', score: -1 };
  const n = sevenCards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const candidate = evaluateFiveCardHand([
              sevenCards[a], sevenCards[b], sevenCards[c], sevenCards[d], sevenCards[e]
            ]);
            if (candidate.score > best.score) best = candidate;
          }
        }
      }
    }
  }
  return best;
}

export function startNewPokerHand({
  challengeId = 'pkr_ch_101',
  playerHandle = '@citizen',
  opponentHandle = '@dr_vance',
  buyInChips = 1000
} = {}) {
  const deck = buildShuffledDeck();
  const smallBlind = Math.max(10, Math.round(buyInChips * 0.02));
  const bigBlind = smallBlind * 2;

  const state = {
    handId: `hand_${Date.now().toString(36)}`,
    challengeId,
    playerHandle,
    opponentHandle,
    street: 'PREFLOP', // 'PREFLOP' | 'FLOP' | 'TURN' | 'RIVER' | 'SHOWDOWN'
    pot: smallBlind + bigBlind,
    playerStack: buyInChips - smallBlind,
    opponentStack: buyInChips - bigBlind,
    toCall: smallBlind,
    minRaise: bigBlind,
    playerHole: [deck[0], deck[2]],
    opponentHole: [deck[1], deck[3]],
    fullBoard: [deck[4], deck[5], deck[6], deck[7], deck[8]],
    visibleBoardCount: 0,
    winner: null,
    summary: `Blinds posted (${smallBlind}/${bigBlind} chips). Action on ${playerHandle}.`,
    log: [`New Texas Hold'em hand dealt against ${opponentHandle}.`]
  };

  writeJson(STORAGE_KEYS.POKER_ACTIVE_HAND, state);
  return state;
}

export function getActivePokerHand() {
  const existing = readJson(STORAGE_KEYS.POKER_ACTIVE_HAND, null);
  if (existing && existing.handId) return existing;
  return startNewPokerHand();
}

function advanceStreetOrShowdown(state, nextLog) {
  const order = ['PREFLOP', 'FLOP', 'TURN', 'RIVER', 'SHOWDOWN'];
  const idx = order.indexOf(state.street);
  const nextStreet = order[Math.min(order.length - 1, idx + 1)];
  const boardCounts = { PREFLOP: 0, FLOP: 3, TURN: 4, RIVER: 5, SHOWDOWN: 5 };

  if (nextStreet === 'SHOWDOWN') {
    const pEval = evaluateSevenCardHoldem([...state.playerHole, ...state.fullBoard]);
    const oEval = evaluateSevenCardHoldem([...state.opponentHole, ...state.fullBoard]);
    let winner = 'SPLIT';
    let playerStack = state.playerStack;
    let opponentStack = state.opponentStack;
    let summary = '';

    if (pEval.score > oEval.score) {
      winner = state.playerHandle;
      playerStack += state.pot;
      summary = `${state.playerHandle} wins ${state.pot} chips with ${pEval.name} vs ${oEval.name}!`;
    } else if (oEval.score > pEval.score) {
      winner = state.opponentHandle;
      opponentStack += state.pot;
      summary = `${state.opponentHandle} wins ${state.pot} chips with ${oEval.name} vs ${pEval.name}.`;
    } else {
      const half = Math.floor(state.pot / 2);
      playerStack += half;
      opponentStack += state.pot - half;
      summary = `Split pot (${pEval.name})!`;
    }

    return {
      ...state,
      street: 'SHOWDOWN',
      visibleBoardCount: 5,
      toCall: 0,
      playerStack,
      opponentStack,
      playerHandRank: pEval.name,
      opponentHandRank: oEval.name,
      winner,
      summary,
      log: [...nextLog, summary]
    };
  }

  return {
    ...state,
    street: nextStreet,
    visibleBoardCount: boardCounts[nextStreet],
    toCall: 0,
    summary: `${nextStreet} dealt. Action on ${state.playerHandle}.`,
    log: [...nextLog, `--- ${nextStreet} ---`]
  };
}

/**
 * Applies a player Texas Hold'em action: 'check' | 'call' | 'bet' | 'raise' | 'all_in' | 'fold'
 */
export function applyPokerAction(action = 'check', raiseAmount = 100) {
  const state = getActivePokerHand();
  if (state.street === 'SHOWDOWN') return state;

  let next = { ...state, log: [...(state.log || [])] };

  if (action === 'fold') {
    next.street = 'SHOWDOWN';
    next.visibleBoardCount = 5;
    next.winner = next.opponentHandle;
    next.opponentStack += next.pot;
    next.summary = `${next.playerHandle} folded. ${next.opponentHandle} collects ${next.pot} chips.`;
    next.log.push(next.summary);
    writeJson(STORAGE_KEYS.POKER_ACTIVE_HAND, next);
    return next;
  }

  if (action === 'check') {
    if (next.toCall > 0) {
      throw new Error(`Cannot check when ${next.toCall} chips are required to call.`);
    }
    next.log.push(`${next.playerHandle} checks. ${next.opponentHandle} checks back.`);
    next = advanceStreetOrShowdown(next, next.log);
    writeJson(STORAGE_KEYS.POKER_ACTIVE_HAND, next);
    return next;
  }

  if (action === 'call') {
    const callAmt = Math.min(next.playerStack, next.toCall);
    next.playerStack -= callAmt;
    next.pot += callAmt;
    next.toCall = 0;
    next.log.push(`${next.playerHandle} calls ${callAmt} chips.`);
    next = advanceStreetOrShowdown(next, next.log);
    writeJson(STORAGE_KEYS.POKER_ACTIVE_HAND, next);
    return next;
  }

  if (action === 'bet' || action === 'raise' || action === 'all_in') {
    const wager = action === 'all_in'
      ? next.playerStack
      : Math.min(next.playerStack, Math.max(next.minRaise, Number(raiseAmount) || next.minRaise) + next.toCall);
    next.playerStack -= wager;
    const oppMatch = Math.min(next.opponentStack, wager - next.toCall);
    next.opponentStack -= Math.max(0, oppMatch);
    next.pot += wager + Math.max(0, oppMatch);
    next.toCall = 0;
    next.log.push(
      `${next.playerHandle} ${action === 'all_in' ? 'moves ALL-IN for' : 'raises'} ${wager} chips; ${next.opponentHandle} calls.`
    );
    if (action === 'all_in' || next.playerStack === 0 || next.opponentStack === 0) {
      next.street = 'RIVER';
    }
    next = advanceStreetOrShowdown(next, next.log);
    writeJson(STORAGE_KEYS.POKER_ACTIVE_HAND, next);
    return next;
  }

  return next;
}
