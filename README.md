# ZYRX / JumpMath: Path of the Numerix

Educational mathematical platform adventure. Solve arithmetic by choosing platforms, build fluency and navigate a living geometric world.

## Current authority

Read [Frozen Product Definition R1](docs/ZYRX_FROZEN_PRODUCT_R1.md), [maintenance report](docs/ZYRX_MAINTENANCE_R1.md) and [CURRENT_PROJECT_STATE.json](CURRENT_PROJECT_STATE.json). The preserved AUTO-16 checkpoint is the rollback authority; the maintenance preview is separate from production. Mathematical Universe concepts are not part of this runtime.

The main campaign contains 30 level schemas across six realms. It uses SUM_TO, SKIP_COUNT, MULTIPLY and DIFFERENCE. Experimental terrain/gravity and isolated transportation review routes are explicitly distinguished in the product definition. No production promotion is implied.

## Reproduce

The repository has a tracked Bun lockfile. Use the matching toolchain (Vercel Node 26.x at freeze audit), not an unpinned npm install.

```sh
bun install --frozen-lockfile
npm run dev
```

Open http://localhost:3000. Review URL paths are documented in the frozen product definition. To qualify an exact checkout:

```sh
npm run lint
npm test
npm run test:behavioral-freeze
npm run build
```

Do not regenerate golden traces to suppress regressions. Tests are local project scripts, not proof of physical-device acceptance. See the maintenance report for limitations.

## Architecture

React shell, Canvas rendering, shared mathematical challenge engine, fixed simulation clock and shared hit geometry. Main GameEngine owns campaign gameplay. The transport review uses a separate graph-based session with shared math engine and no campaign writes. Keep the product scope frozen until the owner authorizes a new direction.
