import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const boundarySource = readFileSync(new URL('../src/data-boundary.js', import.meta.url), 'utf8');

function loadBoundary(mode = 'demo') {
  const context = vm.createContext({ Date, JSON, Map, Math, Number, Object, Set, TextEncoder, TypeError, URL });
  context.globalThis = context;
  const source = boundarySource.replace("const BUILD_MODE = 'demo';", `const BUILD_MODE = '${mode}';`);
  vm.runInContext(source, context, { filename: 'data-boundary.js' });
  return context.WealthDataBoundary;
}

function fixture() {
  return {
    v: 4,
    name: 'Edouard',
    demo: true,
    lastSync: '2026-08-01T00:00:00.000Z',
    accounts: [
      { id: 'a1', name: 'Everyday', bank: 'Bank A', type: 'Transaction', balance: 1000, available: 1000, suffix: '1234', logo: 'bank-a' },
      { id: 'a2', name: 'Savings', bank: 'Bank B', type: 'Savings', balance: 5000, available: 5000, suffix: '5678', logo: 'bank-b' },
    ],
    assets: [1000],
    debts: [{ id: 'd1', name: 'Card', balance: 100, rate: 10, minimum: 20 }],
    tx: [
      { id: 't1', desc: 'Seed purchase', category: 'groceries', amount: -25, account: 'a1', date: '2026-08-01', status: 'Posted', source: 'Open Banking' },
      { id: 't2', desc: 'Seed salary', category: 'income', amount: 100, account: 'a1', date: '2026-08-02', status: 'Posted', source: 'Open Banking' },
    ],
    goals: [{ id: 'g1', name: 'Goal', target: 1000, saved: 100, monthly: 50, targetDate: '2027-08-01' }],
    bills: [{ id: 'b1', name: 'Bill', amount: 10, date: '2026-08-10', icon: 'card' }],
  };
}

test('mode is build-owned and non-demo modes fail closed', () => {
  const boundary = loadBoundary();
  let calls = 0;
  const seed = () => { calls += 1; return fixture(); };

  assert.equal(boundary.getBuildMode(), 'demo');
  assert.equal(Object.isFrozen(boundary), true);
  for (const mode of ['sandbox', 'live']) {
    const workspace = boundary.createWorkspaceForMode(mode, seed);
    assert.equal(workspace.mode, mode);
    assert.equal(workspace.connection.status, 'not-configured');
    assert.deepEqual([...workspace.accounts], []);
    assert.deepEqual([...workspace.tx], []);
  }
  assert.equal(calls, 0, 'non-demo modes must not invoke the fixture factory');
  assert.doesNotMatch(boundarySource, /location|localStorage|URLSearchParams/);

  const liveBoundary = loadBoundary('live');
  const liveStored = liveBoundary.loadWorkspace(JSON.stringify(fixture()), seed);
  assert.equal(liveStored.mode, 'live');
  assert.deepEqual([...liveStored.accounts], []);
  const demoBackup = boundary.createBackup(boundary.loadWorkspace(null, fixture), fixture);
  const liveRestored = liveBoundary.restoreBackupText(JSON.stringify(demoBackup), seed);
  assert.equal(liveRestored.mode, 'live');
  assert.deepEqual([...liveRestored.tx], []);
  assert.equal(calls, 0, 'storage and imports must not invoke fixtures in live mode');
});

test('legacy v4 migration rebuilds fixtures and preserves valid local edits', () => {
  const boundary = loadBoundary();
  const legacy = fixture();
  legacy.name = 'Local profile';
  legacy.tx = legacy.tx.slice(1);
  legacy.tx[0].source = 'Open Banking';
  legacy.tx.push({ id: 'old-manual-id', desc: 'Local item', category: 'shopping', amount: -20, account: 'a1', date: '2026-08-03', status: 'Posted', source: 'Manual' });
  legacy.goals[0].saved = 150;

  const migrated = boundary.loadWorkspace(JSON.stringify(legacy), fixture);
  assert.equal(migrated.v, 5);
  assert.equal(migrated.mode, 'demo');
  assert.equal(migrated.name, 'Local profile');
  assert.equal(migrated.tx.some(item => item.id === 't1'), false);
  assert.deepEqual([...migrated.deletedDemoTransactionIds], ['t1']);
  assert.equal(migrated.tx.find(item => item.desc === 'Seed salary').source, 'Demo data');
  const manual = migrated.tx.find(item => item.desc === 'Local item');
  assert.equal(manual.source, 'Manual');
  assert.notEqual(manual.id, 'old-manual-id');
  assert.match(manual.id, /^manual-[a-z0-9-]+$/);
  assert.equal(migrated.goals[0].saved, 150);

  const unknown = boundary.loadWorkspace(JSON.stringify({ ...legacy, unexpected: true }), fixture);
  assert.equal(unknown.name, 'Edouard');
  assert.equal(unknown.tx.some(item => item.id === 't1'), true);
  assert.equal(unknown.tx.some(item => item.source === 'Manual'), false);

  const duplicate = fixture();
  duplicate.tx.push({ ...duplicate.tx[0] });
  const duplicateReset = boundary.loadWorkspace(JSON.stringify(duplicate), fixture);
  assert.equal(duplicateReset.tx.length, fixture().tx.length);
});

test('manual-only backup round trips with regenerated IDs and aliases', () => {
  const boundary = loadBoundary();
  const workspace = boundary.loadWorkspace(null, fixture);
  const manual = boundary.manualTransaction({
    type: 'expense', desc: 'Manual <item>', amount: '42.50', category: 'shopping', account: 'a1', date: '2026-08-05',
  }, workspace);
  workspace.tx.push(manual);
  workspace.tx = workspace.tx.filter(item => item.id !== 't1');
  workspace.deletedDemoTransactionIds.push('t1');
  workspace.goals[0].saved += 75;

  const backup = boundary.createBackup(workspace, fixture);
  const serialised = JSON.stringify(backup);
  assert.deepEqual(Object.keys(backup).sort(), ['deletedDemoTransactionIds', 'format', 'goalProgress', 'manualTransactions', 'profile', 'version']);
  assert.equal(backup.manualTransactions[0].accountAlias, 'local-account-1');
  assert.doesNotMatch(serialised, /Bank A|Bank B|1234|5678|Seed purchase|Open Banking|"accounts"|"provider"|"source"|"id"\s*:/);

  const restored = boundary.restoreBackupText(serialised, fixture);
  const restoredManual = restored.tx.find(item => item.source === 'Manual');
  assert.equal(restoredManual.desc, 'Manual <item>');
  assert.equal(restoredManual.account, 'a1');
  assert.notEqual(restoredManual.id, manual.id);
  assert.equal(restored.tx.some(item => item.id === 't1'), false);
  assert.equal(restored.goals[0].saved, 175);
});

test('malicious, malformed, non-finite, invalid-date and oversized imports are rejected', () => {
  const boundary = loadBoundary();
  const valid = boundary.createBackup(boundary.loadWorkspace(null, fixture), fixture);
  valid.manualTransactions.push({ desc: 'Item', category: 'shopping', amount: -25, accountAlias: 'local-account-1', date: '2026-08-05' });

  const rejects = [
    JSON.stringify({ ...valid, token: 'must-not-enter' }),
    JSON.stringify({ ...valid, manualTransactions: [{ ...valid.manualTransactions[0], id: 'attacker-id' }] }),
    JSON.stringify({ ...valid, manualTransactions: [{ ...valid.manualTransactions[0], date: '2026-02-30' }] }),
    JSON.stringify({ ...valid, manualTransactions: [{ ...valid.manualTransactions[0], accountAlias: 'a1' }] }),
    JSON.stringify(valid).replace('"profile":{', '"__proto__":{"polluted":true},"profile":{'),
    JSON.stringify(valid).replace('"amount":-25', '"amount":1e400'),
    ' '.repeat(boundary.MAX_BACKUP_BYTES + 1),
  ];
  for (const input of rejects) assert.throws(() => boundary.restoreBackupText(input, fixture));
  assert.equal({}.polluted, undefined);
});

test('production templates keep untrusted descriptions in escaped text context', () => {
  const overview = readFileSync(new URL('../src/pages-overview.js', import.meta.url), 'utf8');
  const runtime = readFileSync(new URL('../src/runtime.js', import.meta.url), 'utf8');
  const planning = readFileSync(new URL('../src/pages-planning.js', import.meta.url), 'utf8');
  const views = readFileSync(new URL('../src/views.css', import.meta.url), 'utf8');
  assert.match(overview, /\$\{esc\(t\.desc\)\}/);
  assert.match(overview, /class="tx-detail-heading"/);
  assert.match(views, /\.modal \.tx-detail-heading\{display:none\}/);
  assert.match(views, /@media\(max-width:899px\).*min-height:48px;font-size:16px/);
  assert.match(runtime, /boundary\.manualTransaction/);
  assert.match(runtime, /file\.size>boundary\.MAX_BACKUP_BYTES/);
  assert.ok(runtime.indexOf('file.size>boundary.MAX_BACKUP_BYTES') < runtime.indexOf('await file.text()'));
  assert.match(planning, /data\.mode!==\'demo\'/);
});
