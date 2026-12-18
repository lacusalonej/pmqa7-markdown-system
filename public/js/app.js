window.PMQA = {
  liveClientId: (window.crypto && typeof window.crypto.randomUUID === 'function')
    ? window.crypto.randomUUID()
    : 'pmqa-' + Date.now() + '-' + Math.random().toString(36).slice(2),
  data: null,
  currentView: 'home',
  notifFilter: 'all',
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
        return '<span class="badge badge-emerald">✓ อนุมัติแล้ว</span>';
      case 'needs_revision':
        return '<span class="badge badge-rose">⚠ ต้องปรับปรุง</span>';
      case 'pending_review':
        return '<span class="badge badge-amber">⏳ รอตรวจสอบ</span>';
      default:
        return '<span class="badge badge-gray">ฉบับร่าง</span>';
    }
  }
};

function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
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
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });
  if (viewName === 'admin' && typeof renderAdminView === 'function') {
    renderAdminView();
  }
  if (viewName === 'markdown' && typeof renderRiskAiView === 'function') {
    renderRiskAiView();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function applyFontSize(size) {
  const px = Number(size) || 17;
  document.documentElement.style.setProperty('--base-font-size', `${px}px`);
  localStorage.setItem('pmqa_font_size', String(px));
  document.querySelectorAll('.font-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.font) === px);
  });
}

async function refreshBootstrap() {
  const data = await window.PMQA.api('/api/bootstrap');
  window.PMQA.data = data;
  if (data.user) connectLiveEvents();
  else disconnectLiveEvents();
  renderAll();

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
  renderAuthHeader();
  renderNotifications();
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

  // Hide the homepage shortcut that opens the Markdown editor for Editor accounts.
  document.querySelectorAll('button[onclick]').forEach((button) => {
    const action = button.getAttribute('onclick') || '';
    if (action.includes("switchView('markdown')")) button.hidden = !canAccessAdminViews;
  });

  if (!canAccessAdminViews && ['markdown', 'admin'].includes(window.PMQA.currentView)) {
    switchView('home');
  }
}

function renderAuthHeader() {
  const slot = document.getElementById('authHeaderSlot');
  const user = window.PMQA.data?.user;
  const adminTab = document.getElementById('adminNavTab');
  applyRoleNavigation();
  if (!user) {
    slot.innerHTML = `
      <button type="button" class="btn btn-gold btn-sm" id="openLoginModalBtn">
        🔐 เข้าสู่ระบบ
      </button>
    `;
    document.getElementById('openLoginModalBtn').addEventListener('click', () => openModal('loginModal'));
    if (adminTab) adminTab.innerHTML = '<span>🛡️ ระบบ Admin หลังบ้าน</span>';
    return;
  }

  const roleLabels = {
    admin: 'ผู้ดูแลระบบ (Admin)',
    editor: 'ผู้ประสานงาน (Editor)'
  };
  slot.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;background:rgba(255,255,255,0.12);padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);">
      <div style="text-align:right;line-height:1.25;">
        <div style="font-size:0.88rem;font-weight:700;">${window.PMQA.escapeHtml(user.fullName)}</div>
        <div style="font-size:0.76rem;color:#fde68a;">${roleLabels[user.role] || user.role}</div>
      </div>
      <button type="button" class="btn btn-sm btn-ghost-light" id="logoutBtn">ออกจากระบบ</button>
    </div>
  `;
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await window.PMQA.api('/api/auth/logout', { method: 'POST' });
    showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
    await refreshBootstrap();
  });
}

function renderNotifications() {
  const notifications = window.PMQA.data?.notifications || [];
  const user = window.PMQA.data?.user;
  const unreadCount = user
    ? notifications.filter((n) => !n.isRead).length
    : notifications.length;

  const badge = document.getElementById('notifCountBadge');
  badge.textContent = String(unreadCount);
  badge.classList.toggle('hidden', unreadCount === 0);

  const listEl = document.getElementById('notifList');
  const filtered = window.PMQA.notifFilter === 'unread' && user
    ? notifications.filter((n) => !n.isRead)
    : notifications;

  if (!filtered.length) {
    listEl.innerHTML = '<div style="text-align:center;padding:30px;color:var(--text-muted);">ไม่มีรายการแจ้งเตือน</div>';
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

function buildExampleSheetHtml(ind, dim, grp) {
  const esc = window.PMQA.escapeHtml;
  const tier = window.PMQA.getScoreTier(ind.score69);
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
      <div>
        <span class="badge badge-navy" style="margin-bottom:8px;">ฐานข้อมูลตัวชี้วัด หมวด 7 • ตัวชี้วัดที่ ${esc(ind.number)}</span>
        <h4 style="margin:0;font-size:1.22rem;color:var(--navy-900);">${esc(ind.name)}</h4>
        <div style="margin-top:6px;color:var(--text-muted);font-size:0.94rem;">
          สำนักงานปลัดกระทรวงการคลัง ประจำปีงบประมาณ 2569
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <span class="badge ${tier.cls}">${tier.label}</span>
        <button type="button" class="btn btn-sm btn-primary" onclick="downloadIndicatorFormXlsx('${esc(ind.id)}')">
          ✏️ แก้ไขในฟอร์ม Markdown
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
        <td><span class="badge badge-navy">${esc(ind.agencyCode || '-')}</span></td>
      </tr>
    </table>
  `;
}

function renderHomeView() {
  const { fieldDefinitions, dimensions, groups } = window.PMQA.data;
  const indicators = window.PMQA.data.homeIndicators || window.PMQA.data.indicators || [];
  const authorizedIndicators = window.PMQA.data.indicators || [];
  const esc = window.PMQA.escapeHtml;
  const sortedIndicators = [...indicators].sort((a, b) => Number(a.number) - Number(b.number));
  const agencyCount = new Set(
    indicators.map((i) => String(i.agencyCode || '').trim())
      .filter((agency) => agency && agency !== 'ตัวชี้วัดบังคับในระบบ')
  ).size;

  document.getElementById('navIndicatorCount').textContent = String(indicators.length);
  document.getElementById('heroStatsGrid').innerHTML = `
    <div class="stat-box">
      <div class="stat-num">${indicators.length} ตัวชี้วัด</div>
      <div class="stat-label">ฐานข้อมูลตัวชี้วัด ปีงบประมาณ 2569</div>
    </div>
    <div class="stat-box">
      <div class="stat-num">${dimensions.length} มิติ</div>
      <div class="stat-label">มิติ 7.1 – 7.6</div>
    </div>
    <div class="stat-box">
      <div class="stat-num">${groups.length} กลุ่ม</div>
      <div class="stat-label">กลุ่มตัวชี้วัดทั้งหมด</div>
    </div>
    <div class="stat-box">
      <div class="stat-num">${agencyCount} หน่วยงาน</div>
      <div class="stat-label">หน่วยงานรับผิดชอบ</div>
    </div>
  `;

  // Page 2: 11 Field Definitions
  document.getElementById('fieldDefinitionsContainer').innerHTML = fieldDefinitions.map((f) => `
    <article class="field-guide-card">
      <div class="field-guide-top">
        <span class="field-num">${esc(f.order)}</span>
        <span class="field-cat-tag">${esc(f.category)}</span>
      </div>
      <h4 class="field-guide-title">${esc(f.title)}</h4>
      <p class="field-guide-desc">${esc(f.description)}</p>
    </article>
  `).join('');

  // Group indicators by their recorded 2569 score.
  const scoreBands = [
    {
      key: 'zero',
      title: '0 คะแนน',
      description: 'ตัวชี้วัดที่มีผลคะแนนเป็นศูนย์',
      items: sortedIndicators.filter((i) => Number(i.score69) === 0)
    },
    {
      key: 'mid',
      title: '100–400 คะแนน',
      description: 'ตัวชี้วัดที่มีคะแนนตั้งแต่ 100 ถึง 400 คะแนน',
      items: sortedIndicators.filter((i) => Number(i.score69) >= 100 && Number(i.score69) <= 400)
    },
    {
      key: 'max',
      title: '500 คะแนน',
      description: 'ตัวชี้วัดที่ได้คะแนนเต็ม',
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
          <div class="home-score-indicator">
            <span class="home-score-indicator-number">${esc(ind.number)}</span>
            <span class="home-score-indicator-name">${esc(ind.name)}</span>
            <span class="home-score-indicator-meta">มิติ ${esc(dim?.code || '-')} · ${esc(grp?.code || '')}</span>
            <span class="badge badge-gray home-score-indicator-value">${esc(ind.score69)} คะแนน</span>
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

  // Render all 30 indicators as stacked strips, sorted by indicator number.
  const homeAllIndicatorsContainer = document.getElementById('homeAllIndicatorsContainer');
  if (homeAllIndicatorsContainer) {
    homeAllIndicatorsContainer.innerHTML = sortedIndicators.map((ind) => {
      const dim = dimensions.find((d) => d.id === ind.dimensionId);
      const grp = groups.find((g) => g.id === ind.groupId);
      const tier = window.PMQA.getScoreTier(ind.score69);
      const target2569 = String(ind.targets?.['2569'] ?? '').trim();
      const performance2569 = String(ind.performance?.['2569'] ?? '').trim();
      const year69Details = [
        target2569 ? `เป้าหมาย 2569: ${esc(target2569)}` : '',
        performance2569 ? `ผลการดำเนินงาน 2569: ${esc(performance2569)}` : ''
      ].filter(Boolean).join(' · ');

      return `
        <article class="home-indicator-strip">
          <div class="home-indicator-number">${esc(ind.number)}</div>
          <div class="home-indicator-content">
            <div class="home-indicator-name">${esc(ind.name)}</div>
            <div class="home-indicator-meta">
              <span>มิติ ${esc(dim?.code || '-')} ${esc(dim?.shortTitle || dim?.title || '')}</span>
              <span>กลุ่ม ${esc(grp?.code || '-')} ${esc(grp?.name || '')}</span>
              <span>หน่วยงาน ${esc(ind.agencyCode || '-')}</span>
              ${year69Details ? `<span>${year69Details}</span>` : ''}
            </div>
          </div>
          <div class="home-indicator-score">
            <span class="badge ${esc(tier.cls)}">${esc(ind.score69)} คะแนน</span>
          </div>
        </article>
      `;
    }).join('');
  }

  // Page 2: Keep the featured example on its original page.
  const ex7 = authorizedIndicators.find((i) => i.isExampleFeatured) || authorizedIndicators.find((i) => i.number === 7) || authorizedIndicators[0];
  const featuredExamplePage2Container = document.getElementById('featuredExamplePage3');
  if (ex7 && featuredExamplePage2Container) {
    const dim = dimensions.find((d) => d.id === ex7.dimensionId);
    const grp = groups.find((g) => g.id === ex7.groupId);
    featuredExamplePage2Container.innerHTML = buildExampleSheetHtml(ex7, dim, grp);
  }

  // Dimensions Overview
  document.getElementById('dimensionsOverviewContainer').innerHTML = dimensions.map((dim) => {
    const dimGroups = groups.filter((g) => g.dimensionId === dim.id);
    const dimIndCount = indicators.filter((i) => i.dimensionId === dim.id).length;
    return `
      <div class="dim-card">
        <div class="dim-card-head">
          <span class="dim-code-badge">มิติ ${esc(dim.code)}</span>
          <span class="badge badge-navy">${dimGroups.length} กลุ่ม | ${dimIndCount} / ${esc(dim.requiredTotal)} ตัวชี้วัด</span>
        </div>
        <h4 style="margin:0;color:var(--navy-900);font-size:1.08rem;">${esc(dim.title)}</h4>
        <p style="margin:0;color:var(--text-muted);font-size:0.93rem;">${esc(dim.description)}</p>
        <div style="background:var(--gold-100);border-left:4px solid var(--gold-500);padding:10px 12px;border-radius:8px;font-size:0.9rem;">
          <strong>เกณฑ์ประจำมิติ:</strong> ${esc(dim.criteria)}
        </div>
        <div class="dim-groups-list">
          ${dimGroups.map((g) => `
            <div class="dim-group-pill">
              <strong>${esc(g.code)} ${esc(g.name)}</strong>
              ${g.isMandatory ? '<span class="badge badge-amber" style="margin-left:6px;">* กลุ่มบังคับ</span>' : ''}
              <div style="font-size:0.84rem;color:var(--text-muted);margin-top:2px;">${esc(g.rule)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');
}

window.PMQA.bookmarkDimFilter = 'all';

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

function jumpToBookmarkGroup(dimId, groupId) {
  if (window.PMQA.bookmarkDimFilter !== 'all' && window.PMQA.bookmarkDimFilter !== dimId) {
    window.PMQA.bookmarkDimFilter = dimId;
    renderBookmarkTablesSection();
  }
  setTimeout(() => scrollToBookmarkId(`bm-group-${groupId}`), 40);
}

function setBookmarkDimFilter(dimId) {
  window.PMQA.bookmarkDimFilter = dimId;
  renderBookmarkTablesSection();
}

function buildDimensionRuleTableHtml(dim) {
  const esc = window.PMQA.escapeHtml;
  if (dim.code === '7.2') {
    return `
      <div class="card" style="margin-bottom:16px;">
        <h4 style="margin:0 0 10px;color:var(--navy-900);">เกณฑ์ตัวชี้วัดในมิติ 7.2 (ต้องนำเสนอตัววัดบังคับ 2 ตัวชี้วัด)</h4>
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
              <tr>
                <td><strong>ตัววัดที่ 1</strong></td>
                <td>ทุกหน่วยงานจำเป็นต้องนำเสนอตัววัดบังคับตัวนี้</td>
                <td>ร้อยละความพึงพอใจของผู้ใช้บริการและผู้มีส่วนได้ส่วนเสียต่อหน่วยงาน</td>
                <td>ความพึงพอใจของลูกค้ากลุ่มหลัก</td>
              </tr>
              <tr>
                <td><strong>ตัววัดที่ 2</strong></td>
                <td>กรณีเป็นกรม/หน่วยงานบริการ</td>
                <td>ร้อยละของการให้บริการที่ปรับสู่ดิจิทัลเต็มรูปแบบ</td>
                <td>นวัตกรรมการปรับปรุงการบริการ</td>
              </tr>
              <tr>
                <td><strong>ตัววัดที่ 2</strong></td>
                <td>กรณีเป็นกรม/หน่วยงานนโยบาย</td>
                <td>ร้อยละความสำเร็จของโครงการ/กิจกรรมที่เกิดขึ้นจากความร่วมมือ</td>
                <td>เครือข่ายความร่วมมือ</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="form-hint" style="margin-top:10px;">ตัวชี้วัดในกลุ่มอื่น ๆ กลุ่มละไม่เกิน 2 ตัวชี้วัด • รวมทั้งมิติต้องมี 5 ตัวชี้วัด</div>
      </div>
    `;
  }

  if (dim.code === '7.6') {
    return `
      <div class="card" style="margin-bottom:16px;">
        <h4 style="margin:0 0 10px;color:var(--navy-900);">เกณฑ์ตัวชี้วัดในมิติ 7.6 (ต้องนำเสนอตัววัดบังคับ จำนวน 3 ตัววัด)</h4>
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
              <tr>
                <td><strong>ตัววัดที่ 1</strong></td>
                <td>ระดับความพร้อมรัฐบาลดิจิทัลหน่วยงานภาครัฐ</td>
                <td>นวัตกรรมการปรับปรุงกระบวนการ</td>
                <td>ดำเนินการสำรวจโดย สพร.</td>
              </tr>
              <tr>
                <td><strong>ตัววัดที่ 2</strong></td>
                <td>ร้อยละของชุดข้อมูลดิจิทัลที่เปิดเผยต่อสาธารณะ (Open Data)</td>
                <td>กลุ่มประสิทธิภาพของกระบวนการ</td>
                <td>-</td>
              </tr>
              <tr>
                <td><strong>ตัววัดที่ 3</strong></td>
                <td>ร้อยละของฐานข้อมูลที่ได้รับการพัฒนาในรูปแบบ Digitized</td>
                <td>กลุ่มประสิทธิภาพของกระบวนการ</td>
                <td>-</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="form-hint" style="margin-top:10px;">ตัวชี้วัดในแต่ละกลุ่ม กลุ่มละ 1–2 ตัววัด • รวมทั้งมิติต้องมี 5 ตัวชี้วัด</div>
      </div>
    `;
  }

  return `
    <div class="card" style="margin-bottom:16px;background:var(--gold-100);border-color:#f5d68a;">
      <strong style="color:var(--navy-900);">เกณฑ์ตัวชี้วัดในมิติ ${esc(dim.code)}:</strong>
      <div style="margin-top:4px;">${esc(dim.criteria)}</div>
      ${dim.mandatoryNote ? `<div class="form-hint" style="margin-top:6px;">หมายเหตุ: ${esc(dim.mandatoryNote)}</div>` : ''}
    </div>
  `;
}

function buildProposedIndicatorsTableHtml(dim, dimIndicators, groups) {
  const esc = window.PMQA.escapeHtml;
  const renderIndicatorRow = (ind) => {
    const grp = groups.find((g) => g.id === ind.groupId);
    const tier = window.PMQA.getScoreTier(ind.score69);
    const ruleText = ind.mandatoryLevel === 'system'
      ? 'ตัวชี้วัดบังคับ (ห้ามเปลี่ยน)'
      : (grp?.rule || 'เลือกได้ไม่เกิน 2 ตัวชี้วัด');
    return `
      <tr>
        <td><strong>${esc(ind.number)}</strong></td>
        <td>
          <a href="#bm-ind-${esc(ind.id)}" onclick="event.preventDefault();scrollToBookmarkId('bm-ind-${esc(ind.id)}');" style="font-weight:700;color:var(--navy-800);text-decoration:underline;">
            ${esc(ind.name)}
          </a>
        </td>
        <td>
          <div style="font-weight:600;">${esc(grp ? `${grp.code} ${grp.name}` : '-')}</div>
          <div class="form-hint">${esc(ruleText)}</div>
        </td>
        <td style="color:var(--text-muted);">${esc(ind.inspectorComment || '-')}</td>
        <td>
          <div style="margin-bottom:6px;"><span class="badge ${tier.cls}">${tier.label}</span></div>
          <div style="font-size:0.88rem;">${esc(ind.secretaryNote || '-')}</div>
        </td>
        <td><span class="badge badge-gray">${esc(ind.agencyCode || '-')}</span></td>
      </tr>
    `;
  };

  const dimensionGroups = groups.filter((g) => g.dimensionId === dim.id);
  const groupedRowsHtml = dimensionGroups.map((grp) => {
    const groupIndicators = dimIndicators.filter((ind) => ind.groupId === grp.id);
    const indicatorRows = groupIndicators.map(renderIndicatorRow).join('');
    return `
      <tr id="bm-group-${esc(grp.id)}" class="grp-row">
        <td colspan="6">
          <strong>${esc(grp.code)} ${esc(grp.name)}</strong>
          ${grp.isMandatory ? '<span class="badge badge-amber" style="margin-left:6px;">* กลุ่มบังคับ</span>' : ''}
          <div class="form-hint">${esc(grp.rule || '')}</div>
        </td>
      </tr>
      ${indicatorRows || '<tr><td colspan="6" class="form-hint">ยังไม่มีตัวชี้วัดที่เชื่อมโยงกับกลุ่มนี้ในฐานข้อมูล</td></tr>'}
    `;
  }).join('');

  const unmatchedRows = dimIndicators
    .filter((ind) => !dimensionGroups.some((grp) => grp.id === ind.groupId))
    .map(renderIndicatorRow)
    .join('');

  return `
    <div class="card" style="margin-bottom:18px;">
      <h4 style="margin:0 0 10px;color:var(--navy-900);">ตัวชี้วัดมิติ ${esc(dim.code)} ที่นำเสนอในปีงบประมาณ 2569 (ครบทุกองค์ประกอบ)</h4>
      <div class="table-wrap">
        <table class="summary-table">
          <thead>
            <tr>
              <th style="width:68px;">ลำดับ</th>
              <th style="min-width:230px;">ตัวชี้วัด</th>
              <th style="min-width:170px;">กลุ่ม &amp; เกณฑ์</th>
              <th style="min-width:200px;">ความเห็นจากผู้ตรวจ</th>
              <th style="min-width:220px;">ผลคะแนนปี 69 (500 คะแนน) และข้อเสนอแนะจากฝ่ายเลขาฯ</th>
              <th style="width:140px;">หน่วยงานรับผิดชอบ</th>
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
  const { dimensions, groups, indicators } = window.PMQA.data;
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
        <strong style="color:var(--navy-900);font-size:1.05rem;">🔖 สารบัญ Bookmark มิติ 7.1 – 7.6 และกลุ่มตัวชี้วัด</strong>
        <span class="badge badge-navy">${groups.length} กลุ่ม • คลิกเพื่อข้ามไปยังกลุ่มในตาราง</span>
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
      <div style="margin-top:14px;font-size:0.9rem;color:var(--text-muted);font-weight:700;">กลุ่มตัวชี้วัดแยกตามมิติ:</div>
      <div class="bookmark-indicator-groups">
        ${visibleDims.map((dim) => {
          const dimGroups = groups.filter((grp) => grp.dimensionId === dim.id);
          const groupLinks = dimGroups.map((grp) => `
            <button type="button" class="bookmark-indicator-chip" title="${esc(grp.code)} ${esc(grp.name)}" onclick="jumpToBookmarkGroup('${esc(dim.id)}', '${esc(grp.id)}')">
              <span class="bookmark-indicator-number">${esc(grp.code)}</span>
              <span class="bookmark-indicator-name">${esc(grp.name)}</span>
            </button>
          `).join("");
          return `
            <section class="bookmark-indicator-group" aria-label="กลุ่มตัวชี้วัดในมิติ ${esc(dim.code)}">
              <div class="bookmark-indicator-group-title">
                <strong>มิติ ${esc(dim.code)} ${esc(dim.shortTitle || dim.title)}</strong>
                <span class="badge badge-gray">${dimGroups.length} กลุ่ม</span>
              </div>
              <div class="bookmark-indicator-items">${groupLinks || '<span class="form-hint">ยังไม่มีกลุ่มตัวชี้วัดในมิตินี้</span>'}</div>
            </section>
          `;
        }).join("")}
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
              🏛️ กลับด้านบน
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
  const { dimensions, groups, indicators } = window.PMQA.data;
  const esc = window.PMQA.escapeHtml;

  renderBookmarkTablesSection();

  const dimSelect = document.getElementById('filterDimension');
  const currentDim = dimSelect.value || 'all';
  dimSelect.innerHTML = '<option value="all">ทุกมิติ (7.1 – 7.6)</option>' +
    dimensions.map((d) => `<option value="${esc(d.id)}">มิติ ${esc(d.code)} ${esc(d.shortTitle || d.title)}</option>`).join('');
  dimSelect.value = currentDim;

  const agencySelect = document.getElementById('filterAgency');
  const currentAgency = agencySelect.value || 'all';
  const agencies = Array.from(new Set(indicators.map((i) => i.agencyCode).filter(Boolean)));
  agencySelect.innerHTML = '<option value="all">ทุกหน่วยงานรับผิดชอบ</option>' +
    agencies.map((a) => `<option value="${esc(a)}">${esc(a)}</option>`).join('');
  agencySelect.value = currentAgency;

  renderSummaryTable();
}

function renderSummaryTable() {
  const { dimensions, groups, indicators } = window.PMQA.data;
  const esc = window.PMQA.escapeHtml;
  const q = (document.getElementById('filterSearch').value || '').trim().toLowerCase();
  const dimFilter = document.getElementById('filterDimension').value;
  const agencyFilter = document.getElementById('filterAgency').value;
  const scoreFilter = document.getElementById('filterScore').value;

  const filtered = indicators.filter((ind) => {
    if (dimFilter !== 'all' && ind.dimensionId !== dimFilter) return false;
    if (agencyFilter !== 'all' && ind.agencyCode !== agencyFilter) return false;
    if (scoreFilter === '500' && ind.score69 !== 500) return false;
    if (scoreFilter === '400' && ind.score69 !== 400) return false;
    if (scoreFilter === '300' && ind.score69 !== 300) return false;
    if (scoreFilter === 'low' && ind.score69 >= 300) return false;
    if (q) {
      const hay = `${ind.number} ${ind.name} ${ind.inspectorComment} ${ind.secretaryNote} ${ind.agencyCode}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const tbody = document.getElementById('summaryTableBody');
  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-muted);">ไม่พบตัวชี้วัดที่ตรงตามเงื่อนไข</td></tr>';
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
      html += `<tr class="grp-row"><td colspan="6">${esc(grp.code)} ${esc(grp.name)} ${grp.isMandatory ? '⭐ (กลุ่มบังคับ *)' : ''}</td></tr>`;
      grpItems.forEach((ind) => {
        html += renderIndicatorRow(ind);
      });
    });

    // Any unmatched group
    dimItems.filter((i) => !knownGroupIds.has(i.groupId)).forEach((ind) => {
      html += renderIndicatorRow(ind);
    });
  });

  tbody.innerHTML = html;
}

function renderIndicatorRow(ind) {
  const esc = window.PMQA.escapeHtml;
  const tier = window.PMQA.getScoreTier(ind.score69);
  const star = ind.mandatoryLevel === 'system' ? ' <span class="badge badge-navy">** บังคับ</span>' : ind.mandatoryLevel === 'group' ? ' <span class="badge badge-amber">* กลุ่มบังคับ</span>' : '';
  return `
    <tr class="data-row">
      <td><strong>${esc(ind.number)}</strong></td>
      <td>
        <div style="font-weight:700;color:var(--navy-900);">${esc(ind.name)}</div>
        <div style="margin-top:4px;">${star}</div>
      </td>
      <td style="color:var(--text-muted);">${esc(ind.inspectorComment || '-')}</td>
      <td>
        <div style="margin-bottom:6px;"><span class="badge ${tier.cls}">${tier.label}</span></div>
        <div style="font-size:0.9rem;">${esc(ind.secretaryNote || '-')}</div>
      </td>
      <td><span class="badge badge-gray">${esc(ind.agencyCode || '-')}</span></td>
      <td>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button type="button" class="btn btn-sm btn-outline" onclick="openIndicatorDetail('${esc(ind.id)}')">👁️ ดูรายละเอียด</button>
          <button type="button" class="btn btn-sm btn-primary" onclick="downloadIndicatorFormXlsx('${esc(ind.id)}')">⬇️ ดาวน์โหลดฟอร์ม</button>
        </div>
      </td>
    </tr>
  `;
}

function openIndicatorDetail(indId) {
  const { indicators, dimensions, groups } = window.PMQA.data;
  const ind = indicators.find((i) => i.id === indId);
  if (!ind) return;
  const dim = dimensions.find((d) => d.id === ind.dimensionId);
  const grp = groups.find((g) => g.id === ind.groupId);
  document.getElementById('indModalTitle').textContent = `รายละเอียดตัวชี้วัดที่ ${ind.number}`;
  document.getElementById('indModalBody').innerHTML = buildExampleSheetHtml(ind, dim, grp);
  openModal('indicatorModal');
}

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
  const savedFont = localStorage.getItem('pmqa_font_size') || '17';
  applyFontSize(savedFont);

  document.querySelectorAll('.font-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyFontSize(btn.dataset.font));
  });

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Close modal buttons
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });
  });

  // Notification Drawer
  const drawer = document.getElementById('notifDrawer');
  document.getElementById('notifBellBtn').addEventListener('click', () => {
    drawer.classList.toggle('open');
  });
  document.getElementById('closeNotifDrawer').addEventListener('click', () => {
    drawer.classList.remove('open');
  });
  document.querySelectorAll('[data-notif-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.PMQA.notifFilter = btn.dataset.notifFilter;
      document.querySelectorAll('[data-notif-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderNotifications();
    });
  });
  document.getElementById('markAllReadBtn').addEventListener('click', async () => {
    if (!window.PMQA.data?.user) {
      openModal('loginModal');
      showToast('กรุณาเข้าสู่ระบบเพื่อบันทึกสถานะการอ่านแจ้งเตือน', 'warning');
      return;
    }
    await window.PMQA.api('/api/notifications/read-all', { method: 'POST' });
    showToast('ทำเครื่องหมายอ่านทั้งหมดแล้ว', 'success');
    await refreshBootstrap();
  });

  // Quick login buttons for the public Staging demo accounts.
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

  // Login submit
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginErrorMsg');
    errEl.style.display = 'none';
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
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
    }
  });

  // Filters on View 3
  ['filterSearch', 'filterDimension', 'filterAgency', 'filterScore'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(id === 'filterSearch' ? 'input' : 'change', renderSummaryTable);
  });

  const loadExample7ToFormBtn = document.getElementById('loadExample7ToFormBtn');
  if (loadExample7ToFormBtn) {
    loadExample7ToFormBtn.addEventListener('click', () => {
      const ex7 = window.PMQA.data?.indicators.find((i) => i.number === 7);
      if (ex7) downloadIndicatorFormXlsx(ex7.id);
    });
  }

  document.getElementById('jumpExample7Btn').addEventListener('click', () => {
    document.getElementById('featuredExamplePage3').scrollIntoView({ behavior: 'smooth' });
  });

  try {
    await refreshBootstrap();
  } catch (err) {
    showToast(`ไม่สามารถโหลดข้อมูลจากเซิร์ฟเวอร์: ${err.message}`, 'error');
  }
});
