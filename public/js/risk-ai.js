let riskAiPreviewData = null;
let riskAiExclusionsSaved = false;
let riskAiExclusionsVersion = null;
let riskAiBusy = false;
let riskAiUploadBusy = false;
let riskAiUploadedSources = [];
let riskAiUploadCounter = 0;
const RISK_AI_MAX_UPLOAD_SOURCES = 120;
const RISK_AI_MAX_UPLOAD_CHARS = 160000;

function riskAiEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function riskAiSetBusy(busy) {
  riskAiBusy = Boolean(busy);
  const controlsBusy = riskAiBusy || riskAiUploadBusy;
  ['riskAiSearchBtn', 'riskAiPreviewBtn', 'riskAiSaveExclusionsBtn', 'riskAiUploadBtn', 'riskAiClearUploadsBtn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = controlsBusy;
  });
  const analyzeBtn = document.getElementById('riskAiAnalyzeBtn');
  if (analyzeBtn) analyzeBtn.disabled = controlsBusy || analyzeBtn.dataset.modelAvailable !== 'true';
  const importBtn = document.getElementById('riskAiImportBtn');
  if (importBtn) {
    importBtn.disabled = riskAiBusy || !(riskAiPreviewData && riskAiExclusionsSaved && document.getElementById('riskAiConfirmBulk')?.checked);
  }
}

async function riskAiLoadStatus() {
  const target = document.getElementById('riskAiStatusText');
  if (!target || !window.PMQA?.data?.user) return;
  try {
    const status = await window.PMQA.api('/api/risk-ai/status');
    const modelText = status.modelConfigured
      ? 'เชื่อมต่อโมเดล AI: ' + riskAiEscape(status.modelProvider) + ' / ' + riskAiEscape(status.modelName)
      : 'ยังไม่ได้ตั้งค่าโมเดล AI สำหรับสร้างบทวิเคราะห์ (ค้นหลักฐานจาก Vector DB ได้แล้ว)';
    target.innerHTML =
      '<div class="admin-kpi-grid">' +
        '<div class="kpi-card"><div class="kpi-value">' + Number(status.documentCount || 0).toLocaleString('th-TH') + '</div><div class="kpi-label">ระเบียนความรู้</div></div>' +
        '<div class="kpi-card"><div class="kpi-value">' + Number(status.fileCount || 0).toLocaleString('th-TH') + '</div><div class="kpi-label">ไฟล์ที่นำเข้าแล้ว</div></div>' +
      '</div>' +
      '<div style="margin-top:10px;">' + riskAiEscape(modelText) + '</div>' +
      '<div class="form-hint" style="margin-top:6px;">Vectorizer: ' + riskAiEscape(status.embeddingModel || '-') + ' — ' + riskAiEscape(status.embeddingNote || '') + '</div>' +
      (status.lastImportAt ? '<div class="form-hint">นำเข้าล่าสุด: ' + riskAiEscape(status.lastImportAt) + '</div>' : '');
    const analyzeBtn = document.getElementById('riskAiAnalyzeBtn');
    if (analyzeBtn) {
      analyzeBtn.dataset.modelAvailable = status.modelConfigured ? 'true' : 'false';
      analyzeBtn.disabled = riskAiBusy || !status.modelConfigured;
      analyzeBtn.title = status.modelConfigured ? 'สร้างบทวิเคราะห์โดยอ้างอิงแหล่งข้อมูล' : 'ต้องตั้งค่าโมเดล AI ก่อน';
      analyzeBtn.textContent = status.modelConfigured
        ? '🧠 สร้างบทวิเคราะห์ความเสี่ยง'
        : '🧠 สร้างบทวิเคราะห์ความเสี่ยง (ยังไม่ตั้งค่าโมเดล AI)';
    }
    const notice = document.getElementById('riskAiAnalysisNotice');
    if (notice) {
      notice.textContent = status.modelConfigured
        ? 'บทวิเคราะห์จะแยกข้อเท็จจริง ความเสี่ยงที่อนุมาน และข้อมูลที่ต้องสอบถามเพิ่ม พร้อมอ้างอิงแหล่งข้อมูล'
        : 'ปัจจุบันพร้อมค้นหลักฐานแล้ว แต่ยังไม่สร้างข้อสรุปแทนโมเดล AI จนกว่าจะตั้งค่า Ollama หรือ OpenAI-compatible model';
    }
  } catch (error) {
    target.textContent = 'ไม่สามารถอ่านสถานะฐานความรู้: ' + error.message;
  }
}

async function riskAiLoadExclusions() {
  const box = document.getElementById('riskAiExclusions');
  if (!box || window.PMQA?.data?.user?.role !== 'admin') return;
  try {
    const result = await window.PMQA.api('/api/risk-ai/exclusions');
    box.value = result.text || '';
    riskAiExclusionsVersion = result.version || null;
    riskAiExclusionsSaved = true;
  } catch (error) {
    box.value = '# ไม่สามารถอ่านรายการยกเว้น: ' + error.message;
  }
}

function riskAiLoadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = [...document.scripts].find((script) => script.src === src);
    if (existing) {
      if (existing.dataset.loaded === 'true') return resolve();
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', () => reject(new Error('โหลดเครื่องมืออ่านไฟล์ไม่สำเร็จ')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error('ไม่สามารถโหลดเครื่องมืออ่านไฟล์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง'));
    document.head.appendChild(script);
  });
}

function riskAiNormalizeRows(rows, fileName, sheetName, sheetIndex, uploadId, maxRows, firstRow = 1) {
  const result = [];
  const header = Array.isArray(rows[0]) ? rows[0].map((value) => String(value ?? '').trim()) : [];
  for (let rowIndex = 0; rowIndex < rows.length && result.length < maxRows; rowIndex++) {
    const row = Array.isArray(rows[rowIndex]) ? rows[rowIndex] : [];
    const cells = row.map((value) => String(value ?? '').replace(/\s+/g, ' ').trim());
    if (!cells.some(Boolean)) continue;
    const parts = [];
    if (header.some(Boolean)) {
      const headerText = header.map((name, i) => name ? (name + ': ' + (cells[i] || '')) : (cells[i] || '')).filter(Boolean).join(' | ');
      parts.push('ข้อมูลตามหัวคอลัมน์: ' + headerText);
    } else {
      parts.push('ข้อมูลในแถว: ' + cells.filter(Boolean).join(' | '));
    }
    const content = parts.join('\n').slice(0, 2400);
    result.push({
      uploadId,
      sourceFile: fileName,
      sheetName: sheetName || 'Sheet',
      sheetIndex: Number(sheetIndex) || 1,
      rowStart: firstRow + rowIndex,
      rowEnd: firstRow + rowIndex,
      content
    });
  }
  return result;
}

async function riskAiParseUploadFile(file, uploadId) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('ไฟล์ ' + file.name + ' มีขนาดเกิน 10 MB');
  }

  if (['xlsx', 'xls', 'xlsm', 'csv'].includes(ext)) {
    if (!window.XLSX) {
      await riskAiLoadScript('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');
    }
    if (!window.XLSX) throw new Error('เครื่องมืออ่าน Excel ยังไม่พร้อมใช้งาน');
    const raw = ext === 'csv' ? await file.text() : await file.arrayBuffer();
    const workbook = window.XLSX.read(raw, {
      type: ext === 'csv' ? 'string' : 'array',
      cellDates: false,
      raw: false
    });
    let documents = [];
    for (let sheetIndex = 0; sheetIndex < workbook.SheetNames.length; sheetIndex++) {
      const sheetName = workbook.SheetNames[sheetIndex];
      const rows = window.XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
        header: 1,
        defval: '',
        blankrows: true,
        raw: false
      });
      const usedRange = window.XLSX.utils.decode_range(workbook.Sheets[sheetName]['!ref'] || 'A1');
      const firstRow = usedRange.s.r + 1;
      const remaining = RISK_AI_MAX_UPLOAD_SOURCES - documents.length;
      if (remaining <= 0) break;
      documents = documents.concat(
        riskAiNormalizeRows(rows, file.name, sheetName, sheetIndex + 1, uploadId, remaining, firstRow)
      );
    }
    return {
      documents,
      note: workbook.SheetNames.length + ' ชีต • ' + documents.length + ' ส่วนข้อมูล'
    };
  }

  if (ext === 'docx') {
    if (!window.mammoth) {
      await riskAiLoadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js');
    }
    if (!window.mammoth) throw new Error('เครื่องมืออ่านข้อความ Word ยังไม่พร้อมใช้งาน');
    const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    const text = String(result.value || '').replace(/\r/g, '').trim();
    if (!text) throw new Error('ไม่พบข้อความในเอกสาร Word');
    const documents = [];
    const chunkSize = 1800;
    const overlap = 180;
    for (let offset = 0, part = 1; offset < text.length && documents.length < RISK_AI_MAX_UPLOAD_SOURCES; offset += chunkSize - overlap, part++) {
      documents.push({
        uploadId,
        sourceFile: file.name,
        sheetName: 'เนื้อหา Word — ส่วนที่ ' + part,
        sheetIndex: 1,
        rowStart: part,
        rowEnd: part,
        content: text.slice(offset, offset + chunkSize)
      });
    }
    return { documents, note: documents.length + ' ส่วนข้อความ' };
  }

  throw new Error('รองรับ Excel (.xlsx, .xls, .xlsm), CSV (.csv) และ Word (.docx) เท่านั้น');
}

function riskAiUploadedChars() {
  return riskAiUploadedSources.reduce((sum, item) => sum + String(item.content || '').length, 0);
}

function riskAiRenderUploadedFiles() {
  const target = document.getElementById('riskAiUploadedFiles');
  const clearBtn = document.getElementById('riskAiClearUploadsBtn');
  if (!target) return;
  const grouped = new Map();
  riskAiUploadedSources.forEach((source) => {
    if (!grouped.has(source.uploadId)) {
      grouped.set(source.uploadId, { file: source.sourceFile, count: 0, sheets: new Set() });
    }
    const item = grouped.get(source.uploadId);
    item.count += 1;
    item.sheets.add(source.sheetName);
  });
  target.innerHTML = [...grouped.entries()].map(([uploadId, item]) =>
    '<div class="risk-ai-upload-item"><div><strong>📄 ' + riskAiEscape(item.file) + '</strong>' +
    '<div class="form-hint">' + item.count + ' ส่วนข้อมูล • ' + riskAiEscape([...item.sheets].slice(0, 3).join(', ')) +
    (item.sheets.size > 3 ? ' และอีก ' + (item.sheets.size - 3) + ' ชีต' : '') + '</div></div>' +
    '<button type="button" class="btn btn-sm btn-outline" data-risk-remove-upload="' + riskAiEscape(uploadId) + '">นำออก</button></div>'
  ).join('');
  if (clearBtn) clearBtn.disabled = riskAiUploadedSources.length === 0 || riskAiBusy || riskAiUploadBusy;
}

async function riskAiHandleUploads(files) {
  const status = document.getElementById('riskAiUploadStatus');
  if (!files.length) return;
  if (riskAiUploadedSources.length >= RISK_AI_MAX_UPLOAD_SOURCES) {
    showToast('มีข้อมูลแนบครบจำนวนสูงสุดแล้ว กรุณานำไฟล์เดิมออกก่อน', 'warning');
    return;
  }
  riskAiUploadBusy = true;
  riskAiSetBusy(false);
  if (status) status.textContent = 'กำลังอ่านข้อความจากไฟล์ที่เลือก...';
  let added = 0;
  const notes = [];
  try {
    for (const file of files) {
      const uploadId = String(++riskAiUploadCounter);
      const parsed = await riskAiParseUploadFile(file, uploadId);
      const room = RISK_AI_MAX_UPLOAD_SOURCES - riskAiUploadedSources.length;
      const remainingChars = RISK_AI_MAX_UPLOAD_CHARS - riskAiUploadedChars();
      let accepted = [];
      let usedChars = 0;
      for (const source of parsed.documents) {
        if (accepted.length >= room) break;
        const content = String(source.content || '').slice(0, 2400);
        if (usedChars + content.length > remainingChars) break;
        accepted.push({ ...source, content });
        usedChars += content.length;
      }
      if (!accepted.length) {
        notes.push(file.name + ': ไม่มีข้อความที่อ่านได้หรือเกินขีดจำกัดข้อมูลแนบ');
        continue;
      }
      riskAiUploadedSources = riskAiUploadedSources.concat(accepted);
      added += accepted.length;
      notes.push(file.name + ': อ่านได้ ' + accepted.length + ' ส่วน' +
        (accepted.length < parsed.documents.length ? ' (จำกัดตามขนาดข้อมูลที่แนบได้)' : ''));
    }
    riskAiRenderUploadedFiles();
    if (status) status.textContent = notes.join(' • ') || 'ไม่มีไฟล์ที่อ่านได้';
    if (added) {
      document.getElementById('riskAiAnswer').innerHTML = '';
      document.getElementById('riskAiSources').innerHTML = '';
      showToast('แนบเอกสารเพื่อวิเคราะห์แล้ว ' + added + ' ส่วนข้อมูล', 'success');
    }
  } catch (error) {
    if (status) status.textContent = error.message;
    showToast(error.message, 'error');
  } finally {
    riskAiUploadBusy = false;
    riskAiSetBusy(false);
    const input = document.getElementById('riskAiUploadInput');
    if (input) input.value = '';
  }
}

function riskAiRenderSources(sources) {
  const target = document.getElementById('riskAiSources');
  if (!target) return;
  if (!Array.isArray(sources) || !sources.length) {
    target.innerHTML = '<div class="form-hint">ไม่พบแหล่งข้อมูลที่ตรงกับคำค้นในฐานความรู้</div>';
    return;
  }
  const cards = sources.map((source, index) => {
    let html = '<div class="card" style="padding:12px;">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
      '<strong>[' + (index + 1) + '] ' + riskAiEscape(source.sourceFile) + '</strong>' +
      '<span class="badge badge-gray">คะแนนค้นคืน ' + Number(source.score || 0).toFixed(3) + '</span></div>' +
      (source.uploaded ? '<span class="badge badge-emerald">ไฟล์แนบชั่วคราว</span>' : '') +
      '<div class="form-hint" style="margin:5px 0 8px;">ชีต/ส่วน: ' + riskAiEscape(source.sheetName) +
      ' (ลำดับ ' + source.sheetIndex + ') • แถว/ส่วนที่: ' + source.rowStart +
      (source.unit ? ' • หน่วยงาน: ' + riskAiEscape(source.unit) : '') + '</div>';
    if (source.job) html += '<div><strong>Job:</strong> ' + riskAiEscape(source.job) + '</div>';
    if (source.task) html += '<div><strong>Task:</strong> ' + riskAiEscape(source.task) + '</div>';
    html += '<div style="white-space:pre-wrap;margin-top:6px;">' + riskAiEscape(source.content) + '</div></div>';
    return html;
  });
  target.innerHTML = '<h4 style="margin:0 0 10px;color:var(--navy-900);">หลักฐานอ้างอิงจากเอกสาร (' + sources.length + ' รายการ)</h4>' +
    '<div style="display:flex;flex-direction:column;gap:10px;">' + cards.join('') + '</div>';
}

async function riskAiSearch() {
  const question = document.getElementById('riskAiQuestion')?.value.trim();
  if (!question) {
    showToast('กรุณาพิมพ์คำถามหรือกระบวนงานที่ต้องการค้น', 'warning');
    return;
  }
  riskAiSetBusy(true);
  document.getElementById('riskAiAnswer').innerHTML = '';
  document.getElementById('riskAiSources').innerHTML = '<div class="form-hint">กำลังค้นหลักฐานในฐานความรู้...</div>';
  try {
    const result = await window.PMQA.api('/api/risk-ai/search', {
      method: 'POST',
      body: JSON.stringify({ question: question, topK: 8, additionalSources: riskAiUploadedSources })
    });
    riskAiRenderSources(result.results || []);
    if (!result.results?.length) {
      document.getElementById('riskAiAnswer').innerHTML = '<div class="card">ยังไม่พบข้อมูลที่เกี่ยวข้อง ลองใช้ชื่อกระบวนงานหรือคำสำคัญจากเอกสาร</div>';
    }
  } catch (error) {
    document.getElementById('riskAiSources').innerHTML = '';
    showToast(error.message, 'error');
  } finally {
    riskAiSetBusy(false);
  }
}

async function riskAiAnalyze() {
  const question = document.getElementById('riskAiQuestion')?.value.trim();
  if (!question) {
    showToast('กรุณาพิมพ์ประเด็นที่ต้องการวิเคราะห์', 'warning');
    return;
  }
  riskAiSetBusy(true);
  document.getElementById('riskAiAnswer').innerHTML = '<div class="card">กำลังค้นหลักฐานและจัดทำบทวิเคราะห์...</div>';
  document.getElementById('riskAiSources').innerHTML = '';
  try {
    const result = await window.PMQA.api('/api/risk-ai/analyze', {
      method: 'POST',
      body: JSON.stringify({ question: question, additionalSources: riskAiUploadedSources })
    });
    if (result.answer) {
      document.getElementById('riskAiAnswer').innerHTML =
        '<div class="card" style="border-left:4px solid var(--navy-700);">' +
        '<h4 style="margin-top:0;color:var(--navy-900);">ผลการวิเคราะห์</h4>' +
        '<div style="white-space:pre-wrap;line-height:1.75;">' + riskAiEscape(result.answer) + '</div></div>';
    } else {
      document.getElementById('riskAiAnswer').innerHTML =
        '<div class="card"><strong>ยังไม่สามารถสร้างบทวิเคราะห์อัตโนมัติได้</strong>' +
        '<p style="margin-bottom:0;">' + riskAiEscape(result.message || 'ยังไม่ได้ตั้งค่าโมเดล AI') + '</p></div>';
    }
    riskAiRenderSources(result.sources || []);
  } catch (error) {
    document.getElementById('riskAiAnswer').innerHTML = '';
    showToast(error.message, 'error');
  } finally {
    riskAiSetBusy(false);
  }
}

async function riskAiPreview() {
  if (!riskAiExclusionsSaved) {
    showToast('กรุณาบันทึกรายการยกเว้นก่อน แล้วจึงกด Preview', 'warning');
    return;
  }
  riskAiSetBusy(true);
  riskAiPreviewData = null;
  const summary = document.getElementById('riskAiPreviewSummary');
  const list = document.getElementById('riskAiPreviewList');
  summary.innerHTML = '<div class="form-hint">กำลังตรวจรายชื่อไฟล์ โดยยังไม่เปิดอ่านเนื้อหา XLSX...</div>';
  list.innerHTML = '';
  try {
    const result = await window.PMQA.api('/api/risk-ai/preview', {
      method: 'POST',
      body: JSON.stringify({})
    });
    riskAiPreviewData = result;
    summary.innerHTML =
      '<div class="admin-kpi-grid">' +
      '<div class="kpi-card"><div class="kpi-value">' + result.totalFiles + '</div><div class="kpi-label">ไฟล์ XLSX ที่พบ</div></div>' +
      '<div class="kpi-card"><div class="kpi-value">' + result.eligibleFiles + '</div><div class="kpi-label">พร้อมนำเข้า</div></div>' +
      '<div class="kpi-card"><div class="kpi-value">' + result.excludedFiles + '</div><div class="kpi-label">อยู่ในรายการยกเว้น</div></div></div>' +
      '<div class="form-hint" style="margin-top:8px;">' + riskAiEscape(result.note || '') + ' • ที่มา: ' + riskAiEscape(result.sourceRoot || '') + '</div>';
    const rows = (result.files || []).map((file) => {
      const action = file.status === 'eligible'
        ? '<button type="button" class="btn btn-sm btn-outline" data-risk-exclude="' + riskAiEscape(file.relativePath) + '">เพิ่มรายการยกเว้น</button>'
        : '—';
      const badge = file.status === 'excluded'
        ? '<span class="badge badge-rose">ยกเว้น</span>'
        : '<span class="badge badge-emerald">พร้อมนำเข้า</span>';
      const selectedSheets = Array.isArray(file.selectedSheets) && file.selectedSheets.length
        ? file.selectedSheets.map((sheet) =>
            'ชีต ' + Number(sheet.sheetIndex) + ': ' + riskAiEscape(sheet.sheetName)
          ).join('<br>')
        : (file.status === 'eligible' ? 'ชีตลำดับที่ 2' : '—');
      return '<tr><td>' + riskAiEscape(file.file) + '</td>' +
        '<td style="font-size:0.82rem;word-break:break-all;">' + riskAiEscape(file.relativePath) + '</td>' +
        '<td style="font-size:0.82rem;min-width:180px;">' + selectedSheets + '</td>' +
        '<td>' + badge + '</td><td>' + action + '</td></tr>';
    });
    list.innerHTML = '<table class="summary-table"><thead><tr><th>ไฟล์</th><th>เส้นทางสัมพัทธ์</th><th>ชีตที่จะอ่าน</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>' +
      '<tbody>' + rows.join('') + '</tbody></table>';
    summary.innerHTML += '<div class="form-hint" style="margin-top:8px;">รายการข้างต้นเป็นเพียงชื่อและเส้นทางไฟล์จากระบบแฟ้ม ยังไม่ได้เปิดไฟล์เพื่ออ่านเนื้อหา</div>';
    const confirm = document.getElementById('riskAiConfirmBulk');
    if (confirm) confirm.checked = false;
    showToast('ตรวจรายชื่อไฟล์เรียบร้อยแล้ว', 'success');
  } catch (error) {
    summary.textContent = error.message;
  } finally {
    riskAiSetBusy(false);
  }
}

async function riskAiSaveExclusions() {
  riskAiSetBusy(true);
  const text = document.getElementById('riskAiExclusions')?.value || '';
  const entries = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  try {
    const result = await window.PMQA.api('/api/risk-ai/exclusions', {
      method: 'PUT',
      body: JSON.stringify({ entries: entries, expectedVersion: riskAiExclusionsVersion })
    });
    riskAiExclusionsVersion = result.version || null;
    riskAiExclusionsSaved = true;
    riskAiPreviewData = null;
    document.getElementById('riskAiPreviewSummary').innerHTML =
      '<div class="form-hint">บันทึกรายการยกเว้นแล้ว ' + result.count + ' รายการ กรุณากด Preview อีกครั้งก่อนนำเข้า</div>';
    document.getElementById('riskAiPreviewList').innerHTML = '';
    document.getElementById('riskAiConfirmBulk').checked = false;
    showToast('บันทึกรายการยกเว้นแล้ว', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    riskAiSetBusy(false);
  }
}

async function riskAiImportBulk() {
  if (!riskAiPreviewData || !riskAiExclusionsSaved || !document.getElementById('riskAiConfirmBulk')?.checked) {
    showToast('กรุณาบันทึกรายการยกเว้น กด Preview และยืนยันรายการก่อน', 'warning');
    return;
  }
  if (!confirm('ยืนยันนำเข้าไฟล์ XLSX ที่ไม่ถูกยกเว้นทั้งหมด? ไฟล์ทั่วไปจะอ่านเฉพาะชีตลำดับที่ 2 ส่วนไฟล์ แบบฟอร์ม 2-4 กตน.xlsx จะอ่านเฉพาะ 3 ชีตที่กำหนด (ลำดับ 3, 7 และ 10) เท่านั้น')) return;
  riskAiSetBusy(true);
  const target = document.getElementById('riskAiImportResult');
  target.innerHTML = '<div class="form-hint">กำลังนำเข้าข้อมูลจากไฟล์ที่ผ่านการตรวจรายการยกเว้น...</div>';
  try {
    const result = await window.PMQA.api('/api/risk-ai/import', {
      method: 'POST',
      body: JSON.stringify({ confirmBulk: true })
    });
    let details = '';
    if (result.failures?.length) {
      details += '<ul>' + result.failures.map((item) => '<li>' + riskAiEscape(item.file) + ': ' + riskAiEscape(item.error) + '</li>').join('') + '</ul>';
    }
    if (result.skipped?.length) {
      details += '<details style="margin-top:8px;"><summary>ดูไฟล์ที่ข้าม</summary><ul>' +
        result.skipped.map((item) => '<li>' + riskAiEscape(item.file) + ' — ' + riskAiEscape(item.reason) + '</li>').join('') +
        '</ul></details>';
    }
    target.innerHTML = '<div class="card"><strong>นำเข้าเสร็จสิ้น</strong>' +
      '<div>นำเข้าได้ ' + result.importedFiles + ' ไฟล์ • เพิ่ม ' + result.documentsAdded + ' ระเบียน</div>' +
      '<div>ข้าม ' + result.skippedFiles + ' ไฟล์ • ผิดพลาด ' + result.failedFiles + ' ไฟล์</div>' + details + '</div>';
    await riskAiLoadStatus();
    showToast('นำเข้าฐานความรู้แล้ว', result.failedFiles ? 'warning' : 'success');
  } catch (error) {
    target.textContent = error.message;
    showToast(error.message, 'error');
  } finally {
    riskAiSetBusy(false);
  }
}

function renderRiskAiView() {
  const gate = document.getElementById('riskAiGate');
  const workspace = document.getElementById('riskAiWorkspace');
  if (!gate || !workspace) return;
  const user = window.PMQA?.data?.user;
  gate.style.display = user ? 'none' : 'block';
  workspace.style.display = user ? 'block' : 'none';
  if (!user) return;
  const adminPanel = document.getElementById('riskAiAdminPanel');
  if (adminPanel) adminPanel.style.display = user.role === 'admin' ? 'block' : 'none';
  riskAiLoadStatus();
  if (user.role === 'admin') riskAiLoadExclusions();
}

document.addEventListener('DOMContentLoaded', () => {
  const searchForm = document.getElementById('riskAiSearchForm');
  if (searchForm) searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    riskAiSearch();
  });
  const uploadInput = document.getElementById('riskAiUploadInput');
  const uploadBtn = document.getElementById('riskAiUploadBtn');
  if (uploadBtn && uploadInput) uploadBtn.addEventListener('click', () => uploadInput.click());
  if (uploadInput) uploadInput.addEventListener('change', (event) => {
    riskAiHandleUploads(Array.from(event.target.files || []));
  });
  const clearUploadsBtn = document.getElementById('riskAiClearUploadsBtn');
  if (clearUploadsBtn) clearUploadsBtn.addEventListener('click', () => {
    riskAiUploadedSources = [];
    riskAiRenderUploadedFiles();
    const status = document.getElementById('riskAiUploadStatus');
    if (status) status.textContent = 'นำไฟล์แนบออกแล้ว';
    document.getElementById('riskAiAnswer').innerHTML = '';
    document.getElementById('riskAiSources').innerHTML = '';
  });
  const uploadedFilesList = document.getElementById('riskAiUploadedFiles');
  if (uploadedFilesList) uploadedFilesList.addEventListener('click', (event) => {
    const removeButton = event.target.closest('[data-risk-remove-upload]');
    if (!removeButton) return;
    const uploadId = removeButton.getAttribute('data-risk-remove-upload');
    riskAiUploadedSources = riskAiUploadedSources.filter((item) => item.uploadId !== uploadId);
    riskAiRenderUploadedFiles();
    document.getElementById('riskAiAnswer').innerHTML = '';
    document.getElementById('riskAiSources').innerHTML = '';
  });
  const analyzeBtn = document.getElementById('riskAiAnalyzeBtn');
  if (analyzeBtn) analyzeBtn.addEventListener('click', riskAiAnalyze);
  const previewBtn = document.getElementById('riskAiPreviewBtn');
  if (previewBtn) previewBtn.addEventListener('click', riskAiPreview);
  const saveBtn = document.getElementById('riskAiSaveExclusionsBtn');
  if (saveBtn) saveBtn.addEventListener('click', riskAiSaveExclusions);
  const importBtn = document.getElementById('riskAiImportBtn');
  if (importBtn) importBtn.addEventListener('click', riskAiImportBulk);
  const exclusionsBox = document.getElementById('riskAiExclusions');
  if (exclusionsBox) exclusionsBox.addEventListener('input', () => {
    riskAiExclusionsSaved = false;
    riskAiPreviewData = null;
    const checkbox = document.getElementById('riskAiConfirmBulk');
    if (checkbox) checkbox.checked = false;
    riskAiSetBusy(false);
  });
  const confirmBox = document.getElementById('riskAiConfirmBulk');
  if (confirmBox) confirmBox.addEventListener('change', () => {
    if (importBtn) importBtn.disabled = riskAiBusy || !(riskAiPreviewData && riskAiExclusionsSaved && confirmBox.checked);
  });
  const previewList = document.getElementById('riskAiPreviewList');
  if (previewList) previewList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-risk-exclude]');
    if (!button) return;
    const box = document.getElementById('riskAiExclusions');
    const value = button.getAttribute('data-risk-exclude');
    const lines = (box.value || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.includes(value)) {
      box.value = (box.value.trim() ? box.value.trim() + '\n' : '') + value;
      riskAiExclusionsSaved = false;
      riskAiPreviewData = null;
      document.getElementById('riskAiConfirmBulk').checked = false;
      if (importBtn) importBtn.disabled = true;
      showToast('เพิ่มเส้นทางนี้ในรายการยกเว้นแล้ว อย่าลืมบันทึก', 'info');
    }
  });
});

window.renderRiskAiView = renderRiskAiView;
