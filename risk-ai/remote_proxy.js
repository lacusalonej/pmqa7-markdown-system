const REMOTE_AI_ROUTES = new Map([
  ['/api/risk-ai/status', 'GET'],
  ['/api/risk-ai/exclusions', 'GET,PUT'],
  ['/api/risk-ai/preview', 'POST'],
  ['/api/risk-ai/import', 'POST'],
  ['/api/risk-ai/search', 'POST'],
  ['/api/risk-ai/analyze', 'POST'],
  ['/api/risk-ai/analyze-form', 'POST']
]);
const ADMIN_ONLY = new Set([
  '/api/risk-ai/exclusions',
  '/api/risk-ai/preview',
  '/api/risk-ai/import'
]);

function isPinggyTunnel(target) {
  return target.hostname.endsWith('.run.pinggy-free.link') ||
    target.hostname.endsWith('.free.pinggy.net');
}

async function getPinggyAccessCookie(target) {
  // Free Pinggy tunnels show a one-time warning page to new visitors.
  // The documented XHR handshake obtains the access cookie before API calls.
  const gateResponse = await fetch(target.toString(), {
    method: 'GET',
    headers: { 'X-Pinggy-No-Screen-Cookie': 'true' },
    signal: AbortSignal.timeout(20000)
  });

  let setCookies = [];
  if (typeof gateResponse.headers.getSetCookie === 'function') {
    setCookies = gateResponse.headers.getSetCookie();
  } else {
    const singleCookie = gateResponse.headers.get('set-cookie');
    if (singleCookie) setCookies = [singleCookie];
  }

  const cookieHeader = setCookies
    .map((value) => value.split(';', 1)[0].trim())
    .filter(Boolean)
    .join('; ');

  if (!cookieHeader) {
    const contentType = String(gateResponse.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      const body = await gateResponse.text().catch(() => '');
      if (/caution|pinggy\.web\.debugger|pinggyidentifier/i.test(body)) {
        throw new Error('Pinggy warning page did not issue an access cookie');
      }
    }
  }

  return cookieHeader;
}

async function handleRemoteAi(context) {
  const { req, res, pathname, method, user, sendJson, parseBody, addAuditLog, writeDb } = context;
  const allowedMethods = REMOTE_AI_ROUTES.get(pathname);
  if (!allowedMethods || !allowedMethods.split(',').includes(method)) return false;

  // Local AI instances do not proxy back to Render.
  const remoteUrl = String(process.env.PMQA_RISK_AI_REMOTE_URL || '').trim();
  const token = String(process.env.PMQA_RISK_AI_REMOTE_TOKEN || '');
  if (!remoteUrl && !token) return false;

  if (!user) {
    sendJson(res, 401, { error: 'กรุณาเข้าสู่ระบบก่อนใช้งานฐานความรู้ความเสี่ยง' });
    return true;
  }
  if (ADMIN_ONLY.has(pathname) && user.role !== 'admin') {
    sendJson(res, 403, { error: 'เฉพาะ Admin เท่านั้นที่จัดการส่วนนี้ได้' });
    return true;
  }
  if (!remoteUrl || !token) {
    sendJson(res, 503, { error: 'การตั้งค่าการเชื่อมต่อ AI Server ไม่ครบถ้วน' });
    return true;
  }

  let target;
  try {
    target = new URL(remoteUrl);
  } catch {
    sendJson(res, 503, { error: 'URL ของ AI Server ไม่ถูกต้อง' });
    return true;
  }
  if (target.protocol !== 'https:') {
    sendJson(res, 503, { error: 'AI Server ต้องเชื่อมต่อผ่าน HTTPS เท่านั้น' });
    return true;
  }

  try {
    const payload = method === 'GET' ? {} : await parseBody(req);
    const timeoutMs = pathname === '/api/risk-ai/import' ? 650000
      : pathname === '/api/risk-ai/analyze-form' ? 210000 : 150000;

    const requestHeaders = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token
    };

    // Pinggy's free HTTPS endpoint has a first-visit warning interstitial.
    // Complete its access handshake from Render, then forward only the
    // provider-issued cookie with the authenticated AI request.
    if (isPinggyTunnel(target)) {
      const pinggyCookie = await getPinggyAccessCookie(target);
      if (pinggyCookie) requestHeaders.Cookie = pinggyCookie;
    }

    const remoteResponse = await fetch(target.toString(), {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify({
        pathname,
        method,
        user: {
          username: String(user.username || '').slice(0, 80),
          role: user.role
        },
        payload
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });

    const result = await remoteResponse.json().catch(() => null);
    if (!result || typeof result !== 'object') {
      console.error(
        'Remote AI returned a non-JSON response:',
        pathname,
        'status=' + remoteResponse.status,
        'contentType=' + String(remoteResponse.headers.get('content-type') || 'unknown')
      );
      sendJson(res, 502, { error: 'AI Server ส่งข้อมูลตอบกลับไม่ถูกต้อง' });
      return true;
    }

    if (remoteResponse.ok && pathname === '/api/risk-ai/exclusions' && method === 'PUT' && addAuditLog) {
      addAuditLog(user.username, 'UPDATE_RISK_AI_EXCLUSIONS', 'ปรับรายการยกเว้นไฟล์ Excel ' + Number(result.count || 0) + ' รายการ');
      if (writeDb) writeDb();
    }
    if (remoteResponse.ok && pathname === '/api/risk-ai/import' && addAuditLog) {
      addAuditLog(
        user.username,
        'IMPORT_RISK_AI_XLSX',
        'นำเข้าไฟล์ Excel สำหรับฐานความรู้ความเสี่ยง ' +
          Number(result.importedFiles || 0) + ' ไฟล์ (' +
          Number(result.documentsAdded || 0) + ' เอกสาร)'
      );
      if (writeDb) writeDb();
    }

    sendJson(res, remoteResponse.status, result);
    return true;
  } catch (error) {
    const causeCode = error?.cause?.code || error?.cause?.name || 'none';
    console.error('Remote AI request failed:', pathname, error?.name || 'Error', 'cause=' + causeCode);
    sendJson(res, 502, {
      error: 'ไม่สามารถเชื่อมต่อ AI Server ได้ในขณะนี้ กรุณาลองใหม่ภายหลัง',
      remoteAiConfigured: true
    });
    return true;
  }
}

module.exports = { handleRemoteAi };
