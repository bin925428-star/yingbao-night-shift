import { test } from 'node:test';
import assert from 'node:assert';
import { summarizeNight, renderBriefHtml, renderBriefText, escapeHtml } from '../src/reporter.js';
import fs from 'node:fs/promises';

test('escapeHtml escapes special characters', () => {
  const input = 'Test <script>alert("xss")</script>';
  const output = escapeHtml(input);
  assert.ok(output.includes('&lt;'));
  assert.ok(output.includes('&gt;'));
  assert.ok(output.includes('&quot;'));
});

test('summarizeNight creates summary object', () => {
  const startedAt = '2024-12-17T00:00:00Z';
  const finishedAt = '2024-12-17T01:00:00Z';
  const repos = ['.', './subdir'];
  const findings = [];
  const fixes = [];
  const events = [];
  
  const summary = summarizeNight({ 
    startedAt, 
    finishedAt, 
    repos, 
    findings, 
    fixes, 
    events 
  });
  
  assert.ok(summary.headline);
  assert.strictEqual(summary.startedAt, startedAt);
  assert.strictEqual(summary.finishedAt, finishedAt);
  assert.strictEqual(summary.repos.length, 2);
  assert.strictEqual(summary.findings.length, 0);
});

test('renderBriefHtml produces valid HTML string', async () => {
  const summary = {
    headline: 'Night shift: patrolled 1 repo(s)',
    startedAt: '2024-12-17T00:00:00Z',
    finishedAt: '2024-12-17T01:00:00Z',
    repos: ['.'],
    findings: [],
    fixed: [],
    failed: [],
    needsHuman: [],
    events: []
  };
  
  const html = renderBriefHtml(summary);
  assert.ok(html.includes('<!DOCTYPE html>'));
  assert.ok(html.includes('<html'));
  assert.ok(html.includes('<body>'));
  assert.ok(html.includes('<h1>'));
  assert.ok(html.includes('</body>'));
  assert.ok(html.includes('</html>'));
});

test('renderBriefText produces plain text output', async () => {
  const summary = {
    headline: 'Night shift: patrolled 1 repo(s)',
    startedAt: '2024-12-17T00:00:00Z',
    finishedAt: '2024-12-17T01:00:00Z',
    repos: ['.'],
    findings: [],
    fixed: [],
    failed: [],
    needsHuman: [],
    events: []
  };
  
  const txt = renderBriefText(summary);
  assert.ok(txt.includes('Night shift: patrolled 1 repo(s)'));
  assert.ok(txt.includes('Patrol completed at'));
  assert.ok(txt.includes('=== REPOSITORIES ==='));
});

test('HTML escaping prevents XSS', async () => {
  const input = 'Safe <div>Test</div>';
  const summary = { headline: input, startedAt: '', finishedAt: '', repos: [], findings: [], fixed: [], failed: [], needsHuman: [], events: [] };
  const html = renderBriefHtml(summary);
  assert.ok(html.includes(escapeHtml(input)));
});
