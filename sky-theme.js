/* زر النهار/الغروب/الليل لكل الموقع */
(() => {
  const css = document.createElement('style');
  css.textContent = `
  [data-theme-toggle].sky-btn{width:96px!important;height:42px!important;min-height:42px!important;padding:0!important;border-radius:30px!important;overflow:hidden;border:2px solid #ffffff80!important;box-shadow:0 0 16px #ff9a5566}
  .sky-btn svg{display:block;width:100%;height:100%}
  .sky-btn .t,#sky-wash,#sky-wash .t{transition:opacity .9s,transform .9s}
  #sky-wash{position:fixed;inset:0;z-index:9999;pointer-events:none;opacity:0;background:linear-gradient(180deg,#2a1230,#b8402a 55%,#ffb347 75%,#1b0f0c)}
  #sky-wash.on{opacity:.93}
  #sky-wash svg{width:100%;height:100%;fill:none;stroke:#ffd9a8}
  .sky-sun{position:absolute;left:50%;top:40%;width:90px;height:90px;margin-left:-45px;border-radius:50%;background:#fff3c4;box-shadow:0 0 60px 30px #ffb34788}
  .to-night .sky-sun{animation:set 1.8s forwards}.to-day .sky-sun{animation:set 1.8s reverse forwards}
  @keyframes set{from{transform:translateY(-18vh)}to{transform:translateY(38vh)}}`;
  document.head.appendChild(css);

  const icon = (light) => `<svg viewBox="0 0 96 42" direction="ltr" aria-hidden="true">
    <rect width="96" height="42" fill="${light ? '#a9c3dc' : '#11121c'}"/>
    ${light ? '<circle cx="24" cy="15" r="9" fill="#fff3c4"/>' : '<circle cx="70" cy="15" r="9" fill="#fdfbf0"/><circle cx="74" cy="12" r="8" fill="#11121c"/>'}
    <path d="M0 31L18 24L34 31L66 24L96 31V42H0Z" fill="#1c2638" opacity=".6"/></svg>`;

  function paint() {
    const light = document.documentElement.dataset.theme === 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.classList.add('sky-btn');
      btn.innerHTML = icon(light);
      btn.setAttribute('aria-label', light ? 'التبديل إلى الوضع الداكن' : 'التبديل إلى الوضع الفاتح');
    });
  }

  let busy = false;
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-theme-toggle]') || !window.ThemeManager) return;
    e.stopImmediatePropagation();
    if (busy) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { window.ThemeManager.toggleTheme(); return; }
    busy = true;
    const wash = document.createElement('div');
    wash.id = 'sky-wash';
    wash.className = window.ThemeManager.getTheme() === 'light' ? 'to-night' : 'to-day';
    wash.innerHTML = '<svg viewBox="0 0 400 800" preserveAspectRatio="none"><path d="M-20 90C90 180 230 250 420 60" stroke-width="4"/><path d="M-20 420C200 450 190 690 420 790" stroke-width="4"/></svg><div class="sky-sun"></div>';
    document.body.appendChild(wash);
    requestAnimationFrame(() => requestAnimationFrame(() => wash.classList.add('on')));
    setTimeout(() => window.ThemeManager.toggleTheme(), 950);
    setTimeout(() => wash.classList.remove('on'), 1100);
    setTimeout(() => { wash.remove(); busy = false; }, 2100);
  }, true);

  window.addEventListener('themechange', paint);
  document.addEventListener('DOMContentLoaded', paint);
})();
