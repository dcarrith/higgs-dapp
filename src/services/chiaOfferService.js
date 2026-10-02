/**
 * Chia Blockchain Offer File & DataLayer Utility Service
 *
 * Honest on-chain posture (no client-side fabrication):
 *  - There is NO client-side offer FACTORY. A real non-custodial Chia .offer
 *    file is produced only by a synced, funded wallet via `create_offer_for_ids`.
 *    This module therefore only VALIDATES real offer strings (import tab) and
 *    creates LOCAL relay DataLayer store records.
 *  - A store record's `storeId` is a stable, opaque LOCAL relay identity
 *    (`local-<slug>`), never a hex coin id and never an on-chain claim. On-chain
 *    fields (`rootHash`, `onChainStoreId`, `onChainRootHash`, `anchored`,
 *    `anchorTxId`) stay null/false until a real `create_data_store` + `get_root`
 *    round-trip backfills them.
 */

import { decodeBech32m, isValidBech32m } from './bech32m.js';

/**
 * Deterministic slug for a store label — used to build the local relay identity.
 * Lowercased, non-alphanumerics collapsed to dashes, length-capped.
 * @param {string} label
 */
export function storeSlug(label) {
  const slug = String(label || 'store')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || 'store';
}

/**
 * Create a LOCAL DataLayer store record for the DIG relay.
 *
 * `storeId` is `local-<slug>` (or `local-<slug>-<uid>` when `opts.uid` is given,
 * to disambiguate same-label user stores). It is a RELAY identity only — the
 * server's `upsertDataStore` recalculates the relay `rootHash` on a fetch
 * round-trip. On-chain fields remain null until a real anchor writes them.
 *
 * @param {string} label
 * @param {Object} kvPairs
 * @param {{ uid?: string }} [opts]
 * @returns {Object} dataStore
 */
export function createDataLayerStore(label, kvPairs = {}, opts = {}) {
  const base = `local-${storeSlug(label)}`;
  const storeId = opts.uid ? `${base}-${opts.uid}` : base;
  const serialized = JSON.stringify(kvPairs || {});

  return {
    storeId,
    storeName: label,
    label,
    rootHash: null,         // RELAY tree root; filled by the server on fetch round-trip
    onChainStoreId: null,   // real create_data_store coin id (hex) once anchored
    onChainRootHash: null,  // real get_root hash once anchored
    anchored: false,
    anchorTxId: null,
    mirrors: 0,
    bytes: serialized.length,
    kvPairs,
    updatedAt: new Date().toISOString()
  };
}

/**
 * Structurally validate a Chia offer string (import tab).
 *
 * Accepts, honestly:
 *  - real bech32m-encoded CLVM spend bundles (`offer1...`) → `displayOnly: true`
 *    (CLVM cannot be decoded into a maker/offered summary without fabricating it);
 *  - the legacy dApp bech32m-JSON and base64-JSON payloads → full summary.
 *
 * Throws on non-strings, the wrong prefix, or an undecodable payload.
 * @param {string} offerString
 * @returns {Object} parsedOffer
 */
export function parseChiaOffer(offerString) {
  if (!offerString || typeof offerString !== 'string') {
    throw new Error('Invalid offer string provided');
  }

  const cleanOffer = offerString.trim();
  if (!cleanOffer.startsWith('offer1')) {
    throw new Error('Offer file must start with valid Chia prefix "offer1..."');
  }

  // 1. Bech32m (CHIP-0002; real wallet offers are bech32m-encoded CLVM).
  if (isValidBech32m(cleanOffer, 'offer')) {
    try {
      const decoded = decodeBech32m(cleanOffer);
      const text = new TextDecoder().decode(decoded.data);
      const data = JSON.parse(text); // legacy dApp bech32m-JSON payload
      return {
        valid: true,
        maker: data.maker || null,
        network: data.network || (data.maker && String(data.maker).startsWith('txch') ? 'testnet11' : 'mainnet'),
        offered: data.offered || null,
        requested: data.requested || null,
        fee: typeof data.fee === 'number' ? data.fee : 0.00005,
        timestamp: data.timestamp || null,
        nonce: data.nonce || null,
        encoding: 'bech32m-json',
        displayOnly: false,
        raw: cleanOffer
      };
    } catch (e) {
      // Valid bech32m but not JSON = a real CLVM spend bundle. Surface it as
      // display-only — we do NOT fabricate maker/offered/requested fields.
      return {
        valid: true,
        encoding: 'bech32m',
        displayOnly: true,
        raw: cleanOffer
      };
    }
  }

  // 2. Legacy base64-JSON payload.
  const rawBase64 = cleanOffer.replace(/^offer1/, '');
  try {
    const padded = rawBase64.padEnd(rawBase64.length + ((4 - (rawBase64.length % 4)) % 4), '=');
    const data = JSON.parse(atob(padded));
    return {
      valid: true,
      maker: data.maker || null,
      network: data.network || (data.maker && String(data.maker).startsWith('txch') ? 'testnet11' : 'mainnet'),
      offered: data.offered || null,
      requested: data.requested || null,
      fee: typeof data.fee === 'number' ? data.fee : 0.00005,
      timestamp: data.timestamp || null,
      nonce: data.nonce || null,
      encoding: 'base64',
      displayOnly: false,
      raw: cleanOffer
    };
  } catch (err) {
    throw new Error(`Failed to parse offer payload: ${err.message}`);
  }
}
