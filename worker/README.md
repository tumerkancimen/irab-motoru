# İ'râb Motoru vekili (Cloudflare Worker)

Ziyaretçi anahtarı girmezse çözümleme bu worker üzerinden sayfa sahibinin Gemini hesabıyla çalışır.

## Gerekli ayarlar
- **Secrets:** `GEMINI_API_KEY` ve `TURNSTILE_SECRET` (Cloudflare Turnstile widget gizli anahtarı — asla istemciye veya GitHub'a konmaz).
- **Turnstile doğrulaması:** Worker her istekte `https://challenges.cloudflare.com/turnstile/v0/siteverify` üzerinden `success === true`, `action === "irab_analyze"` ve üretim alan adı (`tumerkancimen.com`, `www.tumerkancimen.com`, `tumerkancimen.github.io`) kontrolü yapar.
- **Rate limiting bağlantısı (önerilir):** Cloudflare panelinde Workers → bu worker → Settings → Bindings → *Rate Limiting*, değişken adı `RATE_LIMITER`, örneğin 10 istek / 60 sn. `wrangler` kullanıyorsan:

```toml
[[unsafe.bindings]]
name = "RATE_LIMITER"
type = "ratelimit"
namespace_id = "1001"
simple = { limit = 10, period = 60 }
```

  Bağlantı yoksa worker, isolate başına IP'den dakikada 12 istekle sınırlayan yedek sayaca düşer (garanti değil, sadece kaba koruma).
- **Değişken (isteğe bağlı):** `ALLOW_COMPLEX=1` pahalı `gemini-3.1-pro-preview` seviyesini açar. Varsayılan kapalıdır; kapalıyken `tier: "complex"` istekleri `default` modele düşer.

## Not
`Origin` denetimi yalnızca tarayıcıları kısıtlar, tarayıcı dışı istemciler bu başlığı taklit edebilir. Gerçek koruma hız sınırıdır.
