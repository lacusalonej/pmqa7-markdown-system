const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

let state;
let snapshots;
let failQuery;

class FakeClient {
  async query(sql, params = []) {
    const q = sql.replace(/\s+/g, ' ').trim();
    if (q === 'SELECT 1' || q.startsWith('CREATE TABLE') || q.startsWith('ALTER TABLE')) return { rows: [] };
    if (q === 'BEGIN') { this.before = { state: structuredClone(state), snapshots: structuredClone(snapshots) }; return { rows: [] }; }
    if (q === 'COMMIT') { if (failQuery === 'COMMIT') { failQuery = null; throw new Error('simulated commit connection loss'); } return { rows: [] }; }
    if (q === 'ROLLBACK') { if (this.before) { state = this.before.state; snapshots = this.before.snapshots; } return { rows: [] }; }
    if (q.includes('pg_advisory_xact_lock')) return { rows: [] };
    if (failQuery && q.includes(failQuery)) { failQuery = null; throw new Error('simulated query failure'); }
    if (q.startsWith('SELECT version FROM pmqa7_app_state')) return { rows: state ? [{ version: state.version }] : [] };
    if (q.startsWith('SELECT payload, version, updated_at FROM pmqa7_app_state')) return { rows: state ? [{ ...state }] : [] };
    if (q.startsWith('SELECT payload, version FROM pmqa7_app_state')) return { rows: state ? [{ ...state }] : [] };
    if (q.startsWith('SELECT payload FROM pmqa7_db_snapshots')) return { rows: snapshots.has(params[0]) ? [{ payload: snapshots.get(params[0]).payload }] : [] };
    if (q.startsWith('INSERT INTO pmqa7_db_snapshots')) {
      if (snapshots.has(params[0])) throw new Error('duplicate snapshot');
      snapshots.set(params[0], { id: params[0], payload: JSON.parse(params[1]), type: params[2], pinned: params[3] });
      return { rows: [{ id: params[0] }] };
    }
    if (q.startsWith('INSERT INTO pmqa7_app_state')) {
      if (!state) state = { payload: JSON.parse(params[0]), version: 1, updated_at: new Date() };
      else state = { payload: JSON.parse(params[0]), version: state.version + 1, updated_at: new Date() };
      return { rows: [{ ...state }] };
    }
    if (q.startsWith('UPDATE pmqa7_app_state')) { state = { payload: JSON.parse(params[0]), version: state.version + 1, updated_at: new Date() }; return { rows: [{ ...state }] }; }
    if (q.startsWith('DELETE FROM pmqa7_db_snapshots')) {
      const automatic = [...snapshots.values()].filter(s => s.type === 'automatic' && !s.pinned);
      const keep = params[0];
      automatic.slice(keep).forEach(s => snapshots.delete(s.id));
      return { rows: [] };
    }
    throw new Error('Unhandled fake SQL: ' + q);
  }
  release() {}
}

class FakePool {
  on() {}
  async query(sql, params = []) { return new FakeClient().query(sql, params); }
  async connect() { return new FakeClient(); }
  async end() {}
}

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'pg') return { Pool: FakePool };
  return originalLoad.call(this, request, parent, isMain);
};
const store = require('../database/postgres-store');
Module._load = originalLoad;

test.beforeEach(async () => {
  state = null; snapshots = new Map(); failQuery = null;
  await store.close();
  await store.initialize('postgres://test:fake@localhost/fake');
  await store.createInitialState({ left: 0, right: 0 });
});
test.after(async () => store.close());

test('rejects stale concurrent write and preserves first writer data', async () => {
  const a = await store.saveState({ left: 1, right: 0 }, 1);
  await assert.rejects(store.saveState({ left: 0, right: 1 }, 1), { code: 'STATE_VERSION_CONFLICT' });
  assert.deepEqual((await store.getState()).payload, { left: 1, right: 0 });
  assert.equal(a.version, 2);
});

test('snapshot and restore preserve emergency state atomically', async () => {
  await store.createSnapshot('manual-1', { left: 7, right: 8 }, { type: 'manual', pinned: true });
  const restored = await store.restoreSnapshot('manual-1', 1, 'emergency-1');
  assert.deepEqual(restored.payload, { left: 7, right: 8 });
  assert.deepEqual(snapshots.get('emergency-1'), { id: 'emergency-1', payload: { left: 0, right: 0 }, type: 'emergency', pinned: true });
});

test('rolls back state and snapshot when a query fails', async () => {
  failQuery = 'UPDATE pmqa7_app_state';
  await assert.rejects(store.restoreSnapshot('absent', 1, 'emergency-2'));
  assert.deepEqual((await store.getState()).payload, { left: 0, right: 0 });
  assert.equal(snapshots.has('emergency-2'), false);
});

test('retains pinned and non-automatic snapshots while pruning old automatic ones', async () => {
  await store.createSnapshot('pinned-auto', { p: 1 }, { type: 'automatic', pinned: true });
  await store.createSnapshot('manual-keep', { p: 2 }, { type: 'manual' });
  await store.createSnapshot('auto-1', { p: 3 }, { type: 'automatic', automaticRetention: 1 });
  await store.createSnapshot('auto-2', { p: 4 }, { type: 'automatic', automaticRetention: 1 });
  assert.equal(snapshots.has('pinned-auto'), true);
  assert.equal(snapshots.has('manual-keep'), true);
  assert.equal(Number(snapshots.has('auto-1')) + Number(snapshots.has('auto-2')), 1);
});

test('does not retry an ambiguous commit', async () => {
  failQuery = 'COMMIT';
  await assert.rejects(store.saveState({ left: 9 }, 1), { code: 'COMMIT_OUTCOME_UNKNOWN' });
  assert.equal((await store.getState()).version, 2);
});
