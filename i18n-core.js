/* Aibic / Tümerkan Çimen — Ortak 17 Dilli Çoklu Dil Çekirdeği (i18n-core.js)
 * Tüm ekosistemde (tumerkancimen.com, Harita, Belâgat, Lehçe, Aibic, İ'râb Motoru, YDS Arapça)
 * tek localStorage anahtarı ('aibic-lang') ve '?lang=' parametresi ile eşzamanlı çalışır.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'aibic-lang';

  var LANGS = [
    { code: 'tr', short: 'TR', name: 'Türkçe',     enName: 'Turkish',    dir: 'ltr' },
    { code: 'en', short: 'EN', name: 'English',    enName: 'English',    dir: 'ltr' },
    { code: 'ar', short: 'ع',  name: 'العربية',    enName: 'Arabic',     dir: 'rtl' },
    { code: 'fa', short: 'فا', name: 'فارسی',      enName: 'Persian',    dir: 'rtl' },
    { code: 'de', short: 'DE', name: 'Deutsch',    enName: 'German',     dir: 'ltr' },
    { code: 'it', short: 'IT', name: 'Italiano',   enName: 'Italian',    dir: 'ltr' },
    { code: 'fr', short: 'FR', name: 'Français',   enName: 'French',     dir: 'ltr' },
    { code: 'ru', short: 'RU', name: 'Русский',    enName: 'Russian',    dir: 'ltr' },
    { code: 'uz', short: 'UZ', name: 'Oʻzbekcha',  enName: 'Uzbek',      dir: 'ltr' },
    { code: 'nl', short: 'NL', name: 'Nederlands', enName: 'Dutch',      dir: 'ltr' },
    { code: 'es', short: 'ES', name: 'Español',    enName: 'Spanish',    dir: 'ltr' },
    { code: 'fi', short: 'FI', name: 'Suomi',      enName: 'Finnish',    dir: 'ltr' },
    { code: 'da', short: 'DA', name: 'Dansk',      enName: 'Danish',     dir: 'ltr' },
    { code: 'hi', short: 'HI', name: 'हिन्दी',      enName: 'Hindi',      dir: 'ltr' },
    { code: 'zh', short: 'ZH', name: '中文',        enName: 'Chinese',    dir: 'ltr' },
    { code: 'ja', short: 'JA', name: '日本語',      enName: 'Japanese',   dir: 'ltr' },
    { code: 'ko', short: 'KO', name: '한국어',      enName: 'Korean',     dir: 'ltr' },
    { code: 'pt', short: 'PT', name: 'Português',  enName: 'Portuguese', dir: 'ltr' }
  ];

  var MAP = {};
  for (var i = 0; i < LANGS.length; i++) MAP[LANGS[i].code] = LANGS[i];

  function isValid(code) {
    return !!(code && Object.prototype.hasOwnProperty.call(MAP, code));
  }

  function readUrlLang() {
    try {
      var p = new URLSearchParams(global.location.search).get('lang');
      if (p) {
        p = p.toLowerCase().slice(0, 2);
        if (isValid(p)) return p;
      }
    } catch (_) {}
    return null;
  }

  function readStoredLang() {
    try {
      var v = global.localStorage.getItem(STORAGE_KEY);
      if (isValid(v)) return v;
    } catch (_) {}
    return null;
  }

  function saveStoredLang(code) {
    try {
      global.localStorage.setItem(STORAGE_KEY, code);
    } catch (_) {}
  }

  var currentLang = null;
  var listeners = [];
  var pickers = [];

  function resolveInitialLang(defaultLang) {
    var fromUrl = readUrlLang();
    if (fromUrl) {
      saveStoredLang(fromUrl);
      return fromUrl;
    }
    var stored = readStoredLang();
    if (stored) return stored;
    if (isValid(defaultLang)) return defaultLang;
    var docLang = (document.documentElement.getAttribute('lang') || '').toLowerCase().slice(0, 2);
    if (isValid(docLang)) return docLang;
    return 'tr';
  }

  function applyHtmlAttrs(code) {
    var info = MAP[code] || MAP.tr;
    document.documentElement.lang = info.code;
    document.documentElement.dir = info.dir;
    document.documentElement.setAttribute('data-lang', info.code);
  }

  function refreshAllPickers() {
    var info = MAP[currentLang] || MAP.tr;
    for (var i = 0; i < pickers.length; i++) {
      var p = pickers[i];
      if (p.codeEl) {
        p.codeEl.textContent = info.short;
        p.codeEl.setAttribute('lang', info.code);
      }
      if (p.btnEl) {
        p.btnEl.setAttribute('title', info.name);
        p.btnEl.setAttribute('aria-label', 'Language: ' + info.name);
      }
      var items = p.root.querySelectorAll('[data-lp-code]');
      for (var j = 0; j < items.length; j++) {
        var active = items[j].getAttribute('data-lp-code') === currentLang;
        items[j].setAttribute('aria-current', active ? 'true' : 'false');
        items[j].classList.toggle('is-active', active);
      }
    }
  }

  function getLang(defaultLang) {
    if (!currentLang) {
      currentLang = resolveInitialLang(defaultLang);
    }
    return currentLang;
  }

  function setLang(code, opts) {
    if (!isValid(code)) return false;
    opts = opts || {};
    var changed = currentLang !== code;
    currentLang = code;
    if (opts.persist !== false) saveStoredLang(code);
    applyHtmlAttrs(code);
    refreshAllPickers();

    if (opts.updateUrl !== false) {
      try {
        var u = new URL(global.location.href);
        if (u.searchParams.has('lang')) {
          u.searchParams.set('lang', code);
          global.history.replaceState(null, '', u.toString());
        }
      } catch (_) {}
    }

    if (changed || opts.force) {
      var info = MAP[code];
      for (var i = 0; i < listeners.length; i++) {
        try { listeners[i](code, info); } catch (e) { console.error('[i18n]', e); }
      }
      try {
        global.dispatchEvent(new CustomEvent('aibic:langchange', { detail: { lang: code, info: info } }));
      } catch (_) {}
    }
    return true;
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  /* ---- CSS Injection ---- */
  var stylesInjected = false;
  function injectStyles() {
    if (stylesInjected || document.getElementById('aibic-lp-styles')) {
      stylesInjected = true;
      return;
    }
    stylesInjected = true;
    var css = [
      '.aibic-lp{position:relative;display:inline-flex;align-items:center;font-family:inherit;z-index:80}',
      '.aibic-lp-btn{display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:999px;border:1px solid var(--lp-border,rgba(214,176,94,.32));background:var(--lp-bg,rgba(12,9,6,.62));color:var(--lp-ink,#F3E9DB);font-size:12px;font-weight:600;letter-spacing:.04em;cursor:pointer;line-height:1.1;white-space:nowrap;transition:border-color .18s,background .18s,color .18s}',
      '.aibic-lp-btn:hover,.aibic-lp-btn[aria-expanded="true"]{border-color:var(--lp-accent,#D6B05E);color:var(--lp-accent,#F3D992);background:var(--lp-bg-hover,rgba(214,176,94,.14))}',
      '.aibic-lp-btn svg{width:14px;height:14px;flex-shrink:0;opacity:.88}',
      '.aibic-lp-btn .lp-caret{width:11px;height:11px;opacity:.7;transition:transform .18s}',
      '.aibic-lp-btn[aria-expanded="true"] .lp-caret{transform:rotate(180deg)}',
      '.aibic-lp-code{min-width:1.4em;text-align:center}',
      '.aibic-lp-menu{position:absolute;top:calc(100% + 8px);inset-inline-end:0;width:min(360px,calc(100vw - 24px));max-height:min(72vh,420px);overflow-y:auto;padding:8px;border-radius:14px;border:1px solid var(--lp-menu-border,rgba(214,176,94,.34));background:var(--lp-menu-bg,rgba(14,11,8,.97));backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 18px 46px rgba(0,0,0,.48);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;z-index:9999}',
      '.aibic-lp-menu[hidden]{display:none!important}',
      '.aibic-lp-menu.align-start{inset-inline-end:auto;inset-inline-start:0}',
      '.aibic-lp-item{display:flex;align-items:center;gap:7px;width:100%;padding:7px 9px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--lp-menu-ink,#EDE3D4);font-size:12.5px;text-align:start;cursor:pointer;line-height:1.2;transition:background .14s,border-color .14s,color .14s;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
      '.aibic-lp-item:hover{background:var(--lp-item-hover,rgba(214,176,94,.12));color:var(--lp-accent,#F3D992)}',
      '.aibic-lp-item.is-active{background:var(--lp-item-active,rgba(214,176,94,.18));border-color:var(--lp-accent,rgba(214,176,94,.48));color:var(--lp-accent,#F3D992);font-weight:700}',
      '.aibic-lp-tag{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:20px;padding:0 4px;border-radius:5px;background:var(--lp-tag-bg,rgba(214,176,94,.12));color:var(--lp-accent,#D6B05E);font-size:10.5px;font-weight:700;letter-spacing:.04em;flex-shrink:0}',
      '.aibic-lp-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      /* Grid mode for mobile drawers */
      '.aibic-lp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;width:100%;padding:8px 4px}',
      '.aibic-lp-grid .aibic-lp-item{padding:7px 6px;font-size:12px;border:1px solid var(--lp-border,rgba(214,176,94,.18));justify-content:flex-start}',
      '.aibic-lp-grid .aibic-lp-tag{min-width:22px;font-size:10px}',
      /* Aydınlık mod; koyu şerit ve fotoğraf üstündeki düğme karanlık hâliyle kalır */
      'html[data-theme="light"] .aibic-lp-btn,.lp-light .aibic-lp-btn{--lp-bg:rgba(255,251,243,.92);--lp-ink:#2B1D12;--lp-border:rgba(66,44,24,.24);--lp-accent:#74400E;--lp-bg-hover:rgba(143,82,22,.10)}',
      'html[data-theme="light"] :is(.brandbar,.on-ph) .aibic-lp-btn{--lp-bg:initial;--lp-ink:initial;--lp-border:initial;--lp-accent:initial;--lp-bg-hover:initial}',
      'html[data-theme="light"] .aibic-lp-menu,html[data-theme="light"] .aibic-lp-grid,.lp-light .aibic-lp-menu{--lp-menu-bg:rgba(255,251,243,.98);--lp-menu-ink:#2B1D12;--lp-menu-border:rgba(66,44,24,.24);--lp-border:rgba(66,44,24,.20);--lp-accent:#74400E;--lp-item-hover:rgba(143,82,22,.08);--lp-item-active:rgba(143,82,22,.14);--lp-tag-bg:rgba(143,82,22,.11)}',
      /* Script-aware system font fallbacks (100% CSP & offline safe) */
      'html[lang="zh"] body{font-family:"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif}',
      'html[lang="ja"] body{font-family:"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","Noto Sans JP",system-ui,sans-serif}',
      'html[lang="ko"] body{font-family:"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif}',
      'html[lang="hi"] body{font-family:"Kohinoor Devanagari","Noto Sans Devanagari","Devanagari Sangam MN",system-ui,sans-serif}',
      'html[lang="ru"] body{font-family:"SF Pro Text","Segoe UI",Roboto,"Noto Sans",system-ui,sans-serif}',
      'html[lang="zh"] .hero-title,html[lang="ja"] .hero-title,html[lang="ko"] .hero-title,html[lang="hi"] .hero-title{font-family:inherit;letter-spacing:0}',
      '@media (max-width:600px){.aibic-lp-btn{padding:5px 8px;font-size:11.5px;gap:4px}.aibic-lp-btn svg{width:13px;height:13px}.aibic-lp-menu{position:fixed!important;left:12px!important;right:12px!important;inset-inline-start:12px!important;inset-inline-end:12px!important;width:auto!important;max-height:min(68svh,420px);grid-template-columns:repeat(2,minmax(0,1fr))}.aibic-lp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'aibic-lp-styles';
    st.textContent = css;
    document.head.appendChild(st);
  }

  var GLOBE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
  var CARET_SVG = '<svg class="lp-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  var openMenuRef = null;
  function closeOpenMenu() {
    if (!openMenuRef) return;
    openMenuRef.menu.hidden = true;
    openMenuRef.btn.setAttribute('aria-expanded', 'false');
    openMenuRef = null;
  }

  document.addEventListener('click', function (e) {
    if (openMenuRef && !openMenuRef.root.contains(e.target)) closeOpenMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeOpenMenu();
  });

  function mountPicker(container, opts) {
    if (!container) return null;
    injectStyles();
    opts = opts || {};
    var active = getLang(opts.defaultLang);
    var info = MAP[active] || MAP.tr;

    if (opts.mode === 'grid') {
      var grid = document.createElement('div');
      grid.className = 'aibic-lp-grid';
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', 'Language');
      for (var g = 0; g < LANGS.length; g++) {
        (function (L) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'aibic-lp-item' + (L.code === active ? ' is-active' : '');
          b.setAttribute('data-lp-code', L.code);
          b.setAttribute('lang', L.code);
          b.setAttribute('aria-current', L.code === active ? 'true' : 'false');
          b.innerHTML = '<span class="aibic-lp-tag">' + L.short + '</span><span class="aibic-lp-name">' + L.name + '</span>';
          b.addEventListener('click', function () {
            if (typeof opts.onSelect === 'function') opts.onSelect(L.code);
            else setLang(L.code);
          });
          grid.appendChild(b);
        })(LANGS[g]);
      }
      container.innerHTML = '';
      container.appendChild(grid);
      var recG = { root: grid, btnEl: null, codeEl: null };
      pickers.push(recG);
      return recG;
    }

    var wrap = document.createElement('div');
    wrap.className = 'aibic-lp' + (opts.light ? ' lp-light' : '');

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'aibic-lp-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('title', info.name);
    btn.setAttribute('aria-label', 'Language: ' + info.name);
    btn.innerHTML = GLOBE_SVG + '<span class="aibic-lp-code" lang="' + info.code + '">' + info.short + '</span>' + CARET_SVG;

    var menu = document.createElement('div');
    menu.className = 'aibic-lp-menu' + (opts.align === 'start' ? ' align-start' : '');
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    for (var i = 0; i < LANGS.length; i++) {
      (function (L) {
        var it = document.createElement('button');
        it.type = 'button';
        it.className = 'aibic-lp-item' + (L.code === active ? ' is-active' : '');
        it.setAttribute('role', 'option');
        it.setAttribute('data-lp-code', L.code);
        it.setAttribute('lang', L.code);
        it.setAttribute('aria-current', L.code === active ? 'true' : 'false');
        it.innerHTML = '<span class="aibic-lp-tag">' + L.short + '</span><span class="aibic-lp-name">' + L.name + '</span>';
        it.addEventListener('click', function () {
          closeOpenMenu();
          if (typeof opts.onSelect === 'function') opts.onSelect(L.code);
          else setLang(L.code);
        });
        menu.appendChild(it);
      })(LANGS[i]);
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = menu.hidden;
      closeOpenMenu();
      if (willOpen) {
        menu.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        openMenuRef = { root: wrap, btn: btn, menu: menu };
        // Keep menu inside viewport
        try {
          var btnRect = btn.getBoundingClientRect();
          if (global.innerWidth <= 600) {
            var topPx = Math.min(btnRect.bottom + 8, global.innerHeight - 240);
            menu.style.top = Math.max(12, topPx) + 'px';
          } else {
            menu.style.top = '';
            var rect = menu.getBoundingClientRect();
            if (rect.left < 8) {
              menu.classList.add('align-start');
            } else if (rect.right > global.innerWidth - 8) {
              menu.classList.remove('align-start');
            }
          }
        } catch (_) {}
      }
    });

    wrap.appendChild(btn);
    wrap.appendChild(menu);
    if (opts.replace !== false) container.innerHTML = '';
    container.appendChild(wrap);

    var rec = { root: wrap, btnEl: btn, codeEl: btn.querySelector('.aibic-lp-code') };
    pickers.push(rec);
    return rec;
  }

  /* ---- Lazy JSON Dictionary Loader ---- */
  function createLoader(baseUrl, version) {
    var cache = {};
    var v = version ? ('?v=' + encodeURIComponent(version)) : '';
    var cleanBase = String(baseUrl || '').replace(/\/+$/, '');
    return function load(lang) {
      if (!isValid(lang) || lang === 'tr') return Promise.resolve(null);
      if (cache[lang]) return cache[lang];
      var url = cleanBase + '/' + lang + '.json' + v;
      cache[lang] = fetch(url, { credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .catch(function (err) {
          console.warn('[i18n] load failed:', url, err);
          delete cache[lang];
          return null;
        });
      return cache[lang];
    };
  }

  /* ---- DOM Translator (preserves original TR DOM for zero-cost restore) ---- */
  var origMeta = { captured: false, title: '', desc: '' };

  function applyDom(dict, root) {
    root = root || document;
    if (!origMeta.captured && root === document) {
      origMeta.captured = true;
      origMeta.title = document.title || '';
      var md = document.querySelector('meta[name="description"]');
      origMeta.desc = md ? (md.getAttribute('content') || '') : '';
    }

    if (root === document) {
      if (dict && dict._title) document.title = dict._title;
      else if (!dict && origMeta.title) document.title = origMeta.title;

      var mdEl = document.querySelector('meta[name="description"]');
      if (mdEl) {
        if (dict && dict._desc) mdEl.setAttribute('content', dict._desc);
        else if (!dict && origMeta.desc) mdEl.setAttribute('content', origMeta.desc);
      }
    }

    var els, k, el, val;

    els = root.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) {
      el = els[i];
      if (el.__i18nOrigText === undefined) el.__i18nOrigText = el.textContent;
      k = el.getAttribute('data-i18n');
      val = dict && Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
      el.textContent = val !== null ? val : el.__i18nOrigText;
    }

    els = root.querySelectorAll('[data-i18n-html]');
    for (var j = 0; j < els.length; j++) {
      el = els[j];
      if (el.__i18nOrigHtml === undefined) el.__i18nOrigHtml = el.innerHTML;
      k = el.getAttribute('data-i18n-html');
      val = dict && Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
      el.innerHTML = val !== null ? val : el.__i18nOrigHtml;
    }

    els = root.querySelectorAll('[data-i18n-ph]');
    for (var p = 0; p < els.length; p++) {
      el = els[p];
      if (el.__i18nOrigPh === undefined) el.__i18nOrigPh = el.getAttribute('placeholder') || '';
      k = el.getAttribute('data-i18n-ph');
      val = dict && Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
      el.setAttribute('placeholder', val !== null ? val : el.__i18nOrigPh);
    }

    els = root.querySelectorAll('[data-i18n-aria]');
    for (var a = 0; a < els.length; a++) {
      el = els[a];
      if (el.__i18nOrigAria === undefined) el.__i18nOrigAria = el.getAttribute('aria-label') || '';
      k = el.getAttribute('data-i18n-aria');
      val = dict && Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
      el.setAttribute('aria-label', val !== null ? val : el.__i18nOrigAria);
    }

    els = root.querySelectorAll('[data-i18n-title]');
    for (var t = 0; t < els.length; t++) {
      el = els[t];
      if (el.__i18nOrigTitle === undefined) el.__i18nOrigTitle = el.getAttribute('title') || '';
      k = el.getAttribute('data-i18n-title');
      val = dict && Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
      el.setAttribute('title', val !== null ? val : el.__i18nOrigTitle);
    }

    els = root.querySelectorAll('[data-i18n-copied]');
    for (var c = 0; c < els.length; c++) {
      el = els[c];
      if (el.__i18nOrigCopied === undefined) el.__i18nOrigCopied = el.getAttribute('data-copied') || '';
      k = el.getAttribute('data-i18n-copied');
      val = dict && Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
      el.setAttribute('data-copied', val !== null ? val : el.__i18nOrigCopied);
    }
  }

  /* Sync across tabs/windows */
  global.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY && isValid(e.newValue) && e.newValue !== currentLang) {
      setLang(e.newValue, { persist: false, updateUrl: false });
    }
  });

  global.AIBIC_I18N = {
    LANGS: LANGS,
    MAP: MAP,
    STORAGE_KEY: STORAGE_KEY,
    isValid: isValid,
    getLang: getLang,
    setLang: setLang,
    onChange: onChange,
    injectStyles: injectStyles,
    mountPicker: mountPicker,
    createLoader: createLoader,
    applyDom: applyDom,
    applyHtmlAttrs: applyHtmlAttrs
  };
})(window);
