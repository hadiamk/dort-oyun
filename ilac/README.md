# İlaç rehberi

İlacın adını yazın ya da karekodunu okutun: ne için kullanıldığı, kimlerin kullanmaması gerektiği, etkileşimleri, yan etkileri, saklama koşulu, sınıfı ve muadilleri. İstenen kadar ilaç birbiriyle karşılaştırılabilir.

Tıbbi tavsiye değildir. Bilgiler eksik veya hatalı olabilir; doktorunuza veya eczacınıza danışın.

## Kaynaklar

- `talimat/`: TİTCK kullanma talimatlarından bölümler. Derleyen: İlaç Pro veri, https://github.com/mustafayalvac244-tech/ilacpro-veri (kullanım izni belirtilmemiş). Kapak yazısı, sayfa numarası ve genel uyarılar çıkarıldı.
- `etkilesim.json`: DDInter 2.0, https://ddinter2.scbdd.com, CC BY-NC-SA 4.0. Yalnız ciddi kayıtlar ve emilim kayıtları alındı, sebepler otomatik olarak Türkçe özetlendi. Bu dosya aynı lisansla paylaşılır ve **ticari olarak kullanılamaz**.
- Türkçe etkileşim ve yiyecek kuralları: ilaç360, https://github.com/ahmetyigits/ilac360, MIT, Copyright (c) 2026 Ahmet Yiğit (metni `ilac360-LICENSE.txt`).
- `ilaclar.json`: TABİP İlaç Veritabanı (CC0), https://github.com/mdaedalus/ilaclardb, İlaç Pro veri ve ilaç360 ürün listesi. Bazı etken madde adları düzeltildi.
- Sınıf kodları: Dünya Sağlık Örgütü ATC sistemi.
- `oku/`: karekod için zxing-wasm (MIT), kutudaki yazı için tesseract.js ve Tesseract Türkçe verisi (Apache 2.0). Lisansları aynı klasörde. Fotoğraf telefondan çıkmaz.
