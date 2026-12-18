let mdState = {
  editingIndicatorId: null,
  editingIndicatorUpdatedAt: null,
  editingDocId: null,
  editingDocUpdatedAt: null,
  rawDirty: false,
  autoCalculatedTarget2569: false,
  autoCalculatedHistoricalTargets: { '2566': false, '2567': false, '2568': false },
  coordinators: [{ name: '', agency: '', phone: '', position: '' }]
};
let mdFormAnalysisBusy = false;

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

function updateHistoricalTargetFromPerformance(year, force = false) {
  if (!['2566', '2567', '2568'].includes(year)) return;
  const performanceValue = document.getElementById(`mdPerf${year}`).value.trim();
  const targetInput = document.getElementById(`mdTarget${year}`);

  if (performanceValue || force) {
    targetInput.value = performanceValue;
    mdState.autoCalculatedHistoricalTargets[year] = Boolean(performanceValue);
  } else if (mdState.autoCalculatedHistoricalTargets[year]) {
    targetInput.value = '';
    mdState.autoCalculatedHistoricalTargets[year] = false;
  }
}

function syncHistoricalTargetsFromPerformance(force = false) {
  ['2566', '2567', '2568'].forEach((year) => {
    updateHistoricalTargetFromPerformance(year, force);
  });
}

function updateChallengeTargetFromPerformance() {
  // ปี 2569 ยังไม่มีผลประเมิน: ใช้เฉพาะผลย้อนหลัง 2 ปี คือ 2567 และ 2568
  const v67Raw = document.getElementById('mdPerf2567').value.trim();
  const v68Raw = document.getElementById('mdPerf2568').value.trim();
  const hint = document.getElementById('calcChallengeHint');
  const target2569 = document.getElementById('mdTarget2569');

  const clearAutoTarget = () => {
    if (mdState.autoCalculatedTarget2569) {
      target2569.value = '';
      mdState.autoCalculatedTarget2569 = false;
    }
  };

  if (!v67Raw || !v68Raw) {
    clearAutoTarget();
    hint.textContent = 'เกณฑ์ปี 2566–2568 ใช้ผลการดำเนินงานของปีเดียวกัน • กรุณากรอกผลปี 2567 และ 2568 ให้ครบเพื่อคำนวณค่าเป้าหมายปี 2569';
    hint.style.color = 'var(--text-muted)';
    return false;
  }

  const parseNumericValue = (value) => {
    const normalized = value.replace(/,/g, '').replace(/\s/g, '');
    return /^-?\d+(?:\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
  };
  const v67 = parseNumericValue(v67Raw);
  const v68 = parseNumericValue(v68Raw);

  if (!Number.isFinite(v67) || !Number.isFinite(v68)) {
    clearAutoTarget();
    hint.textContent = 'กรุณากรอกผลการดำเนินงานปี 2567 และ 2568 เป็นตัวเลขที่ถูกต้อง';
    hint.style.color = 'var(--rose-700)';
    return false;
  }

  const average = (v67 + v68) / 2;
  const averageText = average.toFixed(2);
  target2569.value = averageText;
  mdState.autoCalculatedTarget2569 = true;

  hint.textContent = `เกณฑ์ปี 2566–2568 ดึงจากผลการดำเนินงานปีเดียวกัน • เกณฑ์เป้าหมายปี 2569 = ค่าเฉลี่ยย้อนหลัง 2 ปี (2567 + 2568) / 2 = ${averageText} • ยังไม่ใช้ผลปี 2569`;
  hint.style.color = 'var(--emerald-700)';
  return true;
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
    data.dimensions.map((d) => {
      const cnt = data.groups.filter((g) => g.dimensionId === d.id).length;
      return `<option value="${esc(d.id)}">มิติ ${esc(d.code)} ${esc(d.shortTitle || d.title)} (มี ${cnt} กลุ่ม)</option>`;
    }).join('');
  if (prevDim && Array.from(dimSel.options).some((o) => o.value === prevDim)) {
    dimSel.value = prevDim;
  }

  const summaryHint = document.getElementById('mdDimGroupSummaryHint');
  if (summaryHint) {
    summaryHint.textContent = `โครงสร้างมาตรฐาน: ${data.dimensions.length} มิติ • ${data.groups.length} กลุ่ม`;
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
  const isCustomDim = !dimId || dimId === '__custom__';
  const filteredGroups = !isCustomDim
    ? data.groups.filter((g) => g.dimensionId === dimId)
    : data.groups;

  grpSel.innerHTML = '<option value="__custom__">✨ กำหนดหัวข้อกลุ่มเอง (ฟอร์มเปล่า)</option>' +
    filteredGroups.map((g) => {
      const dimPrefix = isCustomDim ? `[${g.dimensionId.replace('dim-', '')}] ` : '';
      return `<option value="${esc(g.id)}">${esc(dimPrefix)}${esc(g.code)} ${esc(g.name)}${g.isMandatory ? ' *' : ''}</option>`;
    }).join('');

  const grpHint = document.getElementById('mdGrpCountHint');
  if (grpHint) {
    if (!isCustomDim) {
      const dim = data.dimensions.find((d) => d.id === dimId);
      grpHint.textContent = `พบ ${filteredGroups.length} กลุ่มในมิติ ${dim ? dim.code : ''}`;
    } else {
      grpHint.textContent = `แสดงทั้งหมด ${filteredGroups.length} กลุ่ม (เลือกมิติเพื่อกรองเฉพาะมิติ)`;
    }
  }
}

function resetToBlankForm() {
  mdState.editingIndicatorId = null;
  mdState.editingIndicatorUpdatedAt = null;
  mdState.editingDocId = null;
  mdState.editingDocUpdatedAt = null;
  mdState.rawDirty = false;
  mdState.autoCalculatedTarget2569 = false;
  mdState.autoCalculatedHistoricalTargets = { '2566': false, '2567': false, '2568': false };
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
  mdState.editingIndicatorUpdatedAt = ind.updatedAt || null;
  mdState.rawDirty = false;
  mdState.autoCalculatedTarget2569 = false;
  mdState.autoCalculatedHistoricalTargets = { '2566': false, '2567': false, '2568': false };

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
  // เมื่อโหลดตัวชี้วัด ให้เกณฑ์ย้อนหลัง 2566–2568 อ้างอิงผลจริงรายปี
  syncHistoricalTargetsFromPerformance(true);
  updateChallengeTargetFromPerformance();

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
  mdState.editingDocUpdatedAt = doc.updatedAt || null;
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
  const doc = window.PMQA.data?.markdownDocs.find((item) => item.id === docId);
  if (!doc) return showToast('ไม่พบเอกสาร กรุณาโหลดข้อมูลล่าสุด', 'warning');
  try {
    await window.PMQA.api(`/api/markdown/docs/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
      body: JSON.stringify({ expectedUpdatedAt: doc.updatedAt })
    });
    showToast('ลบเอกสาร Markdown แล้ว', 'success');
    await refreshBootstrap();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function mdBuildFormAnalysisContent() {
  const value = (id) => document.getElementById(id)?.value?.trim() || '';
  const checked = (id) => Boolean(document.getElementById(id)?.checked);
  const fields = [
    ['รหัสมิติ', value('mdDimCode')],
    ['ชื่อหัวข้อมิติ', value('mdDimTitle')],
    ['คำอธิบายมิติ', value('mdDimDesc')],
    ['เกณฑ์ตัวชี้วัดในมิติ', value('mdDimCriteria')],
    ['รหัสกลุ่ม', value('mdGrpCode')],
    ['ชื่อกลุ่มตัวชี้วัด', value('mdGrpName')],
    ['เกณฑ์ของกลุ่ม', value('mdGrpRule')],
    ['กลุ่มบังคับ', checked('mdGrpMandatory') ? 'ใช่' : 'ไม่ใช่'],
    ['ลำดับตัวชี้วัด', value('mdIndNum')],
    ['ประเภทการบังคับ', document.getElementById('mdMandatoryLevel')?.selectedOptions?.[0]?.textContent?.trim() || 'ยังไม่ได้ระบุ'],
    ['ชื่อตัวชี้วัด', value('mdIndName')],
    ['คำนิยาม', value('mdDefinition')],
    ['วัตถุประสงค์', value('mdObjective')],
    ['วิธีการเก็บข้อมูล', value('mdCollectionMethod')],
    ['แหล่งข้อมูล', value('mdDataSource')],
    ['หน่วยวัด', value('mdUnit')],
    ['หน่วยงานรับผิดชอบ', value('mdAgencyCode')],
    ['สูตรการคำนวณ', value('mdFormula')],
    ['ผลคะแนน PMQA ปี 2569', value('mdScore69')]
  ];
  const years = ['2566', '2567', '2568', '2569'];
  const targets = years.map((year) => 'ปี ' + year + ': ' + (value('mdTarget' + year) || 'ยังไม่ได้กรอก')).join(' | ');
  const performance = years.map((year) => 'ปี ' + year + ': ' + (value('mdPerf' + year) || 'ยังไม่ได้กรอก')).join(' | ');
  const coordinators = (mdState.coordinators || [])
    .filter((person) => person.name || person.agency || person.phone || person.position)
    .map((person, index) => [
      'ผู้ประสานงาน ' + (index + 1),
      person.name || '',
      person.agency || '',
      person.position || '',
      person.phone || ''
    ].filter(Boolean).join(' | '));
  const meaningful = fields.some(([label, fieldValue]) =>
    !['กลุ่มบังคับ', 'ประเภทการบังคับ'].includes(label) && Boolean(fieldValue)
  ) || coordinators.length > 0;
  if (!meaningful) return '';

  return [
    '# ข้อมูลจากฟอร์มตัวชี้วัด PMQA หมวด 7',
    ...fields.map(([label, fieldValue]) => label + ': ' + (fieldValue || 'ยังไม่ได้กรอก')),
    'เกณฑ์เป้าหมายรายปี: ' + targets,
    'ผลการดำเนินงานรายปี: ' + performance,
    'ผู้ประสานงาน: ' + (coordinators.join('\n') || 'ยังไม่ได้ระบุ')
  ].join('\n');
}

function mdRenderFormAnalysisSources(sources) {
  const target = document.getElementById('mdFormAnalysisSources');
  if (!target) return;
  const esc = window.PMQA.escapeHtml;
  if (!Array.isArray(sources) || !sources.length) {
    target.innerHTML = '<div class="form-hint">ไม่มีแหล่งอ้างอิงเพิ่มเติมจากฐานความรู้</div>';
    return;
  }
  const items = sources.map((source, index) => {
    const isForm = source.sourceType === 'form';
    const label = isForm ? 'ข้อมูลจากฟอร์มที่กรอก' : 'ฐานความรู้ PMQA';
    const detail = isForm
      ? 'ส่วนข้อมูลที่ ' + Number(source.rowStart || index + 1)
      : 'ชีต/ส่วน ' + (source.sheetName || '-') + ' • แถว/ส่วน ' + (source.rowStart || '-');
    return '<div style="padding:9px 11px;border:1px solid var(--border-color);border-radius:8px;background:#fff;">' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
      '<strong>[' + (index + 1) + '] ' + esc(source.sourceFile || label) + '</strong>' +
      '<span class="badge ' + (isForm ? 'badge-blue' : 'badge-gray') + '">' + label + '</span></div>' +
      '<div class="form-hint" style="margin-top:4px;">' + esc(detail) + '</div></div>';
  });
  target.innerHTML = '<h5 style="margin:0 0 8px;color:var(--navy-900);">แหล่งข้อมูลที่ AI ใช้ประกอบการวิเคราะห์</h5>' +
    '<div style="display:flex;flex-direction:column;gap:8px;">' + items.join('') + '</div>';
}

async function mdAnalyzeCurrentForm() {
  const user = window.PMQA?.data?.user;
  if (!user) {
    openModal('loginModal');
    showToast('กรุณาเข้าสู่ระบบก่อนให้ AI วิเคราะห์ฟอร์ม', 'warning');
    return;
  }
  const aiResultTab = document.querySelector('[data-md-tab="edit"]');
  if (aiResultTab && !aiResultTab.classList.contains('active')) aiResultTab.click();
  if (mdFormAnalysisBusy) return;

  const formContent = mdBuildFormAnalysisContent();
  if (!formContent) {
    showToast('กรุณากรอกข้อมูลในฟอร์มอย่างน้อยบางส่วนก่อนวิเคราะห์', 'warning');
    return;
  }
  if (formContent.length > 5600) {
    showToast('ข้อมูลในฟอร์มยาวเกิน 5,600 ตัวอักษร กรุณาย่อรายละเอียดบางส่วนก่อนวิเคราะห์', 'warning');
    return;
  }

  mdFormAnalysisBusy = true;
  const button = document.getElementById('mdFormAnalyzeBtn');
  const leftStatus = document.getElementById('mdFormAnalyzeStatus');
  const card = document.getElementById('mdFormAnalysisCard');
  const progress = document.getElementById('mdFormAnalysisProgress');
  const answer = document.getElementById('mdFormAnalysisAnswer');
  const meta = document.getElementById('mdFormAnalysisMeta');
  if (button) {
    button.disabled = true;
    button.textContent = '⏳ AI กำลังวิเคราะห์...';
  }
  if (leftStatus) leftStatus.textContent = 'กำลังส่งข้อมูลจากฟอร์มไปวิเคราะห์ด้วย AI...';
  if (card) card.style.display = 'block';
  if (progress) progress.textContent = 'กำลังตรวจข้อมูลในฟอร์มและค้นหลักฐานที่เกี่ยวข้องจากฐานความรู้ PMQA...';
  if (answer) answer.innerHTML = '<div class="form-hint">กำลังประมวลผล กรุณารอสักครู่...</div>';
  if (meta) meta.textContent = 'กำลังวิเคราะห์';
  const sourcesTarget = document.getElementById('mdFormAnalysisSources');
  if (sourcesTarget) sourcesTarget.innerHTML = '';
  try {
    const result = await window.PMQA.api('/api/risk-ai/analyze-form', {
      method: 'POST',
      body: JSON.stringify({
        formContent,
        indicatorName: document.getElementById('mdIndName')?.value?.trim() || '',
        dimensionCode: document.getElementById('mdDimCode')?.value?.trim() || '',
        groupName: document.getElementById('mdGrpName')?.value?.trim() || ''
      })
    });
    if (!result.modelConfigured || !result.answer) {
      if (answer) answer.textContent = result.message || 'ยังไม่สามารถสร้างผลวิเคราะห์ได้';
      if (meta) meta.textContent = 'ยังไม่พร้อม';
      if (leftStatus) leftStatus.textContent = 'ยังไม่สามารถสร้างผลวิเคราะห์ได้';
    } else {
      if (answer) answer.innerHTML = renderMarkdownToHtml(result.answer);
      if (meta) meta.textContent = (result.provider || 'AI') + ' / ' + (result.model || 'model');
      if (leftStatus) leftStatus.textContent = 'วิเคราะห์เสร็จแล้ว — ดูผลได้ที่แผงด้านขวา';
      if (progress) {
        progress.textContent = result.knowledgeSearchWarning ||
          'ตรวจสอบข้อมูลจากฟอร์มและหลักฐานที่ค้นคืนได้แล้ว โปรดพิจารณาข้อเสนอแนะร่วมกับเจ้าของข้อมูลก่อนนำไปใช้';
      }
      mdRenderFormAnalysisSources(result.sources || []);
      showToast('AI วิเคราะห์ข้อมูลจากฟอร์มเรียบร้อยแล้ว', 'success');
    }
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (error) {
    if (answer) answer.textContent = error.message || 'ไม่สามารถวิเคราะห์ข้อมูลจากฟอร์มได้';
    if (meta) meta.textContent = 'เกิดข้อผิดพลาด';
    if (progress) progress.textContent = 'ตรวจสอบการเชื่อมต่อ AI แล้วลองอีกครั้ง';
    if (leftStatus) leftStatus.textContent = 'เกิดข้อผิดพลาดในการวิเคราะห์: ' + error.message;
    showToast(error.message, 'error');
  } finally {
    mdFormAnalysisBusy = false;
    if (button) {
      button.disabled = false;
      button.textContent = '🧠 ให้ AI วิเคราะห์ผลจากฟอร์มนี้';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const formAnalyzeButton = document.getElementById('mdFormAnalyzeBtn');
  if (formAnalyzeButton) formAnalyzeButton.addEventListener('click', mdAnalyzeCurrentForm);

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
      if (id === 'mdTarget2569') mdState.autoCalculatedTarget2569 = false;
      if (id === 'mdTarget2566' || id === 'mdTarget2567' || id === 'mdTarget2568') {
        mdState.autoCalculatedHistoricalTargets[id.slice('mdTarget'.length)] = false;
      }
      if (id === 'mdPerf2566' || id === 'mdPerf2567' || id === 'mdPerf2568') {
        const year = id.slice('mdPerf'.length);
        updateHistoricalTargetFromPerformance(year);
        if (year === '2567' || year === '2568') updateChallengeTargetFromPerformance();
      }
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
      const mdActions = document.getElementById('mdActionsToolbar');
      if (mdActions) mdActions.style.display = tab === 'preview' ? 'flex' : 'none';
      const mdTitleField = document.getElementById('mdDocTitleField');
      if (mdTitleField) mdTitleField.style.display = tab === 'preview' ? 'block' : 'none';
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
    updateChallengeTargetFromPerformance();
    updateMarkdownOutput();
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

  // Upload & Scan OCR
  const ocrInput = document.getElementById('ocrFileUploadInput');
  document.getElementById('ocrUploadBtn').addEventListener('click', () => {
    ocrInput.value = '';
    ocrInput.click();
  });

  document.getElementById('toggleOcrRawBtn').addEventListener('click', () => {
    const pre = document.getElementById('ocrRawPreview');
    const isHidden = pre.style.display === 'none';
    pre.style.display = isHidden ? 'block' : 'none';
    document.getElementById('toggleOcrRawBtn').textContent = isHidden ? 'ซ่อนข้อความที่สแกนได้' : 'ดูข้อความที่สแกนได้';
  });

  ocrInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleOcrFileUpload(file);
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
      const savedDoc = await window.PMQA.api('/api/markdown/docs', {
        method: 'POST',
        body: JSON.stringify({
          id: mdState.editingDocId,
          expectedUpdatedAt: mdState.editingDocId ? mdState.editingDocUpdatedAt : undefined,
          title,
          dimensionCode: document.getElementById('mdDimCode').value.trim(),
          groupName: document.getElementById('mdGrpName').value.trim(),
          content
        })
      });
      mdState.editingDocId = savedDoc.doc.id;
      mdState.editingDocUpdatedAt = savedDoc.doc.updatedAt || null;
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
      if (window.PMQA.data?.user?.role === 'editor') payload.status = 'pending_review';

      if (mdState.editingIndicatorId) {
        payload.expectedUpdatedAt = mdState.editingIndicatorUpdatedAt;
        const savedIndicator = await window.PMQA.api(`/api/indicators/${encodeURIComponent(mdState.editingIndicatorId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        mdState.editingIndicatorUpdatedAt = savedIndicator.indicator?.updatedAt || mdState.editingIndicatorUpdatedAt;
        showToast('อัปเดตข้อมูลตัวชี้วัดในฐานข้อมูลแล้ว', 'success');
      } else {
        const res = await window.PMQA.api('/api/indicators', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        mdState.editingIndicatorId = res.indicator.id;
        mdState.editingIndicatorUpdatedAt = res.indicator.updatedAt || null;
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

// ========================
// OCR & Document Auto-Fill Engine
// ========================
const loadedExternalScripts = new Set();

function loadExternalScript(src) {
  if (loadedExternalScripts.has(src)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      loadedExternalScripts.add(src);
      resolve();
    };
    script.onerror = () => reject(new Error(`ไม่สามารถโหลดไลบรารี: ${src}`));
    document.head.appendChild(script);
  });
}

function setOcrBanner(title, detail, rawText = null) {
  const banner = document.getElementById('ocrStatusBanner');
  const titleEl = document.getElementById('ocrStatusTitle');
  const detailEl = document.getElementById('ocrStatusDetail');
  const toggleBtn = document.getElementById('toggleOcrRawBtn');
  const rawPre = document.getElementById('ocrRawPreview');

  banner.style.display = 'block';
  titleEl.textContent = title;
  detailEl.textContent = detail;

  if (rawText !== null) {
    rawPre.textContent = rawText;
    toggleBtn.style.display = 'inline-flex';
  } else {
    toggleBtn.style.display = 'none';
    rawPre.style.display = 'none';
  }
}

async function runTesseractOcr(imageSource, pageLabel = '') {
  await loadExternalScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
  const worker = await window.Tesseract.createWorker('tha+eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        const pct = Math.round((m.progress || 0) * 100);
        setOcrBanner(
          `🔍 กำลัง Scan OCR ภาษาไทย/อังกฤษ${pageLabel ? ` (${pageLabel})` : ''}...`,
          `ความคืบหน้า: ${pct}%`
        );
      } else if (m.status) {
        setOcrBanner(
          `⏳ กำลังเตรียมระบบ OCR${pageLabel ? ` (${pageLabel})` : ''}...`,
          m.status
        );
      }
    }
  });
  try {
    const { data } = await worker.recognize(imageSource);
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}

async function extractTextFromPdf(file) {
  await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
  const pdfjsLib = window.pdfjsLib;
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const maxPages = Math.min(pdf.numPages, 8);
  let extracted = '';

  for (let p = 1; p <= maxPages; p++) {
    setOcrBanner(`📄 กำลังอ่านข้อความจาก PDF (หน้า ${p}/${maxPages})...`, file.name);
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const pageText = tc.items.map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join('');
    extracted += pageText + '\n';
  }

  // Fallback to Canvas + Tesseract OCR if scanned PDF
  if (extracted.replace(/\s+/g, '').length < 40) {
    let ocrText = '';
    const ocrPages = Math.min(pdf.numPages, 5);
    for (let p = 1; p <= ocrPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
      ocrText += (await runTesseractOcr(canvas, `หน้า ${p}/${ocrPages}`)) + '\n';
    }
    return ocrText;
  }

  return extracted;
}

async function extractTextFromDocx(file) {
  await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js');
  const buf = await file.arrayBuffer();
  const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
  return res.value || '';
}

function cleanFieldValue(val) {
  return String(val || '')
    .replace(/\|/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<td[^>]*\/?>/gi, '')
    .replace(/^\s*[:\-–]\s*/, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function extractFourYearsValues(blockText) {
  const result = { '2566': '', '2567': '', '2568': '', '2569': '' };
  if (!blockText) return result;
  const lines = blockText.split('\n').map((l) => l.replace(/\|/g, ' ').trim()).filter(Boolean);

  // Look for explicit year tokens and numbers following the header line
  const joined = lines.join(' ');
  const after2569 = joined.split(/2569/).slice(1).join(' ');
  if (after2569) {
    const nums = after2569.match(/(?:N\/A|[\d,]+(?:\.\d+)?)/g);
    if (nums && nums.length > 0) {
      if (nums[0]) result['2566'] = nums[0];
      if (nums[1]) result['2567'] = nums[1];
      if (nums[2]) result['2568'] = nums[2];
      if (nums[3]) result['2569'] = nums[3];
      return result;
    }
  }
  return result;
}

function parseOcrTextToForm(rawText, fileName) {
  const data = window.PMQA.data;
  const normalized = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\*\*([^*]+)\*\*/g, '$1');

  resetToBlankForm();
  let filledCount = 0;

  // 1. Detect Indicator Number
  const numMatch = normalized.match(/ตัวชี้วัดที่\s*(\d+)/);
  if (numMatch) {
    document.getElementById('mdIndNum').value = numMatch[1];
    filledCount++;
  }

  // 2. Detect Dimension (7.1 - 7.6)
  const dimMatch = normalized.match(/(?:มิติที่|มิติ)\s*[:\-]?\s*(7\.[1-6])\s*([^\n|]*)/);
  if (dimMatch && data) {
    const code = dimMatch[1];
    const dimObj = data.dimensions.find((d) => d.code === code);
    if (dimObj) {
      document.getElementById('mdDimSelect').value = dimObj.id;
      populateGroupSelector(dimObj.id);
      document.getElementById('mdDimCode').value = dimObj.code;
      document.getElementById('mdDimTitle').value = dimObj.title;
      document.getElementById('mdDimDesc').value = dimObj.description;
      document.getElementById('mdDimCriteria').value = dimObj.criteria;
    } else {
      document.getElementById('mdDimCode').value = code;
      document.getElementById('mdDimTitle').value = cleanFieldValue(dimMatch[2]);
    }
    filledCount++;
  }

  // 3. Detect Group
  const grpLineMatch = normalized.match(/(?:^|\n|\|)\s*กลุ่ม(?:ตัววัด)?\s*[:\-]?\s*([^\n|]+)/);
  if (grpLineMatch && data) {
    const grpText = cleanFieldValue(grpLineMatch[1]);
    const dimId = document.getElementById('mdDimSelect').value;
    const pool = dimId && dimId !== '__custom__'
      ? data.groups.filter((g) => g.dimensionId === dimId)
      : data.groups;

    const grpNumMatch = grpText.match(/กลุ่ม\s*(\d+)|^(\d+)\b/);
    let matchedGrp = null;
    if (grpNumMatch) {
      const gNum = grpNumMatch[1] || grpNumMatch[2];
      matchedGrp = pool.find((g) => g.code.includes(gNum));
    }
    if (!matchedGrp) {
      matchedGrp = pool.find((g) => grpText.includes(g.name.slice(0, 12)) || g.name.includes(grpText.slice(0, 12)));
    }

    if (matchedGrp) {
      document.getElementById('mdGrpSelect').value = matchedGrp.id;
      document.getElementById('mdGrpCode').value = matchedGrp.code;
      document.getElementById('mdGrpName').value = matchedGrp.name;
      document.getElementById('mdGrpRule').value = matchedGrp.rule;
      document.getElementById('mdGrpMandatory').checked = Boolean(matchedGrp.isMandatory);
    } else {
      document.getElementById('mdGrpName').value = grpText.replace(/\*+/g, '').trim();
      document.getElementById('mdGrpMandatory').checked = grpText.includes('*');
    }
    filledCount++;
  }

  // 4. Section-based extraction for the 11 fields
  const markers = [
    { key: 'indName', re: /(?:^|\n|\|)\s*ชื่อตัวชี้วัด\s*[:|]/ },
    { key: 'definition', re: /(?:^|\n|\|)\s*คำนิยาม\s*[:|]/ },
    { key: 'objective', re: /(?:^|\n|\|)\s*วัตถุประสงค์\s*[:|]/ },
    { key: 'collectionMethod', re: /(?:^|\n|\|)\s*วิธีการเก็บข้อมูล\s*[:|]/ },
    { key: 'dataSource', re: /(?:^|\n|\|)\s*แหล่งข้อมูล\s*[:|]/ },
    { key: 'coordinator', re: /(?:^|\n|\|)\s*ผู้ประสานงานตัวชี้วัด\s*[:|]/ },
    { key: 'unit', re: /(?:^|\n|\|)\s*หน่วยวัด\s*[:|]/ },
    { key: 'targets', re: /(?:^|\n|\|)\s*เกณฑ์เป้าหมายแต่ละปี\s*[:|]/ },
    { key: 'formula', re: /(?:^|\n|\|)\s*สูตรการคำนวณ(?:ตัวชี้วัด)?\s*[:|]/ },
    { key: 'performance', re: /(?:^|\n|\|)\s*ผลการดำเนินงาน\s*[:|]/ },
    { key: 'score', re: /(?:^|\n|\|)\s*ผลคะแนน\s*PMQA[^:\n|]*[:|]/ }
  ];

  const foundPositions = [];
  markers.forEach((m) => {
    const match = m.re.exec(normalized);
    if (match) {
      foundPositions.push({
        key: m.key,
        start: match.index + match[0].length,
        labelStart: match.index
      });
    }
  });
  foundPositions.sort((a, b) => a.labelStart - b.labelStart);

  const sections = {};
  for (let i = 0; i < foundPositions.length; i++) {
    const cur = foundPositions[i];
    const nextStart = i + 1 < foundPositions.length ? foundPositions[i + 1].labelStart : normalized.length;
    sections[cur.key] = normalized.slice(cur.start, nextStart).trim();
  }

  if (sections.indName) {
    const rawName = cleanFieldValue(sections.indName).split('\n')[0];
    document.getElementById('mdIndName').value = rawName.replace(/\*+/g, '').trim();
    if (sections.indName.includes('**')) {
      document.getElementById('mdMandatoryLevel').value = 'system';
    } else if (sections.indName.includes('*')) {
      document.getElementById('mdMandatoryLevel').value = 'group';
    }
    filledCount++;
  }

  const simpleMap = [
    ['definition', 'mdDefinition'],
    ['objective', 'mdObjective'],
    ['collectionMethod', 'mdCollectionMethod'],
    ['dataSource', 'mdDataSource'],
    ['unit', 'mdUnit'],
    ['formula', 'mdFormula']
  ];
  simpleMap.forEach(([secKey, elId]) => {
    if (sections[secKey]) {
      const cleaned = cleanFieldValue(sections[secKey]);
      if (cleaned) {
        document.getElementById(elId).value = cleaned;
        filledCount++;
      }
    }
  });

  if (sections.coordinator) {
    const cText = cleanFieldValue(sections.coordinator);
    const nameM = cText.match(/ชื่อ-นามสกุล\s*[:\-]?\s*([^\n]+?)(?=\s+หน่วยงาน|\n|$)/);
    const agencyM = cText.match(/หน่วยงาน\s*[:\-]?\s*([^\n]+?)(?=\s+เบอร์โทร|\s+โทร|\n|$)/);
    const phoneM = cText.match(/(?:เบอร์โทร|โทร)\s*[:\-]?\s*([^\n]+?)(?=\s+ตำแหน่ง|\n|$)/);
    const posM = cText.match(/ตำแหน่ง\s*[:\-]?\s*([^\n]+)/);

    mdState.coordinators = [{
      name: nameM ? nameM[1].trim() : '',
      agency: agencyM ? agencyM[1].trim() : cText,
      phone: phoneM ? phoneM[1].trim() : '',
      position: posM ? posM[1].trim() : ''
    }];
    renderCoordinatorRows();

    const abbrMatch = cText.match(/\(([ก-ฮ]{2,5}\.)\)/);
    if (abbrMatch) {
      document.getElementById('mdAgencyCode').value = abbrMatch[1];
    }
    filledCount++;
  }

  if (sections.targets) {
    const tVals = extractFourYearsValues(sections.targets);
    document.getElementById('mdTarget2566').value = tVals['2566'];
    document.getElementById('mdTarget2567').value = tVals['2567'];
    document.getElementById('mdTarget2568').value = tVals['2568'];
    document.getElementById('mdTarget2569').value = tVals['2569'];
    if (Object.values(tVals).some(Boolean)) filledCount++;
  }

  if (sections.performance) {
    const pVals = extractFourYearsValues(sections.performance);
    document.getElementById('mdPerf2566').value = pVals['2566'];
    document.getElementById('mdPerf2567').value = pVals['2567'];
    document.getElementById('mdPerf2568').value = pVals['2568'];
    document.getElementById('mdPerf2569').value = pVals['2569'];
    syncHistoricalTargetsFromPerformance(true);
    updateChallengeTargetFromPerformance();
    if (Object.values(pVals).some(Boolean)) filledCount++;
  }

  if (sections.score) {
    const scM = sections.score.match(/(\d{1,3})\s*คะแนน/);
    if (scM) {
      document.getElementById('mdScore69').value = scM[1];
      updateScoreTierBadge();
      filledCount++;
    }
  }

  document.getElementById('mdDocTitle').value = fileName.replace(/\.[^.]+$/, '');
  document.getElementById('mdFormModeBadge').textContent = `นำเข้าจาก OCR (${filledCount} ส่วน)`;
  document.getElementById('mdFormModeBadge').className = 'badge badge-emerald';

  // If file is Markdown and few form labels matched, keep raw markdown intact
  if (fileName.toLowerCase().endsWith('.md') && filledCount < 2) {
    mdState.rawDirty = true;
    document.getElementById('mdRawInput').value = rawText;
    document.getElementById('mdPreviewPane').innerHTML = renderMarkdownToHtml(rawText);
  } else {
    updateMarkdownOutput(true);
  }

  return filledCount;
}

async function handleOcrFileUpload(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  try {
    setOcrBanner(`⏳ กำลังประมวลผลไฟล์ "${file.name}"...`, 'กรุณารอสักครู่');
    let text = '';

    if (['md', 'txt', 'csv'].includes(ext)) {
      text = await file.text();
    } else if (ext === 'pdf') {
      text = await extractTextFromPdf(file);
    } else if (ext === 'docx') {
      setOcrBanner('📄 กำลังอ่านเอกสาร Word (.docx)...', file.name);
      text = await extractTextFromDocx(file);
    } else if (['png', 'jpg', 'jpeg', 'webp', 'bmp'].includes(ext)) {
      text = await runTesseractOcr(file, 'รูปภาพ');
    } else {
      throw new Error('รองรับเฉพาะไฟล์รูปภาพ (.png, .jpg, .webp), PDF, Word (.docx), .md และ .txt');
    }

    if (!text.trim()) {
      setOcrBanner('⚠️ ไม่พบข้อความในไฟล์ที่อัปโหลด', 'กรุณาลองใช้ไฟล์ที่คมชัดขึ้น หรือไฟล์ PDF/Word/Markdown', '');
      showToast('ไม่พบข้อความจากไฟล์นี้', 'warning');
      return;
    }

    const filledCount = parseOcrTextToForm(text, file.name);
    setOcrBanner(
      `✅ Scan OCR และกรอกข้อมูลลงฟอร์มสำเร็จ (${filledCount} องค์ประกอบ)`,
      `ไฟล์: ${file.name} • ตรวจสอบและแก้ไขรายละเอียดในฟอร์มด้านซ้ายหรือโค้ด Markdown ด้านขวาได้ทันที`,
      text
    );
    showToast(`Scan OCR สำเร็จ! กรอกข้อมูลอัตโนมัติ ${filledCount} ส่วน`, 'success');
  } catch (err) {
    setOcrBanner('❌ เกิดข้อผิดพลาดในการสแกนไฟล์', err.message || 'ไม่สามารถอ่านไฟล์ได้');
    showToast(err.message || 'Scan OCR ไม่สำเร็จ', 'error');
  }
}
