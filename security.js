/**
 * طبقة التحقق والأمان على مستوى المتصفح
 * تمنع حقن الأكواد (XSS)، تتحقق من البصمة الحقيقية للملفات (Magic Bytes)،
 * وتنسّق الأرقام والتواريخ بأمان.
 */
window.Security = (() => {
  const HTML_ESCAPE = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '`': '&#96;'
  };

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"'`]/g, (ch) => HTML_ESCAPE[ch]);
  }

  function sanitizeText(value, maxLen = 200) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .trim()
      .slice(0, maxLen);
  }

  function normalizePhone(raw) {
    const digits = String(raw ?? '').replace(/\D/g, '');
    return digits;
  }

  function isValidPhone(raw) {
    const digits = normalizePhone(raw);
    return digits.length >= 10 && digits.length <= 15;
  }

  function toWhatsAppInternational(raw) {
    let digits = normalizePhone(raw);
    if (!digits) return '';
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('07') && digits.length === 11) {
      return `964${digits.slice(1)}`;
    }
    if (digits.startsWith('7') && digits.length === 10) {
      return `964${digits}`;
    }
    return digits;
  }

  function buildWhatsAppUrl(phone, message) {
    const intl = toWhatsAppInternational(phone);
    if (!intl) return '#';
    return `https://wa.me/${encodeURIComponent(intl)}?text=${encodeURIComponent(message)}`;
  }

  function generateOrderCode() {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const buf = new Uint32Array(5);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(buf);
    } else {
      for (let i = 0; i < 5; i++) buf[i] = Math.floor(Math.random() * 1e6);
    }
    let code = 'LIB-';
    for (let i = 0; i < 5; i++) code += chars[buf[i] % chars.length];
    return code;
  }

  function sanitizeFileName(name) {
    const clean = String(name ?? 'file')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/_{2,}/g, '_')
      .slice(-60);
    return clean || 'document';
  }

  /**
   * التحقق من البصمة الثنائية للملف (Magic Bytes) لمنع رفع ملفات تنفيذية مقنّعة بامتداد PDF/Word
   */
  async function verifyFileSignature(file, cfg) {
    if (!file) return { ok: false, error: 'يرجى اختيار ملف للطباعة.' };

    const maxBytes = (cfg.maxFileSizeMB || 15) * 1024 * 1024;
    if (file.size <= 0) return { ok: false, error: 'الملف المختار فارغ.' };
    if (file.size > maxBytes) {
      return { ok: false, error: `حجم الملف يتجاوز الحد المسموح (${cfg.maxFileSizeMB} ميغابايت).` };
    }

    const lowerName = file.name.toLowerCase();
    const ext = cfg.allowedExtensions.find((e) => lowerName.endsWith(e));
    if (!ext) {
      return { ok: false, error: 'يُسمح فقط بملفات PDF أو Word (.pdf, .doc, .docx).' };
    }

    if (file.type && !cfg.allowedMimeTypes.includes(file.type)) {
      return { ok: false, error: 'نوع الملف غير مدعوم أمنياً.' };
    }

    const slice = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(slice);
    if (bytes.length < 4) {
      return { ok: false, error: 'الملف تالف أو غير صالح.' };
    }

    // %PDF-
    const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
    // PK\x03\x04 (DOCX is a ZIP archive)
    const isDocx = bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 0x03 && bytes[3] === 0x04;
    // D0 CF 11 E0 (OLE2 Legacy .DOC)
    const isDoc = bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0;

    if (ext === '.pdf' && !isPdf) {
      return { ok: false, error: 'محتوى الملف لا يطابق صيغة PDF الحقيقية.' };
    }
    if (ext === '.docx' && !isDocx) {
      return { ok: false, error: 'محتوى الملف لا يطابق صيغة DOCX الحقيقية.' };
    }
    if (ext === '.doc' && !isDoc) {
      return { ok: false, error: 'محتوى الملف لا يطابق صيغة DOC الحقيقية.' };
    }

    return { ok: true, ext };
  }

  function formatDate(isoString) {
    try {
      return new Intl.DateTimeFormat('ar-IQ', {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(new Date(isoString));
    } catch {
      return String(isoString || '');
    }
  }

  function formatNumber(n) {
    try {
      return new Intl.NumberFormat('en-US').format(Number(n) || 0);
    } catch {
      return String(n ?? 0);
    }
  }

  return Object.freeze({
    escapeHtml,
    sanitizeText,
    normalizePhone,
    isValidPhone,
    toWhatsAppInternational,
    buildWhatsAppUrl,
    generateOrderCode,
    sanitizeFileName,
    verifyFileSignature,
    formatDate,
    formatNumber
  });
})();
