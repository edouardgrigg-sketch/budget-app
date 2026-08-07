import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const policySource = readFileSync(new URL('../public/sw-policy.js', import.meta.url), 'utf8');
const workerSource = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

function loadPolicy() {
  const context = vm.createContext({ Object, RegExp, Set, URL });
  context.globalThis = context;
  vm.runInContext(policySource, context, { filename: 'sw-policy.js' });
  return context.WealthSWPolicy;
}

function headers(values = {}) {
  const normalised = Object.fromEntries(Object.entries(values).map(([key, value]) => [key.toLowerCase(), value]));
  return { get: key => normalised[key.toLowerCase()] || null };
}

function request(path, overrides = {}) {
  return {
    url: `https://wealth.example${path}`,
    method: 'GET',
    mode: 'navigate',
    destination: 'document',
    headers: headers({ Accept: 'text/html' }),
    ...overrides,
  };
}

test('sensitive and data routes never receive navigation fallback', () => {
  const policy = loadPolicy();
  const blocked = [
    '/api/accounts', '/auth/login', '/oauth/callback?code=x', '/cdr/callback', '/consent/manage',
    '/redirect/provider', '/providers/basiq', '/webhooks/basiq', '/financial-data', '/transactions', '/report.json', '/export.csv',
    '/%61pi/accounts', '/%2561pi/accounts', '//api/accounts', '/dashboard?state=secret', '/dashboard?redirect_uri=x',
  ];
  for (const path of blocked) {
    assert.equal(policy.isSensitiveRequest(request(path), 'https://wealth.example'), true, path);
    assert.equal(policy.canUseNavigationFallback(request(path), 'https://wealth.example'), false, path);
  }
  assert.equal(policy.canUseNavigationFallback(request('/dashboard'), 'https://wealth.example'), true);
  assert.equal(policy.canUseNavigationFallback(request('/dashboard', { method: 'POST' }), 'https://wealth.example'), false);
  assert.equal(policy.canUseNavigationFallback({ ...request('/dashboard'), url: 'https://attacker.example/dashboard' }, 'https://wealth.example'), false);
});

test('no-store, JSON, CSV and failed responses cannot be cached', () => {
  const policy = loadPolicy();
  const response = (ok, values, type = 'basic') => ({ ok, type, headers: headers(values) });
  assert.equal(policy.canCacheResponse(response(true, { 'Content-Type': 'text/css', 'Cache-Control': 'public, max-age=3600' })), true);
  assert.equal(policy.canCacheResponse(response(true, { 'Content-Type': 'text/css', 'Cache-Control': 'no-store' })), false);
  assert.equal(policy.canCacheResponse(response(true, { 'Content-Type': 'application/json' })), false);
  assert.equal(policy.canCacheResponse(response(true, { 'Content-Type': 'application/vnd.api+json' })), false);
  assert.equal(policy.canCacheResponse(response(true, { 'Content-Type': 'text/csv' })), false);
  assert.equal(policy.canCacheResponse(response(false, { 'Content-Type': 'text/css' })), false);
  assert.equal(policy.canCacheResponse(response(true, { 'Content-Type': 'text/css' }, 'opaque')), false);
});

test('service worker uses an allowlist and has no runtime cache put', () => {
  const fetchHandler = workerSource.slice(workerSource.indexOf("self.addEventListener('fetch'"));
  assert.match(workerSource, /wealth-command-shell-v6/);
  assert.match(workerSource, /wealth-command-v4/);
  assert.match(workerSource, /SHELL_PATHS\.has/);
  assert.match(workerSource, /src\/data-boundary\.js/);
  assert.match(workerSource, /sw-policy\.js/);
  assert.doesNotMatch(fetchHandler, /cache\.put|caches\.open/);
  assert.doesNotMatch(fetchHandler, /caches\.match\(event\.request\)/);
});
