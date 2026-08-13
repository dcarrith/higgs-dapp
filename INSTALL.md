# 🛠️ INSTALL.md - HIGGS dApp & DIG Network DataStore Setup Guide

This guide provides step-by-step instructions for setting up the **HIGGS.GLOBAL dApp**, creating a sovereign **DIG Network DataStore & Storage Capsule**, and connecting your local node to the site-wide decentralized replication network.

---

## 📋 Table of Contents
1. [Prerequisites](#1-prerequisites)
2. [Local Application Setup](#2-local-application-setup)
3. [Kubernetes (Kind) Cluster Deployment](#3-kubernetes-kind-cluster-deployment)
4. [Creating & Registering a DIG DataStore](#4-creating--registering-a-dig-datastore)
5. [Setting Up Sovereign Storage Capsules](#5-setting-up-sovereign-storage-capsules)
6. [Connecting & Synchronizing with HIGGS Global Relay](#6-connecting--synchronizing-with-higgs-global-relay)
7. [Verifying Owner Control & Public Content Replication](#7-verifying-owner-control--public-content-replication)

---

## 1. Prerequisites

Before installing, ensure your system has the following installed:

* **Node.js**: `v20.0.0` or higher
* **npm**: `v10.0.0` or higher
* **Docker Desktop**: Running with container engine enabled
* **Kind (Kubernetes in Docker)**: For local multi-node cluster deployment
* **kubectl**: Kubernetes CLI tool
* **Chia CLI / ChaiMCP**: Installed and synchronized with Chia Testnet11 or Mainnet
* **ComfyUI Server (Optional)**: For local AI image generation acceleration (Ryzen AI / CUDA)

---

## 2. Local Application Setup

### Step 2.1: Clone and Install
```bash
# Clone the repository
git clone https://github.com/dcarrith/higgs.git
cd higgs/dApp

# Install dependencies
npm ci
```

### Step 2.2: Run Dev Server
```bash
npm run dev
```
Open your browser to `http://localhost:5173`.

### Step 2.3: Execute Unit Tests
```bash
npx vitest run
```
Verify that all test suites pass cleanly (`106/106 tests passed`).

---

## 3. Kubernetes (Kind) Cluster Deployment

To deploy the production-ready HIGGS dApp container to your local Kind cluster:

### Step 3.1: Build Docker Container
```bash
docker build -t higgs-dapp:latest .
```

### Step 3.2: Load Image into Kind Cluster
```bash
kind load docker-image higgs-dapp:latest --name kind
```

### Step 3.3: Deploy and Restart Rollout
```bash
kubectl apply -f k8s/
kubectl rollout restart deployment/higgs-dapp -n higgs
kubectl rollout status deployment/higgs-dapp -n higgs
```

---

## 4. Creating & Registering a DIG DataStore

To own your social posts ("Bosons"), scientific papers ("Fermions"), and DAO governance records on-chain, you must create a sovereign **DIG (Decentralized Information Asset Infrastructure) DataStore** on the Chia DataLayer.

### Step 4.1: Create DataStore via Chia CLI
Using the official `chia` command-line interface:

```bash
# Create a new DataLayer singleton store on-chain
chia data create_data_store --fee 0.00005
```

The CLI will output your unique `store_id`:
```text
Created DataStore ID: 0x9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e
```

### Step 4.2: Create DataStore via ChaiMCP / dApp UI
If using the HIGGS dApp UI or ChaiMCP tool:
1. Connect your Chia wallet (Goby or WalletConnect) on `dapp.higgs.global`.
2. Navigate to **Admin Dashboard** -> **DIG DataLayer Inspector**.
3. Click **"Create Sovereign DataStore"**.
4. Sign the transaction with your wallet key. The dApp will initialize your store with the standard `social_feed` payload structure.

---

## 5. Setting Up Sovereign Storage Capsules

A **Storage Capsule** is a localized mirror node that persists and serves your DIG DataStore key-value pairs (KV pairs) to the network via IPFS and P2P HTTP relays.

### Step 5.1: Initialize Capsule Folder
Create a local data directory for your storage capsule:
```bash
mkdir -p ~/.higgs/capsules/0x<YOUR_STORE_ID>
```

### Step 5.2: Configure `capsule.json`
Inside `~/.higgs/capsules/0x<YOUR_STORE_ID>/capsule.json`:
```json
{
  "storeId": "0x<YOUR_STORE_ID>",
  "storeName": "Sovereign Researcher Boson Store",
  "owner": "did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0",
  "type": "social_feed",
  "replication": {
    "autoSync": true,
    "maxPeers": 25,
    "publicRelay": "https://data.higgs.global/api/datastores"
  }
}
```

---

## 6. Connecting & Synchronizing with HIGGS Global Relay

Once your store and capsule are initialized, connect them to the site-wide P2P network so your published content is replicated across all HIGGS node operators:

### Step 6.1: Register Store with Public Relay
Send a initial registration payload to the HIGGS relay:

```bash
curl -X POST https://data.higgs.global/api/datastores \
  -H "Content-Type: application/json" \
  -d '{
    "storeId": "0x<YOUR_STORE_ID>",
    "storeName": "My Sovereign Boson Store",
    "rootHash": "0x0000000000000000000000000000000000000000000000000000000000000000",
    "kvPairs": {
      "payload": "[]"
    },
    "updatedAt": "'$(date -u +%Y-%m-%dT%H:%M:%SZ)'"
  }'
```

### Step 6.2: Enable Multi-Tab & Cross-Node P2P Relay in dApp
The HIGGS frontend automatically subscribes to browser `BroadcastChannel` events (`higgs_dig_p2p_relay`) and polls `https://data.higgs.global/api/datastores` to merge your newly published Bosons into the global stream.

---

## 7. Verifying Owner Control & Public Content Replication

### Verify Ownership
- All KV mutations are signed with your private BLS key.
- Check that your wallet address matches the `owner` field of the DataStore. Only the owner can issue on-chain tree hash updates (`insert_kv_pairs` / `delete_kv_pairs`).

### Verify Replication
- Open `https://dapp.higgs.global` or your local instance.
- Emit a new Boson particle.
- Verify that your Boson appears in the global feed with your signature (`0x...`) and Merkle root hash.
- Other users running DIG capsules will automatically replicate your Merkle root hash and serve your content seamlessly!
