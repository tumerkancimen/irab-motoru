/* Aibic Ortak UI Bileşenleri (aibic-ui.js)
 * - Lucide Icons (çizgi ikonlar, CSP ve çevrimdışı uyumlu)
 * - 768 px altı üst başlık "Menü" düğmesi ve site bağlantı paneli
 * - 768 px altı ortak Alt Gezinme Çubuğu (YDS Kütüphanesi standardı)
 * - 768 px altı "Filtreler" alt paneli (bottom sheet)
 * - Ortak Toast bildirim sistemi
 */
(function (global) {
  'use strict';

  /* Lucide Icons — standart 24×24 stroke path tanımları */
  const LUCIDE = {
    'menu': '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    'volume-2': '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    'square': '<rect width="14" height="14" x="5" y="5" rx="2"/>',
    'sliders-horizontal': '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    'book-marked': '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><polyline points="10 2 10 10 13 7 16 10 16 2"/>',
    'library': '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
    'compass': '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    'map': '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" x2="9" y1="3" y2="18"/><line x1="15" x2="15" y1="6" y2="21"/>',
    'award': '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    'layers': '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    'sparkles': '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    'puzzle': '<path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"/>',
    'file-text': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'home': '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'help-circle': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    'bar-chart-2': '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
    'play': '<polygon points="6 3 20 12 6 21 6 3"/>',
    'pause': '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'minus': '<path d="M5 12h14"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'alert-circle': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'arrow-up-right': '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    'align-right': '<line x1="21" x2="3" y1="6" y2="6"/><line x1="21" x2="9" y1="12" y2="12"/><line x1="21" x2="7" y1="18" y2="18"/>',
    'list': '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
    'pen-tool': '<path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="m2 2 7.586 7.586"/><circle cx="11" cy="11" r="2"/>',
    'flame': '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    'shuffle': '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
    'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'
  };

  function icon(name, size) {
    const s = size || 18;
    const body = LUCIDE[name] || LUCIDE['circle'] || '<circle cx="12" cy="12" r="8"/>';
    return '<svg class="lucide" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  /* Toast bildirimi (ses hatası veya bilgi mesajları için) */
  let toastTimer = null;
  function toast(msg, isError) {
    if (!msg) return;
    let el = document.getElementById('aibicToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'aibicToast';
      el.className = 'aibic-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('is-err', !!isError);
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-on');
    }, 3400);
  }

  /* Ortak düğmelerin Arapça arayüz karşılıkları; öteki dillerde Türkçe etiket kalır */
  const AR_LABELS = { 'Menü': 'القائمة', 'Filtreler': 'التصفية', 'Uygula': 'تطبيق', 'Kapat': 'إغلاق', 'Aibic Araçları': 'أدوات Aibic', 'Bulut eşitleme için giriş yap →': 'سجّل الدخول للمزامنة السحابية ←' };
  const labelOrig = new WeakMap();
  function localizeLabels() {
    const ar = document.documentElement.lang === 'ar';
    document.querySelectorAll('.aibic-menu-btn span,.aibic-filter-trigger span,.aibic-sheet-head strong,.aibic-filter-foot button,.aibic-sync-badge a').forEach(function (el) {
      if (el.children.length) return;
      const now = el.textContent.trim();
      if (AR_LABELS[now]) labelOrig.set(el, now);
      const tr = labelOrig.get(el);
      if (!tr) return;
      const next = ar ? AR_LABELS[tr] : tr;
      if (now !== next && (now === tr || now === AR_LABELS[tr])) el.textContent = next;
    });
  }
  new MutationObserver(localizeLabels).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  document.addEventListener('DOMContentLoaded', function () {
    localizeLabels();
    new MutationObserver(localizeLabels).observe(document.body, { childList: true, subtree: true });
  });

  /* Kart kaydırma: kart parmağı izler; sola ya da sağa yeterince çekilir veya fırlatılırsa kart gider, yoksa yerine döner */
  function swipe(el, onLeft, onRight, ok) {
    let s = null, moved = false;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.style.touchAction = 'pan-y';
    el.addEventListener('pointerdown', function (e) {
      moved = false;
      if (e.button || !e.isPrimary || e.target.closest('button,a') || (ok && !ok())) return;
      s = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, lt: e.timeStamp, v: 0, dx: 0, on: false };
    });
    el.addEventListener('pointermove', function (e) {
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
        if (Math.abs(dx) < 10) return;
        s.on = moved = true;
        s.x = s.lx = e.clientX; s.lt = e.timeStamp;
        el.setPointerCapture(e.pointerId);
        return;
      }
      const dt = e.timeStamp - s.lt;
      if (dt > 0) { s.v = 0.6 * (e.clientX - s.lx) / dt + 0.4 * s.v; s.lx = e.clientX; s.lt = e.timeStamp; }
      s.dx = dx;
      el.style.translate = dx + 'px';
    });
    function drop(e) {
      if (!s || e.pointerId !== s.id) return;
      const d = s.dx, v = e.timeStamp - s.lt > 80 ? 0 : s.v, end = d + v * 150, on = s.on;
      s = null;
      if (!on) return;
      const go = e.type !== 'pointercancel' && Math.abs(end) > 80 && end * d > 0;
      const done = function () { el.style.translate = ''; if (go) (end < 0 ? onLeft : onRight)(); };
      if (calm || !el.animate) return done();
      const a = go
        ? el.animate([{ translate: d + 'px', opacity: 1 }, { translate: (end < 0 ? -1 : 1) * (Math.abs(d) + 220) + 'px', opacity: 0 }], { duration: 150, easing: 'ease-out' })
        : el.animate([{ translate: d + 'px' }, { translate: '0px' }], { duration: 280, easing: 'cubic-bezier(.32,.72,0,1)' });
      if (!go) el.style.translate = '';
      a.onfinish = go ? done : null;
    }
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    el.addEventListener('click', function (e) { if (moved) { moved = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }

  /* Alttan açılan panelin ortak davranışı: aşağı çekince kapanır, odak içeride kalır, kapanırken yeniden açılabilir */
  function sheetKit(sheet, onClass, afterClose) {
    const panel = sheet.querySelector('[role="dialog"]');
    let timer = 0, opener = null, drag = null;
    panel.tabIndex = -1;
    panel.setAttribute('aria-modal', 'true');
    function isOpen() { return !sheet.hidden && sheet.classList.contains(onClass); }
    function clearDrag() { panel.style.transition = ''; panel.style.transform = ''; }
    function open() {
      clearTimeout(timer);
      if (!isOpen()) opener = document.activeElement;
      sheet.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      panel.getBoundingClientRect(); /* geçişin baştan başlaması için */
      sheet.classList.add(onClass);
      panel.focus({ preventScroll: true });
    }
    function close() {
      if (!isOpen()) return;
      sheet.classList.remove(onClass);
      clearDrag();
      document.documentElement.style.overflow = '';
      if (opener && opener.focus && sheet.contains(document.activeElement)) opener.focus({ preventScroll: true });
      if (afterClose) afterClose();
      clearTimeout(timer);
      timer = setTimeout(function () { sheet.hidden = true; }, 280);
    }
    document.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape') return close();
      if (e.key !== 'Tab') return;
      const f = [].filter.call(panel.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex="0"]'), function (x) { return !x.disabled && x.offsetParent; });
      if (!f.length) return e.preventDefault();
      const a = document.activeElement, first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (a === first || a === panel)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !panel.contains(a))) { e.preventDefault(); first.focus(); }
    });
    panel.addEventListener('pointerdown', function (e) {
      if (!isOpen() || e.button || e.target.closest('button,a,input,select') || !e.target.closest('.aibic-sheet-grip,.sheet-grip,.aibic-sheet-head')) return;
      const m = getComputedStyle(panel).transform; /* hareket hâlindeyken tutulursa o anki yerinden sürer */
      drag = { id: e.pointerId, y: e.clientY, base: m === 'none' ? 0 : new DOMMatrix(m).m42, dy: 0, v: 0, ly: e.clientY, lt: e.timeStamp };
      drag.dy = drag.base;
      panel.setPointerCapture(e.pointerId);
      panel.style.transition = 'none';
      panel.style.transform = 'translateY(' + drag.dy + 'px)';
    });
    panel.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      const raw = drag.base + e.clientY - drag.y, dt = e.timeStamp - drag.lt;
      drag.dy = raw < 0 ? raw * 0.12 : raw;
      if (dt > 0) { drag.v = 0.6 * (e.clientY - drag.ly) / dt + 0.4 * drag.v; drag.ly = e.clientY; drag.lt = e.timeStamp; }
      panel.style.transform = 'translateY(' + drag.dy + 'px)';
    });
    function drop(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const v = e.timeStamp - drag.lt > 80 ? 0 : drag.v, end = drag.dy + v * 180, cancelled = e.type === 'pointercancel';
      drag = null;
      panel.style.transition = '';
      panel.getBoundingClientRect();
      if (!cancelled && (end > panel.offsetHeight * 0.4 || v > 0.5)) close();
      else panel.style.transform = '';
    }
    panel.addEventListener('pointerup', drop);
    panel.addEventListener('pointercancel', drop);
    return { open: open, close: close, isOpen: isOpen };
  }

  /* 768 px altı Üst Başlık "Menü" düğmesi ve açılır paneli */
  function initHeaderMenu(opts) {
    opts = opts || {};
    const bar = document.querySelector('.brandbar .in');
    if (!bar || bar.querySelector('.aibic-menu-btn')) return;

    const current = opts.current || '';
    const base = opts.base || 'https://tumerkancimen.com';
    const isLocalSub = base === '..';

    const links = opts.links || [
      { id: 'yds', label: 'YDS Arapça', href: 'https://tumerkancimen.com/yds-yokdil-arapca/' },
      { id: 'irab', label: "İ'râb Motoru", href: 'https://tumerkancimen.com/irab-motoru/' },
      { id: 'belagat', label: 'Belâgat', href: isLocalSub ? '../belagat/' : 'https://tumerkancimen.com/belagat/' },
      { id: 'fark', label: "Mâ'l-fark", href: isLocalSub ? '../fark/' : 'https://tumerkancimen.com/fark/' },
      { id: 'tarifat', label: "Ta'rîfât", href: isLocalSub ? '../tarifat/' : 'https://tumerkancimen.com/tarifat/' },
      { id: 'harita', label: 'Harita', href: isLocalSub ? '../harita/' : 'https://tumerkancimen.com/harita/' },
      { id: 'lehce', label: 'Lehçe Sözlüğü', href: isLocalSub ? '../lehce/' : 'https://tumerkancimen.com/lehce/' },
      { id: 'site', label: 'Site', href: isLocalSub ? '../index.html' : 'https://tumerkancimen.com/' }
    ];

    /* Kontrol kümesi (Dil + Tema + Menü) */
    const controlsHost = bar.querySelector('.eco-links') || bar.querySelector('.contact') || bar;
    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'aibic-menu-btn';
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-controls', 'aibicMenuSheet');
    menuBtn.setAttribute('aria-label', 'Menü');
    menuBtn.innerHTML = icon('menu', 18) + '<span>Menü</span>';
    controlsHost.appendChild(menuBtn);

    /* Menü alt/yan paneli */
    const sheet = document.createElement('div');
    sheet.id = 'aibicMenuSheet';
    sheet.className = 'aibic-sheet';
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="aibic-sheet-bg" data-close></div>' +
      '<div class="aibic-sheet-panel" role="dialog" aria-label="Site menüsü">' +
        '<div class="aibic-sheet-grip"></div>' +
        '<div class="aibic-sheet-head"><strong>Aibic Araçları</strong><button type="button" class="aibic-sheet-x" data-close aria-label="Kapat">' + icon('x', 18) + '</button></div>' +
        '<nav class="aibic-menu-list" aria-label="Diğer araçlar">' +
          links.map(function (item) {
            const isCur = item.id === current;
            return '<a href="' + item.href + '"' + (isCur ? ' aria-current="page" class="is-cur"' : '') + '><span>' + item.label + '</span>' + icon('chevron-right', 16) + '</a>';
          }).join('') +
        '</nav>' +
      '</div>';
    document.body.appendChild(sheet);

    const kit = sheetKit(sheet, 'is-on', function () { menuBtn.setAttribute('aria-expanded', 'false'); });
    function openSheet() {
      menuBtn.setAttribute('aria-expanded', 'true');
      kit.open();
    }
    const closeSheet = kit.close;

    menuBtn.addEventListener('click', function () {
      if (kit.isOpen()) closeSheet(); else openSheet();
    });
    sheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closeSheet();
    });
  }

  /* 768 px altı Ortak Alt Gezinme Çubuğu */
  function initBottomNav(items, onSelect) {
    if (!items || !items.length) return null;
    let nav = document.getElementById('aibicBottomNav');
    if (nav) nav.remove();

    nav = document.createElement('nav');
    nav.id = 'aibicBottomNav';
    nav.className = 'aibic-bnav';
    nav.setAttribute('aria-label', 'Alt gezinme');

    items.forEach(function (it, idx) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.bnav = it.id;
      btn.className = idx === 0 ? 'on' : '';
      btn.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
      btn.innerHTML = icon(it.icon || 'layers', 20) + '<span>' + it.label + '</span>';
      btn.addEventListener('click', function () {
        setActive(it.id);
        if (typeof onSelect === 'function') onSelect(it.id);
      });
      nav.appendChild(btn);
    });

    document.body.appendChild(nav);
    document.body.classList.add('has-bnav');

    function setActive(id) {
      nav.querySelectorAll('button[data-bnav]').forEach(function (b) {
        const active = b.dataset.bnav === id;
        b.classList.toggle('on', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    // Arapça arayüzde Arapça etiket (it.ar); öteki dillerde varsayılan etiket kalır
    function relabel() {
      const ar = document.documentElement.lang === 'ar';
      items.forEach(function (it) {
        const span = nav.querySelector('button[data-bnav="' + it.id + '"] span');
        if (span && it.ar) span.textContent = ar ? it.ar : it.label;
      });
    }
    relabel();
    new MutationObserver(relabel).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    return { el: nav, setActive: setActive };
  }

  /* 768 px altı "Filtreler" alt paneli (Bottom Sheet) */
  function initFilterSheet(opts) {
    opts = opts || {};
    const triggerMount = typeof opts.triggerMount === 'string' ? document.querySelector(opts.triggerMount) : opts.triggerMount;
    const contentNodes = (opts.nodes || []).map(function (n) {
      return typeof n === 'string' ? document.querySelector(n) : n;
    }).filter(Boolean);
    if (!triggerMount || !contentNodes.length) return null;

    /* Mevcut yerde tutucu (placeholder) bırak: masaüstünde geri döner */
    const placeholders = contentNodes.map(function (node) {
      const ph = document.createComment('aibic-filter-ph');
      node.parentNode.insertBefore(ph, node);
      return { node: node, ph: ph };
    });

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'aibic-filter-trigger';
    trigger.innerHTML = icon('sliders-horizontal', 16) + '<span>' + (opts.label || 'Filtreler') + '</span>';
    triggerMount.appendChild(trigger);

    const sheet = document.createElement('div');
    sheet.className = 'aibic-sheet aibic-filter-sheet';
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="aibic-sheet-bg" data-close></div>' +
      '<div class="aibic-sheet-panel" role="dialog" aria-label="' + (opts.label || 'Filtreler') + '">' +
        '<div class="aibic-sheet-grip"></div>' +
        '<div class="aibic-sheet-head"><strong>' + (opts.label || 'Filtreler') + '</strong><button type="button" class="aibic-sheet-x" data-close aria-label="Kapat">' + icon('x', 18) + '</button></div>' +
        '<div class="aibic-filter-body"></div>' +
        '<div class="aibic-filter-foot"><button type="button" class="aibic-primary-btn" data-close>Uygula</button></div>' +
      '</div>';
    document.body.appendChild(sheet);
    const body = sheet.querySelector('.aibic-filter-body');

    const kit = sheetKit(sheet, 'is-on');
    const mq = window.matchMedia('(max-width: 768px)');
    function syncPlacement() {
      if (mq.matches) {
        placeholders.forEach(function (item) {
          body.appendChild(item.node);
        });
      } else {
        placeholders.forEach(function (item) {
          if (item.ph.parentNode) item.ph.parentNode.insertBefore(item.node, item.ph.nextSibling);
        });
        kit.close();
        sheet.hidden = true;
      }
    }
    syncPlacement();
    if (mq.addEventListener) mq.addEventListener('change', syncPlacement);
    else if (mq.addListener) mq.addListener(syncPlacement);

    const open = kit.open, close = kit.close;

    trigger.addEventListener('click', open);
    sheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) close();
    });

    return { trigger: trigger, sheet: sheet, open: open, close: close };
  }

  global.AIBIC_UI = {
    icon: icon,
    toast: toast,
    initHeaderMenu: initHeaderMenu,
    initBottomNav: initBottomNav,
    initFilterSheet: initFilterSheet,
    sheetKit: sheetKit,
    swipe: swipe
  };
})(window);
