/**
 * Evidence generator, not a security certification. Run after a clean frozen
 * install and build. Hash only emitted files; timestamps and environment
 * metadata are deliberately excluded from the content fingerprint.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { root } from './project-toolchain.mjs';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const relative = (base, p) => path.relative(base, p).split(path.sep).join('/');
const dist = path.join(root, 'dist');
const files = [];
function walk(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const p = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (entry.isFile()) {
      const data = readFileSync(p);
      files.push({ path: relative(dist, p), bytes: data.length, sha256: sha256(data) });
    } else throw new Error('Unexpected output entry: ' + relative(dist, p));
  }
}
walk(dist);
files.sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
if (!files.some(f => f.path === 'index.html')) throw new Error('Missing dist/index.html');
// Compare executable content independently of the newly shipped notice file.
const executableFiles = files.filter(f => f.path !== 'THIRD_PARTY_NOTICES.txt');
const executableDistSha256 = sha256(JSON.stringify(executableFiles));
const inventory = new Map(), seen = new Set();
function packageDir(p) {
  let real, pkg;
  try {
    real = realpathSync(p);
    if (seen.has(real)) return;
    seen.add(real);
    pkg = JSON.parse(readFileSync(path.join(real, 'package.json'), 'utf8'));
  } catch { return; }
  if (pkg.name && pkg.version) {
    const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type ?? 'UNDECLARED';
    inventory.set(pkg.name + '@' + pkg.version, { name: pkg.name, version: pkg.version, license });
  }
  modules(path.join(real,'node_modules'));
}
function modules(dir) {
  let entries;
  try { entries = readdirSync(dir); } catch { return; }
  for (const name of entries) {
    if (name.startsWith('.')) continue;
    const p = path.join(dir,name);
    if (name.startsWith('@')) {
      let children;
      try { children = readdirSync(p); } catch { continue; }
      for (const child of children) packageDir(path.join(p,child));
    } else packageDir(p);
  }
}
modules(path.join(root,'node_modules'));
const packages = [...inventory.values()].sort((a,b)=>(a.name+'@'+a.version).localeCompare(b.name+'@'+b.version,'en'));
const licenseCounts = {};
for (const item of packages) licenseCounts[item.license] = (licenseCounts[item.license] || 0) + 1;
const direct = JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'));
const declared = Object.keys({...direct.dependencies,...direct.devDependencies});
for (const name of declared) if (!packages.some(p => p.name === name)) throw new Error('Dependency missing from inventory: '+name);
const report = {
  node: process.version,
  platform: process.platform+'-'+process.arch,
  lockSha256: sha256(readFileSync(path.join(root,'bun.lock'))),
  distSha256: sha256(JSON.stringify(files)),
  executableDistSha256,
  executableFiles: executableFiles.length,
  files: files.length,
  bytes: files.reduce((n,f)=>n+f.bytes,0),
  installedPackageVersions: packages.length,
  licenseCounts,
  undeclaredLicenses: packages.filter(p=>p.license==='UNDECLARED'),
  output: files,
  packages
};
console.log('ZYRX_BUILD_EVIDENCE '+JSON.stringify({
  node:report.node,platform:report.platform,lockSha256:report.lockSha256,distSha256:report.distSha256,
  executableDistSha256:report.executableDistSha256,executableFiles:report.executableFiles,
  files:report.files,bytes:report.bytes,installedPackageVersions:report.installedPackageVersions,
  licenseCounts:report.licenseCounts,undeclaredLicenses:report.undeclaredLicenses
}));
if (process.argv.includes('--full')) console.log(JSON.stringify(report,null,2));
