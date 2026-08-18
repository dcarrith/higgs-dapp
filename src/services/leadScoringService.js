/**
 * Lead Intelligence & Gamified Engagement Scoring Engine (Quantum Engagement Index - QEI)
 * Calculates lead engagement scores, tiers, and actionable metrics for Web3 business & DAO builders.
 */

// Weight definitions for gamified engagement scoring
export const ACTION_WEIGHTS = {
  MASSED: 25,       // Particle / Article re-shares or massed signals (High intent / viral amplification)
  DAO_VOTE: 30,     // DAO governance proposal co-signs or votes (Enterprise / Governance intent)
  REPLY: 15,        // Direct particle replies or comments (Active discussion)
  LIKE: 10,         // Particle or comment endorsements (Interest signal)
  ENTANGLED: 20     // P2P DataStore / DID mirror entanglements (Network affinity)
};

// Lead Tiers based on QEI score thresholds
export const LEAD_TIERS = {
  CO_FOUNDER: {
    name: 'Quantum Co-Founder',
    tier: 'Gold',
    minScore: 80,
    badgeColor: 'text-amber-300 bg-amber-950/80 border-amber-500/50 shadow-[0_0_12px_rgba(245,158,11,0.3)]',
    tag: '🥇 High Synergy Partner'
  },
  OPERATOR: {
    name: 'DAO Operator',
    tier: 'Cyan',
    minScore: 50,
    badgeColor: 'text-cyan-300 bg-cyan-950/80 border-cyan-500/50 shadow-[0_0_12px_rgba(6,182,212,0.3)]',
    tag: '🥈 Warm Potential Lead'
  },
  EXPLORER: {
    name: 'Quantum Explorer',
    tier: 'Violet',
    minScore: 0,
    badgeColor: 'text-violet-300 bg-violet-950/80 border-violet-500/50 shadow-[0_0_12px_rgba(139,92,246,0.3)]',
    tag: '🥉 Discovered Lead'
  }
};

// Seeded lead interaction dataset for demonstration & initial load
const SEEDED_LEADS = [
  {
    handle: '@DrQuantum',
    name: 'Dr. Quantum',
    did: 'did:chia:19a8f4e12c9b45678d901e234f567a890b12c34d',
    address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
    avatarUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
    field: 'DataLayer Architect',
    interactions: {
      likes: 5,
      massed: 3,
      replies: 4,
      daoVotes: 2,
      entangled: 1
    },
    lastActive: '12 minutes ago',
    bio: 'Quantum Web3 Researcher & Chia DataLayer Merkle Node Architect.'
  },
  {
    handle: '@ChiaBuilder99',
    name: 'ChiaBuilder_99',
    did: 'did:chia:18c4e321a0b5f6789e01d23c456f789a0b12c34d',
    address: 'xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
    avatarUrl: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=400&q=80',
    field: 'Smart Coin Dev',
    interactions: {
      likes: 8,
      massed: 2,
      replies: 2,
      daoVotes: 1,
      entangled: 1
    },
    lastActive: '1 hour ago',
    bio: 'Chia Chialisp Smart Coin Dev & Zero-Escrow Offer Protocol Creator.'
  },
  {
    handle: '@AstroLab',
    name: 'AstroPhysic_Lab',
    did: 'did:chia:17b12c90f4e1d23a5678b901c234d567e890f12a',
    address: 'xch1astro1234567890abcdefghijklmnopqrstuvwx',
    avatarUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80',
    field: 'Astrophysics Data',
    interactions: {
      likes: 6,
      massed: 1,
      replies: 3,
      daoVotes: 0,
      entangled: 1
    },
    lastActive: '3 hours ago',
    bio: 'N-Body Dark Matter Astrophysicist & DataLayer Big Data Operator.'
  },
  {
    handle: '@NodeMaster',
    name: 'NodeMaster_US',
    did: 'did:chia:16a34e89f12c34d5678e901a234b567c890d123e',
    address: 'xch1dignode1234567890abcdefghijklmnopqrstuvwx',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    field: 'P2P DIG Operator',
    interactions: {
      likes: 4,
      massed: 1,
      replies: 1,
      daoVotes: 1,
      entangled: 0
    },
    lastActive: '5 hours ago',
    bio: 'P2P DIG Infrastructure Engineer & High-Performance Mirror Operator.'
  },
  {
    handle: '@ProfDarkEnergy',
    name: 'Prof. DarkEnergy',
    did: 'did:chia:15d98a76b5c4d3e2f1a09876543210fe',
    address: 'xch1darkenergy1234567890abcdefghijklm',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    field: 'Gravitational Physics',
    interactions: {
      likes: 2,
      massed: 0,
      replies: 1,
      daoVotes: 0,
      entangled: 0
    },
    lastActive: '1 day ago',
    bio: 'Dark Energy Singularity Researcher & Quantum Lattice Theorist.'
  }
];

/**
 * Calculates Quantum Engagement Index (QEI) score (0 - 100) for a lead based on interactions
 */
export function calculateQEI(interactions = {}) {
  const {
    likes = 0,
    massed = 0,
    replies = 0,
    daoVotes = 0,
    entangled = 0
  } = interactions;

  const rawScore = (
    (likes * ACTION_WEIGHTS.LIKE) +
    (massed * ACTION_WEIGHTS.MASSED) +
    (replies * ACTION_WEIGHTS.REPLY) +
    (daoVotes * ACTION_WEIGHTS.DAO_VOTE) +
    (entangled * ACTION_WEIGHTS.ENTANGLED)
  );

  // Normalize raw score to a 0 - 100 index (clamped)
  const normalized = Math.min(100, Math.round(rawScore / 2.5));
  return normalized;
}

/**
 * Returns Lead Tier object for a given QEI score
 */
export function getLeadTier(score) {
  if (score >= LEAD_TIERS.CO_FOUNDER.minScore) return LEAD_TIERS.CO_FOUNDER;
  if (score >= LEAD_TIERS.OPERATOR.minScore) return LEAD_TIERS.OPERATOR;
  return LEAD_TIERS.EXPLORER;
}

/**
 * Fetches and ranks lead intelligence list for a user profile
 */
export function getLeadsForProfile(_userDidOrAddress) {
  const processedLeads = SEEDED_LEADS.map(lead => {
    const qeiScore = calculateQEI(lead.interactions);
    const tierInfo = getLeadTier(qeiScore);

    return {
      ...lead,
      qeiScore,
      tierInfo
    };
  });

  // Sort leads by highest QEI score
  return processedLeads.sort((a, b) => b.qeiScore - a.qeiScore);
}

/**
 * Computes high-level CRM summary metrics for profile leads dashboard
 */
export function getLeadsSummaryMetrics(leads = []) {
  if (!leads || leads.length === 0) {
    return { totalLeads: 0, hotLeadsCount: 0, avgQEI: 0, topCategory: 'N/A' };
  }

  const totalLeads = leads.length;
  const hotLeadsCount = leads.filter(l => l.qeiScore >= 50).length;
  const sumScore = leads.reduce((acc, curr) => acc + (curr.qeiScore || 0), 0);
  const avgQEI = Math.round(sumScore / totalLeads);

  return {
    totalLeads,
    hotLeadsCount,
    avgQEI,
    topCategory: 'DataLayer Architecture'
  };
}
