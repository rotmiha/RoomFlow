import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockedReason } from './safety.mjs';

test('blokira običajne oblike prisilnega potiska', () => {
  for (const command of [
    'git push --force origin main', 'git push origin main --force-with-lease',
    'git -C repo push -f', 'git push origin +HEAD:main',
    'git push -uf origin main', 'git push --force-if-includes',
  ]) assert.ok(blockedReason(command), command);
});

test('blokira uničujoče lokalne ukaze', () => {
  for (const command of [
    'git reset --hard HEAD', 'rm -rf src', 'rm -fr src',
    'rm --recursive src', 'Remove-Item src -Recurse -Force', 'rd /s /q src',
  ]) assert.ok(blockedReason(command), command);
});

test('dovoli običajna preverjanja in objavo veje', () => {
  for (const command of [
    'npm run lint --prefix frontend', 'git diff --stat',
    'git push -u origin feat/agent-ready', 'git reset --soft HEAD~1',
  ]) assert.equal(blockedReason(command), null, command);
});
