# Bilgi Yarışması

iPhone için internetsiz çalışan Türkçe bilgi yarışması (PWA). Altı konu, süreli sorular ve üç joker vardır. Sorular kolaydan zora gider; ilk yanlışta yarış biter, skor ve rekor telefona kaydedilir.

"Oyunlar" sekmesinde sekiz klasik oyun bulunur: Mayın Tarlası, Tavla, Batak (ihaleli, gömmeli), Blackjack, Texas Hold'em, Kılıç, Barbut ve Sudoku. Rakipler bilgisayardır. Zarlar ve kartlar bilerek oyuncudan yanadır: ona daha iyi, rakiplere daha kötü gelir. Fişler yalnızca oyun içindir, gerçek para yoktur.

HTML, CSS ve JavaScript ile yazıldı, derleme adımı yoktur. Dosya değişince `sw.js` içindeki `SURUM` artırılmalıdır, yoksa telefonlar yeni sürümü almaz. Yeni dosyalar oradaki `DOSYALAR` listesine de eklenir.

## Galerim (`galeri/`)

Dört aracın üç boyutlu galerisi. Derleme adımı yok; `three.js` yerel (`galeri/kutuphane/`, MIT). Kendi `manifest.json` ve `sw.js` dosyası vardır; dosyalar değişince `galeri/sw.js` içindeki `SURUM` artırılır.

**Araç modelleri bu depoda yoktur ve eklenmez.** Kullanıcı `galerim.paket` dosyasını (ya da herhangi bir `.glb`) uygulamada seçer; modeller yalnızca telefonun IndexedDB deposunda durur. Tarayıcı sınaması: `npm run test:galeri`. Ham modelleri küçültüp pakete çeviren betikler `hazirlik/` klasöründedir.

## Soru ekleme

Sorular `js/sorular.js` içindedir. Yeni soru, ilgili listenin sonuna eklenir; doğru cevap her zaman ilk şıktır, oyun şıkları karıştırır.

Aynı kalıptaki sorular `js/sorular/<konu>.js` içinde `konu|cevap` çiftleri olarak durur; soru metni ve yanlış şıklar oradan üretilir. Yeni çift, ilgili zorluk satırının sonuna eklenir: aradan silmek ya da araya eklemek soru numaralarını kaydırır. Aynı kalıpta iki doğru cevabı olabilecek çift eklenmemelidir.

## Testler

- `npm test`: oyun kuralları, soru bankası ve çevrimdışı dosya listesi
- `npm run test:tarayici`: uygulamayı iPhone boyutunda açıp dolaşır (Playwright gerekir)

## Lisanslar

Yazı tipleri: Zilla Slab (`fonts/LICENSE.txt`) ve Bricolage Grotesque (`fonts/bricolage-LICENSE.txt`).

Hazır kütüphaneler `js/kutuphane` içindedir (MIT): [sudoku.js](https://github.com/robatron/sudoku.js) ve [pokersolver](https://github.com/goldfire/pokersolver).

Görsellerin kaynağı `resim/LICENSE.txt` içindedir.
