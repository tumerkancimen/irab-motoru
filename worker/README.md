# İ'râb Motoru vekili (Cloudflare Worker)

Ziyaretçi anahtarı girmezse çözümleme bu worker üzerinden 3 katmanlı ücretsiz yapı ile çalışır:

1. **Ortak KV Önbelleği (`IRAB_CACHE`):** Başarılı çözümlemeler metin + hız seviyesine göre SHA-256 anahtarıyla Cloudflare KV'de saklanır (Gemini yanıtları 30 gün, acil yedek yanıtları 24 saat). Aynı metin tekrar sorulduğunda 0 kota ile anında döner.
2. **Gemini Otomatik Model Yedekleme:** Ücretsiz katmanda her modelin kotası ayrı sayıldığı için `429` / `503` / `404` durumunda worker sıradaki Gemini modeline geçer (`gemini-3.5-flash-lite` → `gemini-3.5-flash` → `gemini-3.6-flash` → `gemini-3.8-flash` → `gemini-4-hydrogen`).
3. **Cloudflare Workers AI Acil Yedeği (`AI`):** Tüm Gemini modelleri o gün dolarsa, aynı Cloudflare hesabındaki ücretsiz Workers AI katmanı (`@cf/google/gemma-4-26b-a4b-it`, yedek `@cf/meta/llama-4-scout-17b-16e-instruct`) devreye girer.

## Gerekli ayarlar
- **Secrets:** `TURNSTILE_SECRET` ve `GEMINI_API_KEY` (asla istemciye veya GitHub'a konmaz).
- **Bindings:**
  - `RATE_LIMITER` (Rate Limiting, ör. 12 istek / 60 sn; yoksa isolate içi yedek sayaç çalışır).
  - `IRAB_CACHE` (KV Namespace — `irab-motoru-cache`).
  - `AI` (Workers AI binding).
- **Turnstile doğrulaması:** Worker her istekte `https://challenges.cloudflare.com/turnstile/v0/siteverify` üzerinden `success === true`, `action === "irab_analyze"` ve üretim alan adı (`tumerkancimen.com`, `www.tumerkancimen.com`, `tumerkancimen.github.io`) kontrolü yapar.
- **İstem sunucuda kurulur:** İstemci yalnızca `text` (Arapça metin) ve `lang` gönderir; Gemini'ye giden istem Worker'da kurulur (şablonlar `index.html`'deki `PROMPT`/`buildPrompt` ile aynı tutulmalı). Güncellenmemiş eski istemciler için tam `prompt` kabul edilmeye devam eder; sayfa güncellendikten sonra `LEGACY_PROMPT=0` verilirse bu yol kapanır ve Worker keyfi istemleri Gemini'ye taşıyamaz.
- **Ayrı oturum anahtarı (isteğe bağlı):** `SESSION_SECRET` (en az 16 karakter) tanımlanırsa oturum token'ı onunla imzalanır; yoksa `TURNSTILE_SECRET` kullanılır. Değiştirmek açık oturumları geçersiz kılar (istemci otomatik yeniden doğrular).
- **Değişken (isteğe bağlı):** `ALLOW_COMPLEX=1` pahalı `gemini-3.1-pro-preview` seviyesini açar. Varsayılan kapalıdır; kapalıyken `tier: "complex"` istekleri `default` zincirine düşer.

## Not
`Origin` denetimi yalnızca tarayıcıları kısıtlar, tarayıcı dışı istemciler bu başlığı taklit edebilir. Gerçek koruma Turnstile + hız sınırıdır.

## Yükleme

`worker/wrangler.toml`, Cloudflare'daki mevcut binding'lerle (AI, IRAB_CACHE, RATE_LIMITER) birebir aynıdır; bu yüzden `cd worker && npx wrangler deploy` binding'leri silmeden yükler. Secret'lar (TURNSTILE_SECRET, GEMINI_API_KEY, isteğe bağlı SESSION_SECRET) dosyada tutulmaz; `wrangler secret put` ile ya da panelden ayarlanır ve yüklemede korunur.
