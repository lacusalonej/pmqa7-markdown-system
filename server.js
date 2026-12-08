const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createInitialDb, hashPassword } = require('./data/seed');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_SECRET = process.env.PMQA_SECRET || 'mof-pmqa-cat7-secret-2569-key';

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

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDb(db) {
  db.meta.updatedAt = new Date().toISOString();
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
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
    createdAt: user.createdAt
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

function addAuditLog(db, actor, action, detail) {
  db.auditLogs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor: actor || 'system',
    action,
    detail,
    createdAt: new Date().toISOString()
  });
  if (db.auditLogs.length > 200) {
    db.auditLogs = db.auditLogs.slice(0, 200);
  }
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
  if (!user) {
    return db.notifications
      .filter((n) => n.targetRole === 'all')
      .map((n) => ({ ...n, isRead: false }));
  }
  return db.notifications
    .filter((n) => n.targetRole === 'all' || n.targetRole === user.role || n.targetRole === user.username)
    .map((n) => ({
      ...n,
      isRead: Array.isArray(n.readBy) && n.readBy.includes(user.id)
    }));
}

async function handleApi(req, res, pathname) {
  const method = req.method.toUpperCase();
  const db = readDb();
  const user = getAuthUser(req, db);

  // Auth routes
  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await parseBody(req);
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const found = db.users.find((u) => u.username === username);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      return sendJson(res, 401, { error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }
    if (found.active === false) {
      return sendJson(res, 403, { error: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
    }
    const token = signToken({ userId: found.id, role: found.role, exp: Date.now() + 7 * 24 * 3600 * 1000 });
    addAuditLog(db, found.username, 'LOGIN', `เข้าสู่ระบบโดย ${found.fullName} (${found.role})`);
    writeDb(db);
    return sendJson(
      res,
      200,
      { user: sanitizeUser(found) },
      { 'Set-Cookie': `pmqa_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800` }
    );
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    if (user) {
      addAuditLog(db, user.username, 'LOGOUT', `ออกจากระบบโดย ${user.fullName}`);
      writeDb(db);
    }
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': 'pmqa_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0' }
    );
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    return sendJson(res, 200, { user: sanitizeUser(user) });
  }

  // Bootstrap public/authenticated data
  if (pathname === '/api/bootstrap' && method === 'GET') {
    return sendJson(res, 200, {
      meta: db.meta,
      fieldDefinitions: db.fieldDefinitions,
      scoringLevels: db.scoringLevels,
      dimensions: db.dimensions,
      groups: db.groups,
      indicators: db.indicators,
      markdownDocs: db.markdownDocs,
      user: sanitizeUser(user),
      notifications: filterNotificationsForUser(db, user)
    });
  }

  // Notifications
  if (pathname === '/api/notifications' && method === 'GET') {
    return sendJson(res, 200, { notifications: filterNotificationsForUser(db, user) });
  }

  if (pathname === '/api/notifications' && method === 'POST') {
    if (!user || (user.role !== 'admin' && user.role !== 'reviewer')) {
      return sendJson(res, 403, { error: 'เฉพาะ Admin หรือผู้ตรวจประเมินเท่านั้นที่สามารถส่งแจ้งเตือนได้' });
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
      targetRole: String(body.targetRole || 'all'),
      createdBy: user.fullName
    });
    addAuditLog(db, user.username, 'SEND_NOTIFICATION', `ส่งแจ้งเตือน: ${title}`);
    writeDb(db);
    return sendJson(res, 201, { notification: notif });
  }

  if (pathname === '/api/notifications/read-all' && method === 'POST') {
    if (!user) return sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบ' });
    db.notifications.forEach((n) => {
      if (!Array.isArray(n.readBy)) n.readBy = [];
      if (!n.readBy.includes(user.id)) n.readBy.push(user.id);
    });
    writeDb(db);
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
    writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  const notifDelMatch = pathname.match(/^\/api\/notifications\/([^/]+)$/);
  if (notifDelMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(notifDelMatch[1]);
    db.notifications = db.notifications.filter((n) => n.id !== id);
    writeDb(db);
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
      mandatoryNote: String(body.mandatoryNote || '').trim()
    };
    db.dimensions.push(dim);
    addAuditLog(db, user.username, 'CREATE_DIMENSION', `เพิ่มมิติ ${code}: ${title}`);
    pushNotification(db, {
      title: `เพิ่มหัวข้อมิติใหม่: มิติ ${code}`,
      message: `${user.fullName} ได้เพิ่มมิติ "${title}" เข้าสู่ระบบแล้ว`,
      type: 'info',
      createdBy: user.fullName
    });
    writeDb(db);
    return sendJson(res, 201, { dimension: dim });
  }

  const dimMatch = pathname.match(/^\/api\/dimensions\/([^/]+)$/);
  if (dimMatch && method === 'PUT') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(dimMatch[1]);
    const dim = db.dimensions.find((d) => d.id === id);
    if (!dim) return sendJson(res, 404, { error: 'ไม่พบมิติที่ระบุ' });
    const body = await parseBody(req);
    if (body.code !== undefined) dim.code = String(body.code).trim();
    if (body.title !== undefined) dim.title = String(body.title).trim();
    if (body.shortTitle !== undefined) dim.shortTitle = String(body.shortTitle).trim();
    if (body.description !== undefined) dim.description = String(body.description).trim();
    if (body.criteria !== undefined) dim.criteria = String(body.criteria).trim();
    if (body.requiredTotal !== undefined) dim.requiredTotal = Number(body.requiredTotal || 5);
    if (body.mandatoryNote !== undefined) dim.mandatoryNote = String(body.mandatoryNote).trim();
    addAuditLog(db, user.username, 'UPDATE_DIMENSION', `แก้ไขมิติ ${dim.code}`);
    writeDb(db);
    return sendJson(res, 200, { dimension: dim });
  }

  if (dimMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(dimMatch[1]);
    db.dimensions = db.dimensions.filter((d) => d.id !== id);
    db.groups = db.groups.filter((g) => g.dimensionId !== id);
    addAuditLog(db, user.username, 'DELETE_DIMENSION', `ลบมิติ ${id}`);
    writeDb(db);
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
    if (!dimensionId || !name) return sendJson(res, 400, { error: 'กรุณาเลือกมิติและระบุชื่อกลุ่ม' });
    const group = {
      id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      dimensionId,
      code: code || 'กลุ่มใหม่',
      name,
      isMandatory: Boolean(body.isMandatory),
      rule: String(body.rule || 'ไม่เกิน 2 ตัวชี้วัด').trim()
    };
    db.groups.push(group);
    addAuditLog(db, user.username, 'CREATE_GROUP', `เพิ่มกลุ่ม ${group.code} ${group.name}`);
    writeDb(db);
    return sendJson(res, 201, { group });
  }

  const grpMatch = pathname.match(/^\/api\/groups\/([^/]+)$/);
  if (grpMatch && method === 'PUT') {
    if (!user || !['admin', 'editor'].includes(user.role)) return sendJson(res, 403, { error: 'ไม่มีสิทธิ์แก้ไขกลุ่ม' });
    const id = decodeURIComponent(grpMatch[1]);
    const grp = db.groups.find((g) => g.id === id);
    if (!grp) return sendJson(res, 404, { error: 'ไม่พบกลุ่มที่ระบุ' });
    const body = await parseBody(req);
    if (body.dimensionId !== undefined) grp.dimensionId = String(body.dimensionId);
    if (body.code !== undefined) grp.code = String(body.code).trim();
    if (body.name !== undefined) grp.name = String(body.name).trim();
    if (body.isMandatory !== undefined) grp.isMandatory = Boolean(body.isMandatory);
    if (body.rule !== undefined) grp.rule = String(body.rule).trim();
    addAuditLog(db, user.username, 'UPDATE_GROUP', `แก้ไขกลุ่ม ${grp.code} ${grp.name}`);
    writeDb(db);
    return sendJson(res, 200, { group: grp });
  }

  if (grpMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้นที่ลบกลุ่มได้' });
    const id = decodeURIComponent(grpMatch[1]);
    db.groups = db.groups.filter((g) => g.id !== id);
    addAuditLog(db, user.username, 'DELETE_GROUP', `ลบกลุ่ม ${id}`);
    writeDb(db);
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
      status: user.role === 'admin' ? (body.status || 'approved') : 'pending_review',
      isExampleFeatured: Boolean(body.isExampleFeatured),
      updatedAt: new Date().toISOString()
    };
    db.indicators.push(ind);
    addAuditLog(db, user.username, 'CREATE_INDICATOR', `เพิ่มตัวชี้วัดที่ ${ind.number}: ${ind.name}`);
    pushNotification(db, {
      title: `มีตัวชี้วัดใหม่รอตรวจสอบ (ตัวชี้วัดที่ ${ind.number})`,
      message: `${user.fullName} ได้บันทึกตัวชี้วัด "${ind.name}" เข้าสู่ระบบ`,
      type: 'info',
      targetRole: 'admin',
      createdBy: user.fullName
    });
    writeDb(db);
    return sendJson(res, 201, { indicator: ind });
  }

  const indMatch = pathname.match(/^\/api\/indicators\/([^/]+)$/);
  if (indMatch && method === 'PUT') {
    if (!user) return sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบ' });
    const id = decodeURIComponent(indMatch[1]);
    const ind = db.indicators.find((i) => i.id === id);
    if (!ind) return sendJson(res, 404, { error: 'ไม่พบตัวชี้วัด' });
    const body = await parseBody(req);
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
    if (user.role === 'admin' || user.role === 'reviewer') {
      if (body.inspectorComment !== undefined) ind.inspectorComment = String(body.inspectorComment);
      if (body.score69 !== undefined) ind.score69 = Number(body.score69);
      if (body.secretaryNote !== undefined) ind.secretaryNote = String(body.secretaryNote);
      if (body.status !== undefined) ind.status = String(body.status);
    } else if (user.role === 'editor' && body.status === 'pending_review') {
      ind.status = 'pending_review';
    }
    ind.updatedAt = new Date().toISOString();

    addAuditLog(db, user.username, 'UPDATE_INDICATOR', `แก้ไขตัวชี้วัดที่ ${ind.number} (${ind.status})`);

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

    writeDb(db);
    return sendJson(res, 200, { indicator: ind });
  }

  if (indMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้นที่ลบตัวชี้วัดได้' });
    const id = decodeURIComponent(indMatch[1]);
    db.indicators = db.indicators.filter((i) => i.id !== id);
    addAuditLog(db, user.username, 'DELETE_INDICATOR', `ลบตัวชี้วัด ${id}`);
    writeDb(db);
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
        existing.title = title;
        existing.dimensionCode = String(body.dimensionCode || '');
        existing.groupName = String(body.groupName || '');
        existing.content = content;
        existing.updatedAt = new Date().toISOString();
        addAuditLog(db, user.username, 'UPDATE_MARKDOWN', `แก้ไขเอกสาร Markdown: ${title}`);
        writeDb(db);
        return sendJson(res, 200, { doc: existing });
      }
    }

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
    addAuditLog(db, user.username, 'SAVE_MARKDOWN', `บันทึกเอกสาร Markdown: ${title}`);
    writeDb(db);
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
    db.markdownDocs = db.markdownDocs.filter((d) => d.id !== id);
    addAuditLog(db, user.username, 'DELETE_MARKDOWN', `ลบเอกสาร Markdown: ${doc.title}`);
    writeDb(db);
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
    if (db.users.some((u) => u.username === username)) {
      return sendJson(res, 409, { error: 'ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว' });
    }
    const newUser = {
      id: `usr-${Date.now()}`,
      username,
      passwordHash: hashPassword(password),
      fullName,
      role: ['admin', 'editor', 'reviewer'].includes(body.role) ? body.role : 'editor',
      agency: String(body.agency || 'สำนักงานปลัดกระทรวงการคลัง'),
      position: String(body.position || 'ผู้ประสานงาน'),
      active: true,
      createdAt: new Date().toISOString()
    };
    db.users.push(newUser);
    addAuditLog(db, user.username, 'CREATE_USER', `สร้างผู้ใช้ใหม่ ${username} (${newUser.role})`);
    pushNotification(db, {
      title: `สร้างบัญชีผู้ใช้ใหม่: ${fullName}`,
      message: `Admin ได้เพิ่มบัญชี "${username}" สิทธิ์ ${newUser.role} สังกัด ${newUser.agency}`,
      type: 'info',
      targetRole: 'admin',
      createdBy: user.fullName
    });
    writeDb(db);
    return sendJson(res, 201, { user: sanitizeUser(newUser) });
  }

  const usrMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (usrMatch && method === 'PUT') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(usrMatch[1]);
    const target = db.users.find((u) => u.id === id);
    if (!target) return sendJson(res, 404, { error: 'ไม่พบผู้ใช้' });
    const body = await parseBody(req);
    if (body.fullName !== undefined) target.fullName = String(body.fullName).trim();
    if (body.role !== undefined && ['admin', 'editor', 'reviewer'].includes(body.role)) target.role = body.role;
    if (body.agency !== undefined) target.agency = String(body.agency).trim();
    if (body.position !== undefined) target.position = String(body.position).trim();
    if (body.active !== undefined) target.active = Boolean(body.active);
    if (body.password && String(body.password).length >= 4) {
      target.passwordHash = hashPassword(String(body.password));
    }
    addAuditLog(db, user.username, 'UPDATE_USER', `อัปเดตบัญชี ${target.username}`);
    writeDb(db);
    return sendJson(res, 200, { user: sanitizeUser(target) });
  }

  if (usrMatch && method === 'DELETE') {
    if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้น' });
    const id = decodeURIComponent(usrMatch[1]);
    if (id === user.id) return sendJson(res, 400, { error: 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้' });
    db.users = db.users.filter((u) => u.id !== id);
    addAuditLog(db, user.username, 'DELETE_USER', `ลบบัญชี ${id}`);
    writeDb(db);
    return sendJson(res, 200, { ok: true });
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

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    if (pathname.startsWith('/api/')) {
      await handleApi(req, res, pathname);
    } else {
      serveStatic(req, res, pathname);
    }
  } catch (err) {
    console.error('Request error:', err);
    sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

ensureDb();
server.listen(PORT, () => {
  console.log(`PMQA Category 7 System running at http://localhost:${PORT}`);
});
