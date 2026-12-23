#!/usr/bin/env node
// İ'râb Motoru doğruluk ölçümü (test/altin-set.json).
//   node scripts/altin-test.mjs --kontrol          puanlayıcıyı ağsız sınar
//   GEMINI_API_KEY=... node scripts/altin-test.mjs [model] [adet]   canlı ölçüm; kendi kotanı kullanır
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const set = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/altin-set.json'), 'utf8'));
const bare = (s) => String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
const EKLER = ['', 'و', 'ف', 'ب', 'ل', 'ك'];

export function score(cumle, cevap) {
  const words = Array.isArray(cevap && cevap.kelimeler) ? cevap.kelimeler : [];
  return cumle.beklenen.map((b) => {
    const k = bare(b.kelime);
    const w = words.find((x) => { const y = bare(x.yuzey); return EKLER.some((e) => y === e + k) || (k.startsWith('ال') && y === 'لل' + k.slice(2)); });
    const text = w ? bare((w.parcalar || []).map((p) => `${p.irab_ar || ''} ${p.etiket_ar || ''}`).join(' ')) : '';
    const gorev = b.biri.some((x) => text.includes(bare(x))), hal = !b.hal || text.includes(bare(b.hal));
    return { kelime: b.kelime, ok: gorev && hal, neden: !w ? 'kelime cevapta yok' : !gorev ? 'görev farklı' : !hal ? 'hâl farklı' : '' };
  });
}

if (process.argv.includes('--kontrol')) {
  let hata = 0;
  for (const c of set.cumleler) {
    const dogru = { kelimeler: c.beklenen.map((b) => ({ yuzey: b.kelime, parcalar: [{ irab_ar: `${b.biri[0]} ${b.hal}` }] })) };
    const yanlis = { kelimeler: c.beklenen.map((b) => ({ yuzey: b.kelime, parcalar: [{ irab_ar: 'حرف' }] })) };
    if (!score(c, dogru).every((x) => x.ok) || score(c, yanlis).some((x) => x.ok)) { hata++; console.error('HATA: cümle', c.no); }
    for (const b of c.beklenen) if (![bare(b.kelime), 'لل' + bare(b.kelime).slice(2)].some((k) => bare(c.metin).includes(k))) { hata++; console.error('HATA: kelime metinde yok', c.no, b.kelime); }
  }
  console.log(hata ? `${hata} hata` : `Puanlayıcı doğru çalışıyor (${set.cumleler.length} cümle)`); process.exit(hata ? 1 : 0);
}

const key = process.env.GEMINI_API_KEY;
if (!key) { console.error('GEMINI_API_KEY gerekli. Ağsız sınama: --kontrol'); process.exit(2); }
if (!set.onay) console.warn('Uyarı: beklenen cevaplar henüz onaylanmadı (test/altin-set.json, "onay").');
const [model = 'gemini-3.5-flash-lite', adet] = process.argv.slice(2);
const m = fs.readFileSync(path.join(ROOT, 'worker/worker.js'), 'utf8').match(/const PROMPT_TR = ("(?:[^"\\]|\\.)*")/);
if (!m) { console.error('PROMPT_TR worker.js içinde bulunamadı'); process.exit(2); }
const PROMPT = JSON.parse(m[1]);
let ok = 0, all = 0, bos = 0;
for (const c of set.cumleler.slice(0, Number(adet) || undefined)) {
  let cevap = null;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(60000),
      body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT + c.metin }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } })
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cevap = JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text || '').join(''));
  } catch (e) { bos++; console.log(`${c.no}. ${c.metin}: cevap alınamadı (${e.message})`); continue; }
  const s = score(c, cevap); all += s.length; ok += s.filter((x) => x.ok).length;
  const y = s.filter((x) => !x.ok);
  console.log(`${c.no}. ${c.metin}: ${y.length ? y.map((x) => `${x.kelime} (${x.neden})`).join(', ') : 'doğru'}`);
}
console.log(`\n${model}: ${ok}/${all} kelime doğru${all ? ` (%${Math.round(ok / all * 100)})` : ''}${bos ? `, ${bos} cümle ölçülemedi` : ''}`);
