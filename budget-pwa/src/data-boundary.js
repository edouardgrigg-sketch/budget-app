(function initialiseDataBoundary(global) {
  'use strict';

  const BUILD_MODE = 'demo';
  const MODES = Object.freeze(['demo', 'sandbox', 'live']);
  const WORKSPACE_VERSION = 5;
  const BACKUP_FORMAT = 'wealth-command-local-backup';
  const BACKUP_VERSION = 1;
  const MAX_BACKUP_BYTES = 128 * 1024;
  const MAX_MANUAL_TRANSACTIONS = 500;
  const MAX_GOALS = 100;
  const MAX_MONEY = 1_000_000_000;
  const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
  const SAFE_CLASS = /^[a-z][a-z0-9-]{0,31}$/;
  const SAFE_ALIAS = /^local-account-[1-9][0-9]{0,2}$/;
  const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
  const CATEGORIES = new Set([
    'housing', 'groceries', 'transport', 'utilities', 'insurance',
    'dining', 'shopping', 'debt', 'income', 'other',
  ]);

  let generatedId = 0;

  function fail(message) {
    throw new TypeError(message);
  }

  function isPlainObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === null || proto === Object.prototype || Object.getPrototypeOf(proto) === null;
  }

  function assertNoDangerousKeys(value, seen = new Set()) {
    if (!value || typeof value !== 'object') return;
    if (seen.has(value)) fail('Cyclic objects are not supported.');
    seen.add(value);
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) fail('Dangerous object key.');
      assertNoDangerousKeys(value[key], seen);
    }
    seen.delete(value);
  }

  function assertExactKeys(value, keys, label) {
    if (!isPlainObject(value)) fail(`${label} must be an object.`);
    const actual = Object.keys(value).sort();
    const expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
      fail(`${label} has unknown or missing properties.`);
    }
  }

  function assertArray(value, max, label) {
    if (!Array.isArray(value) || value.length > max) fail(`${label} is invalid.`);
  }

  function assertUniqueIds(records, label) {
    const ids = records.map(record => record.id);
    if (new Set(ids).size !== ids.length) fail(`${label} contains duplicate ids.`);
  }

  function assertText(value, max, label, allowEmpty = false) {
    if (typeof value !== 'string' || value.length > max || (!allowEmpty && value.trim().length === 0)) {
      fail(`${label} is invalid.`);
    }
    if (/\u0000|[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) {
      fail(`${label} contains control characters.`);
    }
    return value.trim();
  }

  function assertSafeId(value, label) {
    if (typeof value !== 'string' || !SAFE_ID.test(value)) fail(`${label} is invalid.`);
    return value;
  }

  function assertFiniteNumber(value, min, max, label) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
      fail(`${label} is invalid.`);
    }
    return value;
  }

  function assertDate(value, label) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(`${label} is invalid.`);
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      fail(`${label} is not a calendar date.`);
    }
    return value;
  }

  function assertTimestamp(value, label) {
    if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) fail(`${label} is invalid.`);
    return value;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).byteLength;
    return unescape(encodeURIComponent(text)).length;
  }

  function parseJsonStrict(text, maxBytes = MAX_BACKUP_BYTES) {
    if (typeof text !== 'string' || utf8Bytes(text) > maxBytes) fail('JSON exceeds the size limit.');
    const value = JSON.parse(text);
    assertNoDangerousKeys(value);
    if (!isPlainObject(value)) fail('JSON root must be an object.');
    return value;
  }

  function cloneTrusted(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function emptyWorkspace(mode) {
    return {
      v: WORKSPACE_VERSION,
      name: '',
      demo: false,
      mode,
      lastSync: null,
      connection: { status: 'not-configured', provider: null },
      accounts: [],
      assets: [],
      debts: [],
      tx: [],
      goals: [],
      bills: [],
      deletedDemoTransactionIds: [],
    };
  }

  function trustedDemoWorkspace(seedFactory) {
    if (typeof seedFactory !== 'function') fail('A trusted fixture factory is required.');
    const workspace = cloneTrusted(seedFactory());
    workspace.v = WORKSPACE_VERSION;
    workspace.demo = true;
    workspace.mode = 'demo';
    workspace.connection = { status: 'not-configured', provider: null };
    workspace.deletedDemoTransactionIds = [];
    workspace.lastSync = new Date().toISOString();
    workspace.tx = workspace.tx.map(transaction => ({ ...transaction, source: 'Demo data', status: 'Posted' }));
    return workspace;
  }

  function createWorkspaceForMode(mode, seedFactory) {
    if (!MODES.includes(mode)) fail('Unknown build mode.');
    return mode === 'demo' ? trustedDemoWorkspace(seedFactory) : emptyWorkspace(mode);
  }

  function getBuildMode() {
    return BUILD_MODE;
  }

  function validateAccount(account) {
    assertExactKeys(account, ['id', 'name', 'bank', 'type', 'balance', 'available', 'suffix', 'logo'], 'Account');
    assertSafeId(account.id, 'Account id');
    assertText(account.name, 80, 'Account name');
    assertText(account.bank, 80, 'Institution name');
    assertText(account.type, 40, 'Account type');
    assertFiniteNumber(account.balance, -MAX_MONEY, MAX_MONEY, 'Account balance');
    if (account.available !== null) assertFiniteNumber(account.available, -MAX_MONEY, MAX_MONEY, 'Available balance');
    if (typeof account.suffix !== 'string' || !/^\d{1,8}$/.test(account.suffix)) fail('Account suffix is invalid.');
    if (typeof account.logo !== 'string' || !SAFE_CLASS.test(account.logo)) fail('Account logo is invalid.');
  }

  function validateDebt(debt) {
    assertExactKeys(debt, ['id', 'name', 'balance', 'rate', 'minimum'], 'Debt');
    assertSafeId(debt.id, 'Debt id');
    assertText(debt.name, 80, 'Debt name');
    assertFiniteNumber(debt.balance, 0, MAX_MONEY, 'Debt balance');
    assertFiniteNumber(debt.rate, 0, 100, 'Debt rate');
    assertFiniteNumber(debt.minimum, 0, MAX_MONEY, 'Debt minimum');
  }

  function validateTransaction(transaction) {
    assertExactKeys(transaction, ['id', 'desc', 'category', 'amount', 'account', 'date', 'status', 'source'], 'Transaction');
    assertSafeId(transaction.id, 'Transaction id');
    assertText(transaction.desc, 80, 'Transaction description');
    if (!CATEGORIES.has(transaction.category)) fail('Transaction category is invalid.');
    const amount = assertFiniteNumber(transaction.amount, -MAX_MONEY, MAX_MONEY, 'Transaction amount');
    if (amount === 0) fail('Transaction amount cannot be zero.');
    assertSafeId(transaction.account, 'Transaction account');
    assertDate(transaction.date, 'Transaction date');
    if (!['Posted', 'Pending'].includes(transaction.status)) fail('Transaction status is invalid.');
    if (!['Manual', 'Open Banking', 'Demo data'].includes(transaction.source)) fail('Transaction source is invalid.');
  }

  function validateGoal(goal) {
    assertExactKeys(goal, ['id', 'name', 'target', 'saved', 'monthly', 'targetDate'], 'Goal');
    assertSafeId(goal.id, 'Goal id');
    assertText(goal.name, 80, 'Goal name');
    assertFiniteNumber(goal.target, 1, MAX_MONEY, 'Goal target');
    assertFiniteNumber(goal.saved, 0, MAX_MONEY, 'Goal saved amount');
    assertFiniteNumber(goal.monthly, 0, MAX_MONEY, 'Goal monthly amount');
    assertDate(goal.targetDate, 'Goal date');
  }

  function validateBill(bill) {
    assertExactKeys(bill, ['id', 'name', 'amount', 'date', 'icon'], 'Bill');
    assertSafeId(bill.id, 'Bill id');
    assertText(bill.name, 80, 'Bill name');
    assertFiniteNumber(bill.amount, 0, MAX_MONEY, 'Bill amount');
    assertDate(bill.date, 'Bill date');
    if (typeof bill.icon !== 'string' || !SAFE_CLASS.test(bill.icon)) fail('Bill icon is invalid.');
  }

  function validateStoredWorkspace(stored) {
    if (![4, WORKSPACE_VERSION].includes(stored.v)) fail('Unsupported workspace version.');
    const v4Keys = ['v', 'name', 'demo', 'lastSync', 'accounts', 'assets', 'debts', 'tx', 'goals', 'bills'];
    const v5Keys = [...v4Keys, 'mode', 'connection', 'deletedDemoTransactionIds'];
    assertExactKeys(stored, stored.v === 4 ? v4Keys : v5Keys, 'Workspace');
    assertText(stored.name, 60, 'Profile name');
    if (typeof stored.demo !== 'boolean') fail('Demo marker is invalid.');
    assertTimestamp(stored.lastSync, 'Last sync');
    assertArray(stored.accounts, 50, 'Accounts');
    stored.accounts.forEach(validateAccount);
    assertUniqueIds(stored.accounts, 'Accounts');
    assertArray(stored.assets, 100, 'Assets');
    stored.assets.forEach((asset, index) => assertFiniteNumber(asset, 0, MAX_MONEY, `Asset ${index}`));
    assertArray(stored.debts, 100, 'Debts');
    stored.debts.forEach(validateDebt);
    assertUniqueIds(stored.debts, 'Debts');
    assertArray(stored.tx, 1_000, 'Transactions');
    stored.tx.forEach(validateTransaction);
    assertUniqueIds(stored.tx, 'Transactions');
    assertArray(stored.goals, MAX_GOALS, 'Goals');
    stored.goals.forEach(validateGoal);
    assertUniqueIds(stored.goals, 'Goals');
    assertArray(stored.bills, 200, 'Bills');
    stored.bills.forEach(validateBill);
    assertUniqueIds(stored.bills, 'Bills');
    if (stored.v === WORKSPACE_VERSION) {
      if (stored.mode !== 'demo') fail('Stored data cannot select a mode.');
      assertExactKeys(stored.connection, ['status', 'provider'], 'Connection');
      if (stored.connection.status !== 'not-configured' || stored.connection.provider !== null) {
        fail('Stored connection state is invalid.');
      }
      assertArray(stored.deletedDemoTransactionIds, 1_000, 'Deleted transaction ids');
      stored.deletedDemoTransactionIds.forEach(id => assertSafeId(id, 'Deleted transaction id'));
      if (new Set(stored.deletedDemoTransactionIds).size !== stored.deletedDemoTransactionIds.length) {
        fail('Deleted transaction ids contain duplicates.');
      }
    }
  }

  function nextManualId(existingIds = new Set()) {
    let id;
    do {
      generatedId += 1;
      id = `manual-${Date.now().toString(36)}-${generatedId.toString(36)}`;
    } while (existingIds.has(id));
    return id;
  }

  function rebuildFromStored(stored, seedFactory) {
    validateStoredWorkspace(stored);
    const workspace = trustedDemoWorkspace(seedFactory);
    const trustedAccountIds = new Set(workspace.accounts.map(account => account.id));
    const trustedTransactionIds = new Set(workspace.tx.map(transaction => transaction.id));
    const storedTransactionIds = new Set(stored.tx.map(transaction => transaction.id));
    const explicitDeleted = stored.v === WORKSPACE_VERSION ? stored.deletedDemoTransactionIds : [];
    const deleted = new Set([
      ...explicitDeleted.filter(id => trustedTransactionIds.has(id)),
      ...[...trustedTransactionIds].filter(id => !storedTransactionIds.has(id)),
    ]);
    workspace.tx = workspace.tx.filter(transaction => !deleted.has(transaction.id));
    const existingIds = new Set(workspace.tx.map(transaction => transaction.id));
    for (const transaction of stored.tx.filter(item => item.source === 'Manual')) {
      if (!trustedAccountIds.has(transaction.account)) fail('Manual transaction account is invalid.');
      workspace.tx.push({
        id: nextManualId(existingIds),
        desc: transaction.desc.trim(),
        category: transaction.category,
        amount: transaction.amount,
        account: transaction.account,
        date: transaction.date,
        status: 'Posted',
        source: 'Manual',
      });
    }
    workspace.deletedDemoTransactionIds = [...deleted].sort();
    workspace.name = stored.name.trim();
    for (const goal of workspace.goals) {
      const savedGoal = stored.goals.find(candidate => candidate.id === goal.id);
      if (savedGoal && savedGoal.saved >= goal.saved && savedGoal.saved <= goal.target) goal.saved = savedGoal.saved;
    }
    return workspace;
  }

  function loadWorkspace(storedText, seedFactory) {
    const mode = getBuildMode();
    const clean = createWorkspaceForMode(mode, seedFactory);
    if (mode !== 'demo' || !storedText) return clean;
    try {
      return rebuildFromStored(parseJsonStrict(storedText), seedFactory);
    } catch {
      return clean;
    }
  }

  function accountAliases(workspace) {
    return new Map(workspace.accounts.map((account, index) => [account.id, `local-account-${index + 1}`]));
  }

  function createBackup(workspace, seedFactory) {
    const trusted = trustedDemoWorkspace(seedFactory);
    const aliases = accountAliases(trusted);
    const trustedTransactionIds = new Set(trusted.tx.map(transaction => transaction.id));
    const trustedGoals = new Map(trusted.goals.map((goal, index) => [goal.id, { goal, alias: `goal-${index + 1}` }]));
    const manualTransactions = [];
    for (const transaction of workspace.tx.filter(item => item.source === 'Manual')) {
      validateTransaction(transaction);
      const accountAlias = aliases.get(transaction.account);
      if (!accountAlias) fail('Manual transaction account is not local.');
      manualTransactions.push({
        desc: transaction.desc.trim(),
        category: transaction.category,
        amount: transaction.amount,
        accountAlias,
        date: transaction.date,
      });
    }
    if (manualTransactions.length > MAX_MANUAL_TRANSACTIONS) fail('Too many manual transactions.');
    const goalProgress = [];
    for (const goal of workspace.goals) {
      const trustedGoal = trustedGoals.get(goal.id);
      if (!trustedGoal) continue;
      const contribution = Math.max(0, Math.min(trustedGoal.goal.target, goal.saved) - trustedGoal.goal.saved);
      if (contribution > 0) goalProgress.push({ goalAlias: trustedGoal.alias, contribution });
    }
    const deletedDemoTransactionIds = [...new Set(workspace.deletedDemoTransactionIds || [])]
      .filter(id => trustedTransactionIds.has(id))
      .sort();
    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      profile: { name: assertText(workspace.name, 60, 'Profile name') },
      manualTransactions,
      goalProgress,
      deletedDemoTransactionIds,
    };
  }

  function validateBackupObject(backup) {
    assertExactKeys(backup, ['format', 'version', 'profile', 'manualTransactions', 'goalProgress', 'deletedDemoTransactionIds'], 'Backup');
    if (backup.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION) fail('Unsupported backup format.');
    assertExactKeys(backup.profile, ['name'], 'Backup profile');
    assertText(backup.profile.name, 60, 'Profile name');
    assertArray(backup.manualTransactions, MAX_MANUAL_TRANSACTIONS, 'Manual transactions');
    for (const transaction of backup.manualTransactions) {
      assertExactKeys(transaction, ['desc', 'category', 'amount', 'accountAlias', 'date'], 'Manual transaction');
      assertText(transaction.desc, 80, 'Transaction description');
      if (!CATEGORIES.has(transaction.category)) fail('Transaction category is invalid.');
      const amount = assertFiniteNumber(transaction.amount, -MAX_MONEY, MAX_MONEY, 'Transaction amount');
      if (amount === 0 || (transaction.category === 'income') !== (amount > 0)) fail('Transaction sign is invalid.');
      if (typeof transaction.accountAlias !== 'string' || !SAFE_ALIAS.test(transaction.accountAlias)) fail('Account alias is invalid.');
      assertDate(transaction.date, 'Transaction date');
    }
    assertArray(backup.goalProgress, MAX_GOALS, 'Goal progress');
    for (const goal of backup.goalProgress) {
      assertExactKeys(goal, ['goalAlias', 'contribution'], 'Goal progress');
      if (typeof goal.goalAlias !== 'string' || !/^goal-[1-9][0-9]{0,2}$/.test(goal.goalAlias)) fail('Goal alias is invalid.');
      assertFiniteNumber(goal.contribution, 0, MAX_MONEY, 'Goal contribution');
    }
    assertArray(backup.deletedDemoTransactionIds, 1_000, 'Deleted transaction ids');
    backup.deletedDemoTransactionIds.forEach(id => assertSafeId(id, 'Deleted transaction id'));
  }

  function restoreBackupText(text, seedFactory) {
    const backup = parseJsonStrict(text);
    validateBackupObject(backup);
    const mode = getBuildMode();
    if (mode !== 'demo') return emptyWorkspace(mode);
    const workspace = trustedDemoWorkspace(seedFactory);
    const accountByAlias = new Map(workspace.accounts.map((account, index) => [`local-account-${index + 1}`, account.id]));
    const goalByAlias = new Map(workspace.goals.map((goal, index) => [`goal-${index + 1}`, goal]));
    const trustedTransactionIds = new Set(workspace.tx.map(transaction => transaction.id));
    const deleted = new Set(backup.deletedDemoTransactionIds);
    if ([...deleted].some(id => !trustedTransactionIds.has(id))) fail('Deleted transaction id is invalid.');
    workspace.tx = workspace.tx.filter(transaction => !deleted.has(transaction.id));
    const existingIds = new Set(workspace.tx.map(transaction => transaction.id));
    for (const transaction of backup.manualTransactions) {
      const account = accountByAlias.get(transaction.accountAlias);
      if (!account) fail('Account alias is unknown.');
      workspace.tx.push({
        id: nextManualId(existingIds),
        desc: transaction.desc.trim(),
        category: transaction.category,
        amount: transaction.amount,
        account,
        date: transaction.date,
        status: 'Posted',
        source: 'Manual',
      });
    }
    const seenGoals = new Set();
    for (const progress of backup.goalProgress) {
      if (seenGoals.has(progress.goalAlias)) fail('Duplicate goal progress.');
      seenGoals.add(progress.goalAlias);
      const goal = goalByAlias.get(progress.goalAlias);
      if (!goal || progress.contribution > goal.target - goal.saved) fail('Goal contribution is invalid.');
      goal.saved += progress.contribution;
    }
    workspace.name = backup.profile.name.trim();
    workspace.deletedDemoTransactionIds = [...deleted].sort();
    return workspace;
  }

  function manualTransaction(input, workspace) {
    if (!isPlainObject(input)) fail('Transaction input is invalid.');
    const type = input.type;
    if (!['expense', 'income'].includes(type)) fail('Transaction type is invalid.');
    const amount = Math.abs(Number(input.amount));
    assertFiniteNumber(amount, 0.01, MAX_MONEY, 'Transaction amount');
    const desc = assertText(input.desc, 80, 'Transaction description');
    const date = assertDate(input.date, 'Transaction date');
    const account = assertSafeId(input.account, 'Transaction account');
    if (!workspace.accounts.some(candidate => candidate.id === account)) fail('Transaction account is unknown.');
    const category = type === 'income' ? 'income' : input.category;
    if (!CATEGORIES.has(category) || (type === 'expense' && category === 'income')) fail('Transaction category is invalid.');
    return {
      id: nextManualId(new Set(workspace.tx.map(transaction => transaction.id))),
      desc,
      category,
      amount: type === 'income' ? amount : -amount,
      account,
      date,
      status: 'Posted',
      source: 'Manual',
    };
  }

  function contributionAmount(value, goal) {
    const amount = Math.abs(Number(value));
    assertFiniteNumber(amount, 1, MAX_MONEY, 'Contribution amount');
    if (!goal || amount > goal.target - goal.saved) fail('Contribution exceeds the remaining goal.');
    return amount;
  }

  const api = Object.freeze({
    BACKUP_FORMAT,
    BACKUP_VERSION,
    MAX_BACKUP_BYTES,
    WORKSPACE_VERSION,
    createBackup,
    createWorkspaceForMode,
    contributionAmount,
    getBuildMode,
    loadWorkspace,
    manualTransaction,
    restoreBackupText,
  });

  Object.defineProperty(global, 'WealthDataBoundary', {
    configurable: false,
    enumerable: true,
    value: api,
    writable: false,
  });
})(typeof globalThis === 'object' ? globalThis : self);
