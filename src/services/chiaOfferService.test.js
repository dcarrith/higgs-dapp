import { describe, it, expect } from 'vitest';
import { createChiaOffer, parseChiaOffer, acceptChiaOffer, createDataLayerStore } from './chiaOfferService.js';

describe('chiaOfferService', () => {
  it('creates and parses a valid Chia .offer file string with custom parameters', () => {
    const makerAddress = 'xch1testmakeraddress1234567890qwertyuiop';
    const offered = { type: 'NFT', id: 'nft123', name: 'Quantum Higgs #001', amount: 1 };
    const requested = { type: 'XCH', amount: 2.5, name: 'XCH' };

    const offerStr = createChiaOffer({ makerAddress, offered, requested, fee: 0.001 });

    expect(offerStr).toMatch(/^offer1/);

    const parsed = parseChiaOffer(offerStr);
    expect(parsed.valid).toBe(true);
    expect(parsed.encoding).toBe('bech32m');
    expect(parsed.maker).toBe(makerAddress);
    expect(parsed.offered.name).toBe('Quantum Higgs #001');
    expect(parsed.requested.amount).toBe(2.5);
    expect(parsed.fee).toBe(0.001);
  });

  it('uses default makerAddress and fee when not specified in createChiaOffer', () => {
    const offered = { type: 'NFT', amount: 1 };
    const requested = { type: 'XCH', amount: 1 };

    const offerStr = createChiaOffer({ offered, requested });
    const parsed = parseChiaOffer(offerStr);

    expect(parsed.maker).toBe('xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0');
    expect(parsed.fee).toBe(0.00005);
  });

  it('throws error when parsing null, undefined, or non-string input', () => {
    expect(() => parseChiaOffer(null)).toThrow('Invalid offer string provided');
    expect(() => parseChiaOffer(undefined)).toThrow('Invalid offer string provided');
    expect(() => parseChiaOffer(12345)).toThrow('Invalid offer string provided');
  });

  it('throws error when offer string does not start with offer1', () => {
    expect(() => parseChiaOffer('invalid_offer_string')).toThrow('Offer file must start with valid Chia prefix "offer1..."');
  });

  it('throws error when base64 payload is corrupted or invalid JSON', () => {
    expect(() => parseChiaOffer('offer1!!!NOT_BASE64!!!')).toThrow(/Failed to parse offer payload/);
  });

  it('uses fallback values in parseChiaOffer when fee is missing in data', () => {
    const rawData = {
      version: 1,
      timestamp: Date.now(),
      maker: 'xch1maker',
      offered: { type: 'CAT', amount: 100 },
      requested: { type: 'XCH', amount: 1 }
    };
    const jsonStr = JSON.stringify(rawData);
    const encoded = btoa(jsonStr);
    const offerStr = `offer1${encoded}`;

    const parsed = parseChiaOffer(offerStr);
    expect(parsed.fee).toBe(0.00005);
  });

  it('accepts offer atomically with type fallbacks', () => {
    const offerStr1 = createChiaOffer({
      makerAddress: 'xch1maker',
      offered: { type: 'NFT', name: 'Higgs NFT #42', amount: 1 },
      requested: { type: 'XCH', amount: 1.0, name: 'XCH' }
    });

    const result1 = acceptChiaOffer(offerStr1, 'xch1taker');
    expect(result1.success).toBe(true);
    expect(result1.txId).toMatch(/^0x/);
    expect(result1.taker).toBe('xch1taker');
    expect(result1.summary).toBe('Swapped 1 XCH for 1 Higgs NFT #42');

    // Test fallback to type when name is missing
    const offerStr2 = createChiaOffer({
      makerAddress: 'xch1maker',
      offered: { type: 'CAT', amount: 50 },
      requested: { type: 'XCH', amount: 2.0 }
    });
    const result2 = acceptChiaOffer(offerStr2, 'xch1taker');
    expect(result2.summary).toBe('Swapped 2 XCH for 50 CAT');
  });

  it('creates a valid DataLayer store structure with default and custom kvPairs', () => {
    const store1 = createDataLayerStore('Higgs Feed Store', { post_1: 'Hello Web3' });
    expect(store1.storeId).toMatch(/^0x/);
    expect(store1.rootHash).toMatch(/^0x/);
    expect(store1.label).toBe('Higgs Feed Store');
    expect(store1.kvPairs).toEqual({ post_1: 'Hello Web3' });

    const store2 = createDataLayerStore('Default Store');
    expect(store2.kvPairs).toEqual({});
  });

  it('creates and parses an authentic Testnet11 offer with txch address and TXCH asset', () => {
    const offerStr = createChiaOffer({
      network: 'testnet11',
      offered: { type: 'NFT', id: 'nft_test_1', name: 'Quantum Sensor #01', amount: 1 },
      requested: { type: 'XCH', amount: 1.5 }
    });

    expect(offerStr).toMatch(/^offer1/);
    const parsed = parseChiaOffer(offerStr);
    expect(parsed.valid).toBe(true);
    expect(parsed.network).toBe('testnet11');
    expect(parsed.maker).toMatch(/^txch1/);
    expect(parsed.requested.name).toBe('TXCH');
  });
});
