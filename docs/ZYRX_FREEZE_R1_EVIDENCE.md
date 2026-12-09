# ZYRX Frozen Product R1 — Qualification record
Date: 2026-12-08. Source checkpoint: 61becec7fdedaa9c8509707151fd31db17e3f639. Frozen source branch: sot/zyrx-frozen-r1-2026-12-08 (verified at exact SHA). This qualification record is committed after deployment on the maintenance branch, not a different runtime. No production promotion.
## Build evidence
Vercel deployment dpl_tdHsWASUrXuihM5RKxDDp5UUz8yz, https://jumpmath-auto01-owner-preview-ghgm3q946-paulanerjs-projects.vercel.app/, READY, preview target null; metadata githubCommitSha matches exact frozen source. Build command: npm run lint && npm test && npm run test:behavioral-freeze && npm run build. Install log: bun install --frozen-lockfile, Bun 1.4.4 (38afee6c8). Build completed in 1m, Vite build in 2.50s.
Actual observed output:
- PASS ZYRX maintenance: 142 invariant checks, 2938 additional deterministic ticks; four refresh rates, immutable topology, isolated snapshots and zero hidden-time catch-up.
- PASS decision pressure: 32 completed routes, 16 wrong-answer returns, 16 actual sweeper releases, 16 swept lower catches/retries, 44096 fixed ticks, 276 non-mutating renders; equal answer windows, no reward duplication.
- PASS transportation: 48 complete levels, 48 full carrier journeys, 96 wrong-answer returns, 72 closed-dock rejections, 16 missed-dock recovery cycles, 100848 fixed ticks, 185 non-mutating renders; immutable labels, exact rider attachment, no bypass or duplicate math.
- MUTATION GATE SUMMARY: 10/10 Mutations Rejected (10 passed verification).
- [ORACLE VERIFICATION PASSED] 100% Behavioral parity confirmed against golden baseline.
Source compare AUTO-16 → frozen source: 12 commits ahead, zero behind, 12 changed files. Golden manifest, bun.lock, package.json, MathChallengeEngine.ts, GameEngine.ts, Renderer.ts, AdventureRules.ts and main.tsx confirmed byte-identical via Git blob SHAs. No core math engine edits.
## Reproducibility / rollback
- Frozen source exact SHA above; source branch retained without further edits by policy (remote branch protection not independently configured).
- AUTO-16 rollback dcf8f4c791f72750a95c588f0949fcb174cf5e47; sot/zyrx-pre-maintenance-auto16-2026-12-08; deployment dpl_niC16mP6c4AYD5HPdrN5mmZbu4Vr.
- Main 7ca5f3ae755feb060b52863bc5c2969126f99ce6; accepted AUTO-12 8eea883d9ef54f53f7b74ae50eefaef984f90464. Verified unchanged.
## Status
Automated source freeze qualified. Physical iPhone/Android/tablet, native browser interaction, audio/memory/frame-time and pixel qualification not executed in this batch. Dependency advisory and license review, comprehensive repo-wide strict typing/line audit and full production acceptance outstanding. Full feature integration remains out of scope. No future concept is authorized by the freeze. Review routes documented in docs/ZYRX_FROZEN_PRODUCT_R1.md. Owner to decide next chat and project branch after review.
