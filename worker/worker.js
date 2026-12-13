// İ'râb Motoru için Cloudflare Worker vekili.
// Gemini anahtarı ve Turnstile gizli anahtarı burada (Secret olarak) saklanır; ziyaretçi anahtar girmez.
// Gerekli Secrets: GEMINI_API_KEY, TURNSTILE_SECRET
// Kötüye kullanım koruması (README.md'ye bak):
//  - Turnstile sunucu tarafı Siteverify doğrulaması (action: "irab_analyze", yalnızca üretim alan adları).
//  - RATE_LIMITER (Workers Rate Limiting bağlantısı): IP başına istek sınırı; yoksa isolate içi yedek sınır çalışır.
//  - ALLOW_COMPLEX=1 (isteğe bağlı değişken): pahalı "complex" model seviyesini açar; varsayılan kapalıdır.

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
const MODELS = {
  quick: 'gemini-3.5-flash-lite',
  default: 'gemini-3.5-flash',
  complex: 'gemini-3.1-pro-preview'
};
const MAX_PROMPT_CHARS = 8000;
const MAX_BODY_BYTES = 24000;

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
  // Üretim doğrulamasında localhost / 127.0.0.1 asla kabul edilmez.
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
      signal: AbortSignal.timeout(10000),
      body: form
    });
    if (!r.ok) return false;
    result = await r.json();
  } catch (_) {
    // Ağ hatası, 2xx dışı yanıt veya bozuk JSON: güvenli tarafta kal (fail closed).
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
    'vary': 'origin'
  };
}

function json(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json', ...cors(origin) }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin') || '';
    const okOrigin = ALLOWED_ORIGINS.includes(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: okOrigin ? 204 : 403, headers: okOrigin ? cors(origin) : {} });
    }
    if (!okOrigin) return json({ error: { message: 'İzin verilmeyen kaynak: ' + origin } }, 403, ALLOWED_ORIGINS[0]);
    if (request.method !== 'POST') return json({ error: { message: 'Yalnızca POST.' } }, 405, origin);
    if (!env.GEMINI_API_KEY) return json({ error: { message: 'Sunucuda GEMINI_API_KEY tanımlı değil.' } }, 500, origin);
    if (!env.TURNSTILE_SECRET) return json({ error: { message: 'Sunucuda TURNSTILE_SECRET tanımlı değil.' } }, 500, origin);

    if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) {
      return json({ error: { message: 'İstek çok büyük.' } }, 413, origin);
    }
    if (!(await allowed(request, env))) {
      return json({ error: { message: 'Çok fazla istek. Biraz bekleyip tekrar dene.' } }, 429, origin);
    }

    let body;
    try { body = await request.json(); } catch (_) { return json({ error: { message: 'Geçersiz istek.' } }, 400, origin); }

    const tsToken = typeof body.turnstileToken === 'string'
      ? body.turnstileToken
      : (typeof body['cf-turnstile-response'] === 'string' ? body['cf-turnstile-response'] : '');
    const clientIp = request.headers.get('cf-connecting-ip') || '';
    const humanOk = await verifyTurnstile(tsToken, clientIp, env);
    if (!humanOk) {
      return json({
        error: {
          code: 'turnstile_failed',
          message: 'Bot doğrulaması tamamlanamadı. Sayfadaki doğrulama kutusunu onaylayıp tekrar dene.'
        }
      }, 403, origin);
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
      return json({ error: { message: 'Metin boş ya da çok uzun.' } }, 400, origin);
    }
    const tier = body.tier === 'complex' && env.ALLOW_COMPLEX !== '1' ? 'default' : body.tier;
    const model = Object.prototype.hasOwnProperty.call(MODELS, tier) ? MODELS[tier] : MODELS.default;

    const gen = { maxOutputTokens: 8192, responseMimeType: 'application/json' };
    if (model === 'gemini-3.5-flash') gen.thinkingConfig = { thinkingLevel: 'minimal' };

    const upstream = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(env.GEMINI_API_KEY),
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: gen })
      }
    );
    const text = await upstream.text();
    if (!upstream.ok) {
      // Üst servisin ham hata metni (anahtar/proje ayrıntısı içerebilir) ziyaretçiye iletilmez.
      return json({ error: { message: 'Çözümleme servisi hata verdi (' + upstream.status + ').' } }, upstream.status === 429 ? 429 : 502, origin);
    }
    return new Response(text, {
      status: upstream.status,
      headers: { 'content-type': 'application/json', ...cors(origin) }
    });
  }
};
