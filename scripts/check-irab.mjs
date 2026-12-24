#!/usr/bin/env node
// Aibic İ'râb Motoru — Sözdizimi, JSON, i18n ve Cloudflare Worker birim testleri
// Kullanım: node scripts/check-irab.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const ok = (msg) => console.log('  OK:', msg);
const fail = (msg) => { errors.push(msg); console.error('  HATA:', msg); };

// 1. JS sözdizimi kontrolü
console.log('1) JS sözdizimi kontrolü');
const jsFiles = [
  'worker/worker.js',
  'sw.js',
  'aibic-data.js',
  'aibic-ui.js',
  'aibic-theme.js',
  'aibic-tts.js',
  'aibic-sync.js',
  'i18n-core.js',
  'aruz.js',
  'audio/map.js'
];
for (const rel of jsFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) { fail(`Eksik dosya: ${rel}`); continue; }
  try {
    execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
    ok(rel);
  } catch (e) {
    fail(`${rel} sözdizimi hatası: ${e.stderr ? e.stderr.toString().trim() : e.message}`);
  }
}

// 2. index.html satır içi <script> sözdizimi ve JSON-LD doğrulama
console.log('2) index.html betik ve JSON-LD kontrolü');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let inlineCount = 0;
let ldCount = 0;
let uiTrKeys = [];
let m;
while ((m = scriptRe.exec(html)) !== null) {
  const attrs = m[1] || '';
  const body = (m[2] || '').trim();
  if (!body || /\bsrc\s*=/i.test(attrs)) continue;
  if (/type\s*=\s*["']application\/ld\+json["']/i.test(attrs)) {
    ldCount++;
    try {
      JSON.parse(body);
      ok(`JSON-LD #${ldCount}`);
    } catch (e) {
      fail(`JSON-LD #${ldCount} geçersiz JSON: ${e.message}`);
    }
    continue;
  }
  inlineCount++;
  try {
    new vm.Script(body, { filename: `index.html#script-${inlineCount}` });
    ok(`inline script #${inlineCount}`);
  } catch (e) {
    fail(`inline script #${inlineCount} sözdizimi hatası: ${e.message}`);
  }
  const uiMatch = body.match(/var\s+UI_TR\s*=\s*(\{[\s\S]*?\n\};)/);
  if (uiMatch) {
    try {
      const ctx = {};
      vm.runInNewContext('result = ' + uiMatch[1], ctx);
      uiTrKeys = Object.keys(ctx.result || {});
      ok(`UI_TR (${uiTrKeys.length} anahtar)`);
    } catch (e) {
      fail(`UI_TR ayrıştırılamadı: ${e.message}`);
    }
  }
}
if (ldCount === 0) fail('index.html içinde JSON-LD bulunamadı');

// 3. manifest.webmanifest ve i18n JSON dosyaları
console.log('3) Manifest ve i18n JSON kontrolü');
try {
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  for (const ic of man.icons || []) {
    if (!fs.existsSync(path.join(ROOT, ic.src))) fail(`Manifest ikonu eksik: ${ic.src}`);
  }
  ok(`manifest.webmanifest (${(man.icons || []).length} ikon)`);
} catch (e) {
  fail(`manifest.webmanifest hatası: ${e.message}`);
}

const i18nDir = path.join(ROOT, 'i18n');
const i18nFiles = fs.readdirSync(i18nDir).filter(f => f.endsWith('.json')).sort();
for (const f of i18nFiles) {
  try {
    const dict = JSON.parse(fs.readFileSync(path.join(i18nDir, f), 'utf8'));
    if (f === 'en.json' || f === 'ar.json') {
      const missing = uiTrKeys.filter(k => !(k in dict));
      if (missing.length) fail(`i18n/${f} eksik UI_TR anahtarları: ${missing.join(', ')}`);
      else ok(`i18n/${f} (${uiTrKeys.length}/${uiTrKeys.length} UI_TR anahtarı tam)`);
    } else {
      ok(`i18n/${f}`);
    }
  } catch (e) {
    fail(`i18n/${f} geçersiz JSON: ${e.message}`);
  }
}

// 4. Worker birim testleri (ağ çağrısı yok)
console.log('4) Cloudflare Worker birim testleri');
try {
  const workerMod = await import(pathToFileURL(path.join(ROOT, 'worker/worker.js')).href);
  const worker = workerMod.default;
  const dummyEnv = { LEGACY_PROMPT: '0', TURNSTILE_SECRET: 'test-secret', GEMINI_API_KEY: 'test-key' };
  const dummyCtx = { waitUntil() {} };

  const rOpt = await worker.fetch(
    new Request('https://irab-motoru.tcimen-jo.workers.dev/', {
      method: 'OPTIONS',
      headers: { Origin: 'https://tumerkancimen.com' }
    }),
    dummyEnv,
    dummyCtx
  );
  if (rOpt.status === 204 && rOpt.headers.get('access-control-allow-origin') === 'https://tumerkancimen.com') {
    ok('OPTIONS izinli origin -> 204 + CORS');
  } else {
    fail(`OPTIONS izinli origin beklenmeyen yanıt: ${rOpt.status} / ${rOpt.headers.get('access-control-allow-origin')}`);
  }

  const rEvil = await worker.fetch(
    new Request('https://irab-motoru.tcimen-jo.workers.dev/', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'content-type': 'application/json' },
      body: '{}'
    }),
    dummyEnv,
    dummyCtx
  );
  if (rEvil.status === 403) ok('İzin verilmeyen origin -> 403');
  else fail(`İzin verilmeyen origin beklenmeyen status: ${rEvil.status}`);

  const rGet = await worker.fetch(
    new Request('https://irab-motoru.tcimen-jo.workers.dev/', {
      method: 'GET',
      headers: { Origin: 'https://tumerkancimen.com' }
    }),
    dummyEnv,
    dummyCtx
  );
  if (rGet.status === 405) ok('GET -> 405');
  else fail(`GET beklenmeyen status: ${rGet.status}`);

  const rBad = await worker.fetch(
    new Request('https://irab-motoru.tcimen-jo.workers.dev/', {
      method: 'POST',
      headers: { Origin: 'https://tumerkancimen.com', 'content-type': 'application/json' },
      body: '{bad json'
    }),
    dummyEnv,
    dummyCtx
  );
  if (rBad.status === 400) ok('Geçersiz gövdeli POST -> 400');
  else fail(`Geçersiz POST beklenmeyen status: ${rBad.status}`);
} catch (e) {
  fail(`Worker test hatası: ${e.message}`);
}

if (errors.length) {
  console.error(`\nToplam ${errors.length} hata bulundu.`);
  process.exit(1);
}
console.log('\nTüm İ\'râb Motoru kontrolleri başarıyla geçti.');
