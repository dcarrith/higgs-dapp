# HIGGS.GLOBAL Site Vision & Stitch Loop Roadmap

## 1. Vision
Sovereign P2P Web3 social network, scientific publishing hub, zero-escrow `.offer` marketplace, and 2-of-2 Chia state-channel gaming arena built on Chia DataLayer & DIG.

## 2. Stitch Project
- **Project ID:** `10215495632654914415` (`Higgs Boson Project`)

## 3. Responsive Architecture Constraint
- Center content column sits between fixed sidebars (`md:pl-64 xl:pr-80`), meaning medium viewports (`768px`–`1280px`) give components **`528px`–`760px`** of inline width. All dense headers must use CSS `@container` queries and dedicated badge rows so titles, pills, and action toolbars never collide or orphan-wrap.

## 4. Sitemap
- [x] `home` — Sovereign Protocol Hero
- [x] `feed` — Boson Stream & `@quarky` Neural Replies
- [x] `fermions` — Long-form Particle Publications
- [x] `market` — Escrowless `.offer` NFT & CAT Vault
- [x] `arena-header-medium` — Chia P2P Gaming Arena Header & State-Channel Telemetry (Medium-Screen Wrapping Fix — Stitch Screen `c165685c0411427ca79e4655f84f24a1`)

## 5. Roadmap
1. Evaluate and refine `arena-header-medium` (`ChiaGamingArena.jsx` top hero & live state-channel telemetry card) for `528px`–`768px` medium container widths.
2. Evaluate `market-offer-inspector` compact card layout for medium screens.

## 6. Creative Freedom
- Compact bento telemetry tiles for Channel Coin, Referee Puzzle, State Sequence, and Potato Holder on medium screens.
