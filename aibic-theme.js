/* Aydınlık / karanlık mod — bütün siteler için tek kaynak (ana site, Belâgat, Harita, Lehçe, YDS, İ'râb Motoru).
   <head> içinde, stil dosyalarından önce ve defer'siz yüklenir ki sayfa yanlış renkle açılıp değişmesin.
   Seçim yoksa karanlık açılır; seçim 'aibic-theme' anahtarında tutulur ve aynı alan adındaki her sayfada geçer. */
(function () {
  'use strict';
  var KEY = 'aibic-theme';
  var DEFAULT = 'dark';
  var root = document.documentElement;
  var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  /* dil: [aydınlığa geç, karanlığa geç] */
  var LABELS = {
    tr: ['Aydınlık moda geç', 'Karanlık moda geç'],
    en: ['Switch to light mode', 'Switch to dark mode'],
    ar: ['التبديل إلى الوضع الفاتح', 'التبديل إلى الوضع الداكن'],
    da: ['Skift til lyst tema', 'Skift til mørkt tema'],
    de: ['Zum hellen Modus wechseln', 'Zum dunklen Modus wechseln'],
    es: ['Cambiar al modo claro', 'Cambiar al modo oscuro'],
    fa: ['تغییر به حالت روشن', 'تغییر به حالت تیره'],
    fi: ['Vaihda vaaleaan tilaan', 'Vaihda tummaan tilaan'],
    fr: ['Passer en mode clair', 'Passer en mode sombre'],
    hi: ['लाइट मोड पर जाएँ', 'डार्क मोड पर जाएँ'],
    it: ['Passa alla modalità chiara', 'Passa alla modalità scura'],
    ja: ['ライトモードに切り替え', 'ダークモードに切り替え'],
    ko: ['라이트 모드로 전환', '다크 모드로 전환'],
    nl: ['Overschakelen naar lichte modus', 'Overschakelen naar donkere modus'],
    pt: ['Mudar para o modo claro', 'Mudar para o modo escuro'],
    ru: ['Включить светлую тему', 'Включить тёмную тему'],
    uz: ['Yorugʻ rejimga oʻtish', 'Qorongʻi rejimga oʻtish'],
    zh: ['切换到浅色模式', '切换到深色模式']
  };

  function saved() {
    try {
      var v = localStorage.getItem(KEY);
      return v === 'light' || v === 'dark' ? v : null;
    } catch (e) { return null; }
  }
  function get() { return root.dataset.theme === 'light' ? 'light' : 'dark'; }

  var metaDark = null;
  function syncMeta() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m) return;
    if (metaDark === null) metaDark = m.getAttribute('content');
    /* Araç sayfalarının üst şeridi iki modda da koyu ceviz; öbür sayfalar krem */
    m.setAttribute('content', get() === 'dark' ? metaDark : (document.querySelector('.brandbar') ? '#24180E' : '#F7F1E6'));
  }
  function syncButtons() {
    var dark = get() === 'dark';
    var l = LABELS[(root.lang || 'tr').slice(0, 2)] || LABELS.en;
    var text = l[dark ? 0 : 1];
    [].forEach.call(document.querySelectorAll('#themeBtn,[data-theme-toggle]'), function (b) {
      b.innerHTML = dark ? SUN : MOON;
      b.setAttribute('aria-label', text);
      b.title = text;
    });
  }
  function apply(t) {
    var changed = get() !== t || !root.dataset.theme;
    root.dataset.theme = t;
    syncMeta();
    syncButtons();
    if (changed) document.dispatchEvent(new CustomEvent('aibic-theme', { detail: { theme: t } }));
  }
  function set(t) {
    t = t === 'light' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, t); } catch (e) {}
    apply(t);
  }
  function toggle() { set(get() === 'dark' ? 'light' : 'dark'); }

  root.dataset.theme = saved() || DEFAULT;

  function make(cls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'theme-btn' + (cls ? ' ' + cls : '');
    b.setAttribute('data-theme-toggle', '');
    return b;
  }
  /* Düğmesi HTML'de olmayan sayfalara (ana site) yerleştirir */
  function mount() {
    if (document.querySelector('#themeBtn,[data-theme-toggle]')) return;
    var shell = document.querySelector('.nav-shell');
    if (shell) {
      var links = shell.querySelector('.nav-links');
      if (links) links.insertBefore(make(), links.querySelector('.nav-cta'));
      shell.insertBefore(make('theme-btn-mobile'), shell.querySelector('.nav-mobile-right') || shell.querySelector('.nav-toggle'));
      return;
    }
    var bar = document.querySelector('.subpage-topbar');
    if (bar) bar.appendChild(make());
  }

  function init() {
    mount();
    syncMeta();
    syncButtons();
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('#themeBtn,[data-theme-toggle]');
      if (b) toggle();
    });
    /* Dil değişince düğmenin adı da değişsin */
    new MutationObserver(syncButtons).observe(root, { attributes: true, attributeFilter: ['lang'] });
  }
  /* iPhone, basılı görünümü (:active) yalnız sayfada bir dokunma dinleyicisi varsa gösterir */
  document.addEventListener('touchstart', function () {}, { passive: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* Başka sekmede değişirse ya da geri tuşuyla önbellekten dönülürse */
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(saved() || DEFAULT); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) apply(saved() || DEFAULT); });

  window.AIBIC_THEME = { get: get, set: set, toggle: toggle };
})();
