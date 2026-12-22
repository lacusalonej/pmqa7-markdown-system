window.PMQA = {
  liveClientId: (window.crypto && typeof window.crypto.randomUUID === 'function')
    ? window.crypto.randomUUID()
    : 'pmqa-' + Date.now() + '-' + Math.random().toString(36).slice(2),
  data: null,
  publicDimension71: null,
  currentView: 'home',
  notifFilter: 'all',
  compareMode: 'score',
  attentionTab: 'zero',
  activityMode: 'all',
  dashboardLogs: null,
  dashboardLogsForUserId: null,
  dashboardLogsLoading: false,
  bookmarkDimFilter: 'all',
  lastFocusedEl: null,
  icons: {
    layers: '<svg class="ef-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',
    folder: '<svg class="ef-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>',
    target: '<svg class="ef-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
    trend: '<svg class="ef-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
    lock: '<svg class="ef-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    logout: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>',
    login: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/></svg>',
    check: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
    alert: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4m0 4h.01"/><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>',
    edit: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    bell: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    user: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>',
    database: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/></svg>',
    download: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>',
    eye: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    shield: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3Z"/></svg>',
    inbox: '<svg class="ef-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    arrowUp: '<svg class="ef-icon ef-icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'
  },
  api: async function (url, options = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-PMQA-Client-Id': window.PMQA.liveClientId,
        ...(options.headers || {})
      },
      ...options
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error || `เกิดข้อผิดพลาด (${res.status})`);
    }
    return json;
  },
  escapeHtml: function (str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },
  getInitials: function (name) {
    const clean = String(name || '').replace(/\(.*?\)/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (!parts.length) return 'PM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  },
  formatDate: function (iso) {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString('th-TH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  },
  getScoreTier: function (score) {
    const n = Number(score);
    if (score === '' || score === null || score === undefined || Number.isNaN(n)) {
      return { label: 'ยังไม่ได้ประเมิน', cls: 'badge-gray' };
    }
    if (n >= 470) return { label: `${n} คะแนน (Significance)`, cls: 'badge-emerald' };
    if (n >= 400) return { label: `${n} คะแนน (Advance)`, cls: 'badge-blue' };
    if (n >= 300) return { label: `${n} คะแนน (Basic)`, cls: 'badge-amber' };
    return { label: `${n} คะแนน (ต้องปรับปรุง)`, cls: 'badge-rose' };
  },
  getStatusBadge: function (status) {
    switch (status) {
      case 'approved':
        return '<span class="badge badge-emerald">อนุมัติแล้ว</span>';
      case 'needs_revision':
        return '<span class="badge badge-rose">ต้องปรับปรุง</span>';
      case 'pending_review':
        return '<span class="badge badge-amber">รอตรวจสอบ</span>';
      default:
        return '<span class="badge badge-gray">ฉบับร่าง</span>';
    }
  }
};

const VIEW_META = {
  home: { breadcrumb: 'ภาพรวมผู้บริหาร', title: 'ภาพรวมผลการดำเนินงาน PMQA หมวด 7' },
  examples: { breadcrumb: 'คำอธิบายตัวชี้วัด', title: 'คำอธิบายตัวชี้วัดและรายงานสรุป' },
  markdown: { breadcrumb: 'ฟอร์ม Markdown & AI', title: 'แบบฟอร์ม Markdown และวิเคราะห์ความเสี่ยง AI' },
  admin: { breadcrumb: 'ระบบ Admin หลังบ้าน', title: 'บริหารจัดการระบบ PMQA7' }
};

/* ---------- Utility UI Controls ---------- */
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
}

function renderVectorDbChunkButtons(chunkKeys) {
  const esc = window.PMQA.escapeHtml;
  const keys = [...new Set((Array.isArray(chunkKeys) ? chunkKeys : []).filter((key) => /^cat7-v3-p\d+$/.test(String(key))))];
  if (!keys.length) return '';
  return '<div class="vector-db-evidence-links">' + keys.map((key) => {
    const page = Number(String(key).match(/\d+$/)?.[0] || 0);
    return '<button type="button" class="vector-db-page-link" onclick="openVectorDbChunk(\'' + esc(key) + '\')">PDF หน้า ' + page + '</button>';
  }).join('') + '</div>';
}

function renderVectorDbDimensionSupplement(dim) {
  const supplement = dim && dim.vectorDbSupplement;
  if (!supplement || supplement.sourceKey !== 'pmqa7-cat7-indicators-pdf-20261222-v3') return '';
  const esc = window.PMQA.escapeHtml;
  const information = Array.isArray(supplement.additionalInformation) ? supplement.additionalInformation : [];
  const pages = Array.isArray(supplement.evidencePages) ? supplement.evidencePages : [];
  const notes = information.map((item) => '<div class="vector-db-note"><strong>เกณฑ์จากเอกสาร หน้า ' + esc(item.sourcePage) + '</strong><p>' + esc(item.text || '') + '</p>' + renderVectorDbChunkButtons([item.chunkKey]) + '</div>').join('');
  return '<details class="vector-db-details vector-db-dimension-details"><summary><strong>ข้อมูลเพิ่มเติมจากเอกสารล่าสุด</strong><span>' + pages.length + ' หน้าอ้างอิง</span></summary><div class="vector-db-details-body"><p class="vector-db-summary-text">' + esc(supplement.summary || '') + '</p>' + notes + '<div class="vector-db-source-caption">แหล่งข้อมูล: ' + esc(supplement.sourceFile || '') + '</div>' + renderVectorDbChunkButtons(pages.map((page) => 'cat7-v3-p' + page)) + '</div></details>';
}

function renderVectorDbGroupSupplement(group) {
  const supplement = group && group.vectorDbSupplement;
  if (!supplement || supplement.sourceKey !== 'pmqa7-cat7-indicators-pdf-20261222-v3') return '';
  const esc = window.PMQA.escapeHtml;
  const linked = Array.isArray(supplement.linkedIndicatorEvidence) ? supplement.linkedIndicatorEvidence : [];
  const proposed = Array.isArray(supplement.proposedIndicators) ? supplement.proposedIndicators : [];
  const forms = Array.isArray(supplement.proposalForms) ? supplement.proposalForms : [];
  const notes = Array.isArray(supplement.additionalInformation) ? supplement.additionalInformation : [];
  const agencies = Array.isArray(supplement.responsibleAgencies) ? supplement.responsibleAgencies : [];
  const indicatorRows = linked.map((item) => {
    const refs = [item.summaryEvidence && item.summaryEvidence.chunkKey, ...((item.detailEvidence && item.detailEvidence.chunkKeys) || [])].filter(Boolean);
    const comment = item.reviewComment ? '<div class="vector-db-review-comment"><strong>ความเห็นผู้ตรวจ</strong><p>' + esc(item.reviewComment) + '</p></div>' : '';
    const dataSource = (item.dataSourceAgencies || []).length ? '<div class="vector-db-indicator-meta">แหล่งข้อมูล/ผู้ดำเนินการสำรวจ: ' + esc(item.dataSourceAgencies.join(', ')) + '</div>' : '';
    const diff = (item.differencesFromMaster || []).length ? '<div class="vector-db-difference-note"><strong>หมายเหตุความแตกต่าง</strong><p>' + item.differencesFromMaster.map(esc).join(' ') + '</p></div>' : '';
    const nameAlignment = item.nameAlignmentStatus === 'needs_review' ? '<div class="vector-db-difference-note"><strong>ชื่อในตารางสรุป PDF (หน้า ' + esc(item.summaryTableEvidence && item.summaryTableEvidence.page) + ')</strong><p>' + esc(item.pdfSummaryTableLabel || '') + '</p><strong>ชื่อในแบบฟอร์มรายละเอียด PDF (หน้า ' + esc((item.detailEvidence && item.detailEvidence.pages && item.detailEvidence.pages[0]) || '-') + ')</strong><p>' + esc(item.pdfDetailFormTitle || '') + '</p><p>สถานะ: รอตรวจสอบความสอดคล้อง — ไม่เปลี่ยนชื่อใน Indicator Master</p>' + renderVectorDbChunkButtons([item.summaryTableEvidence && item.summaryTableEvidence.chunkKey, ...((item.detailEvidence && item.detailEvidence.chunkKeys) || [])]) + '</div>' : '';
    return '<article class="vector-db-indicator-row"><div class="vector-db-indicator-topline"><strong>ตัวชี้วัดที่ ' + esc(item.indicatorNo) + ' · ' + esc(item.indicatorTitle) + '</strong><span class="badge badge-gray">' + esc(item.score2569) + ' / 500 คะแนน</span></div><div class="vector-db-indicator-meta">หน่วยงานรับผิดชอบตามเอกสาร: ' + esc((item.pdfResponsibleAgencies || []).join(', ') || 'เอกสารไม่ได้ระบุ') + '</div>' + dataSource + comment + diff + nameAlignment + renderVectorDbChunkButtons(refs) + '</article>';
  }).join('');
  const proposedRows = proposed.map((item) => '<article class="vector-db-indicator-row vector-db-proposed-row"><div class="vector-db-indicator-topline"><strong>ข้อเสนอเพิ่มเติม · ตัวชี้วัดที่ ' + esc(item.indicatorNo) + ' · ' + esc(item.indicatorTitle) + '</strong><span class="badge badge-amber">เสนอเพิ่ม · ยังไม่มีคะแนน</span></div><div class="vector-db-indicator-meta">หน่วยงานตามเอกสาร: ' + esc((item.pdfResponsibleAgencies || []).join(', ') || 'เอกสารไม่ได้ระบุ') + '</div><p class="vector-db-muted">' + esc(item.reviewNote || '') + '</p>' + renderVectorDbChunkButtons([item.summaryEvidence && item.summaryEvidence.chunkKey, ...((item.detailEvidence && item.detailEvidence.chunkKeys) || [])]) + '</article>').join('');
  const formRows = forms.map((form) => '<article class="vector-db-form-row"><strong>แบบฟอร์มข้อเสนอที่ยังไม่มีชื่อตัวชี้วัด</strong><p>' + esc(form.note || 'ยังไม่มีรายละเอียดตัวชี้วัดในเอกสาร') + '</p>' + renderVectorDbChunkButtons(form.chunkKeys || []) + '</article>').join('');
  const noteRows = notes.map((note) => '<div class="vector-db-note"><strong>หมายเหตุการใช้กลุ่ม</strong><p>' + esc(note.text || '') + '</p>' + renderVectorDbChunkButtons(note.chunkKeys || []) + '</div>').join('');
  const countLabel = linked.length + ' รายการปัจจุบัน' + (proposed.length ? ' · ' + proposed.length + ' ข้อเสนอ' : '') + (forms.length ? ' · ' + forms.length + ' แบบฟอร์ม' : '');
  return '<details class="vector-db-details vector-db-group-details"><summary><strong>ข้อมูลจาก Vector DB</strong><span>' + countLabel + '</span></summary><div class="vector-db-details-body">' + (agencies.length ? '<div class="vector-db-source-caption">หน่วยงานตามเอกสาร: ' + esc(agencies.join(', ')) + '</div>' : '') + (indicatorRows || '<p class="vector-db-muted">ยังไม่พบตัวชี้วัดปัจจุบันที่จับคู่กับกลุ่มนี้ในเอกสาร</p>') + (proposedRows ? '<div class="vector-db-subsection-title">ข้อเสนอเพิ่มเติม (ยังไม่เปลี่ยนโครงสร้างจริง)</div>' + proposedRows : '') + (formRows ? '<div class="vector-db-subsection-title">แบบฟอร์มเสนอที่ยังไม่มีรายละเอียดตัวชี้วัด</div>' + formRows : '') + noteRows + '</div></details>';
}

function publicDimension71FieldValue(field) {
  const esc = window.PMQA.escapeHtml;
  if (field && field.value !== null && field.value !== undefined && String(field.value).trim() !== '') {
    return '<span class="public-d71-value">' + esc(field.value) + '</span>';
  }
  const status = field?.status || 'not_specified';
  const message = status === 'withheld_for_privacy'
    ? 'ไม่เปิดเผยข้อมูลส่วนบุคคลในหน้าสาธารณะ'
    : (status === 'blank_in_form' ? 'มีหัวข้อในแบบฟอร์ม แต่ยังไม่ได้กรอกข้อมูล' : 'ไม่ได้ระบุข้อมูลในเอกสารต้นฉบับ');
  return '<span class="public-d71-missing">' + message + '</span>';
}

function renderPublicDimension71Field(label, field) {
  const esc = window.PMQA.escapeHtml;
  const source = field?.source ? '<div class="public-d71-field-source">แหล่งข้อมูล: ' + esc(field.source) + '</div>' : '';
  const note = field?.note ? '<div class="public-d71-field-note">' + esc(field.note) + '</div>' : '';
  return '<div class="public-d71-field"><div class="public-d71-field-label">' + esc(label) + '</div><div class="public-d71-field-content">' + publicDimension71FieldValue(field) + source + note + '</div></div>';
}

function renderPublicDimension71YearTable(title, fields) {
  const esc = window.PMQA.escapeHtml;
  const years = ['2566', '2567', '2568', '2569'];
  const rows = years.map((year) => {
    const field = fields?.[year] || null;
    return '<tr><th scope="row">' + year + '</th><td>' + publicDimension71FieldValue(field) +
      (field?.note ? '<div class="public-d71-field-note">' + esc(field.note) + '</div>' : '') +
      '</td><td>' + esc(field?.source || 'ไม่ระบุแหล่งข้อมูล') + '</td></tr>';
  }).join('');
  return '<div class="public-d71-year-block"><h5>' + esc(title) + '</h5><div class="table-wrap"><table class="public-d71-year-table"><thead><tr><th>ปีงบประมาณ</th><th>ข้อมูล</th><th>แหล่งข้อมูล</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

function renderPublicDimension71EvidenceButtons(chunkKeys) {
  const esc = window.PMQA.escapeHtml;
  const keys = [...new Set((Array.isArray(chunkKeys) ? chunkKeys : []).filter((key) => /^cat7-v3-p\d+$/.test(String(key))))];
  if (!keys.length) return '';
  return '<div class="public-d71-evidence-links"><span>หลักฐานต้นทาง:</span>' + keys.map((key) => {
    const page = Number(String(key).match(/\d+$/)?.[0] || 0);
    return '<button type="button" class="public-d71-page-link" onclick="openPublicDimension71Chunk(\'' + esc(key) + '\')">PDF หน้า ' + page + '</button>';
  }).join('') + '</div>';
}

function renderPublicDimension71Indicator(indicator) {
  const esc = window.PMQA.escapeHtml;
  const name = indicator.name?.value || 'ไม่ได้ระบุชื่อตัวชี้วัด';
  const score = indicator.score2569?.value;
  const scoreText = score === null || score === undefined ? 'ไม่พบคะแนน' : String(score) + ' / 500 คะแนน';
  const agency = indicator.responsibleAgency?.value || 'ไม่ได้ระบุหน่วยงาน';
  const fields = [
    ['คำนิยาม', indicator.definition],
    ['วัตถุประสงค์', indicator.objective],
    ['วิธีการเก็บข้อมูล', indicator.collectionMethod],
    ['แหล่งข้อมูล', indicator.dataSource],
    ['สูตรการคำนวณ', indicator.formula],
    ['หน่วยวัด', indicator.unit],
    ['หน่วยงาน/สำนักที่ประสานงาน', indicator.coordinator?.agency],
    ['ชื่อผู้ประสานงาน', indicator.coordinator?.name],
    ['ตำแหน่งผู้ประสานงาน', indicator.coordinator?.position],
    ['เบอร์โทรศัพท์ผู้ประสานงาน', indicator.coordinator?.phone],
    ['หมายเหตุการเป็นตัวชี้วัดบังคับ', indicator.mandatoryNote]
  ];
  const fieldHtml = fields.map(([label, field]) => renderPublicDimension71Field(label, field)).join('');
  const reviewNotes = (indicator.reviewNotes || []).map((note) =>
    '<div class="public-d71-review-note"><strong>' + esc(note.source === 'PDF' ? 'ความเห็นผู้ตรวจจาก PDF' : 'หมายเหตุใน Indicator Master') +
    (note.page ? ' · หน้า ' + esc(note.page) : '') + '</strong><p>' + esc(note.text || '') + '</p></div>'
  ).join('');
  const reviewHtml = reviewNotes || '<p class="public-d71-muted">ไม่พบความเห็นผู้ตรวจที่ระบุไว้สำหรับรายการนี้</p>';
  const detailName = indicator.detailFormName;
  const detailNameNote = detailName?.status === 'blank_in_form'
    ? '<div class="public-d71-field-note">แบบฟอร์มรายละเอียดมีหัวข้อชื่อ แต่ยังไม่ได้กรอกชื่อในหน้านี้ โดยใช้ชื่อจากตารางสรุปและ Indicator Master แทน</div>'
    : '';
  const keys = indicator.evidence?.chunkKeys || [];
  const pages = (indicator.evidence?.pages || []).join(', ');
  return '<article class="public-d71-indicator-card">' +
    '<div class="public-d71-indicator-head"><div><div class="public-d71-indicator-number">ตัวชี้วัดที่ ' + esc(indicator.number) + '</div><h4>' + esc(name) + '</h4></div>' +
    '<div class="public-d71-score"><strong>' + esc(scoreText) + '</strong><span>คะแนนปีงบประมาณ 2569</span></div></div>' +
    '<div class="public-d71-indicator-meta"><span>หน่วยงานรับผิดชอบ: <strong>' + esc(agency) + '</strong></span><span>ประเภท: ตัวชี้วัดปัจจุบัน</span><span>หน้าอ้างอิง: ' + esc(pages || '-') + '</span></div>' +
    detailNameNote +
    '<h5>รายละเอียดและองค์ประกอบของตัวชี้วัด</h5><div class="public-d71-fields-grid">' + fieldHtml + '</div>' +
    renderPublicDimension71YearTable('ค่าเป้าหมายรายปี', indicator.targets) +
    renderPublicDimension71YearTable('ผลการดำเนินงานรายปี', indicator.performance) +
    '<div class="public-d71-reviews"><h5>ความเห็นผู้ตรวจและหมายเหตุ</h5>' + reviewHtml + '</div>' +
    renderPublicDimension71EvidenceButtons(keys) +
    '<div class="public-d71-source-foot">เอกสารต้นทาง: ' + esc(indicator.evidence?.sourceFile || '') + '</div>' +
  '</article>';
}

function renderPublicDimension71() {
  const container = document.getElementById('publicDimension71Content');
  if (!container) return;
  const data = window.PMQA.publicDimension71;
  if (!data) {
    container.innerHTML = '<p class="public-d71-loading">กำลังโหลดข้อมูลตัวชี้วัดมิติ 7.1 ปีงบประมาณ 2569...</p>';
    return;
  }
  if (data.error) {
    container.innerHTML = '<div class="public-d71-error">ไม่สามารถโหลดข้อมูลสาธารณะมิติ 7.1 ได้: ' + window.PMQA.escapeHtml(data.error) + '</div>';
    return;
  }

  const esc = window.PMQA.escapeHtml;
  const groups = Array.isArray(data.groups) ? data.groups : [];
  const counts = data.counts || {};
  const groupsHtml = groups.map((group) => {
    const indicatorHtml = (group.indicators || []).map(renderPublicDimension71Indicator).join('');
    const formsHtml = (group.proposalForms || []).map((form) =>
      '<div class="public-d71-proposal"><strong>แบบฟอร์มเสนอเพิ่มเติม · ยังไม่ใช่ตัวชี้วัดปัจจุบัน</strong><p>' +
      esc(form.note || 'มีแบบฟอร์มในเอกสาร แต่ยังไม่มีรายละเอียดตัวชี้วัด') + '</p>' +
      '<div>หน้าอ้างอิง: ' + esc((form.pages || []).join(', ') || '-') + '</div>' +
      renderPublicDimension71EvidenceButtons(form.chunkKeys || []) + '</div>'
    ).join('');
    const emptyHtml = !(group.indicators || []).length
      ? '<div class="public-d71-empty-group">ยังไม่มีการระบุตัวชี้วัดปัจจุบันในเอกสารปีงบประมาณ 2569</div>'
      : '';
    return '<section class="public-d71-group"><div class="public-d71-group-head"><div><div class="public-d71-group-code">' +
      esc(group.code) + (group.isMandatory ? ' · กลุ่มบังคับ' : '') + '</div><h3>' + esc(group.name) + '</h3></div>' +
      '<div class="public-d71-group-count">' + (group.indicators || []).length + ' ตัวชี้วัด</div></div>' +
      (group.rule ? '<div class="public-d71-rule">หลักเกณฑ์: ' + esc(group.rule) + '</div>' : '') +
      (group.description ? '<p class="public-d71-group-description">' + esc(group.description) + '</p>' : '') +
      (group.objective ? '<p class="public-d71-group-objective"><strong>วัตถุประสงค์ของกลุ่ม:</strong> ' + esc(group.objective) + '</p>' : '') +
      indicatorHtml + emptyHtml + formsHtml + '</section>';
  }).join('');

  const integrityWarning = counts.groups !== 4 || counts.currentIndicators !== 5
    ? '<div class="public-d71-integrity-warning">โปรดตรวจสอบความครบถ้วนของข้อมูล: พบ ' + esc(counts.groups) + ' กลุ่ม และ ' + esc(counts.currentIndicators) + ' ตัวชี้วัด</div>'
    : '';
  const dimensionEvidenceKeys = data.dimension?.evidence?.chunkKeys || [];
  container.innerHTML =
    '<div class="public-d71-heading"><div><div class="public-d71-eyebrow">สำนักงานปลัดกระทรวงการคลัง · PMQA หมวด 7</div>' +
    '<h2 id="publicD71Heading">ตัวชี้วัดมิติ 7.1 ที่นำเสนอในปีงบประมาณ 2569</h2>' +
    '<p>ข้อมูลตัวชี้วัดตามพันธกิจหลัก แผนยุทธศาสตร์ และผลการปรับปรุงการดำเนินการตามกฎหมาย พร้อมรายละเอียดและหลักฐานต้นทาง</p></div>' +
    '<span class="public-d71-public-label">ข้อมูลสาธารณะ · ไม่ต้องเข้าสู่ระบบ</span></div>' +
    (data.dimension?.summary ? '<p class="public-d71-dimension-summary">' + esc(data.dimension.summary) + '</p>' : '') +
    (data.dimension?.description ? '<div class="public-d71-context"><strong>คำอธิบายมิติ</strong><p>' + esc(data.dimension.description) + '</p></div>' : '') +
    (data.dimension?.criteria ? '<div class="public-d71-context"><strong>เกณฑ์ของมิติ</strong><p>' + esc(data.dimension.criteria) + '</p></div>' : '') +
    '<div class="public-d71-stats"><div><strong>' + esc(counts.currentIndicators || 0) + '</strong><span>ตัวชี้วัดปัจจุบัน</span></div>' +
    '<div><strong>' + esc(counts.groups || 0) + '</strong><span>กลุ่มตัวชี้วัด</span></div>' +
    '<div><strong>' + esc(counts.groupsWithoutCurrentIndicators || 0) + '</strong><span>กลุ่มที่ยังไม่มีตัวชี้วัดปัจจุบัน</span></div></div>' +
    integrityWarning + '<div class="public-d71-groups">' + groupsHtml + '</div>' +
    '<div class="public-d71-source-footer">แหล่งข้อมูล: ' + esc(data.source?.sourceFile || '') +
    ' · เปิดดูได้โดยไม่ต้อง Login · ข้อมูลต้นทางแสดงเฉพาะส่วนที่เชื่อมโยงกับมิติ 7.1</div>' +
    renderPublicDimension71EvidenceButtons(dimensionEvidenceKeys);
}

async function openPublicDimension71Chunk(chunkKey) {
  const modalId = 'vectorDbChunkModal';
  const body = document.getElementById('vectorDbChunkBody');
  const title = document.getElementById('vectorDbChunkTitle');
  const meta = document.getElementById('vectorDbChunkMeta');
  if (!body || !title || !meta || !/^cat7-v3-p\d+$/.test(String(chunkKey))) return;
  body.innerHTML = '<p class="form-hint">กำลังเปิดข้อมูลต้นทาง...</p>';
  openModal(modalId);
  try {
    const result = await window.PMQA.api('/api/public/pmqa7/dimension/7.1/chunks/' + encodeURIComponent(chunkKey));
    const chunk = result.chunk;
    const esc = window.PMQA.escapeHtml;
    title.textContent = 'ข้อมูลต้นทาง · PDF หน้า ' + Number(chunk.page_start);
    meta.textContent = (chunk.section_title || 'Vector DB') + ' · ' + chunk.chunk_key;
    body.innerHTML = '<div class="vector-db-chunk-source"><div class="vector-db-chunk-meta">มิติ 7.1 · Chunk ' + esc(chunk.chunk_key) +
      '</div><pre>' + esc(chunk.content || '') + '</pre></div>';
  } catch (error) {
    closeModal(modalId);
    showToast(error.message || 'ไม่สามารถเปิดข้อมูลต้นทางได้', 'error');
  }
}

async function openVectorDbChunk(chunkKey) {
  const modalId = 'vectorDbChunkModal';
  const body = document.getElementById('vectorDbChunkBody');
  const title = document.getElementById('vectorDbChunkTitle');
  const meta = document.getElementById('vectorDbChunkMeta');
  if (!body || !title || !meta || !/^cat7-v3-p\d+$/.test(String(chunkKey))) return;
  body.innerHTML = '<p class="form-hint">กำลังเปิดข้อมูลต้นทาง...</p>';
  openModal(modalId);
  try {
    const result = await window.PMQA.api('/api/vector-db/chunks/' + encodeURIComponent(chunkKey));
    const chunk = result.chunk;
    const esc = window.PMQA.escapeHtml;
    const page = Number(chunk.page_start);
    title.textContent = 'ข้อมูลต้นทาง · PDF หน้า ' + page;
    meta.textContent = (chunk.section_title || 'Vector DB') + ' · ' + chunk.chunk_key;
    body.innerHTML = '<div class="vector-db-chunk-source"><div class="vector-db-chunk-meta">มิติ ' + esc(chunk.dimension || '-') + ' · ตัวชี้วัด ' + esc(chunk.indicator_no || '-') + ' · Chunk ' + esc(chunk.chunk_key) + '</div><pre>' + esc(chunk.content || '') + '</pre></div>';
  } catch (error) {
    closeModal(modalId);
    if (/เข้าสู่ระบบ/.test(error.message || '')) openModal('loginModal');
    else showToast(error.message || 'ไม่สามารถเปิดข้อมูลต้นทางได้', 'error');
  }
}

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  window.PMQA.lastFocusedEl = document.activeElement;
  el.classList.add('open');
  const firstInput = el.querySelector('input:not([type="hidden"]), select, textarea, button.btn-primary, button.modal-close');
  if (firstInput) setTimeout(() => firstInput.focus({ preventScroll: true }), 40);
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  if (window.PMQA.lastFocusedEl && typeof window.PMQA.lastFocusedEl.focus === 'function') {
    try { window.PMQA.lastFocusedEl.focus({ preventScroll: true }); } catch {}
    window.PMQA.lastFocusedEl = null;
  }
}

function setMobileSidebarOpen(open) {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const menuBtn = document.getElementById('mobileMenuBtn');
  if (!sidebar || !backdrop) return;
  sidebar.classList.toggle('mobile-open', open);
  backdrop.classList.toggle('open', open);
  if (menuBtn) menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function applySidebarCollapsed(collapsed) {
  const shell = document.getElementById('appShell');
  const btn = document.getElementById('sidebarCollapseBtn');
  if (!shell) return;
  shell.classList.toggle('sidebar-collapsed', Boolean(collapsed));
  localStorage.setItem('pmqa_sidebar_collapsed', collapsed ? '1' : '0');
  if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}

function updateTopbarMeta(viewName) {
  const info = VIEW_META[viewName] || VIEW_META.home;
  const bc = document.getElementById('topbarBreadcrumb');
  const title = document.getElementById('topbarPageTitle');
  if (bc) bc.textContent = info.breadcrumb;
  if (title) title.textContent = info.title;
}

function switchView(viewName) {
  const currentUser = window.PMQA.data?.user;
  if (['markdown', 'admin'].includes(viewName) && currentUser?.role !== 'admin') {
    if (!currentUser) { openModal('loginModal'); return; }
    showToast('บัญชี Editor สามารถใช้งานได้เฉพาะหน้า 1 และหน้า 2', 'warning');
    return;
  }
  window.PMQA.currentView = viewName;
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });
  updateTopbarMeta(viewName);
  setMobileSidebarOpen(false);
  efHideChartTip();

  if (viewName === 'admin' && typeof renderAdminView === 'function') {
    renderAdminView();
  }
  if (viewName === 'markdown' && typeof renderRiskAiView === 'function') {
    renderRiskAiView();
  }
  if (viewName === 'home') {
    ensureDashboardAuditLogs();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function applyFontSize(size) {
  const allowed = [15, 16, 17, 18, 19, 20, 21];
  const parsed = Number(size);
  const px = allowed.includes(parsed) ? parsed : 16;
  document.documentElement.style.setProperty('--base-font-size', `${px}px`);
  localStorage.setItem('pmqa_font_size', String(px));
  document.querySelectorAll('.font-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.font) === px);
  });
}

/* ---------- Chart Floating Tooltip Helpers ---------- */
function efShowChartTip(event, htmlContent) {
  const tip = document.getElementById('efChartTooltip');
  if (!tip) return;
  tip.innerHTML = htmlContent;
  tip.classList.add('visible');
  tip.setAttribute('aria-hidden', 'false');
  efMoveChartTip(event);
}

function efMoveChartTip(event) {
  const tip = document.getElementById('efChartTooltip');
  if (!tip || !tip.classList.contains('visible')) return;
  let clientX = 0;
  let clientY = 0;
  if (event && typeof event.clientX === 'number') {
    clientX = event.clientX;
    clientY = event.clientY;
  } else if (event && event.target && typeof event.target.getBoundingClientRect === 'function') {
    const rect = event.target.getBoundingClientRect();
    clientX = rect.left + rect.width / 2;
    clientY = rect.top;
  }
  const pad = 12;
  const w = tip.offsetWidth || 200;
  const h = tip.offsetHeight || 60;
  let left = clientX + 14;
  let top = clientY - h - 10;
  if (left + w + pad > window.innerWidth) left = clientX - w - 14;
  if (left < pad) left = pad;
  if (top < pad) top = clientY + 18;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

function efHideChartTip() {
  const tip = document.getElementById('efChartTooltip');
  if (!tip) return;
  tip.classList.remove('visible');
  tip.setAttribute('aria-hidden', 'true');
}

/* ---------- Data Bootstrap & Live Events ---------- */
async function refreshBootstrap() {
  const prevUserId = window.PMQA.data?.user?.id || null;
  const [bootstrapResult, publicResult] = await Promise.allSettled([
    window.PMQA.api('/api/bootstrap'),
    window.PMQA.api('/api/public/pmqa7/dimension/7.1?fiscalYear=2569')
  ]);
  if (bootstrapResult.status !== 'fulfilled') throw bootstrapResult.reason;
  const data = bootstrapResult.value;
  window.PMQA.data = data;
  window.PMQA.publicDimension71 = publicResult.status === 'fulfilled'
    ? publicResult.value
    : { error: publicResult.reason?.message || 'ไม่สามารถโหลดข้อมูลสาธารณะมิติ 7.1 ได้' };
  if ((data.user?.id || null) !== prevUserId) {
    window.PMQA.dashboardLogs = null;
    window.PMQA.dashboardLogsForUserId = null;
  }
  if (data.user) connectLiveEvents();
  else disconnectLiveEvents();
  renderAll();
  ensureDashboardAuditLogs();
}

async function ensureDashboardAuditLogs() {
  const user = window.PMQA.data?.user;
  if (!user || user.role !== 'admin') return;
  if (window.PMQA.dashboardLogsLoading) return;
  if (window.PMQA.dashboardLogs && window.PMQA.dashboardLogsForUserId === user.id) return;
  window.PMQA.dashboardLogsLoading = true;
  try {
    const res = await window.PMQA.api('/api/admin/audit-logs');
    window.PMQA.dashboardLogs = res.logs || [];
    window.PMQA.dashboardLogsForUserId = user.id;
    renderRecentActivity();
  } catch {
    window.PMQA.dashboardLogs = [];
    window.PMQA.dashboardLogsForUserId = user.id;
    renderRecentActivity();
  } finally {
    window.PMQA.dashboardLogsLoading = false;
  }
}

function connectLiveEvents() {
  if (!window.PMQA.data?.user || typeof EventSource === 'undefined') return;
  const current = window.PMQA.liveEvents;
  if (current && current.readyState !== EventSource.CLOSED) return;
  const source = new EventSource('/api/events?clientId=' + encodeURIComponent(window.PMQA.liveClientId));
  window.PMQA.liveEvents = source;
  source.addEventListener('data-changed', (event) => {
    let payload = {};
    try { payload = JSON.parse(event.data || '{}'); } catch {}
    if (payload.sourceClientId && payload.sourceClientId === window.PMQA.liveClientId) return;
    const actor = String(payload.actorName || 'ผู้ใช้งานท่านอื่น');
    showToast(actor + ' มีการบันทึกข้อมูลในระบบแล้ว หากกำลังแก้ไขรายการเดียวกัน โปรดโหลดข้อมูลล่าสุดก่อนบันทึก', 'info');
  });
  source.onerror = () => {
    if (source.readyState === EventSource.CLOSED && window.PMQA.liveEvents === source) {
      window.PMQA.liveEvents = null;
    }
  };
}

function disconnectLiveEvents() {
  if (window.PMQA.liveEvents) {
    window.PMQA.liveEvents.close();
    window.PMQA.liveEvents = null;
  }
}

function renderAll() {
  const fiscalYear = window.PMQA.data?.meta?.fiscalYear || '2569';
  const fyEl = document.getElementById('topbarFiscalYear');
  if (fyEl) fyEl.textContent = `ปีงบประมาณ ${fiscalYear}`;
  updateTopbarMeta(window.PMQA.currentView);

  renderAuthHeader();
  renderNotifications();
  renderPublicDimension71();
  renderHomeView();
  renderExamplesView();
  if (typeof refreshMarkdownSelectors === 'function') {
    refreshMarkdownSelectors();
  }
  if (typeof renderAdminView === 'function' && window.PMQA.currentView === 'admin') {
    renderAdminView();
  }
  if (typeof renderRiskAiView === 'function' && window.PMQA.currentView === 'markdown') {
    renderRiskAiView();
  }
}

function applyRoleNavigation() {
  const user = window.PMQA.data?.user;
  const canAccessAdminViews = user?.role === 'admin';

  document.querySelectorAll('.nav-tab[data-view="markdown"], .nav-tab[data-view="admin"]').forEach((tab) => {
    tab.hidden = !canAccessAdminViews;
  });

  const adminGroupLabel = document.getElementById('adminNavGroupLabel');
  if (adminGroupLabel) adminGroupLabel.hidden = !canAccessAdminViews;

  // Hide shortcuts that open the Markdown editor for non-Admin accounts.
  document.querySelectorAll('button[onclick]').forEach((button) => {
    const action = button.getAttribute('onclick') || '';
    if (action.includes("switchView('markdown')")) button.hidden = !canAccessAdminViews;
  });

  if (!canAccessAdminViews && ['markdown', 'admin'].includes(window.PMQA.currentView)) {
    switchView('home');
  }
}

async function handleLogout() {
  try {
    await window.PMQA.api('/api/auth/logout', { method: 'POST' });
    showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
    await refreshBootstrap();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderAuthHeader() {
  const slot = document.getElementById('authHeaderSlot');
  const sidebarSlot = document.getElementById('sidebarUserSlot');
  const user = window.PMQA.data?.user;
  const esc = window.PMQA.escapeHtml;
  applyRoleNavigation();

  const roleLabels = {
    admin: 'ผู้ดูแลระบบ (Admin)',
    editor: 'ผู้ประสานงาน (Editor)'
  };

  if (!user) {
    if (slot) {
      slot.innerHTML = `
        <button type="button" class="btn btn-primary btn-sm" id="openLoginModalBtn">
          ${window.PMQA.icons.login}
          <span>เข้าสู่ระบบ</span>
        </button>
      `;
      document.getElementById('openLoginModalBtn').addEventListener('click', () => openModal('loginModal'));
    }
    if (sidebarSlot) {
      sidebarSlot.innerHTML = `
        <div class="sidebar-user-card">
          <div class="sidebar-guest-note">โหมดผู้เยี่ยมชม • เข้าสู่ระบบเพื่อจัดการข้อมูล</div>
          <button type="button" class="btn btn-gold btn-sm sidebar-login-btn" id="sidebarLoginBtn" style="width:100%;" title="เข้าสู่ระบบ">
            ${window.PMQA.icons.login}
            <span class="sidebar-btn-label">เข้าสู่ระบบ</span>
          </button>
        </div>
      `;
      document.getElementById('sidebarLoginBtn').addEventListener('click', () => {
        setMobileSidebarOpen(false);
        openModal('loginModal');
      });
    }
    return;
  }

  const initials = esc(window.PMQA.getInitials(user.fullName || user.username));
  const roleLabel = roleLabels[user.role] || user.role;

  if (slot) {
    slot.innerHTML = `
      <div class="header-user-chip" title="${esc(user.fullName)} — ${esc(roleLabel)}">
        <span class="user-avatar user-avatar-sm" aria-hidden="true">${initials}</span>
        <div class="header-user-meta">
          <div class="header-user-name">${esc(user.fullName)}</div>
          <div class="header-user-role">${esc(roleLabel)}</div>
        </div>
      </div>
    `;
  }

  if (sidebarSlot) {
    sidebarSlot.innerHTML = `
      <div class="sidebar-user-card">
        <div class="sidebar-user-row">
          <span class="user-avatar" aria-hidden="true">${initials}</span>
          <div class="sidebar-user-meta">
            <div class="sidebar-user-name" title="${esc(user.fullName)}">${esc(user.fullName)}</div>
            <div class="sidebar-user-role">${esc(roleLabel)}</div>
          </div>
        </div>
        <button type="button" class="btn sidebar-logout-btn" id="logoutBtn" title="ออกจากระบบ">
          ${window.PMQA.icons.logout}
          <span class="sidebar-btn-label">ออกจากระบบ</span>
        </button>
      </div>
    `;
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  }
}

/* ---------- Notifications ---------- */
function renderNotifications() {
  const notifications = window.PMQA.data?.notifications || [];
  const user = window.PMQA.data?.user;
  const unreadCount = user
    ? notifications.filter((n) => !n.isRead).length
    : notifications.length;

  const badge = document.getElementById('notifCountBadge');
  if (badge) {
    badge.textContent = String(unreadCount);
    badge.classList.toggle('hidden', unreadCount === 0);
  }

  const listEl = document.getElementById('notifList');
  if (!listEl) return;
  const filtered = window.PMQA.notifFilter === 'unread' && user
    ? notifications.filter((n) => !n.isRead)
    : notifications;

  if (!filtered.length) {
    listEl.innerHTML = `
      <div class="empty-state" style="margin:8px;">
        <div class="empty-state-icon">${window.PMQA.icons.bell}</div>
        <h4>ไม่มีรายการแจ้งเตือน</h4>
        <p>${user ? 'ยังไม่มีรายการแจ้งเตือนใหม่ในขณะนี้' : 'กรุณาเข้าสู่ระบบเพื่อดูการแจ้งเตือนภายใน'}</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered.map((n) => `
    <div class="notif-item type-${window.PMQA.escapeHtml(n.type || 'info')} ${!n.isRead ? 'unread' : ''}">
      <div class="notif-item-head">
        <div class="notif-item-title">${window.PMQA.escapeHtml(n.title)}</div>
        ${user && !n.isRead ? `<button type="button" class="btn btn-sm btn-outline" onclick="markNotifRead('${window.PMQA.escapeHtml(n.id)}')">รับทราบ</button>` : ''}
      </div>
      <div class="notif-item-msg">${window.PMQA.escapeHtml(n.message)}</div>
      <div class="notif-item-meta">
        <span>โดย: ${window.PMQA.escapeHtml(n.createdBy || 'ระบบ')}</span>
        <span>${window.PMQA.formatDate(n.createdAt)}</span>
      </div>
    </div>
  `).join('');
}

async function markNotifRead(id) {
  try {
    await window.PMQA.api(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
    await refreshBootstrap();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ---------- Global Search ---------- */
function renderGlobalSearchResults(query) {
  const box = document.getElementById('globalSearchResults');
  const input = document.getElementById('globalSearchInput');
  if (!box || !input) return;
  const q = String(query || '').trim().toLowerCase();
  if (!q || !window.PMQA.data) {
    box.hidden = true;
    box.innerHTML = '';
    input.setAttribute('aria-expanded', 'false');
    return;
  }

  const user = window.PMQA.data.user;
  const pool = (user && window.PMQA.data.indicators?.length)
    ? window.PMQA.data.indicators
    : (window.PMQA.data.homeIndicators || []);
  const dims = window.PMQA.data.dimensions || [];

  const matches = pool.filter((ind) => {
    const dim = dims.find((d) => d.id === ind.dimensionId);
    const hay = `${ind.number} ${ind.name} ${ind.agencyCode || ''} ${dim?.code || ''} ${dim?.shortTitle || ''}`.toLowerCase();
    return hay.includes(q);
  }).slice(0, 8);

  if (!matches.length) {
    box.innerHTML = '<div style="padding:12px;text-align:center;color:var(--ef-text-secondary);font-size:0.82rem;">ไม่พบตัวชี้วัดที่ตรงกับคำค้น</div>';
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    return;
  }

  const esc = window.PMQA.escapeHtml;
  box.innerHTML = matches.map((ind) => {
    const dim = dims.find((d) => d.id === ind.dimensionId);
    return `
      <button type="button" class="search-result-item" role="option" data-search-ind-id="${esc(ind.id)}">
        <span class="search-result-num">${esc(ind.number)}</span>
        <span class="search-result-body">
          <div class="search-result-name">${esc(ind.name)}</div>
          <div class="search-result-meta">มิติ ${esc(dim?.code || '-')} • ${esc(ind.agencyCode || '-')} • ${esc(ind.score69 ?? '-')} คะแนน</div>
        </span>
      </button>
    `;
  }).join('');
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

/* ---------- Shared Indicator Detail Sheet ---------- */
function buildExampleSheetHtml(ind, dim, grp) {
  const esc = window.PMQA.escapeHtml;
  const tier = window.PMQA.getScoreTier(ind.score69);
  const fiscalYear = window.PMQA.data?.meta?.fiscalYear || '2569';
  const coordsHtml = (ind.coordinators || []).map((c) => `
    <div style="margin-bottom:4px;">
      ${c.name ? `<strong>ชื่อ-นามสกุล:</strong> ${esc(c.name)} &nbsp;|&nbsp;` : ''}
      <strong>หน่วยงาน:</strong> ${esc(c.agency || '-')}
      ${c.phone ? ` &nbsp;|&nbsp; <strong>เบอร์โทร:</strong> ${esc(c.phone)}` : ''}
      ${c.position ? ` &nbsp;|&nbsp; <strong>ตำแหน่ง:</strong> ${esc(c.position)}` : ''}
    </div>
  `).join('');

  return `
    <div class="example-sheet-header">
      <div style="min-width:0;flex:1 1 280px;">
        <span class="badge badge-navy">ฐานข้อมูลตัวชี้วัด หมวด 7 • ตัวชี้วัดที่ ${esc(ind.number)}</span>
        <h4 class="example-sheet-title">${esc(ind.name)}</h4>
        <div class="example-sheet-org">สำนักงานปลัดกระทรวงการคลัง ประจำปีงบประมาณ ${esc(fiscalYear)}</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <span class="badge ${tier.cls}">${tier.label}</span>
        <button type="button" class="btn btn-sm btn-primary" onclick="downloadIndicatorFormXlsx('${esc(ind.id)}')">
          ${window.PMQA.icons.download}
          <span>ดาวน์โหลดฟอร์ม (.xlsx)</span>
        </button>
      </div>
    </div>
    <table class="doc-table">
      <tr>
        <th>มิติที่</th>
        <td>${esc(dim ? `${dim.code} ${dim.title}` : ind.dimensionId)}</td>
      </tr>
      <tr>
        <th>กลุ่ม</th>
        <td>${esc(grp ? `${grp.code} ${grp.name}` : ind.groupId)}</td>
      </tr>
      <tr>
        <th>ชื่อตัวชี้วัด</th>
        <td><strong>${esc(ind.name)}</strong>${ind.mandatoryNote ? `<div class="form-hint">${esc(ind.mandatoryNote)}</div>` : ''}</td>
      </tr>
      <tr>
        <th>คำนิยาม</th>
        <td style="white-space:pre-line;">${esc(ind.definition || '-')}</td>
      </tr>
      <tr>
        <th>วัตถุประสงค์</th>
        <td style="white-space:pre-line;">${esc(ind.objective || '-')}</td>
      </tr>
      <tr>
        <th>วิธีการเก็บข้อมูล</th>
        <td style="white-space:pre-line;">${esc(ind.collectionMethod || '-')}</td>
      </tr>
      <tr>
        <th>แหล่งข้อมูล</th>
        <td style="white-space:pre-line;word-break:break-word;">${esc(ind.dataSource || '-')}</td>
      </tr>
      <tr>
        <th>ผู้ประสานงานตัวชี้วัด</th>
        <td>${coordsHtml || '-'}</td>
      </tr>
      <tr>
        <th>หน่วยวัด</th>
        <td>${esc(ind.unit || '-')}</td>
      </tr>
      <tr>
        <th>เกณฑ์เป้าหมายแต่ละปี</th>
        <td>
          <table class="mini-year-table">
            <thead>
              <tr><th>2566</th><th>2567</th><th>2568</th><th>2569</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>${esc(ind.targets?.['2566'] || '-')}</td>
                <td>${esc(ind.targets?.['2567'] || '-')}</td>
                <td>${esc(ind.targets?.['2568'] || '-')}</td>
                <td><strong>${esc(ind.targets?.['2569'] || '-')}</strong></td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>
      <tr>
        <th>สูตรการคำนวณ</th>
        <td style="white-space:pre-line;">${esc(ind.formula || '-')}</td>
      </tr>
      <tr>
        <th>ผลการดำเนินงาน</th>
        <td>
          <table class="mini-year-table">
            <thead>
              <tr><th>2566</th><th>2567</th><th>2568</th><th>2569</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>${esc(ind.performance?.['2566'] || '-')}</td>
                <td>${esc(ind.performance?.['2567'] || '-')}</td>
                <td>${esc(ind.performance?.['2568'] || '-')}</td>
                <td>${esc(ind.performance?.['2569'] || '-')}</td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>
      <tr>
        <th>ผลคะแนน PMQA ปี 69 (คะแนนเต็ม 500 คะแนน)</th>
        <td>
          <span class="badge ${tier.cls}">${tier.label}</span>
          ${ind.secretaryNote ? `<div style="margin-top:6px;"><strong>ข้อเสนอแนะจากฝ่ายเลขาฯ:</strong> ${esc(ind.secretaryNote)}</div>` : ''}
        </td>
      </tr>
      <tr>
        <th>ความเห็นจากผู้ตรวจ</th>
        <td>${esc(ind.inspectorComment || '-')}</td>
      </tr>
      <tr>
        <th>หน่วยงานรับผิดชอบ</th>
        <td><span class="badge badge-navy-soft">${esc(ind.agencyCode || '-')}</span></td>
      </tr>
    </table>
  `;
}

/* ---------- EXECUTIVE DASHBOARD (Real Data Analytics & SVG Charts) ---------- */
function computeDashboardMetrics() {
  const { dimensions = [], groups = [] } = window.PMQA.data || {};
  const user = window.PMQA.data?.user;
  const indicators = (user && window.PMQA.data?.indicators?.length)
    ? window.PMQA.data.indicators
    : (window.PMQA.data?.homeIndicators || window.PMQA.data?.indicators || []);

  const totalInd = indicators.length;
  const scoredIndicators = indicators.filter((i) => i.score69 !== null && i.score69 !== '' && i.score69 !== undefined && !Number.isNaN(Number(i.score69)));
  const totalScore = scoredIndicators.reduce((s, i) => s + Number(i.score69), 0);
  const avgScore = scoredIndicators.length ? totalScore / scoredIndicators.length : 0;
  const avgPct = scoredIndicators.length ? (avgScore / 500) * 100 : 0;

  const agencySet = new Set(
    indicators
      .map((i) => String(i.agencyCode || '').trim())
      .filter((a) => a && a !== 'ตัวชี้วัดบังคับในระบบ')
  );

  const count500 = scoredIndicators.filter((i) => Number(i.score69) === 500).length;
  const count100 = scoredIndicators.filter((i) => Number(i.score69) === 100).length;
  const count200 = scoredIndicators.filter((i) => Number(i.score69) === 200).length;
  const count400 = scoredIndicators.filter((i) => Number(i.score69) === 400).length;
  const count300 = scoredIndicators.filter((i) => Number(i.score69) === 300).length;
  const countZero = scoredIndicators.filter((i) => Number(i.score69) === 0).length;
  const countUnscored = totalInd - scoredIndicators.length;
  const countPass = scoredIndicators.filter((i) => Number(i.score69) >= 300).length;

  const hasStatus = Boolean(user && indicators.some((i) => Boolean(i.status)));
  const statusCounts = {
    approved: indicators.filter((i) => i.status === 'approved').length,
    pending_review: indicators.filter((i) => i.status === 'pending_review').length,
    needs_revision: indicators.filter((i) => i.status === 'needs_revision').length,
    draft: indicators.filter((i) => !['approved', 'pending_review', 'needs_revision'].includes(i.status)).length
  };

  const dimStats = dimensions.map((d) => {
    const items = indicators.filter((i) => i.dimensionId === d.id);
    const dAvg = items.length ? items.reduce((s, i) => s + Number(i.score69 || 0), 0) / items.length : 0;
    return {
      dim: d,
      count: items.length,
      avg: dAvg,
      pct: (dAvg / 500) * 100,
      max500: items.filter((i) => Number(i.score69) === 500).length,
      zero: items.filter((i) => Number(i.score69) === 0).length,
      pass300: items.filter((i) => Number(i.score69) >= 300).length,
      below300: items.filter((i) => Number(i.score69) < 300).length,
      approved: items.filter((i) => i.status === 'approved').length,
      actionNeeded: items.filter((i) => i.status === 'needs_revision' || i.status === 'pending_review').length
    };
  });

  return {
    dimensions, groups, indicators, totalInd, scoredCount: scoredIndicators.length, totalScore, avgScore, avgPct,
    agencyCount: agencySet.size,
    countZero, count100, count200, count300, count400, count500, countUnscored, countPass,
    hasStatus, statusCounts, dimStats
  };
}

function renderDimAvgBarChart(m) {
  const el = document.getElementById('chartDimAvgBar');
  if (!el) return;
  if (!m.dimStats.length) {
    el.innerHTML = '<div class="empty-state"><p>ไม่มีข้อมูลมิติสำหรับแสดงกราฟ</p></div>';
    return;
  }

  const esc = window.PMQA.escapeHtml;
  const W = 540, H = 250;
  const pad = { top: 24, right: 20, bottom: 42, left: 44 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const maxVal = 500;
  const maxAvg = Math.max(...m.dimStats.map((d) => d.avg), 0);

  const gridLines = [0, 100, 200, 300, 400, 500].map((val) => {
    const y = pad.top + plotH - (val / maxVal) * plotH;
    return `
      <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#E3E8EF" stroke-width="1" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#68758A" font-weight="500">${val}</text>
    `;
  }).join('');

  const avgY = pad.top + plotH - (m.avgScore / maxVal) * plotH;
  const slotW = plotW / m.dimStats.length;
  const barW = Math.min(48, slotW * 0.56);

  const bars = m.dimStats.map((d, idx) => {
    const barH = Math.max(2, (d.avg / maxVal) * plotH);
    const x = pad.left + slotW * idx + (slotW - barW) / 2;
    const y = pad.top + plotH - barH;
    const isTop = d.avg === maxAvg && maxAvg > 0;
    const fill = isTop ? '#0B2044' : '#173D70';
    const tip = esc(`<strong>มิติ ${d.dim.code} ${d.dim.shortTitle || ''}</strong>คะแนนเฉลี่ย: ${d.avg.toFixed(1)} / 500 (${d.pct.toFixed(1)}%)<br>เต็ม 500: ${d.max500} • 0 คะแนน: ${d.zero}`);
    const safeDimId = esc(d.dim.id);
    return `
      <g class="chart-bar-interactive" tabindex="0" role="button" aria-label="มิติ ${esc(d.dim.code)} เฉลี่ย ${d.avg.toFixed(1)} คะแนน"
         data-tip="${tip}"
         onclick="handleChartDimClick('${safeDimId}')"
         onmouseenter="efShowChartTip(event, this.dataset.tip)"
         onmousemove="efMoveChartTip(event)"
         onmouseleave="efHideChartTip()"
         onfocus="efShowChartTip(event, this.dataset.tip)"
         onblur="efHideChartTip()">
        <rect x="${x}" y="${pad.top}" width="${barW}" height="${plotH}" rx="6" fill="#F3F5F9" opacity="0.65" />
        <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="6" fill="${fill}" />
        ${isTop ? `<rect x="${x}" y="${y}" width="${barW}" height="5" rx="2.5" fill="#C9A45C" />` : ''}
        <text x="${x + barW / 2}" y="${y - 7}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0B2044">${Math.round(d.avg)}</text>
        <text x="${x + barW / 2}" y="${pad.top + plotH + 20}" text-anchor="middle" font-size="12" font-weight="700" fill="#18243A">${esc(d.dim.code)}</text>
      </g>
    `;
  }).join('');

  el.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟแท่งแสดงคะแนนเฉลี่ย PMQA แยกรายมิติ 7.1 ถึง 7.6">
      ${gridLines}
      ${bars}
      <line x1="${pad.left}" y1="${avgY}" x2="${W - pad.right}" y2="${avgY}" stroke="#C9A45C" stroke-width="2" stroke-dasharray="6 4" />
      <rect x="${W - pad.right - 92}" y="${Math.max(4, avgY - 21)}" width="92" height="17" rx="4" fill="#07172F" />
      <text x="${W - pad.right - 46}" y="${Math.max(16, avgY - 9)}" text-anchor="middle" font-size="10" font-weight="700" fill="#E7D3A4">เฉลี่ย ${m.avgScore.toFixed(1)}</text>
    </svg>
    <div class="chart-legend" style="margin-top:8px;">
      <span class="chart-legend-item"><span class="legend-dot" style="background:#0B2044;"></span>มิติคะแนนเฉลี่ยสูงสุด</span>
      <span class="chart-legend-item"><span class="legend-dot" style="background:#173D70;"></span>คะแนนเฉลี่ยรายมิติ</span>
      <span class="chart-legend-item"><span class="legend-line"></span>ค่าเฉลี่ยรวม (${m.avgScore.toFixed(1)} คะแนน)</span>
    </div>
  `;
}

function getScoreDistributionSegments(m) {
  return [
    { key: 'score0', score: 0, label: "ตัวชี้วัดไม่เหมาะสม/ไม่สะท้อนผลลัพธ์ หรือ ไม่สอดคล้องกับกลุ่มตัววัด เท่ากับ 0 คะแนน", value: m.countZero, color: '#B42336', tone: 'danger' },
    { key: 'score100', score: 100, label: "ตัวชี้วัดเหมาะสมแต่ค่าเป้าหมายไม่ท้าทาย เท่ากับ 100 คะแนน", value: m.count100, color: '#D9822B', tone: 'orange' },
    { key: 'score200', score: 200, label: "ตัวชี้วัดเหมาะสม ค่าเป้าหมายท้าทาย ผลการดำเนินงานไม่บรรลุเป้าหมาย เท่ากับ 200 คะแนน", value: m.count200, color: '#E4A348', tone: 'warning' },
    { key: 'score300', score: 300, label: "ตัวชี้วัดเหมาะสม ค่าเป้าหมายท้าทาย ผลการดำเนินงานน้อยกว่าร้อยละ 5 ของค่าเป้าหมาย เท่ากับ 300 คะแนน เป็นระดับพื้นฐาน Basic)", value: m.count300, color: '#C9A45C', tone: 'warning' },
    { key: 'score400', score: 400, label: "ตัวชี้วัดเหมาะสม ค่าเป้าหมายท้าทาย ผลการดำเนินงานมากกว่าหรือเท่ากับ ร้อยละ 5 ถึง ร้อยละ 10 ของค่าเป้าหมาย เท่ากับ 400 เป็นระดับก้าวหน้า (Advance)", value: m.count400, color: '#174B87', tone: 'info' },
    { key: 'score500', score: 500, label: "ตัวชี้วัดเหมาะสม ค่าเป้าหมายท้าทาย ผลการดำเนินงานเกินกว่าร้อยละ 10 ของค่าเป้าหมาย เท่ากับ 500 คะแนน เป็นระดับเกิดผล (Significance)", value: m.count500, color: '#0B2044', tone: 'success' }
  ];
}

function renderScoreDonutChart(m) {
  const el = document.getElementById('chartScoreDonut');
  if (!el) return;
  const segments = getScoreDistributionSegments(m);

  const scoreTotal = segments.reduce((sum, segment) => sum + segment.value, 0);
  const total = scoreTotal || 1;
  const R = 68;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const esc = window.PMQA.escapeHtml;

  const circles = segments.filter((s) => s.value > 0).map((s) => {
    const frac = s.value / total;
    const len = frac * C;
    const dashOffset = -offset;
    offset += len;
    const pct = ((s.value / total) * 100).toFixed(1);
    const tip = esc(`<strong>${s.label}</strong>${s.value} ตัวชี้วัด (${pct}%)`);
    return `
      <circle cx="93" cy="93" r="${R}" fill="none" stroke="${s.color}" stroke-width="24"
              stroke-dasharray="${Math.max(1, len - 1.5)} ${C}" stroke-dashoffset="${dashOffset}"
              class="chart-bar-interactive" tabindex="0"
              data-tip="${tip}"
              onmouseenter="efShowChartTip(event, this.dataset.tip)"
              onmousemove="efMoveChartTip(event)"
              onmouseleave="efHideChartTip()"
              onfocus="efShowChartTip(event, this.dataset.tip)"
              onblur="efHideChartTip()" />
    `;
  }).join('');

  const criteriaHtml = [
    '<section class="donut-criteria-card" aria-labelledby="donutScoreCriteriaTitle">',
    '<h5 class="donut-criteria-title" id="donutScoreCriteriaTitle">เงื่อนไขการพิจารณาการให้คะแนน</h5>',
    '<ol class="donut-criteria-list">',
    segments.map((segment) => {
      const pct = ((segment.value / total) * 100).toFixed(1);
      return '<li>' + esc(segment.label) + ' <strong>' + segment.value + ' ตัวชี้วัด (' + pct + '%)</strong></li>';
    }).join(''),
    '</ol></section>'
  ].join('\n');
  const legend = criteriaHtml;
  el.innerHTML = `
    <div class="donut-layout">
      <div class="donut-svg-wrap">
        <svg viewBox="0 0 186 186" class="chart-svg" style="transform:rotate(-90deg);" role="img" aria-label="กราฟโดนัทแสดงสัดส่วนระดับคะแนนตัวชี้วัด">
          <circle cx="93" cy="93" r="${R}" fill="none" stroke="#EEF2F7" stroke-width="24" />
          ${circles}
        </svg>
        <div class="donut-center">
          <div class="donut-center-num">${scoreTotal}</div>
          <div class="donut-center-lbl">รายการมีคะแนน</div>
        </div>
      </div>
      <div class="donut-legend-list">${legend}</div>
    </div>
  `;
}

function renderDimProgressChart(m) {
  const el = document.getElementById('chartDimProgress');
  if (!el) return;
  const esc = window.PMQA.escapeHtml;
  if (!m.dimStats.length) {
    el.innerHTML = '<div class="empty-state"><p>ไม่มีข้อมูลมิติ</p></div>';
    return;
  }

  el.innerHTML = `
    <div class="dim-progress-list">
      ${m.dimStats.map((d) => {
        const cls = d.avg >= 350 ? 'is-high' : (d.avg >= 280 ? 'is-mid' : 'is-low');
        return `
          <div class="dim-progress-item">
            <div class="dim-progress-head">
              <div class="dim-progress-name">
                <span class="dim-progress-code">${esc(d.dim.code)}</span>
                <span class="dim-progress-title" title="${esc(d.dim.title)}">${esc(d.dim.shortTitle || d.dim.title)}</span>
              </div>
              <div class="dim-progress-score">${Math.round(d.avg)}<small> / 500 (${d.pct.toFixed(0)}%)</small></div>
            </div>
            <div class="dim-progress-track" role="progressbar" aria-valuenow="${Math.round(d.pct)}" aria-valuemin="0" aria-valuemax="100" aria-label="ความก้าวหน้ามิติ ${esc(d.dim.code)}">
              <div class="dim-progress-fill ${cls}" style="width:${Math.max(2, Math.min(100, d.pct)).toFixed(1)}%;"></div>
            </div>
            <div class="dim-progress-meta">
              <span>จำนวน ${d.count}/${esc(d.dim.requiredTotal)} ตัวชี้วัด</span>
              <span>เต็ม 500: ${d.max500} • 0 คะแนน: ${d.zero}</span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderDimCompareChart(m) {
  const el = document.getElementById('chartDimCompare');
  const toggle = document.getElementById('chartCompareToggle');
  const subtitle = document.getElementById('chartCompareSubtitle');
  if (!el) return;

  if (toggle) toggle.hidden = !m.hasStatus;
  const mode = (m.hasStatus && window.PMQA.compareMode === 'status') ? 'status' : 'score';
  if (subtitle) {
    subtitle.textContent = mode === 'status'
      ? 'จำนวนตัวชี้วัดที่อนุมัติแล้ว เทียบกับที่ต้องปรับปรุง/รอตรวจ'
      : 'จำนวนตัวชี้วัดที่มีคะแนน ≥ 300 เทียบกับต่ำกว่า 300 คะแนน';
  }

  const labelA = mode === 'status' ? 'อนุมัติแล้ว' : 'คะแนน ≥ 300';
  const labelB = mode === 'status' ? 'ต้องปรับปรุง / รอตรวจ' : 'คะแนน < 300';
  const colorA = mode === 'status' ? '#0F6E52' : '#0B2044';
  const colorB = mode === 'status' ? '#B42336' : '#C9A45C';

  const maxCount = Math.max(5, ...m.dimStats.map((d) => {
    const a = mode === 'status' ? d.approved : d.pass300;
    const b = mode === 'status' ? d.actionNeeded : d.below300;
    return Math.max(a, b);
  }));

  const esc = window.PMQA.escapeHtml;
  const W = 540, H = 246;
  const pad = { top: 22, right: 16, bottom: 40, left: 38 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const yTicks = [];
  for (let v = 0; v <= maxCount; v += Math.max(1, Math.ceil(maxCount / 5))) yTicks.push(v);
  if (yTicks[yTicks.length - 1] !== maxCount) yTicks.push(maxCount);

  const grid = yTicks.map((val) => {
    const y = pad.top + plotH - (val / maxCount) * plotH;
    return `
      <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#E3E8EF" stroke-width="1" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#68758A">${val}</text>
    `;
  }).join('');

  const slotW = plotW / Math.max(1, m.dimStats.length);
  const bw = Math.min(20, slotW * 0.28);

  const groupsSvg = m.dimStats.map((d, idx) => {
    const valA = mode === 'status' ? d.approved : d.pass300;
    const valB = mode === 'status' ? d.actionNeeded : d.below300;
    const hA = (valA / maxCount) * plotH;
    const hB = (valB / maxCount) * plotH;
    const cx = pad.left + slotW * idx + slotW / 2;
    const tip = esc(`<strong>มิติ ${d.dim.code}</strong>${labelA}: ${valA} ตัวชี้วัด<br>${labelB}: ${valB} ตัวชี้วัด`);
    return `
      <g class="chart-bar-interactive" tabindex="0" data-tip="${tip}"
         onmouseenter="efShowChartTip(event, this.dataset.tip)"
         onmousemove="efMoveChartTip(event)"
         onmouseleave="efHideChartTip()"
         onfocus="efShowChartTip(event, this.dataset.tip)"
         onblur="efHideChartTip()">
        <rect x="${cx - bw - 2}" y="${pad.top + plotH - hA}" width="${bw}" height="${Math.max(valA ? 2 : 0, hA)}" rx="4" fill="${colorA}" />
        ${valA > 0 ? `<text x="${cx - bw / 2 - 2}" y="${pad.top + plotH - hA - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${colorA}">${valA}</text>` : ''}
        <rect x="${cx + 2}" y="${pad.top + plotH - hB}" width="${bw}" height="${Math.max(valB ? 2 : 0, hB)}" rx="4" fill="${colorB}" />
        ${valB > 0 ? `<text x="${cx + bw / 2 + 2}" y="${pad.top + plotH - hB - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#7A5A1B">${valB}</text>` : ''}
        <text x="${cx}" y="${pad.top + plotH + 20}" text-anchor="middle" font-size="12" font-weight="700" fill="#18243A">${esc(d.dim.code)}</text>
      </g>
    `;
  }).join('');

  el.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟแท่งเปรียบเทียบผลการประเมินรายมิติ">
      ${grid}
      ${groupsSvg}
    </svg>
    <div class="chart-legend" style="margin-top:8px;">
      <span class="chart-legend-item"><span class="legend-dot" style="background:${colorA};"></span>${esc(labelA)}</span>
      <span class="chart-legend-item"><span class="legend-dot" style="background:${colorB};"></span>${esc(labelB)}</span>
    </div>
  `;
}

function handleChartDimClick(dimId) {
  const user = window.PMQA.data?.user;
  if (user && window.PMQA.data?.indicators?.length) {
    window.PMQA.bookmarkDimFilter = dimId;
    switchView('examples');
    setTimeout(() => scrollToBookmarkId(`bm-dim-${dimId}`), 120);
  } else {
    const target = document.getElementById(`home-dim-${dimId}`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function renderIndicatorStatusSection(m) {
  const grid = document.getElementById('indicatorStatusGrid');
  const note = document.getElementById('indicatorStatusNote');
  const heading = document.getElementById('indicatorStatusHeading');
  const pill = document.getElementById('indicatorStatusPill');
  const desc = document.getElementById('indicatorStatusDesc');
  if (!grid) return;

  const total = m.totalInd || 1;
  let tiles = [];
  let scoreOnly = false;

  if (m.hasStatus) {
    if (heading) heading.textContent = 'สถานะตัวชี้วัดและผลการตรวจประเมิน';
    if (pill) { pill.textContent = 'สถานะจริงจากฐานข้อมูล'; pill.hidden = false; }
    if (desc) { desc.textContent = 'สรุปจำนวนตัวชี้วัดตามขั้นตอนการอนุมัติและผลคะแนนปีงบประมาณปัจจุบัน'; desc.hidden = false; }
    tiles = [
      { label: 'ผ่านการอนุมัติ', value: m.statusCounts.approved, tone: 'success', filterScore: 'all' },
      { label: 'รอตรวจสอบ', value: m.statusCounts.pending_review, tone: 'info', filterScore: 'all' },
      { label: 'ต้องปรับปรุง', value: m.statusCounts.needs_revision, tone: 'danger', filterScore: 'low' },
      { label: 'ฉบับร่าง / อื่นๆ', value: m.statusCounts.draft, tone: 'neutral', filterScore: 'all' },
      { label: 'คะแนนเต็ม 500', value: m.count500, tone: 'warning', filterScore: '500' }
    ];
    if (note) note.hidden = true;
  } else {
    if (heading) heading.textContent = 'คะแนน PMQA หมวด 7';
    if (pill) { pill.textContent = ''; pill.hidden = true; }
    if (desc) { desc.textContent = ''; desc.hidden = true; }
    if (note) note.hidden = true;
    tiles = getScoreDistributionSegments(m).map((segment) => ({
      label: `${segment.score} คะแนน`,
      value: segment.value,
      tone: segment.tone
    }));
    scoreOnly = true;
  }

  grid.innerHTML = tiles.map((t) => {
    const clickable = Boolean(t.filterScore);
    const clickAttr = clickable ? `onclick="jumpToFilteredSummary('${t.filterScore}')"` : '';
    if (scoreOnly) {
      return `
        <div class="status-tile tone-${t.tone}">
          <div class="status-tile-label">${window.PMQA.escapeHtml(t.label)}</div>
          <div class="status-tile-val"><strong>${t.value}</strong><span>รายการ</span></div>
        </div>
      `;
    }
    const pct = ((t.value / total) * 100).toFixed(1);
    return `
      <div class="status-tile tone-${t.tone} ${clickable ? 'is-clickable' : ''}" ${clickAttr}>
        <div class="status-tile-label">${window.PMQA.escapeHtml(t.label)}</div>
        <div class="status-tile-val">
          <strong>${t.value}</strong>
          <span>${pct}%</span>
        </div>
        <div class="status-tile-bar"><span style="width:${Math.max(t.value ? 3 : 0, Math.min(100, Number(pct)))}%;"></span></div>
      </div>
    `;
  }).join('');
}

function jumpToFilteredSummary(scoreVal) {
  const sel = document.getElementById('filterScore');
  if (sel) sel.value = scoreVal || 'all';
  switchView('examples');
  renderSummaryTable();
  setTimeout(() => scrollToBookmarkId('summary-last-year'), 100);
}

function renderExecutiveAttention(m) {
  const tabsEl = document.getElementById('execAttentionTabs');
  const listEl = document.getElementById('execAttentionList');
  const totalBadge = document.getElementById('execAttentionTotalBadge');
  if (!tabsEl || !listEl) return;

  const zeroItems = m.indicators.filter((i) => Number(i.score69) === 0).sort((a, b) => a.number - b.number);
  const lowItems = m.indicators.filter((i) => Number(i.score69) > 0 && Number(i.score69) < 300).sort((a, b) => a.number - b.number);
  const tabs = [
    { id: 'zero', label: '0 คะแนน', items: zeroItems },
    { id: 'low', label: 'ต่ำกว่า 300 คะแนน', items: lowItems }
  ];

  if (m.hasStatus) {
    const revItems = m.indicators.filter((i) => i.status === 'needs_revision').sort((a, b) => a.number - b.number);
    const pendItems = m.indicators.filter((i) => i.status === 'pending_review').sort((a, b) => a.number - b.number);
    tabs.push({ id: 'needs_revision', label: 'ต้องปรับปรุง', items: revItems });
    tabs.push({ id: 'pending_review', label: 'รอตรวจสอบ', items: pendItems });
  }

  if (!tabs.some((t) => t.id === window.PMQA.attentionTab)) {
    window.PMQA.attentionTab = tabs[0].id;
  }

  const activeTab = tabs.find((t) => t.id === window.PMQA.attentionTab) || tabs[0];
  const uniqueAttentionCount = new Set(
    tabs.flatMap((t) => t.items.map((i) => i.id))
  ).size;
  if (totalBadge) totalBadge.textContent = `${uniqueAttentionCount} รายการ`;

  const esc = window.PMQA.escapeHtml;
  tabsEl.innerHTML = tabs.map((t) => `
    <button type="button" role="tab" aria-selected="${t.id === activeTab.id}" class="attention-tab-btn ${t.id === activeTab.id ? 'active' : ''}" data-att-tab="${t.id}">
      <span>${esc(t.label)}</span>
      <span class="attention-tab-count">${t.items.length}</span>
    </button>
  `).join('');

  tabsEl.querySelectorAll('[data-att-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.PMQA.attentionTab = btn.dataset.attTab;
      renderExecutiveAttention(computeDashboardMetrics());
    });
  });

  if (!activeTab.items.length) {
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">${window.PMQA.icons.check}</div>
        <h4>ไม่มีรายการในหมวด "${esc(activeTab.label)}"</h4>
        <p>ไม่พบตัวชี้วัดที่เข้าเงื่อนไขนี้ในฐานข้อมูลปัจจุบัน</p>
      </div>
    `;
    return;
  }

  const user = window.PMQA.data?.user;
  listEl.innerHTML = activeTab.items.map((ind) => {
    const dim = m.dimensions.find((d) => d.id === ind.dimensionId);
    const tier = window.PMQA.getScoreTier(ind.score69);
    const itemCls = Number(ind.score69) === 0 ? 'is-zero' : (Number(ind.score69) < 300 ? 'is-low' : '');
    const actionBtn = user
      ? `<button type="button" class="btn btn-sm btn-outline" onclick="openIndicatorDetail('${esc(ind.id)}')">ดูรายละเอียด</button>`
      : '';
    return `
      <div class="attention-item ${itemCls}">
        <span class="attention-num">${esc(ind.number)}</span>
        <div class="attention-info">
          <div class="attention-name">${esc(ind.name)}</div>
          <div class="attention-meta">
            <span>มิติ ${esc(dim?.code || '-')}</span>
            <span>หน่วยงาน ${esc(ind.agencyCode || '-')}</span>
            ${m.hasStatus && ind.status ? `<span>${ind.status === 'needs_revision' ? 'ต้องปรับปรุง' : ind.status === 'pending_review' ? 'รอตรวจสอบ' : 'อนุมัติแล้ว'}</span>` : ''}
          </div>
        </div>
        <div class="attention-right">
          <span class="badge ${tier.cls}">${esc(ind.score69)} คะแนน</span>
          ${actionBtn}
        </div>
      </div>
    `;
  }).join('');
}

function getAuditActionMeta(action) {
  const act = String(action || '').toUpperCase();
  if (act.includes('DELETE') || act.includes('RETIRE')) return { tone: 'danger', label: act, icon: 'alert' };
  if (act.includes('RESTORE') || act.includes('BACKUP') || act.includes('SNAPSHOT')) return { tone: 'gold', label: act, icon: 'database' };
  if (act.includes('CREATE') || act.includes('ADD') || act.includes('UPDATE') || act.includes('EDIT') || act.includes('REVIEW')) return { tone: 'success', label: act, icon: 'edit' };
  if (act.includes('NOTIF')) return { tone: 'warning', label: act, icon: 'bell' };
  if (act.includes('LOGIN') || act.includes('LOGOUT') || act.includes('PASSWORD')) return { tone: 'info', label: act, icon: 'shield' };
  return { tone: 'info', label: act || 'SYSTEM', icon: 'database' };
}

function renderRecentActivity() {
  const listEl = document.getElementById('recentActivityList');
  const toggle = document.getElementById('activityFilterToggle');
  const sub = document.getElementById('recentActivitySubtitle');
  if (!listEl) return;

  const user = window.PMQA.data?.user;
  const esc = window.PMQA.escapeHtml;

  if (!user) {
    if (toggle) toggle.hidden = true;
    if (sub) sub.textContent = 'ข้อมูลประวัติการใช้งานสงวนสิทธิ์สำหรับผู้ที่เข้าสู่ระบบ';
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">${window.PMQA.icons.lock}</div>
        <h4>เข้าสู่ระบบเพื่อดูกิจกรรมล่าสุด</h4>
        <p>บันทึกประวัติการแก้ไข การส่งตรวจ และการแจ้งเตือนจะแสดงเฉพาะบัญชีที่ได้รับอนุญาต</p>
        <button type="button" class="btn btn-sm btn-primary" onclick="openModal('loginModal')">เข้าสู่ระบบ</button>
      </div>
    `;
    return;
  }

  if (user.role === 'admin') {
    if (toggle) toggle.hidden = false;
    if (sub) sub.textContent = 'บันทึกจริงจากระบบ Audit Logs ล่าสุด';
    if (window.PMQA.dashboardLogsLoading && !window.PMQA.dashboardLogs) {
      listEl.innerHTML = '<div style="padding:20px;text-align:center;color:var(--ef-text-secondary);font-size:0.84rem;">กำลังโหลดประวัติกิจกรรมล่าสุด...</div>';
      return;
    }
    const allLogs = window.PMQA.dashboardLogs || [];
    const logs = window.PMQA.activityMode === 'changes'
      ? allLogs.filter((l) => !['LOGIN', 'LOGOUT'].includes(String(l.action || '').toUpperCase()))
      : allLogs;
    const shown = logs.slice(0, 8);
    if (!shown.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${window.PMQA.icons.inbox}</div>
          <h4>ไม่พบรายการในตัวกรองนี้</h4>
          <p>${window.PMQA.activityMode === 'changes' ? 'ยังไม่มีบันทึกการแก้ไขข้อมูลนอกเหนือจากการเข้า-ออกระบบ' : 'ยังไม่มีประวัติการใช้งาน'}</p>
        </div>
      `;
      return;
    }
    listEl.innerHTML = shown.map((l) => {
      const meta = getAuditActionMeta(l.action);
      return `
        <div class="activity-item">
          <span class="activity-icon tone-${meta.tone}">${window.PMQA.icons[meta.icon] || window.PMQA.icons.database}</span>
          <div class="activity-body">
            <div class="activity-title">${esc(l.actorName || l.actor)} <span class="badge badge-gray" style="margin-left:4px;font-size:0.66rem;padding:1px 6px;">${esc(meta.label)}</span></div>
            <div class="activity-detail">${esc(l.detail)}</div>
            <div class="activity-time">${esc(window.PMQA.formatDate(l.createdAt))}</div>
          </div>
        </div>
      `;
    }).join('');
    return;
  }

  // Editor view: real notifications + recently updated indicators from /api/bootstrap
  if (toggle) toggle.hidden = true;
  if (sub) sub.textContent = 'อัปเดตตัวชี้วัดและการแจ้งเตือนที่เกี่ยวข้องกับบัญชีของคุณ';
  const events = [];
  (window.PMQA.data?.notifications || []).forEach((n) => {
    events.push({
      tone: n.type === 'warning' ? 'warning' : (n.type === 'success' ? 'success' : (n.type === 'danger' ? 'danger' : 'info')),
      icon: 'bell',
      title: n.title,
      detail: n.message,
      time: n.createdAt
    });
  });
  (window.PMQA.data?.indicators || []).forEach((i) => {
    if (i.updatedAt) {
      events.push({
        tone: i.status === 'approved' ? 'success' : 'gold',
        icon: 'edit',
        title: `ตัวชี้วัดที่ ${i.number}: ${i.name}`,
        detail: `สถานะ: ${i.status === 'approved' ? 'อนุมัติแล้ว' : i.status === 'needs_revision' ? 'ต้องปรับปรุง' : i.status === 'pending_review' ? 'รอตรวจสอบ' : 'ฉบับร่าง'} • ${i.agencyCode || '-'}`,
        time: i.updatedAt
      });
    }
  });
  events.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
  const shown = events.slice(0, 7);
  if (!shown.length) {
    listEl.innerHTML = '<div class="empty-state"><p>ยังไม่มีกิจกรรมล่าสุด</p></div>';
    return;
  }
  listEl.innerHTML = shown.map((ev) => `
    <div class="activity-item">
      <span class="activity-icon tone-${ev.tone}">${window.PMQA.icons[ev.icon]}</span>
      <div class="activity-body">
        <div class="activity-title">${esc(ev.title)}</div>
        <div class="activity-detail">${esc(ev.detail)}</div>
        <div class="activity-time">${esc(window.PMQA.formatDate(ev.time))}</div>
      </div>
    </div>
  `).join('');
}

function renderHomeView() {
  const { fieldDefinitions = [], dimensions = [], groups = [] } = window.PMQA.data || {};
  const m = computeDashboardMetrics();
  const esc = window.PMQA.escapeHtml;
  const fiscalYear = window.PMQA.data?.meta?.fiscalYear || '2569';
  const sortedIndicators = [...m.indicators].sort((a, b) => Number(a.number) - Number(b.number));

  const navBadge = document.getElementById('navIndicatorCount');
  if (navBadge) navBadge.textContent = String(m.totalInd);

  // Section 1: Executive Overview Banner
  const eyebrow = document.getElementById('execOverviewEyebrow');
  if (eyebrow) eyebrow.textContent = `สำนักงานปลัดกระทรวงการคลัง • หมวด 7 • ปีงบประมาณ ${fiscalYear}`;

  const ringEl = document.getElementById('execScoreRingCard');
  if (ringEl) {
    const r = 34;
    const circ = 2 * Math.PI * r;
    const dash = (Math.max(0, Math.min(100, m.avgPct)) / 100) * circ;
    ringEl.innerHTML = `
      <div class="exec-ring-wrap">
        <svg viewBox="0 0 82 82" role="img" aria-label="คะแนนเฉลี่ยรวม ${m.avgPct.toFixed(1)} เปอร์เซ็นต์">
          <circle cx="41" cy="41" r="${r}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="8" />
          <circle cx="41" cy="41" r="${r}" fill="none" stroke="#C9A45C" stroke-width="8" stroke-linecap="round"
                  stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" />
        </svg>
        <div class="exec-ring-center">
          <span class="exec-ring-pct">${m.avgPct.toFixed(1)}%</span>
          <span class="exec-ring-sub">เฉลี่ย</span>
        </div>
      </div>
      <div class="exec-score-meta">
        <div class="exec-score-label">คะแนนเฉลี่ยรวม ปี ${esc(fiscalYear)}</div>
        <div class="exec-score-value">${m.avgScore.toFixed(1)} <small>/ 500</small></div>
        <div class="exec-score-note">คะแนนเต็ม 500: ${m.count500} รายการ</div>
      </div>
    `;
  }

  // Section 2: 4 Executive KPI Cards
  const kpiGrid = document.getElementById('heroStatsGrid');
  if (kpiGrid) {
    const progressFoot = `<span>คะแนนเฉลี่ย ${m.avgScore.toFixed(1)} / 500</span><span>คะแนน ≥ 300: ${m.countPass}/${m.scoredCount} (มีคะแนน)</span>`;

    kpiGrid.innerHTML = `
      <article class="exec-kpi-card">
        <div class="exec-kpi-top">
          <span class="exec-kpi-title">จำนวนมิติการประเมิน</span>
          <span class="exec-kpi-icon">${window.PMQA.icons.layers}</span>
        </div>
        <div class="exec-kpi-number">${dimensions.length}<small>มิติ</small></div>
        <div class="exec-kpi-foot"><span>โครงสร้างมิติ 7.1 – 7.6</span><span class="badge badge-navy-soft">ครบเกณฑ์</span></div>
      </article>

      <article class="exec-kpi-card accent-royal">
        <div class="exec-kpi-top">
          <span class="exec-kpi-title">กลุ่มตัวชี้วัดทั้งหมด</span>
          <span class="exec-kpi-icon">${window.PMQA.icons.folder}</span>
        </div>
        <div class="exec-kpi-number">${groups.length}<small>กลุ่ม</small></div>
        <div class="exec-kpi-foot"><span>ครอบคลุม ${dimensions.length} มิติ</span><span>เฉลี่ย ${(dimensions.length ? groups.length / dimensions.length : 0).toFixed(1)}/มิติ</span></div>
      </article>

      <article class="exec-kpi-card accent-gold">
        <div class="exec-kpi-top">
          <span class="exec-kpi-title">จำนวนตัวชี้วัดรวม</span>
          <span class="exec-kpi-icon">${window.PMQA.icons.target}</span>
        </div>
        <div class="exec-kpi-number">${m.totalInd}<small>ตัวชี้วัด</small></div>
        <div class="exec-kpi-foot"><span>${m.agencyCount} หน่วยงานรับผิดชอบ</span><span class="badge badge-gold">ปี ${esc(fiscalYear)}</span></div>
      </article>

      <article class="exec-kpi-card accent-success">
        <div class="exec-kpi-top">
          <span class="exec-kpi-title">คะแนนเฉลี่ยเทียบคะแนนเต็ม</span>
          <span class="exec-kpi-icon">${window.PMQA.icons.trend}</span>
        </div>
        <div class="exec-kpi-number">${m.avgPct.toFixed(1)}<small>%</small></div>
        <div>
          <div class="exec-kpi-progress" aria-hidden="true"><span style="width:${Math.max(0, Math.min(100, m.avgPct)).toFixed(1)}%;"></span></div>
          <div class="exec-kpi-foot" style="margin-top:6px;">${progressFoot}</div>
        </div>
      </article>
    `;
  }

  // Sections 3, 4, 5, 6
  renderDimAvgBarChart(m);
  renderScoreDonutChart(m);
  renderDimProgressChart(m);
  renderDimCompareChart(m);
  renderIndicatorStatusSection(m);
  renderExecutiveAttention(m);
  renderRecentActivity();

  // Page 2: 11 Field Definitions
  const fieldContainer = document.getElementById('fieldDefinitionsContainer');
  if (fieldContainer) {
    fieldContainer.innerHTML = fieldDefinitions.filter((f) => Number(f.order) !== 11).map((f) => `
      <article class="field-guide-card">
        <div class="field-guide-top">
          <span class="field-num">${esc(f.order)}</span>
          <span class="field-cat-tag">${esc(f.category)}</span>
        </div>
        <h4 class="field-guide-title">${esc(f.title)}</h4>
        <p class="field-guide-desc">${esc(f.description)}</p>
      </article>
    `).join('');
  }

  // Preserved Section: Score Bands (0, 100-400, 500)
  const scoreBands = [
    {
      key: 'zero',
      title: '0 คะแนน',
      description: 'ตัวชี้วัดที่มีผลคะแนนเป็นศูนย์ — ควรเร่งติดตามและปรับปรุง',
      badgeCls: 'badge-rose',
      items: sortedIndicators.filter((i) => Number(i.score69) === 0)
    },
    {
      key: 'mid',
      title: '100–400 คะแนน',
      description: 'ตัวชี้วัดที่มีคะแนนตั้งแต่ 100 ถึง 400 คะแนน',
      badgeCls: 'badge-amber',
      items: sortedIndicators.filter((i) => Number(i.score69) >= 100 && Number(i.score69) <= 400)
    },
    {
      key: 'max',
      title: '500 คะแนน',
      description: 'ตัวชี้วัดที่ได้คะแนนเต็มตามเกณฑ์ PMQA',
      badgeCls: 'badge-emerald',
      items: sortedIndicators.filter((i) => Number(i.score69) === 500)
    }
  ];

  const homeScoreBandsContainer = document.getElementById('homeScoreBandsContainer');
  if (homeScoreBandsContainer) {
    homeScoreBandsContainer.innerHTML = scoreBands.map((band) => {
      const rows = band.items.map((ind) => {
        const dim = dimensions.find((d) => d.id === ind.dimensionId);
        const grp = groups.find((g) => g.id === ind.groupId);
        return `
          <div class="home-score-indicator" id="home-ind-${esc(ind.id)}">
            <span class="home-score-indicator-number">${esc(ind.number)}</span>
            <div class="home-score-indicator-content">
              <div class="home-score-indicator-name">${esc(ind.name)}</div>
              <div class="home-score-indicator-meta">มิติ ${esc(dim?.code || '-')} · ${esc(grp?.code || '-')} · ${esc(ind.agencyCode || '-')}</div>
            </div>
            <span class="badge ${band.badgeCls} home-score-indicator-value">${esc(ind.score69)} คะแนน</span>
          </div>
        `;
      }).join('');

      return `
        <section class="home-score-band home-score-band-${band.key}">
          <div class="home-score-band-header">
            <div>
              <h4>${band.title}</h4>
              <p>${band.description}</p>
            </div>
            <div class="home-score-band-count">
              <strong>${band.items.length}</strong>
              <span>ตัวชี้วัด</span>
            </div>
          </div>
          <div class="home-score-band-items">
            ${rows || '<div class="form-hint">ไม่มีตัวชี้วัดในกลุ่มคะแนนนี้</div>'}
          </div>
        </section>
      `;
    }).join('');
  }

  // Preserved Featured Example on Page 2
  const authorizedIndicators = window.PMQA.data?.indicators || [];
  const ex7 = authorizedIndicators.find((i) => i.isExampleFeatured) || authorizedIndicators.find((i) => i.number === 7) || authorizedIndicators[0];
  const featuredExamplePage2Container = document.getElementById('featuredExamplePage3');
  if (featuredExamplePage2Container) {
    if (ex7) {
      const dim = dimensions.find((d) => d.id === ex7.dimensionId);
      const grp = groups.find((g) => g.id === ex7.groupId);
      featuredExamplePage2Container.innerHTML = buildExampleSheetHtml(ex7, dim, grp);
      featuredExamplePage2Container.style.display = 'block';
    } else {
      featuredExamplePage2Container.innerHTML = '';
      featuredExamplePage2Container.style.display = 'none';
    }
  }

  // Dimensions Overview Cards with real score bar
  const dimContainer = document.getElementById('dimensionsOverviewContainer');
  if (dimContainer) {
    dimContainer.innerHTML = m.dimStats.map(({ dim, count, avg, pct }) => {
      const dimGroups = groups.filter((g) => g.dimensionId === dim.id);
      return `
        <div class="dim-card" id="home-dim-${esc(dim.id)}">
          <div class="dim-card-head">
            <span class="dim-code-badge">มิติ ${esc(dim.code)}</span>
            <span class="badge badge-navy-soft">${dimGroups.length} กลุ่ม • ${count} / ${esc(dim.requiredTotal)} ตัวชี้วัด</span>
          </div>
          <h4 class="dim-card-title">${esc(dim.title)}</h4>
          <p class="dim-card-desc">${esc(dim.description)}</p>
          <div class="dim-card-score-bar">
            <div class="dim-card-score-row">
              <span>คะแนนเฉลี่ยประจำมิติ</span>
              <span>${avg.toFixed(1)} / 500 (${pct.toFixed(1)}%)</span>
            </div>
            <div class="dim-progress-track">
              <div class="dim-progress-fill ${avg >= 350 ? 'is-high' : avg >= 280 ? 'is-mid' : 'is-low'}" style="width:${Math.max(2, Math.min(100, pct)).toFixed(1)}%;"></div>
            </div>
          </div>
          <div class="dim-card-criteria">
            <strong>เกณฑ์ประจำมิติ:</strong> ${esc(dim.criteria)}
          </div>
          ${renderVectorDbDimensionSupplement(dim)}
          <div class="dim-groups-list">
            ${dimGroups.map((g) => `
              <div class="dim-group-pill">
                <strong>${esc(g.code)} ${esc(g.name)}</strong>
                ${g.isMandatory ? '<span class="badge badge-gold" style="margin-left:6px;">* กลุ่มบังคับ</span>' : ''}
                <div class="dim-group-rule">${esc(g.rule)}</div>
                ${renderVectorDbGroupSupplement(g)}
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }).join('');
  }
}

/* ---------- Bookmark & Examples View ---------- */
function scrollToBookmarkId(id) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function jumpToBookmarkIndicator(dimId, indId) {
  if (window.PMQA.bookmarkDimFilter !== 'all' && window.PMQA.bookmarkDimFilter !== dimId) {
    window.PMQA.bookmarkDimFilter = dimId;
    renderBookmarkTablesSection();
  }
  setTimeout(() => scrollToBookmarkId(`bm-ind-${indId}`), 40);
}


function setBookmarkDimFilter(dimId) {
  window.PMQA.bookmarkDimFilter = dimId;
  renderBookmarkTablesSection();
}

function buildDimensionRuleTableHtml(dim) {
  const esc = window.PMQA.escapeHtml;
  if (dim.code === '7.2') {
    return `
      <div class="card" style="margin-bottom:14px;">
        <h4 class="card-title" style="margin-bottom:10px;">เกณฑ์ตัวชี้วัดในมิติ 7.2 (ต้องนำเสนอตัววัดบังคับ 2 ตัวชี้วัด)</h4>
        <div class="table-wrap">
          <table class="summary-table">
            <thead>
              <tr>
                <th>ลำดับตัววัดบังคับ</th>
                <th>เกณฑ์บังคับ</th>
                <th>ชื่อตัวชี้วัด</th>
                <th>กลุ่ม</th>
              </tr>
            </thead>
            <tbody>
              <tr class="data-row">
                <td><strong>ตัววัดที่ 1</strong></td>
                <td>ทุกหน่วยงานจำเป็นต้องนำเสนอตัววัดบังคับตัวนี้</td>
                <td>ร้อยละความพึงพอใจของผู้ใช้บริการและผู้มีส่วนได้ส่วนเสียต่อหน่วยงาน</td>
                <td>ความพึงพอใจของลูกค้ากลุ่มหลัก</td>
              </tr>
              <tr class="data-row">
                <td><strong>ตัววัดที่ 2</strong></td>
                <td>กรณีเป็นกรม/หน่วยงานบริการ</td>
                <td>ร้อยละของการให้บริการที่ปรับสู่ดิจิทัลเต็มรูปแบบ</td>
                <td>นวัตกรรมการปรับปรุงการบริการ</td>
              </tr>
              <tr class="data-row">
                <td><strong>ตัววัดที่ 2</strong></td>
                <td>กรณีเป็นกรม/หน่วยงานนโยบาย</td>
                <td>ร้อยละความสำเร็จของโครงการ/กิจกรรมที่เกิดขึ้นจากความร่วมมือ</td>
                <td>เครือข่ายความร่วมมือ</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="form-hint" style="margin-top:8px;">ตัวชี้วัดในกลุ่มอื่น ๆ กลุ่มละไม่เกิน 2 ตัวชี้วัด • รวมทั้งมิติต้องมี 5 ตัวชี้วัด</div>
      </div>
    `;
  }

  if (dim.code === '7.6') {
    return `
      <div class="card" style="margin-bottom:14px;">
        <h4 class="card-title" style="margin-bottom:10px;">เกณฑ์ตัวชี้วัดในมิติ 7.6 (ต้องนำเสนอตัววัดบังคับ จำนวน 3 ตัววัด)</h4>
        <div class="table-wrap">
          <table class="summary-table">
            <thead>
              <tr>
                <th>ลำดับตัววัด</th>
                <th>ชื่อตัวชี้วัด</th>
                <th>จัดอยู่ในกลุ่ม</th>
                <th>หมายเหตุ</th>
              </tr>
            </thead>
            <tbody>
              <tr class="data-row">
                <td><strong>ตัววัดที่ 1</strong></td>
                <td>ระดับความพร้อมรัฐบาลดิจิทัลหน่วยงานภาครัฐ</td>
                <td>นวัตกรรมการปรับปรุงกระบวนการ</td>
                <td>ดำเนินการสำรวจโดย สพร.</td>
              </tr>
              <tr class="data-row">
                <td><strong>ตัววัดที่ 2</strong></td>
                <td>ร้อยละของชุดข้อมูลดิจิทัลที่เปิดเผยต่อสาธารณะ (Open Data)</td>
                <td>กลุ่มประสิทธิภาพของกระบวนการ</td>
                <td>-</td>
              </tr>
              <tr class="data-row">
                <td><strong>ตัววัดที่ 3</strong></td>
                <td>ร้อยละของฐานข้อมูลที่ได้รับการพัฒนาในรูปแบบ Digitized</td>
                <td>กลุ่มประสิทธิภาพของกระบวนการ</td>
                <td>-</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="form-hint" style="margin-top:8px;">ตัวชี้วัดในแต่ละกลุ่ม กลุ่มละ 1–2 ตัววัด • รวมทั้งมิติต้องมี 5 ตัวชี้วัด</div>
      </div>
    `;
  }

  return `
    <div class="card bookmark-criteria-box">
      <strong style="color:var(--ef-navy);">เกณฑ์ตัวชี้วัดในมิติ ${esc(dim.code)}:</strong>
      <div style="margin-top:4px;font-size:0.86rem;">${esc(dim.criteria)}</div>
      ${dim.mandatoryNote ? `<div class="form-hint" style="margin-top:6px;">หมายเหตุ: ${esc(dim.mandatoryNote)}</div>` : ''}
    </div>
  `;
}

function buildProposedIndicatorsTableHtml(dim, dimIndicators, groups) {
  const esc = window.PMQA.escapeHtml;
  const renderRow = (ind) => {
    const grp = groups.find((g) => g.id === ind.groupId);
    const tier = window.PMQA.getScoreTier(ind.score69);
    const ruleText = ind.mandatoryLevel === 'system'
      ? 'ตัวชี้วัดบังคับ (ห้ามเปลี่ยน)'
      : (grp?.rule || 'เลือกได้ไม่เกิน 2 ตัวชี้วัด');
    return `
      <tr class="data-row">
        <td><strong>${esc(ind.number)}</strong></td>
        <td>
          <a href="#bm-ind-${esc(ind.id)}" onclick="event.preventDefault();scrollToBookmarkId('bm-ind-${esc(ind.id)}');" style="font-weight:700;color:var(--ef-royal);text-decoration:none;">
            ${esc(ind.name)}
          </a>
        </td>
        <td>
          <div style="font-weight:600;">${esc(grp ? `${grp.code} ${grp.name}` : '-')}</div>
          <div class="form-hint">${esc(ruleText)}</div>
        </td>
        <td style="color:var(--ef-text-muted);">${esc(ind.inspectorComment || '-')}</td>
        <td>
          <div style="margin-bottom:5px;"><span class="badge ${tier.cls}">${tier.label}</span></div>
          <div style="font-size:0.82rem;">${esc(ind.secretaryNote || '-')}</div>
        </td>
        <td><span class="badge badge-gray">${esc(ind.agencyCode || '-')}</span></td>
      </tr>
    `;
  };

  const dimensionGroups = groups.filter((g) => g.dimensionId === dim.id);
  const groupedRowsHtml = dimensionGroups.map((grp) => {
    const groupIndicators = dimIndicators.filter((ind) => ind.groupId === grp.id);
    const indicatorRows = groupIndicators.map(renderRow).join('');
    return `
      <tr id="bm-group-${esc(grp.id)}" class="grp-row">
        <td colspan="6">
          <strong>${esc(grp.code)} ${esc(grp.name)}</strong>
          ${grp.isMandatory ? '<span class="badge badge-gold" style="margin-left:6px;">* กลุ่มบังคับ</span>' : ''}
          <div class="form-hint">${esc(grp.rule || '')}</div>
        </td>
      </tr>
      ${indicatorRows || '<tr><td colspan="6" class="form-hint">ยังไม่มีตัวชี้วัดที่เชื่อมโยงกับกลุ่มนี้ในฐานข้อมูล</td></tr>'}
    `;
  }).join('');

  const unmatchedRows = dimIndicators
    .filter((ind) => !dimensionGroups.some((grp) => grp.id === ind.groupId))
    .map(renderRow)
    .join('');

  return `
    <div class="card" style="margin-bottom:16px;">
      <h4 class="card-title" style="margin-bottom:10px;">ตัวชี้วัดมิติ ${esc(dim.code)} ที่นำเสนอในปีงบประมาณ 2569 (ครบทุกองค์ประกอบ)</h4>
      <div class="table-scroll-hint" aria-hidden="true">เลื่อนตารางซ้าย-ขวาเพื่อดูข้อมูลครบทุกคอลัมน์</div>
      <div class="table-wrap">
        <table class="summary-table">
          <thead>
            <tr>
              <th style="width:64px;">ลำดับ</th>
              <th style="min-width:220px;">ตัวชี้วัด</th>
              <th style="min-width:165px;">กลุ่ม &amp; เกณฑ์</th>
              <th style="min-width:190px;">ความเห็นจากผู้ตรวจ</th>
              <th style="min-width:210px;">ผลคะแนนปี 69 และข้อเสนอแนะจากฝ่ายเลขาฯ</th>
              <th style="width:120px;">หน่วยงาน</th>
            </tr>
          </thead>
          <tbody>
            ${groupedRowsHtml}
            ${unmatchedRows}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderBookmarkTablesSection() {
  const { dimensions = [], groups = [], indicators = [] } = window.PMQA.data || {};
  const esc = window.PMQA.escapeHtml;
  const container = document.getElementById('bookmarkTablesContainer');
  if (!container) return;

  const activeDim = window.PMQA.bookmarkDimFilter || 'all';
  const visibleDims = activeDim === 'all'
    ? dimensions
    : dimensions.filter((d) => d.id === activeDim);

  const navHtml = `
    <div class="bookmark-nav-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <strong style="color:var(--ef-navy);font-size:0.96rem;">สารบัญ Bookmark มิติ 7.1 – 7.6 และกลุ่มตัวชี้วัด</strong>
        <span class="badge badge-navy-soft">${groups.length} กลุ่ม</span>
      </div>
      <div class="bookmark-dim-pills">
        <button type="button" class="btn btn-sm ${activeDim === 'all' ? 'btn-primary' : 'btn-outline'}" onclick="setBookmarkDimFilter('all')">
          แสดงทั้งหมด (7.1 – 7.6)
        </button>
        ${dimensions.map((d) => `
          <button type="button" class="btn btn-sm ${activeDim === d.id ? 'btn-primary' : 'btn-outline'}" onclick="setBookmarkDimFilter('${esc(d.id)}')">
            มิติ ${esc(d.code)} ${esc(d.shortTitle || '')}
          </button>
        `).join('')}
      </div>
      <div style="margin-top:14px;font-size:0.82rem;color:var(--ef-text-muted);font-weight:700;">กลุ่มตัวชี้วัดแยกตามมิติ:</div>
      <div class="bookmark-indicator-groups">
        ${visibleDims.map((dim) => {
          const dimGroups = groups.filter((grp) => grp.dimensionId === dim.id);
          const groupGuidanceHtml = dimGroups
            .filter((grp) => grp.description || grp.objective)
            .map((grp) => `
              <article class="bookmark-group-guidance-card">
                <div class="bookmark-group-guidance-heading">
                  <span class="bookmark-indicator-number">${esc(grp.code)}</span>
                  <span>${esc(grp.name)}</span>
                </div>
                ${grp.description ? `
                  <div class="bookmark-group-guidance-row">
                    <div class="bookmark-group-guidance-label">คำอธิบาย</div>
                    <p class="bookmark-group-guidance-text">${esc(grp.description)}</p>
                    ${grp.descriptionNote ? `<p class="form-hint">${esc(grp.descriptionNote)}</p>` : ''}
                  </div>
                ` : ''}
                ${grp.objective ? `
                  <div class="bookmark-group-guidance-row">
                    <div class="bookmark-group-guidance-label">วัตถุประสงค์</div>
                    <p class="bookmark-group-guidance-text">${esc(grp.objective)}</p>
                  </div>
                ` : ''}
              </article>
            `).join('');
          return `
            <section class="bookmark-indicator-group" aria-label="กลุ่มตัวชี้วัดในมิติ ${esc(dim.code)}">
              <div class="bookmark-indicator-group-title">
                <strong>มิติ ${esc(dim.code)} ${esc(dim.shortTitle || dim.title)}</strong>
                <span class="badge badge-gray">${dimGroups.length} กลุ่ม</span>
              </div>
              ${groupGuidanceHtml ? `<div class="bookmark-group-guidance-list">${groupGuidanceHtml}</div>` : ''}
            </section>
          `;
        }).join('')}
      </div>
    </div>
  `;

  const blocksHtml = visibleDims.map((dim) => {
    const dimInds = indicators.filter((i) => i.dimensionId === dim.id);
    const indSheetsHtml = dimInds.map((ind) => {
      const grp = groups.find((g) => g.id === ind.groupId);
      return `
        <div id="bm-ind-${esc(ind.id)}" class="bookmark-ind-card">
          ${buildExampleSheetHtml(ind, dim, grp)}
          <div class="back-to-top-bar">
            <button type="button" class="btn btn-sm btn-outline" onclick="scrollToBookmarkId('bookmark-top')">
              ${window.PMQA.icons.arrowUp}
              <span>กลับด้านบน</span>
            </button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div id="bm-dim-${esc(dim.id)}" class="bookmark-dim-block">
        <div class="bookmark-dim-banner">
          <h4>มิติ ${esc(dim.code)} ${esc(dim.title)}</h4>
          <p>${esc(dim.description)}</p>
        </div>
        ${buildDimensionRuleTableHtml(dim)}
        ${buildProposedIndicatorsTableHtml(dim, dimInds, groups)}
        ${indSheetsHtml}
      </div>
    `;
  }).join('');

  container.innerHTML = navHtml + blocksHtml;
}

function renderExamplesView() {
  const { dimensions = [], indicators = [], user } = window.PMQA.data || {};
  const esc = window.PMQA.escapeHtml;

  const guestGate = document.getElementById('examplesGuestGate');
  if (guestGate) {
    if (!user && !indicators.length) {
      guestGate.style.display = 'block';
      guestGate.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${window.PMQA.icons.lock}</div>
          <h4>รายละเอียดตัวชี้วัดฉบับเต็มสงวนสิทธิ์สำหรับผู้ที่เข้าสู่ระบบ</h4>
          <p>ท่านสามารถศึกษาคำอธิบายองค์ประกอบ 11 รายการ และโครงสร้างเกณฑ์มิติ 7.1–7.6 ได้ทันที หรือเข้าสู่ระบบเพื่อดูข้อมูลตัวชี้วัดฉบับเต็ม ความเห็นผู้ตรวจ และดาวน์โหลดแบบฟอร์ม Excel</p>
          <button type="button" class="btn btn-primary btn-sm" onclick="openModal('loginModal')">เข้าสู่ระบบ</button>
        </div>
      `;
    } else {
      guestGate.style.display = 'none';
      guestGate.innerHTML = '';
    }
  }

  renderBookmarkTablesSection();

  const dimSelect = document.getElementById('filterDimension');
  if (dimSelect) {
    const currentDim = dimSelect.value || 'all';
    dimSelect.innerHTML = '<option value="all">ทุกมิติ (7.1 – 7.6)</option>' +
      dimensions.map((d) => `<option value="${esc(d.id)}">มิติ ${esc(d.code)} ${esc(d.shortTitle || d.title)}</option>`).join('');
    dimSelect.value = currentDim;
  }

  const agencySelect = document.getElementById('filterAgency');
  if (agencySelect) {
    const currentAgency = agencySelect.value || 'all';
    const agencies = Array.from(new Set(indicators.map((i) => i.agencyCode).filter(Boolean)));
    agencySelect.innerHTML = '<option value="all">ทุกหน่วยงานรับผิดชอบ</option>' +
      agencies.map((a) => `<option value="${esc(a)}">${esc(a)}</option>`).join('');
    agencySelect.value = currentAgency;
  }

  renderSummaryTable();
}

function renderSummaryTable() {
  const { dimensions = [], groups = [], indicators = [], user } = window.PMQA.data || {};
  const esc = window.PMQA.escapeHtml;
  const q = (document.getElementById('filterSearch')?.value || '').trim().toLowerCase();
  const dimFilter = document.getElementById('filterDimension')?.value || 'all';
  const agencyFilter = document.getElementById('filterAgency')?.value || 'all';
  const scoreFilter = document.getElementById('filterScore')?.value || 'all';

  const filtered = indicators.filter((ind) => {
    if (dimFilter !== 'all' && ind.dimensionId !== dimFilter) return false;
    if (agencyFilter !== 'all' && ind.agencyCode !== agencyFilter) return false;
    if (scoreFilter === '500' && Number(ind.score69) !== 500) return false;
    if (scoreFilter === '400' && Number(ind.score69) !== 400) return false;
    if (scoreFilter === '300' && Number(ind.score69) !== 300) return false;
    if (scoreFilter === 'low' && Number(ind.score69) >= 300) return false;
    if (q) {
      const hay = `${ind.number} ${ind.name} ${ind.inspectorComment || ''} ${ind.secretaryNote || ''} ${ind.agencyCode || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const tbody = document.getElementById('summaryTableBody');
  if (!tbody) return;
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--ef-text-secondary);">${!user && !indicators.length ? 'กรุณาเข้าสู่ระบบเพื่อดูตารางสรุปตัวชี้วัดฉบับเต็ม' : 'ไม่พบตัวชี้วัดที่ตรงตามเงื่อนไขการค้นหา'}</td></tr>`;
    return;
  }

  let html = '';
  dimensions.forEach((dim) => {
    const dimItems = filtered.filter((i) => i.dimensionId === dim.id);
    if (!dimItems.length) return;
    html += `<tr class="dim-row"><td colspan="6">มิติ ${esc(dim.code)} ${esc(dim.title)}</td></tr>`;

    const dimGroups = groups.filter((g) => g.dimensionId === dim.id);
    const knownGroupIds = new Set(dimGroups.map((g) => g.id));

    dimGroups.forEach((grp) => {
      const grpItems = dimItems.filter((i) => i.groupId === grp.id);
      if (!grpItems.length) return;
      html += `<tr class="grp-row"><td colspan="6">${esc(grp.code)} ${esc(grp.name)} ${grp.isMandatory ? '<span class="badge badge-gold" style="margin-left:6px;">* กลุ่มบังคับ</span>' : ''}</td></tr>`;
      grpItems.forEach((ind) => {
        html += renderIndicatorRow(ind);
      });
    });

    dimItems.filter((i) => !knownGroupIds.has(i.groupId)).forEach((ind) => {
      html += renderIndicatorRow(ind);
    });
  });

  tbody.innerHTML = html;
}

function renderIndicatorRow(ind) {
  const esc = window.PMQA.escapeHtml;
  const tier = window.PMQA.getScoreTier(ind.score69);
  const star = ind.mandatoryLevel === 'system'
    ? ' <span class="badge badge-navy">** บังคับ</span>'
    : ind.mandatoryLevel === 'group'
      ? ' <span class="badge badge-gold">* กลุ่มบังคับ</span>'
      : '';
  return `
    <tr class="data-row">
      <td><strong>${esc(ind.number)}</strong></td>
      <td>
        <div style="font-weight:700;color:var(--ef-navy);">${esc(ind.name)}</div>
        ${star ? `<div style="margin-top:4px;">${star}</div>` : ''}
      </td>
      <td style="color:var(--ef-text-muted);">${esc(ind.inspectorComment || '-')}</td>
      <td>
        <div style="margin-bottom:5px;"><span class="badge ${tier.cls}">${tier.label}</span></div>
        <div style="font-size:0.82rem;">${esc(ind.secretaryNote || '-')}</div>
      </td>
      <td><span class="badge badge-gray">${esc(ind.agencyCode || '-')}</span></td>
      <td>
        <div class="table-action-stack">
          <button type="button" class="btn btn-sm btn-outline" onclick="openIndicatorDetail('${esc(ind.id)}')">
            ${window.PMQA.icons.eye}
            <span>ดูรายละเอียด</span>
          </button>
          <button type="button" class="btn btn-sm btn-primary" onclick="downloadIndicatorFormXlsx('${esc(ind.id)}')">
            ${window.PMQA.icons.download}
            <span>ดาวน์โหลดฟอร์ม</span>
          </button>
        </div>
      </td>
    </tr>
  `;
}

function openIndicatorDetail(indId) {
  const { indicators = [], dimensions = [], groups = [] } = window.PMQA.data || {};
  const ind = indicators.find((i) => i.id === indId);
  if (!ind) return;
  const dim = dimensions.find((d) => d.id === ind.dimensionId);
  const grp = groups.find((g) => g.id === ind.groupId);
  document.getElementById('indModalTitle').textContent = `รายละเอียดตัวชี้วัดที่ ${ind.number}`;
  document.getElementById('indModalBody').innerHTML = buildExampleSheetHtml(ind, dim, grp);
  openModal('indicatorModal');
}

/* ---------- Initialization ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  const savedFont = localStorage.getItem('pmqa_font_size') || '16';
  applyFontSize(savedFont);

  const savedCollapsed = localStorage.getItem('pmqa_sidebar_collapsed') === '1';
  if (savedCollapsed && window.innerWidth > 1024) {
    applySidebarCollapsed(true);
  }

  // Sidebar collapse & mobile drawer controls
  const collapseBtn = document.getElementById('sidebarCollapseBtn');
  if (collapseBtn) {
    collapseBtn.addEventListener('click', () => {
      const shell = document.getElementById('appShell');
      applySidebarCollapsed(!shell.classList.contains('sidebar-collapsed'));
    });
  }
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => setMobileSidebarOpen(true));
  }
  const closeMobileBtn = document.getElementById('sidebarCloseMobileBtn');
  if (closeMobileBtn) {
    closeMobileBtn.addEventListener('click', () => setMobileSidebarOpen(false));
  }
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener('click', () => setMobileSidebarOpen(false));
  }

  // Font size popover toggle
  const fontBtn = document.getElementById('fontPopoverBtn');
  const fontPopover = document.getElementById('fontPopover');
  if (fontBtn && fontPopover) {
    fontBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = fontPopover.hidden;
      fontPopover.hidden = !willOpen;
      fontBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  }

  document.querySelectorAll('.font-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyFontSize(btn.dataset.font));
  });

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Comparative chart mode toggle
  document.querySelectorAll('[data-compare-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.PMQA.compareMode = btn.dataset.compareMode;
      document.querySelectorAll('[data-compare-mode]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (window.PMQA.data) renderDimCompareChart(computeDashboardMetrics());
    });
  });

  // Recent Activity filter toggle (Admin)
  document.querySelectorAll('[data-activity-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.PMQA.activityMode = btn.dataset.activityMode;
      document.querySelectorAll('[data-activity-mode]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderRecentActivity();
    });
  });

  // Global search bindings
  const searchInput = document.getElementById('globalSearchInput');
  const searchResults = document.getElementById('globalSearchResults');
  if (searchInput && searchResults) {
    searchInput.addEventListener('input', (e) => renderGlobalSearchResults(e.target.value));
    searchInput.addEventListener('focus', () => {
      if (searchInput.value.trim()) renderGlobalSearchResults(searchInput.value);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const q = searchInput.value.trim();
        if (!q) return;
        searchResults.hidden = true;
        searchInput.setAttribute('aria-expanded', 'false');
        if (window.PMQA.data?.user) {
          const filterInput = document.getElementById('filterSearch');
          if (filterInput) filterInput.value = q;
          switchView('examples');
          renderSummaryTable();
          setTimeout(() => scrollToBookmarkId('summary-last-year'), 100);
        } else {
          const firstMatch = searchResults.querySelector('[data-search-ind-id]');
          if (firstMatch) firstMatch.click();
        }
      }
    });
    searchResults.addEventListener('click', (e) => {
      const item = e.target.closest('[data-search-ind-id]');
      if (!item) return;
      const indId = item.getAttribute('data-search-ind-id');
      searchResults.hidden = true;
      searchInput.setAttribute('aria-expanded', 'false');
      if (window.PMQA.data?.user && window.PMQA.data?.indicators?.some((i) => i.id === indId)) {
        openIndicatorDetail(indId);
      } else {
        switchView('home');
        setTimeout(() => {
          const target = document.getElementById(`home-ind-${indId}`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
      }
    });
  }

  // Close popovers on outside click
  document.addEventListener('click', (e) => {
    if (fontPopover && fontBtn && !fontPopover.hidden && !fontPopover.contains(e.target) && !fontBtn.contains(e.target)) {
      fontPopover.hidden = true;
      fontBtn.setAttribute('aria-expanded', 'false');
    }
    if (searchResults && searchInput && !searchResults.hidden && !searchResults.contains(e.target) && !searchInput.contains(e.target)) {
      searchResults.hidden = true;
      searchInput.setAttribute('aria-expanded', 'false');
    }
  });

  // Escape key closes modals, drawers, popovers & mobile sidebar
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.modal-backdrop.open').forEach((m) => closeModal(m.id));
    const drawer = document.getElementById('notifDrawer');
    const bell = document.getElementById('notifBellBtn');
    if (drawer && drawer.classList.contains('open')) {
      drawer.classList.remove('open');
      if (bell) bell.setAttribute('aria-expanded', 'false');
    }
    if (fontPopover && !fontPopover.hidden) {
      fontPopover.hidden = true;
      if (fontBtn) fontBtn.setAttribute('aria-expanded', 'false');
    }
    if (searchResults && !searchResults.hidden) {
      searchResults.hidden = true;
      if (searchInput) searchInput.setAttribute('aria-expanded', 'false');
    }
    setMobileSidebarOpen(false);
    efHideChartTip();
  });

  // Close modal buttons
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  // Notification Drawer
  const drawer = document.getElementById('notifDrawer');
  const bellBtn = document.getElementById('notifBellBtn');
  if (bellBtn && drawer) {
    bellBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('open');
      bellBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  const closeNotifBtn = document.getElementById('closeNotifDrawer');
  if (closeNotifBtn && drawer) {
    closeNotifBtn.addEventListener('click', () => {
      drawer.classList.remove('open');
      if (bellBtn) bellBtn.setAttribute('aria-expanded', 'false');
    });
  }
  document.querySelectorAll('[data-notif-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.PMQA.notifFilter = btn.dataset.notifFilter;
      document.querySelectorAll('[data-notif-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderNotifications();
    });
  });
  const markAllReadBtn = document.getElementById('markAllReadBtn');
  if (markAllReadBtn) {
    markAllReadBtn.addEventListener('click', async () => {
      if (!window.PMQA.data?.user) {
        openModal('loginModal');
        showToast('กรุณาเข้าสู่ระบบเพื่อบันทึกสถานะการอ่านแจ้งเตือน', 'warning');
        return;
      }
      await window.PMQA.api('/api/notifications/read-all', { method: 'POST' });
      showToast('ทำเครื่องหมายอ่านทั้งหมดแล้ว', 'success');
      await refreshBootstrap();
    });
  }

  // Quick login buttons for Staging demo accounts (preserved intact)
  document.querySelectorAll('.quick-login-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('loginUsername').value = btn.dataset.u || '';
      document.getElementById('loginPassword').value = btn.dataset.p || '';
      const errEl = document.getElementById('loginErrorMsg');
      if (errEl) {
        errEl.textContent = '';
        errEl.style.display = 'none';
      }
      document.getElementById('loginPassword').focus();
    });
  });

  // Login submit with Loading State
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginErrorMsg');
    const submitBtn = document.getElementById('loginSubmitBtn');
    const origText = submitBtn ? submitBtn.textContent : '';
    errEl.style.display = 'none';
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'กำลังเข้าสู่ระบบ...';
    }
    try {
      const res = await window.PMQA.api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      closeModal('loginModal');
      showToast(`ยินดีต้อนรับ ${res.user.fullName}`, 'success');
      await refreshBootstrap();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = 'block';
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    }
  });

  // Filters on View 3
  ['filterSearch', 'filterDimension', 'filterAgency', 'filterScore'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(id === 'filterSearch' ? 'input' : 'change', renderSummaryTable);
  });

  const jumpBtn = document.getElementById('jumpExample7Btn');
  if (jumpBtn) {
    jumpBtn.addEventListener('click', () => {
      const target = document.getElementById('featuredExamplePage3');
      if (target && target.style.display !== 'none') {
        target.scrollIntoView({ behavior: 'smooth' });
      } else {
        openModal('loginModal');
      }
    });
  }

  try {
    await refreshBootstrap();
  } catch (err) {
    showToast(`ไม่สามารถโหลดข้อมูลจากเซิร์ฟเวอร์: ${err.message}`, 'error');
  }
});
