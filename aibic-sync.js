/* Ortak Aibic Ekosistem Bulut Senkronizasyonu (Supabase user_data tablosu, yds-yokdil-arapca ile ortak oturum) */
(function () {
  'use strict';

  var SB_URL = 'https://uozgyrfdvfwffpwbgpbz.supabase.co';
  var SB_KEY = 'sb_publishable_IjFdL9PmFhgAIOOXUG7MeQ_OFfQSDRM';
  var SESS_KEY = 'yds-lb-sess';
  var SIGNIN_URL = 'https://tumerkancimen.com/yds-yokdil-arapca/#profil';

  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }

  function readRawSession() {
    try { return JSON.parse(localStorage.getItem(SESS_KEY) || 'null'); } catch (_) { return null; }
  }

  function writeRawSession(s) {
    try {
      if (s) localStorage.setItem(SESS_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESS_KEY);
    } catch (_) {}
  }

  function getSession() {
    var s = readRawSession();
    return (s && !s.anon && s.uid) ? s : null;
  }

  async function sbReq(path, opt, token) {
    opt = opt || {};
    var headers = Object.assign({ apikey: SB_KEY, 'Content-Type': 'application/json' }, opt.headers || {});
    if (token) headers.Authorization = 'Bearer ' + token;
    var res = await fetch(SB_URL + path, Object.assign({}, opt, { headers: headers }));
    var txt = await res.text();
    var json = null;
    try { json = txt ? JSON.parse(txt) : null; } catch (_) {}
    if (!res.ok) {
      var err = new Error((json && (json.message || json.msg || json.error_description)) || ('HTTP ' + res.status));
      err.status = res.status;
      throw err;
    }
    return json;
  }

  async function getValidToken() {
    var s = getSession();
    if (!s) return null;
    var now = Math.floor(Date.now() / 1000);
    if (s.access && s.exp > now + 60) return s.access;
    if (s.refresh) {
      try {
        var j = await sbReq('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          body: JSON.stringify({ refresh_token: s.refresh })
        });
        if (j && j.access_token) {
          var u = j.user || {};
          var um = u.user_metadata || {};
          var next = {
            access: j.access_token,
            refresh: j.refresh_token || s.refresh,
            exp: Number(j.expires_at) || (Math.floor(Date.now() / 1000) + (Number(j.expires_in) || 3600) - 30),
            uid: u.id || s.uid,
            email: u.email || s.email || '',
            name: um.full_name || um.name || s.name || '',
            anon: !!u.is_anonymous
          };
          writeRawSession(next);
          return next.access;
        }
      } catch (e) {
        if (e && e.status && e.status < 500) return null;
        throw e;
      }
    }
    return null;
  }

  function stableEqual(a, b) {
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (_) { return false; }
  }

  async function syncNamespace(nsKey, readLocal, mergeFn, writeLocal) {
    var s = getSession();
    if (!s) return { status: 'signed_out' };
    try {
      var tok = await getValidToken();
      if (!tok) return { status: 'expired' };
      var rows = await sbReq('/rest/v1/user_data?select=data&user_id=eq.' + encodeURIComponent(s.uid), {}, tok);
      var remoteData = (rows && rows[0] && isObj(rows[0].data)) ? rows[0].data : {};
      var localVal = typeof readLocal === 'function' ? readLocal() : null;
      var remoteVal = remoteData[nsKey];
      var merged = typeof mergeFn === 'function' ? mergeFn(localVal, remoteVal) : (localVal !== undefined ? localVal : remoteVal);
      var localChanged = !stableEqual(localVal, merged);
      var remoteChanged = !stableEqual(remoteVal, merged);
      if (localChanged && typeof writeLocal === 'function') {
        try { writeLocal(merged); } catch (_) {}
      }
      if (remoteChanged) {
        var nextData = Object.assign({}, remoteData);
        nextData[nsKey] = merged;
        nextData._ts = Object.assign({}, isObj(remoteData._ts) ? remoteData._ts : {});
        nextData._ts[nsKey] = Date.now();
        await sbReq('/rest/v1/user_data?on_conflict=user_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ user_id: s.uid, data: nextData })
        }, tok);
      }
      return { status: 'synced', localChanged: localChanged, remoteChanged: remoteChanged, at: Date.now() };
    } catch (err) {
      return { status: 'error', error: err && err.message ? err.message : 'sync_failed' };
    }
  }

  var timers = {};
  function scheduleSync(nsKey, readLocal, mergeFn, writeLocal, delayMs) {
    if (!getSession()) return;
    if (timers[nsKey]) clearTimeout(timers[nsKey]);
    timers[nsKey] = setTimeout(function () {
      syncNamespace(nsKey, readLocal, mergeFn, writeLocal);
    }, typeof delayMs === 'number' ? delayMs : 2000);
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ensureBadgeStyle() {
    if (document.getElementById('aibicSyncStyle')) return;
    var st = document.createElement('style');
    st.id = 'aibicSyncStyle';
    st.textContent =
      '.aibic-sync-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid var(--line,rgba(243,233,219,.16));background:var(--paper,rgba(23,16,11,.85));color:var(--muted,rgba(248,242,232,.8));font:500 .78rem/1.3 var(--ui,system-ui,sans-serif);text-decoration:none;white-space:nowrap}' +
      '.aibic-sync-badge a,.aibic-sync-badge button{color:var(--accent,#E3A15B);background:none;border:0;padding:0;font:600 .78rem/1.3 var(--ui,system-ui,sans-serif);cursor:pointer;text-decoration:none}' +
      '.aibic-sync-badge a:hover,.aibic-sync-badge button:hover{text-decoration:underline}' +
      '.aibic-sync-dot{width:7px;height:7px;border-radius:50%;background:var(--ok,#7FCB95);flex-shrink:0}' +
      '.aibic-sync-dot.is-off{background:var(--muted,rgba(248,242,232,.45))}' +
      '.aibic-sync-dot.is-err{background:var(--bad,#F08A7E)}';
    document.head.appendChild(st);
  }

  function mountBadge(containerEl, opts) {
    if (!containerEl) return null;
    ensureBadgeStyle();
    opts = opts || {};
    var signInLabel = opts.signInLabel || 'Bulut eşitleme için giriş yap →';
    var syncedLabel = opts.syncedLabel || 'Eşitlendi';
    var errorLabel = opts.errorLabel || 'Çevrimdışı';
    var refreshLabel = opts.refreshLabel || 'Yenile';
    var onSync = typeof opts.onSync === 'function' ? opts.onSync : null;

    function render(state) {
      var s = getSession();
      if (!s) {
        containerEl.innerHTML =
          '<span class="aibic-sync-badge"><span class="aibic-sync-dot is-off" aria-hidden="true"></span>' +
          '<a href="' + SIGNIN_URL + '">' + escHtml(signInLabel) + '</a></span>';
        return;
      }
      var who = (s.name || s.email || 'Hesap').split('@')[0];
      var dotCls = state === 'error' ? 'aibic-sync-dot is-err' : 'aibic-sync-dot';
      var lbl = state === 'error' ? errorLabel : (state === 'busy' ? '…' : syncedLabel);
      containerEl.innerHTML =
        '<span class="aibic-sync-badge"><span class="' + dotCls + '" aria-hidden="true"></span>' +
        '<span>' + escHtml(who) + ' · ' + escHtml(lbl) + '</span>' +
        (onSync ? '<button type="button" data-sync-now="1" aria-label="' + escHtml(refreshLabel) + '">↻</button>' : '') +
        '</span>';
      var btn = containerEl.querySelector('[data-sync-now]');
      if (btn && onSync) {
        btn.onclick = function () {
          render('busy');
          Promise.resolve(onSync()).then(function (r) {
            render(r && r.status === 'error' ? 'error' : 'synced');
          }, function () { render('error'); });
        };
      }
    }

    render('synced');
    return { update: render };
  }

  window.AIBIC_SYNC = {
    getSession: getSession,
    getValidToken: getValidToken,
    syncNamespace: syncNamespace,
    scheduleSync: scheduleSync,
    mountBadge: mountBadge,
    SIGNIN_URL: SIGNIN_URL
  };
})();
