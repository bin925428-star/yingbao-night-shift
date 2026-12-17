import { test } from 'node:test';
import assert from 'node:assert';
import { runNight, createGatewayModel, omegaHeadline } from '../src/night.js';
import { accessSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('createGatewayModel returns null without env vars', () => {
  const env = {};
  const model = createGatewayModel(env);
  assert.strictEqual(model, null);
});

test('createGatewayModel returns provider with env vars', () => {
  const env = {
    OMEGA_MODEL_BASE_URL: 'https://test.example/v1',
    FREELLMAPI_KEY: 'test-key-123',
    OMEGA_MODEL: 'auto'
  };
  const model = createGatewayModel(env);
  assert.ok(model);
});

test('omegaHeadline returns summary headline if no API', async () => {
  const summary = {
    headline: 'Test headline',
    startedAt: '2024-12-17T00:00:00Z',
    finishedAt: '2024-12-17T01:00:00Z',
    repos: ['.'],
    findings: [],
    fixes: [],
    events: []
  };
  const env = {};
  const result = await omegaHeadline(summary, env);
  assert.strictEqual(result, summary.headline);
});
