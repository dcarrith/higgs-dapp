# 🗄️ DATASTORE.md - DIG Network DataStore Technical Architecture & Merging Engine

This document details the technical architecture, data flow, Merkle tree verification, and cross-datastore merging engine powering the **Decentralized Information Asset Infrastructure (DIG)** within **HIGGS.GLOBAL**.

---

## 🏛️ 1. Architectural Overview

HIGGS relies on a sovereign, decentralized data architecture built on top of the **Chia DataLayer (CHIP-0007 / CHIP-0054 standards)**. Unlike traditional web applications that rely on centralized databases (PostgreSQL/MongoDB), HIGGS treats every user and entity as an autonomous publisher owning one or more on-chain **DIG DataStores**.

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           Disparate DIG DataStores                              │
├──────────────────────────┬───────────────────────────┬──────────────────────────┤
│   Dr. Quantum DataStore  │   ChiaBuilder_99 DataStore│  HIGGS Global DAO Store  │
│  (0x8f2a...99e1)         │  (0x1c3a...44b2)          │  (0x4b12...8c90)         │
└────────────┬─────────────┴─────────────┬─────────────┴────────────┬─────────────┘
             │                           │                          │
             ▼                           ▼                          ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                  Multi-Tier Replication & P2P Relay Engine                      │
│        (BroadcastChannel -> https://data.higgs.global -> Memory Relay)          │
└────────────────────────────────────────┬────────────────────────────────────────┘
                                         │
                                         ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                      DIG DataStore Merging Engine                               │
│           (loadMergedBosonsFromDig / loadMergedGroupsFromDig)                   │
└────────────────────────────────────────┬────────────────────────────────────────┘
                                         │
                                         ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                     Unified Real-Time Web3 User Interface                       │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🧱 2. Chia DataLayer & Merkle Tree Fundamentals

Each DIG DataStore represents a key-value store whose state is cryptographically summarized by a **Merkle Tree Root Hash**:

1. **Key-Value Batches**: Mutations are bundled into key-value pairs (e.g. `payload`: `JSON.stringify(INITIAL_BOSONS_SEED)`).
2. **Merkle Root Computation**: Keys and values are hashed using SHA-256 into a binary Merkle tree structure. The top node is the **Root Hash** (`0x...`).
3. **On-Chain Singleton Coin**: The DataStore Root Hash is updated on the Chia blockchain via a DataLayer singleton coin transaction signed by the store owner's BLS key.
4. **Immutability & Auditability**: Anyone with the DataStore ID can request the KV pairs, compute the Merkle root hash locally, and verify it against the state recorded on the Chia blockchain.

---

## 🔄 3. Multi-Tiered Storage & Replication Architecture

HIGGS implements a 4-tier storage hierarchy to ensure ultra-low latency while maintaining 100% decentralized data sovereignty:

| Tier | Layer Name | Technology | Latency | Scope |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1** | Local React Memory State | In-Memory `useState` / `Map` | `< 1ms` | Current Tab |
| **Tier 2** | Inter-Tab P2P Broadcast | Browser `BroadcastChannel` (`higgs_dig_p2p_relay`) | `< 5ms` | Same Device / Multi-Tab |
| **Tier 3** | Public DIG Network Relay | HTTP Relay API (`https://data.higgs.global/api/datastores`) | `15 - 50ms` | Global Peer Network |
| **Tier 4** | On-Chain Blockchain Settlement | Chia DataLayer Singleton Coins | Block Time | Immutable On-Chain Ledger |

### 3.1 P2P Propagation Flow (`pushDataStoreUpdate`)
When a user emits a Boson particle, creates a group, or updates a profile:
1. **Local Memory Sync**: The store object is saved to `inMemoryStoreRelay`.
2. **BroadcastChannel Dispatch**: A `DIG_DATASTORE_MUTATION` message is sent across open browser tabs via `BroadcastChannel`.
3. **Public Network Relay**: An async request posts the updated `storeId`, `rootHash`, and `kvPairs` to `https://data.higgs.global/api/datastores`.

---

## 🔀 4. Cross-Store Data Merging Engine

Because content is published across thousands of independent DIG DataStores, HIGGS uses a deterministic client-side **Merging Engine** (`loadMergedBosonsFromDig`, `loadMergedGroupsFromDig`, `loadMergedFermionsFromDig`) to assemble a unified feed.

### 4.1 De-duplication & Hash Keying
Items are indexed in a hash `Map` using normalized unique identifiers:
```javascript
const key = (b.id || b.content || b.text || '').toLowerCase();
```

### 4.2 Aggregation Rules
When an item with the same identifier exists across multiple DataStores or relay updates:
- **Likes & Entanglements**: Evaluated using monotonically increasing max aggregation:
  ```javascript
  likes: Math.max(existing.likes || 0, b.likes || 0)
  entangles: Math.max(existing.entangles || 0, b.entangles || 0)
  ```
- **Threaded Replies**: Merged via a dedicated `repliesMap` keyed by reply `id` or reply `text`, preserving all unique community responses while preventing duplicate renders.
- **Timestamp Ordering**: Items are sorted in reverse chronological order based on ISO-8601 timestamps or relative creation time.

### 4.3 Founder & Author Permission Verification
- **Author Control**: `isAuthor` is verified by comparing `address` or `username` with the item creator.
- **Founder Authority**: Items owned by or evaluated under `HIGGS_DAO_FOUNDER_HANDLES` grant global administrative override capabilities for editing and retracting particles site-wide.

---

## 📋 5. Data Schemas

### 5.1 Boson Particle Schema
```json
{
  "id": "boson_102",
  "author": "xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0",
  "authorName": "Dr. Quantum",
  "content": "Deployed Merkle state reconciliation rule on testnet11.",
  "timestamp": "10 minutes ago",
  "likes": 42,
  "entangles": 12,
  "signature": "0x8f2a...99e1",
  "merkleRoot": "0x4b12...8c90",
  "synced": true,
  "replies": []
}
```

### 5.2 Quantum Group / DAO Schema
```json
{
  "id": "group_quantum_1",
  "name": "Quantum DataLayer Researchers",
  "category": "Physics & Cryptography",
  "membersCount": 142,
  "founder": "Dr. Quantum",
  "isJoined": true,
  "activity": []
}
```

### 5.3 Non-Custodial Chia Offer File Schema
```json
{
  "version": 1,
  "timestamp": 1786625331000,
  "maker": "xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0",
  "offered": { "type": "NFT", "id": "nft_1", "amount": 1 },
  "requested": { "type": "XCH", "amount": 2.5 },
  "fee": 0.00005,
  "nonce": "k9x2m4p1"
}
```

---

## 🔬 6. Security & Cryptographic Verification

1. **BLS12-381 Signatures**: All Bosons and offer interactions are verified against public BLS keys.
2. **Merkle Integrity**: If a malicious peer tampers with KV payload data, the locally computed Merkle root will fail to match the on-chain root hash, rejecting the payload.
3. **Escrowless Atomic Swaps**: NFT trades execute via Chialisp puzzle conditions where funds and assets transfer atomically in a single transaction bundle.
