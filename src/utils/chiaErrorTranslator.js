/**
 * Two-Level Chia RPC Structured Error & `status: "PENDING"` Translator
 *
 * Implements the 90-entry error taxonomy from `Chia-Network/chia-for-agents`
 * (`REFERENCE.md` + `resources/errors.md`):
 *   - Level 1: `structuredError.code` (RPC / wallet / mempool envelope code)
 *   - Level 2: `structuredError.data.error` (57 consensus `Err` codes on `TRANSACTION_FAILED`)
 *   - Critical Gotcha: `push_tx` / wallet broadcasts returning `status: "PENDING"`
 *     (`MEMPOOL_CONFLICT`, `ASSERT_HEIGHT_ABSOLUTE_FAILED`, `ASSERT_HEIGHT_RELATIVE_FAILED`)
 */

const CONSENSUS_ERR_CATALOG = Object.freeze({
  DOUBLE_SPEND: {
    title: 'Offer or Coin Already Spent (DOUBLE_SPEND)',
    message: 'One or more input coins in this transaction or .offer were already spent on-chain.',
    remedy: 'Refresh the listing or request a fresh .offer file from the maker.',
    isRetryable: false
  },
  MEMPOOL_CONFLICT: {
    title: 'Conflicting Spend in Mempool (MEMPOOL_CONFLICT)',
    message: 'Another unconfirmed bundle spending at least one of the same coins is already in the mempool.',
    remedy: 'Wait ~52s for the next transaction block or replace-by-fee with a higher fee-per-cost.',
    isRetryable: true
  },
  BAD_AGGREGATE_SIGNATURE: {
    title: 'Invalid BLS Aggregate Signature (BAD_AGGREGATE_SIGNATURE)',
    message: 'BLS12-381 G2 signature verification failed (wrong network genesis_challenge or tampered spend bundle).',
    remedy: 'Confirm your wallet network (testnet11 vs mainnet) matches the offer or spend bundle.',
    isRetryable: false
  },
  ASSERT_BEFORE_HEIGHT_ABSOLUTE_FAILED: {
    title: 'Offer or Spend Expired by Block Height',
    message: 'Chain height has passed the ASSERT_BEFORE_HEIGHT_ABSOLUTE (0x57) expiration block.',
    remedy: 'This time-bounded offer has expired; ask the maker to mint a new offer.',
    isRetryable: false
  },
  ASSERT_BEFORE_SECONDS_ABSOLUTE_FAILED: {
    title: 'Offer or Spend Expired by Timestamp',
    message: 'Chain timestamp has passed the ASSERT_BEFORE_SECONDS_ABSOLUTE (0x55) deadline.',
    remedy: 'This time-bounded offer has expired; ask the maker to create a fresh offer.',
    isRetryable: false
  },
  ASSERT_HEIGHT_ABSOLUTE_FAILED: {
    title: 'Timelock Block Height Not Yet Reached',
    message: 'ASSERT_HEIGHT_ABSOLUTE (0x53) requires a future block height before this spend can confirm.',
    remedy: 'Wait until peak height reaches the required unlock block.',
    isRetryable: true
  },
  ASSERT_HEIGHT_RELATIVE_FAILED: {
    title: 'Relative Block Timelock Active',
    message: 'ASSERT_HEIGHT_RELATIVE (0x52) requires more blocks since coin birth (e.g.,Referee / DAO timelock).',
    remedy: 'Wait for the relative block dispute window to elapse, then resubmit.',
    isRetryable: true
  },
  ASSERT_SECONDS_ABSOLUTE_FAILED: {
    title: 'Absolute Timestamp Timelock Active',
    message: 'ASSERT_SECONDS_ABSOLUTE (0x51) unlock timestamp has not yet elapsed.',
    remedy: 'Wait until the CHIP-0044 clawback or DAO timelock window expires.',
    isRetryable: true
  },
  ASSERT_SECONDS_RELATIVE_FAILED: {
    title: 'Relative Timestamp Timelock Active',
    message: 'ASSERT_SECONDS_RELATIVE (0x50) coin-age duration has not yet elapsed.',
    remedy: 'Wait for the relative timelock window (e.g., clawback / escrow tranche) to mature.',
    isRetryable: true
  },
  COINBASE_NOT_YET_SPENDABLE: {
    title: 'Farming Reward Coin Still Maturing',
    message: 'Newly farmed coinbase/fees coins require maturation blocks before spending.',
    remedy: 'Select older spendable wallet coins or wait for coinbase maturity.',
    isRetryable: true
  },
  RESERVE_FEE_CONDITION_FAILED: {
    title: 'Reserve Fee Mismatch (RESERVE_FEE_CONDITION_FAILED)',
    message: 'Input coin amounts minus CREATE_COIN outputs do not cover the declared RESERVE_FEE (0x34).',
    remedy: 'Verify exact BigInt mojo totals and ensure sufficient XCH fee coins are included.',
    isRetryable: false
  },
  ASSERT_ANNOUNCE_CONSUMED_FAILED: {
    title: 'Broken Atomic Announcement Link',
    message: 'An ASSERT_COIN_ANNOUNCEMENT / ASSERT_PUZZLE_ANNOUNCEMENT condition was not satisfied in the bundle.',
    remedy: 'Ensure maker and taker settlement_payments announcements match without missing coin spends.',
    isRetryable: false
  },
  INVALID_FEE_TOO_CLOSE_TO_ZERO: {
    title: 'Fee-Per-Cost Below Mempool Eviction Threshold',
    message: 'Mempool is full and the bundle fee-per-CLVM-cost is too low for admission.',
    remedy: 'Use dynamic fee estimation (take_offer ~721.4M CLVM cost) and retry.',
    isRetryable: true
  },
  MEMPOOL_NOT_INITIALIZED: {
    title: 'Chia Full Node Syncing Mempool',
    message: 'The full node mempool is still initializing or syncing to peak.',
    remedy: 'Wait a moment for node sync completion and retry.',
    isRetryable: true
  }
});

const LEVEL1_CODE_CATALOG = Object.freeze({
  COIN_RECORD_NOT_FOUND: {
    title: 'Coin Record Not Found',
    message: 'No coin with that 32-byte coin ID exists on the queried network.',
    remedy: 'Verify the coin ID hex and confirm mainnet vs testnet11 selection.',
    isRetryable: false
  },
  TX_NOT_IN_MEMPOOL: {
    title: 'Transaction Not Found in Mempool',
    message: 'The requested spend bundle ID is not currently in the node mempool (already confirmed or evicted).',
    remedy: 'Check coin spent_block_index via get_coin_record_by_name to confirm on-chain inclusion.',
    isRetryable: true
  },
  WALLET_NOT_SYNCED: {
    title: 'Chia Wallet Still Syncing',
    message: 'The Chia wallet service has not finished syncing to the current chain peak.',
    remedy: 'Wait for wallet sync to complete or accept the .offer offline via QR / wallet extension.',
    isRetryable: true
  },
  VALIDATION_ERROR: {
    title: 'RPC Parameter Validation Failed',
    message: 'One or more Chia RPC parameters failed schema or hex/uint64 validation.',
    remedy: 'Verify 0x-prefixed 32-byte hashes, valid bech32m strings, and integer mojo fees.',
    isRetryable: false
  }
});

function extractConsensusErrToken(rawErrorStr = '') {
  const upper = String(rawErrorStr || '').toUpperCase();
  for (const key of Object.keys(CONSENSUS_ERR_CATALOG)) {
    if (upper.includes(key)) return key;
  }
  return null;
}

/**
 * Translates any Chia RPC / MCP response or thrown error into a structured,
 * actionable diagnostic object, including the `status: "PENDING"` non-confirmation trap.
 */
export function translateChiaRpcResult(payloadOrError = {}) {
  const obj =
    payloadOrError instanceof Error
      ? { success: false, error: payloadOrError.message }
      : payloadOrError && typeof payloadOrError === 'object'
        ? payloadOrError
        : { success: false, error: String(payloadOrError || 'Unknown Chia RPC error') };

  // Distinguish Full Node `push_tx` `MempoolInclusionStatus.PENDING` (top-level `obj.status === 'PENDING'`
  // without a wallet `trade_record`) from Chia Wallet `TradeRecord.status === 'PENDING'` (normal newly created trade).
  const fullNodeInclusionStatus = !obj.trade_record ? String(obj.status || '').toUpperCase() : '';
  const structuredCode = obj.structuredError?.code || obj.code || null;
  const rawErrText = String(
    obj.structuredError?.data?.error ||
      obj.structuredError?.message ||
      obj.error ||
      ''
  ).trim();

  const consensusErr =
    (obj.structuredError?.data?.error &&
      CONSENSUS_ERR_CATALOG[String(obj.structuredError.data.error).toUpperCase()] &&
      String(obj.structuredError.data.error).toUpperCase()) ||
    extractConsensusErrToken(rawErrText);

  // Critical `chia-for-agents` gotcha: `push_tx` returning `success: true, status: "PENDING"`
  // means the bundle was NOT admitted to the active mempool (conflict or future height lock).
  if (fullNodeInclusionStatus === 'PENDING') {
    const matched = consensusErr ? CONSENSUS_ERR_CATALOG[consensusErr] : null;
    return {
      ok: false,
      category: 'MEMPOOL_PENDING_TRAP',
      code: structuredCode || 'PENDING_NOT_ADMITTED',
      consensusErr: consensusErr || 'MEMPOOL_CONFLICT_OR_TIMELOCK',
      title: matched?.title || 'Spend Held in PENDING Cache (Not Yet in Mempool)',
      message:
        matched?.message ||
        'Chia RPC returned status: "PENDING" — the transaction hit a mempool conflict or future height assertion and is NOT yet admitted for block inclusion.',
      remedy:
        matched?.remedy ||
        'Inspect input coins for competing mempool spends or wait for the required block height.',
      isRetryable: true,
      isPendingTrap: true
    };
  }

  if (obj.success === true && !rawErrText) {
    return {
      ok: true,
      category: 'SUCCESS',
      code: 'OK',
      consensusErr: null,
      title: 'Confirmed by Chia RPC',
      message: obj.summary || 'Operation accepted by Chia node.',
      remedy: null,
      isRetryable: false,
      isPendingTrap: false
    };
  }

  if (consensusErr && CONSENSUS_ERR_CATALOG[consensusErr]) {
    const meta = CONSENSUS_ERR_CATALOG[consensusErr];
    return {
      ok: false,
      category: 'CONSENSUS_REJECTION',
      code: structuredCode || 'TRANSACTION_FAILED',
      consensusErr,
      title: meta.title,
      message: meta.message,
      remedy: meta.remedy,
      isRetryable: meta.isRetryable,
      isPendingTrap: false
    };
  }

  if (structuredCode && LEVEL1_CODE_CATALOG[structuredCode]) {
    const meta = LEVEL1_CODE_CATALOG[structuredCode];
    return {
      ok: false,
      category: 'RPC_ERROR',
      code: structuredCode,
      consensusErr: null,
      title: meta.title,
      message: rawErrText ? `${meta.message} (${rawErrText})` : meta.message,
      remedy: meta.remedy,
      isRetryable: meta.isRetryable,
      isPendingTrap: false
    };
  }

  if (/not\s+synced|syncing/i.test(rawErrText)) {
    const meta = LEVEL1_CODE_CATALOG.WALLET_NOT_SYNCED;
    return {
      ok: false,
      category: 'RPC_ERROR',
      code: 'WALLET_NOT_SYNCED',
      consensusErr: null,
      title: meta.title,
      message: rawErrText,
      remedy: meta.remedy,
      isRetryable: true,
      isPendingTrap: false
    };
  }

  return {
    ok: false,
    category: 'GATEWAY_OR_NODE_ERROR',
    code: structuredCode || 'CHIA_RPC_FAILURE',
    consensusErr: null,
    title: 'Chia RPC Operation Failed',
    message: rawErrText || 'Chia node or gateway could not complete the request.',
    remedy: 'Check node connectivity or accept/verify the payload using your self-custodial Chia wallet.',
    isRetryable: true,
    isPendingTrap: false
  };
}
