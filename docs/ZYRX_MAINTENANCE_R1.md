# ZYRX Maintenance R1
Scope: preservation and narrowly targeted technical corrections. No new mechanics, art, campaign integration, or Mathematical Universe work.
## Findings / changes
M01 source authority: preserved exact AUTO-16 in separate branch; old main/accepted references unchanged; corrected CURRENT_PROJECT_STATE.json, product specification and README.
M02 immutable authored transport data: recursively freeze station positions, stations, arrays, carrier endpoints, carrier, graph and level. Strengthen validation for nonfinite/nonpositive timing, missing stations, dangling sources and duplicated/invalid lanes. Pressure timing and viewport constants centralized without changing existing values.
M03 simulation/diagnostics: copy nested flight origin and fall motion in snapshot; presentation checks earned option membership via constant-time set instead of scanning all attempts; authoritative score still MathChallengeEngine. Attempt history still grows over a long retry session; bounded telemetry/evidence storage needs an explicit retention policy, not silent truncation.
M04 picking: use existing shared resolvePlatformSelection (visible body wins over tolerance, stable tie break); primary-pointer guard on review routes. No changes to standard campaign selection.
M05 lifecycle: TransportFrameDriver wraps existing FixedStepClock, invalidates timestamp on suspend and hidden/resume, prevents elapsed catch-up, keeps .1s/6-tick bound; completed/lost review avoids continuous canvas repaint; resize observer and event/listener cleanup. RAF remains scheduled while mounted for lightweight redraw scheduling. Gravity course resets clock on hidden/paused and guards input during terminal settling; displays actual score/energy comparison, not prewritten result claim. No change to gravity math/physics.
M06 qualification: zyrx_maintenance_suite.ts verifies four refresh rates, immutable topology, invalid authoring rejection, snapshot ownership, decision-time derivation and no hidden-time catch-up. Original transport and pressure suites retained. Historical golden manifest untouched.
M07 dependencies: bun.lock tracked and direct resolutions inspected. README corrects old 17-level/4-sector and Node18 statements. No dependency upgrades during freeze. Frozen install requested for qualification preview. Dependency advisory and license scanning have not been performed; full strict-typing migration not attempted.
## Release controls
Run project-local lint, all authoritative suites, behavioral-freeze oracle and production build. Record exact Vercel deployment status and output; only then create maintenance SOT branch at verified SHA. Keep old AUTO-16 fallback. No production promotion or owner-acceptance claim. Source snapshot is not certification of physical mobile frame rates, accessibility, all browser UI paths, full collision or complete campaign integration.
## Remaining engineering debt (not new feature authorization)
- Full repo-wide line audit and strict TypeScript migration, reduce large GameEngine/Renderer/AdventureRules modules under golden protection.
- Shared transport/campaign contract and render identity (do not integrate as part of freeze).
- Browser lifecycle/viewport/touch/audio/native WebKit actual runs; physical iPhone/Android/tablet memory, endurance and frame-time measurements.
- Visual/pixel screenshot reference baselines and route-specific performance budgets.
- Dependency advisory/license checks, reproducible toolchain versions and independent clean checkout verification.
- Recovery course/pressure catch semantics and complete geometric collision only if explicitly authorized later.
- Complete handoff decision pending owner review; freeze both source and build evidence, no speculative feature work.
