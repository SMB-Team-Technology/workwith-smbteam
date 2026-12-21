/**
 * find-push-trigger.test.mjs — scripts/find-push-trigger.sh (which trigger file
 * a push added, checking every commit in the push, not just the head one).
 *
 * Run: node --test scripts/tests/find-push-trigger.test.mjs
 *
 * Builds a throwaway git repo so the cases don't depend on this repo's history.
 * The "batched push" case mirrors mcphail-sanchez (Dec 15 2026): trigger commit
 * followed by a proposal_review.json commit in the same push.
 */

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SCRIPT = resolve(import.meta.dirname, '..', 'find-push-trigger.sh');
let dir;
const sha = {};

const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
function commit(name, files, remove = []) {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), body);
    git('add', path);
  }
  for (const path of remove) git('rm', '-q', path);
  git('commit', '-q', '-m', name);
  sha[name] = git('rev-parse', 'HEAD');
}
function run(...args) {
  const r = spawnSync('bash', [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return { out: r.stdout.trim(), err: r.stderr };
}

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'find-push-trigger-'));
  git('init', '-q');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  commit('init', { 'README.md': 'x' });
  commit('trigger-a', { 'triggers/audit-write/firm-a.json': '{}' });
  commit('status-a', { 'firm-a/proposal_review.json': '{"status":"locked"}' });
  commit('trigger-b', { 'triggers/audit-write/firm-b.json': '{}' });
  commit('trigger-c', { 'triggers/audit-write/firm-c.json': '{}' });
  commit('delete-b', {}, ['triggers/audit-write/firm-b.json']);
  commit('research', { 'triggers/audit-research/firm-d.json': '{}' });
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('single-commit push finds its trigger', () => {
  assert.equal(run('triggers/audit-write', sha.init, sha['trigger-a']).out,
    'triggers/audit-write/firm-a.json');
});

test('batched push: trigger is not in the head commit (the mcphail-sanchez bug)', () => {
  assert.equal(run('triggers/audit-write', sha.init, sha['status-a']).out,
    'triggers/audit-write/firm-a.json');
});

test('push with no trigger prints nothing', () => {
  assert.equal(run('triggers/audit-write', sha['trigger-a'], sha['status-a']).out, '');
});

test('deleted trigger files are ignored', () => {
  assert.equal(run('triggers/audit-write', sha['trigger-c'], sha['delete-b']).out, '');
});

test('only the requested trigger directory counts', () => {
  assert.equal(run('triggers/audit-write', sha['delete-b'], sha.research).out, '');
  assert.equal(run('triggers/audit-research/', sha['delete-b'], sha.research).out,
    'triggers/audit-research/firm-d.json');
});

test('more than one trigger: first is used, with a warning', () => {
  const { out, err } = run('triggers/audit-write', sha['status-a'], sha['trigger-c']);
  assert.equal(out, 'triggers/audit-write/firm-b.json');
  assert.match(err, /::warning::.*more than one/);
});

test('all-zero, empty or unknown "before" falls back to the head commit', () => {
  for (const b of ['0000000000000000000000000000000000000000', '', 'deadbeef'.repeat(5)]) {
    assert.equal(run('triggers/audit-write', b, sha['trigger-a']).out,
      'triggers/audit-write/firm-a.json');
    assert.equal(run('triggers/audit-write', b, sha['status-a']).out, '');
  }
});
