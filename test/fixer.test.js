import { test } from 'node:test';
import assert from 'node:assert';
import { buildTirionArgs, runFixer } from '../src/fixer.js';
import { cp } from 'node:fs/promises';
import { copyFileSync } from 'node:fs';

test('buildTirionArgs constructs correct arguments', () => {
  const finding = {
    kind: 'test',
    title: 'Test finding',
    detail: 'Test detail',
    fixable: true
  };
  const args = buildTirionArgs(finding);
  assert.ok(args.includes('--build-provider-profile'));
  assert.ok(args.includes('gateway'));
  assert.ok(args.includes('--prompt'));
  assert.ok(args.includes('--max-model-requests'));
  assert.ok(args.includes('--timeout'));
});

test('runFixer returns skipped for non-fixable finding', async () => {
  const finding = {
    kind: 'test',
    title: 'Test finding',
    detail: 'Test detail',
    fixable: false
  };
  const result = await runFixer(finding, { cwd: process.cwd(), dryRun: false });
  assert.strictEqual(result.status, 'skipped');
  assert.ok(result.detail.includes('not auto-fixable'));
});

test('runFixer returns dry-run with summary', async () => {
  const finding = {
    kind: 'test',
    title: 'Test finding',
    detail: 'Test detail',
    fixable: true
  };
  const result = await runFixer(finding, { cwd: process.cwd(), dryRun: true });
  assert.strictEqual(result.status, 'dry-run');
  assert.ok(result.detail.includes('tirion'));
  assert.ok(result.detail.includes('--max-model-requests'));
});
