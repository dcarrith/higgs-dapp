/**
 * Canonical Chia Protocol Constants, Mojo BigInt Math, Finality Classifier & Agent Guardrails
 *
 * Grounded in `Chia-Network/chia-for-agents` (commit 31ba671, verified against
 * `chia-blockchain >=2.7.4` and `chia-mcp 1.0.2`).
 * Safe to import from both Node.js ESM (`server/server.js`) and Vite browser bundles.
 */

export const CHIA_PROTOCOL_CONSTANTS = Object.freeze({
  chia_blockchain_version: '>=2.7.4',
  last_updated: '2026-09-19',
  mojos_per_xch: 1_000_000_000_000,
  cat_decimal_places: 3,
  mojos_per_cat: 1_000,
  address_prefixes: Object.freeze({
    mainnet: 'xch',
    testnet11: 'txch'
  }),
  genesis_challenges: Object.freeze({
    mainnet: 'ccd5bb71183532bff220ba46c268991a3ff07eb358e8255a65c30a2dce0e5fbb',
    testnet11: '37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615'
  }),
  agg_sig_additional_data: Object.freeze({
    mainnet: 'ccd5bb71183532bff220ba46c268991a3ff07eb358e8255a65c30a2dce0e5fbb',
    testnet11: '37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615'
  }),
  rpc_urls: Object.freeze({
    mainnet: 'https://api.coinset.org',
    testnet11: 'https://testnet11.api.coinset.org'
  }),
  max_block_cost_clvm: 11_000_000_000,
  max_tx_clvm_cost: 5_500_000_000,
  mempool_block_buffer: 10,
  sub_slot_time_target: 600,
  slot_blocks_target: 32,
  tx_block_ratio: 0.36,
  mean_tx_block_interval_seconds: 52,
  standard_xch_send_cost_standalone: 17_000_000,
  standard_xch_send_cost_in_generator: 6_000_000,
  node_cost_estimates: Object.freeze({
    send_xch_transaction: 9_401_710,
    send_xch_standalone: 17_000_000,
    cat_spend: 36_382_111,
    take_offer: 721_393_265,
    cancel_offer: 212_443_993,
    nft_set_nft_did: 115_540_006,
    nft_transfer_nft: 74_385_541,
    create_new_pool_wallet: 18_055_407,
    pw_absorb_rewards: 82_668_466,
    create_new_did_wallet: 57_360_396
  }),
  condition_opcodes: Object.freeze({
    REMARK: '0x01',
    AGG_SIG_PARENT: '0x2b',
    AGG_SIG_PUZZLE: '0x2c',
    AGG_SIG_AMOUNT: '0x2d',
    AGG_SIG_PUZZLE_AMOUNT: '0x2e',
    AGG_SIG_PARENT_AMOUNT: '0x2f',
    AGG_SIG_PARENT_PUZZLE: '0x30',
    AGG_SIG_UNSAFE: '0x31',
    AGG_SIG_ME: '0x32',
    CREATE_COIN: '0x33',
    RESERVE_FEE: '0x34',
    CREATE_COIN_ANNOUNCEMENT: '0x3c',
    ASSERT_COIN_ANNOUNCEMENT: '0x3d',
    CREATE_PUZZLE_ANNOUNCEMENT: '0x3e',
    ASSERT_PUZZLE_ANNOUNCEMENT: '0x3f',
    ASSERT_CONCURRENT_SPEND: '0x40',
    ASSERT_CONCURRENT_PUZZLE: '0x41',
    SEND_MESSAGE: '0x42',
    RECEIVE_MESSAGE: '0x43',
    ASSERT_MY_COIN_ID: '0x46',
    ASSERT_MY_PARENT_ID: '0x47',
    ASSERT_MY_PUZZLEHASH: '0x48',
    ASSERT_MY_AMOUNT: '0x49',
    ASSERT_MY_BIRTH_SECONDS: '0x4a',
    ASSERT_MY_BIRTH_HEIGHT: '0x4b',
    ASSERT_EPHEMERAL: '0x4c',
    ASSERT_SECONDS_RELATIVE: '0x50',
    ASSERT_SECONDS_ABSOLUTE: '0x51',
    ASSERT_HEIGHT_RELATIVE: '0x52',
    ASSERT_HEIGHT_ABSOLUTE: '0x53',
    ASSERT_BEFORE_SECONDS_RELATIVE: '0x54',
    ASSERT_BEFORE_SECONDS_ABSOLUTE: '0x55',
    ASSERT_BEFORE_HEIGHT_RELATIVE: '0x56',
    ASSERT_BEFORE_HEIGHT_ABSOLUTE: '0x57',
    SOFTFORK: '0x5a'
  }),
  condition_opcodes_by_hex: Object.freeze({
    '0x01': 'REMARK',
    '0x2b': 'AGG_SIG_PARENT',
    '0x2c': 'AGG_SIG_PUZZLE',
    '0x2d': 'AGG_SIG_AMOUNT',
    '0x2e': 'AGG_SIG_PUZZLE_AMOUNT',
    '0x2f': 'AGG_SIG_PARENT_AMOUNT',
    '0x30': 'AGG_SIG_PARENT_PUZZLE',
    '0x31': 'AGG_SIG_UNSAFE',
    '0x32': 'AGG_SIG_ME',
    '0x33': 'CREATE_COIN',
    '0x34': 'RESERVE_FEE',
    '0x3c': 'CREATE_COIN_ANNOUNCEMENT',
    '0x3d': 'ASSERT_COIN_ANNOUNCEMENT',
    '0x3e': 'CREATE_PUZZLE_ANNOUNCEMENT',
    '0x3f': 'ASSERT_PUZZLE_ANNOUNCEMENT',
    '0x40': 'ASSERT_CONCURRENT_SPEND',
    '0x41': 'ASSERT_CONCURRENT_PUZZLE',
    '0x42': 'SEND_MESSAGE',
    '0x43': 'RECEIVE_MESSAGE',
    '0x46': 'ASSERT_MY_COIN_ID',
    '0x47': 'ASSERT_MY_PARENT_ID',
    '0x48': 'ASSERT_MY_PUZZLEHASH',
    '0x49': 'ASSERT_MY_AMOUNT',
    '0x4a': 'ASSERT_MY_BIRTH_SECONDS',
    '0x4b': 'ASSERT_MY_BIRTH_HEIGHT',
    '0x4c': 'ASSERT_EPHEMERAL',
    '0x50': 'ASSERT_SECONDS_RELATIVE',
    '0x51': 'ASSERT_SECONDS_ABSOLUTE',
    '0x52': 'ASSERT_HEIGHT_RELATIVE',
    '0x53': 'ASSERT_HEIGHT_ABSOLUTE',
    '0x54': 'ASSERT_BEFORE_SECONDS_RELATIVE',
    '0x55': 'ASSERT_BEFORE_SECONDS_ABSOLUTE',
    '0x56': 'ASSERT_BEFORE_HEIGHT_RELATIVE',
    '0x57': 'ASSERT_BEFORE_HEIGHT_ABSOLUTE',
    '0x5a': 'SOFTFORK'
  }),
  puzzle_mod_hashes: Object.freeze({
    p2_delegated_puzzle_or_hidden_puzzle:
      '0xe9aaa49f45bad5c889b86ee3341550c155cfdd10c3a6757de618d20612fffd52',
    cat_v2: '0x37bef360ee858133b69d595a906dc45d01af50379dad515eb9518abb7c1d2a7a',
    singleton_top_layer_v1_1:
      '0x7faa3253bfddd1e0decb0906b2dc6247bbc4cf608f58345d173adb63e8b47c9f',
    nft_state_layer: '0xa04d9f57764f54a43e4030befb4d80026e870519aaa66334aef8304f5d0393c2',
    settlement_payments: '0xcfbfdeed5c4ca2de3d0bf520b9cb4bb7743a359bd2e6a188d19ce7dffc21d3e7'
  })
});

export const MAX_UINT64_BIGINT = (1n << 64n) - 1n; // 18446744073709551615n
export const MAX_SAFE_INTEGER_BIGINT = BigInt(Number.MAX_SAFE_INTEGER); // 9007199254740991n (~9,007.2 XCH)
export const MOJOS_PER_XCH_BIGINT = 1_000_000_000_000n; // 10^12
export const MOJOS_PER_CAT_BIGINT = 1_000n; // 10^3 (CAT2 standard uses 3 decimal places)

/**
 * Curated registry of verified CAT2 TAIL hashes (`asset_id`s).
 * Per `SECURITY.md`, CAT ticker symbols are unverified human strings; identity
 * MUST be checked by `asset_id` (TAIL program tree hash), never by ticker alone.
 */
export const TRUSTED_CAT_ASSET_REGISTRY = Object.freeze({
  // HIGGS / DIG / dbrain ecosystem CAT2 TAILs
  '00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f': {
    ticker: 'DIG',
    name: 'DIG Network Mirror Utility Token',
    network: 'testnet11'
  },
  'e6a560b0c37b1ead821ad59961e2c86046228a6e5c2c58ba9ec15ed44581a1d9': {
    ticker: 'HGOV',
    name: 'Higgs Chia DAO v1 Governance Token',
    network: 'testnet11'
  },
  // Canonical Chia mainnet ecosystem CAT2 TAILs
  'fa4a180ac326e67ea289b869e3448256f6af05721f7cf934cb9901baa6b7a99d': {
    ticker: 'wUSDC.b',
    name: 'Wrapped USDC (warp.green Base)',
    network: 'mainnet'
  },
  'a628c1c2c6fcb74d53746157e438e108eab5c0bb3e5c80ff9b1910b3e4832913': {
    ticker: 'SBX',
    name: 'Spacebucks CAT2',
    network: 'mainnet'
  },
  '6d95dae356e32a71db5ddcb42224754a02524c615c5fc35f568c2af04774e589': {
    ticker: 'DBX',
    name: 'Dexie Bucks CAT2',
    network: 'mainnet'
  }
});

/**
 * Verifies a CAT2 `asset_id` against `TRUSTED_CAT_ASSET_REGISTRY` and detects
 * counterfeit ticker impersonation (e.g. a rogue TAIL claiming ticker `wUSDC.b` or `DIG`).
 */
export function verifyCatAssetId({ assetId, claimedTicker = '' } = {}) {
  const normalizedId = String(assetId || '')
    .trim()
    .toLowerCase()
    .replace(/^0x/, '');
  const cleanTicker = String(claimedTicker || '').trim();

  if (!normalizedId || !/^[0-9a-f]{64}$/.test(normalizedId)) {
    return {
      verified: false,
      impersonationWarning: Boolean(cleanTicker),
      status: 'MISSING_OR_INVALID_ASSET_ID',
      canonical: null,
      reason: 'CAT2 tokens require a 64-hex-character TAIL asset_id; never trust ticker strings alone.'
    };
  }

  const entry = TRUSTED_CAT_ASSET_REGISTRY[normalizedId] || null;
  if (entry) {
    const tickerMismatch =
      Boolean(cleanTicker) && cleanTicker.toLowerCase() !== entry.ticker.toLowerCase();
    return {
      verified: !tickerMismatch,
      impersonationWarning: tickerMismatch,
      status: tickerMismatch ? 'TICKER_MISMATCH_FOR_ASSET_ID' : 'VERIFIED_CAT2',
      canonical: { assetId: `0x${normalizedId}`, ...entry },
      reason: tickerMismatch
        ? `Asset ID 0x${normalizedId.slice(0, 8)}… belongs to ${entry.ticker}, not "${cleanTicker}".`
        : `Verified ${entry.ticker} (${entry.name}).`
    };
  }

  const collidingKnownTicker = cleanTicker
    ? Object.entries(TRUSTED_CAT_ASSET_REGISTRY).find(
        ([, meta]) => meta.ticker.toLowerCase() === cleanTicker.toLowerCase()
      )
    : null;

  if (collidingKnownTicker) {
    return {
      verified: false,
      impersonationWarning: true,
      status: 'COUNTERFEIT_TICKER_SPOOF',
      canonical: null,
      reason: `Unrecognized TAIL 0x${normalizedId.slice(0, 8)}… claims protected ticker "${cleanTicker}" (expected TAIL 0x${collidingKnownTicker[0].slice(0, 8)}…).`
    };
  }

  return {
    verified: false,
    impersonationWarning: false,
    status: 'UNVERIFIED_CUSTOM_CAT',
    canonical: null,
    reason: `Custom CAT2 TAIL 0x${normalizedId.slice(0, 8)}… is not in the pinned HIGGS registry; verify full asset_id before accepting.`
  };
}

function parseDecimalToScaledBigInt(value, decimals, unitLabel) {
  if (typeof value === 'bigint') {
    if (value < 0n || value > MAX_UINT64_BIGINT) {
      throw new RangeError(`${unitLabel} mojo amount out of uint64 bounds [0, 2^64 - 1].`);
    }
    return value;
  }

  if (value === null || value === undefined || value === '') {
    throw new TypeError(`${unitLabel} amount is required.`);
  }

  let rawStr;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${unitLabel} amount must be a non-negative finite number.`);
    }
    // Avoid scientific notation like 5e-5 from Number.prototype.toString()
    rawStr = value.toFixed(decimals).replace(/\.?0+$/, '') || '0';
  } else if (typeof value === 'string') {
    rawStr = value.trim();
  } else {
    throw new TypeError(`Unsupported ${unitLabel} amount type: ${typeof value}`);
  }

  if (!/^\d+(?:\.\d+)?$/.test(rawStr)) {
    throw new RangeError(`Invalid ${unitLabel} decimal representation: "${rawStr}".`);
  }

  const [wholePart, fracPart = ''] = rawStr.split('.');
  if (fracPart.length > decimals) {
    throw new RangeError(
      `${unitLabel} supports at most ${decimals} decimal places (received ${fracPart.length}).`
    );
  }

  const paddedFrac = fracPart.padEnd(decimals, '0');
  const scale = 10n ** BigInt(decimals);
  const totalMojos = BigInt(wholePart) * scale + BigInt(paddedFrac || '0');

  if (totalMojos < 0n || totalMojos > MAX_UINT64_BIGINT) {
    throw new RangeError(`${unitLabel} mojo amount exceeds uint64 ceiling (2^64 - 1).`);
  }

  return totalMojos;
}

/**
 * Exact decimal XCH -> mojo (`BigInt`) conversion without IEEE-754 float loss above ~9.0072 XCH.
 * Note: Passing a string (`"15.123456789012"`) preserves full 12-decimal precision across all uint64 values.
 */
export function parseXchToMojosBigInt(xchValue) {
  return parseDecimalToScaledBigInt(xchValue, 12, 'XCH');
}

/**
 * Exact decimal CAT2 -> mojo (`BigInt`) conversion using Chia's 3-decimal CAT2 standard (1 CAT = 1,000 mojos).
 */
export function parseCatToMojosBigInt(catValue) {
  return parseDecimalToScaledBigInt(catValue, 3, 'CAT2');
}

/**
 * Serializes a mojo `BigInt` safely for JSON-RPC payloads: returns a JS integer
 * when `<= Number.MAX_SAFE_INTEGER` (~9.0072 XCH) and an exact decimal string above it.
 */
export function mojosBigIntToJsonSafe(mojosBigInt) {
  const big = BigInt(mojosBigInt);
  if (big < 0n || big > MAX_UINT64_BIGINT) {
    throw new RangeError('Mojo amount out of uint64 bounds.');
  }
  return big <= MAX_SAFE_INTEGER_BIGINT ? Number(big) : big.toString(10);
}

/**
 * Formats an integer mojo count (`BigInt | string | number`) into an exact decimal XCH string.
 */
export function formatMojosToXchString(mojos, maxFractionDigits = 12) {
  let big;
  if (typeof mojos === 'bigint') {
    big = mojos;
  } else if (typeof mojos === 'string' && /^\d+$/.test(mojos.trim())) {
    big = BigInt(mojos.trim());
  } else if (typeof mojos === 'number' && Number.isFinite(mojos) && mojos >= 0) {
    big = BigInt(Math.trunc(mojos));
  } else {
    throw new TypeError('mojos must be a non-negative integer or BigInt.');
  }

  if (big < 0n) throw new RangeError('mojos cannot be negative.');
  const whole = big / MOJOS_PER_XCH_BIGINT;
  const rem = big % MOJOS_PER_XCH_BIGINT;
  if (rem === 0n) return whole.toString(10);

  const fracFull = rem.toString(10).padStart(12, '0');
  const clipped = fracFull.slice(0, Math.min(12, Math.max(1, maxFractionDigits))).replace(/0+$/, '');
  return clipped ? `${whole.toString(10)}.${clipped}` : whole.toString(10);
}

/**
 * `BigInt`-safe Chia singleton v1.1 odd-mojo validator (`(amount & 1n) === 1n`).
 * Replaces 32-bit JS bitwise `(bond & 1)` truncation on large mojo amounts.
 */
export function isOddSingletonMojoAmount(mojoValue) {
  try {
    let big;
    if (typeof mojoValue === 'bigint') {
      big = mojoValue;
    } else if (typeof mojoValue === 'string' && /^\d+$/.test(mojoValue.trim())) {
      big = BigInt(mojoValue.trim());
    } else if (typeof mojoValue === 'number') {
      if (!Number.isSafeInteger(mojoValue) || mojoValue <= 0) return false;
      big = BigInt(mojoValue);
    } else {
      return false;
    }
    return big > 0n && big <= MAX_UINT64_BIGINT && (big & 1n) === 1n;
  } catch {
    return false;
  }
}

/**
 * Classifies Chia block-height confirmation confidence per `Chia-Network/chia-for-agents`
 * (`coin-model.md` & `SECURITY.md` — Nakamoto Proof-of-Space-and-Time probabilistic finality).
 * Anchors strictly on `confirmedBlockIndex` vs `peakHeight`, never farmer-supplied timestamps.
 */
export function classifyBlockFinality({ confirmedBlockIndex = 0, peakHeight = 0 } = {}) {
  const conf = Number(confirmedBlockIndex) || 0;
  const peak = Number(peakHeight) || 0;

  if (conf <= 0) {
    return {
      tier: 'MEMPOOL_PENDING',
      confirmations: 0,
      isReorgReversible: true,
      badgeLabel: '0 Blocks • Unconfirmed',
      detail: 'Not yet included in a transaction block (~52s mean tx-block interval).'
    };
  }

  const depth = peak >= conf ? peak - conf + 1 : 1;
  if (depth < 6) {
    return {
      tier: 'REORG_REVERSIBLE',
      confirmations: depth,
      isReorgReversible: true,
      badgeLabel: `${depth} Block${depth === 1 ? '' : 's'} • Reorg-Reversible (<6)`,
      detail: 'Shallow confirmation depth; wait >=6 blocks (~2m) before treating as settled.'
    };
  }

  if (depth < 192) {
    return {
      tier: 'STANDARD_CONFIDENCE',
      confirmations: depth,
      isReorgReversible: false,
      badgeLabel: `${depth} Blocks • Standard Confidence (6+)`,
      detail: 'Sufficient for ordinary social & marketplace actions; wait 192+ blocks (~1h) for high-value treasury settlements.'
    };
  }

  return {
    tier: 'HIGH_VALUE_CONFIDENCE',
    confirmations: depth,
    isReorgReversible: false,
    badgeLabel: `${depth} Blocks • High-Value Finality (192+)`,
    detail: 'Deep Proof-of-Space-and-Time confirmation (~1h+); safe for DAO treasury & state-channel settlements.'
  };
}

const CHIA_DOMAIN_QUERY_REGEX =
  /\b(chia|xch|txch|mojo|mojos|cat2?|chialisp|clvm|rue|datalayer|singleton|offer1[a-z0-9]*|nft1[a-z0-9]*|did:chia|bech32m|coinset|tibetswap|the\s+forge|warp\.green|bls-signatures|chia_rs|clawback|chip-\d+|pos2|plot\s+strength|mempool|spendbundle|coin_spend|puzzle_hash|tail_hash)\b/i;

export function isChiaDomainQuery(text = '') {
  return CHIA_DOMAIN_QUERY_REGEX.test(String(text || ''));
}

/**
 * Distilled `Chia-Network/chia-for-agents` (`llms.txt` + `ECOSYSTEM.md` + `SECURITY.md`)
 * system prompt guardrail block injected into `@quarky` when answering Chia/Web3 queries.
 */
export const CHIA_FOR_AGENTS_SYSTEM_GUARDRAILS = `
[CHIA-FOR-AGENTS PROTOCOL GROUNDING — VERIFIED CHIA >=2.7.4]
Follow these exact Chia protocol invariants and NEVER apply Ethereum/EVM assumptions:
1. Coin-Set Model (Not Account Model): Balances are sums of unspent coins across many HD-derived puzzle hashes (1 wallet != 1 address). Coin ID = sha256(parent_coin_info || puzzle_hash || uint64_be_amount). Coins have NO "type" field — asset type (CAT2 0x37bef360..., Singleton v1.1 0x7faa3253..., NFT state layer 0xa04d9f57..., Settlement/Offer 0xcfbfdeed...) is determined strictly by outer puzzle mod hash.
2. Exact Mojo Units: 1 XCH = 10^12 mojos (12 decimals), whereas 1 CAT2 token = 1,000 mojos (3 decimals, NOT 12 or 18!). Chia singletons require an ODD mojo amount ((amount & 1) == 1).
3. Consensus & Blocks: Chia uses Proof of Space and Time (Nakamoto probabilistic finality, ZERO Proof-of-Stake XCH staking/slashing). Blocks arrive every ~18.75s, but only ~36% are transaction blocks (~52s mean interval); non-tx blocks carry NO timestamp. Anchor timelocks and dispute windows to block height (<6 blocks = reorg-reversible, >=6 = standard confidence, >=192 / ~1h = high-value confidence).
4. Mempool & RPC Traps: Mempool inclusion sorts by fee-per-CLVM-cost (take_offer ~721.4M cost vs standalone XCH send ~17M cost), NOT flat fee. push_tx returning status: "PENDING" is NOT confirmation — MEMPOOL_CONFLICT and unmet ASSERT_HEIGHT_* conditions return PENDING.
5. Offer & CAT Security: CAT ticker strings are unverified; verify CATs strictly by 32-byte TAIL asset_id. Offers only reveal maker-side spends before acceptance and remain subject to TOCTOU (DOUBLE_SPEND) until confirmed.
6. Ecosystem Advisories: TibetSwap v2 is DISCONTINUED (Sept 2026 puzzle bug; succeeded by The Forge at forge.awizard.dev). The bls-signatures repo is archived (use chia_rs). Never trust Coinset's get_address_balance heuristic on farming addresses.`.trim();
