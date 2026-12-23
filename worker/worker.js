// İ'râb Motoru için Cloudflare Worker vekili.
// Gemini anahtarı ve Turnstile gizli anahtarı burada (Secret olarak) saklanır; ziyaretçi anahtar girmez.
// Gerekli Secrets: TURNSTILE_SECRET, GEMINI_API_KEY (isteğe bağlı olarak yalnızca AI binding ile de çalışır)
// İsteğe bağlı: SESSION_SECRET (oturum imzası için ayrı anahtar, en az 16 karakter), LEGACY_PROMPT=0 (eski 'prompt' istemlerini kapatır)
// Bindings:
//  - RATE_LIMITER (Workers Rate Limiting): IP başına istek sınırı; yoksa isolate içi yedek sınır çalışır.
//  - IRAB_CACHE (Workers KV): Başarılı çözümleri önbelleğe alır + hata veren Gemini modelleri için kısa soğuma (circuit breaker) tutar.
//  - AI (Workers AI): Gemini modelleri 429/503/zaman aşımı verirse hızlıca devreye girer.

const ALLOWED_ORIGINS = [
  'https://tumerkancimen.com',
  'https://www.tumerkancimen.com',
  'https://tumerkancimen.github.io'
];
const DEFAULT_TURNSTILE_HOSTNAMES = [
  'tumerkancimen.com',
  'www.tumerkancimen.com',
  'tumerkancimen.github.io'
];
const TURNSTILE_ACTION = 'irab_analyze';

const GEMINI_CHAINS = {
  quick: [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-3.8-flash',
    'gemini-4-hydrogen'
  ],
  default: [
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-4-hydrogen'
  ],
  complex: [
    'gemini-3.1-pro-preview',
    'gemini-3.8-flash',
    'gemini-4-hydrogen',
    'gemini-3.6-flash',
    'gemini-3.5-flash'
  ]
};

const WORKERS_AI_SYSTEM =
  'Return ONLY compact minified single-line JSON (no indentation, no extra whitespace, no markdown fences). Keep every explanation in the requested output language very short (at most 1 concise sentence).';

const WORKERS_AI_MODELS = [
  {
    id: '@cf/google/gemma-4-26b-a4b-it',
    opts: {
      max_tokens: 3072,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: 'json_object' }
    }
  },
  {
    id: '@cf/meta/llama-4-scout-17b-16e-instruct',
    opts: {
      max_tokens: 3072,
      response_format: { type: 'json_object' }
    }
  }
];


/* ---------- Sunucu tarafında istem kurulumu ----------
 * Ziyaretçi yalnızca Arapça metni (text) ve arayüz dilini (lang) gönderir; Gemini'ye giden istem burada kurulur.
 * Böylece Turnstile'dan geçen biri Worker'ı genel amaçlı bir Gemini vekili olarak kullanamaz.
 * Şablonlar index.html içindeki PROMPT / buildPrompt ile birebir aynıdır; biri değişirse öteki de güncellenmelidir. */
const MAX_TEXT_CHARS = 1200;
const LANG_NAMES = {
  "tr": "Turkish (Türkçe)",
  "en": "English (English)",
  "ar": "Arabic (العربية)",
  "fa": "Persian (فارسی)",
  "de": "German (Deutsch)",
  "it": "Italian (Italiano)",
  "fr": "French (Français)",
  "ru": "Russian (Русский)",
  "uz": "Uzbek (Oʻzbekcha)",
  "nl": "Dutch (Nederlands)",
  "es": "Spanish (Español)",
  "fi": "Finnish (Suomi)",
  "da": "Danish (Dansk)",
  "hi": "Hindi (हिन्दी)",
  "zh": "Chinese (中文)",
  "ja": "Japanese (日本語)",
  "ko": "Korean (한국어)",
  "pt": "Portuguese (Português)"
};
const PROMPT_TR = "Sen klasik Arap dili (sarf, nahiv, belâgat) alanında titiz bir analiz motorusun. Aşağıdaki Arapça metni çözümle ve YALNIZCA geçerli JSON döndür (kod bloğu, giriş veya açıklama yazma).\nKURALLAR:\n1. Metinde hareke yoksa en olası harekeyi ekle, harekeEklendi:true yaz, ihtimalleri uyarilar ve vecihler içinde belirt.\n2. Her kelimenin \"parcalar\" dizisi, birleştirildiğinde \"yuzey\" ile harf ve hareke olarak birebir aynı olmalı (فَ + أَسْقَيْ + نَا ...). Önek, kök kısmı ve bitişik zamirleri ayrı parça yap.\n3. Kaynak, kitap adı, sûre-âyet numarası, hadis kaynağı veya şiir nisbeti UYDURMA. Metnin bir âyet, hadis veya şiir olabileceğini düşünsen bile yalnızca uyarilar içinde \"olabilir, doğrulanmadı\" de.\n4. Emin olmadığın veya âlimler arasında ihtilaf bulunan yerde guven alanına \"tartismali\" ya da \"emin_degilim\" yaz; alternatif i'râb ihtimali varsa vecihler dizisine ekle.\n5. Belâgatta zorlama yapma: her tespit için delil alanına metinden kelimeyi yaz. Belâgat unsuru yoksa ilgili diziyi boş bırak ve ozet_tr içinde bunu söyle. meani: haber/inşâ, tekit, takdîm-te'hîr, hazf, kasr, fasl-vasl, icâz-ıtnâb vb. beyan: teşbih, istiâre, mecâz, kinâye. bedî': cinâs, tıbâk, mukâbele, seci', iktibâs vb.\n6. Açıklamalar Türkçe, terimler Arapça yazılışı ile birlikte. ÇOK KISA yaz: her açıklama en çok 1 cümle; es_anlamlilar, zit, ilgili, meani, beyan, bedi, vecihler en çok 3 öğe; cumle_ogeleri en çok 6 temel öge. Boş alanı \"\" bırak. Hızlı yanıt ver.\n7. En çok 18 kelime işle; fazlası varsa uyarilar içinde belirt.\n8. Cümle düzeyindeki nahiv ilişkilerini cumle_ogeleri dizisine ve ilgili kelimenin irab_ar / nahiv_tr alanlarına yaz.\n9. كُمُو / فَأَسْقَيْنَاكُمُوهُ benzeri yapılarda ك zamirini ayrı çözümle: \"الكاف ضمير متصل مبني على الضم في محل نصب مفعول به أول، والميم علامة الجمع، والواو حرف إشباع\". Kur'ân âyetlerinde Allah'a nispet edilen \"نا\" zamiri (ör. Hicr 15/22) için kesin olarak تعظيم bildirir de, \"emin_degilim\" veya \"ihtimal\" deme.\n\nÇIKTI ŞEMASI (bu anahtarlarla):\n{\"harekeEklendi\":false,\"ozet_tr\":\"\",\"ceviri_tr\":\"\",\"cumle_turu\":\"\",\"cumle_ogeleri\":[{\"oge\":\"Fiil|Fâil|Mübtedâ|Haber|Mef'ûl|Car-Mecrur|Mudâf\",\"metin\":\"\",\"aciklama\":\"\"}],\"vecihler\":[{\"kelime\":\"\",\"vecih_tr\":\"\",\"guven\":\"tartismali|emin_degilim\"}],\"kelimeler\":[{\"yuzey\":\"kelime, harekeli\",\"parcalar\":[{\"metin\":\"\",\"etiket_ar\":\"kısa i'rab etiketi, ör. فعل ماض\",\"etiket_tr\":\"kısa Türkçe karşılığı\",\"tur\":\"harf|fiil|isim|zamir|ek\",\"irab_ar\":\"tam i'rab cümlesi Arapça, mahalli dahil\"}],\"kok\":\"س ق ي\",\"vezin\":\"\",\"bab\":\"\",\"tasrif\":\"\",\"kelime_turu\":\"\",\"anlam_kok_tr\":\"\",\"anlam_baglam_tr\":\"\",\"anlam_alani\":\"\",\"es_anlamlilar\":[],\"zit\":[],\"ilgili\":[],\"nahiv_tr\":\"\",\"guven\":\"kesin|tartismali|emin_degilim\",\"not_tr\":\"\"}],\"belagat\":{\"meani\":[{\"baslik\":\"\",\"delil\":\"metinden alıntı\",\"aciklama_tr\":\"\",\"guven\":\"kesin|tartismali|emin_degilim\"}],\"beyan\":[],\"bedi\":[],\"ozet_tr\":\"\"},\"uyarilar\":[]}\n\nMETİN:\n";
const PROMPT_OTHER = "You are a meticulous classical Arabic linguistics (sarf/morphology, nahw/syntax, balagha/rhetoric) analysis engine. Analyze the Arabic text below and return ONLY valid JSON (no markdown code fence, no intro or extra text).\nOUTPUT LANGUAGE REQUIREMENT: Write EVERY human explanation, translation, grammatical label, sentence type, syntactic note, semantic meaning, semantic field, rhetorical title/explanation, and warning value in **{{LANG}}** — even though the JSON property names end in `_tr` (keep the EXACT JSON keys from the schema!).\nKeep `irab_ar`, `etiket_ar`, `yuzey`, `metin`, `kok`, `vezin`, `tasrif`, `delil`, `es_anlamlilar`, `zit`, `ilgili` in Arabic script.\nRULES:\n1. If the input lacks diacritics (harakat), add the most likely diacritics, set harekeEklendi:true, and mention possibilities in uyarilar/vecihler.\n2. Each word's \"parcalar\" segments joined together MUST match \"yuzey\" letter-for-letter and diacritic-for-diacritic. Split prefixes, stem, and attached pronouns into separate segments.\n3. NEVER fabricate book titles, surah/ayah numbers, hadith sources, or poetry attributions.\n4. For uncertain or debated points, set guven to \"tartismali\" or \"emin_degilim\" and list alternative readings in vecihler.\n5. Do not force rhetorical devices: cite the exact Arabic word in delil; leave empty arrays when none apply.\n6. Keep every explanation in {{LANG}} VERY CONCISE (at most 1 short sentence). Limit lists to at most 3 items (cumle_ogeleri max 6). Leave empty strings as \"\".\n7. Process at most 18 words; note in uyarilar if truncated.\n8. Keep `guven` strictly one of: \"kesin\", \"tartismali\", \"emin_degilim\"; keep `tur` strictly one of: \"harf\", \"fiil\", \"isim\", \"zamir\", \"ek\".\n\nOUTPUT SCHEMA (exact keys):\n{\"harekeEklendi\":false,\"ozet_tr\":\"\",\"ceviri_tr\":\"\",\"cumle_turu\":\"\",\"cumle_ogeleri\":[{\"oge\":\"Fiil|Fâil|Mübtedâ|Haber|Mef'ûl|Car-Mecrur|Mudâf\",\"metin\":\"\",\"aciklama\":\"\"}],\"vecihler\":[{\"kelime\":\"\",\"vecih_tr\":\"\",\"guven\":\"tartismali|emin_degilim\"}],\"kelimeler\":[{\"yuzey\":\"kelime, harekeli\",\"parcalar\":[{\"metin\":\"\",\"etiket_ar\":\"kısa i'rab etiketi, ör. فعل ماض\",\"etiket_tr\":\"kısa Türkçe karşılığı\",\"tur\":\"harf|fiil|isim|zamir|ek\",\"irab_ar\":\"tam i'rab cümlesi Arapça, mahalli dahil\"}],\"kok\":\"س ق ي\",\"vezin\":\"\",\"bab\":\"\",\"tasrif\":\"\",\"kelime_turu\":\"\",\"anlam_kok_tr\":\"\",\"anlam_baglam_tr\":\"\",\"anlam_alani\":\"\",\"es_anlamlilar\":[],\"zit\":[],\"ilgili\":[],\"nahiv_tr\":\"\",\"guven\":\"kesin|tartismali|emin_degilim\",\"not_tr\":\"\"}],\"belagat\":{\"meani\":[{\"baslik\":\"\",\"delil\":\"metinden alıntı\",\"aciklama_tr\":\"\",\"guven\":\"kesin|tartismali|emin_degilim\"}],\"beyan\":[],\"bedi\":[],\"ozet_tr\":\"\"},\"uyarilar\":[]}\n\nARABIC TEXT:\n{{INPUT}}";

function buildServerPrompt(text, lang) {
  if (!lang || lang === 'tr' || !LANG_NAMES[lang]) return PROMPT_TR + text;
  return PROMPT_OTHER.split('{{LANG}}').join(LANG_NAMES[lang]).replace('{{INPUT}}', () => text);
}

const MAX_PROMPT_CHARS = 8000;
const MAX_BODY_BYTES = 24000;
const CACHE_TTL_GEMINI_SEC = 60 * 60 * 24 * 30; // 30 gün
const CACHE_TTL_FALLBACK_SEC = 60 * 60 * 24;    // 24 saat
const COOLDOWN_429_SEC = 600;                   // Kota dolan model 10 dk atlanır
const COOLDOWN_5XX_SEC = 90;                    // Yoğun/zaman aşımı veren model 90 sn atlanır
const GEMINI_PER_MODEL_TIMEOUT_MS = 40000;      // Kısa cümle bile 7-22 sn sürebiliyor; kısa sınır analizleri yarıda kesiyordu
const GEMINI_TOTAL_BUDGET_MS = 40000;           // Gemini için toplam üst bütçe (hızlı 429/503'te sıradaki modele süre kalır)
const GEMINI_MIN_SLICE_MS = 6000;               // Kalan süre bunun altındaysa sıradaki Gemini modeli denenmez
const UPSTREAM_TOTAL_BUDGET_MS = 58000;         // İki sağlayıcının toplamı; istemcinin 65 sn sınırının altında kalmalı
const WORKERS_AI_HEDGE_MS = 10000;              // Gemini bu sürede dönmezse yedek onunla birlikte çalışır, ilk geçerli sonuç kazanır
const WORKERS_AI_TOTAL_BUDGET_MS = 48000;       // Workers AI yedeği için üst bütçe
const WORKERS_AI_MIN_SLICE_MS = 6000;           // Kalan süre bunun altındaysa sıradaki Workers AI modeli denenmez
const GEMINI_MAX_ATTEMPTS = 3;                  // Tek istekte en çok 3 aktif Gemini modeli denenir

// Yedek sınırlayıcı: RATE_LIMITER bağlantısı tanımlı değilse isolate başına IP'den dakikada en çok 12 istek.
const WINDOW_MS = 60000, MAX_PER_WINDOW = 12;
const hits = new Map();
function fallbackLimit(ip) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > WINDOW_MS) hits.delete(k);
  const h = hits.get(ip);
  if (!h || now - h.t > WINDOW_MS) { hits.set(ip, { t: now, n: 1 }); return true; }
  return ++h.n <= MAX_PER_WINDOW;
}
async function allowed(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || 'anon';
  if (env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === 'function') {
    const { success } = await env.RATE_LIMITER.limit({ key: ip });
    return success;
  }
  return fallbackLimit(ip);
}

function getExpectedHostnames(env) {
  const raw = typeof env.TURNSTILE_HOSTNAMES === 'string' && env.TURNSTILE_HOSTNAMES.trim()
    ? env.TURNSTILE_HOSTNAMES.split(',').map(h => h.trim()).filter(Boolean)
    : DEFAULT_TURNSTILE_HOSTNAMES;
  return new Set(raw.filter(h => h !== 'localhost' && h !== '127.0.0.1'));
}

async function verifyTurnstile(token, clientIp, env) {
  const expectedHostnames = getExpectedHostnames(env);
  if (!env.TURNSTILE_SECRET || expectedHostnames.size === 0) return false;
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return false;

  const form = new URLSearchParams({
    secret: env.TURNSTILE_SECRET,
    response: token
  });
  if (clientIp) form.set('remoteip', clientIp);

  let result;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(8000),
      body: form
    });
    if (!r.ok) return false;
    result = await r.json();
  } catch (_) {
    return false;
  }

  return (
    result &&
    result.success === true &&
    result.action === TURNSTILE_ACTION &&
    expectedHostnames.has(result.hostname)
  );
}

function cors(origin) {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-expose-headers': 'x-irab-cache, x-irab-provider, x-irab-model, x-irab-session',
    'vary': 'origin'
  };
}

/* Oturum başında bir kez Turnstile doğrulaması: 6 saat geçerli HMAC-SHA256 imzalı oturum token'ı */
const SESSION_TTL_MS = 6 * 60 * 60 * 1000;
// Oturum imzası için ayrı bir secret (SESSION_SECRET) tanımlıysa o kullanılır; yoksa eski davranış (TURNSTILE_SECRET).
function sessionSecret(env) {
  return (typeof env.SESSION_SECRET === 'string' && env.SESSION_SECRET.length >= 16) ? env.SESSION_SECRET : env.TURNSTILE_SECRET;
}
async function signSessionToken(clientIp, secret) {
  const exp = Date.now() + SESSION_TTL_MS;
  const ipHashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clientIp + ':' + secret));
  const ipTag = Array.from(new Uint8Array(ipHashBuf).slice(0, 8), b => b.toString(16).padStart(2, '0')).join('');
  const payload = exp + '.' + ipTag;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const sig = Array.from(new Uint8Array(sigBuf), b => b.toString(16).padStart(2, '0')).join('');
  return payload + '.' + sig;
}
async function verifySessionToken(token, clientIp, secret) {
  if (typeof token !== 'string' || !secret) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const exp = Number(parts[0]);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const ipHashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clientIp + ':' + secret));
  const ipTag = Array.from(new Uint8Array(ipHashBuf).slice(0, 8), b => b.toString(16).padStart(2, '0')).join('');
  if (parts[1] !== ipTag) return false;
  const payload = parts[0] + '.' + parts[1];
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const expected = Array.from(new Uint8Array(sigBuf), b => b.toString(16).padStart(2, '0')).join('');
  if (parts[2].length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= parts[2].charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function json(obj, status, origin, extraHeaders) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json', ...cors(origin), ...(extraHeaders || {}) }
  });
}

async function makeCacheKey(tier, prompt) {
  const bytes = new TextEncoder().encode(tier + '\n' + prompt.trim());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  return 'v1:' + tier + ':' + hex;
}

function extractValidIrabJson(rawText) {
  if (typeof rawText !== 'string' || !rawText) return null;
  const a = rawText.indexOf('{');
  const b = rawText.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try {
    const parsed = JSON.parse(rawText.slice(a, b + 1));
    if (parsed && Array.isArray(parsed.kelimeler) && parsed.kelimeler.length > 0) {
      return rawText.slice(a, b + 1);
    }
  } catch (_) {
    return null;
  }
  return null;
}

function buildGeminiConfig(model) {
  const gen = { maxOutputTokens: 8192, responseMimeType: 'application/json' };
  if (model === 'gemini-3.5-flash' || model === 'gemini-3.5-flash-lite') {
    gen.thinkingConfig = { thinkingLevel: 'minimal' };
  } else if (model === 'gemini-3.6-flash' || model === 'gemini-3.8-flash' || model === 'gemini-4-hydrogen') {
    gen.thinkingConfig = { thinkingLevel: 'low' };
  }
  return gen;
}

function summarizeUpstreamError(rawText) {
  try {
    const j = JSON.parse(rawText);
    const err = j && j.error;
    if (err) {
      return {
        status: err.status || null,
        code: err.code || null,
        message: typeof err.message === 'string' ? err.message.slice(0, 220) : ''
      };
    }
  } catch (_) {}
  return { message: String(rawText || '').slice(0, 220) };
}

function markCooldown(kv, ctx, model, ttlSec, reason) {
  if (!kv || typeof kv.put !== 'function') return;
  const ttl = Math.max(60, ttlSec); // KV minimum expirationTtl is 60s
  ctx.waitUntil(
    kv.put('cd:' + model, reason, { expirationTtl: ttl }).catch(() => {})
  );
}

async function getActiveGeminiModels(chain, kv) {
  if (!kv || typeof kv.get !== 'function') return chain;
  try {
    const flags = await Promise.all(chain.map(m => kv.get('cd:' + m).catch(() => null)));
    return chain.filter((_, i) => !flags[i]);
  } catch (_) {
    return chain;
  }
}

async function tryGeminiChain(prompt, tier, apiKey, kv, ctx) {
  const fullChain = GEMINI_CHAINS[tier] || GEMINI_CHAINS.default;
  const activeChain = await getActiveGeminiModels(fullChain, kv);
  if (!activeChain.length) {
    console.log(JSON.stringify({ event: 'gemini_all_in_cooldown', tier }));
    return { ok: false, sawRateLimit: true, lastStatus: 429 };
  }

  const modelsToTry = activeChain.slice(0, GEMINI_MAX_ATTEMPTS);
  const startedAt = Date.now();
  let sawRateLimit = false;
  let lastStatus = 502;

  for (const model of modelsToTry) {
    const remaining = GEMINI_TOTAL_BUDGET_MS - (Date.now() - startedAt);
    if (remaining < GEMINI_MIN_SLICE_MS) break;
    const timeoutMs = Math.min(GEMINI_PER_MODEL_TIMEOUT_MS, remaining);

    try {
      const upstream = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(apiKey),
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: buildGeminiConfig(model)
          })
        }
      );

      const raw = await upstream.text();
      if (!upstream.ok) {
        lastStatus = upstream.status;
        if (upstream.status === 429) {
          sawRateLimit = true;
          markCooldown(kv, ctx, model, COOLDOWN_429_SEC, '429');
        } else if (upstream.status >= 500 || upstream.status === 404) {
          markCooldown(kv, ctx, model, COOLDOWN_5XX_SEC, String(upstream.status));
        }
        const summary = summarizeUpstreamError(raw);
        console.error(JSON.stringify({
          event: 'gemini_attempt_failed',
          model,
          httpStatus: upstream.status,
          error: summary
        }));
        if (upstream.status === 401 || upstream.status === 403 || (upstream.status === 400 && /api[_ ]?key/i.test(summary.message || ''))) {
          break;
        }
        continue;
      }

      let parsedResp;
      try { parsedResp = JSON.parse(raw); } catch (_) { continue; }
      const cand = Array.isArray(parsedResp.candidates) ? parsedResp.candidates[0] : null;
      const parts = cand && cand.content && Array.isArray(cand.content.parts) ? cand.content.parts : [];
      const text = parts.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('');
      const truncated = cand && cand.finishReason === 'MAX_TOKENS';
      const validJson = !truncated ? extractValidIrabJson(text) : null;

      if (!text || truncated || !validJson) {
        console.error(JSON.stringify({
          event: 'gemini_invalid_payload',
          model,
          finishReason: cand && cand.finishReason ? cand.finishReason : 'empty'
        }));
        continue;
      }

      return {
        ok: true,
        provider: 'gemini',
        model,
        body: raw,
        cacheable: true
      };
    } catch (err) {
      markCooldown(kv, ctx, model, COOLDOWN_5XX_SEC, 'timeout');
      console.error(JSON.stringify({
        event: 'gemini_attempt_exception',
        model,
        message: err && err.message ? String(err.message).slice(0, 180) : 'unknown'
      }));
    }
  }

  return { ok: false, sawRateLimit, lastStatus };
}

async function tryWorkersAiChain(prompt, aiBinding, budgetMs = WORKERS_AI_TOTAL_BUDGET_MS) {
  if (!aiBinding || typeof aiBinding.run !== 'function') {
    return { ok: false };
  }

  const startedAt = Date.now();
  let timedOut = false;
  for (const spec of WORKERS_AI_MODELS) {
    const remaining = budgetMs - (Date.now() - startedAt);
    if (remaining < WORKERS_AI_MIN_SLICE_MS) break;
    let timer;
    try {
      // Workers AI çağrısı kendiliğinden zaman aşımına uğramaz; takılırsa tüm istek 65 sn'lik istemci sınırına dayanırdı.
      const res = await Promise.race([
        aiBinding.run(spec.id, {
          messages: [
            { role: 'system', content: WORKERS_AI_SYSTEM },
            { role: 'user', content: prompt }
          ],
          ...spec.opts
        }),
        new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('workers_ai_timeout')), remaining); })
      ]);
      clearTimeout(timer);

      let text = '';
      let finishReason = 'STOP';
      if (res && Array.isArray(res.choices) && res.choices[0] && res.choices[0].message) {
        const msg = res.choices[0].message;
        if (typeof msg.content === 'string') text = msg.content;
        if (res.choices[0].finish_reason === 'length') finishReason = 'MAX_TOKENS';
      } else if (res && typeof res.response === 'string') {
        text = res.response;
      } else if (res && res.response && typeof res.response === 'object') {
        text = JSON.stringify(res.response);
      }

      const validJson = finishReason !== 'MAX_TOKENS' ? extractValidIrabJson(text) : null;
      if (!validJson) {
        console.error(JSON.stringify({
          event: 'workers_ai_invalid_payload',
          model: spec.id,
          finishReason
        }));
        continue;
      }

      const envelope = JSON.stringify({
        candidates: [{
          content: { parts: [{ text: validJson }] },
          finishReason
        }]
      });

      return {
        ok: true,
        provider: 'workers-ai',
        model: spec.id,
        body: envelope,
        cacheable: true
      };
    } catch (err) {
      clearTimeout(timer);
      if (err && err.message === 'workers_ai_timeout') timedOut = true;
      console.error(JSON.stringify({
        event: 'workers_ai_failed',
        model: spec.id,
        message: err && err.message ? String(err.message).slice(0, 180) : 'unknown'
      }));
    }
  }

  return { ok: false, timedOut };
}

async function runProviders(prompt, tier, env, ctx) {
  const startedAt = Date.now();
  const none = { ok: false, sawRateLimit: false, lastStatus: 502 };
  const gemini = env.GEMINI_API_KEY
    ? tryGeminiChain(prompt, tier, env.GEMINI_API_KEY, env.IRAB_CACHE, ctx).catch(() => none)
    : Promise.resolve(none);
  if (!env.AI) return gemini;

  let timer;
  const early = await Promise.race([
    gemini,
    new Promise(res => { timer = setTimeout(() => res(null), WORKERS_AI_HEDGE_MS); })
  ]);
  clearTimeout(timer);
  if (early && early.ok) return early;

  const budget = Math.min(WORKERS_AI_TOTAL_BUDGET_MS, UPSTREAM_TOTAL_BUDGET_MS - (Date.now() - startedAt));
  const backup = tryWorkersAiChain(prompt, env.AI, budget).catch(() => ({ ok: false }));
  const first = await Promise.race([gemini.then(r => (r.ok ? r : backup)), backup.then(r => (r.ok ? r : gemini))]);
  if (first.ok) return first;
  const [g, w] = await Promise.all([gemini, backup]);
  return { ...g, timedOut: !!w.timedOut };
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('origin') || '';
    const okOrigin = ALLOWED_ORIGINS.includes(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: okOrigin ? 204 : 403, headers: okOrigin ? cors(origin) : {} });
    }
    if (!okOrigin) return json({ error: { message: 'İzin verilmeyen kaynak: ' + origin } }, 403, ALLOWED_ORIGINS[0]);
    if (request.method !== 'POST') return json({ error: { message: 'Yalnızca POST.' } }, 405, origin);
    if (!env.TURNSTILE_SECRET) return json({ error: { message: 'Sunucuda TURNSTILE_SECRET tanımlı değil.' } }, 500, origin);
    if (!env.GEMINI_API_KEY && !env.AI) return json({ error: { message: 'Sunucuda analiz sağlayıcısı tanımlı değil.' } }, 500, origin);

    if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) {
      return json({ error: { message: 'İstek çok büyük.' } }, 413, origin);
    }
    if (!(await allowed(request, env))) {
      return json({ error: { message: 'Çok fazla istek. Biraz bekleyip tekrar dene.' } }, 429, origin);
    }

    let body;
    try { body = await request.json(); } catch (_) { return json({ error: { message: 'Geçersiz istek.' } }, 400, origin); }

    const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken : '';
    const tsToken = typeof body.turnstileToken === 'string'
      ? body.turnstileToken
      : (typeof body['cf-turnstile-response'] === 'string' ? body['cf-turnstile-response'] : '');
    const clientIp = request.headers.get('cf-connecting-ip') || '';
    let issuedSession = '';
    let humanOk = false;
    if (sessionToken) {
      humanOk = await verifySessionToken(sessionToken, clientIp, sessionSecret(env));
      if (humanOk) issuedSession = sessionToken;
    }
    if (!humanOk) {
      humanOk = await verifyTurnstile(tsToken, clientIp, env);
      if (humanOk) {
        issuedSession = await signSessionToken(clientIp, sessionSecret(env));
      }
    }
    if (!humanOk) {
      return json({
        error: {
          code: 'turnstile_failed',
          message: 'Bot doğrulaması tamamlanamadı. Sayfadaki doğrulama kutusunu onaylayıp tekrar dene.'
        }
      }, 403, origin);
    }

    // Turnstile bu istekte harcandıysa, analiz hata verse bile oturum token'ı istemciye geri döner.
    const sessHeader = issuedSession ? { 'x-irab-session': issuedSession } : {};

    // Yeni istemci yalnızca { text, lang } gönderir ve istem burada kurulur.
    // Eski istemciler tam istemi 'prompt' olarak gönderiyordu; LEGACY_PROMPT=0 verilince bu yol kapanır.
    let prompt = '';
    if (typeof body.text === 'string') {
      const text = body.text.trim();
      if (!text || text.length > MAX_TEXT_CHARS || !/[\u0600-\u06FF]/.test(text)) {
        return json({ error: { message: 'Metin boş, çok uzun ya da Arapça değil.' } }, 400, origin, sessHeader);
      }
      prompt = buildServerPrompt(text, typeof body.lang === 'string' ? body.lang : 'tr');
    } else if (env.LEGACY_PROMPT !== '0') {
      prompt = typeof body.prompt === 'string' ? body.prompt : '';
      if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
        return json({ error: { message: 'Metin boş ya da çok uzun.' } }, 400, origin, sessHeader);
      }
    } else {
      return json({ error: { message: 'Geçersiz istek.' } }, 400, origin, sessHeader);
    }

    const tier = body.tier === 'complex' && env.ALLOW_COMPLEX === '1'
      ? 'complex'
      : (body.tier === 'quick' ? 'quick' : 'default');

    // 1. Katman: Ortak KV Önbelleği
    let cacheKey = '';
    if (env.IRAB_CACHE && typeof env.IRAB_CACHE.get === 'function') {
      try {
        cacheKey = await makeCacheKey(tier, prompt);
        const cached = await env.IRAB_CACHE.get(cacheKey);
        if (cached) {
          console.log(JSON.stringify({ event: 'analysis_ok', provider: 'cache', tier, cache: 'HIT' }));
          return new Response(cached, {
            status: 200,
            headers: {
              'content-type': 'application/json',
              'x-irab-cache': 'HIT',
              'x-irab-provider': 'cache',
              ...(issuedSession ? { 'x-irab-session': issuedSession } : {}),
              ...cors(origin)
            }
          });
        }
      } catch (err) {
        console.error(JSON.stringify({
          event: 'kv_read_failed',
          message: err && err.message ? String(err.message).slice(0, 140) : 'unknown'
        }));
      }
    }

    // 2. Katman: Gemini zinciri; gecikir ya da hata verirse Workers AI yedeği de başlar
    const result = await runProviders(prompt, tier, env, ctx);

    if (!result.ok && result.timedOut) {
      return json({ error: { code: 'upstream_timeout', message: 'Çözümleme servisi yanıt vermedi (yoğunluk). Birkaç saniye sonra tekrar dene.' } }, 504, origin, sessHeader);
    }
    if (!result.ok) {
      return json(
        { error: { message: 'Çözümleme servisi şu an yoğun (' + (result.sawRateLimit ? 429 : result.lastStatus) + ').' } },
        result.sawRateLimit ? 429 : 502,
        origin,
        sessHeader
      );
    }

    console.log(JSON.stringify({
      event: 'analysis_ok',
      provider: result.provider,
      model: result.model,
      tier,
      cache: 'MISS'
    }));

    if (result.cacheable && cacheKey && env.IRAB_CACHE && typeof env.IRAB_CACHE.put === 'function') {
      const ttl = result.provider === 'gemini' ? CACHE_TTL_GEMINI_SEC : CACHE_TTL_FALLBACK_SEC;
      ctx.waitUntil(
        env.IRAB_CACHE.put(cacheKey, result.body, { expirationTtl: ttl }).catch(err => {
          console.error(JSON.stringify({
            event: 'kv_write_failed',
            message: err && err.message ? String(err.message).slice(0, 140) : 'unknown'
          }));
        })
      );
    }

    return new Response(result.body, {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'x-irab-cache': 'MISS',
        'x-irab-provider': result.provider,
        'x-irab-model': result.model,
        ...(issuedSession ? { 'x-irab-session': issuedSession } : {}),
        ...cors(origin)
      }
    });
  }
};
