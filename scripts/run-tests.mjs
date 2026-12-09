/**
 * Run every authoritative suite with the project-local esbuild and tsx.
 */
import { readFileSync } from 'fs';
import { spawnSync } from 'child_process';
import path from 'path';
import { ensureEsbuild, localPackage, root } from './project-toolchain.mjs';

let tsxEsbuild;
try {
  tsxEsbuild = JSON.parse(readFileSync(path.join(root, 'node_modules/tsx/node_modules/esbuild/package.json'), 'utf8'));
} catch {
  tsxEsbuild = localPackage('esbuild').pkg;
}
const esbuildBin = ensureEsbuild(tsxEsbuild.version);
const tsx = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const suites = [
  'tests/architecture_contract_suite.ts',
  'tests/challenge_trace_suite.ts',
  'tests/math_challenge_suite.ts',
  'tests/config_authority_suite.ts',
  'tests/player_path_suite.ts',
  'tests/torture_suite.ts',
  'tests/settings_interaction_suite.ts',
  'tests/release_a_runtime_suite.ts',
  'tests/composer_suite.ts',
  'tests/auto02_suite.ts',
  'tests/auto03_suite.ts',
  'tests/auto04_suite.ts',
  'tests/auto05_suite.ts',
  'tests/auto06_suite.ts',
  'tests/auto07_suite.ts',
  'tests/auto08_suite.ts',
  'tests/auto09_suite.ts',
  'tests/auto10_suite.ts',
   'tests/auto11_character_suite.ts',
   'tests/auto12_terrain_suite.ts',
   'tests/auto13_gravity_suite.ts',
   'tests/gravity_test_course_suite.ts',
   'tests/architecture_visual_suite.ts',
   'tests/transport_architecture_suite.ts',
   'tests/transport_pressure_suite.ts',
   'tests/zyrx_maintenance_suite.ts',
   'tests/zyrx_endurance_suite.ts',
   'tests/zyrx_audio_ownership_suite.ts',
   'tests/zyrx_math_ownership_suite.ts',
   'tests/zyrx_closure_suite.ts',
  'tests/composer_interaction_suite.ts',
  'tests/campaign_interaction_suite.ts',
  'tests/characterization/safety_test.ts',
  'tests/characterization/campaign_math_tape.ts',
  'tests/characterization/long_run_pruning_test.ts',
  'tests/characterization/false_parity_test.ts',
  'tests/characterization/false_divergence_test.ts',
  'tests/characterization/framerate_dependency_test.ts',
  'tests/characterization/oracle_mutation_gate.ts',
  'tests/characterization/manifest_integrity_test.ts',
];

const only = process.argv.find((arg) => arg.startsWith('--only='));
const selected = only ? suites.filter((suite) => suite.includes(only.slice('--only='.length))) : suites;
if (selected.length === 0) {
  console.error(`No suite matched ${only}`);
  process.exit(1);
}

for (const suite of selected) {
  console.log(`\n===== ${suite} =====`);
  const child = spawnSync(process.execPath, [tsx, suite], {
    cwd: root,
    env: { ...process.env, ESBUILD_BINARY_PATH: esbuildBin },
    stdio: 'inherit',
  });
  if (child.status !== 0) process.exit(child.status ?? 1);
}

console.log('\nALL AUTHORITATIVE SUITES PASSED');
console.log(selected.join('\n'));
