/**
 * طبقة الاتصال بقاعدة البيانات والتخزين والمصادقة (Supabase Free Tier)
 * مع وضع معاينة محلي تلقائي عند عدم إدخال مفاتيح Supabase بعد، حتى يمكنك تجربة كل الواجهات مباشرة.
 */
window.Backend = (() => {
  const cfg = window.LibraryConfig;
  const sec = window.Security;

  const SESSION_KEY = 'lib_admin_session_v1';
  const LOCAL_ORDERS_KEY = 'lib_local_orders_v1';
  const LOCAL_SETTINGS_KEY = 'lib_local_settings_v1';
  const DEVICE_CODES_KEY = 'lib_device_order_codes_v1';

  function isCloudConfigured() {
    return Boolean(
      cfg.supabaseUrl &&
      cfg.supabaseAnonKey &&
      cfg.supabaseUrl.startsWith('https://') &&
      !cfg.supabaseUrl.includes('YOUR_PROJECT')
    );
  }

  function getStoredSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setStoredSession(session) {
    try {
      if (!session) sessionStorage.removeItem(SESSION_KEY);
      else sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // تجاهل أخطاء التخزين
    }
  }

  function getLocalOrders() {
    try {
      const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLocalOrders(list) {
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(list));
  }

  function getDeviceTrackingList() {
    try {
      const raw = localStorage.getItem(DEVICE_CODES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveDeviceTrackingItem(code, phoneTail) {
    const list = getDeviceTrackingList().filter((item) => item.code !== code);
    list.unshift({ code, phoneTail });
    localStorage.setItem(DEVICE_CODES_KEY, JSON.stringify(list.slice(0, 15)));
  }

  async function supaFetch(path, options = {}, useAdminAuth = false) {
    const headers = {
      apikey: cfg.supabaseAnonKey,
      ...(options.headers || {})
    };

    if (useAdminAuth) {
      const session = getStoredSession();
      if (!session || !session.access_token) {
        throw new Error('انتهت جلسة الأدمن. يرجى تسجيل الدخول مجدداً.');
      }
      headers.Authorization = `Bearer ${session.access_token}`;
    } else if (!headers.Authorization) {
      headers.Authorization = `Bearer ${cfg.supabaseAnonKey}`;
    }

    const res = await fetch(`${cfg.supabaseUrl.replace(/\/$/, '')}${path}`, {
      ...options,
      headers
    });

    if (!res.ok) {
      let msg = `خطأ في الخادم (${res.status})`;
      try {
        const body = await res.json();
        msg = body.message || body.error_description || body.msg || msg;
      } catch {
        // إبقاء الرسالة الافتراضية
      }
      throw new Error(msg);
    }

    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // =================== الإعدادات ===================
  async function getPublicSettings() {
    if (!isCloudConfigured()) {
      try {
        const saved = JSON.parse(localStorage.getItem(LOCAL_SETTINGS_KEY) || '{}');
        return {
          library_name: saved.library_name || cfg.libraryName,
          whatsapp_number: saved.whatsapp_number || cfg.defaultWhatsApp
        };
      } catch {
        return { library_name: cfg.libraryName, whatsapp_number: cfg.defaultWhatsApp };
      }
    }

    try {
      const rows = await supaFetch('/rest/v1/library_settings?id=eq.1&select=library_name,whatsapp_number');
      if (Array.isArray(rows) && rows[0]) return rows[0];
    } catch {
      // الرجوع للإعدادات الافتراضية عند تعذر القراءة
    }
    return { library_name: cfg.libraryName, whatsapp_number: cfg.defaultWhatsApp };
  }

  async function savePublicSettings(libraryName, whatsappNumber) {
    const cleanName = sec.sanitizeText(libraryName, 80) || cfg.libraryName;
    const cleanWa = sec.toWhatsAppInternational(whatsappNumber) || cfg.defaultWhatsApp;

    if (!isCloudConfigured()) {
      localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify({
        library_name: cleanName,
        whatsapp_number: cleanWa
      }));
      return { library_name: cleanName, whatsapp_number: cleanWa };
    }

    await supaFetch('/rest/v1/library_settings?id=eq.1', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ library_name: cleanName, whatsapp_number: cleanWa })
    }, true);

    return { library_name: cleanName, whatsapp_number: cleanWa };
  }

  // =================== طلبات الزبائن ===================
  async function submitOrder(payload, file) {
    const trackingCode = sec.generateOrderCode();
    const phoneDigits = sec.normalizePhone(payload.phone);
    const phoneTail = phoneDigits.slice(-4);
    const safeName = sec.sanitizeFileName(file.name);
    const storagePath = `orders/${trackingCode}-${Date.now()}-${safeName}`;

    const record = {
      tracking_code: trackingCode,
      customer_name: sec.sanitizeText(payload.name, 100),
      phone: phoneDigits,
      phone_tail: phoneTail,
      department: sec.sanitizeText(payload.department, 80),
      copies: Math.min(200, Math.max(1, Number(payload.copies) || 1)),
      color: payload.color === 'ملون' ? 'ملون' : 'أسود وأبيض',
      sides: payload.sides === 'وجهين' ? 'وجهين' : 'وجه واحد',
      binding: sec.sanitizeText(payload.binding || 'بدون', 40),
      notes: sec.sanitizeText(payload.notes, 500),
      file_name: sec.sanitizeText(file.name, 140),
      file_size: file.size,
      file_path: storagePath,
      status: 'pending'
    };

    if (!isCloudConfigured()) {
      const localItem = {
        ...record,
        id: trackingCode,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      const list = getLocalOrders();
      list.unshift(localItem);
      saveLocalOrders(list.slice(0, 100));
      saveDeviceTrackingItem(trackingCode, phoneTail);
      return localItem;
    }

    // 1. رفع الملف إلى Bucket خاص محمي
    const uploadUrl = `${cfg.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/${encodeURIComponent(cfg.storageBucket)}/${storagePath}`;
    const uploadRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'false'
      },
      body: file
    });

    if (!uploadRes.ok) {
      throw new Error('تعذر رفع الملف إلى الخادم. تأكد من إعداد Bucket التخزين في Supabase.');
    }

    // 2. حفظ الطلب في الجدول المحمي بسياسات RLS
    try {
      await supaFetch('/rest/v1/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(record)
      });
    } catch (err) {
      throw new Error(`تم رفع الملف ولكن تعذر تسجيل الطلب: ${err.message}`);
    }

    saveDeviceTrackingItem(trackingCode, phoneTail);
    return { ...record, created_at: new Date().toISOString() };
  }

  async function lookupOrderStatus(code, phoneTail) {
    const cleanCode = sec.sanitizeText(code, 20).toUpperCase();
    const cleanTail = sec.normalizePhone(phoneTail).slice(-4);
    if (!cleanCode || cleanTail.length !== 4) return null;

    if (!isCloudConfigured()) {
      const found = getLocalOrders().find(
        (o) => o.tracking_code === cleanCode && o.phone_tail === cleanTail
      );
      if (!found) return null;
      return {
        tracking_code: found.tracking_code,
        status: found.status,
        department: found.department,
        copies: found.copies,
        color: found.color,
        sides: found.sides,
        binding: found.binding,
        file_name: found.file_name,
        created_at: found.created_at,
        updated_at: found.updated_at
      };
    }

    const data = await supaFetch('/rest/v1/rpc/get_order_status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: cleanCode, p_phone_tail: cleanTail })
    });

    if (Array.isArray(data)) return data[0] || null;
    return data || null;
  }

  async function getDeviceOrders() {
    const items = getDeviceTrackingList();
    const results = [];
    for (const item of items.slice(0, 6)) {
      try {
        const res = await lookupOrderStatus(item.code, item.phoneTail);
        if (res) results.push(res);
      } catch {
        // تجاهل الطلب الفردي عند تعذر جلبه
      }
    }
    return results;
  }

  // =================== مصادقة وإدارة الأدمن ===================
  async function adminSignIn(email, password) {
    if (!isCloudConfigured()) {
      const demoSession = {
        access_token: 'local-preview',
        user: { email: email || 'admin@local.preview' },
        isLocalPreview: true
      };
      setStoredSession(demoSession);
      return demoSession;
    }

    const data = await supaFetch('/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password })
    });

    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      user: data.user
    };
    setStoredSession(session);

    // التحقق من صلاحية الأدمن في جدول admin_users عبر جلب أول سجل
    await supaFetch('/rest/v1/orders?select=id&limit=1', {}, true);
    return session;
  }

  async function adminSignOut() {
    const session = getStoredSession();
    if (isCloudConfigured() && session && session.access_token) {
      try {
        await supaFetch('/auth/v1/logout', { method: 'POST' }, true);
      } catch {
        // مسح الجلسة محلياً بكل الأحوال
      }
    }
    setStoredSession(null);
  }

  async function getAdminSession() {
    const session = getStoredSession();
    if (!session) return null;
    if (!isCloudConfigured()) return session;

    try {
      await supaFetch('/auth/v1/user', {}, true);
      return session;
    } catch {
      setStoredSession(null);
      return null;
    }
  }

  async function adminListOrders() {
    if (!isCloudConfigured()) {
      return getLocalOrders();
    }
    return supaFetch('/rest/v1/orders?select=*&order=created_at.desc&limit=200', {}, true);
  }

  async function adminUpdateStatus(orderId, newStatus) {
    const allowed = ['pending', 'printing', 'ready', 'cancelled'];
    if (!allowed.includes(newStatus)) throw new Error('حالة غير صالحة.');

    if (!isCloudConfigured()) {
      const list = getLocalOrders().map((o) =>
        o.id === orderId ? { ...o, status: newStatus, updated_at: new Date().toISOString() } : o
      );
      saveLocalOrders(list);
      return true;
    }

    await supaFetch(`/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ status: newStatus, updated_at: new Date().toISOString() })
    }, true);
    return true;
  }

  async function adminDeleteOrder(orderId, filePath) {
    if (!isCloudConfigured()) {
      const list = getLocalOrders().filter((o) => o.id !== orderId);
      saveLocalOrders(list);
      return true;
    }

    if (filePath) {
      try {
        await supaFetch(`/storage/v1/object/${encodeURIComponent(cfg.storageBucket)}/${filePath}`, {
          method: 'DELETE'
        }, true);
      } catch {
        // متابعة حذف السجل حتى لو لم يوجد الملف
      }
    }

    await supaFetch(`/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: 'DELETE'
    }, true);
    return true;
  }

  async function adminGetSignedFileUrl(filePath) {
    if (!isCloudConfigured()) {
      throw new Error('تحميل الملفات الحقيقية يعمل بعد ربط Supabase المجاني في ملف config.js.');
    }
    const data = await supaFetch(`/storage/v1/object/sign/${encodeURIComponent(cfg.storageBucket)}/${filePath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 300 })
    }, true);

    if (!data || !data.signedURL) throw new Error('تعذر توليد رابط تحميل آمن للملف.');
    return `${cfg.supabaseUrl.replace(/\/$/, '')}/storage/v1${data.signedURL}`;
  }

  return Object.freeze({
    isCloudConfigured,
    getPublicSettings,
    savePublicSettings,
    submitOrder,
    lookupOrderStatus,
    getDeviceOrders,
    adminSignIn,
    adminSignOut,
    getAdminSession,
    adminListOrders,
    adminUpdateStatus,
    adminDeleteOrder,
    adminGetSignedFileUrl
  });
})();
