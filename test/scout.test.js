import { test } from 'node:test';
import assert from 'node:assert';
import { checkReadmeDrift, checkDependencies, fingerprint, triage, scoutRepo } from '../src/scout.js';
import { cp } from 'node:fs/promises';
import { copyFileSync } from 'node:fs';

test('checkReadmeDrift detects missing scripts', () => {
  const readmeText = 'Run `npm run build` and `npm test`';
  const packageJson = {
    scripts: {
      test: 'node test.js'
    }
  };
  const findings = checkReadmeDrift(readmeText, packageJson);
  assert.deepEqual(findings, [
    {
      kind: 'readme-drift',
      severity: 'low',
      title: 'README mentions missing script: npm run build',
      detail: 'README references "npm run build" but no corresponding script exists in package.json.',
      fixable: true
    }
  ]);
});

test('checkReadmeDrift returns empty for matches', () => {
  const readmeText = 'Run `npm run build`';
  const packageJson = {
    scripts: {
      build: 'tsc'
    }
  };
  const findings = checkReadmeDrift(readmeText, packageJson);
  assert.strictEqual(findings.length, 0);
});

test('checkDependencies detects missing lockfile', () => {
  const packageJson = { dependencies: {} };
  const findings = checkDependencies(packageJson, false);
  assert.ok(findings.some(f => f.title === 'No package-lock.json'));
});

test('checkDependencies detects wildcard dependencies', () => {
  const packageJson = {
    dependencies: {
      'some-dep': '*',
      'another-dep': 'latest'
    }
  };
  const findings = checkDependencies(packageJson, true);
  assert.ok(findings.some(f => f.title.includes('wildcard')));
});

test('fingerprint generates hex hash', async () => {
  const finding = { kind: 'readme-drift', title: 'Test finding' };
  const hash = await fingerprint(finding);
  assert.strictEqual(hash.length, 12);
  assert(/^[0-9a-f]{12}$/.test(hash));
});

test('triage sorts by severity then fixable', async () => {
  const findings = [
    { kind: 'test', severity: 'low', fixable: false, fingerprint: 'test' },
    { kind: 'test2', severity: 'high', fixable: true, fingerprint: 'test' },
    { kind: 'test3', severity: 'medium', fixable: false, fingerprint: 'test' }
  ];
  const sorted = triage(findings);
  assert.strictEqual(sorted[0].severity, 'high');
  assert.strictEqual(sorted[1].severity, 'medium');
  assert.strictEqual(sorted[1].fixable, false);
  assert.strictEqual(sorted[2].severity, 'low');
  assert.strictEqual(sorted[2].fixable, false);
});
