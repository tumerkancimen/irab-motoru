/* Aibic Tekil Arapça Ses Altyapısı (aibic-tts.js)
 * - Fushâ araçları (YDS, İ'râb Motoru, Belâgat): Fushâ nöral ses (ar-SA) + önceden kaydedilmiş MP3
 * - Lehçe Sözlüğü: Levanten (Ürdün/Suriye, ar-JO / ar-SY) nöral ses profili + önceden kaydedilmiş MP3
 * - Çalarken düğme görsel durum değişimi (.is-playing) ve ses çalınamazsa "Ses çalınamadı" uyarısı
 * - Sade ses çubuğu: yalnızca hoparlör ikonu (Lucide) ve hız seçimi
 */
(function (global) {
  'use strict';

  const SS = global.speechSynthesis;
  const UT = global.SpeechSynthesisUtterance;
  const RATE_KEY = 'aibic_tts_rate_v1';
  const MUTE_KEY = 'aibic_sfx_muted';

  const ICON_SPEAKER = '<svg class="lucide" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const ICON_STOP = '<svg class="lucide" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="5" y="5" rx="2"/></svg>';

  let voices = [];
  let speakToken = 0;
  let audioCtx = null;
  let activeAudio = null;
  let activeBtn = null;
  let activeBtnOrigHtml = null;
  let audioBase = '';
  let audioMap = null;
  let defaultProfile = 'fusha';

  function setAudioPack(baseUrl, mapObj, profile) {
    audioBase = baseUrl || '';
    audioMap = mapObj || null;
    if (profile) defaultProfile = profile;
  }

  function setProfile(profile) {
    defaultProfile = profile || 'fusha';
  }

  function loadVoices() {
    try { voices = SS ? (SS.getVoices() || []) : []; } catch (_) { voices = []; }
    return voices;
  }
  if (SS) {
    loadVoices();
    try { SS.addEventListener('voiceschanged', loadVoices); } catch (_) {}
  }

  function notifyError(msg) {
    const text = msg || 'Ses çalınamadı';
    if (global.AIBIC_UI && typeof global.AIBIC_UI.toast === 'function') {
      global.AIBIC_UI.toast(text, true);
      return;
    }
    let el = document.getElementById('aibicToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'aibicToast';
      el.className = 'aibic-toast is-err';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('is-on', 'is-err');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('is-on'); }, 3400);
  }

  function setButtonPlaying(btn, playing) {
    if (!btn) return;
    if (playing) {
      if (activeBtn && activeBtn !== btn) setButtonPlaying(activeBtn, false);
      activeBtn = btn;
      if (btn.dataset.ttsOrigHtml == null) {
        btn.dataset.ttsOrigHtml = btn.innerHTML;
      }
      activeBtnOrigHtml = btn.dataset.ttsOrigHtml;
      btn.classList.add('is-playing', 'on');
      btn.setAttribute('aria-pressed', 'true');
      const svg = btn.querySelector('svg');
      if (svg) {
        svg.outerHTML = ICON_STOP;
      }
    } else {
      btn.classList.remove('is-playing', 'on');
      btn.setAttribute('aria-pressed', 'false');
      if (btn.dataset.ttsOrigHtml != null) {
        btn.innerHTML = btn.dataset.ttsOrigHtml;
      }
      if (activeBtn === btn) {
        activeBtn = null;
        activeBtnOrigHtml = null;
      }
    }
  }

  function rankVoice(v, isLevantine) {
    if (!v || !/^ar([-_]|$)/i.test(v.lang || '')) return -1;
    let score = 10;
    const name = (v.name || '').toLowerCase();
    const lang = (v.lang || '').toLowerCase();
    if (/natural|neural|online|premium|enhanced|wavenet|siri/i.test(name)) score += 120;
    if (/google/i.test(name)) score += 90;
    if (/compact|espeak/i.test(name)) score -= 40;
    if (isLevantine) {
      if (/ar[-_](jo|sy)/i.test(lang)) score += 80;
      else if (/ar[-_](lb|ps)/i.test(lang)) score += 55;
      else if (/ar[-_]eg/i.test(lang)) score += 20;
      if (/taim|sana|laith|amany|rami|layla|laila/i.test(name)) score += 45;
    } else {
      if (/ar[-_]sa/i.test(lang)) score += 50;
      else if (/ar[-_](ae|001|eg)/i.test(lang)) score += 20;
      if (/hamed|zariyah|salma|shakir|maged|majed|tarik|mariam|naayf/i.test(name)) score += 45;
    }
    if (!v.localService) score += 15;
    return score;
  }

  function getArabicVoices(preferDialect) {
    loadVoices();
    const isLev = preferDialect === true || preferDialect === 'levantine';
    return voices
      .filter((v) => /^ar([-_]|$)/i.test(v.lang || ''))
      .sort((a, b) => rankVoice(b, isLev) - rankVoice(a, isLev));
  }

  function getRate() {
    try {
      const r = parseFloat(localStorage.getItem(RATE_KEY) || '0.86');
      return isFinite(r) && r >= 0.6 && r <= 1.25 ? r : 0.86;
    } catch (_) { return 0.86; }
  }
  function setRate(r) {
    try { localStorage.setItem(RATE_KEY, String(r)); } catch (_) {}
  }

  function pickBestVoice(preferDialect) {
    const arList = getArabicVoices(preferDialect);
    return arList.length ? arList[0] : null;
  }

  function cleanArabic(raw, readFirstOnly) {
    let t = String(raw || '');
    if (readFirstOnly && t.includes('/')) {
      t = t.split('/')[0];
    } else {
      t = t.replace(/\s*\/\s*/g, ' ، ');
    }
    t = t
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[«»""''""]/g, ' ')
      .replace(/[A-Za-zçğıöşüÇĞİÖŞÜ0-9]+/g, ' ')
      .replace(/[_–—-]{2,}|…/g, ' ، ')
      .replace(/ـ+/g, '')
      .replace(/[*•·۞﴿﴾]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return t;
  }

  function splitChunks(text) {
    if (text.length <= 160) return [text];
    const parts = text.split(/([،؛.!?؟]+)/).reduce((acc, cur) => {
      if (!cur.trim()) return acc;
      if (/^[،؛.!?؟]+$/.test(cur) && acc.length) {
        acc[acc.length - 1] += cur;
      } else if (acc.length && (acc[acc.length - 1].length + cur.length) < 150) {
        acc[acc.length - 1] += ' ' + cur.trim();
      } else {
        acc.push(cur.trim());
      }
      return acc;
    }, []);
    return parts.length ? parts : [text];
  }

  function stop() {
    speakToken++;
    if (activeAudio) {
      try { activeAudio.pause(); activeAudio.currentTime = 0; } catch (_) {}
      activeAudio = null;
    }
    if (SS) {
      try { SS.cancel(); } catch (_) {}
    }
    if (activeBtn) {
      setButtonPlaying(activeBtn, false);
    }
  }

  function speak(rawText, opts) {
    opts = opts || {};
    const btn = opts.button || null;
    if (btn && activeBtn === btn) {
      stop();
      return;
    }
    const text = cleanArabic(rawText, opts.firstOnly !== false);
    if (!text) {
      notifyError('Ses çalınamadı');
      return;
    }
    stop();
    const myToken = speakToken;
    const rate = opts.rate || getRate();
    const isLev = opts.dialect === true || opts.profile === 'levantine' || defaultProfile === 'levantine';

    if (btn) setButtonPlaying(btn, true);

    /* 1. Öncelik: Önceden üretilmiş nöral MP3 paketi */
    if (audioMap && audioBase) {
      const altText = cleanArabic(rawText, false);
      const fn = audioMap[text] || audioMap[altText] || audioMap[String(rawText || '').trim()];
      if (fn) {
        try {
          const a = new Audio(audioBase + fn);
          a.playbackRate = Math.max(0.7, Math.min(1.25, rate / 0.86));
          activeAudio = a;
          a.onplay = () => {
            if (myToken === speakToken && opts.onStart) opts.onStart({ name: 'Neural MP3' });
          };
          a.onended = () => {
            if (myToken === speakToken) {
              activeAudio = null;
              if (btn) setButtonPlaying(btn, false);
              if (opts.onEnd) opts.onEnd();
            }
          };
          a.onerror = () => {
            if (myToken === speakToken) {
              activeAudio = null;
              speakFallback(text, myToken, rate, isLev, btn, opts);
            }
          };
          a.play().catch(() => {
            if (myToken === speakToken) {
              activeAudio = null;
              speakFallback(text, myToken, rate, isLev, btn, opts);
            }
          });
          return;
        } catch (_) {}
      }
    }

    speakFallback(text, myToken, rate, isLev, btn, opts);
  }

  function speakFallback(text, myToken, rate, isLev, btn, opts) {
    const fail = (detail) => {
      if (myToken !== speakToken) return;
      if (btn) setButtonPlaying(btn, false);
      notifyError('Ses çalınamadı');
      if (opts.onError) opts.onError(detail || 'Ses çalınamadı');
    };

    if (!SS || !UT) {
      fail('Ses çalınamadı');
      return;
    }
    const voice = pickBestVoice(isLev);
    const chunks = splitChunks(text);

    setTimeout(() => {
      if (myToken !== speakToken) return;
      try { if (SS.paused) SS.resume(); } catch (_) {}
      let idx = 0;
      let started = false;
      const nextChunk = () => {
        if (myToken !== speakToken) return;
        if (idx >= chunks.length) {
          if (btn) setButtonPlaying(btn, false);
          if (opts.onEnd) opts.onEnd();
          return;
        }
        const u = new UT(chunks[idx++]);
        u.lang = voice ? voice.lang : (isLev ? 'ar-JO' : 'ar-SA');
        if (voice) u.voice = voice;
        u.rate = rate;
        u.pitch = 1.0;
        u.onstart = () => {
          started = true;
          if (idx === 1 && opts.onStart) opts.onStart(voice);
        };
        u.onend = () => { if (myToken === speakToken) nextChunk(); };
        u.onerror = (ev) => {
          if (myToken !== speakToken) return;
          if (ev && (ev.error === 'canceled' || ev.error === 'interrupted')) return;
          fail('Ses çalınamadı');
        };
        try {
          SS.speak(u);
        } catch (_) {
          fail('Ses çalınamadı');
        }
      };
      nextChunk();
      setTimeout(() => {
        if (myToken === speakToken && !started && !pickBestVoice(isLev)) {
          stop();
          notifyError('Ses çalınamadı');
          if (opts.onError) opts.onError('Ses çalınamadı');
        }
      }, 1800);
    }, 60);
  }

  /* Sade Ses Hızı Çubuğu: Yalnızca hoparlör ikonu ve hız seçimi */
  function mountVoiceBar(el) {
    if (!el) return;
    const render = () => {
      const rate = getRate();
      el.innerHTML =
        '<div class="aibic-tts-bar">' +
          '<span class="aibic-tts-ico" aria-hidden="true">' + ICON_SPEAKER + '</span>' +
          '<select class="inp aibic-tts-rate" data-tts-rate aria-label="Okuma hızı">' +
            '<option value="0.72"' + (rate <= 0.76 ? ' selected' : '') + '>0.85× Yavaş</option>' +
            '<option value="0.86"' + (rate > 0.76 && rate <= 0.92 ? ' selected' : '') + '>1.0× Normal</option>' +
            '<option value="1.0"' + (rate > 0.92 ? ' selected' : '') + '>1.15× Hızlı</option>' +
          '</select>' +
        '</div>';
      const rs = el.querySelector('[data-tts-rate]');
      if (rs) rs.onchange = () => { setRate(parseFloat(rs.value)); };
    };
    render();
  }

  function isMuted() { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (_) { return false; } }
  function sfx(kind) {
    if (isMuted()) return;
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const note = (freq, start, dur, vol) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = kind === 'bad' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + start);
        g.gain.setValueAtTime(0.001, now + start);
        g.gain.exponentialRampToValueAtTime(vol, now + start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(now + start); osc.stop(now + start + dur + 0.02);
      };
      if (kind === 'ok') { note(587.3, 0, 0.14, 0.08); note(880, 0.07, 0.2, 0.07); }
      else if (kind === 'bad') { note(220, 0, 0.15, 0.06); note(185, 0.08, 0.16, 0.05); }
      else if (kind === 'win') { [523.2, 659.2, 783.9, 1046.5].forEach((f, i) => note(f, i * 0.08, 0.3, 0.08)); }
    } catch (_) {}
  }

  global.AIBIC_TTS = {
    speak,
    stop,
    cleanArabic,
    getArabicVoices,
    pickBestVoice,
    mountVoiceBar,
    setAudioPack,
    setProfile,
    sfx
  };
})(window);
