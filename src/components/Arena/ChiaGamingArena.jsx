import { useState, useEffect, useRef } from 'react';
import {
  Swords,
  Spade,
  Crosshair,
  Flame,
  Type,
  Shield,
  Plus,
  Play,
  Check,
  X,
  Download,
  RefreshCw,
  Coins,
  Zap,
  AlertTriangle,
  ExternalLink,
  Layers
} from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { formatDisplayHandle } from '../../services/xcHandleService';
import { formatMerkleRoot } from '../../utils/urlUtils';
import { CHIA_PROTOCOL_CONSTANTS } from '../../constants/chiaConstants';
import ShareLinkButton from '../Common/ShareLinkButton';
import {
  getActivePokerHand,
  startNewPokerHand,
  applyPokerAction
} from '../../services/web2ParityService';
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
  getCalPokerState,
  startCalPokerRound,
  commitAndSwapCalPoker,
  getBattleshipState,
  startBattleshipMatch,
  fireBattleshipTorpedo,
  getWarState,
  startWarMatch,
  playWarRound,
  getKrunkState,
  startKrunkMatch,
  submitKrunkGuess
} from '../../services/chiaGamingService';

const ARENA_TABS = [
  { id: 'lobby', label: 'Challenge Lobby', icon: Swords },
  { id: 'cal_poker', label: 'California Poker', icon: Spade },
  { id: 'battleship', label: 'Merkle Battleship', icon: Crosshair },
  { id: 'war', label: 'Cryptographic War', icon: Flame },
  { id: 'space_poker', label: "Space Hold'em", icon: Coins },
  { id: 'krunk', label: 'Krunk Word Duel', icon: Type },
  { id: 'ledger', label: 'Potato & Referee', icon: Layers }
];

export default function ChiaGamingArena({ initialTargetOpponent = '', initialGame = '' }) {
  const { address, profile } = useWallet();
  const playerHandle = formatDisplayHandle(address, profile?.username) || '@citizen';

  const [activeMode, setActiveMode] = useState(() => {
    if (initialGame && ARENA_TABS.some((t) => t.id === initialGame)) return initialGame;
    return 'lobby';
  });

  // State Channel & Multi-Game States
  const [channel, setChannel] = useState(() => getStateChannelSession(playerHandle));
  const [challenges, setChallenges] = useState(() => getArenaChallenges());
  const [calPoker, setCalPoker] = useState(() => getCalPokerState(playerHandle));
  const [calSelectedIds, setCalSelectedIds] = useState([]);
  const [battleship, setBattleship] = useState(() => getBattleshipState(playerHandle));
  const [focusedRadarCell, setFocusedRadarCell] = useState({ r: 0, c: 0 });
  const [war, setWar] = useState(() => getWarState(playerHandle));
  const [holdem, setHoldem] = useState(() => getActivePokerHand());
  const [raiseInput, setRaiseInput] = useState(80);
  const [krunk, setKrunk] = useState(() => getKrunkState(playerHandle));
  const [krunkInput, setKrunkInput] = useState('');
  const [statusError, setStatusError] = useState('');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(Boolean(initialTargetOpponent));
  const [isChannelModalOpen, setIsChannelModalOpen] = useState(false);
  const [formGameId, setFormGameId] = useState('cal_poker');
  const [formOpponent, setFormOpponent] = useState(initialTargetOpponent || '@open_table');
  const [formStakeType, setFormStakeType] = useState('XCH');
  const [formStakeXch, setFormStakeXch] = useState('1.0');
  const [formNftTitle, setFormNftTitle] = useState('');
  const [channelPeerInput, setChannelPeerInput] = useState('@bram_peer');
  const [channelDepositInput, setChannelDepositInput] = useState('2.0');

  const tabRefs = useRef({});
  const radarButtonRefs = useRef({});

  useEffect(() => {
    if (initialTargetOpponent) {
      setFormOpponent(initialTargetOpponent);
      setIsCreateModalOpen(true);
    }
  }, [initialTargetOpponent]);

  useEffect(() => {
    if (!isCreateModalOpen && !isChannelModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsCreateModalOpen(false);
        setIsChannelModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCreateModalOpen, isChannelModalOpen]);

  const refreshChannel = () => setChannel(getStateChannelSession(playerHandle));

  const selectMode = (nextMode, focusTab = false) => {
    setStatusError('');
    setActiveMode(nextMode);
    const btn = tabRefs.current[nextMode];
    if (btn) {
      if (focusTab) btn.focus();
      try {
        btn.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
      } catch {
        try {
          btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        } catch {
          // Ignore in non-DOM test environments
        }
      }
    }
  };

  const handleTablistKeyDown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const idx = ARENA_TABS.findIndex((t) => t.id === activeMode);
    if (idx === -1) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = ARENA_TABS[(idx + 1) % ARENA_TABS.length];
      selectMode(next.id, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = ARENA_TABS[(idx - 1 + ARENA_TABS.length) % ARENA_TABS.length];
      selectMode(prev.id, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectMode(ARENA_TABS[0].id, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectMode(ARENA_TABS[ARENA_TABS.length - 1].id, true);
    }
  };

  // Spatial Navigation on 8x8 Battleship Radar Grid (preserves native boundary scrolling)
  const handleRadarGridKeyDown = (e, r, c) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const deltas = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1]
    };
    const delta = deltas[e.key];
    if (!delta) return;

    const nr = r + delta[0];
    const nc = c + delta[1];
    // Preserve native viewport scrolling when at the outer boundary of the 8x8 grid
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) return;

    e.preventDefault();
    setFocusedRadarCell({ r: nr, c: nc });
    const nextBtn = radarButtonRefs.current[`${nr},${nc}`];
    if (nextBtn) {
      nextBtn.focus();
      try {
        nextBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } catch {
        // Ignore in JSDOM
      }
    }
  };

  // --- Channel Actions ---
  const handleOpenChannelSubmit = (e) => {
    e.preventDefault();
    try {
      setStatusError('');
      const opened = openStateChannel({
        playerHandle,
        opponentHandle: channelPeerInput,
        depositEachXch: Number(channelDepositInput)
      });
      setChannel(opened);
      setIsChannelModalOpen(false);
    } catch (err) {
      setStatusError(err.message || 'Could not open state channel.');
    }
  };

  const handleCooperativeClose = () => {
    setStatusError('');
    setChannel(cooperativelyCloseChannel());
  };

  const handleRefereeUnroll = () => {
    setStatusError('');
    setChannel(triggerRefereeUnroll('Peer unresponsive — unrolling latest BLS Potato state to Referee Coin'));
  };

  // --- Lobby Actions ---
  const handleCreateChallenge = (e) => {
    e.preventDefault();
    try {
      setStatusError('');
      createArenaChallenge({
        gameId: formGameId,
        challenger: playerHandle,
        opponent: formOpponent,
        stakeType: formStakeType,
        stakeAmountXch: Number(formStakeXch),
        stakeNftTitle: formStakeType === 'NFT_AND_XCH' ? formNftTitle : ''
      });
      setChallenges(getArenaChallenges());
      setIsCreateModalOpen(false);
    } catch (err) {
      setStatusError(err.message || 'Could not publish Arena challenge.');
    }
  };

  const handleRespondChallenge = (ch, decision) => {
    setStatusError('');
    respondArenaChallenge(ch.id, { decision, responder: playerHandle });
    setChallenges(getArenaChallenges());
    refreshChannel();
    if (decision === 'ACCEPT') {
      selectMode(ch.gameId || 'cal_poker');
    }
  };

  const handleDownloadChannelIntent = (ch) => {
    const payload = JSON.stringify(
      {
        protocol: 'higgs-chia-gaming-offer-intent-v2',
        referenceSpec: 'https://github.com/Chia-Network/chia-gaming',
        challengeId: ch.id,
        gameId: ch.gameId,
        gameName: ch.gameName,
        channelMode: ch.channelMode,
        challenger: ch.challenger,
        opponent: ch.opponent,
        stakeType: ch.stakeType,
        stakeAmountXch: ch.stakeAmountXch,
        stakeNftTitle: ch.stakeNftTitle,
        intentDigest: ch.intentDigest
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ch.id}.${ch.gameId}.offer.intent.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- California Poker Actions ---
  const toggleCalCard = (cardId) => {
    if (calPoker.phase === 'SHOWDOWN') return;
    setCalSelectedIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((x) => x !== cardId);
      if (prev.length >= 4) return [...prev.slice(1), cardId];
      return [...prev, cardId];
    });
  };

  const handleAutoPickCalFour = () => {
    if (calPoker.phase === 'SHOWDOWN') return;
    const lowestFour = [...(calPoker.playerDealt || [])]
      .sort((a, b) => a.value - b.value)
      .slice(0, 4)
      .map((c) => c.id);
    setCalSelectedIds(lowestFour);
  };

  const handleCommitCalSwap = () => {
    try {
      setStatusError('');
      const res = commitAndSwapCalPoker(calSelectedIds);
      setCalPoker(res);
      refreshChannel();
    } catch (err) {
      setStatusError(err.message || 'Select 4 cards to swap.');
    }
  };

  const handleNewCalRound = () => {
    setStatusError('');
    setCalSelectedIds([]);
    setCalPoker(startCalPokerRound({ playerHandle, opponentHandle: channel.opponentHandle }));
  };

  // --- Battleship Actions ---
  const handleFireTorpedo = (r, c) => {
    try {
      setStatusError('');
      const res = fireBattleshipTorpedo(r, c);
      setBattleship(res);
      refreshChannel();
    } catch (err) {
      setStatusError(err.message || 'Invalid torpedo sector.');
    }
  };

  const handleNewBattleship = () => {
    setStatusError('');
    setBattleship(startBattleshipMatch({ playerHandle, opponentHandle: channel.opponentHandle }));
  };

  // --- War Actions ---
  const handlePlayWar = (rounds = 1) => {
    setStatusError('');
    let latest = war;
    for (let i = 0; i < rounds; i++) {
      latest = playWarRound();
      if (latest.status === 'FINISHED') break;
    }
    setWar(latest);
    refreshChannel();
  };

  const handleResetWar = () => {
    setStatusError('');
    setWar(startWarMatch({ playerHandle, opponentHandle: channel.opponentHandle }));
  };

  // --- Space Hold'em Actions ---
  const handleHoldemAction = (act) => {
    try {
      setStatusError('');
      const prevStreet = holdem.street;
      const updated = applyPokerAction(act, Number(raiseInput) || 80);
      setHoldem(updated);
      if (prevStreet !== 'SHOWDOWN' && updated.street === 'SHOWDOWN') {
        const delta =
          updated.winner === updated.playerHandle
            ? 0.1
            : updated.winner === updated.opponentHandle
              ? -0.1
              : 0;
        recordChannelMove({
          gameId: 'space_poker',
          summary: `Space Poker (${updated.handId}): ${updated.summary}`,
          playerDeltaXch: delta
        });
        refreshChannel();
      }
    } catch (err) {
      setStatusError(err.message || 'Invalid Holdem action.');
    }
  };

  const handleNewHoldemHand = () => {
    setStatusError('');
    setHoldem(
      startNewPokerHand({
        challengeId: holdem?.challengeId || 'arn_ch_204',
        playerHandle,
        opponentHandle: channel.opponentHandle || '@cypher_ace',
        buyInChips: 1000
      })
    );
  };

  // --- Krunk Actions ---
  const handleKrunkSubmit = (e) => {
    e.preventDefault();
    try {
      setStatusError('');
      const res = submitKrunkGuess(krunkInput);
      setKrunk(res);
      setKrunkInput('');
      refreshChannel();
    } catch (err) {
      setStatusError(err.message || 'Enter a 5-letter word.');
    }
  };

  const handleNewKrunk = () => {
    setStatusError('');
    setKrunkInput('');
    setKrunk(startKrunkMatch({ playerHandle, opponentHandle: channel.opponentHandle }));
  };

  // --- Shared Card Renderer ---
  const renderPlayingCard = (card, { hidden = false, selected = false, highlighted = false, compact = false } = {}) => {
    const sizeCls = compact ? 'w-11 h-16 text-xs' : 'w-14 h-20 text-sm';
    if (hidden || !card) {
      return (
        <div
          className={`${sizeCls} rounded-xl bg-gradient-to-br from-cyan-950 to-violet-950 border border-cyan-400/40 flex items-center justify-center font-mono text-cyan-400 shadow-md`}
        >
          ⚛️
        </div>
      );
    }
    const isRed = card.suit === '♥' || card.suit === '♦';
    return (
      <div
        className={`${sizeCls} rounded-xl bg-slate-950 flex flex-col items-center justify-center font-mono shadow-md transition-transform ${
          selected
            ? 'border-2 border-amber-400 -translate-y-1.5 ring-2 ring-amber-400/40'
            : highlighted
              ? 'border-2 border-emerald-400 ring-2 ring-emerald-400/30'
              : 'border border-cyan-500/40'
        }`}
      >
        <span className={`font-extrabold ${isRed ? 'text-rose-400' : 'text-cyan-200'}`}>{card.rank}</span>
        <span className={`text-base leading-none ${isRed ? 'text-rose-400' : 'text-cyan-300'}`}>{card.suit}</span>
      </div>
    );
  };

  const visibleHoldemBoard = (holdem?.fullBoard || []).slice(0, holdem?.visibleBoardCount || 0);
  const playerSharePct =
    channel.lockedTotalXch > 0
      ? Math.round((channel.playerBalanceXch / channel.lockedTotalXch) * 100)
      : 50;

  return (
    <div className="space-y-6">
      {/* Arena Header & Live Chia State Channel Bar (Stitch Medium-Screen Container-Responsive Layout) */}
      <div className="@container holographic-panel rounded-2xl p-4 sm:p-6 border border-cyan-500/30 space-y-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-violet-500 opacity-80"
        />

        {/* 1. Dedicated Top Eyebrow & Protocol Badge Strip — never squeezes H1 on medium screens */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-cyan-500/15 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 whitespace-nowrap">
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>2-of-2 State Channels</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono rounded-full bg-violet-950/80 border border-violet-500/40 text-violet-200 whitespace-nowrap">
              <Zap className="w-3 h-3 text-violet-400 shrink-0" aria-hidden="true" />
              <span>Potato Protocol • 0-Gas Turns</span>
            </span>
            <span
              title="Chia-for-Agents Finality Rule: Only ~36% of Chia blocks are transaction blocks (~52s interval; non-tx blocks lack timestamps). Referee dispute windows anchor strictly on confirmed_block_index (<6 blocks reorg-reversible)."
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono rounded-full bg-cyan-950/80 border border-cyan-500/40 text-cyan-200 whitespace-nowrap"
            >
              <Shield className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>
                {CHIA_PROTOCOL_CONSTANTS.slot_blocks_target}-Block Referee • ~{CHIA_PROTOCOL_CONSTANTS.mean_tx_block_interval_seconds}s/tx-blk
              </span>
            </span>
          </div>

          <a
            href="https://github.com/Chia-Network/chia-gaming"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-300 hover:text-cyan-200 underline whitespace-nowrap ml-auto"
          >
            <span>Chia-Network/chia-gaming</span>
            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
          </a>
        </div>

        {/* 2. Balanced Arena Title & Pretty-Wrapped Subtitle */}
        <div className="flex items-start gap-3.5">
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-600/30 border border-cyan-400/40 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(0,255,255,0.2)]"
          >
            <Swords className="w-5 h-5 text-cyan-300" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight [text-wrap:balance]">
                Chia P2P Gaming Arena
              </h1>
              <span className="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-500/30 text-cyan-300 font-mono text-[10px] font-bold uppercase whitespace-nowrap">
                Testnet11
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl [text-wrap:pretty]">
              Trustless peer-to-peer gaming powered by Chia payment/state channels, simultaneous commit-reveal entropy, and on-chain Chialisp Referee dispute enforcement — zero house edge or custodial server.
            </p>
          </div>
        </div>

        {/* 3. Container-Responsive 3-Column Action Toolbar — zero mid-label text wrapping */}
        <div className="pt-2 border-t border-cyan-500/15 grid grid-cols-1 @[520px]:grid-cols-3 gap-2.5 w-full">
          <ShareLinkButton
            tab="arena"
            slug={activeMode}
            label="Share Arena"
            className="w-full justify-center px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-violet-500/40 text-violet-200 font-mono text-xs font-bold hover:bg-violet-950/60 whitespace-nowrap"
          />
          <button
            type="button"
            onClick={() => setIsChannelModalOpen(true)}
            className="w-full justify-center px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-cyan-500/40 text-cyan-300 font-mono text-xs font-bold flex items-center gap-1.5 hover:bg-cyan-950/60 cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>New State Channel</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="w-full justify-center px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white font-bold text-xs flex items-center gap-1.5 hover:opacity-95 cursor-pointer whitespace-nowrap shadow-[0_0_15px_rgba(0,255,255,0.2)]"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Issue Arena Challenge</span>
          </button>
        </div>

        {/* 4. Structured 2-of-2 State-Channel Telemetry Sub-Card */}
        <div className="rounded-xl bg-black/55 border border-cyan-500/20 p-3.5 sm:p-4 space-y-3">
          {/* Status Pill + Potato Holder + Settle/Unroll Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-white/5 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                  channel.status === 'ACTIVE_OFFCHAIN'
                    ? 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300'
                    : channel.status === 'CLOSED_COOPERATIVE'
                      ? 'bg-cyan-950/80 border border-cyan-500/40 text-cyan-300'
                      : 'bg-amber-950/80 border border-amber-500/40 text-amber-300'
                }`}
              >
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current" />
                <span>{channel.status}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-950/60 border border-amber-500/30 text-amber-200 text-[10px] whitespace-nowrap">
                <span aria-hidden="true">🥔</span>
                <span>Potato: {channel.potatoHolder === 'PLAYER' ? playerHandle : channel.opponentHandle}</span>
              </span>
            </div>

            {channel.status === 'ACTIVE_OFFCHAIN' && (
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={handleCooperativeClose}
                  className="px-2.5 py-1 rounded-lg bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/70 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  2-of-2 Settle Close
                </button>
                <button
                  type="button"
                  onClick={handleRefereeUnroll}
                  className="px-2.5 py-1 rounded-lg bg-amber-950/80 border border-amber-500/40 text-amber-300 hover:bg-amber-900/70 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  Referee Unroll
                </button>
              </div>
            )}
          </div>

          {/* 3-Column Bento Telemetry Tiles (`@container` responsive) */}
          <div className="grid grid-cols-1 @[520px]:grid-cols-3 gap-2.5 font-mono">
            <div className="rounded-lg bg-slate-950/70 border border-white/5 p-2.5 space-y-0.5 min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>Channel Coin</span>
                <Coins className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="text-xs font-bold text-cyan-300 truncate" title={channel.channelCoinId}>
                {formatMerkleRoot(channel.channelCoinId)}
              </div>
              <div className="text-[10px] text-slate-500 whitespace-nowrap">2-of-2 Multisig Locked</div>
            </div>

            <div className="rounded-lg bg-slate-950/70 border border-white/5 p-2.5 space-y-0.5 min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>Referee Hash</span>
                <Shield className="w-3 h-3 text-violet-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="text-xs font-bold text-violet-300 truncate" title={channel.refereePuzzleHash}>
                {formatMerkleRoot(channel.refereePuzzleHash)}
              </div>
              <div className="text-[10px] text-slate-500 whitespace-nowrap">
                Dispute Window: {CHIA_PROTOCOL_CONSTANTS.slot_blocks_target} blks
              </div>
            </div>

            <div className="rounded-lg bg-slate-950/70 border border-white/5 p-2.5 space-y-0.5 min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>State Sequence</span>
                <Layers className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="text-xs font-bold text-white whitespace-nowrap">
                State Seq #{channel.stateSeq}
              </div>
              <div className="text-[10px] text-emerald-400 whitespace-nowrap">
                {channel.offChainZeroGasMoves} off-chain / {channel.onChainTxCount} on-chain tx
              </div>
            </div>
          </div>

          {/* Live Dual-Player XCH Balance Bar */}
          <div className="space-y-1.5 pt-1 border-t border-white/5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="text-cyan-300 font-bold whitespace-nowrap">
                {playerHandle}: {channel.playerBalanceXch} XCH
              </span>
              <span className="px-2 py-0.5 rounded bg-black/60 border border-slate-700/60 text-slate-300 text-[10px] whitespace-nowrap">
                Locked Total: <strong className="text-white">{channel.lockedTotalXch} XCH</strong>
              </span>
              <span className="text-violet-300 font-bold whitespace-nowrap">
                {channel.opponentHandle}: {channel.opponentBalanceXch} XCH
              </span>
            </div>
            <div className="h-2 rounded-full bg-violet-950/90 overflow-hidden flex border border-white/10">
              <div
                style={{ width: `${playerSharePct}%` }}
                className="bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
              />
            </div>
          </div>
        </div>

        {statusError && (
          <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs font-mono text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{statusError}</span>
          </div>
        )}
      </div>

      {/* Single-Row Scrollable Tablist (`modern-web-guidance` `tabs` compliant) */}
      <div>
        <div
          role="tablist"
          aria-label="Chia Gaming Arena modes"
          onKeyDown={handleTablistKeyDown}
          className="flex overflow-x-auto snap-x snap-proximity border-b border-cyan-500/20"
        >
          {ARENA_TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeMode === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                id={`arena-tab-${tab.id}`}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => selectMode(tab.id)}
                className="flex-none snap-start px-4 py-3 text-xs font-bold relative cursor-pointer transition-colors flex items-center gap-2 text-slate-400 hover:text-white aria-selected:text-cyan-300 aria-selected:after:content-[''] aria-selected:after:absolute aria-selected:after:inset-x-0 aria-selected:after:bottom-0 aria-selected:after:border-b-[3px] aria-selected:after:border-cyan-400"
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. P2P CHALLENGE LOBBY TABPANEL */}
        <div role="tabpanel" aria-labelledby="arena-tab-lobby" hidden={activeMode !== 'lobby'}>
          <div className="pt-5 space-y-5">
            {/* Game Catalog Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {CHIA_ARENA_GAMES.map((g) => (
                <div
                  key={g.id}
                  className="holographic-panel rounded-2xl p-4 border border-cyan-500/20 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-white">{g.name}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950/80 border border-cyan-500/30 text-cyan-300">
                        {g.origin}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{g.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs font-mono">
                    <span className="text-emerald-300">{g.wagerXch} XCH / round</span>
                    <button
                      type="button"
                      onClick={() => selectMode(g.id)}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-sans font-bold text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Launch
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Active P2P Challenges */}
            <div className="space-y-3">
              <h2 className="text-sm font-mono uppercase tracking-wider text-cyan-300">
                Open P2P State-Channel &amp; .offer Challenges ({challenges.length})
              </h2>
              {challenges.map((ch) => (
                <div
                  key={ch.id}
                  className="holographic-panel rounded-2xl p-5 border border-cyan-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-violet-950/80 border border-violet-500/40 text-violet-200 text-[11px] font-mono font-bold">
                        {ch.gameName}
                      </span>
                      <span className="font-mono text-sm font-bold text-cyan-300">{ch.challenger}</span>
                      <span className="text-xs text-slate-400">vs</span>
                      <span className="font-mono text-sm font-bold text-emerald-300">{ch.opponent}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-cyan-950/80 border border-cyan-500/30 text-cyan-300">
                        {ch.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-300">
                      <span className="text-amber-300 font-bold">
                        {ch.stakeAmountXch} XCH {ch.stakeNftTitle ? `+ NFT (${ch.stakeNftTitle})` : ''}
                      </span>
                      <span>{ch.channelMode}</span>
                      <span title={ch.intentDigest} className="text-slate-400">
                        Intent: {formatMerkleRoot(ch.intentDigest)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadChannelIntent(ch)}
                      className="px-3 py-2 rounded-xl bg-slate-900/80 border border-cyan-500/30 text-cyan-300 text-xs font-mono flex items-center gap-1.5 hover:bg-cyan-950/60 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      .offer Intent
                    </button>
                    {ch.status === 'OPEN_CHALLENGE' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRespondChallenge(ch, 'ACCEPT')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept &amp; Play
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondChallenge(ch, 'DECLINE')}
                          className="px-3 py-2 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Decline
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => selectMode(ch.gameId || 'cal_poker')}
                        className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Open Game
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2. CALIFORNIA POKER (`CalPoker`) TABPANEL */}
        <div role="tabpanel" aria-labelledby="arena-tab-cal_poker" hidden={activeMode !== 'cal_poker'}>
          <div className="pt-5">
            <div className="holographic-panel rounded-3xl p-6 border border-cyan-500/30 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    California Poker (CalPoker — Official chia-gaming Reference)
                  </h2>
                  <p className="text-xs text-slate-300">
                    All 16 cards are dealt face-up. Both players commit 4 discards simultaneously and swap them; best 5-of-8 Poker hand wins 0.10 XCH in the state channel.
                  </p>
                </div>
                <div className="text-xs font-mono text-slate-400" title={calPoker.opponentCommitHash}>
                  Peer Commit: <span className="text-cyan-300">{formatMerkleRoot(calPoker.opponentCommitHash)}</span>
                </div>
              </div>

              {/* Opponent 8 Face-Up Cards */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-violet-300 font-bold">
                    OPPONENT ({calPoker.opponentHandle}) — {calPoker.phase === 'SHOWDOWN' ? `Final 8 (${calPoker.opponentEval?.name})` : 'Initial 8 Face-Up Cards'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(calPoker.phase === 'SHOWDOWN' ? calPoker.opponentFinal : calPoker.opponentDealt || []).map((c) => (
                    <div key={c.id}>
                      {renderPlayingCard(c, {
                        highlighted: calPoker.phase === 'SHOWDOWN' && calPoker.opponentEval?.bestIds?.includes(c.id)
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Status Banner */}
              <div className="p-3.5 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 text-sm text-cyan-100 font-medium text-center">
                {calPoker.summary}
              </div>

              {/* Player 8 Face-Up Interactive Cards */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-cyan-300 font-bold">
                    YOUR HAND ({playerHandle}) —{' '}
                    {calPoker.phase === 'SHOWDOWN'
                      ? `Final 8 (${calPoker.playerEval?.name})`
                      : `Selected ${calSelectedIds.length}/4 cards to pass`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {(calPoker.phase === 'SHOWDOWN' ? calPoker.playerFinal : calPoker.playerDealt || []).map((c) => {
                    const isPicked = calSelectedIds.includes(c.id);
                    const isBest = calPoker.phase === 'SHOWDOWN' && calPoker.playerEval?.bestIds?.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={calPoker.phase === 'SHOWDOWN'}
                        onClick={() => toggleCalCard(c.id)}
                        aria-pressed={isPicked}
                        aria-label={`Card ${c.id}${isPicked ? ' selected to swap' : ''}`}
                        className="cursor-pointer disabled:cursor-default focus:outline-none focus:ring-2 focus:ring-cyan-400 rounded-xl"
                      >
                        {renderPlayingCard(c, { selected: isPicked, highlighted: isBest })}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                {calPoker.phase !== 'SHOWDOWN' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoPickCalFour}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Auto-Pick 4 Lowest
                    </button>
                    <button
                      type="button"
                      disabled={calSelectedIds.length !== 4}
                      onClick={handleCommitCalSwap}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                    >
                      Commit &amp; Swap 4 Cards ({calSelectedIds.length}/4)
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleNewCalRound}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Deal Next CalPoker Round
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. MERKLE NAVAL BATTLESHIP TABPANEL */}
        <div role="tabpanel" aria-labelledby="arena-tab-battleship" hidden={activeMode !== 'battleship'}>
          <div className="pt-5">
            <div className="holographic-panel rounded-3xl p-6 border border-cyan-500/30 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    Salvo Naval Battleship — Merkle Board Commitment
                  </h2>
                  <p className="text-xs text-slate-300">
                    Each player commits an 8x8 salted Fleet Merkle Root before turn 1. Use click or 2D arrow keys to target enemy sectors (11 hull segments total).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleNewBattleship}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-bold flex items-center gap-1.5 hover:bg-cyan-950/60 cursor-pointer self-start"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  New Fleet &amp; Salt
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-300">
                <span title={battleship.playerBoardMerkleRoot}>
                  Your Fleet Root: <strong className="text-cyan-300">{formatMerkleRoot(battleship.playerBoardMerkleRoot)}</strong>
                </span>
                <span title={battleship.opponentBoardMerkleRoot}>
                  Enemy Fleet Root: <strong className="text-violet-300">{formatMerkleRoot(battleship.opponentBoardMerkleRoot)}</strong>
                </span>
                <span>Turns: {battleship.turnCount}</span>
              </div>

              <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-xs font-mono text-cyan-100">
                {battleship.summary}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Enemy Radar Grid (Interactive + 2D Spatial Navigation) */}
                <div className="space-y-2">
                  <div className="text-xs font-mono font-bold text-rose-300 uppercase">
                    Enemy Radar ({battleship.opponentHandle}) — Click or Arrow Keys to Fire
                  </div>
                  <div
                    role="grid"
                    aria-label="Enemy Battleship 8 by 8 radar grid"
                    className="inline-grid grid-cols-8 gap-1.5 p-3 rounded-2xl bg-slate-950/90 border border-rose-500/30"
                  >
                    {Array.from({ length: 8 }).map((_, r) => (
                      <div key={r} role="row" className="contents">
                        {Array.from({ length: 8 }).map((__, c) => {
                          const key = `${r},${c}`;
                          const shot = battleship.playerShots[key];
                          const sector = `${String.fromCharCode(65 + r)}${c + 1}`;
                          const isRovingStop = focusedRadarCell.r === r && focusedRadarCell.c === c;
                          return (
                            <div key={key} role="gridcell">
                              <button
                                ref={(el) => {
                                  radarButtonRefs.current[key] = el;
                                }}
                                type="button"
                                tabIndex={isRovingStop ? 0 : -1}
                                aria-label={`Enemy sector ${sector} ${shot || 'untargeted'}`}
                                onFocus={() => setFocusedRadarCell({ r, c })}
                                onKeyDown={(e) => handleRadarGridKeyDown(e, r, c)}
                                onClick={() => handleFireTorpedo(r, c)}
                                className={`w-9 h-9 rounded-lg text-[11px] font-mono font-bold flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-400 ${
                                  shot === 'HIT'
                                    ? 'bg-rose-600/90 border border-rose-300 text-white'
                                    : shot === 'MISS'
                                      ? 'bg-slate-800 border border-slate-600 text-slate-400'
                                      : 'bg-cyan-950/60 hover:bg-cyan-800/60 border border-cyan-500/30 text-cyan-300'
                                }`}
                              >
                                {shot === 'HIT' ? '💥' : shot === 'MISS' ? '•' : sector}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Friendly Fleet Telemetry Grid */}
                <div className="space-y-2">
                  <div className="text-xs font-mono font-bold text-emerald-300 uppercase">
                    Your Committed Fleet ({playerHandle})
                  </div>
                  <div className="inline-grid grid-cols-8 gap-1.5 p-3 rounded-2xl bg-slate-950/90 border border-emerald-500/30">
                    {Array.from({ length: 8 }).map((_, r) =>
                      Array.from({ length: 8 }).map((__, c) => {
                        const key = `${r},${c}`;
                        const hasShip = (battleship.playerFleet || []).some((s) => s.coords.includes(key));
                        const incoming = battleship.opponentShots[key];
                        return (
                          <div
                            key={key}
                            className={`w-9 h-9 rounded-lg text-[11px] font-mono flex items-center justify-center ${
                              incoming === 'HIT'
                                ? 'bg-rose-700 border border-rose-300 text-white font-bold'
                                : hasShip
                                  ? 'bg-emerald-900/70 border border-emerald-400/50 text-emerald-200'
                                  : incoming === 'MISS'
                                    ? 'bg-slate-800 border border-slate-700 text-slate-500'
                                    : 'bg-slate-900/60 border border-slate-800 text-slate-600'
                            }`}
                          >
                            {incoming === 'HIT' ? '🔥' : hasShip ? '🚢' : incoming === 'MISS' ? '•' : ''}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-black/50 border border-cyan-500/15 text-xs font-mono text-slate-300 space-y-1 max-h-28 overflow-y-auto">
                {(battleship.log || []).map((line, i) => (
                  <div key={i}>• {line}</div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 4. CRYPTOGRAPHIC WAR TABPANEL */}
        <div role="tabpanel" aria-labelledby="arena-tab-war" hidden={activeMode !== 'war'}>
          <div className="pt-5">
            <div className="holographic-panel rounded-3xl p-6 border border-amber-500/30 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    Cryptographic War — Dual-Entropy Commit-Reveal Duel
                  </h2>
                  <p className="text-xs text-slate-300">
                    High card wins 0.05 XCH channel ante. Matching ranks trigger an automatic 3-card burn WAR escalation for doubled channel stakes!
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-400" title={war.entropyProofHash}>
                  Entropy Proof: <strong className="text-amber-300">{formatMerkleRoot(war.entropyProofHash)}</strong>
                </span>
              </div>

              {war.wasWarTie && (
                <div className="p-3 rounded-xl bg-amber-950/80 border border-amber-400 text-amber-200 text-xs font-mono font-extrabold text-center">
                  ⚔️ WAR ESCALATION TRIGGERED — {war.warBurnCount} BURN CARDS STAKED!
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center py-4">
                <div className="flex flex-col items-center space-y-2">
                  <span className="text-xs font-mono text-cyan-300 font-bold">
                    {playerHandle} ({war.playerPileCount} cards)
                  </span>
                  {renderPlayingCard(war.lastPlayerCard, { hidden: !war.lastPlayerCard })}
                </div>

                <div className="text-center space-y-2">
                  <div className="text-xs font-mono text-slate-400">ROUND #{war.roundNumber}</div>
                  <div className="text-sm font-bold text-white">{war.summary}</div>
                </div>

                <div className="flex flex-col items-center space-y-2">
                  <span className="text-xs font-mono text-violet-300 font-bold">
                    {war.opponentHandle} ({war.opponentPileCount} cards)
                  </span>
                  {renderPlayingCard(war.lastOpponentCard, { hidden: !war.lastOpponentCard })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => handlePlayWar(1)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Flip Battle Card (0.05 XCH)
                </button>
                <button
                  type="button"
                  onClick={() => handlePlayWar(5)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-200 text-xs font-bold cursor-pointer"
                >
                  Fast-Forward 5 Battles
                </button>
                <button
                  type="button"
                  onClick={handleResetWar}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
                >
                  New 52-Card Split
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 5. SPACE POKER (TEXAS HOLD'EM) TABPANEL */}
        <div role="tabpanel" aria-labelledby="arena-tab-space_poker" hidden={activeMode !== 'space_poker'}>
          <div className="pt-5">
            <div className="holographic-panel rounded-3xl p-6 border border-emerald-500/30 bg-gradient-to-b from-emerald-950/30 via-slate-950/90 to-slate-950 space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <span className="text-xs font-mono text-slate-400">OPPONENT SEAT</span>
                  <div className="text-base font-bold text-violet-300 font-mono">{holdem.opponentHandle}</div>
                  <div className="text-xs font-mono text-emerald-300">Stack: {holdem.opponentStack} chips</div>
                </div>
                <div className="flex items-center gap-2">
                  {(holdem.opponentHole || []).map((c, idx) => (
                    <div key={idx}>{renderPlayingCard(c, { hidden: holdem.street !== 'SHOWDOWN' })}</div>
                  ))}
                </div>
              </div>

              <div className="py-3 flex flex-col items-center justify-center space-y-3">
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className="px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-500/40 text-cyan-300">
                    Street: {holdem.street}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-amber-950/80 border border-amber-500/40 text-amber-300 font-bold">
                    Pot: {holdem.pot} chips
                  </span>
                </div>

                <div className="flex items-center gap-2.5 min-h-[5.5rem]">
                  {[0, 1, 2, 3, 4].map((slotIdx) => (
                    <div key={slotIdx}>
                      {visibleHoldemBoard[slotIdx] ? (
                        renderPlayingCard(visibleHoldemBoard[slotIdx])
                      ) : (
                        <div className="w-14 h-20 rounded-xl border border-dashed border-slate-700 bg-slate-900/40" />
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-sm text-center text-cyan-200 font-medium">{holdem.summary}</p>
              </div>

              <div className="border-t border-white/10 pt-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    {(holdem.playerHole || []).map((c, idx) => (
                      <div key={idx}>{renderPlayingCard(c)}</div>
                    ))}
                  </div>
                  <div>
                    <span className="text-xs font-mono text-slate-400">YOUR HOLE CARDS</span>
                    <div className="text-base font-bold text-cyan-300 font-mono">{playerHandle}</div>
                    <div className="text-xs font-mono text-emerald-300">
                      Stack: {holdem.playerStack} chips • To Call: {holdem.toCall}
                    </div>
                  </div>
                </div>

                {holdem.street !== 'SHOWDOWN' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={holdem.toCall > 0}
                      onClick={() => handleHoldemAction('check')}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                    >
                      Check
                    </button>
                    {holdem.toCall > 0 && (
                      <button
                        type="button"
                        onClick={() => handleHoldemAction('call')}
                        className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Call ({holdem.toCall})
                      </button>
                    )}
                    <div className="flex items-center gap-1 bg-slate-900 border border-cyan-500/30 rounded-xl px-2 py-1">
                      <input
                        type="number"
                        min={holdem.minRaise || 20}
                        max={holdem.playerStack || 1000}
                        value={raiseInput}
                        onChange={(e) => setRaiseInput(e.target.value)}
                        aria-label="Raise chip amount"
                        className="w-16 bg-transparent text-xs font-mono text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleHoldemAction('raise')}
                        className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Raise
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleHoldemAction('all_in')}
                      className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                    >
                      All-In
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHoldemAction('fold')}
                      className="px-3.5 py-2 rounded-xl bg-rose-950/80 border border-rose-500/40 text-rose-300 text-xs font-bold cursor-pointer"
                    >
                      Fold
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleNewHoldemHand}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Deal Next Hand
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 6. KRUNK CRYPTOGRAPHIC WORD DUEL TABPANEL */}
        <div role="tabpanel" aria-labelledby="arena-tab-krunk" hidden={activeMode !== 'krunk'}>
          <div className="pt-5">
            <div className="holographic-panel rounded-3xl p-6 border border-violet-500/30 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    Krunk — Paired Dictionary Word Duel (chia-gaming Official)
                  </h2>
                  <p className="text-xs text-slate-300">
                    Crack your opponent&apos;s salted 5-letter commitment in 6 guesses. Faster solves earn higher XCH multipliers!
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-400" title={krunk.secretCommitment}>
                  Word Commit: <strong className="text-violet-300">{formatMerkleRoot(krunk.secretCommitment)}</strong>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-violet-950/40 border border-violet-500/30 text-xs font-mono text-violet-100 text-center">
                {krunk.summary}
              </div>

              <div className="flex flex-col items-center space-y-2">
                {Array.from({ length: 6 }).map((_, rowIdx) => {
                  const g = krunk.guesses[rowIdx];
                  return (
                    <div key={rowIdx} className="flex items-center gap-2">
                      {Array.from({ length: 5 }).map((__, colIdx) => {
                        const tile = g?.tiles?.[colIdx];
                        return (
                          <div
                            key={colIdx}
                            className={`w-11 h-11 rounded-xl font-mono text-base font-extrabold flex items-center justify-center border ${
                              tile?.status === 'EXACT'
                                ? 'bg-emerald-600 border-emerald-300 text-white'
                                : tile?.status === 'PRESENT'
                                  ? 'bg-amber-600 border-amber-300 text-white'
                                  : tile
                                    ? 'bg-slate-800 border-slate-600 text-slate-300'
                                    : 'bg-slate-950/80 border-slate-800 text-slate-500'
                            }`}
                          >
                            {tile?.letter || ''}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {krunk.status === 'GUESSING' ? (
                <form onSubmit={handleKrunkSubmit} className="flex items-center justify-center gap-2">
                  <input
                    type="text"
                    maxLength={5}
                    placeholder="QUARK"
                    aria-label="5-letter Krunk guess"
                    value={krunkInput}
                    onChange={(e) => setKrunkInput(e.target.value.toUpperCase())}
                    className="w-40 px-3.5 py-2 rounded-xl bg-slate-950 border border-violet-500/40 text-white font-mono text-sm tracking-widest uppercase text-center"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Submit Clue
                  </button>
                </form>
              ) : (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleNewKrunk}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    New Salted Krunk Duel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 7. POTATO & REFEREE LEDGER TABPANEL */}
        <div role="tabpanel" aria-labelledby="arena-tab-ledger" hidden={activeMode !== 'ledger'}>
          <div className="pt-5">
            <div className="holographic-panel rounded-3xl p-6 border border-cyan-500/30 space-y-4">
              <h2 className="text-lg font-extrabold text-white">
                Chialisp State Channel &amp; Referee Unroll Telemetry
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl bg-slate-950/80 border border-cyan-500/20">
                  <div className="text-slate-400">2-of-2 Channel Coin ID</div>
                  <div className="text-cyan-300 truncate" title={channel.channelCoinId}>
                    {channel.channelCoinId}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-cyan-500/20">
                  <div className="text-slate-400">Unroll Coin Puzzle Hash ({channel.unrollTimeoutBlocks} blocks)</div>
                  <div className="text-violet-300 truncate" title={channel.unrollPuzzleHash}>
                    {channel.unrollPuzzleHash}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-cyan-500/20">
                  <div className="text-slate-400">Referee Validator Puzzle Hash</div>
                  <div className="text-emerald-300 truncate" title={channel.refereePuzzleHash}>
                    {channel.refereePuzzleHash}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-cyan-500/20">
                  <div className="text-slate-400">Latest BLS Aggregate Signature (G2Element)</div>
                  <div className="text-amber-300 truncate" title={channel.blsAggregateSig}>
                    {channel.blsAggregateSig}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="text-xs font-mono uppercase text-slate-400">
                  Signed Off-Chain Potato Sequence Log
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {(channel.history || []).map((item) => (
                    <div
                      key={`${item.seq}-${item.stateHash}`}
                      className="p-3 rounded-xl bg-black/50 border border-cyan-500/15 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs font-mono"
                    >
                      <div>
                        <span className="text-cyan-400 font-bold">Seq #{item.seq}</span>{' '}
                        <span className="text-slate-200">{item.summary}</span>
                      </div>
                      <span className="text-slate-400 shrink-0" title={item.stateHash}>
                        State: {formatMerkleRoot(item.stateHash)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal 1: Issue Multi-Game Arena Challenge — Anchored per AGENTS.md Rule 3.1 */}
      {isCreateModalOpen && (
        <div
          aria-labelledby="arena-challenge-modal-title"
          className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overscroll-contain"
        >
          <div className="holographic-panel rounded-2xl p-6 max-w-md w-full border border-cyan-500/40 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="arena-challenge-modal-title" className="text-lg font-extrabold text-white flex items-center gap-2">
                <Shield className="w-5 h-5 text-cyan-400" />
                Issue P2P Chia Arena Challenge
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="Close challenge dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateChallenge} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">Chia Gaming Protocol Mode</label>
                <select
                  value={formGameId}
                  onChange={(e) => setFormGameId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white text-xs font-mono"
                >
                  {CHIA_ARENA_GAMES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.subtitle})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">
                  Target Opponent Handle (or @open_table)
                </label>
                <input
                  type="text"
                  autoFocus
                  value={formOpponent}
                  onChange={(e) => setFormOpponent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">Channel Funding Mode</label>
                <select
                  value={formStakeType}
                  onChange={(e) => setFormStakeType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white text-xs font-mono"
                >
                  <option value="XCH">XCH State Channel (.offer Funding)</option>
                  <option value="NFT_AND_XCH">XCH + Chia NFT1 Trophy</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">Channel Deposit per Peer (XCH)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  value={formStakeXch}
                  onChange={(e) => setFormStakeXch(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white font-mono text-xs"
                />
              </div>

              {formStakeType === 'NFT_AND_XCH' && (
                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">NFT1 Trophy Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Testnet11 Fleet Emblem #04"
                    value={formNftTitle}
                    onChange={(e) => setFormNftTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white font-mono text-xs"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-xs font-bold cursor-pointer"
                >
                  Publish Challenge Intent
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Open New 2-of-2 State Channel — Anchored per AGENTS.md Rule 3.1 */}
      {isChannelModalOpen && (
        <div
          aria-labelledby="arena-channel-modal-title"
          className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overscroll-contain"
        >
          <div className="holographic-panel rounded-2xl p-6 max-w-md w-full border border-cyan-500/40 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="arena-channel-modal-title" className="text-lg font-extrabold text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-cyan-400" />
                Open 2-of-2 Chia Payment / State Channel
              </h2>
              <button
                type="button"
                onClick={() => setIsChannelModalOpen(false)}
                aria-label="Close state channel dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOpenChannelSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">Peer Handle</label>
                <input
                  type="text"
                  autoFocus
                  value={channelPeerInput}
                  onChange={(e) => setChannelPeerInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">Equal XCH Deposit per Player</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.05"
                  value={channelDepositInput}
                  onChange={(e) => setChannelDepositInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white font-mono text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsChannelModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  Lock Channel Funding Coin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
