const { Pool } = require('pg');
const crypto = require('crypto');

let pool = null;
const DEFAULT_AUTOMATIC_RETENTION = 48;
const SNAPSHOT_TYPES = new Set(['automatic', 'manual', 'emergency']);

class StateConflictError extends Error {
  constructor(expectedVersion, actualVersion) {
    super('Application state version conflict.');
    this.name = 'StateConflictError';
    this.code = 'STATE_VERSION_CONFLICT';
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
  }
}

class CommitOutcomeUnknownError extends Error {
  constructor(cause) {
    super('Commit outcome is unknown; inspect state before retrying.');
    this.name = 'CommitOutcomeUnknownError';
    this.code = 'COMMIT_OUTCOME_UNKNOWN';
    this.cause = cause;
  }
}

function normalizeConnectionString(connectionString) {
  const parsed = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection string.');
  }
  if (parsed.searchParams.get('sslmode') === 'require') parsed.searchParams.set('sslmode', 'verify-full');
  return parsed.toString();
}

async function initialize(connectionString) {
  if (!connectionString) return null;
  if (pool) throw new Error('PostgreSQL store is already initialized.');
  const nextPool = new Pool({
    connectionString: normalizeConnectionString(connectionString), max: 3,
    connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000,
    keepAlive: true, application_name: 'pmqa7-executive-finance'
  });
  nextPool.on('error', (error) => console.error('PostgreSQL connection pool error:', error.message));
  try {
    await nextPool.query('SELECT 1');
    await nextPool.query(`CREATE TABLE IF NOT EXISTS pmqa7_app_state (
      id SMALLINT PRIMARY KEY CHECK (id = 1), payload JSONB NOT NULL,
      version BIGINT NOT NULL DEFAULT 1, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await nextPool.query('ALTER TABLE pmqa7_app_state ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1');
    await nextPool.query(`CREATE TABLE IF NOT EXISTS pmqa7_db_snapshots (
      id TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      payload JSONB NOT NULL, snapshot_type TEXT NOT NULL DEFAULT 'automatic',
      pinned BOOLEAN NOT NULL DEFAULT FALSE
    )`);
    await nextPool.query("ALTER TABLE pmqa7_db_snapshots ADD COLUMN IF NOT EXISTS snapshot_type TEXT NOT NULL DEFAULT 'automatic'");
    await nextPool.query('ALTER TABLE pmqa7_db_snapshots ADD COLUMN IF NOT EXISTS pinned BOOLEAN NOT NULL DEFAULT FALSE');
    pool = nextPool;
    const result = await pool.query('SELECT payload, version FROM pmqa7_app_state WHERE id = 1');
    return result.rows[0] ? { payload: result.rows[0].payload, version: Number(result.rows[0].version) } : null;
  } catch (error) {
    if (pool === nextPool) pool = null;
    await nextPool.end().catch(() => {});
    throw error;
  }
}

function isReady() { return Boolean(pool); }
function requirePool() { if (!pool) throw new Error('PostgreSQL store is not initialized.'); return pool; }

async function getState() {
  const result = await requirePool().query('SELECT payload, version, updated_at FROM pmqa7_app_state WHERE id = 1');
  if (!result.rows[0]) return null;
  return { payload: result.rows[0].payload, version: Number(result.rows[0].version), updatedAt: result.rows[0].updated_at };
}

async function createInitialState(payload) {
  const db = requirePool();
  await db.query(`INSERT INTO pmqa7_app_state (id, payload, version, updated_at)
    VALUES (1, $1::jsonb, 1, NOW()) ON CONFLICT (id) DO NOTHING`, [JSON.stringify(payload)]);
  return (await getState()) || { payload, version: 1 };
}

function normalizeSnapshot(snapshot, fallbackPayload) {
  if (!snapshot?.id) return null;
  const type = snapshot.type || 'automatic';
  if (!SNAPSHOT_TYPES.has(type)) throw new TypeError('Invalid snapshot type.');
  return { id: snapshot.id, payload: snapshot.payload ?? fallbackPayload, type, pinned: Boolean(snapshot.pinned) };
}

async function insertSnapshot(client, snapshot) {
  if (!snapshot) return;
  await client.query(`INSERT INTO pmqa7_db_snapshots (id, created_at, payload, snapshot_type, pinned)
    VALUES ($1, NOW(), $2::jsonb, $3, $4)`,
  [snapshot.id, JSON.stringify(snapshot.payload), snapshot.type, snapshot.pinned]);
}

async function pruneAutomatic(client, retention) {
  const keep = Math.max(0, Number.isInteger(retention) ? retention : DEFAULT_AUTOMATIC_RETENTION);
  await client.query(`DELETE FROM pmqa7_db_snapshots
    WHERE snapshot_type = 'automatic' AND pinned = FALSE AND id IN (
      SELECT id FROM pmqa7_db_snapshots WHERE snapshot_type = 'automatic' AND pinned = FALSE
      ORDER BY created_at DESC, id DESC OFFSET $1
    )`, [keep]);
}

async function runTransaction(work) {
  const client = await requirePool().connect();
  let commitStarted = false;
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(7342301)');
    const result = await work(client);
    commitStarted = true;
    await client.query('COMMIT');
    return result;
  } catch (error) {
    if (commitStarted) throw new CommitOutcomeUnknownError(error);
    try { await client.query('ROLLBACK'); } catch (rollbackError) { error.rollbackError = rollbackError; }
    throw error;
  } finally { client.release(); }
}

async function saveState(payload, expectedVersion, snapshot, options = {}) {
  if (typeof expectedVersion !== 'number' || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    throw new TypeError('expectedVersion must be a positive safe integer.');
  }
  const snapshotRecord = normalizeSnapshot(snapshot, payload);
  return runTransaction(async (client) => {
    const current = await client.query('SELECT payload, version FROM pmqa7_app_state WHERE id = 1 FOR UPDATE');
    const currentRow = current.rows[0];
    const actual = currentRow ? Number(currentRow.version) : 0;
    if (actual !== expectedVersion) throw new StateConflictError(expectedVersion, actual);
    if (!currentRow) throw new Error('Application state does not exist; initialize or import it before saving.');

    if (snapshotRecord) await insertSnapshot(client, snapshotRecord);

    // Capture the exact pre-update state in the same transaction as the write.
    // This avoids snapshots containing a stale or already-mutated in-memory payload.
    if (options.automaticSnapshot && snapshotRecord?.type !== 'automatic') {
      const intervalMs = Number.isFinite(options.automaticSnapshot.intervalMs)
        ? Math.max(0, options.automaticSnapshot.intervalMs) : 10 * 60 * 1000;
      const latest = await client.query(`SELECT created_at FROM pmqa7_db_snapshots
        WHERE snapshot_type = 'automatic' ORDER BY created_at DESC, id DESC LIMIT 1`);
      const lastCreatedAt = latest.rows[0]?.created_at ? new Date(latest.rows[0].created_at).getTime() : 0;
      if (!lastCreatedAt || Date.now() - lastCreatedAt >= intervalMs) {
        const snapshotId = options.automaticSnapshot.id ||
          'db-auto-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomUUID() + '.json';
        await insertSnapshot(client, {
          id: snapshotId,
          payload: currentRow.payload,
          type: 'automatic',
          pinned: false
        });
      }
    }

    const updated = await client.query(`UPDATE pmqa7_app_state SET payload = $1::jsonb,
      version = version + 1, updated_at = NOW() WHERE id = 1
      RETURNING payload, version, updated_at`, [JSON.stringify(payload)]);
    await pruneAutomatic(client, options.automaticRetention);
    const row = updated.rows[0];
    return { payload: row.payload, version: Number(row.version), updatedAt: row.updated_at };
  });
}

async function createSnapshot(id, payload, options = {}) {
  const snapshot = normalizeSnapshot({ id, payload, type: options.type || 'manual', pinned: options.pinned }, payload);
  return runTransaction(async (client) => {
    const current = await client.query('SELECT payload, version FROM pmqa7_app_state WHERE id = 1 FOR UPDATE');
    if (!current.rows[0]) throw new Error('Application state does not exist.');
    const actual = Number(current.rows[0].version);
    if (options.expectedVersion !== undefined && actual !== options.expectedVersion) {
      throw new StateConflictError(options.expectedVersion, actual);
    }
    const result = await client.query(`INSERT INTO pmqa7_db_snapshots
      (id, created_at, payload, snapshot_type, pinned)
      VALUES ($1, NOW(), $2::jsonb, $3, $4)
      RETURNING id, created_at, snapshot_type, pinned, octet_length(payload::text) AS size_bytes`,
    [snapshot.id, JSON.stringify(payload === undefined ? current.rows[0].payload : snapshot.payload), snapshot.type, snapshot.pinned]);
    if (snapshot.type === 'automatic') await pruneAutomatic(client, options.automaticRetention);
    return result.rows[0];
  });
}

async function restoreSnapshot(id, expectedVersion, emergencyId, options = {}) {
  if (typeof expectedVersion !== 'number' || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    throw new TypeError('expectedVersion must be a positive safe integer.');
  }
  if (!emergencyId) throw new TypeError('emergencyId is required.');
  return runTransaction(async (client) => {
    const current = await client.query('SELECT payload, version FROM pmqa7_app_state WHERE id = 1 FOR UPDATE');
    const row = current.rows[0];
    const actual = row ? Number(row.version) : 0;
    if (actual !== expectedVersion) throw new StateConflictError(expectedVersion, actual);
    if (!row) throw new Error('Application state does not exist.');
    const source = await client.query('SELECT payload FROM pmqa7_db_snapshots WHERE id = $1', [id]);
    if (!source.rows[0]) throw new Error('Snapshot not found.');
    await insertSnapshot(client, { id: emergencyId, payload: row.payload, type: 'emergency', pinned: true });
    const restorePayload = options.payloadOverride ?? source.rows[0].payload;
    const restored = await client.query(`UPDATE pmqa7_app_state SET payload = $1::jsonb,
      version = version + 1, updated_at = NOW() WHERE id = 1 RETURNING payload, version, updated_at`,
    [JSON.stringify(restorePayload)]);
    await pruneAutomatic(client, options.automaticRetention);
    const result = restored.rows[0];
    return { payload: result.payload, version: Number(result.version), updatedAt: result.updated_at, emergencySnapshotId: emergencyId };
  });
}

async function setSnapshotPinned(id, pinned) {
  return runTransaction(async (client) => {
    const result = await client.query(
      'UPDATE pmqa7_db_snapshots SET pinned = $2 WHERE id = $1 RETURNING id, pinned',
      [id, Boolean(pinned)]
    );
    return result.rows[0] || null;
  });
}

async function listSnapshots() {
  const result = await requirePool().query(`SELECT id, created_at, payload, snapshot_type, pinned,
    octet_length(payload::text) AS size_bytes FROM pmqa7_db_snapshots ORDER BY created_at DESC, id DESC`);
  return result.rows;
}
async function getSnapshot(id) {
  const result = await requirePool().query('SELECT payload FROM pmqa7_db_snapshots WHERE id = $1', [id]);
  return result.rows[0]?.payload ?? null;
}
async function getVectorDbChunkByKey(chunkKey) {
  if (typeof chunkKey !== 'string' || !/^cat7-v3-p\d+$/.test(chunkKey)) return null;
  const result = await requirePool().query('SELECT chunk_key, page_start, page_end, section_title, dimension, indicator_no, content FROM pmqa7_vector_chunks WHERE source_key = $1 AND chunk_key = $2 LIMIT 1', ['pmqa7-cat7-indicators-pdf-20261222-v3', chunkKey]);
  return result.rows[0] || null;
}

async function close() { if (!pool) return; const activePool = pool; pool = null; await activePool.end(); }

module.exports = { initialize, isReady, getState, getVectorDbChunkByKey, createInitialState, saveState, createSnapshot,
  restoreSnapshot, setSnapshotPinned, listSnapshots, getSnapshot, close,
  StateConflictError, CommitOutcomeUnknownError };
