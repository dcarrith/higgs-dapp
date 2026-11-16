---
page: market-offer-inspector
---
A medium-screen (`640px`–`768px` container-responsive) Chia `.offer` On-Chain Liveness & CAT2 Asset-ID Inspector card for the Escrowless Marketplace.

**DESIGN SYSTEM (REQUIRED):**
- Platform: Web dApp, Container-Responsive (`528px`–`768px` content column between sidebars)
- Theme: Dark Quantum Holographic Glassmorphism
- Background: Abyssal Matrix Void (`#050520`) with Obsidian Glass container (`#0D0E18`) and `1px` Cyan border (`#00FFFF` at 30% opacity)
- Primary Accent: Quantum Cherenkov Cyan (`#00FFFF`) for verified `.offer` borders and dynamic fee telemetry
- Secondary Accent: Superposition Electric Violet (`#8A2BE2`) for maker provenance & QR offline acceptance card
- Status Accents: Consensus Emerald (`#10B981`) for `LIVE` unspent maker coins; Rose Alert (`#F43F5E`) for `STALE_OR_TAKEN`, `EXPIRED`, or counterfeit CAT2 TAIL warnings
- Typography: Bold geometric sans (`Hanken Grotesk`) for headings (`text-wrap: balance`); `Space Mono` (`11px`, `whitespace-nowrap`) for coin hashes, CLVM cost (`721.4M`), and XCH figures

**Page Structure:**
1. **Top Status & Source Strip:** `LIVE` / `STALE_OR_TAKEN` badge + gateway provenance (`chia_rpc` vs `coinset_readonly_fallback`).
2. **3-Tile Bento Verification Grid:** Maker Coin Liveness (`spent_block_index == 0`), CAT2 TAIL Asset-ID Check, and Dynamic CLVM Cost Fee Quote (`721.4M` cost).
3. **Offline QR & Atomic Swap Action Row:** Scannable `.offer` QR card alongside `Download .offer` and `Accept Atomic Swap` buttons.
