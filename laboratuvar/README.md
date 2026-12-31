# Telefon laboratuvarı

Telefonun kamerası, mikrofonu ve hareket algılayıcısıyla ölçümler. Görüntü telefondan çıkmaz.

- `ppg.js`: [ppg-js](https://github.com/sontakey/ppg-js) 0.3.1, MIT (`ppg-js-LICENSE.txt`).
- `dalga.js`: atış şekli, düzen ve damar yaşı hesabı.
- `damar.json`: damar yaşı ağı. Jokić ve ark. 2026 verisinden eğitildi (https://doi.org/10.3390/electronics15050988, yalnız araştırma, ticari kullanılamaz). Görmediği kayıtlarda ortalama yanılma 10 yıl; herkese aynı yaşı söylemek 14 yıl yanılırdı.
- `hesap.js`, `araclar.js`: yüz, göz, vücut ve alet çantası ölçümleri.
- `yuz/`: [camera-heart-rate](https://github.com/MrCzaro/camera-heart-rate) (Apache 2.0). Değişiklik: İngilizce ve Lehçe yerine Türkçe, doğruluk bölümü çıkarıldı. `yuz/model/physnet-v3.onnx`: CC BY-NC-SA 4.0, ticari kullanılamaz.
- `yuz/vendor/mediapipe`: Apache 2.0. `yuz/vendor/onnxruntime-web`: MIT.
- Şeker riski: FINDRISC formu.
