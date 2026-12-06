# JM-AUTO-02 — Expressive Numerix / Adventure foundations R1

Source: AUTO-01 `b1816ffff96760646da65d18c398b3f37ef4feaa`, verified archive tree `65d517cef32d3ae595c000c9ba35992a3edd042a`. Preserve October production `b9d6c6a28f50d2f93d9cb7b300a7339abce35fca` and AUTO-01 candidate. This is an isolated candidate, not a production promotion.

## Owner visual direction
- Preserve original jelly/blob silhouette, body glow, numerical zone, filament bulb and orbiting satellite; no limbs are required. The old and articulated renderers are still selectable.
- Expressive presets use the new blob rig. Concern begins at 60% time remaining (6s of 10), panic at 35% (3.5s), frantic at 20% (2s). Original gameplay mood thresholds (50%/20%), math timer, hints and physical Plasma authority stay unchanged. The new expression layer reads those states without writing gameplay.
- Independently shaped contour, eyes/pupils, blink, gaze, open mouth, panic intensity; authored launch/land/wrong/recover clips with delay/duration/amplitude/easing. These are bounded reusable event clips, not a complete arbitrary keyframe editor. Existing row dissolution, activated paths and opaque Plasma remain available. Committed platforms no longer receive the historical 0.2-alpha dimming when activated.

## Authoring
91 validated fields; additive v1 configuration migration defaults only newly introduced fields. Existing v1 patches remain valid. Four character reaction tracks, three independently selectable procedural scenery asset families with density/size/drift/tint, existing six parallax layers, and four UI palette/opacity settings. Distinct lattice geometry, frozen mountains/crystals, storm clouds/filaments. Asset registry is bounded procedural assets, not arbitrary image import. Editor retains A/B/C/D, history, JSON, external AI patch workflow. No external AI API.

## Responsive canvas
Explicit logical size 500x800; adaptive physical backing store from CSS containment and DPR capped at 2; projection and input both use logical size. Safe-area CSS and viewport-fit=cover. Actual mobile hardware qualification pending; logical aspect ratio intentionally retained.

## Adventure Lab
Opt-in query `?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=1`. Journey remains unchanged. A first deterministic encounter loop assigns breakaway (row 1 modulo 3), moving (row 2 modulo 3), and orbiter corridor (row 0 modulo 3). Breakaway support collapses after 5s of elapsed gameplay while stationary, triggering real death/recovery to last committed pose. Moving targets oscillate 12 logical pixels and lock on launch; only upcoming rows move. Orbiter crosses a two-row corridor and can interrupt in-flight movement before mathematical commitment; one energy per correct landing, three energy automatically shield one encounter. Markers on all next-row options prevent correctness leakage. No reward for wrong choices or repeated recovery; experimental review progress not saved. Sampled safe windows for the sole correct answer; suppress a hazard if initial sampling fails. This is a bounded lab ruleset, not full Adventure campaign, free-moving landing interception, finite lives or exhaustive fairness proof.

## Local verification
- AUTO-01 archive tree exactly matched remote prior tree.
- 29/29 reference manifest entries passed; no reference files regenerated.
- Nine completed headless suites including existing composer comparison and new auto02 suite; extended local test batch timed out before remaining characterization suites, so standard remote gates required.
- New suite passed stages, expression clip boundaries, v1 migration, invalid patches, logical/backing viewport math, 30 moving/locked landing checks, 30 sampled safe windows (zero suppressions), 30 breakaway recoveries, energy and collision/shield commitment tests.
- Actual offline Chromium Canvas/PointerEvent runtime harness passed four viewport/DPR combinations (390x844 DPR3, 320x640 DPR2, 844x390 DPR2, 1024x768 DPR1), two/four real engines, touch correct and wrong trigger, live skin changes, no page exceptions or observed divergence. Local HTTP navigation blocked by browser policy; offline injected source bundle only, not the full React App or hosted preview. Short virtual headless FPS low: ~13.7/21.0/14.4/8.2 respectively; not a device benchmark or performance pass. Remote full lint/npm regression/behavioral freeze/build required.

## Remaining gates
Remote build and standard test runner, actual full application browser and physical iPhone/Safari testing, full Adventure fairness over all seeds and encounters, authored asset import and arbitrary layer ordering, generalized keyframe editing, polished animations/creatures, full progression and resource design. Never promote without owner acceptance.
