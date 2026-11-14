import { describe, it, expect, beforeEach } from 'vitest';
import {
  CHIA_ARENA_GAMES,
  getStateChannelSession,
  openStateChannel,
  recordChannelMove,
  cooperativelyCloseChannel,
  triggerRefereeUnroll,
  getArenaChallenges,
  createArenaChallenge,
  respondArenaChallenge,
  evaluateBestFiveOfN,
  startCalPokerRound,
  commitAndSwapCalPoker,
  startBattleshipMatch,
  fireBattleshipTorpedo,
  startWarMatch,
  playWarRound,
  evaluateKrunkClue,
  startKrunkMatch,
  submitKrunkGuess
} from './chiaGamingService';

describe('Chia Gaming Protocol & P2P State-Channel Service', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('manages 2-of-2 BLS state channels, Potato turns, cooperative close, and Referee unroll', () => {
    expect(CHIA_ARENA_GAMES.map((g) => g.id)).toEqual([
      'space_poker',
      'cal_poker',
      'battleship',
      'war',
      'krunk'
    ]);

    const initial = getStateChannelSession('@alice');
    expect(initial.status).toBe('ACTIVE_OFFCHAIN');
    expect(initial.lockedTotalXch).toBe(4);
    expect(initial.onChainTxCount).toBe(1);

    const custom = openStateChannel({
      playerHandle: '@alice',
      opponentHandle: 'bob',
      depositEachXch: 1.5
    });
    expect(custom.opponentHandle).toBe('@bob');
    expect(custom.lockedTotalXch).toBe(3.0);
    expect(custom.potatoHolder).toBe('PLAYER');

    const afterWin = recordChannelMove({
      gameId: 'cal_poker',
      summary: 'Won CalPoker hand',
      playerDeltaXch: 0.25
    });
    expect(afterWin.playerBalanceXch).toBe(1.75);
    expect(afterWin.opponentBalanceXch).toBe(1.25);
    expect(afterWin.stateSeq).toBe(2);
    expect(afterWin.potatoHolder).toBe('OPPONENT');
    expect(afterWin.offChainZeroGasMoves).toBe(1);

    const closed = cooperativelyCloseChannel();
    expect(closed.status).toBe('CLOSED_COOPERATIVE');
    expect(closed.onChainTxCount).toBe(2);

    // Re-open and test Referee dispute unroll
    openStateChannel({ playerHandle: '@alice', opponentHandle: '@mallory', depositEachXch: 1.0 });
    const disputed = triggerRefereeUnroll('Invalid state signature');
    expect(disputed.status).toBe('DISPUTE_UNROLLED');
    expect(disputed.onChainTxCount).toBe(3);
  });

  it('creates and accepts multi-game Arena challenges', () => {
    const base = getArenaChallenges();
    expect(base.length).toBeGreaterThanOrEqual(4);

    const created = createArenaChallenge({
      gameId: 'battleship',
      challenger: '@alice',
      opponent: 'admiral_bob',
      stakeType: 'NFT_AND_XCH',
      stakeAmountXch: 1.25,
      stakeNftTitle: 'Kraken Destroyer #9'
    });
    expect(created.gameId).toBe('battleship');
    expect(created.opponent).toBe('@admiral_bob');

    const accepted = respondArenaChallenge(created.id, {
      decision: 'ACCEPT',
      responder: '@admiral_bob'
    });
    expect(accepted.status).toBe('IN_PROGRESS');
    expect(getStateChannelSession().lockedTotalXch).toBe(2.5);
  });

  it('deals 16 face-up cards in California Poker and resolves 4-card commit-reveal swaps', () => {
    const round = startCalPokerRound({ playerHandle: '@alice', opponentHandle: '@bram' });
    expect(round.playerDealt).toHaveLength(8);
    expect(round.opponentDealt).toHaveLength(8);
    expect(round.phase).toBe('SELECT_SWAP');

    expect(() => commitAndSwapCalPoker(['A♠', 'K♠'])).toThrow(/4 cards/i);

    const fourIds = round.playerDealt.slice(0, 4).map((c) => c.id);
    const resolved = commitAndSwapCalPoker(fourIds);
    expect(resolved.phase).toBe('SHOWDOWN');
    expect(resolved.playerFinal).toHaveLength(8);
    expect(resolved.opponentFinal).toHaveLength(8);
    expect(resolved.playerEval.bestIds).toHaveLength(5);

    const evalSample = evaluateBestFiveOfN([
      { rank: 'A', value: 14, suit: '♠', id: 'A♠' },
      { rank: 'K', value: 13, suit: '♠', id: 'K♠' },
      { rank: 'Q', value: 12, suit: '♠', id: 'Q♠' },
      { rank: 'J', value: 11, suit: '♠', id: 'J♠' },
      { rank: '10', value: 10, suit: '♠', id: '10♠' },
      { rank: '2', value: 2, suit: '♥', id: '2♥' }
    ]);
    expect(evalSample.name).toBe('Royal Flush');
  });

  it('commits 8x8 Battleship Merkle roots and validates torpedo targeting', () => {
    const match = startBattleshipMatch({ playerHandle: '@alice', opponentHandle: '@bob' });
    expect(match.playerBoardMerkleRoot).toMatch(/^0x[0-9a-f]{64}$/);
    expect(match.playerFleet.reduce((s, f) => s + f.coords.length, 0)).toBe(11);

    const afterShot = fireBattleshipTorpedo(2, 3);
    expect(['HIT', 'MISS']).toContain(afterShot.playerShots['2,3']);
    expect(afterShot.turnCount).toBe(1);

    expect(() => fireBattleshipTorpedo(2, 3)).toThrow(/already been targeted/i);
    expect(() => fireBattleshipTorpedo(9, 0)).toThrow(/bounds/i);
  });

  it('resolves Cryptographic War card duels and records state-channel moves', () => {
    const start = startWarMatch({ playerHandle: '@alice', opponentHandle: '@bob' });
    expect(start.playerPileCount).toBe(26);
    expect(start.opponentPileCount).toBe(26);

    const after = playWarRound();
    expect(after.roundNumber).toBe(1);
    expect(after.playerPileCount + after.opponentPileCount).toBe(52);
    expect(after.lastPlayerCard).toBeTruthy();
    expect(after.lastOpponentCard).toBeTruthy();
  });

  it('evaluates Krunk clues accurately (including duplicate letters) and settles solved puzzles', () => {
    // Secret: BOSON, Guess: BOOST -> B(EXACT), O(EXACT), O(PRESENT for second O), S(PRESENT), T(ABSENT)
    const clues = evaluateKrunkClue('BOOST', 'BOSON');
    expect(clues.map((t) => t.status)).toEqual(['EXACT', 'EXACT', 'PRESENT', 'PRESENT', 'ABSENT']);

    startKrunkMatch({ playerHandle: '@alice', opponentHandle: '@bram', forcedSecretWord: 'QUARK' });
    expect(() => submitKrunkGuess('TOO_LONG')).toThrow(/5-letter/i);

    const turn1 = submitKrunkGuess('SPACE');
    expect(turn1.status).toBe('GUESSING');
    expect(turn1.guesses).toHaveLength(1);

    const turn2 = submitKrunkGuess('QUARK');
    expect(turn2.status).toBe('SOLVED');
    expect(turn2.guesses).toHaveLength(2);
  });
});
