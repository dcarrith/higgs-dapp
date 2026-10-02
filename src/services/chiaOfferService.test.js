import { describe, it, expect } from 'vitest';
import { parseChiaOffer, createDataLayerStore, storeSlug } from './chiaOfferService.js';
import { encodeBech32m } from './bech32m.js';

describe('chiaOfferService', () => {
  it('parses a real bech32m-encoded JSON offer payload', () => {
    const makerAddress = 'txch1testmakeraddress1234567890qwertyuiop';
    const offered = { type: 'NFT', id: 'nft123', name: 'Quantum Higgs #001', amount: 1 };
    const requested = { type: 'XCH', amount: 2.5, name: 'XCH' };
    const offerData = { version: 1, standard: 'CHIP-0002', network: 'testnet11', timestamp: 1785679200000, maker: makerAddress, offered, requested, fee: 0.001, nonce: 'n1' };

    const offerStr = encodeBech32m('offer', new TextEncoder().encode(JSON.stringify(offerData)));
    expect(offerStr).toMatch(/^offer1/);

    const parsed = parseChiaOffer(offerStr);
    expect(parsed.valid).toBe(true);
    expect(parsed.encoding).toBe('bech32m-json');
    expect(parsed.displayOnly).toBe(false);
    expect(parsed.maker).toBe(makerAddress);
    expect(parsed.offered.name).toBe('Quantum Higgs #001');
    expect(parsed.requested.amount).toBe(2.5);
    expect(parsed.fee).toBe(0.001);
  });

  it('parses a legacy base64-JSON offer payload', () => {
    const offerData = {
      version: 1,
      maker: 'txch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      offered: { type: 'NFT', amount: 1, name: 'Legacy NFT' },
      requested: { type: 'XCH', amount: 1.0, name: 'TXCH' },
      fee: 0.002,
      nonce: 'legacy'
    };
    const offerStr = `offer1${btoa(JSON.stringify(offerData)).replace(/=/g, '')}`;

    const parsed = parseChiaOffer(offerStr);
    expect(parsed.valid).toBe(true);
    expect(parsed.encoding).toBe('base64');
    expect(parsed.displayOnly).toBe(false);
    expect(parsed.maker).toBe('txch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0');
    expect(parsed.offered.name).toBe('Legacy NFT');
    expect(parsed.fee).toBe(0.002);
  });

  it('treats a valid bech32m CLVM bundle (non-JSON) as display-only without fabricating fields', () => {
    // A real CLVM spend bundle: bech32m-valid, not JSON-decodable.
    const clvmBytes = new Uint8Array([0xff, 0x80, 0x00, 0x12, 0xab, 0xcd, 0xef, 0x01, 0x02, 0x03]);
    const offerStr = encodeBech32m('offer', clvmBytes);

    const parsed = parseChiaOffer(offerStr);
    expect(parsed.valid).toBe(true);
    expect(parsed.encoding).toBe('bech32m');
    expect(parsed.displayOnly).toBe(true);
    expect(parsed.raw).toBe(offerStr);
    expect(parsed.maker).toBeUndefined();
    expect(parsed.offered).toBeUndefined();
    expect(parsed.requested).toBeUndefined();
  });

  it('throws error when parsing null, undefined, or non-string input', () => {
    expect(() => parseChiaOffer(null)).toThrow('Invalid offer string provided');
    expect(() => parseChiaOffer(undefined)).toThrow('Invalid offer string provided');
    expect(() => parseChiaOffer(123)).toThrow('Invalid offer string provided');
  });

  it('throws error when offer string does not start with offer1', () => {
    expect(() => parseChiaOffer('invalid_offer_string')).toThrow('Offer file must start with valid Chia prefix "offer1..."');
  });

  it('throws error when base64 payload is corrupted or invalid JSON', () => {
    expect(() => parseChiaOffer('offer1!!!NOT_BASE64!!!')).toThrow(/Failed to parse offer payload/);
  });

  it('uses a fallback fee of 0.00005 when the payload omits fee', () => {
    const offerData = {
      version: 1,
      maker: 'txch1maker',
      offered: { type: 'NFT', amount: 1, name: 'No Fee NFT' },
      requested: { type: 'XCH', amount: 1.0, name: 'TXCH' }
    };
    const offerStr = `offer1${btoa(JSON.stringify(offerData)).replace(/=/g, '')}`;
    const parsed = parseChiaOffer(offerStr);
    expect(parsed.fee).toBe(0.00005);
  });

  it('creates a local DataLayer store record with a local relay identity and null on-chain fields', () => {
    const store = createDataLayerStore('Higgs NFT Provenance Ledger', { type: 'nft_provenance' });

    expect(store.storeId).toBe('local-higgs-nft-provenance-ledger');
    expect(store.storeName).toBe('Higgs NFT Provenance Ledger');
    expect(store.rootHash).toBeNull();
    expect(store.onChainStoreId).toBeNull();
    expect(store.onChainRootHash).toBeNull();
    expect(store.anchored).toBe(false);
    expect(store.anchorTxId).toBeNull();
    expect(store.mirrors).toBe(0);
    expect(store.kvPairs).toEqual({ type: 'nft_provenance' });
  });

  it('disambiguates same-label user stores with a uid suffix', () => {
    const a = createDataLayerStore('Sovereign Store', {}, { uid: 'abcd1234' });
    const b = createDataLayerStore('Sovereign Store', {}, { uid: 'efgh5678' });
    expect(a.storeId).toBe('local-sovereign-store-abcd1234');
    expect(b.storeId).toBe('local-sovereign-store-efgh5678');
    expect(a.storeId).not.toBe(b.storeId);
  });

  it('slugs store labels deterministically and caps length', () => {
    expect(storeSlug('Bosons Feed Store')).toBe('bosons-feed-store');
    expect(storeSlug('  TESTNET11   Spend-Height! Telemetry ')).toBe('testnet11-spend-height-telemetry');
    expect(storeSlug('a'.repeat(200)).length).toBeLessThanOrEqual(64);
    expect(storeSlug('!!!')).toBe('store');
  });
});
