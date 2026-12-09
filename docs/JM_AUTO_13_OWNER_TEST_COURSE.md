# AUTO-13 owner acceptance and direct-entry course
Owner report: 4 PASS (previous AUTO-12 behavior, obstruction readability, advance warning, device responsiveness), 7 SKIP (push-off, fall motion, falling camera, lower catches, mathematical recovery, timing, Plasma pressure), 0 FAIL.
Owner requested special levels with direct access to the features under test, without campaign progression. No assumption that skipped behaviors were accepted or rejected.
Gravity runtime parent 5d1a449772cab06b38bb22db495aedbf289f50b2 unchanged.
Test course source 82885bfbf5561bf695fa827a89378b3a233ea3f7; preview dpl_FtBT4sa4GLuwgwQ4sAeu6TUSRB46.
Route: /?reviewMode=1&gravityCourse=1&test=push (test IDs push, edge, deep, replay, escape, plasma).
Six deterministic real-engine fixtures, preplay real math landings, authored test geometry and controlled initial pursuit gap, no save or campaign writes. Normal gravity rules and rendering unchanged. Headless suite PASS: push row 3 to 2; edge 5 to 4; deep 3 to 1; replay 1 to 2 without duplicate score/energy, wrong replay independently rejected; escape 3 to 4; Plasma contact and recovery at row 0. Native browser and owner physical device testing outstanding.
The course starts paused and provides Run/Pause, Replay, Next, direct selector and sound; answer aids only for replay/escape. This qualification method should accompany future feature increments. Campaign catch coverage and natural-pressure qualification remain outstanding. This documentation commit follows the exact deployed code commit; no code changes.
