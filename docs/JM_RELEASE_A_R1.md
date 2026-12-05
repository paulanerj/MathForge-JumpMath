# JM-COM-MASTER-01 — Release A / R1 engineering candidate

Date: 2026-12-05. Status: implementation candidate, headless-qualified; NOT promoted.

## Preservation and provenance

Owner-confirmed runtime reference: `paulanerj/MathForge-JumpMath` commit `b9d6c6a28f50d2f93d9cb7b300a7339abce35fca`, deployment `dpl_JBMizYErTiHTya5FGAVfxjn7MjZ1` (https://math-forge-jump-math-di47h2b3q-paulanerjs-projects.vercel.app). Remote main `7ca5f3ae755feb060b52863bc5c2969126f99ce6` adds only the disabled automatic deployment setting. Preserve it. Local source recovered from GitHub ZIP with comment equal to October commit; source archive SHA256 `816c7dcbaa5707926da3ee18a4b39113c3e99c2f9c331a425189c93ffda5fc8d`. A locally reconstructed Git repository is not the original Git history. Never claim that its generated local SHA is the upstream commit. `project-state.json`, migration manifests and capture manifests are historical September artifacts; do not use them as the current project status. Golden manifest is protected; all 29 hashes still match.

## Implementation and gates

- JM-01: remote main and owner production preserved; local isolated candidate, deployment lock carried forward. Do not promote or enable automatic deployments. Remote publication/preview requires verified exact candidate.
- JM-02: 15/15 available headless suites passed on baseline; 16/16 on candidate including new Release A suite, 26/26 golden scenarios, 10/10 mutations rejected, 29/29 manifest entries. Executed via Node 22.16 + global TypeScript 5.8.3 ESM transpilation loader, not project-local tsx. Source modules typechecked without React. Full npm test, lint, Vite build and React/jsdom settings suite remain blocked by absent dependencies in this environment. The supplied Bun lock remains unchanged; install using `bun install --frozen-lockfile` on a networked build host, then run `npm run lint`, `npm test`, `npm run test:plasma`, `npm run test:behavioral-freeze`, `npm run build`. Do not regenerate goldens.
- JM-03: corrected persisted Plasma tuning on engine creation, normalized malformed progress/tuning, corrected high-score double count, guarded repeated completion continuation; Level Studio play now attaches pointer input. UI integration and storage/review flows require browser qualification.
- JM-04: shared PlatformShape primitives feed both renderer and hit geometry, including split lobes and label backing; object-fit contain coordinate inverse rejects letterbox; real input uses last rendered camera and shake. Existing main touch/click binding retained because it has an accepted activation contract; studio binds primary pointer gestures. Historical player-path test previously assumed stretched pixels; updated independently calculated forward projection and production inverse. No golden change.
- JM-05: live loop clamps stationary decision camera to fully fit actionable bodies, then prefers visible character/support. Flight and frozen probes untouched; world/Plasma coordinates not changed. CSS dynamic viewport height fallback. Current canvas is still 500x800 logical/backing pixels; DPR-aware backing, safe-area checks, arbitrary aspect ratios and full camera migration are NOT complete. If row does not fit, helper returns fits=false; no silent zoom.
- JM-06: 60Hz fixed-step production RAF with bounded elapsed time, zero hidden/frozen catch-up, frame counters now tick at 60Hz independent of refresh. The legacy direct update(dt) remains explicitly available for reference/probes; historical characterization does not certify real RAF. Candidate suite separately drives actual RAF at 30/60/90/120Hz with seeded math, correct/wrong and hitstop; matching selected domain states. Full deterministic input replay, independent cosmetic RNG streams, interpolation and broad runtime refactor are not complete. Math generation, recovery and Plasma physical equations unchanged.
- JM-07: RAF cleanup cancels id, guards against completion callback resurrection, removes visibility listener; SoundEngine disposal closes context, disconnects buses/bed, respects mute before initial graph; hidden tab suspend/resume best-effort. App unmount cleanup. Mock lifecycle qualified, physical iPhone autoplay/interruption and browser DOM settings tests pending. Full save migration and recovery not yet certified.
- JM-08: opt-in `?perf=1` shows FPS, frame P95, update/render P95, long frames, logs bounded sampled report to telemetry. Per-engine 300-sample ring. No hardware FPS or memory results claimed; actual iPhone/Android profiling and input-to-paint measurement still required.

## New executable test coverage

`tests/release_a_runtime_suite.ts`: actual mock RAF scheduled at 4 refresh rates; 30 levels x 8 rows = 240 edge selections and 720 fully contained actionable bodies; letterbox miss; calibration freeze/resume; repeated teardown; mute-before-init; profiler bound and opt-out; pointer cancellation; malformed save and tuning; high-score accounting. Included in normal suite runner. Mock rendering is not browser or device acceptance.

## Owner acceptance gates before production promotion

1. Clean dependency install, lint, complete suite including jsdom, build, unchanged golden hashes.
2. Preview deploy only, exact commit visible, production deployment remains October reference.
3. Phone: launch, tap all platform edge shapes, correct/wrong landing, steep diagonal levels, settings, restart, timer and Plasma recovery, background/foreground, review progression isolation. Test changed settings persist across new engine and reload.
4. Level Studio: edit/play switch, actual tap, cleanup, return.
5. Compare `?perf=1` against baseline on same device/seed; record FPS, frame p95, update/render costs, long frames, CPU/memory and latency. No production promotion until measured and owner accepted.

## Release B remains separate

Do not implement Adventure, new math modes, visual redesign, activated path, opaque Plasma or World Composer authoring in this batch. Retain Level Studio as the foundation. Continue with JM-09 only after Release A qualification or explicit parallel experimental authorization.
