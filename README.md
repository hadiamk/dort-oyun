# Oyun Salonu

iPhone için dokuz klasik oyun (PWA), tek başına internetsiz ya da misafirlerle herkes kendi telefonundan: Tavla, Batak (ihaleli, gömmeli), 101 Okey (katlamasız, katlamalı), Blackjack, Texas Hold'em, Türk Pokeri, Kılıç, Barbut ve Sudoku. Boş koltuklarda bilgisayar oynar; zarlar, taşlar ve kartlar rastgele gelir. Fişler yalnızca oyun içindir, gerçek para yoktur.

HTML, CSS ve JavaScript ile yazıldı, derleme adımı yoktur. Dosya değişince `sw.js` içindeki `SURUM` artırılmalıdır, yoksa telefonlar yeni sürümü almaz. Yeni dosyalar oradaki `DOSYALAR` listesine de eklenir.

## Galerim (`galeri/`)

Dört aracın üç boyutlu galerisi. Derleme adımı yok; `three.js` yerel (`galeri/kutuphane/`, MIT). Kendi `manifest.json` ve `sw.js` dosyası vardır; dosyalar değişince `galeri/sw.js` içindeki `SURUM` artırılır.

**Araç modelleri bu depoda yoktur ve eklenmez.** Kullanıcı `galerim.paket` dosyasını (ya da herhangi bir `.glb`) uygulamada seçer; modeller yalnızca telefonun IndexedDB deposunda durur. Tarayıcı sınaması: `npm run test:galeri`. Ham modelleri küçültüp pakete çeviren betikler `hazirlik/` klasöründedir.

## Testler

- `npm test`: oyun kuralları ve çevrimdışı dosya listesi
- `npm run test:misafir`: iki ve daha çok telefonu aynı masada oynatır (Playwright gerekir)
- `npm run test:tarayici`: uygulamayı iPhone boyutunda açıp dolaşır (Playwright gerekir)

## Lisanslar

Yazı tipleri: Zilla Slab (`fonts/LICENSE.txt`) ve Bricolage Grotesque (`fonts/bricolage-LICENSE.txt`).

Hazır kütüphaneler `js/kutuphane` içindedir (MIT): [sudoku.js](https://github.com/robatron/sudoku.js) ve [pokersolver](https://github.com/goldfire/pokersolver).

Görsellerin kaynağı `resim/LICENSE.txt` içindedir.

## Misafir oyuncu

Masayı kuran linki ya da 5 harfli kodu gönderir. Oyunu onun telefonu yönetir (`js/oda.js`); misafire yalnızca kendi koltuğundan görünen durum gider, başkasının kapalı kartı ya da taşı gönderilmez. Misafirin hamlesi masa sahibinin telefonunda kurala göre denetlenir. Bağlantısı 20 saniyeden uzun kopan misafirin yerine bilgisayar oynar, dönünce yerini geri alır.

Mesajları `sunucu/oda.js` taşır (Cloudflare Worker ve Durable Object). Yayınlamak için `sunucu/` içinde `npx wrangler deploy`, sonra `sunucu/kapi/` içinde `npx wrangler pages deploy`. Dışarıya yalnız ikincisinin `pages.dev` adresi açılır; bu adres `js/oda.js` içindeki `SUNUCU` satırına yazılır.
