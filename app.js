/**
 * متحكم واجهة الزبون: شاشة دخول العين، نموذج الطلب المحمي،
 * متابعة الطلبات، وروابط التواصل المباشر عبر واتساب.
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
    introScreen: document.getElementById('intro-screen'),
    eyeCanvas: document.getElementById('eye-canvas'),
    appShell: document.getElementById('app-shell'),
    enterBtn: document.getElementById('enter-site-btn'),
    replayEyeBtn: document.getElementById('replay-eye-btn'),
    introBrand: document.getElementById('intro-brand'),
    navLibraryName: document.getElementById('nav-library-name'),
    introWaBtn: document.getElementById('intro-wa-btn'),
    navWaBtn: document.getElementById('nav-wa-btn'),
    cardWaBtn: document.getElementById('card-wa-btn'),
    department: document.getElementById('department'),
    orderForm: document.getElementById('order-form'),
    fileInput: document.getElementById('file'),
    fileDropzone: document.getElementById('file-dropzone'),
    fileDropTitle: document.getElementById('file-drop-title'),
    fileNameLabel: document.getElementById('file-name'),
    clearFileBtn: document.getElementById('clear-file-btn'),
    sendBtn: document.getElementById('send-btn'),
    resultBox: document.getElementById('result'),
    lookupForm: document.getElementById('lookup-form'),
    lookupResult: document.getElementById('lookup-result'),
    customerOrders: document.getElementById('customer-orders')
  };

  let activeWhatsApp = cfg.defaultWhatsApp;
  let lastSubmitAt = 0;
  let selectedFile = null;

  function applySettings(settings) {
    const name = settings?.library_name || cfg.libraryName;
    activeWhatsApp = settings?.whatsapp_number || cfg.defaultWhatsApp;

    if (els.introBrand) els.introBrand.textContent = name;
    if (els.navLibraryName) els.navLibraryName.textContent = name;

    const supportHref = sec.buildWhatsAppUrl(
      activeWhatsApp,
      `السلام عليكم، أستفسر عن خدمة الطباعة في ${name}.`
    );
    [els.introWaBtn, els.navWaBtn, els.cardWaBtn].forEach((btn) => {
      if (btn) btn.href = supportHref;
    });
  }

  function populateDepartments() {
    if (!els.department) return;
    const groups = cfg.departmentGroups || [];
    els.department.innerHTML = groups
      .map((g) => {
        const opts = g.items
          .map((item) => `<option value="${sec.escapeHtml(item)}">${sec.escapeHtml(item)}</option>`)
          .join('');
        return `<optgroup label="${sec.escapeHtml(g.label)}">${opts}</optgroup>`;
      })
      .join('');
  }

  function resetFileUI() {
    selectedFile = null;
    if (els.fileInput) els.fileInput.value = '';
    if (els.fileDropzone) els.fileDropzone.classList.remove('has-file', 'is-dragover');
    if (els.fileDropTitle) {
      els.fileDropTitle.textContent = 'اسحب الملف من المجلد وأفلته هنا، أو اضغط للاختيار';
    }
    if (els.fileNameLabel) {
      els.fileNameLabel.textContent = `يدعم السحب والإفلات أو اللصق (Ctrl+V) • PDF أو Word حتى ${cfg.maxFileSizeMB} MB`;
    }
    if (els.clearFileBtn) els.clearFileBtn.hidden = true;
  }

  async function attachFile(file) {
    if (!file) {
      resetFileUI();
      return;
    }

    const check = await sec.verifyFileSignature(file, cfg);
    if (!check.ok) {
      resetFileUI();
      showResult(`<p>${sec.escapeHtml(check.error)}</p>`, true);
      return;
    }

    selectedFile = file;
    if (els.fileInput && typeof DataTransfer !== 'undefined') {
      try {
        const dt = new DataTransfer();
        dt.items.add(file);
        els.fileInput.files = dt.files;
      } catch {
        // نعتمد على selectedFile في حال منع المتصفح تعيين files برمجياً
      }
    }

    const mb = (file.size / (1024 * 1024)).toFixed(2);
    if (els.fileDropzone) els.fileDropzone.classList.add('has-file');
    if (els.fileDropTitle) els.fileDropTitle.textContent = file.name;
    if (els.fileNameLabel) els.fileNameLabel.textContent = `جاهز للطباعة (${mb} MB)`;
    if (els.clearFileBtn) els.clearFileBtn.hidden = false;
    if (els.resultBox && els.resultBox.querySelector('.is-error')) {
      els.resultBox.innerHTML = '';
    }
    window.dispatchEvent(new CustomEvent('fileattached'));
  }

  function enterSite(skipAnimation = false) {
    const reveal = () => {
      if (els.introScreen) els.introScreen.classList.add('is-hidden');
      if (els.eyeCanvas) els.eyeCanvas.classList.add('is-hidden');
      if (els.appShell) els.appShell.classList.remove('is-locked');
      if (window.Scene3D) window.Scene3D.start();
      window.dispatchEvent(new CustomEvent('siteentered'));
      try {
        sessionStorage.setItem('lib_intro_seen', '1');
      } catch {
        // تجاهل
      }
    };

    if (skipAnimation) {
      if (window.EyeIntro) window.EyeIntro.pause();
      reveal();
      return;
    }

    if (els.enterBtn) els.enterBtn.disabled = true;
    if (window.EyeIntro) {
      window.EyeIntro.dive(() => {
        reveal();
        if (els.enterBtn) els.enterBtn.disabled = false;
      });
    } else {
      reveal();
    }
  }

  function replayIntro() {
    if (els.appShell) els.appShell.classList.add('is-locked');
    if (els.eyeCanvas) els.eyeCanvas.classList.remove('is-hidden');
    if (els.introScreen) els.introScreen.classList.remove('is-hidden');
    if (window.EyeIntro) window.EyeIntro.resume();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function renderOrderCard(order) {
    const status = STATUS_LABELS[order.status] ? order.status : 'pending';
    const label = STATUS_LABELS[status];
    const waUrl = sec.buildWhatsAppUrl(
      activeWhatsApp,
      `مرحباً أبو المكتبة، أتابع طلبي رقم (${order.tracking_code}) - القسم: ${order.department || ''}`
    );

    return `
      <article class="order-chip">
        <div class="order-chip-top">
          <span class="result-code tabular">${sec.escapeHtml(order.tracking_code)}</span>
          <span class="badge ${sec.escapeHtml(status)}">${sec.escapeHtml(label)}</span>
        </div>
        <p class="meta-line">
          ${sec.escapeHtml(order.department || '')} • ${sec.formatNumber(order.copies)} نسخة •
          ${sec.escapeHtml(order.color)} • ${sec.escapeHtml(order.sides)} • ${sec.escapeHtml(order.binding || 'بدون')}
        </p>
        <p class="meta-line">
          الملف: ${sec.escapeHtml(order.file_name || 'مستند')} • ${sec.escapeHtml(sec.formatDate(order.created_at))}
        </p>
        <div>
          <a class="btn-whatsapp" href="${sec.escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" style="min-height:36px;padding:6px 14px;font-size:12px;">
            تواصل واتساب بخصوص هذا الطلب
          </a>
        </div>
      </article>
    `;
  }

  async function refreshDeviceOrders() {
    if (!els.customerOrders) return;
    const list = await api.getDeviceOrders();
    if (!list.length) {
      els.customerOrders.innerHTML = '<p class="meta-line">لا توجد طلبات محفوظة على هذا الجهاز بعد.</p>';
      return;
    }
    els.customerOrders.innerHTML = list.map(renderOrderCard).join('');
  }

  function showResult(html, isError = false) {
    if (!els.resultBox) return;
    els.resultBox.innerHTML = `<div class="result-box ${isError ? 'is-error' : ''}">${html}</div>`;
  }

  async function handleOrderSubmit(e) {
    e.preventDefault();
    const form = els.orderForm;
    if (!form) return;

    // فحص حقل الفخ لمنع الإرسال الآلي المزعج
    if (form.website_url && form.website_url.value.trim() !== '') {
      return;
    }

    const now = Date.now();
    if (now - lastSubmitAt < cfg.submitCooldownMs) {
      const waitSec = Math.ceil((cfg.submitCooldownMs - (now - lastSubmitAt)) / 1000);
      showResult(`<p>يرجى الانتظار ${waitSec} ثانية قبل إرسال طلب جديد.</p>`, true);
      return;
    }

    const name = sec.sanitizeText(form.name.value, 100);
    const phone = form.phone.value;
    const department = form.department.value;
    const copies = Number(form.copies.value);
    const color = form.color.value;
    const sides = form.sides.value;
    const binding = form.binding.value;
    const notes = sec.sanitizeText(form.notes.value, 500);
    const file = selectedFile || els.fileInput?.files?.[0];

    if (name.length < 3) {
      showResult('<p>يرجى كتابة الاسم الكامل بشكل صحيح.</p>', true);
      form.name.focus();
      return;
    }
    if (!sec.isValidPhone(phone)) {
      showResult('<p>يرجى إدخال رقم هاتف صحيح (مثال: 07701234567).</p>', true);
      form.phone.focus();
      return;
    }
    if (!Number.isInteger(copies) || copies < 1 || copies > 200) {
      showResult('<p>عدد النسخ يجب أن يكون بين 1 و 200.</p>', true);
      form.copies.focus();
      return;
    }

    const fileCheck = await sec.verifyFileSignature(file, cfg);
    if (!fileCheck.ok) {
      showResult(`<p>${sec.escapeHtml(fileCheck.error)}</p>`, true);
      return;
    }

    els.sendBtn.disabled = true;
    const origText = els.sendBtn.textContent;
    els.sendBtn.textContent = 'جارٍ فحص ورفع الملف…';
    els.resultBox.innerHTML = '';

    try {
      const created = await api.submitOrder({
        name,
        phone,
        department,
        copies,
        color,
        sides,
        binding,
        notes
      }, file);

      lastSubmitAt = Date.now();
      const waMsg = `السلام عليكم، أرسلت طلب طباعة جديد:\nالكود: ${created.tracking_code}\nالاسم: ${name}\nالقسم: ${department}\nالنسخ: ${copies} (${color} - ${sides})`;
      const waUrl = sec.buildWhatsAppUrl(activeWhatsApp, waMsg);

      showResult(`
        <div>تم إرسال طلبك بنجاح! كود التتبع الخاص بك: <span class="result-code tabular">${sec.escapeHtml(created.tracking_code)}</span></div>
        <p class="meta-line">احتفظ بالكود أو أرسل إشعاراً سريعاً لأبو المكتبة عبر واتساب.</p>
        <div>
          <a class="btn-whatsapp" href="${sec.escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer">إرسال تفاصيل الطلب على واتساب</a>
        </div>
      `);

      form.reset();
      resetFileUI();
      await refreshDeviceOrders();
    } catch (err) {
      showResult(`<p>${sec.escapeHtml(err.message || 'حدث خطأ غير متوقع أثناء الإرسال.')}</p>`, true);
    } finally {
      els.sendBtn.disabled = false;
      els.sendBtn.textContent = origText;
    }
  }

  async function handleLookup(e) {
    e.preventDefault();
    const code = els.lookupForm.code.value.trim().toUpperCase();
    const tail = els.lookupForm.phone_tail.value.trim();

    if (!code || sec.normalizePhone(tail).length !== 4) {
      els.lookupResult.innerHTML = '<div class="result-box is-error">أدخل كود الطلب وآخر 4 أرقام من رقم الهاتف.</div>';
      return;
    }

    els.lookupResult.innerHTML = '<p class="meta-line">جارٍ البحث عن الطلب…</p>';
    try {
      const order = await api.lookupOrderStatus(code, tail);
      if (!order) {
        els.lookupResult.innerHTML = '<div class="result-box is-error">لم يتم العثور على طلب مطابق لهذه البيانات.</div>';
        return;
      }
      els.lookupResult.innerHTML = renderOrderCard(order);
    } catch (err) {
      els.lookupResult.innerHTML = `<div class="result-box is-error">${sec.escapeHtml(err.message)}</div>`;
    }
  }

  async function init() {
    populateDepartments();
    const settings = await api.getPublicSettings();
    applySettings(settings);

    // إذا دخل الزائر من رابط مباشر لقسم أو سبق وشاهد العين بهذه الجلسة
    let seen = false;
    try {
      seen = sessionStorage.getItem('lib_intro_seen') === '1';
    } catch {
      seen = false;
    }

    if (seen || window.location.hash === '#order-section' || window.location.hash === '#tracking-section') {
      enterSite(true);
    } else if (window.Scene3D) {
      window.Scene3D.pause();
    }

    els.enterBtn?.addEventListener('click', () => enterSite(false));
    els.replayEyeBtn?.addEventListener('click', replayIntro);

    els.fileInput?.addEventListener('change', () => {
      attachFile(els.fileInput.files?.[0] || null);
    });

    els.clearFileBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      resetFileUI();
    });

    // السحب والإفلات المباشر من المجلد إلى المربع
    if (els.fileDropzone) {
      let dragDepth = 0;
      const onDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepth++;
        els.fileDropzone.classList.add('is-dragover');
      };
      const onDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        els.fileDropzone.classList.add('is-dragover');
      };
      const onDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) els.fileDropzone.classList.remove('is-dragover');
      };
      const onDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepth = 0;
        els.fileDropzone.classList.remove('is-dragover');
        const dropped = e.dataTransfer?.files?.[0];
        if (dropped) attachFile(dropped);
      };

      els.fileDropzone.addEventListener('dragenter', onDragEnter);
      els.fileDropzone.addEventListener('dragover', onDragOver);
      els.fileDropzone.addEventListener('dragleave', onDragLeave);
      els.fileDropzone.addEventListener('drop', onDrop);

      els.fileDropzone.addEventListener('keydown', (e) => {
        if (e.target === els.clearFileBtn) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          els.fileInput?.click();
        }
      });
    }

    // منع المتصفح من فتح الملف في تبويب جديد إذا سقط خارج المربع بقليل
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => e.preventDefault());

    // دعم لصق الملف المنسوخ من المجلد مباشرة (Ctrl+V)
    document.addEventListener('paste', (e) => {
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        e.preventDefault();
        attachFile(files[0]);
      }
    });

    els.orderForm?.addEventListener('submit', handleOrderSubmit);
    els.lookupForm?.addEventListener('submit', handleLookup);

    await refreshDeviceOrders();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
