import { describe, it, expect } from 'vitest';
import { encodeBech32m, decodeBech32m, convertBits, isValidBech32m } from './bech32m';

describe('Bech32m Encoding & Decoding Utility (BIP-0350 & CHIP-0002)', () => {
  it('encodes and decodes arbitrary bytes with offer HRP', () => {
    const rawBytes = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0xaa, 0xbb, 0xcc, 0xdd]);
    const encoded = encodeBech32m('offer', rawBytes);
    expect(encoded.startsWith('offer1')).toBe(true);

    const decoded = decodeBech32m(encoded);
    expect(decoded.hrp).toBe('offer');
    expect(Array.from(decoded.data)).toEqual(Array.from(rawBytes));
    expect(isValidBech32m(encoded, 'offer')).toBe(true);
    expect(isValidBech32m(encoded, 'xch')).toBe(false);
  });

  it('correctly handles Chia address prefixes (xch, txch)', () => {
    const testPuzzleHash = new Uint8Array(32).fill(0x42);
    const addr = encodeBech32m('txch', testPuzzleHash);
    expect(addr.startsWith('txch1')).toBe(true);

    const decoded = decodeBech32m(addr);
    expect(decoded.hrp).toBe('txch');
    expect(decoded.data.length).toBe(32);
    expect(decoded.data[0]).toBe(0x42);
  });

  it('rejects corrupted or invalid Bech32m strings', () => {
    expect(() => decodeBech32m('invalid')).toThrow();
    expect(() => decodeBech32m('offer1qqqqqqqqqqqq')).toThrow();
    expect(isValidBech32m('not_an_offer')).toBe(false);
  });
});
