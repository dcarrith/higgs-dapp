---
name: higgs.global
description: Spatial quantum-matrix dark interface combining deep cosmic abyssal backdrops with translucent holographic glassmorphism, Cherenkov cyan telemetry, and superposition electric violet fields.
colors:
  abyssal-void: "#050520"
  obsidian-glass: "#0D0E18"
  cherenkov-cyan: "#00FFFF"
  superposition-violet: "#8A2BE2"
  consensus-emerald: "#10B981"
  dispute-amber: "#F59E0B"
  photon-white: "#FFFFFF"
  ionized-slate: "#94A3B8"
---

# Design System: Higgs Boson Project (`HIGGS.GLOBAL`)
**Project ID:** `10215495632654914415`

## 1. Visual Theme & Atmosphere
Spatial, weightless quantum-matrix dark interface combining deep cosmic abyssal backdrops with translucent holographic glassmorphism panels, crisp neon cyan telemetry accents, and electric royal violet secondary energy fields. Dense scientific protocol metadata (Merkle roots, state-channel sequence counters, Referee dispute windows) stays calm and scannable through clear vertical tiering rather than cramped single-line horizontal rows.

## 2. Color Palette & Roles
* **Abyssal Matrix Void (`#050520`):** Primary full-bleed background canvas behind the 3D Quantum Lattice wireframe.
* **Obsidian Glass Surface (`#0D0E18` at 75% opacity):** Primary holographic card and header container fill with subtle backdrop blur.
* **Quantum Cherenkov Cyan (`#00FFFF`):** Primary interactive accent for active tabs, state-channel progress fills, primary borders, and protocol badges.
* **Superposition Electric Violet (`#8A2BE2`):** Secondary accent for Potato Protocol badges, opponent channel balances, and gradient CTAs.
* **Consensus Emerald (`#10B981`):** Live 2-of-2 state-channel active indicators and verified liveness pills.
* **Dispute Amber (`#F59E0B`):** Potato turn-holder indicator and Referee unroll action controls.
* **Crisp Photon White (`#FFFFFF`):** Primary display titles and active numeric counters.
* ** ionized Slate (`#D0D0D0` / `#94A3B8`):** Body descriptions and secondary key-value labels.

## 3. Typography Rules
* **Headings (`Hanken Grotesk` / Sans, 700–800 weight, `-0.02em` tracking):** Balanced multi-word titles (`text-wrap: balance`) that never collide with inline pill strips on medium widths.
* **Body Copy (`Hanken Grotesk` / Sans, 400 weight, `14px`, `1.5` line-height):** Concise 2-line protocol summaries (`text-wrap: pretty`) constrained to readable measure (`max-w-2xl`).
* **Telemetry & Protocol Pills (`Space Mono` / `JetBrains Mono`, 500–700 weight, `10px`–`12px`):** Non-breaking (`whitespace-nowrap`) pill chips and tabular numeric XCH balances (`tabular-nums`).

## 4. Component Stylings
* **Buttons:** Generously rounded (`12px`, `rounded-xl`) action controls with `whitespace-nowrap` labels; primary CTA uses a `Cyan (#00FFFF)` to `Electric Violet (#8A2BE2)` gradient, while secondary actions use dark slate (`#0F172A`) with `1px` translucent cyan/violet strokes.
* **Cards/Containers:** Large sculpted corners (`16px`–`24px`), `1px` translucent cyan border (`rgba(0, 255, 255, 0.28)`), and diffused cyan/violet outer glow.
* **Telemetry Strips:** Structured 2-tier sub-cards (`#000000` at 50% opacity) using CSS Grid / Container Queries so key-value chips and balance bars never orphan-wrap on medium (`528px`–`768px`) containers.

## 5. Layout Principles
* **Container-Aware Breakpoints (`@container`):** Because desktop views flank the center column with a fixed `256px` left nav sidebar and an optional `320px` right diagnostics sidebar, medium viewports (`768px`–`1280px`) leave `528px`–`760px` of content width. Headers stack title + badge strip + full-width action toolbar cleanly until the **component container itself** exceeds `720px` (`@[720px]:flex-row`).
* **Dedicated Eyebrow / Pill Row:** Protocol badges (`2-of-2 State Channels`, `Potato Protocol`, `32-Block Referee`) sit in their own dedicated flex-wrap row with `whitespace-nowrap` on each pill — never sharing the same inline line box as the `<h1>` title.

## 6. Design System Notes for Stitch Generation
- **Platform:** Web dApp, Container-Responsive (Medium / Tablet `768px` content column priority)
- **Theme:** Dark Quantum Holographic Glassmorphism
- **Background:** Abyssal Matrix Void (`#050520`) with Obsidian Glass cards (`#0D0E18`)
- **Primary Accent:** Quantum Cherenkov Cyan (`#00FFFF`) for borders, active indicators, and player balance bar
- **Secondary Accent:** Superposition Electric Violet (`#8A2BE2`) for Potato Protocol pills, opponent balance, and gradient CTA
- **Status Colors:** Consensus Emerald (`#10B981`) for `ACTIVE_OFFCHAIN`, Dispute Amber (`#F59E0B`) for Potato holder & Referee Unroll
- **Typography:** Bold geometric sans (`Hanken Grotesk`) for headings with balanced wrapping; crisp monospace (`Space Mono`) with `whitespace-nowrap` for all protocol pills and XCH telemetry
