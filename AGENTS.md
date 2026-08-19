# AGENTS.md: Pair Programming & Agent Directives for HIGGS dApp

> This document defines the operational directives, architectural standards, and pair-programming collaboration protocols for **oh-my-pi (omp)** agents and other AI coding assistants working in the **HIGGS Network dApp** repository.

---

## 1. Project Overview & oh-my-pi Pair-Programming Architecture

The **HIGGS dApp** (`higgs-boson-dapp`) is a decentralized, censorship-resistant Web3 communication and scientific research platform built on the **Chia Blockchain (Testnet11)**, featuring P2P sovereign DataStores (DIG DataLayer), non-local quantum state broadcast (Bosons & Fermions), and autonomous AI agent integration (Quarky AI & Higgs Aegis).

### oh-my-pi (omp) Model Roles Configuration

As configured in `~/.omp/agent/config.yml` and `~/.omp/agent/models.yml`:

| Role | Model Identifier | Name / Provider | Responsibility |
| :--- | :--- | :--- | :--- |
| **`default` (Driver / Executor)** | `lm-studio/qwen3.8-27b-uncensored` | **Qwen Local Executor** (`http://quarky.higgs.global:1234/v1`) | Active code generation, file editing, CLI commands, test execution, refactoring |
| **`advisor` (Navigator / Watchdog)** | `lm-studio/qwen3.8-27b` | **Qwen Local Advisor** (`http://quarky.higgs.global:1234/v1`) | Read-only structural review, safety monitoring, edge-case validation per `WATCHDOG.md` |
| **`smol` (Fast Utility)** | `lm-studio/qwen3.8-27b` | **Qwen Local Fast** | Quick lookups, lint fixes, token-efficient summaries |

---

## 2. Technical Stack & Environment

- **Frontend Core:** React 19 (`react`, `react-dom`), Vite 6 (`@vitejs/plugin-react`), Tailwind CSS 4 (`@tailwindcss/vite`)
- **Visuals & 3D:** Three.js (`three`), React Three Fiber (`@react-three/fiber`), Drei (`@react-three/drei`), Lucide React icons, Canvas Confetti
- **Blockchain & DataLayer:** Chia Testnet11, P2P DIG DataStore key-value sync, 32-byte Merkle tree root diffs, BLS signatures, CHIP-0054 xchandles, Non-Custodial `.offer` files, CAT token swaps
- **Local AI & Neural Backends:**
  - **LM Studio:** Quarky AI LLM agent served via `/quarky-api/v1/` reverse proxy (`http://quarky.higgs.global:1234/v1`) with Bearer token authentication and exponential backoff retry queue
  - **ComfyUI:** Diffusion image synthesis via `/comfyui-api/` proxy (FLUX.2 Klein Base 9B, Z-Image-Turbo, Qwen-Image)
- **Backend & Gateway:** Node.js Express server (`server/server.js`) & Nginx reverse proxy (`nginx.conf`)
- **Testing & Verification:** Vitest 3 (`vitest run`), JSDOM (`jsdom`), React Testing Library (`@testing-library/react`, `@testing-library/jest-dom`)

---

## 3. Core Architectural Directives

### 3.1 Responsive Layout & Modal Viewport Anchoring
- **Desktop Sidebar Offsets:** The dApp uses fixed sidebars (`w-60` on `md:`, `w-64` on `lg:+` for navigation; `w-80` on `xl:` for trending diagnostics).
- **Modal Centering Rule:** All modals, lightbox dialogs, and drilldown telemetry inspectors MUST center within the visible content area — between the left nav sidebar and the right trending sidebar. Use the left offset anchors AND the `xl:` right padding together:
  ```jsx
  <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
    <div className="holographic-panel ...">
      {/* Modal Content */}
    </div>
  </div>
  ```
- The offsets mirror the app frame in `App.jsx` (`md:pl-64 xl:pr-80`): on `xl:+` the right trending sidebar (`w-80`) is present, so `xl:pr-80` keeps the modal centered in the content area. Without it the modal sits ~10rem right of the content center.
- **Never** use right padding (`xl:pr-80`) *without* the left offset anchors — that shifts the modal left, under the left sidebar.

### 3.2 Polymorphic Age-Gating & Reply Sandboxing
- Content ratings are evaluated against verified guest age (`isHuman`, `isOver18` from `WalletContext` or `notBotIdentity`).
- **Inheritance Rule:** When a parent particle/boson is age-gated (`contentRating === 'mature_18'`), all child replies MUST automatically inherit age-gating via `useDigContentGate.js`.
- Always format cryptographic hashes with `formatMerkleRoot` (`0x4b12...a7b8`) with full hash preserved in tooltips.

### 3.3 Quarky AI Neural Inference & Resilience
- **Request Queueing:** All LM Studio calls must pass through `queryQuarkyFactCheck` with exponential backoff (`calculateBackoffDelay`) and jitter to handle transient network hiccups.
- **Multimodal Vision:** Photo and OCR character queries (`analyze`, `translate`, `ocr`) must be routed to LM Studio using standard OpenAI Vision `{ type: 'image_url', image_url: { url } }` format, NOT misrouted to ComfyUI image generation.
- **Token Persistence:** Tested and validated LM Studio tokens must be auto-saved and resolved from localStorage (`quarky_ai_bearer_token`).
- **Transparent Errors:** When backend AI services are offline, return actionable diagnostics rather than fabricated fallback outputs.

### 3.4 DataStore Merging & Feed Reconciler
- When synchronizing P2P DIG stores across 3-second relay intervals, `mergeDataStores` must retain pending in-flight replies (`retainPendingFromBase: true`) and support both `.content` and `.text` keys to prevent UI flashing.

---

## 4. Operational Workflow & Pair Programming Protocols

When working in `oh-my-pi`:

1. **Check Sibling Implementations First:** Before creating new components or utils, check existing patterns in `src/components/`, `src/services/`, and `src/utils/`.
2. **Execute Incrementally:** Write modular, testable code. Break down complex tasks into atomic changes.
3. **Listen to Watchdog Feedback:** Pay close attention to interventions from the `advisor` role (`WATCHDOG.md`). If a `🔥 [CONCERN]` or `🚫 [BLOCKER]` is raised, address the underlying issue immediately before proceeding.
4. **Self-Anneal on Failures:** Read the full error message and stack trace, fix the root cause, re-run tests, and verify that all 174+ Vitest unit tests pass.
5. **Always Verify & Build:**
   ```bash
   npm test          # Run all unit test suites
   npm run build     # Verify clean production bundle
   ```

---

## 5. Summary

- **Executor (`default`):** Drives implementation with rigor, precision, and clean code.
- **Advisor (`advisor`):** Guards architecture, safety constraints, and edge cases.
- **Goal:** Maintain a robust, high-performance, decentralized Web3 application on the Chia Network.
