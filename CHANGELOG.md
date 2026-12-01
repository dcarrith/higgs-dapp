# Changelog

All notable changes to the **HIGGS Sovereign Web3 Social Network dApp** (`higgs-boson-dapp`) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres strictly to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## [2.5.0] - 2026-12-01

### Added
- **Verifiable Social Reasoning & Dual-Plane Observer Stack (`@quarky`, `@observer`, `Higgs Aegis`, `dbrain.to`, `cbrain.to` & `liquidi.sh`):**
  - Added `src/services/verifiableSocialReasoningService.js` implementing Google Research's **Fuse** verifiable social reasoning architecture across HIGGS DataLayer surfaces: sub-10ms Fly-on-the-Wall Observer Fact Sheet (`Auto-FactChecker`, `did:chia:higgs_observer` / `@observer`), Dual-Plane prompt separation (`[PLANE 1 — UNMEDIATED OBSERVER EVIDENCE]` vs. `[PLANE 2 — INVOKING CITIZEN'S MEDIATED INQUIRY]`), anti-sycophancy competing-motive breakdowns, and stateless clarification re-scoring.
  - Upgraded `src/services/quarkyFactCheckService.js`, `src/services/quarkyAegisModeratorService.js`, `src/services/dbrainService.js`, and `src/services/digStorageService.js`: wired Hybrid Observer neural briefs, parent/thread Chia RPC `.offer`/coin inspection, non-censoring multi-turn trajectory lure detection (`off_protocol_escrow_lure`, authority spoofing, coercive urgency), `epistemicSource: "user_mediated"` (`proposed`-only) memory quarantine in `dbrain`, and multi-turn pending reply retention across P2P DataStore merges.
  - Added `src/components/Common/ObserverReplyInsight.jsx` and integrated across `BosonFeed.jsx`, `FermionsPublication.jsx`, and `QuantumGroups.jsx`: compact Observer Scope provenance pills, 3-part Perspective & Ground-Truth views, native `<details>` Fact Sheet disclosures, clickable stateless clarification chips, inline `Higgs Aegis` trajectory advisories, and live execution of all three `QuantumGroups` `aiModerators` autonomy levels (`Advisory`, `Active Moderation`, `Full Autonomous`).
  - Added `src/components/Admin/FuseSocialReasoningLab.jsx` in `AdminDashboard.jsx` (`cbrain.to & liquidi.sh` subtab) and `recordSocialFramingCerebrealFrame` / `mintFuseSocialPolicyCapsule` in `src/services/cognitiveEcosystemService.js`: interactive 5-step Fuse hidden-motive benchmark across controllable user framing filters (`suspicious_paranoid`, `overly_trusting`, `neutral`), `Sentinel-Prime` `L2_REASONING` framing-capture telemetry, and one-click `THALAMIC_ASSET` / `ANTIBODY_ASSET` policy capsule minting to `dbrain.to` & `liquidi.sh`.
  - Synchronized `WATCHDOG.md` viewport modal anchoring (`xl:pr-80`) and added Anti-Tunnel-Vision Directive #6 enforcing Dual-Plane `observerContext` and `user_mediated` epistemic clamping.

## [2.4.0] - 2026-11-29

### Added
- **5-Organ Sovereign AI Stack Synchronization (`dolfactory v1.9.0`, `dthalamus v1.17.0`, `dbrain v3.26.3`, `cbrain v3.26.3`, `liquidi.sh v3.26.3`):**
  - Added Layer `-1` Cranial Nerve I IDS/IPS client (`src/services/dolfactoryService.js`, `@dolfactory/core v1.8.0`): 13 compositional receptors (`OR-001`..`OR-013`, including `OR-002` epistemic/provenance spoof guard, `OR-008` `4 KiB` sealed-frame exemption, `OR-009` reward-hack guard, `OR-011` recursive sub-call sponge guard, `OR-012` `SEP-2640` Trojan skill directive IPS, and `OR-013` anti-surveillance metadata downgrade guard), `<0.1 ms` `OR-SPEC-01..08` domain-odor chemosensors, 3-tier Glomerular Plume correlation, Thymic negative selection (`AUTOIMMUNE_BENIGN_COLLISION_VETO`), and `4 KiB` VNO Poisson chaff O(1) verification.
  - Added Layer `0` Ring-0 Sensory/Motor Relay & Harness Gate (`src/services/dthalamusService.js`, `@dthalamus/core v1.12.0`): `sanitizeAndSealOutboundHeaders` (`X-Dbrain-Sealed-Sender: 1` + `?q=` stripping + `PUBLIC_VISIBILITY_DOWNGRADE_DENIED`), `verifyInboundCapsuleGatewayProof` (`>= 3` Chia Singleton gateway split-view quorum + equivocation fraud receipt), `verifySesameDeviceLease`, `enforceDreamConsolidationGate` (`LOCAL_RING0` default), `clampBibaEpistemicModality` (`modality = "proposed"`), 3-stage `RETRIEVED -> REFERENCED -> APPLIED` provenance grading, `verifyMcpSkillResourceRead` (`SEP-2640` digest/frontmatter/Trojan firewall), attenuated sub-harness `SUBHARNESS_TIER2_DENIED`, and prefix-safe `LID` tail folding.
  - Upgraded `src/services/dbrainService.js` (`v3.26.3`), `src/services/cognitiveEcosystemService.js` (`v3.26.3`), `quarkyFactCheckService.js`, and `quarkyAegisModeratorService.js`: 6-state Epistemic Bi-Temporal SPO queries, `<0.15 ms` epistemic coverage sensing (`QUERY_LIQUIDISH_EXCHANGE`), Dual-Mode `SEP-2640` bundled playbooks + unlisted `skill://capsules/<id>/SKILL.md` procedural bridge (uniform `-32602` error codes), `DBRAIN-SEALED-RATCHET-v1.0` `4,096`-byte zero-metadata frames + blinded GDPR Art. 17 tombstones, `/moxie` 6-vector anti-surveillance audit, `DBRAIN-AUTOPRICE-v1.0` telemetry tags, 4-class `liquidi.sh` Orderbook (`Cortical`, `Thalamic`, `Antibody`, `Olfactory` assets), and `>= REFERENCED` `$DIG` CAT2 royalty floor.
  - Upgraded `server/server.js`, `AdminDashboard.jsx`, `NFTMarketplace.jsx`, `WalletProfile.jsx`, and `k8s/deployment.yaml`: added 5-organ SSRF-guarded proxies (`/api/dolfactory/*`, `/api/dthalamus/*`, slash-hierarchical `/api/liquidish/*`), `X-Dbrain-Wire-Policy: SEALED_BY_DEFAULT`, Dual-Mode `SEP-2640` `GET|POST /api/mcp`, `GET /metrics` OpenMetrics counters, Kubernetes `startupProbe`, interactive `dolfactory & dthalamus` Admin workbench, and accessible 4-class `liquidi.sh` `<fieldset>` filter.
- **NoMoreSlop Dual-Layer Pre-Ship Quality Gate (`nomoreslop.com` / `cbrain.to` & `dbrain.to` Parity):**
  - Added `.agent/skills/no-more-slop-gate/SKILL.md`, `.impeccable/config.json`, `DESIGN.md` palette frontmatter, `.fallow/` ignore rules, `AGENTS.md` enforcement directives, `npm run gate:nomoreslop`, and Phase 2 automated verification in `.agent/skills/higgs-dapp-deployer/scripts/test.sh`.
  - Enabled default-ON XFF-spoof-proof per-IP mutation rate limiting (`429` + `Retry-After: 60` + `10,000`-bucket FIFO eviction) across `POST|PUT|PATCH|DELETE /api/*`, eliminated all `jscpd` structural clones (`0.00%`), pruned dead files and unused dependencies (`knip` & `fallow` `0` dead files / `0` unused deps), and resolved all `impeccable` UI anti-patterns (`0` findings).

## [2.3.0] - 2026-11-15

### Added
- **`Chia-Network/chia-for-agents` Protocol Grounding, Live `.Offer` Inspector & On-Chain Threat Shield:**
  - Added canonical `src/constants/chiaConstants.js` (`>=2.7.4` condition opcodes `0x01`–`0x5a`, outer puzzle mod hashes, empirical CLVM `node_cost_estimates`, `TRUSTED_CAT_ASSET_REGISTRY`, block-height finality classifier, and `uint64`-safe `BigInt` mojo arithmetic).
  - Added `POST /api/chia/offer-inspect` (`server/server.js`) and `inspectChiaOfferOnChain` (`chiaOfferService.js`) implementing `chia-for-agents` Recipe #10: maker coin `spent_block_index` liveness checks, `ASSERT_BEFORE_*` deadline checks, pinned CAT2 TAIL `asset_id` verification, and safe read-only Coinset fallback (strictly excluding `get_address_balance`).
  - Added two-level structured Chia RPC error & `full_node.push_tx` `status: "PENDING"` conflict translator (`src/utils/chiaErrorTranslator.js`) and CLVM cost-aware dynamic fee estimator (`estimateDynamicChiaFee` in `chiaRpcService.js` with `0.01 XCH` anti-manipulation ceiling).
  - Added `src/utils/onChainSanitizer.js` integrated with `Higgs Aegis` (`quarkyAegisModeratorService.js`) and `BosonFeed.jsx` to strip Unicode Bidi overrides (`U+202A`–`U+202E`), flag Cyrillic/Greek homoglyph tickers and handles, fence untrusted data in `<untrusted_onchain_data>`, and enforce `Origin`-verified HTTPS/IPFS/Arweave metadata URI allowlists against SSRF.
  - Seeded `CAP-HIGGS-CFA-0005`..`0007` into `dbrain.to` local Cortex (`dbrainService.js`), added `CHIA_FOR_AGENTS_SYSTEM_GUARDRAILS` (including **The Forge** succeeding discontinued **TibetSwap v2**) and read-only `@quarky` offer/coin/network chain lookups (`quarkyFactCheckService.js`), plus `CHIP-0044` clawback metadata on `Give Mass` tips (`web2ParityService.js`).

### Fixed
- **Chrome Browser Memory, IndexedDB Handle, Stream Reader & WebGL GPU Crash Remediation:**
  - Made `mergeDataStores` (`digStorageService.js`) idempotent and reference-preserving (`toBe(baseStores)` on unchanged relay polls) and closed `IDBDatabase` handles (`db.close()`) on transaction completion/abort across `saveStoresToPersistentStorage` and `loadStoresFromIndexedDb`.
  - Updated `WalletContext.jsx` to reuse a single `BroadcastChannel`, skip duplicate persistence runs, prevent overlapping polls, batch `INIT_SNAPSHOT` merges, and pause background polling while `document.hidden` is true.
  - Fixed `subscribeToStreamableRelay` (`digNetworkService.js`) to cancel/release `ReadableStreamDefaultReader` locks, clear reconnect timers on unmount, and enforce an 8 MB NDJSON buffer ceiling, alongside conditional `$connection_upgrade` HTTP/1.1 streaming headers in `nginx.conf`.
  - Released the temporary WebGL detection context (`WEBGL_lose_context`), capped `<Canvas dpr={[1, 1.5]} gl={{ antialias: false, powerPreference: 'low-power' }}>`, disposed `THREE.BufferGeometry` & materials on unmount, added `webglcontextlost` fallback recovery, and eliminated infinite 120fps static 2D fallback redraws in `QuantumLattice.jsx`.
  - Fixed a runtime crash in `NFTMarketplace.jsx` when importing `displayOnly: true` CLVM `offer1...` SpendBundles.
- **Medium-Screen Responsive Layout in `ChiaGamingArena.jsx` (Stitch Design & Loop):**
  - Synthesized `DESIGN.md`, `SITE.md`, `stitch.json`, and `next-prompt.md` against Stitch project `10215495632654914415` and implemented a 4-tier `@container` (`container-type: inline-size`) Arena hero & 3-tile bento state-channel telemetry card eliminating mid-word button and title wrapping on `528px`–`768px` center columns.

## [2.2.1] - 2026-11-13

### Fixed
- **Twitter/X (`Twitterbot`) Social Card Preflight & Crawler Hardening (`server/server.js`, `nginx.conf`, `public/robots.txt`):**
  - Added full HTTP `HEAD` preflight support (`sendGetOrHeadResponse` with accurate `Content-Length` and empty body) across `/s/*`, `/api/oembed`, `/api/og/card.svg`, and `/api/health` so `Twitterbot/1.0` `HEAD https://dapp.higgs.global/` preflight checks return `200 OK` (`text/html`) instead of `404`.
  - Added `public/robots.txt` and dedicated Nginx `location = /robots.txt` (`text/plain`) so social crawlers receive explicit `Allow: /` rules rather than the SPA HTML fallback.
  - Normalized all 5 `public/assets/og/concept-*.jpg` cards to exact `1200x630` baseline JPEGs (`~220 KB`, stripping C2PA JUMBF metadata chunks), eliminated duplicate `Cache-Control` headers on `/assets/og/`, added `twitter:url` + `?v=2.2.1` cache-busting, and replaced `/s/*` inline style attributes with nonce-protected `<style nonce="...">` (`style-src 'self' 'nonce-...'`).

## [2.2.0] - 2026-11-13

### Added
- **Platform-Tailored Rich Social Sharing, OpenGraph, oEmbed & Farcaster Frame Suite:**
  - Added 5 high-resolution (`1200x630` `16:9`) rich share card assets in `public/assets/og/` anchored on the official `HIGGS GLOBAL` filigree medallion seal and 3D purple `#8A2BE2` + cyan `#00FFFF` matrix lattice:
    1. **Concept 1 (`concept-1-sovereign-hero.jpg`):** Root homepage & brand shares on X/Twitter, Facebook, and general links.
    2. **Concept 2 (`concept-2-boson-quote.jpg`):** Holographic Boson post quotes, `@quarky` replies, and `@handle.xch` profiles on Discord, Telegram, Slack, and Bluesky.
    3. **Concept 3 (`concept-3-particle-editorial.jpg`):** Editorial Particle articles and Group DAO proposals on LinkedIn, Reddit, Substack, and Hacker News.
    4. **Concept 4 (`concept-4-messenger-compact.jpg`):** Center-safe `1:1` medallion card for mobile chat bubbles (iMessage/`Applebot`, WhatsApp, Signal, SMS).
    5. **Concept 5 (`concept-5-arena-action.jpg`):** Interactive Web3 Action Frame (`fc:frame="vNext"`) for P2P Gaming Arena duels and zero-escrow `.offer` swaps.
  - Added crawler-aware server-rendered share gateway (`GET /s/:tab/:slug`), Nginx root crawler proxy (`@social_crawler`), `oEmbed 1.0` JSON endpoint (`GET /api/oembed`), dynamic `1200x630` SVG card generator (`GET /api/og/card.svg`), multi-host auto-detection (`higgs.global` & `dapp.higgs.global`), and accessible `ShareLinkButton` controls.

## [2.1.0] - 2026-11-13

### Added
- **Chia P2P Gaming Arena (`Chia-Network/chia-gaming` State Channels & Potato Protocol):**
  - Renamed primary sidebar navigation item from `Poker Arena` to **`Arena`** (`#arena`, retaining `#poker` route alias compatibility).
  - Added 2-of-2 BLS aggregate signature **Payment / State Channel** & **Potato Protocol** off-chain ledger (`chiaGamingService.js`), tracking instant 0-gas sequence transitions, live channel XCH splits, cooperative 2-of-2 settlement closes, and Chialisp **Referee Coin** dispute unrolls (`32-block` timeout window).
  - Added 5 playable peer-to-peer Chia state-channel games in `ChiaGamingArena.jsx`:
    1. **California Poker (`CalPoker`):** Official `chia-gaming` 16-card face-up simultaneous 4-card commit-reveal swap with 5-of-8 hand evaluator.
    2. **Merkle Naval Battleship:** Zero-knowledge 8x8 salted Fleet Merkle Root commitment combat with 2D arrow-key roving spatial navigation.
    3. **Cryptographic War:** Dual-entropy commit-reveal card duel with automatic 3-card burn `WAR!` tie escalations.
    4. **Space Poker (Heads-Up Hold'em):** Fast two-player Texas Hold'em cash sessions wired into the state-channel balance ledger.
    5. **Krunk Word Duel:** Official `chia-gaming` paired 5-letter salted dictionary cipher duel.

## [2.0.0] - 2026-11-13

### Added
- **Full Web2-to-Web3 Sovereign Social Feature Parity (`web2ParityService.js` & `QuantumPokerArena.jsx`):**
  - **Give Mass (`giveBosonMass`):** Peer-to-peer XCH / mojo micro-tipping (`1` to `10^12` mojos) directly on Boson feed particles with atomic `.offer` settlement.
  - **Sovereign Profile Custom Fields & Creator `.offer` Subscriptions:** Arbitrary DataLayer key-value profile fields (`normalizeProfileCustomFields`) and non-custodial creator subscription tiers (`createSubscriptionTierOffer`) with zero platform take-rate.
  - **CHIP-0007 NFT Collections, `.offer` Auction Bids & Cryptographic Burn:** Sovereign collection manifests (`createNftCollectionManifest`), escrowless `.offer` auction bidding (`createNftAuctionBidOffer`), and verifiable burn sink provenance (`createNftBurnProof`, `0xdead...dead`).
  - **Multi-Wallet Registry & P2P Mirror Bounties:** Multi-wallet DID/XCH address linking (`registerLinkedWallet`, `removeLinkedWallet`) and P2P DataLayer mirror node bounty manifests + clean unsubscribe (`createMirrorBountyManifest`, `unsubscribeMirrorStore`).
  - **Quantum Hold'em Arena (`QuantumPokerArena.jsx`):** Provably fair SHA-256 commit-reveal Texas Hold'em arena with non-custodial XCH `.offer` buy-in channels.
- **`dbrain.to v3.0.2` Sovereign Agent Memory Integration (`dbrainService.js`, `quarkyFactCheckService.js`):**
  - Integrated `@dbrain/core` + `@dbrain/harness` `v3.0.2` HTTP/MCP client (`recallMemories`, `rememberCapsule`, `diffBrains`, `getRoyaltyStream`, `probeLshSuite`, `executeHarnessTool`).
  - Automatic `dbrain_recall` context injection and `dbrain_remember` verified-claim archiving for `@quarky` and `Higgs Aegis` agents, plus SSRF-guarded `/api/dbrain/*` gateway routes in `server/server.js`.
- **`cbrain.to v3.0.2` & `liquidi.sh v3.0.2` Cognitive & Royalty Ecosystem Integration (`cognitiveEcosystemService.js`):**
  - **`cbrain.to`:** `Cerebreal` 5-Layer Cortical Dissector (`L0` Sensory -> `L4` Executive) and `Sentinel-Prime` (`#00e676`) `O(log2 N)` Merkle `bisect` + `revert` quarantine against poisoned context capsules.
  - **`liquidi.sh`:** Sovereign `.dig` Capsule Orderbook, `6000 / 2500 / 1000 / 500 bps` recursive citation-DAG royalty waterfall calculator, `SHI-ANTI-SHILL` deterministic sybil/shill filter, and `$DIG` Ring-0 Antibody Staking Sanctuary.
- **`chia-dao-v1` (`CHIP-dcarrith-chia-dao-standard`, Rue `v0.11.0`) Complete 12-Puzzle Group Governance (`rueDaoService.js`, `RueGroupDaoPanel.jsx`):**
  - Integrated all 12 Chia DAO puzzles across Core Singleton, Voting (`proposal_yes_no`, `proposal_election`), Treasury Timelock (`proposal_spend`, `proposal_upgrade`, `proposal_mint_did`, `treasury_recovery`), and Dynamic Governance Parameters (`proposal_update_thresholds`, `proposal_toggle_minting`).
  - Enforces anti-flash-loan vote coin locking, linear quorum + supermajority bps evaluation, mandatory timelock delay, and `CREATE_COIN_ANNOUNCEMENT` (`60`) / `ASSERT_PUZZLE_ANNOUNCEMENT` (`63`) treasury spend verification.
- **`higgs-dapp-deployer` DevSecOps & Kubernetes Release Skill (`.agent/skills/higgs-dapp-deployer/`):**
  - Canonical SemVer 2.0.0 lockstep verifier (`VERSION` + `scripts/version.mjs`), ESLint static analysis reporter, Vitest V8 coverage reporter, hardened multi-stage Alpine container (`apk upgrade --no-cache`, runtime `npm` stripped, `/reports/*` `403 Forbidden`), Trivy/Grype CVE scanner + remediation playbook generator, in-cluster Nuclei vulnerability scanner, and zero-downtime `kind` Kubernetes rollout automation.

## [1.0.0] - 2026-08-05

### Added
- Initial sovereign Web3 HIGGS dApp (`higgs-boson-dapp`) with Chia DataLayer DIG gateway (`server/server.js`), Boson/Fermion social feed, `@quarky` + ComfyUI inference proxies, CHIP-0054 `xchandles`, and `did:julia` (`not.bot`) Proof-of-Humanity verification.
