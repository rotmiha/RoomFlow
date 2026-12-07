import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cachePath = path.join(root, '.tools/hook-lint-cache.json');
const git = (...args) => {
  // A per-command exception also works in a sandbox account with another owner.
  const result = spawnSync('git', ['-c', `safe.directory=${root.replaceAll('\\', '/')}`, ...args], {
    cwd: root, encoding: 'utf8', windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message ?? result.stderr);
  }
  return result.stdout.split('\0').filter(Boolean);
};

try {
  const files = [...new Set([
    ...git('diff', '--name-only', '-z', 'HEAD', '--', 'frontend/src', 'backend/src', 'mcp-server/src'),
    ...git('ls-files', '--others', '--exclude-standard', '-z', '--', 'frontend/src', 'backend/src', 'mcp-server/src'),
  ])].filter(file => /\.[cm]?[jt]sx?$/.test(file) && existsSync(path.join(root, file)));
  let cache = {};
  if (existsSync(cachePath)) {
    try { cache = JSON.parse(readFileSync(cachePath, 'utf8')); } catch { /* Recheck a broken cache. */ }
  }
  let failed = false;
  for (const workspace of ['frontend', 'backend', 'mcp-server']) {
    const candidates = files.filter(file => file.startsWith(`${workspace}/`));
    // Changes to lint configuration invalidate previous successful results.
    const config = readFileSync(path.join(root, workspace, 'eslint.config.js'));
    const lock = readFileSync(path.join(root, workspace, 'package-lock.json'));
    const hashes = Object.fromEntries(candidates.map(file => [file,
      createHash('sha256').update(config).update(lock).update(readFileSync(path.join(root, file))).digest('hex'),
    ]));
    const changed = candidates.filter(file => cache[file] !== hashes[file]);
    if (!changed.length) continue;
    const eslint = path.join(root, workspace, 'node_modules/eslint/bin/eslint.js');
    if (!existsSync(eslint)) throw new Error(`Najprej izvedi npm ci --prefix ${workspace}.`);
    const result = spawnSync(process.execPath, [eslint, '--max-warnings=0', '--',
      ...changed.map(file => path.relative(path.join(root, workspace), path.join(root, file))),
    ], { cwd: path.join(root, workspace), encoding: 'utf8', windowsHide: true });
    if (result.error || result.status !== 0) {
      failed = true;
      console.error(result.error?.message ?? `${result.stdout}\n${result.stderr}`);
    } else {
      for (const file of changed) cache[file] = hashes[file];
      console.error(`ESLint OK: ${changed.join(', ')}`);
    }
  }
  mkdirSync(path.dirname(cachePath), { recursive: true });
  writeFileSync(cachePath, JSON.stringify(cache));
  if (failed) process.exitCode = 2;
} catch (error) {
  console.error(`Lint hook ni uspel: ${error.message}`);
  process.exitCode = 2;
}
