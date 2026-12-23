/* Aruz: harekeli beytin takti'i ve bahri. Kural tabanlıdır; yapay zekâ kullanmaz, veri göndermez. */
(function (global) {
  'use strict';
  const FATHA = '\u064E', DAMMA = '\u064F', KASRA = '\u0650', SUKUN = '\u0652', SHADDA = '\u0651', DAGGER = '\u0670';
  const TANWIN = '\u064B\u064C\u064D', VOWEL = FATHA + DAMMA + KASRA, MARK = /[\u064B-\u0652\u0670]/;
  const isLetter = (c) => /[\u0621-\u063A\u0641-\u064A\u0671]/.test(c);

  // Yazılışta gizli uzun ünlü taşıyan yaygın kelimeler
  const FIX = [
    [/(^|\s)([وف]َ)?(بِ|لِ|كَ)?هَذ/g, '$1$2$3هَاذ'],
    [/(^|\s)([وف]َ)?(بِ|لِ|كَ)?هَؤ/g, '$1$2$3هَاؤ'],
    [/(^|\s)([وف]َ)?(بِ|كَ)?ذَلِك/g, '$1$2$3ذَالِك'],
    [/(^|\s)([وف]َ)?لَكِن/g, '$1$2لَاكِن'],
    [/(^|\s)([وف]َ)?أُولَئِك/g, '$1$2أُلَائِك'],
    [/رَّحْمَن/g, 'رَّحْمَان'],
    [/إِلَه/g, 'إِلَاه'],
    [/(^|\s)([وفبت][َِ])?(ا)لل?ّ?َ?ّ?ه(?=[\u064B-\u0652\s]|$)/g, (m, a, b) => a + (b || '') + 'اللَّاه'],
    [/(^|\s)([وف]َ)?لِلّ?َ?ّ?ه(?=[\u064B-\u0652]|$)/g, (m, a, b) => a + (b || '') + 'لِلَّاه']
  ];

  function tokens(text) {
    let s = ' ' + text.normalize('NFC').replace(/[^\u0621-\u063A\u0641-\u0652\u0670\u0671\s]/g, ' ').replace(/\u0640/g, '').replace(/\s+/g, ' ').trim();
    FIX.forEach(([r, t]) => { s = s.replace(r, t); });
    const words = s.trim().split(' ').filter(Boolean);
    return words.map((w) => {
      const out = [];
      for (const c of w) {
        if (isLetter(c)) out.push({ c, m: '' });
        else if (MARK.test(c) && out.length) out[out.length - 1].m += c;
      }
      return out;
    });
  }
  const has = (l, set) => [...l.m].some((x) => set.includes(x));

  /* Kelimeleri 1 (harekeli) / 0 (sâkin) dizisine çevirir. Zamir hâ'sının işbâ'ı isteğe bağlı olduğu için birden çok okuyuş döner. */
  function scan(text) {
    const words = tokens(text);
    let variants = [''];
    const unmarked = [];
    const add = (x) => { variants = variants.map((v) => v + x); };
    const dropLong = () => { variants = variants.map((v) => (v.endsWith('10') ? v.slice(0, -1) : v)); };
    let prevLong = false;
    words.forEach((w, wi) => {
      for (let i = 0; i < w.length; i++) {
        const l = w[i], prev = w[i - 1], next = w[i + 1], last = i === w.length - 1;
        const vow = has(l, VOWEL), tan = has(l, TANWIN), sh = has(l, SHADDA);
        if (l.c === 'آ') { add('10'); prevLong = last; continue; }
        const waslPos = (l.c === 'ا' || l.c === 'ٱ') && (i === 0 || (i <= 2 && next && next.c === 'ل' && prev && has(prev, VOWEL) && w.length > i + 2 && w.slice(0, i).every((x) => 'وفبك'.includes(x.c)) && (has(next, SUKUN) || !next.m)) ||
          (i === 1 && 'وف'.includes(prev.c) && next && has(next, SUKUN)));
        if (waslPos) {
          if (wi === 0 && i === 0) add('1');
          else if (i === 0 && prevLong) dropLong();
          prevLong = false;
          continue;
        }
        // Şemsî lâm: işaretsiz lâm + şeddeli harf
        if (l.c === 'ل' && !vow && !sh && next && has(next, SHADDA) && prev && ('اٱ'.includes(prev.c) || prev.c === 'ل')) continue;
        if ('اى'.includes(l.c) && !vow) {
          if (prev && has(prev, TANWIN)) continue;                 // كتابًا
          if (tan) { add('10'); prevLong = false; continue; }      // كتاباً biçiminde yazım: önceki harf harekesiz kalır
          if (l.c === 'ا' && last && prev && prev.c === 'و' && !has(prev, VOWEL)) continue; // vâvu'l-cemâ'a elifi
          add('0'); prevLong = last; continue;
        }
        if (l.c === 'ا' && tan) { continue; }
        if (sh) add('0');
        if (vow) {
          add('1');
          if (l.m.includes(DAGGER)) add('0');
          if (last && l.c === 'ه' && prev && w.length > 1 && has(prev, VOWEL) && !has(l, FATHA)) variants = variants.flatMap((v) => [v, v + '0']);
          prevLong = false;
        } else if (tan) { add('10'); prevLong = false; }
        else if (l.m.includes(DAGGER)) { add('10'); prevLong = last; }
        else if (has(l, SUKUN)) { add('0'); prevLong = false; }
        else if ('وي'.includes(l.c) && prev) { add('0'); prevLong = last; }
        else if (sh) { add('1'); unmarked.push(w.map((x) => x.c + x.m).join('')); prevLong = false; }
        else {
          const nextWasl = last && words[wi + 1] && 'اٱ'.includes(words[wi + 1][0].c);
          if (!(l.c === 'ل' && prev && 'اٱ'.includes(prev.c))) unmarked.push(w.map((x) => x.c + x.m).join(''));
          add(nextWasl ? '1' : '0'); prevLong = false;
        }
      }
    });
    // Mısra sonu: harekeli harf işbâ' edilir; birden çok sâkin teke iner
    variants = [...new Set(variants.map((v) => (v.endsWith('1') ? v + '0' : v)))].slice(0, 64);
    return { variants, unmarked: [...new Set(unmarked)] };
  }

  const F = {
    fu: ['11010', '1101'], fuL: ['11010', '110', '10'],
    ma: ['1101010', '110110', '110101'], maL: ['1101010', '110110', '11010'],
    mu: ['1010110', '110110', '101110', '11110'], muL: ['1010110', '110110', '101110', '101010', '11010'],
    fa: ['1011010', '111010', '101101', '11101'], faL: ['1011010', '111010', '10110', '1110', '101010', '101100', '1010'],
    fi: ['10110', '1110'], fiL: ['10110', '1110', '1010'],
    ka: ['1110110', '1010110', '110110', '101110'], kaL: ['1110110', '1010110', '110110', '101110', '111010', '101010', '1110', '1010'],
    wa: ['1101110', '1101010', '110110', '110101']
  };
  const NAMES = {
    '11010': 'فَعُولُنْ', '1101': 'فَعُولُ', '110': 'فَعَلْ', '10': 'فَعْ', '1101010': 'مَفَاعِيلُنْ', '110110': 'مَفَاعِلُنْ', '110101': 'مَفَاعِيلُ',
    '1010110': 'مُسْتَفْعِلُنْ', '101110': 'مُفْتَعِلُنْ', '11110': 'فَعِلَتُنْ', '101010': 'مَفْعُولُنْ', '1011010': 'فَاعِلَاتُنْ', '111010': 'فَعِلَاتُنْ',
    '101101': 'فَاعِلَاتُ', '11101': 'فَعِلَاتُ', '10110': 'فَاعِلُنْ', '1110': 'فَعِلُنْ', '1010': 'فَعْلُنْ', '101100': 'فَاعِلَانْ', '1110110': 'مُتَفَاعِلُنْ',
    '1101110': 'مُفَاعَلَتُنْ', '1010101': 'مَفْعُولَاتُ', '111011010': 'مُتَفَاعِلَاتُنْ', '101011010': 'مُسْتَفْعِلَاتُنْ', '11101100': 'مُتَفَاعِلَانْ'
  };
  const M = [
    ['tavil', 'Tavîl', 'الطويل', [F.fu, F.ma, F.fu, F.maL]],
    ['medid', 'Medîd', 'المديد', [F.fa, F.fi, F.faL]],
    ['basit', 'Basît', 'البسيط', [F.mu, F.fi, F.mu, ['1110', '1010']]],
    ['basit', 'Basît (muhalla‘)', 'مخلع البسيط', [F.mu, F.fi, ['11010']]],
    ['vafir', 'Vâfir', 'الوافر', [F.wa, F.wa, ['11010']]],
    ['vafir', 'Vâfir (meczû)', 'مجزوء الوافر', [F.wa, ['1101110', '1101010']]],
    ['kamil', 'Kâmil', 'الكامل', [F.ka, F.ka, F.kaL]],
    ['kamil', 'Kâmil (meczû)', 'مجزوء الكامل', [F.ka, ['1110110', '1010110', '111011010', '101011010', '11101100']]],
    ['hezec', 'Hezec', 'الهزج', [F.ma, ['1101010', '11010']]],
    ['recez', 'Recez', 'الرجز', [F.mu, F.mu, F.muL]],
    ['recez', 'Recez (meczû)', 'مجزوء الرجز', [F.mu, ['1010110', '110110', '101110']]],
    ['remel', 'Remel', 'الرمل', [F.fa, F.fa, ['1011010', '111010', '10110', '1110', '101100']]],
    ['remel', 'Remel (meczû)', 'مجزوء الرمل', [F.fa, ['1011010', '111010', '10110']]],
    ['seri', 'Serî‘', 'السريع', [F.mu, F.mu, ['10110', '1110', '1010', '101100']]],
    ['munserih', 'Münserih', 'المنسرح', [F.mu, ['101101', '1010101'], ['101110', '101010']]],
    ['hafif', 'Hafîf', 'الخفيف', [F.fa, ['1010110', '110110'], F.faL.slice(0, 5)]],
    ['muzari', 'Muzâri‘', 'المضارع', [['110101', '110110'], ['1011010']]],
    ['muktedab', 'Muktedab', 'المقتضب', [['101101'], ['101110']]],
    ['muctes', 'Müctess', 'المجتث', [['1010110', '110110'], ['1011010', '111010', '101010']]],
    ['mutekarib', 'Mütekārib', 'المتقارب', [F.fu, F.fu, F.fu, F.fuL]],
    ['mutedarik', 'Mütedârik', 'المتدارك', [F.fiL, F.fiL, F.fiL, F.fiL]]
  ].map(([id, tr, ar, feet]) => ({ id, tr, ar, feet, forms: feet.reduce((acc, f) => acc.flatMap((a) => f.map((x) => [...a, x])), [[]]) }));

  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return 99;
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let p = row[0]; row[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; }
    }
    return row[b.length];
  }
  function bestFit(variants, meter) {
    let best = null;
    for (const form of meter.forms) {
      const s = form.join('');
      const changed = form.filter((x, i) => x !== meter.feet[i][0]).length;
      for (const v of variants) {
        const d = dist(v, s, 3), score = d * 10 + changed;
        if (!best || score < best.score) best = { score, d, form, scan: v };
      }
    }
    return best;
  }
  /* parts: bir ya da iki mısra */
  function analyze(parts) {
    const scans = parts.map(scan);
    const res = M.map((m) => {
      const fits = scans.map((s) => bestFit(s.variants, m));
      return { id: m.id, tr: m.tr, ar: m.ar, fits, d: fits.reduce((a, f) => a + f.d, 0), score: fits.reduce((a, f) => a + f.score, 0) };
    }).sort((a, b) => a.score - b.score);
    return { results: res, unmarked: [...new Set(scans.flatMap((s) => s.unmarked))], exact: res[0].d === 0 };
  }
  /* Metin tam bir beyit mi? İki mısra da aynı bahre eksiksiz uymuyorsa null döner; düz cümlede susması için bilerek katıdır.
     Mısralar ayrılmamışsa bölme yerini kendisi arar. */
  let exact = null;
  function detect(text) {
    const raw = String(text || '').trim();
    const L = (raw.match(/[\u0621-\u064A]/g) || []).length, H = (raw.match(/[\u064B-\u0652]/g) || []).length;
    if (L < 16 || H < L * 0.4) return null;
    if (!exact) exact = M.map((m) => new Set(m.forms.map((f) => f.join(''))));
    const halves = raw.split(/\s*(?:\n+|\.{2,}|…|[*|/۞]+|\t+|\s{3,})\s*/).filter((x) => /[\u0621-\u064A]/.test(x));
    const pairs = [];
    if (halves.length === 2) pairs.push(halves);
    else if (halves.length === 1) {
      const w = raw.split(/\s+/);
      if (w.length < 5 || w.length > 24) return null;
      for (let i = 2; i <= w.length - 2; i++) pairs.push([w.slice(0, i).join(' '), w.slice(i).join(' ')]);
    } else return null;
    // Bütünü tek başına bir mısraya uyan satır beyit sayılmaz: günlük cümleler de tek mısra ölçüsüne denk gelebiliyor
    if (halves.length === 1) {
      const one = scan(raw);
      if (M.some((m, i) => !/\(/.test(m.tr) && one.variants.some((v) => v.length >= 18 && exact[i].has(v)))) return null;
    }
    let best = null;
    for (const p of pairs) {
      const sc = p.map(scan);
      if (!M.some((m, i) => sc.every((s) => s.variants.some((v) => exact[i].has(v))))) continue;
      const r = analyze(p);
      if (r.exact && (!best || r.results[0].score < best.score)) best = { parts: p, results: r.results, score: r.results[0].score };
    }
    if (!best) return null;
    const t = best.results[0];
    return { parts: best.parts, meter: t, also: best.results.slice(1).filter((x) => x.d === 0 && x.id !== t.id) };
  }
  global.ARUZ = { analyze, detect, scan, footName: (x) => NAMES[x] || x, meters: M };
})(typeof window !== 'undefined' ? window : globalThis);
