# ⚛️ HIGGS.GLOBAL Decentralized Web3 dApp

[![HIGGS Web3 Stack](https://img.shields.io/badge/Blockchain-Chia_DataLayer-green.svg)](https://chia.net)
[![Framework](https://img.shields.io/badge/Frontend-React_18_%7C_Vite-cyan.svg)](https://vitejs.dev)
[![AI Engine](https://img.shields.io/badge/AI_Agent-Quarky_HALO_%7C_ComfyUI-purple.svg)](https://github.com/comfyanonymous/ComfyUI)
[![P2P Protocol](https://img.shields.io/badge/Storage-DIG_Network_P2P-blue.svg)](file:///Users/dcarrith/Repositories/higgs/dApp/DATASTORE.md)

Welcome to **HIGGS.GLOBAL**, the sovereign Web3 scientific collective and decentralized P2P social data network powered by the **Chia Blockchain**, **DIG (Decentralized Information Asset Infrastructure) DataLayer**, and **Quarky HALO AI Agent**.

The HIGGS dApp (`dapp.higgs.global` / `higgs.global`) enables complete sovereign user ownership of social posts ("Bosons"), scientific publications ("Fermions"), research collectives ("Quantum Groups & DAOs"), and non-custodial digital asset trades without central servers, escrow contracts, or custodial intermediaries.

---

## 🌟 Overview & Key Features

### 1. ⚛️ Decentralized Boson Feed
- **Short-Form Particle Emission**: Users emit short-form content ("Bosons") signed with Chia wallet BLS signatures (`0x...`).
- **Sovereign Ownership**: Each Boson is written to the user's sovereign DIG DataLayer store (`storeId` / `rootHash`), ensuring content immutability and true owner control.
- **Quantum Interactivity**: Support for particle **Entanglement** (retweets/re-shares), **Reaction Spins** (likes), micro-token tipping, and inline threaded replies.
- **Universal Founder & Author Retraction**: Original authors and Higgs Global DAO Founders hold full edit and delete authority with state reconciliation across DIG DataStores.

### 2. 🔬 Fermions Scientific Library
- **Peer-Reviewed Preprints**: Immutable publication layer for long-form quantum physics, cryptography, and decentralized systems papers.
- **IPFS & DataLayer Anchoring**: Dual-anchored storage guaranteeing 100% uptime and decentralized peer replication.
- **Citational Entanglement**: Built-in citation tracking, DOI cross-referencing, and researcher reputation scoring.

### 3. 🌐 Quantum Groups & Sovereign DAOs
- **Research Collectives**: Sovereign user-created DAOs with sub-tab feeds, member registries, proposal voting, and resource distribution.
- **Escrowless Treasury Management**: Non-custodial group voting and automatic multi-sig proposal execution.

### 4. 🎨 Non-Custodial Chia NFT Marketplace
- **Escrowless Offer Files**: Peer-to-peer trading using native Chia `.offer` strings (`offer1...`).
- **Zero Escrow Risk**: Atomic swaps executed entirely on-chain without third-party smart contract escrow risks or marketplace platform fees.

### 5. 🤖 Quarky AI Agent & ComfyUI Engine
- **Stryx HALO Fact-Checking**: Mention `@quarky` in any Boson or Group Broadcast to trigger real-time AI research synthesis, claim verification, and markdown response generation.
- **Multi-Pipeline Image Generation**: Text-to-Image (`txt2img`) and Image-to-Image (`img2img`) powered by local/remote **ComfyUI** engines with 5 selectable workflow pipelines:
  1. **Z-Image-Turbo (`txt2img`)**: AuraFlow / Qwen 3.4B text encoder (`z_image_turbo_bf16.safetensors` + `ae.safetensors`).
  2. **Z-Image-Turbo (`img2img`)**: 20-step Euler sampler (`denoise: 0.52 / 0.55`) for structural image transformation.
  3. **FLUX.2 Klein Base 9B (`txt2img`)**: FLUX.2 9B model with `FluxGuidance` 3.5.
  4. **FLUX.2 Klein Base 9B (`img2img`)**: High-fidelity image editing with `vae-text-encoder-for-flux-klein-9b.safetensors`.
  5. **Official Qwen-Image Pipeline**: `qwen_image_fp8_e4m3fn.safetensors` + `qwen_image_vae.safetensors` + `qwen_2.5_vl_7b_fp8_scaled.safetensors` + Edit LoRAs.
- **Administrator Control Configurator**: Higgs Global DAO Founding members can configure, test, and enforce active workflows, models, steps, CFG, and KSampler hyperparameters in real time.

---

## 🏗️ Architecture & Technology Stack

```
┌────────────────────────────────────────────────────────────────────────┐
│                        HIGGS Web3 Frontend                             │
│                  (React 18 + Vite + Tailwind CSS)                      │
└───────┬──────────────────────────────┬──────────────────────────┬──────┘
        │                              │                          │
        ▼                              ▼                          ▼
┌──────────────┐               ┌──────────────┐           ┌──────────────┐
│  Chia Wallet │               │ DIG P2P Sync │           │  ComfyUI AI  │
│  (Goby / BLS)│               │ Relay Engine │           │ (Quarky HALO)│
└───────┬──────┘               └───────┬──────┘           └───────┬──────┘
        │                              │                          │
        ▼                              ▼                          ▼
┌──────────────┐               ┌──────────────┐           ┌──────────────┐
│  Chia Coin   │               │ DataLayer    │           │ Image Gen &  │
│  Blockchain  │               │ Merkle Trees │           │ Fact-Check   │
└──────────────┘               └──────────────┘           └──────────────┘
```

- **Frontend**: React 18, Vite 6, Tailwind CSS, Lucide React Icons, Vitest.
- **Web3 / Blockchain Protocol**: Chia Blockchain, Chialisp, Chia DataLayer (CHIP-0007 / CHIP-0054 / CHIP-0015).
- **P2P Storage Layer**: DIG (Decentralized Information Asset Infrastructure) P2P DataStore network with cross-tab `BroadcastChannel` relay and public endpoint sync (`https://data.higgs.global/api/datastores`).
- **AI Hardware Acceleration**: ComfyUI API server running Ryzen AI / AMD ROCm / CUDA pipelines for high-throughput image synthesis.
- **Deployment Platform**: Kubernetes (Kind cluster topology) with NGINX reverse proxy.

---

## 🚀 Getting Started

Quick commands to run the application locally:

```bash
# 1. Clone the repository & navigate to dApp directory
git clone https://github.com/dcarrith/higgs.git
cd higgs/dApp

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev

# 4. Run automated test suite
npx vitest run
```

For full node deployment, Kind cluster setup, and DIG network synchronization instructions, see [INSTALL.md](file:///Users/dcarrith/Repositories/higgs/dApp/INSTALL.md).

For deep technical details on Merkle tree state merging and DIG DataStore replication, see [DATASTORE.md](file:///Users/dcarrith/Repositories/higgs/dApp/DATASTORE.md).

---

## 🔒 Governance & Founder Authority

Higgs Global DAO founding members (`@drquantum`, `Node Operator`, `did:chia:drquantum`, etc.) maintain administrative oversight over site-wide operations:
- **Universal Particle Management**: Ability to moderate, edit, or retract spam content across public feeds and Quantum Groups.
- **Quarky AI Configurator**: Exclusive access to the Quarky AI Administrator panel to switch active image generation workflows, fine-tune KSampler hyperparameters, and test model pipelines.

---

## 📜 License

Copyright © 2026 **HIGGS GLOBAL DAO**. Distributed under the MIT License.
