# JM-PLATFORM-PURSUIT-R1 — Terrain-first mathematical pursuit
Date: 2026-12-08. Owner feedback following AUTO-11A. Design contract draft, not implemented or certified.
Reference: 9d8b902c5d6808ce3c8d455bc733155ca30b6abf. Preserve existing main and AUTO-11A.

## Owner direction
- Visible platform numbers are permanent; no flicker, replacement or late reveal during a jump.
- Camera must pan smoothly on off-center landings rather than jump.
- Prioritize platform and jumping puzzles over ghost-like roaming characters.
- Moving supports travel horizontally, vertically, circularly or in figure-eight paths; timing entry and exit is a meaningful part of the puzzle. Obstacles can push Zyrx off a moving support if the player waits too long.
- Ordinary misses primarily cost altitude, with lower supports catching Zyrx. Plasma catching the character causes actual destruction. The continually approaching front is the avalanche-pursuit analogy.
- Flow enriches music and effects, not travel speed.

## Verified source findings
Renderer.ts: pendingBranch hides future rows; PresentationTrack.labelAlpha can dissolve solved labels. GameEngine.handleLanding and MathChallengeEngine.regenerateAfterCommit replace speculative rows after divergent SUM_TO commitments. RouteChallenge already supports two expressions converging to the same value; nextStateForOption can make those routes diverge in future operand.
GameEngine.frameDecision directly writes camera coordinates; update also assigns horizontal row positions. Camera.update uses interpolation, but is not sole authority.
AdventureRules.advance moves only upcoming unlocked platforms; onLand locks support. Collapse currently calls triggerDeath('void'), then recovery reconstructs the previous support. Arithmetic timeout also calls triggerDeath('void','timer'). Hunters currently contribute contact failures and fluency-dependent timing.
ThreatAwareness computes stationary physical urgency from Plasma and support lifetime; airborne plasma response needs further work.

## Proposed successor constraints (engineering decisions pending owner visual acceptance)
1. Immutable published platform manifest: stable instance ID, numeral/expression, row and lane, math option binding. Generate offscreen; publish only when complete; no replacement inside visible lookahead. Preserve solved labels in recoverable terrain. Motion can change location, not label. First implementation uses convergent mathematical routes (existing two-choice expressions converge), leaving divergent experimental mode protected; divergent future routes require pre-authored separate visible branches with immutable IDs.
2. Camera target computed from actual support, current player and visible actionable row; predictive flight framing, dead zone, bounded smoothing both axes, no routine post-landing snap. Camera is presentation only; rendered projection and hit testing agree. Preserve reference camera in legacy mode.
3. Platform motion descriptors and a deterministic clock: stationary, horizontal shuttle, vertical elevator, circular orbit, figure-eight, pivot/tilt, temporary and breakaway. Standing player inherits support displacement. Geometric collision and safe-window prediction use the same trajectories. Convey direction, phase and exit opportunity through environmental cues.
4. Terrain obstacles: ledge/sweeper can dislodge passenger at a physically readable point. No invisible timing traps, no unannounced displacement, no enemies required. Hunters remain available in legacy experiments but disabled in terrain-first successor. No timing geometry discloses the correct answer.
5. Gravity-based falls: swept downward intersection with eligible supports, physically catch on lower platforms; do not rewind world clock or Plasma. Separate physical row from mathematical progress and reward ledger. Re-enter the mathematical checkpoint associated with landing support, retain original published options, replay verified math without double award. Wrong answer remains distinct from mistimed correct answer. No arbitrary life/energy loss for ordinary fall. No free teleport, automatic reset or free Plasma shield after ordinary fall. Exact fall depth and whether recovery requires re-solving previously verified rows are tunable design choices.
6. Plasma: same authoritative collision and visible crest; contact remains destructive, with choreography and post-death recovery separately specified. True physical gap/time, warning cues, reflection, heat, body behavior, audio. Distinguish support urgency from Plasma urgency; no early answer-specific hint. Do not modify existing accepted Plasma contract outside experimental mode.
7. Arithmetic timer: existing mode retained. In terrain-first mode timer expiry should not independently kill the player; timing pressure is physical. Flow affects stem mix, resonance, trail, illumination and celebration only, never movement speed, support trajectory, front speed or jump windows.
8. Qualification: immutable ID/label snapshots under wrong/correct landings, camera continuity and touch projection, moving support carriage, swept collisions, reachable safe windows with reasonable solve allowance, no reward duplication after falls, continuous front advancement, deterministic replay, iPhone and Android actual-device acceptance.

## Roadmap
PP-01 immutable visible platform contract and convergent generation
PP-02 predictive single camera authority
PP-03 deterministic trajectory library
PP-04 moving support carriage and jump intercept
PP-05 terrain-only variant, no roamers
PP-06 physical push-off and edge release
PP-07 gravity fall/catch physics
PP-08 mathematical checkpoint/re-entry/reward integrity
PP-09 timing window generator and fairness validation
PP-10 readable platform motion/deadline cues
PP-11 continuous ascent and terrain composition
PP-12 Plasma material and physical front rendering
PP-13 Plasma character reaction and destruction choreography
PP-14 Flow audiovisual-only authority and timer redesign
PP-15 platform/Plasma authoring and comparative lab
PP-16 regression, endurance, device qualification
PP-17 educational difficulty and commercial review

No production promotion, runtime edits or new deployment are part of this design-only branch.
