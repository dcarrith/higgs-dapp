/**
 * Chia Blockchain RPC & Web3 Wallet Extension Integration Service
 * Connects to live Chia nodes (Testnet11 & Mainnet) via standard browser wallet extensions (window.chia),
 * backend Chia node/wallet RPC proxies, and public blockchain explorers (Spacescan, Mintgarden).
 */

import {
  CHIA_PROTOCOL_CONSTANTS,
  formatMojosToXchString
} from '../constants/chiaConstants.js';
import { translateChiaRpcResult } from '../utils/chiaErrorTranslator.js';

export const CHIA_NETWORKS = {
  TESTNET11: {
    id: 'testnet11',
    name: 'Chia Testnet11',
    addressPrefix: 'txch',
    defaultRpcUrl: '/api/chia/rpc',
    explorerCoinUrl: 'https://testnet11.spacescan.io/coin',
    explorerTxUrl: 'https://testnet11.spacescan.io/coin',
    explorerAddressUrl: 'https://testnet11.spacescan.io/address',
    explorerBlockUrl: 'https://testnet11.spacescan.io/block',
    explorerOfferUrl: 'https://testnet11.spacescan.io/offer',
    mintgardenNftUrl: 'https://testnet.mintgarden.io/nfts'
  },
  MAINNET: {
    id: 'mainnet',
    name: 'Chia Mainnet',
    addressPrefix: 'xch',
    defaultRpcUrl: '/api/chia/rpc',
    explorerCoinUrl: 'https://spacescan.io/coin',
    explorerTxUrl: 'https://spacescan.io/coin',
    explorerAddressUrl: 'https://spacescan.io/address',
    explorerBlockUrl: 'https://spacescan.io/block',
    explorerOfferUrl: 'https://spacescan.io/offer',
    mintgardenNftUrl: 'https://mintgarden.io/nfts'
  }
};

let activeNetwork = (typeof window !== 'undefined' && localStorage.getItem('higgs_chia_network')) || 'testnet11';

export function getActiveNetwork() {
  return activeNetwork === 'mainnet' ? CHIA_NETWORKS.MAINNET : CHIA_NETWORKS.TESTNET11;
}

export function setActiveNetwork(networkId) {
  if (networkId === 'mainnet' || networkId === 'testnet11') {
    activeNetwork = networkId;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('higgs_chia_network', networkId);
      } catch (e) {}
    }
  }
  return getActiveNetwork();
}

/**
 * Checks if a Chia Web3 wallet extension (Sage, Goby, Pawket) is present in the browser
 */
export function isChiaWalletInstalled() {
  return typeof window !== 'undefined' && Boolean(window.chia && typeof window.chia.request === 'function');
}

/**
 * Requests connection to browser Chia wallet extension
 */
export async function connectChiaWalletExtension() {
  if (!isChiaWalletInstalled()) {
    throw new Error('No Chia Web3 wallet extension (Sage or Goby) detected in this browser.');
  }

  try {
    const result = await window.chia.request({ method: 'connect' });
    let address = null;
    let did = null;
    let chainId = 'testnet11';

    try {
      const addresses = await window.chia.request({ method: 'getPublicKeys' });
      if (Array.isArray(addresses) && addresses.length > 0) {
        address = addresses[0];
      }
    } catch (e) {}

    try {
      chainId = await window.chia.request({ method: 'chainId' });
    } catch (e) {}

    return {
      connected: true,
      address,
      did,
      network: chainId?.includes('mainnet') ? 'mainnet' : 'testnet11',
      provider: window.chia.name || 'Chia Wallet'
    };
  } catch (err) {
    throw new Error(`Chia wallet connection rejected: ${err.message}`);
  }
}

/**
 * Executes a real Chia atomic swap by asking the browser wallet extension to take the offer
 * @param {string} offerString - Bech32m Chia offer string
 * @param {number} [fee=0.00005] - Transaction fee in XCH
 */
export async function takeOfferViaExtension(offerString, fee = 0.00005) {
  if (!isChiaWalletInstalled()) {
    throw new Error('Chia wallet extension is not installed.');
  }

  const res = await window.chia.request({
    method: 'takeOffer',
    params: {
      offer: offerString,
      fee: fee
    }
  });

  // Honest: only report success when the extension actually returned a tx id.
  // There is no standard window.chia takeOffer that guarantees this in our env,
  // so a missing id is surfaced as a failure rather than a fabricated one.
  const txId = res?.id || res?.txId || res?.tradeId || null;
  if (!txId) {
    throw new Error('Wallet extension did not return a transaction id for the offer.');
  }

  return {
    success: true,
    txId,
    tradeId: res?.id || null,
    source: 'window.chia'
  };
}

/**
 * Submits an offer file to the backend Chia Node / Wallet RPC to be taken on-chain
 */
export async function takeOfferViaNode(offerString, fee = 0.00005) {
  const endpoint = typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/api/chia/take-offer`
    : '/api/chia/take-offer';

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ offer: offerString, fee })
  });

  const data = await response.json().catch(() => ({}));

  // Honest: the gateway only returns success:true with a real tx_id. Any
  // non-2xx or success:false (e.g. wallet not synced) is a real failure —
  // never fabricate a tx id.
  if (!response.ok || data.success === false || !data.txId) {
    const diag = translateChiaRpcResult(data);
    const baseErr = data.error || 'Chia node could not execute the offer.';
    const enriched =
      diag.consensusErr && !baseErr.includes(diag.remedy || '')
        ? `${baseErr} — ${diag.remedy}`
        : baseErr;
    const err = new Error(enriched);
    err.chiaDiagnostic = diag;
    throw err;
  }

  return {
    success: true,
    txId: data.txId,
    tradeRecord: data.trade_record || null,
    network: data.network || null,
    source: 'chia-node-rpc'
  };
}

/**
 * Estimates a dynamic CLVM cost-aware transaction fee (`Chia-Network/chia-for-agents`
 * `constants.json` + `SECURITY.md` anti-manipulation fee ceiling).
 *
 * Chia mempools order bundles by fee-per-CLVM-cost (`get_fee_estimate`), NOT flat fee.
 * Default anti-manipulation ceiling: `10_000_000_000n` mojos (`0.01 XCH`).
 */
export async function estimateDynamicChiaFee({
  opType = 'take_offer',
  targetSeconds = 60,
  network = 'testnet11',
  allowCoinsetFallback = true,
  maxCeilingMojos = 10_000_000_000n
} = {}) {
  const costTable = CHIA_PROTOCOL_CONSTANTS.node_cost_estimates;
  const clvmCost = Number(costTable[opType] || costTable.send_xch_standalone || 17_000_000);
  const ceiling = BigInt(maxCeilingMojos);

  try {
    const res = await fetch(gatewayEndpoint('/api/chia/rpc'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: 'full_node',
        endpoint: 'get_fee_estimate',
        params: { target_times: [targetSeconds], cost: clvmCost },
        network,
        allowCoinsetFallback
      }),
      signal: AbortSignal.timeout(8000)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false || !Array.isArray(data.estimates)) {
      return {
        ok: false,
        opType,
        clvmCost,
        feePerCostMojos: 0,
        recommendedMojos: '0',
        recommendedXch: '0',
        fallbackXch: '0.00005',
        error: data.error || 'Fee estimator unavailable',
        source: 'static_fallback'
      };
    }

    // Note: Chia `get_fee_estimate` returns either total mojos (when `cost` is passed)
    // or fee_rate_last_block (mojos per CLVM cost). Handle both shapes cleanly.
    const rawEstimate = Number(data.estimates[0] || 0);
    let rawMojosBig = 0n;
    if (rawEstimate > 0) {
      // If `cost` was honored by the node, `estimates[0]` is already scaled mojos (>= clvmCost when rate >= 1);
      // if small (< 10_000), treat as mojos-per-cost rate and multiply by clvmCost.
      rawMojosBig =
        rawEstimate < 10_000
          ? BigInt(Math.ceil(rawEstimate * clvmCost))
          : BigInt(Math.round(rawEstimate));
    }

    const capped = rawMojosBig > ceiling;
    const clampedMojos = capped ? ceiling : rawMojosBig;

    return {
      ok: true,
      opType,
      clvmCost,
      targetSeconds,
      cappedBySafetyCeiling: capped,
      recommendedMojos: clampedMojos.toString(10),
      recommendedXch: formatMojosToXchString(clampedMojos, 8),
      mempoolEmptyZeroFee: clampedMojos === 0n,
      source: data.source || 'chia_rpc'
    };
  } catch (err) {
    return {
      ok: false,
      opType,
      clvmCost,
      recommendedMojos: '0',
      recommendedXch: '0',
      fallbackXch: '0.00005',
      error: err.message,
      source: 'static_fallback'
    };
  }
}

/**
 * Fetches real blockchain status from the live synced node
 */
export async function fetchBlockchainState() {
  const endpoint = typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/api/chia/status`
    : '/api/chia/status';

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(8000)
    });

    if (res.ok) {
      const data = await res.json();
      // Honest: the gateway returns success:false with a real error when the
      // node/bridge is unreachable. Surface that instead of fake telemetry.
      if (data.success === false) {
        return { success: false, error: data.error, network: data.network || null };
      }
      return { success: true, ...data };
    }
    const err = await res.json().catch(() => ({}));
    return { success: false, error: err.error || `Chia status endpoint returned HTTP ${res.status}`, network: null };
  } catch (e) {
    return { success: false, error: e.message, network: null };
  }
}

/**
 * Formats a block explorer URL for a coin spend/transaction, address, NFT, or offer.
 * Spacescan indexes Chia transactions and spends under /coin/.
 * Supports both getExplorerUrl(id, type, networkId) and getExplorerUrl(type, id, networkId).
 */
export function getExplorerUrl(first, second = 'coin', third = null) {
  if (!first) return '#';

  let identifier = first;
  let type = second;
  let networkId = third;

  // Handle callers passing (type, identifier, networkId) e.g. getExplorerUrl('tx', '0x123...', 'testnet11')
  if (
    (first === 'tx' || first === 'coin' || first === 'nft' || first === 'address' || first === 'offer' || first === 'block') &&
    typeof second === 'string' &&
    second.length > 5
  ) {
    type = first;
    identifier = second;
  }

  const clean = String(identifier).trim();
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }

  const net = networkId === 'mainnet' || (!networkId && activeNetwork === 'mainnet')
    ? CHIA_NETWORKS.MAINNET
    : CHIA_NETWORKS.TESTNET11;

  if (type === 'address' || clean.startsWith('txch') || clean.startsWith('xch')) {
    return `${net.explorerAddressUrl}/${clean}`;
  }
  if (type === 'nft' || clean.startsWith('nft1')) {
    return `${net.mintgardenNftUrl}/${clean}`;
  }
  if (type === 'offer' || clean.startsWith('offer1')) {
    return `${net.explorerOfferUrl}/${clean}`;
  }
  if (type === 'block') {
    return `${net.explorerBlockUrl}/${clean}`;
  }

  // Chia transactions are coin spends; Spacescan accepts full hex under /coin/ (e.g. /coin/0x...)
  const coinId = clean.startsWith('0x') ? clean : `0x${clean}`;
  return `${net.explorerCoinUrl}/${coinId}`;
}

/**
 * Gateway endpoint resolver (same-origin in deployed/test environments).
 */
function gatewayEndpoint(path) {
  return typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}${path}`
    : path;
}

/**
 * Sign a message with the NODE WALLET key via the gateway (`sign_message_by_address`).
 *
 * Honest contract: NEVER fabricates a signature and never throws. The returned
 * `signature` is a real BLS G2 from the node wallet's key OR null with a
 * `reason`. `method` is always 'server_wallet' — the attestation is by the node
 * wallet's key, NOT by the simulated browser address, so callers must label it
 * accordingly and must not claim the user address signed.

 * @param {string} message
 * @param {string} address - Address to sign for (node wallet keychain)
 * @returns {Promise<{ signature: (string|null), pubkey: (string|null), method: string, attested: boolean, reason: (string|null), network: (string|null) }>}
 */
export async function chiaSignMessage(message, address) {
  if (!address) {
    return { signature: null, pubkey: null, method: 'server_wallet', attested: false, reason: 'No address available to attest with', network: null };
  }
  try {
    const res = await fetch(gatewayEndpoint('/api/chia/rpc'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: 'wallet',
        endpoint: 'sign_message_by_address',
        params: { address, message, is_hex: false }
      }),
      signal: AbortSignal.timeout(30000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false || !data.signature) {
      return { signature: null, pubkey: data.pubkey || null, method: 'server_wallet', attested: false, reason: data.error || `Signing service returned HTTP ${res.status}`, network: null };
    }
    return { signature: data.signature, pubkey: data.pubkey || null, method: 'server_wallet', attested: true, reason: null, network: null };
  } catch (e) {
    return { signature: null, pubkey: null, method: 'server_wallet', attested: false, reason: e.message || 'Signing service unreachable', network: null };
  }
}

/**
 * Fetch the live on-chain root for a DataLayer store via the gateway.
 * @param {string} storeId - real on-chain store coin id (hex, 0x optional)
 * @returns {Promise<{ ok: boolean, rootHash: (string|null), confirmed: (boolean|null), timestamp: (number|null), error: (string|null) }>}
 */
export async function fetchDatalayerRoot(storeId) {
  if (!storeId) {
    return { ok: false, rootHash: null, confirmed: null, timestamp: null, error: 'No on-chain store id' };
  }
  try {
    const res = await fetch(gatewayEndpoint(`/api/chia/datalayer/store/${encodeURIComponent(storeId)}/root`), {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(15000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      return { ok: false, rootHash: null, confirmed: null, timestamp: null, error: data.error || `Store root lookup returned HTTP ${res.status}` };
    }
    return { ok: true, rootHash: data.rootHash || null, confirmed: data.confirmed ?? null, timestamp: data.timestamp ?? null, error: null };
  } catch (e) {
    return { ok: false, rootHash: null, confirmed: null, timestamp: null, error: e.message };
  }
}

/**
 * Verify a claimed on-chain DataLayer root by comparison against the LIVE root.
 * Verification is comparison, not theater:
 *  - no claimed root (the normal unanchored state) → verified:false, 'not anchored'
 *  - live root fetched but `confirmed:false` → verified:false, 'unconfirmed'
 *  - claimed root differs from live root → verified:false, 'mismatch'
 *  - claimed root equals a confirmed live root → verified:true
 *
 * @param {string} storeId - real on-chain store coin id
 * @param {string} claimedRoot - root claimed by the record (null when never anchored)
 * @returns {Promise<{ verified: boolean, confirmed: (boolean|null), liveRoot: (string|null), claimedRoot: (string|null), reason: (string|null) }>}
 */
export async function verifyDataLayerValue(storeId, claimedRoot) {
  const claimed = claimedRoot || null;
  const live = await fetchDatalayerRoot(storeId);
  if (!live.ok) {
    return { verified: false, confirmed: null, liveRoot: null, claimedRoot: claimed, reason: live.error || 'not anchored on-chain yet' };
  }
  if (!claimed) {
    return { verified: false, confirmed: live.confirmed, liveRoot: live.rootHash, claimedRoot: null, reason: 'not anchored on-chain yet' };
  }
  const norm = (h) => String(h || '').replace(/^0x/, '').toLowerCase();
  if (live.confirmed === false) {
    return { verified: false, confirmed: false, liveRoot: live.rootHash, claimedRoot: claimed, reason: 'on-chain root is not confirmed yet' };
  }
  if (norm(claimed) !== norm(live.rootHash)) {
    return { verified: false, confirmed: live.confirmed ?? null, liveRoot: live.rootHash, claimedRoot: claimed, reason: 'claimed root does not match the live on-chain root' };
  }
  return { verified: true, confirmed: live.confirmed ?? true, liveRoot: live.rootHash, claimedRoot: claimed, reason: null };
}

/**
 * Write a key-value record to an on-chain DataLayer store via the gateway
 * (`batch_update` with `submit_on_chain: true`). Returns a real tx id or null.
 * @param {string} storeId - real on-chain store coin id
 * @param {string} key
 * @param {string} value
 * @param {{ commit?: boolean, fee?: number }} [opts]
 * @returns {Promise<{ ok: boolean, txId: (string|null), error: (string|null) }>}
 */
export async function anchorDataLayerRecord(storeId, key, value, opts = {}) {
  if (!storeId) {
    return { ok: false, txId: null, error: 'No on-chain store id to anchor to' };
  }
  const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
  try {
    const res = await fetch(gatewayEndpoint('/api/chia/datalayer/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: storeId,
        changes: [{ action: 'insert', key, value: stringValue }],
        fee: opts.fee ?? 0.00005,
        commit: opts.commit !== false
      }),
      signal: AbortSignal.timeout(30000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      return { ok: false, txId: null, error: data.error || `DataLayer write returned HTTP ${res.status}` };
    }
    return { ok: Boolean(data.txId), txId: data.txId || null, error: data.txId ? null : 'No tx id returned by the DataLayer write' };
  } catch (e) {
    return { ok: false, txId: null, error: e.message };
  }
}
