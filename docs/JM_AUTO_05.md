# JM-AUTO-05 — The Living World Experience R1
Parent: AUTO-04 55339f59ddf6048c2ec9506068576168740d1ac6; tree 2ced21aa16b65c94c663871ed21b28686a013cb7. Original production and frozen reference unchanged. Candidate only.

## Implementation ledger
- DESIGN-01/02: remove moving-platform seams; modern skin's integrated system-font numerals with outline (legacy option retained); compact objective uses collision-aware presentation position and is drawn behind terrain. Split supports retain visible inset. No hit geometry change.
- CHAR-14/15, STUDIO-02: six independent five-key curves for launch head/waist, landing head/waist and pressure eyes/mouth. Existing four reaction clips and scrubbing retained. Presentation-only, not a separate physically delayed launch; no arbitrary skeleton editor.
- WORLD-08/09: original 2D Sanctuary package with five raster layers, three restoration thresholds, editable in scene studio. Progressive reveal is per-level; existing restored-world beacons remain. The artwork is a provisional authored design, not final commissioned art.
- WORLD-10: upward completion veil for connected review transitions. Levels still load independently; not seamless geometry or continuous physical wave across levels.
- WORLD-11: normal campaign save gains normalized, unique restored-level IDs. Cleared sectors migrate to restoration. Experimental/review remains nonpersistent; no unlock bypass. Styled Journey uses same campaign saves.
- ADV-14: Expedition variant (review-only adventure=4) adds a periodic bonus energy gem phase identical across candidate routes. Choose whether to time a jump for bonus versus pursue fast math. Not a branching spatial route with multiple correct answers.
- ADV-15/17: hunter pupils follow player, bonus energy halo; preserve authoritative collision, same bonus visibility on all options. Additional creature behavior and final inventory art not complete.
- ADV-16: Expedition forecasts crest position conservatively during wait and flight in addition to hunter safety. Existing variants unchanged. 60 full seeded runs with physical wave active; not exhaustive fairness proof or player balancing.
- STUDIO-01: independent scene undo/redo, bounded history, named browser presets; full scene import/export preserved.
- STUDIO-03/MUSIC-04: one selected real preview drives local recorded stem audition, shared scheduled Web Audio start/loop offset, independent gain roles, loop-duration matching and drift correction. No bundled recorded music, no production recorded playback integration; physical listening and browser audio lifecycle qualification pending.
- PERF-03: no draw on zero-tick comparison RAF; direct comparison of same authoritative snapshot fields, no eager history recreation, changed-only visual installation. Initial paired Chromium timings show no sustained gain; profiling remains open.
- UX-01: saved styled Journey and experimental Expedition links separated; existing campaign and legacy modes preserved. Experimental review not a final commercial mode selection design.
- UX-02: optional real first-level contextual coach; disappears after 3 correct landings; no answer reveal. Further onboarding content and device testing pending.
- QUAL-03: standard runner includes new AUTO-05 runtime test; actual Chromium core tests and release receipt. Full hosted React E2E and physical acceptance not asserted.

## Routes
- `?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=4&connected=1&scene=sanctuary`: Expedition.
- `?experience=journey&scene=sanctuary`: saved campaign using modern treatment.
- `?reviewMode=1&reviewUnlock=1&worldPreset=lattice&level=f1_sum10&tutorial=1&scene=sanctuary`: first jump practice.
- `?composer=1`: World Composer R5, scene -> Illustrated sanctuary, motionTracks -> isolated multi-channel curves, music -> recorded audition.
