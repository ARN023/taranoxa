// Reports packages that are missing from node_modules or differ from the lockfile,
// for example after an interrupted install or after updating the source folder.
// Uses only Node built-ins because it has to run before anything is installed.
import {readFileSync, realpathSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export function outdatedPackages(root, platform = process.platform, arch = process.arch) {
  const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'));
  const found = [];
  for (const [path, entry] of Object.entries(read('package-lock.json').packages)) {
    if (!path) continue;
    // Optional entries are per-platform builds. Only this computer's build is needed.
    if (entry.optional && !(entry.os?.includes(platform) && entry.cpu?.includes(arch))) continue;
    let installed;
    try { installed = read(path + '/package.json').version; } catch {}
    if (installed !== entry.version) {
      found.push({name: path.slice('node_modules/'.length), wanted: entry.version, installed});
    }
  }
  return found;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const found = outdatedPackages(resolve(fileURLToPath(new URL('..', import.meta.url))));
  if (found.length) {
    console.log('Installed packages do not match package-lock.json:');
    for (const {name, wanted, installed} of found) {
      console.log('  ' + name + ' ' + wanted + (installed ? ' (found ' + installed + ')' : ' (missing)'));
    }
    console.log('Fix with: npm ci --ignore-scripts --no-audit --no-fund');
    process.exitCode = 1;
  }
}
