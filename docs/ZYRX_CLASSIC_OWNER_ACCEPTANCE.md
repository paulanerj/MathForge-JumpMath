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

## Successor review
Record the exact candidate SHA and deployment ID before testing. RC1 is retained; do not apply its result to a successor unless executable identity and affected behavior are reconciled. IMPROVE remains open, SKIP is not PASS. Approval does not authorize production promotion.
