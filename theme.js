/**
 * مدير الوضع الليلي والنهاري (داكن / فاتح)
 * يحفظ اختيار المستخدم، يحدّث سمة الصفحة وألوان المتصفح، ويُعلم المشهد ثلاثي الأبعاد فوراً.
 */
(() => {
  const STORAGE_KEY = 'lib_theme_v1';

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // تجاهل أخطاء التخزين
    }
    return 'dark';
  }

  function applyTheme(theme) {
    const mode = theme === 'light' ? 'light' : 'dark';
    const root = document.documentElement;
    root.dataset.theme = mode;
    root.style.colorScheme = mode;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', mode === 'light' ? '#eef5ff' : '#050712');
    }

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const isLight = mode === 'light';
      btn.setAttribute('aria-pressed', String(isLight));
      btn.textContent = isLight ? '🌙 الوضع الداكن' : '☀️ الوضع الفاتح';
      btn.title = isLight ? 'التبديل إلى الوضع الداكن' : 'التبديل إلى الوضع الفاتح';
    });

    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // تجاهل
    }

    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: mode } }));
  }

  function toggleTheme() {
    const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    applyTheme(current === 'light' ? 'dark' : 'light');
  }

  function init() {
    applyTheme(getSavedTheme());
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', toggleTheme);
    });
  }

  // تطبيق السمة باكراً قدر الإمكان ثم ربط الأزرار عند جاهزية DOM
  const initial = getSavedTheme();
  document.documentElement.dataset.theme = initial;
  document.documentElement.style.colorScheme = initial;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.ThemeManager = Object.freeze({
    applyTheme,
    toggleTheme,
    getTheme: () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
  });
})();
