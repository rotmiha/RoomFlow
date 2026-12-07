import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnMcp } from './mcp-process.mjs';

test('običajni npx zagon prejme stikalo brez dodatnih narekovajev', async () => {
  const child = spawnMcp(['--version'], { cli: null });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', data => { stdout += data; });
  child.stderr.on('data', data => { stderr += data; });
  const code = await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });
  assert.equal(code, 0, stderr);
  assert.match(stdout.trim(), /^\d+\.\d+\.\d+/);
});
