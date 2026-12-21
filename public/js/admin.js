let adminState = {
  users: [],
  logs: [],
  snapshots: [],
  currentPane: 'dashboard'
};
let adminReviewExpectedUpdatedAt = null;

async function renderAdminView() {
  const user = window.PMQA.data?.user;
  const gate = document.getElementById('adminAccessGate');
  const workspace = document.getElementById('adminWorkspace');

  if (!user) {
    workspace.style.display = 'none';
    gate.innerHTML = `
      <div class="card" style="max-width:560px;margin:40px auto;">
        <div class="empty-state" style="border:none;background:transparent;padding:20px;">
          <div class="empty-state-icon">${window.PMQA.icons.lock}</div>
          <h4 style="font-size:1.1rem;margin-bottom:6px;">กรุณาเข้าสู่ระบบเพื่อใช้งาน Admin หลังบ้าน</h4>
          <p>ระบบหลังบ้านสงวนสิทธิ์สำหรับผู้ดูแลระบบ (Admin) ในการจัดการหัวข้อมิติ กลุ่ม ตรวจประเมินตัวชี้วัด จัดการผู้ใช้ และส่งแจ้งเตือน</p>
          <button type="button" class="btn btn-primary" onclick="openModal('loginModal')">เข้าสู่ระบบ Admin</button>
        </div>
      </div>
    `;
    return;
  }

  if (user.role !== 'admin') {
    workspace.style.display = 'none';
    gate.innerHTML = `
      <div class="card" style="max-width:560px;margin:40px auto;">
        <div class="empty-state" style="border:none;background:transparent;padding:20px;">
          <div class="empty-state-icon" style="color:var(--ef-danger);border-color:var(--ef-danger-border);background:var(--ef-danger-bg);">${window.PMQA.icons.shield}</div>
          <h4 style="font-size:1.1rem;color:var(--ef-danger);margin-bottom:6px;">สิทธิ์การใช้งานไม่เพียงพอ</h4>
          <p>ท่านเข้าสู่ระบบด้วยบัญชี <strong>${window.PMQA.escapeHtml(user.fullName)}</strong> (สิทธิ์: ${window.PMQA.escapeHtml(user.role)})<br>กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบที่ได้รับมอบหมาย</p>
          <button type="button" class="btn btn-outline" onclick="openModal('loginModal')">สลับบัญชีผู้ใช้</button>
        </div>
      </div>
    `;
    return;
  }

  gate.innerHTML = '';
  workspace.style.display = 'block';

  try {
    const [uRes, lRes, sRes] = await Promise.all([
      window.PMQA.api('/api/admin/users'),
      window.PMQA.api('/api/admin/audit-logs'),
      window.PMQA.api('/api/admin/db-snapshots')
    ]);
    adminState.users = uRes.users || [];
    adminState.logs = lRes.logs || [];
    adminState.snapshots = sRes.snapshots || [];
  } catch (err) {
    showToast(err.message, 'error');
  }

  renderAdminKpis();
  renderAdminWorkflowDashboard();
  renderAdminDimsPane();
  renderAdminIndicatorsPane();
  renderAdminNotificationsPane();
  renderAdminUsersPane();
  renderAdminLogsPane();
  renderAdminBackupsPane();
}

function getProcessLabel(status) {
  return ({
    pending_review: 'รอ Admin ตรวจสอบ',
    needs_revision: 'รอ Editor ปรับปรุง',
    approved: 'เสร็จสิ้น / อนุมัติแล้ว'
  })[status] || 'ยังไม่ระบุขั้นตอน';
}

function renderAdminWorkflowDashboard() {
  const { indicators } = window.PMQA.data;
  const esc = window.PMQA.escapeHtml;
  const usersById = new Map(adminState.users.map((u) => [u.id, u]));
  const counts = {
    pending_review: indicators.filter((i) => i.status === 'pending_review').length,
    needs_revision: indicators.filter((i) => i.status === 'needs_revision').length,
    approved: indicators.filter((i) => i.status === 'approved').length
  };
  document.getElementById('adminWorkflowSummary').innerHTML = `
    <div class="kpi-card"><div class="kpi-val">${counts.pending_review}</div><div class="kpi-lbl">รอ Admin ตรวจสอบ</div></div>
    <div class="kpi-card"><div class="kpi-val" style="color:var(--ef-danger);">${counts.needs_revision}</div><div class="kpi-lbl">รอ Editor ปรับปรุง</div></div>
    <div class="kpi-card"><div class="kpi-val">${counts.approved}</div><div class="kpi-lbl">อนุมัติแล้ว</div></div>
  `;
  document.getElementById('adminWorkflowBody').innerHTML = indicators.map((ind) => {
    const assignee = usersById.get(ind.assignedToUserId);
    return `<tr class="data-row">
      <td><strong>${esc(ind.number)}.</strong> ${esc(ind.name)}</td>
      <td>${esc(getProcessLabel(ind.status))}</td>
      <td>${esc(assignee ? `${assignee.fullName} (${assignee.role === 'admin' ? 'Admin' : 'Editor'})` : ind.status === 'approved' ? '—' : 'ยังไม่มอบหมาย')}</td>
      <td style="white-space:nowrap;">${window.PMQA.formatDate(ind.updatedAt)}</td>
    </tr>`;
  }).join('');
}

function renderAdminKpis() {
  const { dimensions, groups, indicators, notifications } = window.PMQA.data;
  const needsRev = indicators.filter((i) => i.score69 === 0 || i.status === 'needs_revision').length;
  const avgScore = indicators.length
    ? Math.round(indicators.reduce((sum, i) => sum + Number(i.score69 || 0), 0) / indicators.length)
    : 0;

  document.getElementById('adminKpiGrid').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-val">${dimensions.length} / ${groups.length}</div>
      <div class="kpi-lbl">จำนวน มิติ / กลุ่ม ในระบบ</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val">${indicators.length}</div>
      <div class="kpi-lbl">ตัวชี้วัดทั้งหมด</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val">${avgScore}</div>
      <div class="kpi-lbl">คะแนนเฉลี่ย PMQA ปี 69</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val" style="color:var(--ef-danger);">${needsRev}</div>
      <div class="kpi-lbl">ตัวชี้วัดที่ต้องปรับปรุง / 0 คะแนน</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val">${adminState.users.length}</div>
      <div class="kpi-lbl">บัญชีผู้ใช้งาน</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val">${notifications.length}</div>
      <div class="kpi-lbl">ข้อความแจ้งเตือนทั้งหมด</div>
    </div>
  `;
}

function renderAdminDimsPane() {
  const { dimensions, groups } = window.PMQA.data;
  const esc = window.PMQA.escapeHtml;

  const sel = document.getElementById('adminGrpDimSelect');
  sel.innerHTML = dimensions.map((d) => `<option value="${esc(d.id)}">มิติ ${esc(d.code)} ${esc(d.title)}</option>`).join('');

  document.getElementById('adminDimsList').innerHTML = dimensions.map((d) => {
    const dGroups = groups.filter((g) => g.dimensionId === d.id);
    return `
      <div class="admin-dim-item">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <span class="badge badge-navy">มิติ ${esc(d.code)}</span>
            <strong style="margin-left:8px;color:var(--ef-navy);">${esc(d.title)}</strong>
          </div>
          <button type="button" class="btn btn-sm btn-danger" onclick="adminDeleteDimension('${esc(d.id)}')">ลบมิติ</button>
        </div>
        <div style="font-size:0.88rem;color:var(--ef-text-secondary);margin:6px 0 10px;">เกณฑ์: ${esc(d.criteria)}</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${dGroups.map((g) => `
            <div class="admin-group-item">
              <div>
                <strong>${esc(g.code)} ${esc(g.name)}</strong>
                ${g.isMandatory ? '<span class="badge badge-gold" style="margin-left:6px;">* กลุ่มบังคับ</span>' : ''}
                <span style="font-size:0.84rem;color:var(--ef-text-secondary);margin-left:8px;">(${esc(g.rule)})</span>
              </div>
              <button type="button" class="btn btn-sm btn-danger" onclick="adminDeleteGroup('${esc(g.id)}')">ลบกลุ่ม</button>
            </div>
          `).join('') || '<div style="font-size:0.88rem;color:var(--ef-text-secondary);">ยังไม่มีกลุ่มในมิตินี้</div>'}
        </div>
      </div>
    `;
  }).join('');
}

function renderAdminIndicatorsPane() {
  const { indicators } = window.PMQA.data;
  const esc = window.PMQA.escapeHtml;
  document.getElementById('adminIndicatorsBody').innerHTML = indicators.map((ind) => {
    const tier = window.PMQA.getScoreTier(ind.score69);
    return `
      <tr class="data-row">
        <td><strong>${esc(ind.number)}</strong></td>
        <td>
          <div style="font-weight:700;color:var(--ef-navy);">${esc(ind.name)}</div>
          <div style="font-size:0.85rem;color:var(--ef-text-secondary);">หน่วยงาน: ${esc(ind.agencyCode)}</div>
        </td>
        <td><span class="badge ${tier.cls}">${tier.label}</span></td>
        <td>${window.PMQA.getStatusBadge(ind.status)}</td>
        <td>
          <div class="table-action-row">
            <button type="button" class="btn btn-sm btn-primary" onclick="openAdminReviewModal('${esc(ind.id)}')">ประเมิน/ให้คะแนน</button>
            <button type="button" class="btn btn-sm btn-outline" onclick="loadIndicatorToMarkdown('${esc(ind.id)}')">แก้ Markdown</button>
            <button type="button" class="btn btn-sm btn-danger" onclick="adminDeleteIndicator('${esc(ind.id)}')">ลบ</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderAdminNotificationsPane() {
  const notifs = window.PMQA.data?.notifications || [];
  const esc = window.PMQA.escapeHtml;
  document.getElementById('adminNotifList').innerHTML = notifs.map((n) => `
    <div class="notif-item type-${esc(n.type || 'info')}">
      <div class="notif-item-head">
        <div class="notif-item-title">${esc(n.title)}</div>
        <button type="button" class="btn btn-sm btn-danger" onclick="adminDeleteNotification('${esc(n.id)}')">ลบ</button>
      </div>
      <div class="notif-item-msg">${esc(n.message)}</div>
      <div class="notif-item-meta">
        <span>ผู้รับ: ${esc(n.targetRole)} • โดย ${esc(n.createdBy)}</span>
        <span>${window.PMQA.formatDate(n.createdAt)}</span>
      </div>
    </div>
  `).join('');
}

function renderAdminUsersPane() {
  const esc = window.PMQA.escapeHtml;
  const currentUserId = window.PMQA.data?.user?.id;
  const agencySelect = document.getElementById('adminUserAgency');
  const currentAgency = agencySelect.value;
  agencySelect.innerHTML = '<option value="">เลือกหน่วยงาน</option>' +
    (window.PMQA.data.agencyOptions || []).map((agency) => `<option value="${esc(agency)}">${esc(agency)}</option>`).join('');
  if ((window.PMQA.data.agencyOptions || []).includes(currentAgency)) agencySelect.value = currentAgency;
  document.getElementById('adminUsersList').innerHTML = adminState.users.map((u) => `
    <div class="admin-user-item">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong style="color:var(--ef-navy);">${esc(u.fullName)}</strong>
          <span class="badge badge-navy" style="margin-left:6px;">${esc(u.role)}</span>
          ${u.active ? '<span class="badge badge-emerald" style="margin-left:4px;">ใช้งานอยู่</span>' : '<span class="badge badge-rose" style="margin-left:4px;">ระงับ</span>'}
          <div style="font-size:0.86rem;color:var(--ef-text-secondary);margin-top:4px;">
            Username: <code>${esc(u.username)}</code> • ${esc(u.agency)} • ${esc(u.position)}
          </div>
        </div>
        ${u.id !== currentUserId ? `
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm btn-outline" onclick="adminToggleUser('${esc(u.id)}', ${!u.active})">
              ${u.active ? 'ระงับสิทธิ์' : 'เปิดใช้งาน'}
            </button>
            <button type="button" class="btn btn-sm btn-danger" onclick="adminDeleteUser('${esc(u.id)}')">ลบ</button>
          </div>
        ` : '<span class="badge badge-gray">บัญชีปัจจุบัน</span>'}
      </div>
    </div>
  `).join('');
}

function renderAdminLogsPane() {
  const esc = window.PMQA.escapeHtml;
  document.getElementById('adminLogsBody').innerHTML = adminState.logs.map((l) => `
    <tr class="data-row">
      <td style="white-space:nowrap;">${window.PMQA.formatDate(l.createdAt)}</td>
      <td><strong>${esc(l.actorName || l.actor)}</strong><br><code>${esc(l.actor)}</code></td>
      <td><span class="badge badge-navy">${esc(l.action)}</span></td>
      <td>${esc(l.detail)}${l.changes && Object.keys(l.changes).length ? `<details style="margin-top:6px;"><summary style="cursor:pointer;color:var(--ef-royal);">ดูค่าเดิมและค่าที่แก้ไข</summary><pre class="log-json">${esc(JSON.stringify(l.changes, null, 2))}</pre></details>` : ''}</td>
    </tr>
  `).join('');
}

function openAdminReviewModal(indId) {
  const ind = window.PMQA.data?.indicators.find((i) => i.id === indId);
  if (!ind) return;
  adminReviewExpectedUpdatedAt = ind.updatedAt || null;
  document.getElementById('revIndId').value = ind.id;
  document.getElementById('revIndName').textContent = `${ind.number}. ${ind.name}`;
  document.getElementById('revScore').value = ind.score69 ?? 0;
  document.getElementById('revStatus').value = ind.status || 'approved';
  document.getElementById('revInspectorComment').value = ind.inspectorComment || '';
  document.getElementById('revSecretaryNote').value = ind.secretaryNote || '';
  const assignee = document.getElementById('revAssignee');
  const status = document.getElementById('revStatus').value;
  assignee.innerHTML = '<option value="">ไม่มอบหมาย / ปิดงาน</option>' + adminState.users
    .filter((u) => u.active && ['admin', 'editor'].includes(u.role))
    .map((u) => `<option value="${window.PMQA.escapeHtml(u.id)}">${window.PMQA.escapeHtml(u.fullName)} (${u.role === 'admin' ? 'Admin' : 'Editor'})</option>`).join('');
  const defaultAssignee = status === 'approved' ? '' : status === 'needs_revision'
    ? (adminState.users.find((u) => u.id === ind.createdByUserId && u.role === 'editor' && u.active)?.id || adminState.users.find((u) => u.role === 'editor' && u.active)?.id || '')
    : (adminState.users.find((u) => u.id === ind.assignedToUserId && u.active)?.id || adminState.users.find((u) => u.role === 'admin' && u.active)?.id || '');
  assignee.value = defaultAssignee;
  openModal('adminReviewModal');
}

async function adminDeleteDimension(id) {
  const dim = window.PMQA.data?.dimensions.find((item) => item.id === id);
  if (!dim) return showToast('ไม่พบข้อมูลมิติ กรุณาโหลดหน้าใหม่', 'warning');
  const groupVersions = (window.PMQA.data?.groups || []).filter((group) => group.dimensionId === id)
    .map((group) => ({ id: group.id, updatedAt: group.updatedAt }));
  if (!confirm('ยืนยันการลบมิตินี้และกลุ่มภายในมิติ?')) return;
  try {
    await window.PMQA.api(`/api/dimensions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ expectedUpdatedAt: dim.updatedAt, groupVersions })
    });
    showToast('ลบมิติเรียบร้อยแล้ว', 'success');
    await refreshBootstrap();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminDeleteGroup(id) {
  const group = window.PMQA.data?.groups.find((item) => item.id === id);
  if (!group) return showToast('ไม่พบข้อมูลกลุ่ม กรุณาโหลดหน้าใหม่', 'warning');
  if (!confirm('ยืนยันการลบกลุ่มนี้?')) return;
  try {
    await window.PMQA.api(`/api/groups/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ expectedUpdatedAt: group.updatedAt })
    });
    showToast('ลบกลุ่มเรียบร้อยแล้ว', 'success');
    await refreshBootstrap();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminDeleteIndicator(id) {
  const indicator = window.PMQA.data?.indicators.find((item) => item.id === id);
  if (!indicator) return showToast('ไม่พบข้อมูลตัวชี้วัด กรุณาโหลดหน้าใหม่', 'warning');
  if (!confirm('ยืนยันการลบตัวชี้วัดนี้?')) return;
  try {
    await window.PMQA.api(`/api/indicators/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ expectedUpdatedAt: indicator.updatedAt })
    });
    showToast('ลบตัวชี้วัดเรียบร้อยแล้ว', 'success');
    await refreshBootstrap();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminDeleteNotification(id) {
  try {
    await window.PMQA.api(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
    showToast('ลบแจ้งเตือนเรียบร้อยแล้ว', 'success');
    await refreshBootstrap();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminToggleUser(id, active) {
  const target = adminState.users.find((item) => item.id === id);
  if (!target) return showToast('ไม่พบข้อมูลบัญชีผู้ใช้ กรุณาโหลดหน้าใหม่', 'warning');
  try {
    await window.PMQA.api(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ active, expectedUpdatedAt: target.updatedAt })
    });
    showToast(active ? 'เปิดใช้งานบัญชีแล้ว' : 'ระงับสิทธิ์บัญชีแล้ว', 'info');
    await renderAdminView();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminDeleteUser(id) {
  const target = adminState.users.find((item) => item.id === id);
  if (!target) return showToast('ไม่พบข้อมูลบัญชีผู้ใช้ กรุณาโหลดหน้าใหม่', 'warning');
  if (!confirm('ยืนยันการลบบัญชีผู้ใช้นี้?')) return;
  try {
    await window.PMQA.api(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ expectedUpdatedAt: target.updatedAt })
    });
    showToast('ลบบัญชีผู้ใช้แล้ว', 'success');
    await renderAdminView();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('revStatus').addEventListener('change', (e) => {
    const assignee = document.getElementById('revAssignee');
    if (e.target.value === 'approved') {
      assignee.value = '';
    } else if (e.target.value === 'pending_review') {
      assignee.value = adminState.users.find((u) => u.role === 'admin' && u.active)?.id || '';
    } else {
      assignee.value = adminState.users.find((u) => u.role === 'editor' && u.active)?.id || '';
    }
  });
  // Admin subnav switching
  document.querySelectorAll('[data-admin-pane]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.adminPane;
      adminState.currentPane = target;
      document.querySelectorAll('[data-admin-pane]').forEach((b) => {
        b.className = b === btn ? 'btn btn-primary' : 'btn btn-outline';
      });
      document.querySelectorAll('.admin-pane').forEach((p) => {
        p.classList.toggle('active', p.id === `admin-pane-${target}`);
      });
    });
  });

  // Add dimension
  document.getElementById('adminAddDimForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await window.PMQA.api('/api/dimensions', {
        method: 'POST',
        body: JSON.stringify({
          code: fd.get('code'),
          title: fd.get('title'),
          description: fd.get('description'),
          criteria: fd.get('criteria'),
          requiredTotal: Number(fd.get('requiredTotal') || 5)
        })
      });
      e.target.reset();
      showToast('เพิ่มหัวข้อมิติใหม่และส่งแจ้งเตือนแล้ว', 'success');
      await refreshBootstrap();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Add group
  document.getElementById('adminAddGrpForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await window.PMQA.api('/api/groups', {
        method: 'POST',
        body: JSON.stringify({
          dimensionId: fd.get('dimensionId'),
          code: fd.get('code'),
          name: fd.get('name'),
          rule: fd.get('rule'),
          isMandatory: Boolean(fd.get('isMandatory'))
        })
      });
      e.target.reset();
      showToast('เพิ่มกลุ่มตัวชี้วัดใหม่เรียบร้อยแล้ว', 'success');
      await refreshBootstrap();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Review indicator submit
  document.getElementById('adminReviewForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('revIndId').value;
    const submitBtn = document.getElementById('adminReviewSubmitBtn');
    const origText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'กำลังบันทึก...'; }
    try {
      await window.PMQA.api(`/api/indicators/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          expectedUpdatedAt: adminReviewExpectedUpdatedAt,
          score69: Number(document.getElementById('revScore').value),
          status: document.getElementById('revStatus').value,
          inspectorComment: document.getElementById('revInspectorComment').value,
          secretaryNote: document.getElementById('revSecretaryNote').value,
          assignedToUserId: document.getElementById('revAssignee').value
        })
      });
      closeModal('adminReviewModal');
      showToast('บันทึกผลการตรวจประเมินและส่งแจ้งเตือนเรียบร้อยแล้ว', 'success');
      await refreshBootstrap();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origText; }
    }
  });

  // Send notification
  document.getElementById('adminSendNotifForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await window.PMQA.api('/api/notifications', {
        method: 'POST',
        body: JSON.stringify({
          title: fd.get('title'),
          type: fd.get('type'),
          targetRole: fd.get('targetRole'),
          message: fd.get('message')
        })
      });
      e.target.reset();
      showToast('ส่งข้อความแจ้งเตือนเข้าสู่ระบบแล้ว', 'success');
      await refreshBootstrap();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Add user
  document.getElementById('adminAddUserForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await window.PMQA.api('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          username: fd.get('username'),
          password: fd.get('password'),
          fullName: fd.get('fullName'),
          role: fd.get('role'),
          agency: fd.get('agency'),
          position: fd.get('position')
        })
      });
      e.target.reset();
      showToast('สร้างบัญชีผู้ใช้ใหม่เรียบร้อยแล้ว', 'success');
      await renderAdminView();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
});


function renderAdminBackupsPane() {
  const container = document.getElementById('adminBackupsList');
  if (!container) return;
  const esc = window.PMQA.escapeHtml;
  const rows = adminState.snapshots || [];
  if (!rows.length) {
    container.innerHTML = '<div style="padding:24px;text-align:center;color:var(--ef-text-secondary);">ยังไม่มีไฟล์สำรองในระบบ</div>';
    return;
  }
  container.innerHTML = rows.map(function(item) {
    const dateText = item.createdAt ? window.PMQA.formatDate(item.createdAt) : 'ไม่ทราบวันที่';
    const sizeText = Math.max(1, Math.round(Number(item.sizeBytes || 0) / 1024)) + ' KB';
    const countText = item.counts
      ? ' • ' + item.counts.dimensions + ' มิติ / ' + item.counts.groups + ' กลุ่ม / ' + item.counts.indicators + ' ตัวชี้วัด'
      : '';
    const status = item.valid
      ? '<span class="badge badge-emerald">ไฟล์ตรวจสอบผ่าน</span>'
      : '<span class="badge badge-rose">ไฟล์ใช้กู้คืนไม่ได้</span>';
    const disabled = item.valid ? '' : 'disabled';
    return '<div class="admin-backup-item">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
      '<div style="min-width:0;"><strong style="overflow-wrap:anywhere;">' + esc(item.id) + '</strong>' +
      '<div style="font-size:0.86rem;color:var(--ef-text-secondary);margin-top:4px;">' + esc(dateText) + ' • ' + sizeText + countText + '</div></div>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' + status +
      '<button type="button" class="btn btn-sm btn-danger" ' + disabled +
      ' onclick="adminRestoreSnapshot(' + JSON.stringify(item.id) + ')">กู้คืนไฟล์นี้</button></div></div></div>';
  }).join('');
}

async function adminReloadSnapshots() {
  try {
    const result = await window.PMQA.api('/api/admin/db-snapshots');
    adminState.snapshots = result.snapshots || [];
    renderAdminBackupsPane();
    showToast('โหลดรายการไฟล์สำรองแล้ว', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminCreateSnapshot() {
  const button = document.getElementById('adminCreateSnapshotBtn');
  if (button) button.disabled = true;
  try {
    await window.PMQA.api('/api/admin/db-snapshots', { method: 'POST' });
    const list = await window.PMQA.api('/api/admin/db-snapshots');
    adminState.snapshots = list.snapshots || [];
    renderAdminBackupsPane();
    showToast('สร้างไฟล์สำรองเรียบร้อยแล้ว', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    if (button) button.disabled = false;
  }
}

async function adminRestoreSnapshot(snapshotId) {
  const selected = (adminState.snapshots || []).find(function(item) { return item.id === snapshotId; });
  if (!selected || !selected.valid) return showToast('ไฟล์สำรองนี้ไม่ผ่านการตรวจสอบ ไม่สามารถกู้คืนได้', 'error');
  const phrase = window.prompt(
    'การกู้คืนจะเขียนทับข้อมูลปัจจุบันด้วยข้อมูลในไฟล์สำรอง และระบบจะสร้างไฟล์สำรองฉุกเฉินก่อนทุกครั้ง\n\nพิมพ์ RESTORE เพื่อยืนยัน:'
  );
  if (phrase !== 'RESTORE') return showToast('ยกเลิกการกู้คืนข้อมูลแล้ว', 'info');
  try {
    const latest = await window.PMQA.api('/api/bootstrap');
    if (!latest.user || latest.user.role !== 'admin') throw new Error('ต้องเข้าสู่ระบบด้วย Admin ก่อน');
    await window.PMQA.api('/api/admin/db-restore', {
      method: 'POST',
      body: JSON.stringify({
        snapshotId: snapshotId,
        confirmation: 'RESTORE',
        expectedCurrentUpdatedAt: latest.meta && latest.meta.updatedAt ? latest.meta.updatedAt : ''
      })
    });
    showToast('กู้คืนข้อมูลสำเร็จ และสร้างไฟล์สำรองฉุกเฉินแล้ว', 'success');
    await refreshBootstrap();
    await renderAdminView();
  } catch (err) {
    showToast(err.message, 'error');
  }
}
