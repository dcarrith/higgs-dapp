import { describe, it, expect } from 'vitest';
import {
  normalizeXcHandle,
  isValidXcHandle,
  XCHANDLE_FEE_BASE_XCH,
  calculateXcHandleFee,
  registerXcHandle,
  resolveXcHandle,
  getXcHandleForAddress,
  isXcHandleRegistered,
  isXcHandleOwnedBy,
  resolveXcDomain,
  formatDisplayHandle,
  resolveXcHandleOnline
} from './xcHandleService.js';

describe('xcHandleService', () => {
  describe('normalizeXcHandle', () => {
    it('adds @ prefix, trims whitespace, and strips .xch suffix', () => {
      expect(normalizeXcHandle('chia_builder')).toBe('@chia_builder');
      expect(normalizeXcHandle('  @ChiaBuilder99  ')).toBe('@ChiaBuilder99');
      expect(normalizeXcHandle('drquantum.xch')).toBe('@drquantum');
      expect(normalizeXcHandle('quarky')).toBe('@quarky');
    });

    it('returns empty string for nullish input', () => {
      expect(normalizeXcHandle(null)).toBe('');
      expect(normalizeXcHandle(undefined)).toBe('');
      expect(normalizeXcHandle('')).toBe('');
    });
  });

  describe('isValidXcHandle', () => {
    it('accepts CHIP-0054 compliant handles (3-64 alphanumerics + underscores)', () => {
      expect(isValidXcHandle('@abc')).toBe(true);
      expect(isValidXcHandle('@ChiaBuilder99')).toBe(true);
      expect(isValidXcHandle('a_1')).toBe(true); // normalized to @a_1
      expect(isValidXcHandle('@' + 'a'.repeat(64))).toBe(true);
    });

    it('rejects invalid handles (too short, too long, illegal characters)', () => {
      expect(isValidXcHandle('@ab')).toBe(false);
      expect(isValidXcHandle('@' + 'a'.repeat(65))).toBe(false);
      expect(isValidXcHandle('@bad-handle!')).toBe(false);
      expect(isValidXcHandle('')).toBe(false);
    });
  });

  describe('calculateXcHandleFee', () => {
    it('returns a structured fee with base fee, premium, bounded time factor, and total', () => {
      const fee = calculateXcHandleFee('@svc_fee_probe');
      expect(fee.handle).toBe('@svc_fee_probe');
      expect(fee.base).toBe(XCHANDLE_FEE_BASE_XCH);
      expect(fee.chars).toBe(13);
      expect(fee.timeFactor).toBeGreaterThanOrEqual(0.9);
      expect(fee.timeFactor).toBeLessThanOrEqual(1.1);
      expect(fee.total).toBeCloseTo((fee.base + fee.lengthPremium) * fee.timeFactor, 8);
    });

    it('applies length/rarity premiums: shorter handles cost more', () => {
      expect(calculateXcHandleFee('@abc').lengthPremium).toBe(0.45);      // ≤5 chars
      expect(calculateXcHandleFee('@abcdefg').lengthPremium).toBe(0.2);   // ≤8 chars
      expect(calculateXcHandleFee('@abcdefghij').lengthPremium).toBe(0.08); // ≤12 chars
      expect(calculateXcHandleFee('@abcdefghijklm').lengthPremium).toBe(0); // >12 chars
    });

    it('is deterministic for a fixed (handle, date) pair', () => {
      const now = new Date('2026-08-21T00:00:00Z');
      const a = calculateXcHandleFee('@svc_determinism', { now });
      const b = calculateXcHandleFee('@svc_determinism', { now });
      expect(a).toEqual(b);
    });

    it('throws for invalid handles', () => {
      expect(() => calculateXcHandleFee('bad!')).toThrow(/Invalid XCHandle for fee calculation/);
      expect(() => calculateXcHandleFee('')).toThrow(/Invalid XCHandle for fee calculation/);
    });
  });

  describe('registerXcHandle', () => {
    it('registers an unclaimed handle with full CHIP-0054 record and persists to localStorage', () => {
      const ownerAddress = 'xch1svcalphaowner000000000000000000000000';
      const ownerDid = 'did:chia:svcalpha';

      const record = registerXcHandle('@svc_alpha', { ownerAddress, ownerDid, ownerName: 'Svc Alpha' });

      expect(record.handle).toBe('@svc_alpha');
      expect(record.xchDomain).toBe('svcalpha.xch');
      expect(record.address).toBe(ownerAddress);
      expect(record.did).toBe(ownerDid);
      expect(record.owner).toBe('Svc Alpha');
      expect(record.nftId).toMatch(/^nft1xch[0-9a-f]{8}$/);
      expect(record.isRegistered).toBe(true);
      expect(record.signature).toBeNull();
      expect(record.chipStandard).toBe('CHIP-0054');
      expect(record.feePaidXch).toBe(calculateXcHandleFee('@svc_alpha', { now: new Date(record.registeredAt) }).total);

      // Forward + reverse resolution now resolve the new record
      expect(resolveXcHandle('@svc_alpha')).toBe(record);
      expect(getXcHandleForAddress(ownerAddress)).toBe('@svc_alpha');
      expect(getXcHandleForAddress(ownerDid)).toBe('@svc_alpha');
      expect(isXcHandleRegistered('@svc_alpha')).toBe(true);
      expect(isXcHandleOwnedBy('@svc_alpha', ownerAddress)).toBe(true);
      expect(isXcHandleOwnedBy('@svc_alpha', 'xch1someonelse000000000000000000000000')).toBe(false);

      // Registry persisted to localStorage
      const persisted = JSON.parse(localStorage.getItem('xchandles_registry'));
      expect(persisted['@svc_alpha'].handle).toBe('@svc_alpha');
    });

    it('rejects re-registration of an already registered handle (squatting lock)', () => {
      expect(() => registerXcHandle('@svc_alpha', { ownerAddress: 'xch1squatter0000000000000000000000000000' }))
        .toThrow(/@svc_alpha is already registered to another wallet/);
      expect(() => registerXcHandle('@ChiaBuilder99', { ownerAddress: 'xch1squatter0000000000000000000000000000' }))
        .toThrow(/already registered to another wallet/);
    });

    it('rejects insufficient registration fees', () => {
      const fee = calculateXcHandleFee('@svc_beta');
      expect(() => registerXcHandle('@svc_beta', { ownerAddress: 'xch1svcbetaowner00000000000000000000000', feePaid: 0.001 }))
        .toThrow(/Insufficient registration fee/);
      // Fee check must not have written a registry record
      expect(isXcHandleRegistered('@svc_beta')).toBe(false);
    });

    it('requires a connected wallet (address or DID) to register', () => {
      expect(() => registerXcHandle('@svc_gamma'))
        .toThrow(/Cannot register XCHandle without a connected wallet/);
    });

    it('rejects syntactically invalid handles', () => {
      expect(() => registerXcHandle('bad!', { ownerAddress: 'xch1x' })).toThrow(/Invalid XCHandle/);
    });
  });

  describe('resolution & display', () => {
    it('resolves seeded handles forward and unknown handles to null', () => {
      const record = resolveXcHandle('@ChiaBuilder99');
      expect(record.owner).toBe('ChiaBuilder99');
      expect(record.address).toBe('xch1builder99abcdefghijklmnopqrstuvwxyz123');
      expect(resolveXcHandle('@drquantum').address).toBe('xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0');
      expect(resolveXcHandle('@svc_unregistered_handle_xyz')).toBeNull();
    });

    it('resolves addresses and DIDs back to handles, case-insensitively', () => {
      expect(getXcHandleForAddress('xch1builder99abcdefghijklmnopqrstuvwxyz123')).toBe('@ChiaBuilder99');
      expect(getXcHandleForAddress('DID:CHIA:BUILDER')).toBe('@ChiaBuilder99');
      expect(getXcHandleForAddress('xch1unknownaddress00000000000000000000')).toBeNull();
      expect(getXcHandleForAddress(null)).toBeNull();
    });

    it('checks ownership case-insensitively and only for registered handles', () => {
      expect(isXcHandleOwnedBy('@ChiaBuilder99', 'xch1builder99abcdefghijklmnopqrstuvwxyz123'.toUpperCase())).toBe(true);
      expect(isXcHandleOwnedBy('@ChiaBuilder99', 'xch1someonelse000000000000000000000000')).toBe(false);
      expect(isXcHandleOwnedBy('@svc_unregistered_handle_xyz', 'xch1x')).toBe(false);
    });

    it('resolves .xch domains with or without the suffix, and null for unknowns', () => {
      expect(resolveXcDomain('chiabuilder.xch').handle).toBe('@ChiaBuilder99');
      expect(resolveXcDomain('drquantum').handle).toBe('@drquantum');
      expect(resolveXcDomain('svc_unknown_domain_xyz')).toBeNull();
      expect(resolveXcDomain(null)).toBeNull();
    });

    it('formats display handles: username passthrough, registered reverse lookup, address fallback', () => {
      expect(formatDisplayHandle('xch1whatever', '@explicit_user')).toBe('@explicit_user');
      expect(formatDisplayHandle('xch1builder99abcdefghijklmnopqrstuvwxyz123', undefined)).toBe('@ChiaBuilder99');
      expect(formatDisplayHandle('xch1zzzunknown0000000000000000000000000', undefined)).toBe('@xch1zz');
      expect(formatDisplayHandle(null, undefined)).toBe('@quantum');
    });

    it('resolves handles online via resolveXcHandleOnline', async () => {
      const result = await resolveXcHandleOnline('@drquantum');
      expect(result).toBeDefined();
      expect(result.handle).toBe('@drquantum');
    });
  });
});

