# Gastronomi Bilimi ve Yemek Tarifleri: proje analizi

27 Aralık 2026. Bu belge plan içindir; uygulama kodu yazılmadı.

## Sonuç

- **Mimari:** Sunucusuz, statik bir web uygulaması (PWA). İçerik, Git'te duran JSON dosyalarıdır. Aylık maliyeti sıfırdır.
- **Tarifler:** İlk tarifleri kendimiz yazalım. Büyük Türkçe setlerdeki tariflerin izinle alındığına dair bir kanıt yok, bu yüzden metinlerini yayımlamayalım.
- **Bilim:** İncelenen kaynakların hiçbiri "bu adım neden yapılır" sorusunu hazır olarak yanıtlamıyor. Bu katmanı makalelere dayanarak biz kuracağız. Projenin asıl değeri ve asıl emeği burada.
- **Bağlantı:** Açıklamalar tarife değil, küçük ve kaynaklı "iddia" kayıtlarına yazılır. Bir iddia yüzlerce tarifte yeniden kullanılır.

## 1. Veri kaynakları

| Kaynak | Ne içeriyor | Biçim ve erişim | Lisans | Karar |
|---|---|---|---|---|
| **RecipeDB** | 118.000'den fazla tarif, 74 ülke, 268 pişirme işlemi; İngilizce | Web araması. Baktığım sayfalarda toplu indirme bağlantısı yok | CC BY-NC-SA 3.0 (sitede yazıyor) | İşlem listesi için fikir verir. İçeri alınmayacak |
| **Turkish Recipe Corpus** (Ethosoft) | 74.768 Türkçe tarif; adındaki "30K" güncel değil | Parquet, açık indirme | CC BY 4.0 yazıyor, tariflerin nereden geldiği yazmıyor | Yalnızca yerel analiz |
| **Turkish Recipes 175K** (mmkocak) | 174.975 Türkçe tarif | JSONL, yaklaşık 474 MB, açık indirme | Apache 2.0 yazıyor, kaynak siteler ve yazarlar bilerek silinmiş | Yalnızca yerel analiz |
| **Turkish Cuisine Canonical Dataset** | Bu adla bir set bulamadım (Hugging Face, Kaggle, GitHub, Zenodo, web) | - | - | Bağlantısı sende varsa gönder |
| **GOS** | 534 yemek kartı (en çok Kolombiya, Meksika, Amerika, Brezilya), 144 malzeme, 30 aroma maddesi. Türk yemeği bulamadım | Markdown ve JSON, GitHub | AGPL 3.0 veya sonrası; lisansı 2026'da üç kez değişmiş | İçeri alınmayacak, şemasından fikir alınabilir |
| **FooDB** | Gıdaların kimyasal bileşenleri; pişirme süreci bilgisi değil | CSV, JSON, XML, SQL olduğu belirtiliyor | Ticari kullanım izne bağlı; kendi lisans sayfasını okuyamadım | Sonraki aşamada aroma bileşikleri için aday |
| **Food Material Properties Database** | Depoda **yalnızca README var**, veri dosyası yok | - | CC0 yazıyor | Şu an kullanılamaz, şeması iyi bir örnek |

Listede olmayan iki aday:

- **Türkiye Mutfak Atlası:** 81 ilden 655 yemek, malzemeleriyle birlikte; CSV, CC BY 4.0. Tarif adımları yok. Kaynağı belli olduğu için hangi yemeklerin ekleneceğini seçmekte kullanılabilir.
- **USDA FoodData Central:** Su, nişasta, protein ve yağ oranları için. CC0 olduğu ikinci elden bilgidir, kullanmadan önce kendi sayfasından doğrulanacak.

### Büyük Türkçe setlerin gerçek kalitesi

Her setin test bölümünden 800'er kayıt ölçtüm. Bu bir örneklemdir, setin tamamı değildir.

| Ölçüm | 175K | Recipe Corpus |
|---|---|---|
| Adımlarında sıcaklık geçen tarif | %41,5 | %37,6 |
| Adımlarında süre geçen tarif | %61,1 | %54,1 |
| Gram, kilo veya mililitreyle verilen malzeme satırı | %9,0 | %6,2 |
| Maillard, pektin, jelatinleşme veya denatürasyon geçen tarif | %0 | %0 |

Bilimsel açıklama için gereken bilgi (gram, sıcaklık) çoğunlukla eksik. Yani lisans sorunu olmasa bile bu tarifler doğrudan kullanılamaz.

### Lisans konusunda dikkat

Bir seti derleyen kişi, başkasının yazdığı metne lisans veremez. 175K örnekleminde 800 kaydın 142'sinde "Binlerce kişinin defterindeki" kalıbı geçiyor; bu, metinlerin bir tarif sitesinden toplandığını düşündürüyor. Malzeme listesi ve yöntem genellikle bilgi sayılır, ama anlatım metni korunabilir. Bu hukuki görüş değildir.

Güvenli yol: setleri kendi bilgisayarında istatistik için kullanmak (hangi yemek yaygın, hangi malzeme hangisiyle geçiyor), yayımlanan her tarifi kendimiz yazmak.

## 2. Teknoloji ve mimari

| Parça | Öneri | Neden |
|---|---|---|
| Site üreteci | Astro + TypeScript | Sayfaları önceden üretir, telefonda az kod çalışır. İçerik şemasını derlerken denetler: olmayan bir iddiaya bağlanan tarif yayına çıkamaz |
| İçerik | Git'te JSON dosyaları | Sunucu yok, her değişikliğin geçmişi var, elle düzenlenebilir |
| Arama | MiniSearch | Tarayıcıda, internetsiz çalışır. Türkçe İ/ı ve "sogan" = "soğan" eşlemesini biz ekleriz |
| Çevrimdışı | Service worker | Uygulama kabuğu ve açılan tarifler saklanır; ayrıca "Tümünü indir" düğmesi olur |
| Kişisel veri | IndexedDB | Favoriler ve notlar telefonda kalır; dışa aktarma düğmesi olur |
| Yayın | GitHub Pages | Ücretsiz |

Veri tabanı sunucusu, üyelik ve yapay zekâ servisi ilk sürümde yok. Dosya yapısı binlerce tarifi taşır; ortak düzenleme gerekirse aynı şema bir veri tabanına aktarılabilir.

**iPhone notu:** Uygulama ana ekrana eklenmeli. Safari, sekmede açılan ve uzun süre kullanılmayan sitelerin verisini silebiliyor; ana ekran uygulamaları için bu risk daha düşük.

**Yeri:** Ayrı bir depo öneriyorum. Bu depo oyun ve harita uygulaması; service worker'ı ve sürümü de onlara ait.

## 3. Veri yapısı

```
Kaynak <── İddia ──> Kavram          (Maillard, pektin, pH ...)
             ^
             ├── Adım ──> Tarif      (bu tarife özel bağlantı)
             └── Kural               (işlem + malzeme: genel bağlantı)
                  ├── İşlem          (kavurma, haşlama ...)
                  └── Malzeme        (soğan, kuru fasulye ...)
```

| Kayıt | Önemli alanlar |
|---|---|
| Tarif | ad, kategori, mutfak, porsiyon, malzemeler (gram ve ev ölçüsü), adımlar, püf noktaları, alternatifler |
| Adım | metin, işlem, malzemeler, sıcaklık, süre aralığı, bitti işareti, bilim, hatalar |
| Malzeme | ad, eş adlar, grup, teknik özellikler (her değer birimi, koşulu ve kaynağıyla) |
| İşlem | ad, ısı aktarım yolu, tipik sıcaklık aralığı |
| Kavram | ad, basit tanım, ileri açıklama, ilişkili kavramlar |
| **İddia** | kısa anlatım, derin anlatım, koşullar (sıcaklık, süre, pH), kaynaklar, durum, "karıştırma" uyarısı, düzelttiği yanlış inanış |
| Kaynak | başlık, adres, tür (deney, derleme, resmî kurum), tam metin okundu mu |

## 4. Tarif ile bilim nasıl bağlanıyor

Kuru fasulyenin 3. adımı: `işlem: kavurma`, `malzemeler: [soğan, zeytinyağı]`.

1. Uygulama önce adımın kendi `bilim` listesine bakar. Bu adımda liste boş.
2. Sonra kurallara bakar: *kavurma + soğan* → su kaybı, Maillard, karamelizasyon.
3. Et sote ve mercimek çorbasındaki soğan kavurma adımları da aynı açıklamaları kendiliğinden alır.

Yeni tarif eklerken bilimin büyük kısmı bu yüzden hazır gelir. Ekranda üç katman görünür:

> **3. Soğanı yağda pembeleşene kadar kavur.** 8-12 dk
>
> **Neden?** Soğanın suyu buharlaşırken tavanın sıcaklığı düşük kalır; renk ancak su azalınca gelişir.
>
> **Daha derin:** Maillard amino asit ister, karamelizasyon istemez. İkisi aynı şey değildir. → Kavram sayfası, kaynaklar

## 5. İlk beş tarifin örnek verisi

`ornek-veri` klasöründe dört dosya var: `tarifler.json`, `iddialar.json`, `kurallar.json`, `kaynaklar.json`. Beş tarifin 19 adımı ve 22 iddia yazıldı; bütün bağlantılar denetlendi, kopuk yok.

**Bunlar henüz yayına hazır değil:**

- 22 iddianın 10'unda kaynak bağlı, ama o makalelerin tam metnini açamadım; yalnızca arama sonucundaki alıntılarını gördüm.
- Kalan 12'si yaygın bilgi düzeyinde ve `kaynak-araniyor` olarak işaretli.
- Tarif miktarları ve süreleri taslak, mutfakta denenmedi.

### Araştırmanın düzelttiği yaygın bilgiler

| Yaygın bilgi | Bulunan |
|---|---|
| Tuz fasulyeyi sertleştirir | Tuzlu suda ıslatmak pişme süresini kısalttı (yüksek derişimde ölçülmüş) |
| Pirinci yıkamak pilavı tane tane yapar | 2019 çalışmasında yıkamanın sertlik ve yapışkanlığa anlamlı etkisi bulunmadı; pirincin çeşidi daha belirleyici |
| 65 °C üstünde eti kurutan, kolajenin büzülmesidir | 2018 derlemesi bu varsayımı destekleyen kanıt bulunmadığını yazıyor |

**Sorularından biri hâlâ açık:** Islatırken fasulyeye yüzde kaç su girdiğine dair kaynaklı bir sayı bulamadım. Uydurmak yerine açık bıraktım.

**Güvenlik:** Az pişmiş fasulye zehirlenme yapabilir. En az 10 dakika fokur fokur kaynatma uyarısı tarifte her zaman açık görünmeli, genişletilen bölümde saklanmamalı.

## 6. Doğruluk kuralları

1. Kaynağı olmayan bilgi kesin dille yazılmaz, ekranda "kaynak aranıyor" etiketi taşır.
2. Bir iddia, kaynağın tam metni okunmadan "doğrulandı" olmaz.
3. Her sayı birimi ve koşuluyla yazılır.
4. Araştırmacıların anlaşamadığı konu "tartışmalı" diye gösterilir.
5. Güvenlik bilgisi yalnızca resmî kurum kaynağıyla yayımlanır.

## 7. Aşamalar

| Aşama | İş | Bitti sayılması için |
|---|---|---|
| 0. Kararlar | Aşağıdaki üç soru | Cevapların |
| 1. Kuru fasulye | Tek tarif, uçtan uca: iddiaların kaynakları okunur, tarif sayfası yapılır | iPhone'da internetsiz açılıyor, sorularının hepsi kaynaklı ya da açıkça "bilinmiyor" |
| 2. Beş tarif | Diğer dört tarif, malzeme ve kavram sayfaları, arama | Beş tarif denenmiş ve kaynaklı |
| 3. Bilim kütüphanesi | İstediğin 15 konu | Her konu en az bir tarife bağlı |
| 4. Büyüme | Yeni tarifler, malzeme özellikleri, dünya mutfağı | Yeni tarif, kod değişmeden ekleniyor |

Önce tek tarifi bitirmek, şemadaki hataları beş tarife yayılmadan gösterir.

## 8. Senden beklenen kararlar

1. **Depo:** Ayrı bir depo açılsın mı? Önerim evet.
2. **Tarif metinleri:** İlk tarifleri kendimiz yazalım mı? Önerim evet.
3. **Makale erişimi:** Aşama 1'de makaleleri okuyabilmem için PubMed ve PMC gibi sitelere ağ izni gerekecek. Uygun mu?

## Adresler

- RecipeDB: https://cosylab.iiitd.edu.in/recipedb/
- Turkish Recipe Corpus: https://huggingface.co/datasets/Ethosoft/Turkish-Recipe-Corpus
- Turkish Recipes 175K: https://huggingface.co/datasets/mmkocak/turkish-recipes-175K
- GOS: https://github.com/southwest-ai-labs/gastronomic-open-standard-GOS
- FooDB: https://foodb.ca (lisans özeti PubChem sayfalarından)
- Food Material Properties Database: https://github.com/Chaitanya-Pallerla/food-material-properties-db
- Türkiye Mutfak Atlası: https://github.com/AhmetYakar89/Turkiye-mutfak-atlasi-veri
- USDA FoodData Central: https://fdc.nal.usda.gov
- Safari depolama kuralları: https://webkit.org/?p=14403
- Bilimsel makaleler: `ornek-veri/kaynaklar.json`
