import { describe, it, expect } from 'vitest';
import { slugify, parseHashRoute, buildHashRoute } from './urlUtils';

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
});
