# İ'râb Motoru

Arapça kelime veya cümleyi i'râb, morfoloji, semantik ve belâgat yönünden çözümleyen tek sayfalık araç.

Adres: https://tumerkancimen.github.io/irab-motoru/

## Ne yapar

Yazılan Arapça metni dört katmanda çözümler:

- **İ'râb** — kelimeyi parçalarına ayırır (önek, kök, bitişik zamirler), her parça için Arapça i'râb cümlesini verir.
- **Morfoloji** — kök, vezin, bâb ve tasrîf.
- **Semantik** — kök anlamı, bağlamdaki anlam, anlam alanı, eş ve zıt anlamlılar.
- **Belâgat** — meânî, beyân ve bedî' tespitleri, her biri metinden delille.

Her tespitin yanında bir güven etiketi bulunur: kesin, tartışmalı veya emin değilim.

## Analiz motoru

Sayfa statiktir. Analiz varsayılan olarak Gemini ile, `worker/` klasöründeki Cloudflare Worker üzerinden yapılır; Worker Turnstile doğrulaması, oturum belirteci, hız sınırı ve sonuç önbelleği uygular (ayrıntı için `worker/README.md`). İsteyen ziyaretçi kendi Gemini veya Anthropic API anahtarını girebilir; anahtar yalnızca tarayıcının localStorage'ında durur ve doğrudan sağlayıcıya gönderilir. "Ayrıntılı" hız kademesi yalnızca kendi anahtarınızla çalışır. Analiz kullanılamadığında sayfa örnek bir sonuç gösterir.

## Uyarı

Çıktı bir ön çözümlemedir. Motor kaynak veya şiir nisbeti uydurmaz; sûre-âyet numarası yalnızca örnek çıktılarda görülebilir ve doğrulanmalıdır; ödevde kullanmadan önce güvenilir bir kaynakla karşılaştırın.

## Lisans

Tüm hakları saklıdır. Kaynak gösterilerek alıntı yapılabilir; toplu kopyalama ve yeniden yayımlama yazılı izne tabidir. Ayrıntı için `LICENSE`.
