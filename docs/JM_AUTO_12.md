# JM-AUTO-12 — The Living Terrain R1

Design parent ccf4947a0b8cd019d338de9308c17ff5ec1a0228; playable parent 9d8b902c5d6808ce3c8d455bc733155ca30b6abf (AUTO-11A). Opt-in review variant adventure=7. Existing production and adventure=6 unchanged.

- PP-01: initialize the full finite level before play, disable divergent next operand, skip row regeneration and append at landings, retain published platforms for the level and force label opacity to 1. No new math mode.
- PP-02: terrain-only exponential, rate-bounded camera pan based on actual current support and destination row; no stationary direct coordinate assignment and no routine death-recovery snap. Initial level setup remains an intentional reposition. World projection remains shared with hit testing.
- PP-03: deterministic stable/horizontal/vertical/circular/figure-eight motion from row and lane, independent of correctness and Flow; provisional amplitudes and periods.
- PP-04: continue moving all published platforms, update selected destination through flight and identify the carrier from the committed locked landing; transport stationary character and return wrong jumps to moving carrier. Existing jump physics is retained. No obstruction, edge release, swept falling/catching or mathematically restored lower checkpoints yet.
- PP-05: hunter and route-gem encounters disabled for terrain mode. Fragile support expiry disabled until physical fall implementation. Existing Plasma pursues normally; arithmetic timeout is clamped at zero without death in terrain mode. Other timer/HUD/hint/audio behavior and existing power UI have not been redesigned (PP-14).
- Existing anchored continuation route can be used; new terrain composition (PP-11) and new Plasma rendering/reactions (PP-12/13) are future work.
- Regression suite covers every existing level with distant Plasma for isolated arithmetic/motion, wrong answer returns, both convergent branch choices, bounded camera, deterministic trajectory samples and a separate naturally advancing Plasma/timeout fixture. No claim of fair timing windows, real-device testing, artistic acceptance or full commercial qualification.
- PP-06 through PP-17 remain open. The next work must introduce physically meaningful exit windows and safe falls, then validate timing fairness before expanding art and commercial release.

Preview route: /?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=7&connected=2&scene=lantern
