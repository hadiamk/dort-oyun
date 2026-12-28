# Oyun Salonu

iPhone için internetsiz çalışan, tek kişilik on bir klasik oyun (PWA): Mayın Tarlası, Tavla, Batak (ihaleli, gömmeli), 101 Okey (katlamasız, katlamalı), Soliter, Spider Soliter, Blackjack, Texas Hold'em, Kılıç, Barbut ve Sudoku. Rakipler bilgisayardır; zarlar, taşlar ve kartlar rastgele gelir. Fişler yalnızca oyun içindir, gerçek para yoktur.

HTML, CSS ve JavaScript ile yazıldı, derleme adımı yoktur. Dosya değişince `sw.js` içindeki `SURUM` artırılmalıdır, yoksa telefonlar yeni sürümü almaz. Yeni dosyalar oradaki `DOSYALAR` listesine de eklenir.

## Galerim (`galeri/`)

Dört aracın üç boyutlu galerisi. Derleme adımı yok; `three.js` yerel (`galeri/kutuphane/`, MIT). Kendi `manifest.json` ve `sw.js` dosyası vardır; dosyalar değişince `galeri/sw.js` içindeki `SURUM` artırılır.

**Araç modelleri bu depoda yoktur ve eklenmez.** Kullanıcı `galerim.paket` dosyasını (ya da herhangi bir `.glb`) uygulamada seçer; modeller yalnızca telefonun IndexedDB deposunda durur. Tarayıcı sınaması: `npm run test:galeri`. Ham modelleri küçültüp pakete çeviren betikler `hazirlik/` klasöründedir.

## Testler

- `npm test`: oyun kuralları ve çevrimdışı dosya listesi
- `npm run test:tarayici`: uygulamayı iPhone boyutunda açıp dolaşır (Playwright gerekir)

## Lisanslar

Yazı tipleri: Zilla Slab (`fonts/LICENSE.txt`) ve Bricolage Grotesque (`fonts/bricolage-LICENSE.txt`).

Hazır kütüphaneler `js/kutuphane` içindedir (MIT): [sudoku.js](https://github.com/robatron/sudoku.js) ve [pokersolver](https://github.com/goldfire/pokersolver).

Görsellerin kaynağı `resim/LICENSE.txt` içindedir.
