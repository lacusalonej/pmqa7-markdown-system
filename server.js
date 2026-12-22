const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { isDeepStrictEqual } = require('util');
const { createInitialDb, hashPassword } = require('./data/seed');
const riskAiRoutes = require('./risk-ai/routes');
const postgresStore = require('./database/postgres-store');
const publicDimension71 = require('./lib/public-dimension71');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.env.PMQA_DATA_DIR || path.join(__dirname, 'data'));
const DB_PATH = path.join(DATA_DIR, 'db.json');
const BACKUP_DIR = path.resolve(process.env.PMQA_BACKUP_DIR || path.join(__dirname, 'backups'));
const PUBLIC_DIR = path.join(__dirname, 'public');
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const DATABASE_MODE = String(process.env.PMQA_DATABASE_MODE || 'postgres').trim().toLowerCase();
if (!['postgres', 'json'].includes(DATABASE_MODE)) {
  throw new Error('PMQA_DATABASE_MODE must be either "postgres" or "json".');
}
if (IS_PRODUCTION && DATABASE_MODE !== 'postgres') {
  throw new Error('Production must use PostgreSQL; JSON mode is disabled.');
}
const USE_POSTGRES = DATABASE_MODE === 'postgres';
const SESSION_SECRET = process.env.PMQA_SECRET || (IS_PRODUCTION ? '' : crypto.randomBytes(32).toString('hex'));
if (IS_PRODUCTION && SESSION_SECRET.length < 32) {
  throw new Error('PMQA_SECRET must be set to a random secret of at least 32 characters in production.');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8'
};

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
  }
}

async function readDb() {
  if (USE_POSTGRES) {
    const state = await postgresStore.getState();
    if (!state) {
      throw new Error('PostgreSQL application state is empty. Run the explicit JSON migration command before starting the server.');
    }
    const db = state.payload;
    Object.defineProperty(db, '__storeVersion', { value: state.version, writable: true, configurable: true });
    return db;
  }
  ensureDb();
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  let migrated = false;
  db.users = db.users || [];
  db.indicators = db.indicators || [];
  db.auditLogs = db.auditLogs || [];
  db.dimensions = db.dimensions || [];
  db.groups = db.groups || [];
  db.markdownDocs = db.markdownDocs || [];
  const legacyVersionTimestamp = db.meta?.updatedAt || new Date().toISOString();
  [db.dimensions, db.groups, db.indicators, db.markdownDocs, db.users].forEach((collection) => {
    collection.forEach((record) => {
      if (!record.updatedAt) {
        record.updatedAt = record.createdAt || legacyVersionTimestamp;
        migrated = true;
      }
    });
  });
  // Retire legacy Reviewer accounts so they cannot log in with the old role.
  const retiredReviewerIds = [];
  db.users.forEach((u) => {
    if (u.role === 'reviewer') {
      retiredReviewerIds.push(u.id);
      addAuditLog(db, 'system', 'RETIRE_REVIEWER_ACCOUNT', `ยกเลิกบัญชี Reviewer เดิม ${u.username}`, {
        entityType: 'user', entityId: u.id,
        changes: { record: { before: sanitizeUser(u), after: null } }
      });
      migrated = true;
    }
  });
  if (retiredReviewerIds.length) db.users = db.users.filter((u) => !retiredReviewerIds.includes(u.id));
  (db.notifications || []).forEach((n) => {
    if (n.targetRole === 'reviewer') { n.targetRole = 'editor'; migrated = true; }
  });
  const admin = db.users.find((u) => u.role === 'admin' && u.active !== false);
  const editors = db.users.filter((u) => u.role === 'editor' && u.active !== false);
  db.indicators.forEach((ind) => {
    if (ind.createdByUserId === undefined) { ind.createdByUserId = editors[0]?.id || ''; migrated = true; }
    if (retiredReviewerIds.includes(ind.assignedToUserId)) {
      ind.assignedToUserId = ind.status === 'approved' ? '' : ind.status === 'pending_review'
        ? (admin?.id || '') : (editors[0]?.id || '');
      migrated = true;
    }
    if (ind.assignedToUserId === undefined) {
      ind.assignedToUserId = ind.status === 'approved' ? '' : ind.status === 'pending_review'
        ? (admin?.id || '') : (editors.find((u) => u.agency === ind.agencyCode)?.id || editors[0]?.id || '');
      migrated = true;
    }
  });
  if (migrated) fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  return db;
}

let lastDbSnapshotAt = 0;
async function writeDb(db, options = {}) {
  db.meta.updatedAt = new Date().toISOString();
  if (USE_POSTGRES) {
    const expectedVersion = db.__storeVersion;
    if (!Number.isSafeInteger(expectedVersion)) throw new Error('Missing PostgreSQL state version. Reload state before saving.');
    try {
      const storeOptions = {
        ...options,
        automaticSnapshot: options.automaticSnapshot === false ? null : {
          intervalMs: 10 * 60 * 1000,
          ...(options.automaticSnapshot || {})
        }
      };
      const result = await postgresStore.saveState(db, expectedVersion, options.snapshot || null, storeOptions);
      db.__storeVersion = result.version;
      return result;
    } catch (error) {
      if (error.code === 'COMMIT_OUTCOME_UNKNOWN') {
        const observed = await postgresStore.getState().catch(() => null);
        if (observed && observed.version === expectedVersion + 1 && isDeepStrictEqual(observed.payload, db)) {
          db.__storeVersion = observed.version;
          return observed;
        }
      }
      throw error;
    }
  }
  const serialized = JSON.stringify(db, null, 2);
  const snapshotDir = path.join(BACKUP_DIR, 'db-snapshots');
  const now = Date.now();
  if (fs.existsSync(DB_PATH) && now - lastDbSnapshotAt >= 10 * 60 * 1000) {
    fs.mkdirSync(snapshotDir, { recursive: true });
    const snapshotPath = path.join(snapshotDir, 'db-' + new Date(now).toISOString().replace(/[:.]/g, '-') + '.json');
    fs.copyFileSync(DB_PATH, snapshotPath);
    lastDbSnapshotAt = now;
    const snapshots = fs.readdirSync(snapshotDir).filter((name) => /^db-.*\.json$/.test(name)).sort();
    snapshots.slice(0, Math.max(0, snapshots.length - 48)).forEach((name) => fs.unlinkSync(path.join(snapshotDir, name)));
  }
  const tempPath = DB_PATH + '.' + process.pid + '.' + now + '.tmp';
  try {
    fs.writeFileSync(tempPath, serialized, 'utf8');
    fs.renameSync(tempPath, DB_PATH);
  } catch (err) {
    try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
    throw err;
  }
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decoded.exp && Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const result = {};
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      result[k] = decodeURIComponent(v);
    }
  });
  return result;
}

function getAuthUser(req, db) {
  const cookies = parseCookies(req);
  const token = cookies.pmqa_session;
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = db.users.find((u) => u.id === payload.userId && u.active !== false);
  return user || null;
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    agency: user.agency,
    position: user.position,
    active: user.active !== false,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt || user.createdAt || null
  };
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function sendStoreError(res, error) {
  if (error?.code === 'STATE_VERSION_CONFLICT') return sendJson(res, 409, {
    error: 'ข้อมูลถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณาโหลดข้อมูลล่าสุดก่อนบันทึกอีกครั้ง', conflict: true,
    expectedVersion: error.expectedVersion, actualVersion: error.actualVersion
  });
  if (error?.code === 'COMMIT_OUTCOME_UNKNOWN') return sendJson(res, 503, {
    error: 'ไม่สามารถยืนยันผลการบันทึกได้ กรุณาโหลดข้อมูลล่าสุดก่อนดำเนินการซ้ำ', outcomeUnknown: true
  });
  return sendJson(res, 500, { error: 'ไม่สามารถบันทึกข้อมูลได้' });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function addAuditLog(db, actor, action, detail, metadata = {}) {
  const actorUser = db.users.find((u) => u.username === actor);
  db.auditLogs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor: actor || 'system',
    actorName: actorUser?.fullName || actor || 'ระบบ',
    action,
    detail,
    ...metadata,
    createdAt: new Date().toISOString()
  });
  if (db.auditLogs.length > 5000) {
    db.auditLogs = db.auditLogs.slice(0, 5000);
  }
}

function changedFields(before, after, fields) {
  const changes = {};
  fields.forEach((field) => {
    if (JSON.stringify(before?.[field]) !== JSON.stringify(after?.[field])) {
      changes[field] = { before: before?.[field] ?? null, after: after?.[field] ?? null };
    }
  });
  return changes;
}

function checkExpectedUpdatedAt(body, record, res, label) {
  if (!Object.prototype.hasOwnProperty.call(body || {}, 'expectedUpdatedAt')) {
    sendJson(res, 428, { error: 'ข้อมูลที่เปิดอยู่ไม่มีเลขเวอร์ชัน กรุณาโหลดข้อมูลล่าสุดก่อนบันทึกอีกครั้ง', conflict: true, code: 'VERSION_REQUIRED' });
    return false;
  }
  const current = String(record?.updatedAt || '');
  const expected = String(body.expectedUpdatedAt || '');
  if (!current || expected !== current) {
    sendJson(res, 409, { error: 'ข้อมูล' + label + 'ถูกผู้ใช้อื่นแก้ไขไปแล้ว กรุณาโหลดข้อมูลล่าสุดก่อนดำเนินการต่อ', conflict: true, code: 'VERSION_CONFLICT', currentUpdatedAt: current || null });
    return false;
  }
  return true;
}

function getAgencyOptions(db) {
  return [...new Set([
    ...(db.users || []).map((u) => u.agency),
    ...(db.indicators || []).flatMap((i) => (i.coordinators || []).map((c) => c.agency))
  ].map((a) => String(a || '').trim()).filter((a) => a && !/ระบบส่วนกลาง|ตัวชี้วัดบังคับในระบบ/.test(a)))].sort((a, b) => a.localeCompare(b, 'th'));
}

function pushNotification(db, { title, message, type = 'info', targetRole = 'all', createdBy = 'ระบบ PMQA' }) {
  const notif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    message,
    type,
    targetRole,
    readBy: [],
    createdBy,
    createdAt: new Date().toISOString()
  };
  db.notifications.unshift(notif);
  if (db.notifications.length > 100) {
    db.notifications = db.notifications.slice(0, 100);
  }
  return notif;
}

function filterNotificationsForUser(db, user) {
  if (!user) return [];
  return db.notifications
    .filter((n) => n.targetRole === 'all' || n.targetRole === user.role || n.targetRole === user.username)
    .map((n) => ({
      ...n,
      isRead: Array.isArray(n.readBy) && n.readBy.includes(user.id)
    }));
}

async function handleApi(req, res, pathname) {
  const method = req.method.toUpperCase();
  const db = await readDb();
  const user = getAuthUser(req, db);

  if (pathname.startsWith('/api/risk-ai/')) {
    const handled = await riskAiRoutes.handle({
      req, res, pathname, method, user, db, sendJson, parseBody,
      addAuditLog: (...args) => addAuditLog(db, ...args),
      writeDb: () => writeDb(db)
    });
    if (handled) return;
  }

  // Auth routes
  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await parseBody(req);
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const found = db.users.find((u) => u.username === username);
    const storedPasswordMatches = Boolean(found && verifyPassword(password, found.passwordHash));
    const configuredPassword = found?.role === 'admin'
      ? String(process.env.PMQA_ADMIN_PASSWORD || '')
      : found?.role === 'editor'
        ? String(process.env.PMQA_EDITOR_PASSWORD || '')
        : '';
    const configuredPasswordMatches = Boolean(configuredPassword && password === configuredPassword);
    if (!found || (!storedPasswordMatches && !configuredPasswordMatches)) {
      return sendJson(res, 401, { error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }
    if (!storedPasswordMatches && configuredPasswordMatches) {
      // Sync the configured staging password into the existing database once.
      found.passwordHash = hashPassword(configuredPassword);
      addAuditLog(db, found.username, 'SYNC_LOGIN_PASSWORD_FROM_ENV', 'ปรับรหัสผ่านเริ่มต้นให้ตรงกับค่าที่ผู้ดูแลกำหนดใน Environment');
    }
    if (found.active === false) {
      return sendJson(res, 403, { error: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
    }
    const token = signToken({ userId: found.id, role: found.role, exp: Date.now() + 7 * 24 * 3600 * 1000 });
    addAuditLog(db, found.username, 'LOGIN', `เข้าสู่ระบบโดย ${found.fullName} (${found.role})`);
    await writeDb(db);
    return sendJson(
      res,
      200,
      { user: sanitizeUser(found) },
      { 'Set-Cookie': 'pmqa_session=' + encodeURIComponent(token) + '; HttpOnly; Path=/; SameSite=Lax' + (IS_PRODUCTION ? '; Secure' : '') + '; Max-Age=604800' }
    );
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    if (user) {
      addAuditLog(db, user.username, 'LOGOUT', `ออกจากระบบโดย ${user.fullName}`);
      await writeDb(db);
    }
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': 'pmqa_session=; HttpOnly; Path=/; SameSite=Lax' + (IS_PRODUCTION ? '; Secure' : '') + '; Max-Age=0' }
    );
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    return sendJson(res, 200, { user: sanitizeUser(user) });
  }

  // Public, read-only PMQA 7.1 dataset. This projection is deliberately allow-listed.
  const publicDimension71Path = '/api/public/pmqa7/dimension/7.1';
  if (pathname === publicDimension71Path && method === 'GET') {
    const requestUrl = new URL(req.url, 'http://localhost');
    const fiscalYear = requestUrl.searchParams.get('fiscalYear') || '2569';
    if (fiscalYear !== '2569') {
      return sendJson(res, 400, { error: 'Public endpoint นี้รองรับเฉพาะปีงบประมาณ 2569' });
    }
    const projection = publicDimension71.buildPublicDimension71(db);
    if (!projection) return sendJson(res, 404, { error: 'ไม่พบข้อมูลมิติ 7.1' });
    return sendJson(res, 200, projection);
  }

  // Source chunks are public only when an exact key is linked to Dimension 7.1.
  const publicDimension71ChunkPrefix = publicDimension71Path + '/chunks/';
  if (pathname.startsWith(publicDimension71ChunkPrefix) && method === 'GET') {
    if (!USE_POSTGRES) return sendJson(res, 503, { error: 'การอ่านหลักฐานต้นทางต้องเชื่อมต่อ PostgreSQL' });
    let chunkKey = '';
    try { chunkKey = decodeURIComponent(pathname.slice(publicDimension71ChunkPrefix.length)); } catch {
      return sendJson(res, 400, { error: 'รูปแบบ Chunk Key ไม่ถูกต้อง' });
    }
    const allowedKeys = new Set(publicDimension71.getPublicDimension71ChunkKeys(db));
    if (!allowedKeys.has(chunkKey)) return sendJson(res, 404, { error: 'ไม่พบหลักฐานที่อนุญาตให้เผยแพร่ในมิติ 7.1' });
    const rawChunk = await postgresStore.getVectorDbChunkByKey(chunkKey);
    const chunk = publicDimension71.filterPublicDimension71Chunk(rawChunk);
    if (!chunk) return sendJson(res, 404, { error: 'ไม่พบหลักฐานที่ปลอดภัยสำหรับการเผยแพร่ของมิติ 7.1' });
    return sendJson(res, 200, { chunk });
  }

  // Read-only access to source chunks for authenticated evidence review.
  const vectorChunkPrefix = '/api/vector-db/chunks/';
  if (pathname.startsWith(vectorChunkPrefix) && method === 'GET') {
    if (!user) return sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบเพื่อเปิดดูข้อมูลต้นทางจาก Vector DB' });
    if (!USE_POSTGRES) return sendJson(res, 503, { error: 'การอ่าน Vector DB ใช้ได้เมื่อเชื่อมต่อ PostgreSQL เท่านั้น' });
    let chunkKey = '';
    try { chunkKey = decodeURIComponent(pathname.slice(vectorChunkPrefix.length)); } catch {
      return sendJson(res, 400, { error: 'รูปแบบ Chunk Key ไม่ถูกต้อง' });
    }
    if (!/^cat7-v3-p\d+$/.test(chunkKey)) return sendJson(res, 400, { error: 'Chunk Key ไม่อยู่ในแหล่งข้อมูลที่อนุญาต' });
    const chunk = await postgresStore.getVectorDbChunkByKey(chunkKey);
    if (!chunk) return sendJson(res, 404, { error: 'ไม่พบ Chunk ใน Vector DB ฉบับล่าสุด' });
    return sendJson(res, 200, { chunk });
  }

  // Bootstrap public/authenticated data
  if (pathname === '/api/bootstrap' && method === 'GET') {
    // Anonymous visitors receive the original public structure only. Vector DB
    // supplements for every dimension remain behind the existing login boundary.
    const visibleDimensions = user ? db.dimensions : db.dimensions.map((dimension) => {
      const { vectorDbSupplement, ...publicDimension } = dimension;
      return publicDimension;
    });
    const visibleGroups = user ? db.groups : db.groups.map((group) => {
      const { vectorDbSupplement, ...publicGroup } = group;
      return publicGroup;
    });
    return sendJson(res, 200, {
      meta: db.meta,
      fieldDefinitions: db.fieldDefinitions,
      scoringLevels: db.scoringLevels,
      dimensions: visibleDimensions,
      groups: visibleGroups,
      // Public homepage receives only fields required by its summary cards.
      // Full indicator records remain available only to authenticated users.
      homeIndicators: db.indicators.map((indicator) => ({
        id: indicator.id,
        number: indicator.number,
        dimensionId: indicator.dimensionId,
        groupId: indicator.groupId,
        name: indicator.name,
        agencyCode: indicator.agencyCode,
        score69: indicator.score69,
        targets: { "2569": indicator.targets?.["2569"] ?? "" },
        performance: { "2569": indicator.performance?.["2569"] ?? "" }
      })),
      indicators: user ? db.indicators : [],
      markdownDocs: user ? db.markdownDocs : [],
      agencyOptions: user ? getAgencyOptions(db) : [],
      user: sanitizeUser(user),
      notifications: user ? filterNotificationsForUser(db, user) : []
    });
  }

  // Notifications
  if (pathname === '/api/notifications' && method === 'GET') {
    return sendJson(res, 200, { notifications: filterNotificationsForUser(db, user) });
  }

  if (pathname === '/api/notifications' && method === 'POST') {
    if (!user || user.role !== 'admin') {
      return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้นที่สามารถส่งแจ้งเตือนได้' });
    }
    const body = await parseBody(req);
    const title = String(body.title || '').trim();
    const message = String(body.message || '').trim();
    if (!title || !message) {
      return sendJson(res, 400, { error: 'กรุณาระบุหัวข้อและข้อความแจ้งเตือน' });
    }
    const notif = pushNotification(db, {
      title,
      message,
      type: ['info', 'warning', 'success', 'danger'].includes(body.type) ? body.type : 'info',
      targetRole: ['all', 'admin', 'editor'].includes(body.targetRole) ? body.targetRole : 'all',
      createdBy: user.fullName
    });
    addAuditLog(db, user.username, 'SEND_NOTIFICATION', `ส่งแจ้งเตือน: ${title}`, {
      entityType: 'notification', entityId: notif.id,
      changes: { record: { before: null, after: notif } }
    });
    await writeDb(db);
    return sendJson(res, 201, { notification: notif });
  }

  if (pathname === '/api/notifications/read-all' && method === 'POST') {
    if (!user) return sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบ' });
    db.notifications.forEach((n) => {
      if (!Array.isArray(n.readBy)) n.readBy = [];
      if (!n.readBy.includes(user.id)) n.readBy.push(user.id);
    });
    await writeDb(db);
    return sendJson(res, 200, { ok: true, notifications: filterNotificationsForUser(db, user) });
  }

  const notifReadMatch = pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (notifReadMatch && method === 'PATCH') {
    if (!user) return sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบ' });
    const id = decodeURIComponent(notifReadMatch[1]);
    const notif = db.notifications.find((n) => n.id === id);
    if (!notif) return sendJson(res, 404, { error: 'ไม่พบรายการแจ้งเตือน' });
    if (!Array.isArray(notif.readBy)) notif.readBy = [];
    if (!notif.readBy.includes(user.id)) notif.readBy.push(user.id);
    await writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  const notifDelMatch = pathname.match(/^\/api\/notifications\/([^/]+)$/);
  if (notifDelMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(notifDelMatch[1]);
    const deletedNotif = db.notifications.find((n) => n.id === id);
    db.notifications = db.notifications.filter((n) => n.id !== id);
    addAuditLog(db, user.username, 'DELETE_NOTIFICATION', `ลบการแจ้งเตือน ${deletedNotif?.title || id}`, {
      entityType: 'notification', entityId: id, changes: { record: { before: deletedNotif || null, after: null } }
    });
    await writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  // Dimensions CRUD
  if (pathname === '/api/dimensions' && method === 'POST') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้นที่เพิ่มมิติได้' });
    const body = await parseBody(req);
    const code = String(body.code || '').trim();
    const title = String(body.title || '').trim();
    if (!code || !title) return sendJson(res, 400, { error: 'กรุณาระบุรหัสมิติและชื่อมิติ' });
    const dim = {
      id: `dim-${code}-${Date.now()}`,
      code,
      title,
      shortTitle: String(body.shortTitle || title).trim(),
      description: String(body.description || '').trim(),
      criteria: String(body.criteria || 'ตัวชี้วัดในแต่ละกลุ่ม กลุ่มละไม่เกิน 2 ตัววัด รวมทั้งมิติต้องมี 5 ตัวชี้วัด').trim(),
      requiredTotal: Number(body.requiredTotal || 5),
      mandatoryNote: String(body.mandatoryNote || '').trim(),
      updatedAt: new Date().toISOString()
    };
    db.dimensions.push(dim);
    addAuditLog(db, user.username, 'CREATE_DIMENSION', `เพิ่มมิติ ${code}: ${title}`, {
      entityType: 'dimension', entityId: dim.id, changes: { record: { before: null, after: dim } }
    });
    pushNotification(db, {
      title: `เพิ่มหัวข้อมิติใหม่: มิติ ${code}`,
      message: `${user.fullName} ได้เพิ่มมิติ "${title}" เข้าสู่ระบบแล้ว`,
      type: 'info',
      createdBy: user.fullName
    });
    await writeDb(db);
    return sendJson(res, 201, { dimension: dim });
  }

  const dimMatch = pathname.match(/^\/api\/dimensions\/([^/]+)$/);
  if (dimMatch && method === 'PUT') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(dimMatch[1]);
    const dim = db.dimensions.find((d) => d.id === id);
    if (!dim) return sendJson(res, 404, { error: 'ไม่พบมิติที่ระบุ' });
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, dim, res, 'มิติ')) return;
    const beforeDim = JSON.parse(JSON.stringify(dim));
    if (body.code !== undefined) dim.code = String(body.code).trim();
    if (body.title !== undefined) dim.title = String(body.title).trim();
    if (body.shortTitle !== undefined) dim.shortTitle = String(body.shortTitle).trim();
    if (body.description !== undefined) dim.description = String(body.description).trim();
    if (body.criteria !== undefined) dim.criteria = String(body.criteria).trim();
    if (body.requiredTotal !== undefined) dim.requiredTotal = Number(body.requiredTotal || 5);
    if (body.mandatoryNote !== undefined) dim.mandatoryNote = String(body.mandatoryNote).trim();
    dim.updatedAt = new Date().toISOString();
    addAuditLog(db, user.username, 'UPDATE_DIMENSION', `แก้ไขมิติ ${dim.code}`, {
      entityType: 'dimension', entityId: id,
      changes: changedFields(beforeDim, dim, ['code', 'title', 'shortTitle', 'description', 'criteria', 'requiredTotal', 'mandatoryNote'])
    });
    await writeDb(db);
    return sendJson(res, 200, { dimension: dim });
  }

  if (dimMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(dimMatch[1]);
    const dim = db.dimensions.find((d) => d.id === id);
    if (!dim) return sendJson(res, 404, { error: 'ไม่พบมิติที่ระบุ' });
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, dim, res, 'มิติ')) return;
    const deletedGroups = db.groups.filter((g) => g.dimensionId === id);
    const expectedGroups = Array.isArray(body.groupVersions) ? body.groupVersions : [];
    if (expectedGroups.length !== deletedGroups.length || deletedGroups.some((group) => {
      const expected = expectedGroups.find((item) => item.id === group.id);
      return !expected || String(expected.updatedAt || '') !== String(group.updatedAt || '');
    })) {
      return sendJson(res, 409, { error: 'กลุ่มภายในมิตินี้มีการเปลี่ยนแปลง กรุณาโหลดข้อมูลล่าสุดก่อนลบมิติ', conflict: true, code: 'CHILD_VERSION_CONFLICT' });
    }
    db.dimensions = db.dimensions.filter((d) => d.id !== id);
    db.groups = db.groups.filter((g) => g.dimensionId !== id);
    addAuditLog(db, user.username, 'DELETE_DIMENSION', `ลบมิติ ${id}`, {
      entityType: 'dimension', entityId: id,
      changes: { dimension: { before: dim || null, after: null }, groups: { before: deletedGroups, after: [] } }
    });
    await writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  // Groups CRUD
  if (pathname === '/api/groups' && method === 'POST') {
    if (!user || !['admin', 'editor'].includes(user.role)) {
      return sendJson(res, 403, { error: 'กรุณาเข้าสู่ระบบในฐานะ Admin หรือผู้ประสานงาน' });
    }
    const body = await parseBody(req);
    const dimensionId = String(body.dimensionId || '').trim();
    const code = String(body.code || '').trim();
    const name = String(body.name || '').trim();
    if (!dimensionId || !name || !db.dimensions.some((d) => d.id === dimensionId)) return sendJson(res, 400, { error: 'กรุณาเลือกมิติที่มีอยู่และระบุชื่อกลุ่ม' });
    const group = {
      id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      dimensionId,
      code: code || 'กลุ่มใหม่',
      name,
      isMandatory: Boolean(body.isMandatory),
      rule: String(body.rule || 'ไม่เกิน 2 ตัวชี้วัด').trim(),
      updatedAt: new Date().toISOString()
    };
    db.groups.push(group);
    addAuditLog(db, user.username, 'CREATE_GROUP', `เพิ่มกลุ่ม ${group.code} ${group.name}`, {
      entityType: 'group', entityId: group.id, changes: { record: { before: null, after: group } }
    });
    await writeDb(db);
    return sendJson(res, 201, { group });
  }

  const grpMatch = pathname.match(/^\/api\/groups\/([^/]+)$/);
  if (grpMatch && method === 'PUT') {
    if (!user || !['admin', 'editor'].includes(user.role)) return sendJson(res, 403, { error: 'ไม่มีสิทธิ์แก้ไขกลุ่ม' });
    const id = decodeURIComponent(grpMatch[1]);
    const grp = db.groups.find((g) => g.id === id);
    if (!grp) return sendJson(res, 404, { error: 'ไม่พบกลุ่มที่ระบุ' });
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, grp, res, 'กลุ่มตัวชี้วัด')) return;
    const beforeGroup = JSON.parse(JSON.stringify(grp));
    if (body.dimensionId !== undefined) grp.dimensionId = String(body.dimensionId);
    if (body.code !== undefined) grp.code = String(body.code).trim();
    if (body.name !== undefined) grp.name = String(body.name).trim();
    if (body.isMandatory !== undefined) grp.isMandatory = Boolean(body.isMandatory);
    if (body.rule !== undefined) grp.rule = String(body.rule).trim();
    grp.updatedAt = new Date().toISOString();
    addAuditLog(db, user.username, 'UPDATE_GROUP', `แก้ไขกลุ่ม ${grp.code} ${grp.name}`, {
      entityType: 'group', entityId: id,
      changes: changedFields(beforeGroup, grp, ['dimensionId', 'code', 'name', 'isMandatory', 'rule'])
    });
    await writeDb(db);
    return sendJson(res, 200, { group: grp });
  }

  if (grpMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้นที่ลบกลุ่มได้' });
    const id = decodeURIComponent(grpMatch[1]);
    const deletedGroup = db.groups.find((g) => g.id === id);
    if (!deletedGroup) return sendJson(res, 404, { error: 'ไม่พบกลุ่มที่ระบุ' });
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, deletedGroup, res, 'กลุ่มตัวชี้วัด')) return;
    db.groups = db.groups.filter((g) => g.id !== id);
    addAuditLog(db, user.username, 'DELETE_GROUP', `ลบกลุ่ม ${id}`, {
      entityType: 'group', entityId: id, changes: { record: { before: deletedGroup || null, after: null } }
    });
    await writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  // Indicators CRUD
  if (pathname === '/api/indicators' && method === 'POST') {
    if (!user || !['admin', 'editor'].includes(user.role)) {
      return sendJson(res, 403, { error: 'กรุณาเข้าสู่ระบบในฐานะ Admin หรือผู้ประสานงาน' });
    }
    const body = await parseBody(req);
    const name = String(body.name || '').trim();
    if (!name || !body.dimensionId || !body.groupId) {
      return sendJson(res, 400, { error: 'กรุณาระบุมิติ กลุ่ม และชื่อตัวชี้วัด' });
    }
    const maxNum = db.indicators.reduce((m, item) => Math.max(m, Number(item.number || 0)), 0);
    const ind = {
      id: `ind-${Date.now()}`,
      number: Number(body.number || maxNum + 1),
      dimensionId: String(body.dimensionId),
      groupId: String(body.groupId),
      name,
      mandatoryLevel: body.mandatoryLevel || 'none',
      mandatoryNote: String(body.mandatoryNote || ''),
      definition: String(body.definition || ''),
      objective: String(body.objective || ''),
      collectionMethod: String(body.collectionMethod || ''),
      dataSource: String(body.dataSource || ''),
      coordinators: Array.isArray(body.coordinators) && body.coordinators.length
        ? body.coordinators
        : [{ name: user.fullName, agency: user.agency, phone: '', position: user.position }],
      agencyCode: String(body.agencyCode || 'กพร.'),
      unit: String(body.unit || 'ร้อยละ'),
      targets: body.targets || { '2566': '', '2567': '', '2568': '', '2569': '' },
      formula: String(body.formula || ''),
      performance: body.performance || { '2566': '', '2567': '', '2568': '', '2569': '' },
      inspectorComment: String(body.inspectorComment || ''),
      score69: Number(body.score69 || 0),
      secretaryNote: String(body.secretaryNote || ''),
      status: user.role === 'admin' ? (['approved', 'pending_review', 'needs_revision'].includes(body.status) ? body.status : 'approved') : 'pending_review',
      createdByUserId: user.id,
      assignedToUserId: user.role === 'admin' && body.status === 'approved'
        ? '' : (db.users.find((u) => u.role === 'admin' && u.active !== false)?.id || ''),
      isExampleFeatured: Boolean(body.isExampleFeatured),
      updatedAt: new Date().toISOString()
    };
    db.indicators.push(ind);
    addAuditLog(db, user.username, 'CREATE_INDICATOR', `เพิ่มตัวชี้วัดที่ ${ind.number}: ${ind.name}`, {
      entityType: 'indicator', entityId: ind.id,
      changes: { record: { before: null, after: ind } }
    });
    pushNotification(db, {
      title: `มีตัวชี้วัดใหม่รอตรวจสอบ (ตัวชี้วัดที่ ${ind.number})`,
      message: `${user.fullName} ได้บันทึกตัวชี้วัด "${ind.name}" เข้าสู่ระบบ`,
      type: 'info',
      targetRole: 'admin',
      createdBy: user.fullName
    });
    await writeDb(db);
    return sendJson(res, 201, { indicator: ind });
  }

  const indMatch = pathname.match(/^\/api\/indicators\/([^/]+)$/);
  if (indMatch && method === 'PUT') {
    if (!user) return sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบ' });
    const id = decodeURIComponent(indMatch[1]);
    const ind = db.indicators.find((i) => i.id === id);
    if (!ind) return sendJson(res, 404, { error: 'ไม่พบตัวชี้วัด' });
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, ind, res, 'ตัวชี้วัด')) return;
    const beforeIndicator = JSON.parse(JSON.stringify(ind));
    const prevStatus = ind.status;
    const prevScore = ind.score69;

    const editableFields = [
      'number', 'dimensionId', 'groupId', 'name', 'mandatoryLevel', 'mandatoryNote',
      'definition', 'objective', 'collectionMethod', 'dataSource', 'coordinators',
      'agencyCode', 'unit', 'targets', 'formula', 'performance'
    ];
    if (user.role === 'admin' || user.role === 'editor') {
      editableFields.forEach((f) => {
        if (body[f] !== undefined) ind[f] = body[f];
      });
    }
    if (user.role === 'admin') {
      if (body.inspectorComment !== undefined) ind.inspectorComment = String(body.inspectorComment);
      if (body.score69 !== undefined) ind.score69 = Number(body.score69);
      if (body.secretaryNote !== undefined) ind.secretaryNote = String(body.secretaryNote);
      if (body.status !== undefined && ['approved', 'pending_review', 'needs_revision'].includes(body.status)) ind.status = String(body.status);
      if (body.assignedToUserId !== undefined) {
        const assignee = db.users.find((u) => u.id === String(body.assignedToUserId) && u.active !== false && ['admin', 'editor'].includes(u.role));
        if (!assignee && body.assignedToUserId) return sendJson(res, 400, { error: 'ไม่พบผู้รับผิดชอบที่เลือก' });
        ind.assignedToUserId = assignee?.id || '';
      } else if (ind.status !== prevStatus) {
        ind.assignedToUserId = ind.status === 'approved' ? '' : ind.status === 'pending_review'
          ? user.id : (db.users.find((u) => u.id === ind.createdByUserId && u.role === 'editor' && u.active !== false)?.id || db.users.find((u) => u.role === 'editor' && u.active !== false)?.id || '');
      }
    } else if (user.role === 'editor' && body.status === 'pending_review') {
      ind.status = 'pending_review';
      ind.assignedToUserId = db.users.find((u) => u.role === 'admin' && u.active !== false)?.id || '';
    }
    if (ind.status === 'approved') ind.assignedToUserId = '';
    ind.updatedAt = new Date().toISOString();

    addAuditLog(db, user.username, 'UPDATE_INDICATOR', `แก้ไขตัวชี้วัดที่ ${ind.number} (${ind.status})`, {
      entityType: 'indicator', entityId: id,
      changes: changedFields(beforeIndicator, ind, [...editableFields, 'inspectorComment', 'score69', 'secretaryNote', 'status', 'assignedToUserId', 'updatedAt'])
    });

    if (ind.status === 'needs_revision' && prevStatus !== 'needs_revision') {
      pushNotification(db, {
        title: `แจ้งปรับปรุงตัวชี้วัดที่ ${ind.number} (${ind.agencyCode})`,
        message: `${user.fullName} แจ้งให้ปรับปรุงตัวชี้วัด "${ind.name}" — ${ind.secretaryNote || ind.inspectorComment || 'โปรดตรวจสอบรายละเอียด'}`,
        type: 'warning',
        targetRole: 'all',
        createdBy: user.fullName
      });
    } else if (ind.status === 'approved' && prevStatus !== 'approved') {
      pushNotification(db, {
        title: `อนุมัติตัวชี้วัดที่ ${ind.number} (${ind.score69} คะแนน)`,
        message: `ตัวชี้วัด "${ind.name}" ได้รับการอนุมัติแล้ว คะแนน PMQA ปี 69: ${ind.score69} คะแนน`,
        type: 'success',
        targetRole: 'all',
        createdBy: user.fullName
      });
    } else if (ind.score69 !== prevScore) {
      pushNotification(db, {
        title: `อัปเดตคะแนนตัวชี้วัดที่ ${ind.number}`,
        message: `ปรับผลคะแนน PMQA ปี 69 จาก ${prevScore} เป็น ${ind.score69} คะแนน`,
        type: ind.score69 === 0 ? 'warning' : 'info',
        targetRole: 'all',
        createdBy: user.fullName
      });
    }

    await writeDb(db);
    return sendJson(res, 200, { indicator: ind });
  }

  if (indMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้นที่ลบตัวชี้วัดได้' });
    const id = decodeURIComponent(indMatch[1]);
    const deletedIndicator = db.indicators.find((i) => i.id === id);
    if (!deletedIndicator) return sendJson(res, 404, { error: 'ไม่พบตัวชี้วัด' });
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, deletedIndicator, res, 'ตัวชี้วัด')) return;
    db.indicators = db.indicators.filter((i) => i.id !== id);
    addAuditLog(db, user.username, 'DELETE_INDICATOR', `ลบตัวชี้วัด ${id}`, {
      entityType: 'indicator', entityId: id,
      changes: { record: { before: deletedIndicator || null, after: null } }
    });
    await writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  // Markdown docs save / delete
  if (pathname === '/api/markdown/docs' && method === 'POST') {
    if (!user) return sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบเพื่อบันทึกเอกสาร Markdown' });
    const body = await parseBody(req);
    const title = String(body.title || '').trim();
    const content = String(body.content || '');
    if (!title || !content.trim()) return sendJson(res, 400, { error: 'กรุณาระบุชื่อเอกสารและเนื้อหา Markdown' });

    if (body.id) {
      const existing = db.markdownDocs.find((d) => d.id === body.id);
      if (existing) {
        if (user.role !== 'admin' && existing.author !== user.username) {
          return sendJson(res, 403, { error: 'ไม่มีสิทธิ์แก้ไขเอกสารนี้' });
        }
        if (!checkExpectedUpdatedAt(body, existing, res, 'เอกสาร Markdown')) return;
        const beforeDoc = { title: existing.title, dimensionCode: existing.dimensionCode, groupName: existing.groupName, content: existing.content };
        existing.title = title;
        existing.dimensionCode = String(body.dimensionCode || '');
        existing.groupName = String(body.groupName || '');
        existing.content = content;
        existing.updatedAt = new Date().toISOString();
        addAuditLog(db, user.username, 'UPDATE_MARKDOWN', `แก้ไขเอกสาร Markdown: ${title}`, {
          entityType: 'markdown', entityId: existing.id,
          changes: changedFields(beforeDoc, existing, ['title', 'dimensionCode', 'groupName', 'content'])
        });
        await writeDb(db);
        return sendJson(res, 200, { doc: existing });
      }
    }

    if (body.id) return sendJson(res, 404, { error: 'ไม่พบเอกสาร Markdown ที่ต้องการแก้ไข' });
    const doc = {
      id: `md-${Date.now()}`,
      title,
      dimensionCode: String(body.dimensionCode || ''),
      groupName: String(body.groupName || ''),
      content,
      author: user.username,
      updatedAt: new Date().toISOString()
    };
    db.markdownDocs.unshift(doc);
    addAuditLog(db, user.username, 'SAVE_MARKDOWN', `บันทึกเอกสาร Markdown: ${title}`, {
      entityType: 'markdown', entityId: doc.id,
      changes: { record: { before: null, after: doc } }
    });
    await writeDb(db);
    return sendJson(res, 201, { doc });
  }

  const mdMatch = pathname.match(/^\/api\/markdown\/docs\/([^/]+)$/);
  if (mdMatch && method === 'DELETE') {
    if (!user) return sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบ' });
    const id = decodeURIComponent(mdMatch[1]);
    const doc = db.markdownDocs.find((d) => d.id === id);
    if (!doc) return sendJson(res, 404, { error: 'ไม่พบเอกสาร' });
    if (user.role !== 'admin' && doc.author !== user.username) {
      return sendJson(res, 403, { error: 'ไม่มีสิทธิ์ลบเอกสารนี้' });
    }
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, doc, res, 'เอกสาร Markdown')) return;
    db.markdownDocs = db.markdownDocs.filter((d) => d.id !== id);
    addAuditLog(db, user.username, 'DELETE_MARKDOWN', `ลบเอกสาร Markdown: ${doc.title}`, {
      entityType: 'markdown', entityId: id, changes: { record: { before: doc, after: null } }
    });
    await writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  // Admin Users & Logs
  if (pathname === '/api/admin/users' && method === 'GET') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    return sendJson(res, 200, { users: db.users.map(sanitizeUser) });
  }

  if (pathname === '/api/admin/users' && method === 'POST') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const body = await parseBody(req);
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    if (!username || !password || !fullName) {
      return sendJson(res, 400, { error: 'กรุณากรอกชื่อผู้ใช้ รหัสผ่าน และชื่อ-นามสกุลให้ครบ' });
    }
    if (body.role !== undefined && !['admin', 'editor'].includes(body.role)) {
      return sendJson(res, 400, { error: 'รองรับเฉพาะสิทธิ์ Admin และ Editor' });
    }
    if (db.users.some((u) => u.username === username)) {
      return sendJson(res, 409, { error: 'ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว' });
    }
    const agency = String(body.agency || '').trim();
    if (!getAgencyOptions(db).includes(agency)) return sendJson(res, 400, { error: 'กรุณาเลือกหน่วยงานจากรายการ' });
    const newUser = {
      id: `usr-${Date.now()}`,
      username,
      passwordHash: hashPassword(password),
      fullName,
      role: ['admin', 'editor'].includes(body.role) ? body.role : 'editor',
      agency,
      position: String(body.position || 'ผู้ประสานงาน'),
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    db.users.push(newUser);
    addAuditLog(db, user.username, 'CREATE_USER', `สร้างผู้ใช้ใหม่ ${username} (${newUser.role})`, {
      entityType: 'user', entityId: newUser.id,
      changes: { record: { before: null, after: sanitizeUser(newUser) } }
    });
    pushNotification(db, {
      title: `สร้างบัญชีผู้ใช้ใหม่: ${fullName}`,
      message: `Admin ได้เพิ่มบัญชี "${username}" สิทธิ์ ${newUser.role} สังกัด ${newUser.agency}`,
      type: 'info',
      targetRole: 'admin',
      createdBy: user.fullName
    });
    await writeDb(db);
    return sendJson(res, 201, { user: sanitizeUser(newUser) });
  }

  const usrMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (usrMatch && method === 'PUT') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(usrMatch[1]);
    const target = db.users.find((u) => u.id === id);
    if (!target) return sendJson(res, 404, { error: 'ไม่พบผู้ใช้' });
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, target, res, 'บัญชีผู้ใช้')) return;
    const beforeUser = { ...sanitizeUser(target) };
    if (body.role !== undefined && !['admin', 'editor'].includes(body.role)) return sendJson(res, 400, { error: 'สิทธิ์ที่เลือกไม่ถูกต้อง รองรับเฉพาะ Admin และ Editor' });
    if (body.fullName !== undefined) target.fullName = String(body.fullName).trim();
    if (body.role !== undefined && ['admin', 'editor'].includes(body.role)) target.role = body.role;
    if (body.agency !== undefined) {
      const agency = String(body.agency).trim();
      if (!getAgencyOptions(db).includes(agency)) return sendJson(res, 400, { error: 'กรุณาเลือกหน่วยงานจากรายการ' });
      target.agency = agency;
    }
    if (body.position !== undefined) target.position = String(body.position).trim();
    if (body.active !== undefined) target.active = Boolean(body.active);
    const passwordChanged = Boolean(body.password && String(body.password).length >= 4);
    if (passwordChanged) {
      target.passwordHash = hashPassword(String(body.password));
    }
    target.updatedAt = new Date().toISOString();
    const userChanges = changedFields(beforeUser, sanitizeUser(target), ['fullName', 'role', 'agency', 'position', 'active']);
    if (passwordChanged) userChanges.password = { before: '(ซ่อนรหัสผ่าน)', after: '(เปลี่ยนรหัสผ่านแล้ว)' };
    addAuditLog(db, user.username, 'UPDATE_USER', `อัปเดตบัญชี ${target.username}`, {
      entityType: 'user', entityId: id,
      changes: userChanges
    });
    await writeDb(db);
    return sendJson(res, 200, { user: sanitizeUser(target) });
  }

  if (usrMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(usrMatch[1]);
    if (id === user.id) return sendJson(res, 400, { error: 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้' });
    const deletedUser = db.users.find((u) => u.id === id);
    if (!deletedUser) return sendJson(res, 404, { error: 'ไม่พบผู้ใช้' });
    const body = await parseBody(req);
    if (!checkExpectedUpdatedAt(body, deletedUser, res, 'บัญชีผู้ใช้')) return;
    db.users = db.users.filter((u) => u.id !== id);
    addAuditLog(db, user.username, 'DELETE_USER', `ลบบัญชี ${id}`, {
      entityType: 'user', entityId: id, changes: { record: { before: sanitizeUser(deletedUser), after: null } }
    });
    await writeDb(db);
    return sendJson(res, 200, { ok: true });
  }


  if (pathname === '/api/admin/db-snapshots' && method === 'GET') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    if (USE_POSTGRES) {
      const rows = await postgresStore.listSnapshots();
      const snapshots = rows.map((row) => {
        const candidate = row.payload;
        const valid = Boolean(candidate && Array.isArray(candidate.users) && Array.isArray(candidate.dimensions) &&
          Array.isArray(candidate.groups) && Array.isArray(candidate.indicators) && Array.isArray(candidate.markdownDocs) &&
          candidate.users.some((u) => u.role === 'admin' && u.active !== false));
        return { id: row.id, type: row.snapshot_type, pinned: row.pinned, createdAt: row.created_at,
          sizeBytes: Number(row.size_bytes), valid, counts: valid ? { users: candidate.users.length,
            dimensions: candidate.dimensions.length, groups: candidate.groups.length,
            indicators: candidate.indicators.length, markdownDocs: candidate.markdownDocs.length } : null };
      });
      return sendJson(res, 200, { snapshots });
    }
    const snapshotDir = path.join(BACKUP_DIR, 'db-snapshots');
    if (!fs.existsSync(snapshotDir)) return sendJson(res, 200, { snapshots: [] });
    const snapshots = fs.readdirSync(snapshotDir)
      .filter((name) => /^db-[A-Za-z0-9._-]+\.json$/.test(name))
      .map((name) => {
        const fullPath = path.join(snapshotDir, name);
        try {
          const stat = fs.statSync(fullPath);
          const candidate = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
          const valid = Boolean(candidate && typeof candidate === 'object' &&
            Array.isArray(candidate.users) && Array.isArray(candidate.dimensions) &&
            Array.isArray(candidate.groups) && Array.isArray(candidate.indicators) &&
            Array.isArray(candidate.markdownDocs) &&
            candidate.users.some((u) => u.role === 'admin' && u.active !== false));
          return {
            id: name,
            createdAt: stat.mtime.toISOString(),
            sizeBytes: stat.size,
            valid,
            counts: valid ? {
              users: candidate.users.length,
              dimensions: candidate.dimensions.length,
              groups: candidate.groups.length,
              indicators: candidate.indicators.length,
              markdownDocs: candidate.markdownDocs.length
            } : null
          };
        } catch {
          return { id: name, createdAt: null, sizeBytes: 0, valid: false, counts: null };
        }
      })
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return sendJson(res, 200, { snapshots });
  }

  if (pathname === '/api/admin/db-snapshots' && method === 'POST') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    if (USE_POSTGRES) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomUUID();
      try {
        const snapshot = await postgresStore.createSnapshot('db-manual-' + stamp + '.json', undefined,
          { type: 'manual', expectedVersion: db.__storeVersion });
        return sendJson(res, 201, { ok: true, snapshot: {
          id: snapshot.id, type: snapshot.snapshot_type, pinned: snapshot.pinned,
          createdAt: snapshot.created_at, sizeBytes: Number(snapshot.size_bytes)
        } });
      } catch (err) {
        if (err?.code === 'STATE_VERSION_CONFLICT' || err?.code === 'COMMIT_OUTCOME_UNKNOWN') return sendStoreError(res, err);
        return sendJson(res, 500, { error: 'สร้างไฟล์สำรองไม่สำเร็จ' });
      }
    }
    if (!fs.existsSync(DB_PATH)) return sendJson(res, 404, { error: 'ไม่พบฐานข้อมูลปัจจุบัน' });
    const snapshotDir = path.join(BACKUP_DIR, 'db-snapshots');
    fs.mkdirSync(snapshotDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomUUID();
    const snapshotId = 'db-manual-' + stamp + '.json';
    const snapshotPath = path.join(snapshotDir, snapshotId);
    try {
      fs.copyFileSync(DB_PATH, snapshotPath);
      const stat = fs.statSync(snapshotPath);
      return sendJson(res, 201, {
        ok: true,
        snapshot: { id: snapshotId, createdAt: stat.mtime.toISOString(), sizeBytes: stat.size }
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'สร้างไฟล์สำรองไม่สำเร็จ: ' + err.message });
    }
  }

  const snapshotPinMatch = pathname.match(/^\/api\/admin\/db-snapshots\/([^/]+)\/pin$/);
  if (snapshotPinMatch && method === 'POST') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    if (!USE_POSTGRES) return sendJson(res, 409, { error: 'การ Pin Snapshot รองรับเฉพาะโหมด PostgreSQL' });
    const body = await parseBody(req);
    if (typeof body.pinned !== 'boolean') {
      return sendJson(res, 400, { error: 'ต้องระบุ pinned เป็น true หรือ false' });
    }
    const snapshotId = decodeURIComponent(snapshotPinMatch[1]);
    if (!/^db-[A-Za-z0-9._-]+\.json$/.test(snapshotId)) {
      return sendJson(res, 400, { error: 'รหัส Snapshot ไม่ถูกต้อง' });
    }
    try {
      const result = await postgresStore.setSnapshotPinned(snapshotId, body.pinned);
      if (!result) return sendJson(res, 404, { error: 'ไม่พบ Snapshot ที่ต้องการเปลี่ยนสถานะ Pin' });
      return sendJson(res, 200, { ok: true, snapshot: { id: result.id, pinned: result.pinned } });
    } catch (err) {
      return sendStoreError(res, err);
    }
  }

  if (pathname === '/api/admin/db-restore' && method === 'POST') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const body = await parseBody(req);
    if (body.confirmation !== 'RESTORE') {
      return sendJson(res, 400, { error: 'คำยืนยันไม่ถูกต้อง การกู้คืนถูกยกเลิก' });
    }
    const currentVersion = String(db.meta?.updatedAt || '');
    if (!body.expectedCurrentUpdatedAt || String(body.expectedCurrentUpdatedAt) !== currentVersion) {
      return sendJson(res, 409, { error: 'ฐานข้อมูลปัจจุบันเปลี่ยนแปลงไปแล้ว กรุณาโหลดหน้ารายการสำรองใหม่ก่อนกู้คืน', conflict: true });
    }
    const snapshotId = String(body.snapshotId || '');
    if (!/^db-[A-Za-z0-9._-]+\.json$/.test(snapshotId)) {
      return sendJson(res, 400, { error: 'ชื่อไฟล์สำรองไม่ถูกต้อง' });
    }
    if (USE_POSTGRES) {
      const candidate = await postgresStore.getSnapshot(snapshotId);
      const valid = candidate && typeof candidate === 'object' && Array.isArray(candidate.users) &&
        Array.isArray(candidate.dimensions) && Array.isArray(candidate.groups) &&
        Array.isArray(candidate.indicators) && Array.isArray(candidate.markdownDocs);
      if (!valid) return sendJson(res, 400, { error: 'โครงสร้างไฟล์สำรองไม่ถูกต้อง จึงไม่สามารถกู้คืนได้' });
      if (!candidate.users.some((u) => u.id === user.id && u.role === 'admin' && u.active !== false)) {
        return sendJson(res, 400, { error: 'ไฟล์สำรองนี้ไม่มีบัญชี Admin ที่กำลังใช้งาน จึงป้องกันไม่ให้กู้คืนเพื่อไม่ให้ล็อกอินถูกตัดสิทธิ์' });
      }
      const emergencyId = 'db-before-restore-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomUUID() + '.json';
      const restoredAt = new Date().toISOString();
      candidate.meta = { ...(candidate.meta || {}), updatedAt: restoredAt };
      addAuditLog(candidate, user.username, 'RESTORE_DATABASE', 'กู้คืนฐานข้อมูลจากไฟล์สำรอง ' + snapshotId, {
        entityType: 'database', entityId: 'db', changes: { restore: { before: 'ฐานข้อมูลก่อนกู้คืน', after: snapshotId } }
      });
      try {
        const restored = await postgresStore.restoreSnapshot(snapshotId, db.__storeVersion, emergencyId, { payloadOverride: candidate });
        db.__storeVersion = restored.version;
        return sendJson(res, 200, { ok: true, restoredFrom: snapshotId, emergencyBackupId: emergencyId, restoredAt,
          counts: { users: candidate.users.length, dimensions: candidate.dimensions.length, groups: candidate.groups.length,
            indicators: candidate.indicators.length, markdownDocs: candidate.markdownDocs.length } });
      } catch (err) { return sendStoreError(res, err); }
    }
    const snapshotDir = path.join(BACKUP_DIR, 'db-snapshots');
    const snapshotPath = path.resolve(snapshotDir, snapshotId);
    if (!snapshotPath.startsWith(path.resolve(snapshotDir) + path.sep) || !fs.existsSync(snapshotPath)) {
      return sendJson(res, 404, { error: 'ไม่พบไฟล์สำรองที่เลือก' });
    }

    let restoredDb;
    try {
      restoredDb = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
    } catch {
      return sendJson(res, 400, { error: 'ไฟล์สำรองเสียหายหรืออ่านไม่ได้' });
    }
    const validStructure = restoredDb && typeof restoredDb === 'object' &&
      Array.isArray(restoredDb.users) && Array.isArray(restoredDb.dimensions) &&
      Array.isArray(restoredDb.groups) && Array.isArray(restoredDb.indicators) &&
      Array.isArray(restoredDb.markdownDocs);
    if (!validStructure) return sendJson(res, 400, { error: 'โครงสร้างไฟล์สำรองไม่ถูกต้อง จึงไม่สามารถกู้คืนได้' });
    const restoredAdmin = restoredDb.users.find((u) => u.id === user.id && u.role === 'admin' && u.active !== false);
    if (!restoredAdmin) {
      return sendJson(res, 400, { error: 'ไฟล์สำรองนี้ไม่มีบัญชี Admin ที่กำลังใช้งาน จึงป้องกันไม่ให้กู้คืนเพื่อไม่ให้ล็อกอินถูกตัดสิทธิ์' });
    }

    const snapshotStamp = new Date().toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomUUID();
    const emergencyId = 'db-before-restore-' + snapshotStamp + '.json';
    const emergencyPath = path.join(snapshotDir, emergencyId);
    const tempPath = DB_PATH + '.' + process.pid + '.restore.tmp';
    try {
      fs.mkdirSync(snapshotDir, { recursive: true });
      fs.copyFileSync(DB_PATH, emergencyPath);
      const restoredAt = new Date().toISOString();
      restoredDb.meta = { ...(restoredDb.meta || {}), updatedAt: restoredAt };
      addAuditLog(restoredDb, user.username, 'RESTORE_DATABASE',
        'กู้คืนฐานข้อมูลจากไฟล์สำรอง ' + snapshotId, {
          entityType: 'database',
          entityId: 'db',
          changes: { restore: { before: 'ฐานข้อมูลก่อนกู้คืน', after: snapshotId } }
        });
      fs.writeFileSync(tempPath, JSON.stringify(restoredDb, null, 2), 'utf8');
      fs.renameSync(tempPath, DB_PATH);
      return sendJson(res, 200, {
        ok: true,
        restoredFrom: snapshotId,
        emergencyBackupId: emergencyId,
        restoredAt,
        counts: {
          users: restoredDb.users.length,
          dimensions: restoredDb.dimensions.length,
          groups: restoredDb.groups.length,
          indicators: restoredDb.indicators.length,
          markdownDocs: restoredDb.markdownDocs.length
        }
      });
    } catch (err) {
      try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
      return sendJson(res, 500, { error: 'กู้คืนไม่สำเร็จ ฐานข้อมูลเดิมยังมีไฟล์สำรองฉุกเฉิน: ' + err.message });
    }
  }

  if (pathname === '/api/admin/audit-logs' && method === 'GET') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    return sendJson(res, 200, { logs: db.auditLogs });
  }

  return sendJson(res, 404, { error: 'API route not found' });
}

function serveStatic(req, res, pathname) {
  let relPath = pathname === '/' ? '/index.html' : pathname;
  try {
    relPath = decodeURIComponent(relPath);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  let fullPath = path.join(PUBLIC_DIR, safePath);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    fullPath = path.join(PUBLIC_DIR, 'index.html');
  }

  const ext = path.extname(fullPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(500);
      return res.end('Server Error');
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}


const liveEventClients = new Set();

function broadcastLiveDataChanged(payload) {
  const message = 'event: data-changed\ndata: ' + JSON.stringify(payload) + '\n\n';
  for (const client of liveEventClients) {
    if (payload.sourceClientId && client.clientId === payload.sourceClientId) continue;
    if (client.res.destroyed || client.res.writableEnded) {
      clearInterval(client.heartbeat);
      liveEventClients.delete(client);
      continue;
    }
    try { client.res.write(message); } catch {}
  }
}

let mutationQueue = Promise.resolve();

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    if (req.method === 'GET' && pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('ok');
      return;
    }

    if (req.method === 'GET' && pathname === '/api/events') {
      const eventDb = await readDb();
      const eventUser = getAuthUser(req, eventDb);
      if (!eventUser) {
        sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบก่อนรับการแจ้งเตือน' });
        return;
      }
      const clientId = String(parsedUrl.searchParams.get('clientId') || '').slice(0, 120);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      res.write('event: connected\ndata: {"ok":true}\n\n');
      const client = { res, clientId, userId: eventUser.id, heartbeat: null };
      liveEventClients.add(client);
      client.heartbeat = setInterval(() => {
        if (res.destroyed || res.writableEnded) {
          clearInterval(client.heartbeat);
          liveEventClients.delete(client);
          return;
        }
        try { res.write(': keep-alive\n\n'); } catch {}
      }, 25000);
      if (typeof client.heartbeat.unref === 'function') client.heartbeat.unref();
      res.on('close', () => {
        clearInterval(client.heartbeat);
        liveEventClients.delete(client);
      });
      return;
    }

    if (pathname.startsWith('/api/')) {
      const executeApi = () => handleApi(req, res, pathname);
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
        const queued = mutationQueue.then(executeApi, executeApi);
        mutationQueue = queued.catch(() => {});
        await queued;
        if (
          res.writableEnded &&
          res.statusCode >= 200 && res.statusCode < 300 &&
          !pathname.startsWith('/api/auth/') &&
          !pathname.startsWith('/api/notifications')
        ) {
          const actorDb = await readDb();
          const actor = getAuthUser(req, actorDb);
          if (actor) {
            broadcastLiveDataChanged({
              actorName: actor.fullName || actor.username,
              changedAt: new Date().toISOString(),
              method: req.method,
              sourceClientId: String(req.headers['x-pmqa-client-id'] || '').slice(0, 120)
            });
          }
        }
      } else {
        await executeApi();
      }
    } else {
      serveStatic(req, res, pathname);
    }
  } catch (err) {
    console.error('Request error:', err);
    if (!res.headersSent && !res.writableEnded) sendStoreError(res, err);
  }
});

async function startServer() {
  if (USE_POSTGRES) {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is required when PMQA_DATABASE_MODE=postgres; HTTP server was not started.');
    }
    const state = await postgresStore.initialize(process.env.DATABASE_URL);
    if (!state) {
      await postgresStore.close();
      throw new Error('PostgreSQL has no application state. Run "npm run db:migrate-json -- --dry-run" and then the explicit "--confirm" migration command before starting the server.');
    }
  } else {
    if (IS_PRODUCTION) throw new Error('JSON mode is not permitted in production.');
    ensureDb();
  }
  server.listen(PORT, () => console.log(`PMQA Category 7 System running at http://localhost:${PORT} (database: ${DATABASE_MODE})`));
}

startServer().catch((error) => {
  console.error('Startup failed:', error.message);
  process.exitCode = 1;
});
