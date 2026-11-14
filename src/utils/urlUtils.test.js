import { describe, it, expect } from 'vitest';
import {
  slugify,
  parseHashRoute,
  buildHashRoute,
  buildSharePath,
  buildShareUrl,
  resolveShareOrigin,
  formatMerkleRoot
} from './urlUtils';

describe('urlUtils Module', () => {
  it('correctly slugifies titles and names into clean URL safe strings', () => {
    expect(slugify('DataLayer Merkle Tree Reconciliations in Superposition')).toBe('datalayer-merkle-tree-reconciliations-in-superposition');
    expect(slugify('Quantum Entanglement #007 Offer')).toBe('quantum-entanglement-007-offer');
    expect(slugify('HIP-04 DIG Node Incentive Program')).toBe('hip-04-dig-node-incentive-program');
    expect(slugify('@ChiaBuilder99')).toBe('chiabuilder99');
    expect(slugify('')).toBe('');
  });

  it('builds clean URL hash routes', () => {
    expect(buildHashRoute('fermions', 'DataLayer Merkle Tree Reconciliations')).toBe('#/fermions/datalayer-merkle-tree-reconciliations');
    expect(buildHashRoute('groups')).toBe('#/groups');
    expect(buildHashRoute('market', 'Quantum NFT #001')).toBe('#/market/quantum-nft-001');
  });

  it('parses hash routes correctly', () => {
    expect(parseHashRoute('#/fermions/datalayer-merkle-tree-reconciliations')).toEqual({
      tab: 'fermions',
      slug: 'datalayer-merkle-tree-reconciliations'
    });
    expect(parseHashRoute('#/groups')).toEqual({
      tab: 'groups',
      slug: ''
    });
    expect(parseHashRoute('')).toEqual({
      tab: 'home',
      slug: ''
    });
  });

  it('formats and truncates Merkle root hashes for compact pill representation', () => {
    expect(formatMerkleRoot('0x4b128c90e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8')).toBe('0x4b12...a7b8');
    expect(formatMerkleRoot('0x7a891e23f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1')).toBe('0x7a89...b0c1');
    expect(formatMerkleRoot('0x4b12...8c90')).toBe('0x4b12...8c90');
    expect(formatMerkleRoot('')).toBe('—');
    expect(formatMerkleRoot(null)).toBe('—');
    expect(formatMerkleRoot(undefined)).toBe('—');
    expect(formatMerkleRoot('0x123')).toBe('0x123');
  });

  it('builds crawler-friendly /s/:tab/:slug share paths and multi-host URLs', () => {
    expect(buildSharePath('home')).toBe('/');
    expect(buildSharePath('feed', 'boson_102')).toBe('/s/feed/boson-102');
    expect(buildSharePath('fermions', 'Sovereign Social Graph')).toBe('/s/fermions/sovereign-social-graph');
    expect(buildSharePath('arena', 'cal_poker')).toBe('/s/arena/cal-poker');
    expect(buildShareUrl('feed', 'boson_102', 'https://higgs.global')).toBe('https://higgs.global/s/feed/boson-102');
    expect(buildShareUrl('arena', 'cal_poker', 'https://dapp.higgs.global')).toBe('https://dapp.higgs.global/s/arena/cal-poker');
    expect(resolveShareOrigin('https://higgs.global/')).toBe('https://higgs.global');
    expect(resolveShareOrigin('invalid-origin')).toBe('https://dapp.higgs.global');
  });
});
