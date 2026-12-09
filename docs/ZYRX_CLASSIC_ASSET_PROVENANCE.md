# ZYRX Classic — asset and notice disposition

RC1 source: a85a1a42f537aa6bc62fd3986f685f64d904ed26. Inventory is evidence, not legal clearance. Keep every existing image, sound, character and font unchanged.

| Group | Source evidence | Origin / disposition |
|---|---|---|
| Tidal, Canopy, Observatory | scripts/generate-authored-scenes.py; docs/JM_AUTO_06.md | Deterministic Pillow-authored five-layer scenes; embedded PNGs. Project reports original artwork; ownership and commercial redistribution confirmation pending. |
| Aurora Archive | scripts/generate-archive-scene.py; src/composer/scenes/ArchiveScene.ts | Deterministic original procedural layers; owner rights confirmation pending. |
| Lantern Gates | tools/create-lantern-scene.py; docs/JM_AUTO_09.md | Original authored vectors converted to embedded PNGs using CairoSVG/Pillow; owner rights confirmation pending. |
| Sanctuary | src/composer/SanctuaryScene.ts; docs/JM_AUTO_05.md | Project-authored provisional raster/procedural package; original source and rights confirmation pending. |
| Character, platforms, effects, realm geometry | src/engine/CharacterPainter.ts, src/visual/, src/composer/ | Procedural Canvas/source art; preserve existing character. Source ownership and redistribution confirmation pending. |
| Game audio | src/audio/SoundEngine.ts, soundLanguage.ts and soundManifest.ts | Synthesized Web Audio, no recorded soundtrack represented as supplied. Source ownership confirmation pending. |
| Recorded stems and imported custom layers | src/audio/StemTransport.ts; src/composer/LayerAssets.ts | User-local imports, not bundled; rights belong to the supplied assets and must be verified before redistribution. |
| Orbitron | index.html; https://github.com/google/fonts/blob/main/ofl/orbitron/OFL.txt | External Google Fonts CSS request; SIL OFL 1.1, reserved name Orbitron. No font binary newly redistributed. Existing network behavior retained. |
| System fonts | Canvas/CSS platform defaults | OS-provided, no font binary bundled by this project. |
| React, React DOM, scheduler | installed package notice texts | Collect exact version notices and ship THIRD_PARTY_NOTICES.txt with dist; confirm manifest. |
| Build-only dependencies | existing license collector plus build-only-notice-gaps.json | Not distributed in dist. Six known RC1 root-notice gaps (platform esbuild x2, platform lzma, platform Rollup x2, saxes). Upstream license/notice evidence still needed before distributing tooling. |
| Historical archives and example imports | forensics/, examples/, artifacts/current-build/ | Source archive preservation only; not part of Vite game dist. Do not assume archive contents are commercially redistributable. |

The automated inventory records tracked media paths, hashes of actual embedded payloads, procedural source hashes and external literal references. Literal URLs are not automatically network requests. Review the results against the actual dist manifest. No blanket declaration of asset ownership, license compliance, or permission to publish. Owner confirmation and any missing provenance must be resolved before final freeze/publication.
