# ZYRX Classic owner acceptance — release candidate
Use the exact READY candidate named in ZYRX_CLASSIC_CLOSURE.md and record its commit. Do not mix builds. This is a qualification procedure, not a passed test record.
## Record
Device and model; OS version; browser and version; portrait/landscape; build SHA; date; PASS / FAIL / SKIP; observations. SKIP is not PASS.
## Physical mobile qualification
Run separately on actual iPhone Safari and Android tablet browser. Desktop is an additional reference. Use normal touch, not injected events.
1. Main game: complete one level, make a wrong choice, recover, replay and continue. Check displayed equation, value, score and progress.
2. Gravity: use direct push test; observe warning, loss of support, fall, lower catch and retained earned progress.
3. Ravine safe profile: board, ride, disembark; let a safe dock pass and retry. No forced departure on safe profile.
4. Tower pressure profile, direct ride: miss decision, observe forced departure, lower catch, retry a subsequent boarding window, complete. Do not widen the timer for tests.
5. Rotate during a stable decision, then during travel. Verify geometry and tap alignment.
6. Background for 20–30 seconds, return; verify no hidden-time jump or duplicate math. Repeat with active audio.
7. Test real audio interruption (incoming call or OS audio session change), return to game, interact again. Record loss, duplication or delayed sound. Do not claim browser suspend/resume is equivalent.
8. Play repeated normal rounds for 10 minutes. Observe input latency, stutter, heat, visual readability and resource/recovery problems; subjective observation is not measured heap/FPS.
9. Compare preserved R1 and R4 and candidate presentation. Review actual R4 paired PNG archive: https://github.com/paulanerj/MathForge-JumpMath/actions/runs/48337513880/artifacts/16302775462 . Approve or reject each scenario group; do not accept an image merely because hashes match.
10. Confirm the existing product is what should be frozen, not the future Mathematical Universe concept. Explicitly authorize or withhold final owner freeze.
## Acceptance response
Build:
Device:
OS/browser:
1–10: PASS / FAIL / SKIP for each
Visual reference approval (material/original gravity/jade gravity/Plasma):
Observations:
Final freeze: APPROVE / WITHHOLD
## Governance
A failure remains open until diagnosed and requalified. Any change to runtime after approval requires regression requalification, version identity and new acceptance where affected. Do not promote production automatically.

## 2026-12-09 — iPhone Safari owner evaluation
Review reference: existing RC1 preview; exact final closure candidate not separately deployed. Owner explicitly states evaluation evidence, not automatic final release acceptance.
- Core: PASS mathematical correctness, jumping and movement, touch responsiveness; IMPROVE incorrect answer consequences, scoring and progression, difficulty progression, overall enjoyment.
- Character: IMPROVE appearance, facial expressions, emotional reactions, environmental awareness, movement personality; FAIL collapse and reformation (failure mechanism unspecified).
- Advanced: IMPROVE living terrain, gravity and falling, lower-platform recovery, horizontal transportation, vertical transportation, decision pressure.
- Art: PASS numeral readability; IMPROVE material quality, plasma effects, environmental beauty, lighting and illumination, animation quality, visual cohesion.
- Audio: IMPROVE background music, gameplay sound effects, musical responsiveness, audio balance, audio interruption recovery.
- Reliability: PASS overall smoothness, repeated gameplay, background and foreground recovery; SKIP screen orientation changes, progress retention; IMPROVE mobile interface ergonomics.
Totals: 7 PASS, 27 IMPROVE, 1 FAIL, 2 SKIP (37 criteria). Owner observation verbatim: “Overall, everything was an improvement, but still”. Potential new direction: Not yet specified. Final acceptance withheld; no gameplay changes authorized by this evaluation. Preserve exact technical baseline b80a97aacaf66172f1494cd013db7afcd9bce4d1. Server protection and rights confirmation remain outstanding.
