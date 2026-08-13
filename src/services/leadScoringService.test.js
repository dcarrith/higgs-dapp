import { describe, it, expect } from 'vitest';
import { calculateQEI, getLeadTier, getLeadsForProfile, getLeadsSummaryMetrics, ACTION_WEIGHTS, LEAD_TIERS } from './leadScoringService';

describe('leadScoringService - Quantum Engagement Index & CRM Logic', () => {
  it('calculates QEI score correctly based on action weights', () => {
    const sampleInteractions = {
      likes: 10,       // 10 * 10 = 100
      massed: 2,        // 2 * 25 = 50
      replies: 2,       // 2 * 15 = 30
      daoVotes: 1,      // 1 * 30 = 30
      entangled: 1      // 1 * 20 = 20
    };
    // Total raw = 230 -> 230 / 2.5 = 92
    const score = calculateQEI(sampleInteractions);
    expect(score).toBe(92);
  });

  it('clamps QEI score to a max of 100', () => {
    const highInteractions = {
      likes: 50,
      massed: 20,
      replies: 20,
      daoVotes: 10,
      entangled: 10
    };
    const score = calculateQEI(highInteractions);
    expect(score).toBe(100);
  });

  it('assigns correct lead tiers based on score thresholds', () => {
    expect(getLeadTier(85)).toEqual(LEAD_TIERS.CO_FOUNDER);
    expect(getLeadTier(65)).toEqual(LEAD_TIERS.OPERATOR);
    expect(getLeadTier(30)).toEqual(LEAD_TIERS.EXPLORER);
  });

  it('fetches and sorts profile leads by highest QEI score', () => {
    const leads = getLeadsForProfile('did:chia:drquantum');
    expect(leads.length).toBeGreaterThan(0);
    expect(leads[0].qeiScore).toBeGreaterThanOrEqual(leads[1].qeiScore);
    expect(leads[0].tierInfo).toBeDefined();
  });

  it('calculates summary metrics accurately', () => {
    const sampleLeads = [
      { qeiScore: 90 },
      { qeiScore: 60 },
      { qeiScore: 30 }
    ];

    const metrics = getLeadsSummaryMetrics(sampleLeads);
    expect(metrics.totalLeads).toBe(3);
    expect(metrics.hotLeadsCount).toBe(2);
    expect(metrics.avgQEI).toBe(60);
  });
});
