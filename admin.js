/**
 * متحكم لوحة الإدارة (أبو المكتبة):
 * مصادقة آمنة، إحصائيات حية، بحث وتصفية حسب القسم والحالة،
 * تحميل آمن للملفات عبر روابط موقّعة، وتواصل واتساب مع الطالب.
 */
(() => {
  const cfg = window.LibraryConfig;
  const sec = window.Security;
  const api = window.Backend;

  const STATUS_LABELS = {
    pending: 'قيد الانتظار',
    printing: 'قيد الطباعة',
    ready: 'جاهز للاستلام',
    cancelled: 'ملغي'
  };

  const els = {
    modeBanner: document.getElementById('mode-banner'),
    adminLibraryName: document.getElementById('admin-library-name'),
    authSection: document.getElementById('auth-section'),
    dashboardSection: document.getElementById('dashboard-section'),
    loginForm: document.getElementById('login-form'),
    loginBtn: document.getElementById('login-btn'),
    loginStatus: document.getElementById('login-status'),
    logoutBtn: document.getElementById('logout-btn'),
    openSettingsBtn: document.getElementById('open-settings-btn'),
    refreshBtn: document.getElementById('refresh-btn'),
    searchInput: document.getElementById('search-input'),
    filterStatus: document.getElementById('filter-status'),
    filterDept: document.getElementById('filter-dept'),
    clearFiltersBtn: document.getElementById('clear-filters-btn'),
    adminStatus: document.getElementById('admin-status'),
    ordersGrid: document.getElementById('orders-grid'),
    statTotal: document.getElementById('stat-total'),
    statPending: document.getElementById('stat-pending'),
    statPrinting: document.getElementById('stat-printing'),
    statReady: document.getElementById('stat-ready'),
    deleteModal: document.getElementById('delete-modal'),
    deleteModalText: document.getElementById('delete-modal-text'),
    cancelDeleteBtn: document.getElementById('cancel-delete-btn'),
    confirmDeleteBtn: document.getElementById('confirm-delete-btn'),
    settingsModal: document.getElementById('settings-modal'),
    settingsForm: document.getElementById('settings-form'),
    settingName: document.getElementById('setting-name'),
    settingWa: document.getElementById('setting-wa'),
    settingsStatus: document.getElementById('settings-status'),
    closeSettingsBtn: document.getElementById('close-settings-btn')
  };

  let allOrders = [];
  let pendingDelete = null;
  let pollTimer = null;

  function renderModeBanner() {
    if (!els.modeBanner) return;
    if (api.isCloudConfigured()) {
      els.modeBanner.className = 'notice-strip is-cloud';
      els.modeBanner.textContent = 'متصل بقاعدة البيانات السحابية المحمية (Supabase + RLS).';
    } else {
      els.modeBanner.className = 'notice-strip';
      els.modeBanner.textContent = 'وضع المعاينة المحلي: يمكنك تجربة لوحة الإدارة الآن. للتشغيل الفعلي المشترك بين الأجهزة، أضف مفاتيح Supabase المجانية في config.js.';
      if (els.loginStatus) {
        els.loginStatus.innerHTML = '<p class="meta-line">في وضع المعاينة المحلي: اكتب أي بريد إلكتروني وكلمة مرور للدخول وتجربة اللوحة.</p>';
      }
    }
  }

  function populateDeptFilter() {
    if (!els.filterDept) return;
    const groups = cfg.departmentGroups || [];
    const html = groups
      .map((g) => {
        const opts = g.items
          .map((d) => `<option value="${sec.escapeHtml(d)}">${sec.escapeHtml(d)}</option>`)
          .join('');
        return `<optgroup label="${sec.escapeHtml(g.label)}">${opts}</optgroup>`;
      })
      .join('');
    els.filterDept.innerHTML = `<option value="all">كل الأقسام</option>${html}`;
  }

  function updateStats(orders) {
    const counts = { total: orders.length, pending: 0, printing: 0, ready: 0 };
    for (const o of orders) {
      if (o.status === 'pending') counts.pending++;
      else if (o.status === 'printing') counts.printing++;
      else if (o.status === 'ready') counts.ready++;
    }
    els.statTotal.textContent = sec.formatNumber(counts.total);
    els.statPending.textContent = sec.formatNumber(counts.pending);
    els.statPrinting.textContent = sec.formatNumber(counts.printing);
    els.statReady.textContent = sec.formatNumber(counts.ready);
  }

  function renderOrders() {
    const q = (els.searchInput.value || '').trim().toLowerCase();
    const st = els.filterStatus.value;
    const dept = els.filterDept.value;

    const filtered = allOrders.filter((o) => {
      if (st !== 'all' && o.status !== st) return false;
      if (dept !== 'all' && o.department !== dept) return false;
      if (q) {
        const hay = `${o.tracking_code} ${o.customer_name} ${o.phone} ${o.file_name} ${o.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      els.ordersGrid.innerHTML = '<article class="card"><p class="meta-line">لا توجد طلبات مطابقة للتصفية الحالية.</p></article>';
      return;
    }

    els.ordersGrid.innerHTML = filtered.map((o) => {
      const status = STATUS_LABELS[o.status] ? o.status : 'pending';
      const waReadyText = status === 'ready'
        ? `مرحباً ${o.customer_name}، طلب الطباعة رقم (${o.tracking_code}) أصبح جاهزاً للاستلام من ${els.adminLibraryName.textContent}.`
        : `مرحباً ${o.customer_name}، بخصوص طلب الطباعة رقم (${o.tracking_code}) في المكتبة: `;
      const waUrl = sec.buildWhatsAppUrl(o.phone, waReadyText);
      const sizeMb = o.file_size ? `${(o.file_size / (1024 * 1024)).toFixed(2)} MB` : '';

      return `
        <article class="admin-order-card ${sec.escapeHtml(status)}" data-id="${sec.escapeHtml(o.id)}">
          <div class="order-chip-top">
            <span class="result-code tabular">${sec.escapeHtml(o.tracking_code)}</span>
            <span class="badge ${sec.escapeHtml(status)}">${sec.escapeHtml(STATUS_LABELS[status])}</span>
          </div>

          <div class="order-kv">
            <div><strong>الطالب:</strong> <span>${sec.escapeHtml(o.customer_name)}</span></div>
            <div><strong>الهاتف:</strong> <span class="tabular" dir="ltr">${sec.escapeHtml(o.phone)}</span></div>
            <div><strong>القسم:</strong> <span>${sec.escapeHtml(o.department || '—')}</span></div>
            <div><strong>المواصفات:</strong> <span>${sec.formatNumber(o.copies)} نسخة • ${sec.escapeHtml(o.color)} • ${sec.escapeHtml(o.sides)} • ${sec.escapeHtml(o.binding || 'بدون')}</span></div>
            <div><strong>الملف:</strong> <span>${sec.escapeHtml(o.file_name)} ${sizeMb ? `(${sec.escapeHtml(sizeMb)})` : ''}</span></div>
            <div><strong>الوقت:</strong> <span>${sec.escapeHtml(sec.formatDate(o.created_at))}</span></div>
          </div>

          ${o.notes ? `<div class="order-notes">ملاحظات: ${sec.escapeHtml(o.notes)}</div>` : ''}

          <div class="card-actions">
            <button class="btn-mini btn-status-print" type="button" data-action="status" data-status="printing" data-id="${sec.escapeHtml(o.id)}">قيد الطباعة</button>
            <button class="btn-mini btn-status-ready" type="button" data-action="status" data-status="ready" data-id="${sec.escapeHtml(o.id)}">جاهز للاستلام</button>
            <button class="btn-mini btn-file-dl" type="button" data-action="download" data-path="${sec.escapeHtml(o.file_path || '')}">تحميل الملف</button>
            <a class="btn-mini btn-whatsapp" href="${sec.escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer">واتساب الطالب</a>
            <button class="btn-mini btn-ghost" type="button" data-action="status" data-status="cancelled" data-id="${sec.escapeHtml(o.id)}">إلغاء الطلب</button>
            <button class="btn-mini btn-danger" type="button" data-action="delete" data-id="${sec.escapeHtml(o.id)}" data-code="${sec.escapeHtml(o.tracking_code)}" data-path="${sec.escapeHtml(o.file_path || '')}">حذف</button>
          </div>
        </article>
      `;
    }).join('');
  }

  async function loadOrders(silent = false) {
    if (!silent) {
      els.adminStatus.innerHTML = '<p class="meta-line">جارٍ تحديث قائمة الطلبات…</p>';
    }
    try {
      allOrders = await api.adminListOrders();
      updateStats(allOrders);
      renderOrders();
      if (!silent) els.adminStatus.innerHTML = '';
    } catch (err) {
      els.adminStatus.innerHTML = `<div class="result-box is-error">${sec.escapeHtml(err.message)}</div>`;
    }
  }

  function showDashboard() {
    els.authSection.hidden = true;
    els.dashboardSection.hidden = false;
    els.logoutBtn.hidden = false;
    els.openSettingsBtn.hidden = false;
    loadOrders();

    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => loadOrders(true), 20000);
  }

  function showLogin() {
    if (pollTimer) clearInterval(pollTimer);
    els.authSection.hidden = false;
    els.dashboardSection.hidden = true;
    els.logoutBtn.hidden = true;
    els.openSettingsBtn.hidden = true;
  }

  async function handleLogin(e) {
    e.preventDefault();
    const email = els.loginForm.email.value.trim();
    const password = els.loginForm.password.value;
    if (!email || !password) {
      els.loginStatus.innerHTML = '<div class="result-box is-error">يرجى إدخال البريد الإلكتروني وكلمة المرور.</div>';
      return;
    }

    els.loginBtn.disabled = true;
    const orig = els.loginBtn.textContent;
    els.loginBtn.textContent = 'جارٍ التحقق…';
    els.loginStatus.innerHTML = '';

    try {
      await api.adminSignIn(email, password);
      showDashboard();
    } catch (err) {
      els.loginStatus.innerHTML = `<div class="result-box is-error">${sec.escapeHtml(err.message || 'فشل تسجيل الدخول.')}</div>`;
    } finally {
      els.loginBtn.disabled = false;
      els.loginBtn.textContent = orig;
    }
  }

  async function handleGridAction(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'status') {
      const id = btn.dataset.id;
      const newStatus = btn.dataset.status;
      btn.disabled = true;
      try {
        await api.adminUpdateStatus(id, newStatus);
        await loadOrders(true);
      } catch (err) {
        els.adminStatus.innerHTML = `<div class="result-box is-error">${sec.escapeHtml(err.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
      return;
    }

    if (action === 'download') {
      const path = btn.dataset.path;
      btn.disabled = true;
      try {
        const signedUrl = await api.adminGetSignedFileUrl(path);
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
      } catch (err) {
        els.adminStatus.innerHTML = `<div class="result-box is-error">${sec.escapeHtml(err.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
      return;
    }

    if (action === 'delete') {
      pendingDelete = {
        id: btn.dataset.id,
        code: btn.dataset.code,
        path: btn.dataset.path
      };
      els.deleteModalText.textContent = `سيتم حذف الطلب (${pendingDelete.code}) وملفه المرفق نهائياً.`;
      els.deleteModal.hidden = false;
      els.cancelDeleteBtn.focus();
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    els.confirmDeleteBtn.disabled = true;
    try {
      await api.adminDeleteOrder(pendingDelete.id, pendingDelete.path);
      pendingDelete = null;
      els.deleteModal.hidden = true;
      await loadOrders(true);
    } catch (err) {
      els.adminStatus.innerHTML = `<div class="result-box is-error">${sec.escapeHtml(err.message)}</div>`;
    } finally {
      els.confirmDeleteBtn.disabled = false;
    }
  }

  async function openSettingsModal() {
    const current = await api.getPublicSettings();
    els.settingName.value = current.library_name || cfg.libraryName;
    els.settingWa.value = current.whatsapp_number || cfg.defaultWhatsApp;
    els.settingsStatus.innerHTML = '';
    els.settingsModal.hidden = false;
    els.settingName.focus();
  }

  async function saveSettings(e) {
    e.preventDefault();
    els.settingsStatus.innerHTML = '<p class="meta-line">جارٍ الحفظ…</p>';
    try {
      const saved = await api.savePublicSettings(els.settingName.value, els.settingWa.value);
      els.adminLibraryName.textContent = saved.library_name;
      els.settingsStatus.innerHTML = '<div class="result-box">تم حفظ الإعدادات بنجاح.</div>';
    } catch (err) {
      els.settingsStatus.innerHTML = `<div class="result-box is-error">${sec.escapeHtml(err.message)}</div>`;
    }
  }

  async function init() {
    renderModeBanner();
    populateDeptFilter();

    const settings = await api.getPublicSettings();
    if (els.adminLibraryName) {
      els.adminLibraryName.textContent = settings.library_name || cfg.libraryName;
    }

    const session = await api.getAdminSession();
    if (session) showDashboard();
    else showLogin();

    els.loginForm?.addEventListener('submit', handleLogin);
    els.logoutBtn?.addEventListener('click', async () => {
      await api.adminSignOut();
      showLogin();
    });

    els.refreshBtn?.addEventListener('click', () => loadOrders());
    els.searchInput?.addEventListener('input', renderOrders);
    els.filterStatus?.addEventListener('change', renderOrders);
    els.filterDept?.addEventListener('change', renderOrders);
    els.clearFiltersBtn?.addEventListener('click', () => {
      els.searchInput.value = '';
      els.filterStatus.value = 'all';
      els.filterDept.value = 'all';
      renderOrders();
    });

    els.ordersGrid?.addEventListener('click', handleGridAction);

    els.cancelDeleteBtn?.addEventListener('click', () => {
      pendingDelete = null;
      els.deleteModal.hidden = true;
    });
    els.confirmDeleteBtn?.addEventListener('click', confirmDelete);

    els.openSettingsBtn?.addEventListener('click', openSettingsModal);
    els.closeSettingsBtn?.addEventListener('click', () => {
      els.settingsModal.hidden = true;
    });
    els.settingsForm?.addEventListener('submit', saveSettings);

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (els.deleteModal && !els.deleteModal.hidden) {
        pendingDelete = null;
        els.deleteModal.hidden = true;
      }
      if (els.settingsModal && !els.settingsModal.hidden) {
        els.settingsModal.hidden = true;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
