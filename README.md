# Bilgi Yarışması

iPhone için internetsiz çalışan Türkçe bilgi yarışması (PWA). Altı konu, üç zorluk, süreli sorular ve üç joker vardır.

"Oyunlar" sekmesinde sekiz klasik oyun bulunur: Mayın Tarlası, Tavla, Batak (ihaleli, gömmeli), Blackjack, Texas Hold'em, Kılıç, Barbut ve Sudoku. Rakipler bilgisayardır. Fişler yalnızca oyun içindir, gerçek para yoktur.

HTML, CSS ve JavaScript ile yazıldı, derleme adımı yoktur. Dosya değişince `sw.js` içindeki `SURUM` artırılmalıdır, yoksa telefonlar yeni sürümü almaz. Yeni dosyalar oradaki `DOSYALAR` listesine de eklenir.

## Soru ekleme

Sorular `js/sorular.js` içindedir. Yeni soru, ilgili listenin sonuna eklenir; doğru cevap her zaman ilk şıktır, oyun şıkları karıştırır.

## Testler

- `npm test`: oyun kuralları, soru bankası ve çevrimdışı dosya listesi
- `npm run test:tarayici`: uygulamayı iPhone boyutunda açıp dolaşır (Playwright gerekir)

## Lisanslar

Yazı tipleri: Zilla Slab (`fonts/LICENSE.txt`) ve Bricolage Grotesque (`fonts/bricolage-LICENSE.txt`).

Hazır kütüphaneler `js/kutuphane` içindedir (MIT): [sudoku.js](https://github.com/robatron/sudoku.js) ve [pokersolver](https://github.com/goldfire/pokersolver).

Görsellerin kaynağı `resim/LICENSE.txt` içindedir.
