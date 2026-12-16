const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const riskAiRoutes = require('./routes');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PMQA_AI_BRIDGE_PORT || 3210);
const TOKEN_FILE = process.env.PMQA_AI_BRIDGE_TOKEN_FILE ||
  path.resolve(__dirname, '..', '..', 'PMQA7_TOOLS', 'pmqa7-ai-bridge.token');
const MAX_BODY_BYTES = 2 * 1024 * 1024;

const ALLOWED = new Map([
  ['/api/risk-ai/status', ['GET']],
  ['/api/risk-ai/exclusions', ['GET', 'PUT']],
  ['/api/risk-ai/preview', ['POST']],
  ['/api/risk-ai/import', ['POST']],
  ['/api/risk-ai/search', ['POST']],
  ['/api/risk-ai/analyze', ['POST']],
  ['/api/risk-ai/analyze-form', ['POST']]
]);
const ADMIN_ONLY = new Set([
  '/api/risk-ai/exclusions',
  '/api/risk-ai/preview',
  '/api/risk-ai/import'
]);

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(data));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getExpectedToken() {
  try {
    const token = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
    return token.length >= 48 ? token : '';
  } catch {
    return '';
  }
}

function timingSafeTokenMatch(req, expected) {
  const authorization = String(req.headers.authorization || '');
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match || !expected) return false;
  const supplied = Buffer.from(match[1], 'utf8');
  const correct = Buffer.from(expected, 'utf8');
  return supplied.length === correct.length && crypto.timingSafeEqual(supplied, correct);
}

async function handleRequest(req, res) {
  const requestUrl = new URL(req.url, 'http://' + HOST + ':' + PORT);
  if (requestUrl.pathname !== '/internal/ai-bridge' || req.method !== 'POST') {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }

  const expectedToken = getExpectedToken();
  if (!timingSafeTokenMatch(req, expectedToken)) {
    sendJson(res, 401, { error: 'Unauthorized' });
    return;
  }

  let incoming;
  try {
    incoming = await readRequestBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error.message });
    return;
  }

  const pathname = String(incoming.pathname || '');
  const method = String(incoming.method || '').toUpperCase();
  const allowedMethods = ALLOWED.get(pathname);
  if (!allowedMethods || !allowedMethods.includes(method)) {
    sendJson(res, 404, { error: 'AI route not allowed' });
    return;
  }

  const rawUser = incoming.user && typeof incoming.user === 'object' ? incoming.user : {};
  const role = String(rawUser.role || '');
  const username = String(rawUser.username || '').trim().slice(0, 80);
  if (!username || !['admin', 'editor'].includes(role)) {
    sendJson(res, 401, { error: 'Invalid user context' });
    return;
  }
  if (ADMIN_ONLY.has(pathname) && role !== 'admin') {
    sendJson(res, 403, { error: 'Admin only' });
    return;
  }

  let captured = null;
  try {
    await riskAiRoutes.handle({
      req: { method },
      res: {},
      pathname,
      method,
      user: { username, role, fullName: username },
      sendJson: (_res, status, data) => {
        captured = { status, data };
      },
      parseBody: async () => incoming.payload && typeof incoming.payload === 'object' ? incoming.payload : {},
      addAuditLog: () => {},
      writeDb: () => {}
    });
  } catch (error) {
    console.error('AI bridge handler failed:', pathname, error?.name || 'Error');
    sendJson(res, 500, { error: 'AI request failed' });
    return;
  }

  if (!captured) {
    sendJson(res, 500, { error: 'AI handler returned no response' });
    return;
  }
  sendJson(res, captured.status, captured.data);
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error('AI bridge request failed:', error?.name || 'Error');
    if (!res.headersSent) sendJson(res, 500, { error: 'Internal AI bridge error' });
    else res.destroy();
  });
});
server.requestTimeout = 660000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 5000;

server.listen(PORT, HOST, () => {
  console.log('PMQA7 AI bridge listening on ' + HOST + ':' + PORT);
  console.log('AI bridge accepts authenticated risk-AI requests only.');
});
