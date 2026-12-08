let mdState = {
  editingIndicatorId: null,
  editingDocId: null,
  rawDirty: false,
  coordinators: [{ name: '', agency: '', phone: '', position: '' }]
};

function renderMarkdownToHtml(md) {
  const esc = window.PMQA.escapeHtml;
  const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let inTable = false;
  let tableHeaderDone = false;
  let inList = false;

  const formatInline = (text) => {
    let s = esc(text);
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s;
  };

  const closeBlocks = () => {
    if (inTable) {
      html += '</tbody></table>';
      inTable = false;
      tableHeaderDone = false;
    }
    if (inList) {
      html += '</ul>';
      inList = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      closeBlocks();
      continue;
    }

    // Table row
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
      const isSeparator = cells.every((c) => /^:?-+:?$/.test(c));
      if (isSeparator) {
        tableHeaderDone = true;
        continue;
      }
      if (!inTable) {
        inTable = true;
        tableHeaderDone = false;
        html += '<table><thead><tr>' + cells.map((c) => `<th>${formatInline(c)}</th>`).join('') + '</tr></thead><tbody>';
      } else {
        html += '<tr>' + cells.map((c) => `<td>${formatInline(c)}</td>`).join('') + '</tr>';
      }
      continue;
    }

    if (inTable) {
      html += '</tbody></table>';
      inTable = false;
      tableHeaderDone = false;
    }

    if (trimmed === '---' || trimmed === '***') {
      closeBlocks();
      html += '<hr />';
      continue;
    }

    if (trimmed.startsWith('### ')) {
      closeBlocks();
      html += `<h3>${formatInline(trimmed.slice(4))}</h3>`;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      closeBlocks();
      html += `<h2>${formatInline(trimmed.slice(3))}</h2>`;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      closeBlocks();
      html += `<h1>${formatInline(trimmed.slice(2))}</h1>`;
      continue;
    }
    if (trimmed.startsWith('> ')) {
      closeBlocks();
      html += `<blockquote>${formatInline(trimmed.slice(2))}</blockquote>`;
      continue;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (!inList) {
        html += '<ul>';
        inList = true;
      }
      html += `<li>${formatInline(trimmed.slice(2))}</li>`;
      continue;
    }

    closeBlocks();
    html += `<p>${formatInline(trimmed)}</p>`;
  }

  closeBlocks();
  return html || '<p style="color:var(--text-muted);">เริ่มกรอกฟอร์มด้านซ้ายหรือเขียน Markdown เพื่อดูตัวอย่างที่นี่...</p>';
}

function generateMarkdownFromForm() {
  const dimCode = document.getElementById('mdDimCode').value.trim() || '7.X';
  const dimTitle = document.getElementById('mdDimTitle').value.trim() || 'หัวข้อมิติ (ระบุชื่อมิติ)';
  const dimDesc = document.getElementById('mdDimDesc').value.trim();
  const dimCriteria = document.getElementById('mdDimCriteria').value.trim();

  const grpCode = document.getElementById('mdGrpCode').value.trim() || 'กลุ่ม X';
  const grpName = document.getElementById('mdGrpName').value.trim() || 'ชื่อกลุ่มตัวชี้วัด';
  const grpRule = document.getElementById('mdGrpRule').value.trim();
  const grpMandatory = document.getElementById('mdGrpMandatory').checked;

  const indNum = document.getElementById('mdIndNum').value.trim() || 'X';
  const indName = document.getElementById('mdIndName').value.trim() || 'ชื่อตัวชี้วัด';
  const mandatoryLevel = document.getElementById('mdMandatoryLevel').value;
  const mandatorySymbol = mandatoryLevel === 'system' ? ' **' : mandatoryLevel === 'group' ? ' *' : '';

  const definition = document.getElementById('mdDefinition').value.trim();
  const objective = document.getElementById('mdObjective').value.trim();
  const collectionMethod = document.getElementById('mdCollectionMethod').value.trim();
  const dataSource = document.getElementById('mdDataSource').value.trim();
  const unit = document.getElementById('mdUnit').value.trim();
  const agencyCode = document.getElementById('mdAgencyCode').value.trim();

  const t66 = document.getElementById('mdTarget2566').value.trim() || '-';
  const t67 = document.getElementById('mdTarget2567').value.trim() || '-';
  const t68 = document.getElementById('mdTarget2568').value.trim() || '-';
  const t69 = document.getElementById('mdTarget2569').value.trim() || '-';

  const formula = document.getElementById('mdFormula').value.trim();

  const p66 = document.getElementById('mdPerf2566').value.trim() || '-';
  const p67 = document.getElementById('mdPerf2567').value.trim() || '-';
  const p68 = document.getElementById('mdPerf2568').value.trim() || '-';
  const p69 = document.getElementById('mdPerf2569').value.trim() || '-';

  const score69 = document.getElementById('mdScore69').value.trim();
  const tier = score69 !== '' ? window.PMQA.getScoreTier(score69).label : '-';

  const coordsText = mdState.coordinators
    .filter((c) => c.name || c.agency || c.phone || c.position)
    .map((c) => {
      const parts = [];
      if (c.name) parts.push(`ชื่อ-นามสกุล: ${c.name}`);
      if (c.agency) parts.push(`หน่วยงาน: ${c.agency}`);
      if (c.phone) parts.push(`โทร: ${c.phone}`);
      if (c.position) parts.push(`ตำแหน่ง: ${c.position}`);
      return parts.join(' | ');
    })
    .join('<br>') || '-';

  const cleanCell = (txt) => (txt ? txt.replace(/\n/g, '<br>') : '-');

  let md = `# มิติ ${dimCode} ${dimTitle}\n\n`;
  if (dimDesc) md += `${dimDesc}\n\n`;
  if (dimCriteria) md += `> **เกณฑ์ตัวชี้วัดในมิติ ${dimCode}:** ${dimCriteria}\n\n`;

  md += `## ${grpCode} ${grpName}${grpMandatory ? ' *' : ''}\n\n`;
  if (grpRule) md += `> **เกณฑ์กลุ่ม:** ${grpRule}\n\n`;

  md += `### ฐานข้อมูลตัวชี้วัด หมวด 7 ผลลัพธ์การดำเนินการ — ตัวชี้วัดที่ ${indNum}\n\n`;
  md += `| องค์ประกอบตัวชี้วัด | รายละเอียด |\n`;
  md += `| :--- | :--- |\n`;
  md += `| **มิติที่** | ${dimCode} ${dimTitle} |\n`;
  md += `| **กลุ่ม** | ${grpCode} ${grpName}${grpMandatory ? ' *' : ''} |\n`;
  md += `| **ชื่อตัวชี้วัด** | ${indName}${mandatorySymbol} |\n`;
  md += `| **คำนิยาม** | ${cleanCell(definition)} |\n`;
  md += `| **วัตถุประสงค์** | ${cleanCell(objective)} |\n`;
  md += `| **วิธีการเก็บข้อมูล** | ${cleanCell(collectionMethod)} |\n`;
  md += `| **แหล่งข้อมูล** | ${cleanCell(dataSource)} |\n`;
  md += `| **ผู้ประสานงานตัวชี้วัด** | ${coordsText} |\n`;
  md += `| **หน่วยวัด** | ${unit || '-'} |\n`;
  md += `| **หน่วยงานรับผิดชอบ** | ${agencyCode || '-'} |\n`;
  md += `| **สูตรการคำนวณตัวชี้วัด** | ${cleanCell(formula)} |\n`;
  md += `| **ผลคะแนน PMQA ปี 69** | ${tier} |\n\n`;

  md += `#### เกณฑ์เป้าหมายแต่ละปี (${unit || 'หน่วยวัด'})\n\n`;
  md += `| ปีงบประมาณ 2566 | ปีงบประมาณ 2567 | ปีงบประมาณ 2568 | ปีงบประมาณ 2569 |\n`;
  md += `| :---: | :---: | :---: | :---: |\n`;
  md += `| ${t66} | ${t67} | ${t68} | ${t69} |\n\n`;

  md += `#### ผลการดำเนินงาน (${unit || 'หน่วยวัด'})\n\n`;
  md += `| ปีงบประมาณ 2566 | ปีงบประมาณ 2567 | ปีงบประมาณ 2568 | ปีงบประมาณ 2569 |\n`;
  md += `| :---: | :---: | :---: | :---: |\n`;
  md += `| ${p66} | ${p67} | ${p68} | ${p69} |\n`;

  return md;
}

function updateMarkdownOutput(force = false) {
  const rawEl = document.getElementById('mdRawInput');
  if (force || !mdState.rawDirty) {
    rawEl.value = generateMarkdownFromForm();
  }
  document.getElementById('mdPreviewPane').innerHTML = renderMarkdownToHtml(rawEl.value);
}

function updateScoreTierBadge() {
  const val = document.getElementById('mdScore69').value.trim();
  const box = document.getElementById('mdScoreTierPreview');
  if (val === '') {
    box.innerHTML = '<span class="badge badge-gray">ยังไม่ได้ระบุคะแนน</span>';
    return;
  }
  const tier = window.PMQA.getScoreTier(val);
  box.innerHTML = `<span class="badge ${tier.cls}">${tier.label}</span>`;
}

function renderCoordinatorRows() {
  const esc = window.PMQA.escapeHtml;
  const container = document.getElementById('coordinatorsContainer');
  container.innerHTML = mdState.coordinators.map((c, idx) => `
    <div class="coord-row" data-coord-idx="${idx}">
      <input type="text" class="input" data-cfield="name" value="${esc(c.name)}" placeholder="ชื่อ-นามสกุล" />
      <input type="text" class="input" data-cfield="agency" value="${esc(c.agency)}" placeholder="หน่วยงาน" />
      <input type="text" class="input" data-cfield="phone" value="${esc(c.phone)}" placeholder="เบอร์โทร" />
      <input type="text" class="input" data-cfield="position" value="${esc(c.position)}" placeholder="ตำแหน่ง" />
      <button type="button" class="btn btn-sm btn-danger remove-coord-btn" data-idx="${idx}" ${mdState.coordinators.length === 1 ? 'disabled' : ''}>✕</button>
    </div>
  `).join('');

  container.querySelectorAll('input[data-cfield]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const row = e.target.closest('.coord-row');
      const idx = Number(row.dataset.coordIdx);
      mdState.coordinators[idx][e.target.dataset.cfield] = e.target.value;
      updateMarkdownOutput();
    });
  });

  container.querySelectorAll('.remove-coord-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      if (mdState.coordinators.length > 1) {
        mdState.coordinators.splice(idx, 1);
        renderCoordinatorRows();
        updateMarkdownOutput();
      }
    });
  });
}

function refreshMarkdownSelectors() {
  const data = window.PMQA.data;
  if (!data) return;
  const esc = window.PMQA.escapeHtml;

  const dimSel = document.getElementById('mdDimSelect');
  const prevDim = dimSel.value;
  dimSel.innerHTML = '<option value="__custom__">✨ กำหนดหัวข้อมิติเอง (ฟอร์มเปล่า)</option>' +
    data.dimensions.map((d) => `<option value="${esc(d.id)}">มิติ ${esc(d.code)} ${esc(d.shortTitle || d.title)}</option>`).join('');
  if (prevDim && Array.from(dimSel.options).some((o) => o.value === prevDim)) {
    dimSel.value = prevDim;
  }

  populateGroupSelector(dimSel.value);

  const indSel = document.getElementById('loadExistingIndicatorSelect');
  indSel.innerHTML = '<option value="">-- หรือโหลดจากตัวชี้วัด 1–30 --</option>' +
    data.indicators.map((i) => `<option value="${esc(i.id)}">ตัวชี้วัดที่ ${esc(i.number)}: ${esc(i.name.slice(0, 48))}...</option>`).join('');

  renderSavedMdDocs();
}

function populateGroupSelector(dimId) {
  const data = window.PMQA.data;
  if (!data) return;
  const esc = window.PMQA.escapeHtml;
  const grpSel = document.getElementById('mdGrpSelect');
  const filteredGroups = dimId && dimId !== '__custom__'
    ? data.groups.filter((g) => g.dimensionId === dimId)
    : data.groups;

  grpSel.innerHTML = '<option value="__custom__">✨ กำหนดหัวข้อกลุ่มเอง (ฟอร์มเปล่า)</option>' +
    filteredGroups.map((g) => `<option value="${esc(g.id)}">${esc(g.code)} ${esc(g.name)}</option>`).join('');
}

function resetToBlankForm() {
  mdState.editingIndicatorId = null;
  mdState.editingDocId = null;
  mdState.rawDirty = false;
  mdState.coordinators = [{ name: '', agency: '', phone: '', position: '' }];

  document.getElementById('mdDimSelect').value = '__custom__';
  populateGroupSelector('__custom__');
  document.getElementById('mdGrpSelect').value = '__custom__';
  document.getElementById('loadExistingIndicatorSelect').value = '';

  const textIds = [
    'mdDimCode', 'mdDimTitle', 'mdDimDesc', 'mdDimCriteria',
    'mdGrpCode', 'mdGrpName', 'mdGrpRule',
    'mdIndNum', 'mdIndName', 'mdDefinition', 'mdObjective',
    'mdCollectionMethod', 'mdDataSource', 'mdUnit', 'mdAgencyCode',
    'mdTarget2566', 'mdTarget2567', 'mdTarget2568', 'mdTarget2569',
    'mdFormula', 'mdPerf2566', 'mdPerf2567', 'mdPerf2568', 'mdPerf2569',
    'mdScore69', 'mdDocTitle'
  ];
  textIds.forEach((id) => {
    document.getElementById(id).value = '';
  });
  document.getElementById('mdGrpMandatory').checked = false;
  document.getElementById('mdMandatoryLevel').value = 'none';
  document.getElementById('calcChallengeHint').textContent = '';
  document.getElementById('mdFormModeBadge').textContent = 'ฟอร์มเปล่า';
  document.getElementById('mdFormModeBadge').className = 'badge badge-amber';

  renderCoordinatorRows();
  updateScoreTierBadge();
  updateMarkdownOutput(true);
}

function loadIndicatorToMarkdown(indId) {
  const data = window.PMQA.data;
  if (!data) return;
  const ind = data.indicators.find((i) => i.id === indId);
  if (!ind) return;

  const dim = data.dimensions.find((d) => d.id === ind.dimensionId);
  const grp = data.groups.find((g) => g.id === ind.groupId);

  mdState.editingIndicatorId = ind.id;
  mdState.rawDirty = false;

  document.getElementById('mdDimSelect').value = dim ? dim.id : '__custom__';
  populateGroupSelector(dim ? dim.id : '__custom__');
  document.getElementById('mdGrpSelect').value = grp ? grp.id : '__custom__';

  document.getElementById('mdDimCode').value = dim?.code || '';
  document.getElementById('mdDimTitle').value = dim?.title || '';
  document.getElementById('mdDimDesc').value = dim?.description || '';
  document.getElementById('mdDimCriteria').value = dim?.criteria || '';

  document.getElementById('mdGrpCode').value = grp?.code || '';
  document.getElementById('mdGrpName').value = grp?.name || '';
  document.getElementById('mdGrpRule').value = grp?.rule || '';
  document.getElementById('mdGrpMandatory').checked = Boolean(grp?.isMandatory);

  document.getElementById('mdIndNum').value = ind.number ?? '';
  document.getElementById('mdMandatoryLevel').value = ind.mandatoryLevel || 'none';
  document.getElementById('mdIndName').value = ind.name || '';
  document.getElementById('mdDefinition').value = ind.definition || '';
  document.getElementById('mdObjective').value = ind.objective || '';
  document.getElementById('mdCollectionMethod').value = ind.collectionMethod || '';
  document.getElementById('mdDataSource').value = ind.dataSource || '';
  document.getElementById('mdUnit').value = ind.unit || '';
  document.getElementById('mdAgencyCode').value = ind.agencyCode || '';

  document.getElementById('mdTarget2566').value = ind.targets?.['2566'] || '';
  document.getElementById('mdTarget2567').value = ind.targets?.['2567'] || '';
  document.getElementById('mdTarget2568').value = ind.targets?.['2568'] || '';
  document.getElementById('mdTarget2569').value = ind.targets?.['2569'] || '';

  document.getElementById('mdFormula').value = ind.formula || '';

  document.getElementById('mdPerf2566').value = ind.performance?.['2566'] || '';
  document.getElementById('mdPerf2567').value = ind.performance?.['2567'] || '';
  document.getElementById('mdPerf2568').value = ind.performance?.['2568'] || '';
  document.getElementById('mdPerf2569').value = ind.performance?.['2569'] || '';

  document.getElementById('mdScore69').value = ind.score69 ?? '';
  document.getElementById('mdDocTitle').value = `ตัวชี้วัดที่ ${ind.number} — ${ind.name.slice(0, 60)}`;

  mdState.coordinators = Array.isArray(ind.coordinators) && ind.coordinators.length
    ? ind.coordinators.map((c) => ({ ...c }))
    : [{ name: '', agency: '', phone: '', position: '' }];

  document.getElementById('mdFormModeBadge').textContent = `กำลังแก้ไขตัวชี้วัดที่ ${ind.number}`;
  document.getElementById('mdFormModeBadge').className = 'badge badge-navy';

  renderCoordinatorRows();
  updateScoreTierBadge();
  updateMarkdownOutput(true);
  closeModal('indicatorModal');
  switchView('markdown');
  showToast(`โหลดตัวชี้วัดที่ ${ind.number} เข้าสู่ฟอร์ม Markdown แล้ว`, 'info');
}

function renderSavedMdDocs() {
  const docs = window.PMQA.data?.markdownDocs || [];
  const esc = window.PMQA.escapeHtml;
  const list = document.getElementById('savedMdDocsList');
  if (!docs.length) {
    list.innerHTML = '<div style="color:var(--text-muted);font-size:0.9rem;">ยังไม่มีเอกสารที่บันทึกไว้</div>';
    return;
  }
  list.innerHTML = docs.map((d) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border-color);border-radius:10px;background:#f8fafc;">
      <div>
        <div style="font-weight:700;font-size:0.92rem;color:var(--navy-900);">${esc(d.title)}</div>
        <div style="font-size:0.8rem;color:var(--text-muted);">
          ${d.dimensionCode ? `มิติ ${esc(d.dimensionCode)}` : ''} ${d.groupName ? `• ${esc(d.groupName)}` : ''} • โดย ${esc(d.author)}
        </div>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn btn-sm btn-outline" onclick="loadSavedDoc('${esc(d.id)}')">เปิด</button>
        <button type="button" class="btn btn-sm btn-danger" onclick="deleteSavedDoc('${esc(d.id)}')">ลบ</button>
      </div>
    </div>
  `).join('');
}

function loadSavedDoc(docId) {
  const doc = window.PMQA.data?.markdownDocs.find((d) => d.id === docId);
  if (!doc) return;
  mdState.editingDocId = doc.id;
  mdState.rawDirty = true;
  document.getElementById('mdDocTitle').value = doc.title;
  document.getElementById('mdRawInput').value = doc.content;
  document.getElementById('mdPreviewPane').innerHTML = renderMarkdownToHtml(doc.content);
  showToast(`เปิดเอกสาร "${doc.title}" แล้ว`, 'info');
}

async function deleteSavedDoc(docId) {
  if (!window.PMQA.data?.user) {
    openModal('loginModal');
    return showToast('กรุณาเข้าสู่ระบบก่อนลบเอกสาร', 'warning');
  }
  try {
    await window.PMQA.api(`/api/markdown/docs/${encodeURIComponent(docId)}`, { method: 'DELETE' });
    showToast('ลบเอกสาร Markdown แล้ว', 'success');
    await refreshBootstrap();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Bind live form inputs
  const formInputs = [
    'mdDimCode', 'mdDimTitle', 'mdDimDesc', 'mdDimCriteria',
    'mdGrpCode', 'mdGrpName', 'mdGrpRule', 'mdGrpMandatory',
    'mdIndNum', 'mdMandatoryLevel', 'mdIndName', 'mdDefinition',
    'mdObjective', 'mdCollectionMethod', 'mdDataSource', 'mdUnit',
    'mdAgencyCode', 'mdTarget2566', 'mdTarget2567', 'mdTarget2568',
    'mdTarget2569', 'mdFormula', 'mdPerf2566', 'mdPerf2567',
    'mdPerf2568', 'mdPerf2569', 'mdScore69'
  ];
  formInputs.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const evt = el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      if (id === 'mdScore69') updateScoreTierBadge();
      updateMarkdownOutput();
    });
  });

  // Dimension dropdown fill
  document.getElementById('mdDimSelect').addEventListener('change', (e) => {
    const val = e.target.value;
    populateGroupSelector(val);
    if (val === '__custom__') {
      document.getElementById('mdDimCode').value = '';
      document.getElementById('mdDimTitle').value = '';
      document.getElementById('mdDimDesc').value = '';
      document.getElementById('mdDimCriteria').value = '';
    } else {
      const dim = window.PMQA.data?.dimensions.find((d) => d.id === val);
      if (dim) {
        document.getElementById('mdDimCode').value = dim.code;
        document.getElementById('mdDimTitle').value = dim.title;
        document.getElementById('mdDimDesc').value = dim.description;
        document.getElementById('mdDimCriteria').value = dim.criteria;
      }
    }
    updateMarkdownOutput();
  });

  // Group dropdown fill
  document.getElementById('mdGrpSelect').addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === '__custom__') {
      document.getElementById('mdGrpCode').value = '';
      document.getElementById('mdGrpName').value = '';
      document.getElementById('mdGrpRule').value = '';
      document.getElementById('mdGrpMandatory').checked = false;
    } else {
      const grp = window.PMQA.data?.groups.find((g) => g.id === val);
      if (grp) {
        document.getElementById('mdGrpCode').value = grp.code;
        document.getElementById('mdGrpName').value = grp.name;
        document.getElementById('mdGrpRule').value = grp.rule;
        document.getElementById('mdGrpMandatory').checked = Boolean(grp.isMandatory);
      }
    }
    updateMarkdownOutput();
  });

  // Raw textarea manual edit
  document.getElementById('mdRawInput').addEventListener('input', (e) => {
    mdState.rawDirty = true;
    document.getElementById('mdPreviewPane').innerHTML = renderMarkdownToHtml(e.target.value);
  });

  // Markdown editor tabs
  document.querySelectorAll('[data-md-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.mdTab;
      document.querySelectorAll('[data-md-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('mdRawPane').style.display = tab === 'edit' ? 'block' : 'none';
      document.getElementById('mdPreviewPane').style.display = tab === 'preview' ? 'block' : 'none';
      if (tab === 'preview') {
        document.getElementById('mdPreviewPane').innerHTML = renderMarkdownToHtml(document.getElementById('mdRawInput').value);
      }
    });
  });

  // Toolbar snippet insert
  document.querySelectorAll('[data-md-insert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ta = document.getElementById('mdRawInput');
      const snippet = btn.dataset.mdInsert;
      const start = ta.selectionStart || 0;
      const end = ta.selectionEnd || 0;
      ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + snippet.length;
      mdState.rawDirty = true;
      document.getElementById('mdPreviewPane').innerHTML = renderMarkdownToHtml(ta.value);
    });
  });

  document.getElementById('addCoordRowBtn').addEventListener('click', () => {
    mdState.coordinators.push({ name: '', agency: '', phone: '', position: '' });
    renderCoordinatorRows();
  });

  document.getElementById('calcChallengeTargetBtn').addEventListener('click', () => {
    const v67 = parseFloat(String(document.getElementById('mdPerf2567').value).replace(/,/g, ''));
    const v68 = parseFloat(String(document.getElementById('mdPerf2568').value).replace(/,/g, ''));
    const hint = document.getElementById('calcChallengeHint');
    if (Number.isNaN(v67) || Number.isNaN(v68)) {
      hint.textContent = 'กรุณากรอกผลการดำเนินงานปี 2567 และปี 2568 เป็นตัวเลขเพื่อคำนวณค่าเฉลี่ย A';
      hint.style.color = 'var(--rose-700)';
      return;
    }
    const avg = ((v67 + v68) / 2).toFixed(2);
    hint.textContent = `ค่าเฉลี่ย 2 ปีหลัง (2567+2568)/2 = A = ${avg} → ค่าเป้าหมายปี 2569 ที่ท้าทายควรดีกว่า ${avg}`;
    hint.style.color = 'var(--emerald-700)';
  });

  document.getElementById('resetBlankFormBtn').addEventListener('click', () => {
    resetToBlankForm();
    showToast('ล้างฟอร์มเป็นฟอร์มเปล่าเรียบร้อยแล้ว', 'info');
  });

  document.getElementById('loadSample7FormBtn').addEventListener('click', () => {
    const ex7 = window.PMQA.data?.indicators.find((i) => i.number === 7);
    if (ex7) loadIndicatorToMarkdown(ex7.id);
  });

  document.getElementById('loadExistingIndicatorSelect').addEventListener('change', (e) => {
    if (e.target.value) loadIndicatorToMarkdown(e.target.value);
  });

  document.getElementById('syncFormToMdBtn').addEventListener('click', () => {
    mdState.rawDirty = false;
    updateMarkdownOutput(true);
    showToast('อัปเดตโค้ด Markdown จากฟอร์มล่าสุดแล้ว', 'info');
  });

  document.getElementById('copyMdBtn').addEventListener('click', async () => {
    const content = document.getElementById('mdRawInput').value;
    try {
      await navigator.clipboard.writeText(content);
      showToast('คัดลอกโค้ด Markdown ลงคลิปบอร์ดแล้ว', 'success');
    } catch {
      showToast('ไม่สามารถเข้าถึงคลิปบอร์ด กรุณาคัดลอกจากกล่องข้อความ', 'warning');
    }
  });

  document.getElementById('downloadMdBtn').addEventListener('click', () => {
    const content = document.getElementById('mdRawInput').value;
    const dimCode = document.getElementById('mdDimCode').value.trim() || 'pmqa';
    const indNum = document.getElementById('mdIndNum').value.trim() || 'draft';
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pmqa-dim-${dimCode}-indicator-${indNum}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ดาวน์โหลดไฟล์ .md สำเร็จ', 'success');
  });

  // Save Markdown Doc to DB
  document.getElementById('saveMarkdownDocBtn').addEventListener('click', async () => {
    if (!window.PMQA.data?.user) {
      openModal('loginModal');
      return showToast('กรุณาเข้าสู่ระบบก่อนบันทึกเอกสาร Markdown', 'warning');
    }
    const title = document.getElementById('mdDocTitle').value.trim() ||
      `มิติ ${document.getElementById('mdDimCode').value.trim() || '7.X'} — ${document.getElementById('mdGrpName').value.trim() || 'เอกสารใหม่'}`;
    const content = document.getElementById('mdRawInput').value;
    try {
      await window.PMQA.api('/api/markdown/docs', {
        method: 'POST',
        body: JSON.stringify({
          id: mdState.editingDocId,
          title,
          dimensionCode: document.getElementById('mdDimCode').value.trim(),
          groupName: document.getElementById('mdGrpName').value.trim(),
          content
        })
      });
      showToast('บันทึกเอกสาร Markdown เข้าระบบเรียบร้อยแล้ว', 'success');
      await refreshBootstrap();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Save Indicator from Form to DB
  document.getElementById('saveIndicatorFromFormBtn').addEventListener('click', async () => {
    const user = window.PMQA.data?.user;
    if (!user) {
      openModal('loginModal');
      return showToast('กรุณาเข้าสู่ระบบก่อนบันทึกตัวชี้วัด', 'warning');
    }
    let dimensionId = document.getElementById('mdDimSelect').value;
    let groupId = document.getElementById('mdGrpSelect').value;
    const indName = document.getElementById('mdIndName').value.trim();

    if (!indName) {
      return showToast('กรุณาระบุชื่อตัวชี้วัดก่อนบันทึก', 'warning');
    }

    try {
      // If custom dimension selected, require admin or fallback if code matches
      if (dimensionId === '__custom__') {
        const code = document.getElementById('mdDimCode').value.trim();
        const title = document.getElementById('mdDimTitle').value.trim();
        if (!code || !title) {
          return showToast('กรุณาเลือกมิติ หรือระบุรหัสมิติและชื่อมิติ', 'warning');
        }
        const existingDim = window.PMQA.data.dimensions.find((d) => d.code === code);
        if (existingDim) {
          dimensionId = existingDim.id;
        } else if (user.role === 'admin') {
          const dRes = await window.PMQA.api('/api/dimensions', {
            method: 'POST',
            body: JSON.stringify({
              code,
              title,
              description: document.getElementById('mdDimDesc').value.trim(),
              criteria: document.getElementById('mdDimCriteria').value.trim()
            })
          });
          dimensionId = dRes.dimension.id;
        } else {
          return showToast('การสร้างมิติใหม่ต้องทำโดย Admin (หรือเลือกมิติที่มีอยู่แล้ว)', 'warning');
        }
      }

      if (groupId === '__custom__') {
        const grpName = document.getElementById('mdGrpName').value.trim();
        if (!grpName) {
          return showToast('กรุณาเลือกกลุ่ม หรือระบุชื่อกลุ่มตัวชี้วัด', 'warning');
        }
        const gRes = await window.PMQA.api('/api/groups', {
          method: 'POST',
          body: JSON.stringify({
            dimensionId,
            code: document.getElementById('mdGrpCode').value.trim() || 'กลุ่มใหม่',
            name: grpName,
            rule: document.getElementById('mdGrpRule').value.trim(),
            isMandatory: document.getElementById('mdGrpMandatory').checked
          })
        });
        groupId = gRes.group.id;
      }

      const payload = {
        number: Number(document.getElementById('mdIndNum').value || 0) || undefined,
        dimensionId,
        groupId,
        name: indName,
        mandatoryLevel: document.getElementById('mdMandatoryLevel').value,
        definition: document.getElementById('mdDefinition').value.trim(),
        objective: document.getElementById('mdObjective').value.trim(),
        collectionMethod: document.getElementById('mdCollectionMethod').value.trim(),
        dataSource: document.getElementById('mdDataSource').value.trim(),
        coordinators: mdState.coordinators,
        agencyCode: document.getElementById('mdAgencyCode').value.trim() || 'กพร.',
        unit: document.getElementById('mdUnit').value.trim() || 'ร้อยละ',
        targets: {
          '2566': document.getElementById('mdTarget2566').value.trim(),
          '2567': document.getElementById('mdTarget2567').value.trim(),
          '2568': document.getElementById('mdTarget2568').value.trim(),
          '2569': document.getElementById('mdTarget2569').value.trim()
        },
        formula: document.getElementById('mdFormula').value.trim(),
        performance: {
          '2566': document.getElementById('mdPerf2566').value.trim(),
          '2567': document.getElementById('mdPerf2567').value.trim(),
          '2568': document.getElementById('mdPerf2568').value.trim(),
          '2569': document.getElementById('mdPerf2569').value.trim()
        },
        score69: document.getElementById('mdScore69').value !== '' ? Number(document.getElementById('mdScore69').value) : 0
      };

      if (mdState.editingIndicatorId) {
        await window.PMQA.api(`/api/indicators/${encodeURIComponent(mdState.editingIndicatorId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast('อัปเดตข้อมูลตัวชี้วัดในฐานข้อมูลแล้ว', 'success');
      } else {
        const res = await window.PMQA.api('/api/indicators', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        mdState.editingIndicatorId = res.indicator.id;
        showToast(`บันทึกตัวชี้วัดใหม่ (ที่ ${res.indicator.number}) เข้าระบบและส่งแจ้งเตือนแล้ว`, 'success');
      }
      await refreshBootstrap();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Start with a blank form!
  resetToBlankForm();
});
