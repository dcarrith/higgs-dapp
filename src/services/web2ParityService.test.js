import { describe, it, expect, beforeEach } from 'vitest';
import {
  toggleGiveMass,
  getItemMassCount,
  hasUserMassedItem,
  getUserMassedIds,
  createCustomField,
  getAllFields,
  createOfferSubscription,
  getActiveSubscription,
  toggleSubscriptionAutoRenew,
  cancelSubscription,
  createNftCollection,
  placeNftBid,
  burnNftItem,
  getBurnedNftIds,
  addUserWallet,
  setDefaultUserWallet,
  removeUserWallet,
  addGroupWallet,
  createMirrorBounty,
  stopMirrorSubscription,
  createPokerChallenge,
  respondPokerChallenge,
  evaluateFiveCardHand,
  startNewPokerHand,
  applyPokerAction
} from './web2ParityService';
import { getDbrainPlasticityLedger } from './dbrainService';

describe('web2ParityService — Sovereign Web3 Parity with Legacy Higgs Boson Web2 Capabilities', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('toggles Give Mass on Bosons/Fermions and triggers Hebbian LTP on cited dbrain capsules', async () => {
    const res1 = await toggleGiveMass({
      itemId: 'boson_101',
      itemType: 'boson',
      userHandle: '@alice_q',
      baseMass: 4,
      textForCitationScan: 'Verified CHIP-0048 k28 plot power telemetry [CAP-HIGGS-2026-0002]'
    });
    expect(res1.massed).toBe(true);
    expect(getItemMassCount('boson_101', 4)).toBe(5);
    expect(hasUserMassedItem('boson_101', '@alice_q')).toBe(true);
    expect(getUserMassedIds('@alice_q')).toContain('boson_101');
    expect(getDbrainPlasticityLedger()['CAP-HIGGS-2026-0002'].weight).toBeGreaterThan(1.0);

    // Toggle off
    const res2 = await toggleGiveMass({ itemId: 'boson_101', userHandle: '@alice_q', baseMass: 4 });
    expect(res2.massed).toBe(false);
    expect(getItemMassCount('boson_101', 4)).toBe(4);
  });

  it('creates custom citizen Fields and manages Creator/Group .offer subscriptions', () => {
    const field = createCustomField({ name: 'Biophysics', description: 'Protein folding & neural physics', creator: '@dr_vance' });
    expect(field.isCustom).toBe(true);
    expect(getAllFields().some(f => f.name === 'Biophysics')).toBe(true);
    expect(() => createCustomField({ name: 'biophysics' })).toThrow(/already exists/);

    const sub = createOfferSubscription({
      targetId: '@DrQuantum',
      targetType: 'creator',
      subscriber: '@citizen',
      priceXch: 0.5,
      autoRenew: true
    });
    expect(getActiveSubscription('@DrQuantum', '@citizen')?.id).toBe(sub.id);

    const toggled = toggleSubscriptionAutoRenew(sub.id);
    expect(toggled.autoRenew).toBe(false);

    cancelSubscription(sub.id);
    expect(getActiveSubscription('@DrQuantum', '@citizen')).toBeNull();
  });

  it('supports NFT Collections, Timed Auction Bidding invariants, and Provable Burn', () => {
    const col = createNftCollection({ name: 'Quantum Relics', symbol: 'qrel', royaltyBps: 750 });
    expect(col.symbol).toBe('QREL');

    expect(() => placeNftBid({ listingId: 'nft_auc_1', currentFloorXch: 2.0, bidAmountXch: 1.5 })).toThrow(/must exceed/);
    const bid1 = placeNftBid({ listingId: 'nft_auc_1', currentFloorXch: 2.0, bidAmountXch: 2.5, bidder: '@alice' });
    expect(bid1.amountXch).toBe(2.5);
    expect(() => placeNftBid({ listingId: 'nft_auc_1', currentFloorXch: 2.0, bidAmountXch: 2.5, bidder: '@bob' })).toThrow(/must exceed/);

    const burned = burnNftItem({ listingId: 'nft_burn_9', burner: '@alice' });
    expect(burned.burnAddress).toContain('xch1qqqqqqqqqq');
    expect(getBurnedNftIds().some(b => b.id === 'nft_burn_9')).toBe(true);
  });

  it('validates Bech32m Multi-Wallet addresses and manages DataLayer Mirror Bounties & Unsubscribe', () => {
    const primary = 'xch1primarywalletaddress000000000000000000';
    expect(() => addUserWallet({ label: 'Bad', address: '0x1234' }, primary)).toThrow(/Bech32m/);

    const list = addUserWallet({ label: 'Cold Vault', address: 'txch1coldvaultaddress99999999999999999999' }, primary);
    expect(list).toHaveLength(2);
    const coldId = list[1].id;

    const afterDefault = setDefaultUserWallet(coldId, primary);
    expect(afterDefault.find(w => w.id === coldId).isDefault).toBe(true);

    const afterRemove = removeUserWallet(coldId, primary);
    expect(afterRemove).toHaveLength(1);
    expect(afterRemove[0].isDefault).toBe(true);

    const gWallets = addGroupWallet('g1', { label: 'DAO Vault', address: 'xch1groupdaovaultaddress1111111111111111' });
    expect(gWallets).toHaveLength(1);

    const bounty = createMirrorBounty({ storeId: '0xabc123', rewardXchPerEpoch: 0.4, sponsor: '@alice' });
    expect(bounty.status).toBe('OPEN');
    expect(stopMirrorSubscription('mir_01')).toContain('mir_01');
  });

  it('evaluates Texas Hold-em 5-card hand rankings accurately and executes P2P Poker street actions', () => {
    const royalFlush = evaluateFiveCardHand([
      { value: 14, suit: '♠' }, { value: 13, suit: '♠' }, { value: 12, suit: '♠' }, { value: 11, suit: '♠' }, { value: 10, suit: '♠' }
    ]);
    const fullHouse = evaluateFiveCardHand([
      { value: 13, suit: '♠' }, { value: 13, suit: '♥' }, { value: 13, suit: '♦' }, { value: 9, suit: '♣' }, { value: 9, suit: '♠' }
    ]);
    const wheelStraight = evaluateFiveCardHand([
      { value: 14, suit: '♠' }, { value: 2, suit: '♥' }, { value: 3, suit: '♦' }, { value: 4, suit: '♣' }, { value: 5, suit: '♠' }
    ]);
    const onePair = evaluateFiveCardHand([
      { value: 11, suit: '♠' }, { value: 11, suit: '♥' }, { value: 8, suit: '♦' }, { value: 4, suit: '♣' }, { value: 2, suit: '♠' }
    ]);

    expect(royalFlush.name).toBe('Royal Flush');
    expect(fullHouse.name).toBe('Full House');
    expect(wheelStraight.name).toBe('Straight');
    expect(royalFlush.score).toBeGreaterThan(fullHouse.score);
    expect(fullHouse.score).toBeGreaterThan(wheelStraight.score);
    expect(wheelStraight.score).toBeGreaterThan(onePair.score);

    const ch = createPokerChallenge({ challenger: '@alice_q', opponent: '@bob_node', stakeAmountXch: 2.0 });
    const accepted = respondPokerChallenge(ch.id, { decision: 'ACCEPT', responder: '@bob_node' });
    expect(accepted.status).toBe('IN_PROGRESS');

    startNewPokerHand({ challengeId: ch.id, playerHandle: '@bob_node', opponentHandle: '@alice_q', buyInChips: 1000 });
    // Preflop has toCall > 0, so check must throw
    expect(() => applyPokerAction('check')).toThrow(/Cannot check/);

    const flop = applyPokerAction('call');
    expect(flop.street).toBe('FLOP');
    expect(flop.visibleBoardCount).toBe(3);

    const turn = applyPokerAction('check');
    expect(turn.street).toBe('TURN');

    const showdown = applyPokerAction('all_in');
    expect(showdown.street).toBe('SHOWDOWN');
    expect(showdown.winner).toBeTruthy();
  });
});
