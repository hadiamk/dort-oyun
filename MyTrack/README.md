# MyTrack

iPhone için kişisel konum ve hareket geçmişi. Swift, SwiftUI, Core Location, Core Motion, HealthKit, MapKit ve SQLite. Hesap, sunucu, üçüncü taraf kütüphane yoktur; kayıtlar telefonda kalır.

## Mimari

| Katman | Yer | Görev |
|---|---|---|
| TrackModels | `TrackCore/Sources/TrackModels` | Veri türleri, mesafe ve geometri |
| TrackAnalysis | `TrackCore/Sources/TrackAnalysis` | GPS filtresi, durak ve yolculuk tespiti, hareket türü, rakım, kat, Sağlık tekrar ayıklama, kayıt sıklığı kararı |
| TrackPlayback | `TrackCore/Sources/TrackPlayback` | Oynatma saati, t anındaki durum, çizgi ilerlemesi |
| TrackStore | `TrackCore/Sources/TrackStore` | SQLite, artımlı işleme, sorgular, raporlar, dışa aktarma, yedek |
| Servisler | `App/Services` | iOS'a bağlanan ince katman: konum, hareket ve barometre, Sağlık, oynatma |
| Arayüz | `App/Views` | Ekranlar |

`TrackCore` Apple çerçevelerine bağlı değildir. Bu yüzden analiz kuralları telefon olmadan test edilir.

**Veri akışı:** ham ölçüm → ham tablolar (yalnızca eklenir) → `TrackStore.process` → işlenmiş tablolar. İşleme, son kesinleşmiş duraktan itibarını yeniden hesaplar. İşlenmiş tablolar silinse de ham veriden yeniden üretilir. Elenen her GPS noktasının nedeni `rejected_points` tablosundadır.

### Kurallar

- **Mesafe:** Ardışık noktaların toplamı. 2 dakikadan uzun sinyal boşlukları ayrı tutulur, ölçülen mesafeye eklenmez.
- **Durak:** 50 m yarıçap (GPS doğruluğuna göre en çok 100 m) ve en az 5 dakika.
- **En yüksek hız:** Ardışık üç güvenilir ölçümün ortancası.
- **Kat:** Barometre serisindeki dikey hızdan, çıkış ve iniş ayrı. Barometre yoksa adımsayar, o da yoksa Sağlık (yalnız çıkış). Hiçbiri yoksa sonuç "ölçüm yok"tur. GPS rakımı bina içinde katları ayırt edemediğinden kullanılmaz.
- **Rakım:** Mutlak değerler GPS'ten; tırmanış ve iniş, barometre yolculuğun en az %80'ini kapsıyorsa barometreden.
- **Sağlık:** Kayıtlar uuid ile tekildir. iPhone ve Apple Watch aynı anı kaydettiyse biri sayılır. GPS mesafesiyle toplanmaz.

## Kurulum

Mac, Xcode 16 veya üstü ve iOS 17 veya üstü yüklü bir iPhone gerekir.

1. `MyTrack.xcodeproj` dosyasını aç.
2. MyTrack hedefi > Signing & Capabilities: kendi Team'ini seç. Bundle Identifier kullanılıyorsa değiştir.
3. iPhone'u bağla, Geliştirici Modu'nu aç (Ayarlar > Gizlilik ve Güvenlik), çalıştır.

Ücretsiz Apple hesabıyla imzalanan uygulama 7 gün sonra açılmaz; yeniden kurmak gerekir, veriler silinmez.

## Test

```sh
cd TrackCore && swift test
```

GitHub Actions her gönderimde çekirdek testlerini çalıştırır, uygulamayı cihaz ve simülatör için derler ve örnek veriyle ekranları açar. Örnek veri yalnızca Debug derlemesinde, `-demo` argümanıyla ve ayrı bir veritabanındadır.

## Gerçek cihazda sınanması gerekenler

Aşağıdakiler simülatörde sınanamaz ve **henüz sınanmamıştır**:

- [ ] Gün boyu arka plan kaydı ve pil tüketimi
- [ ] iOS uygulamayı kapattıktan sonra kendiliğinden yeniden başlama
- [ ] Araç ve yürüyüşte gerçek GPS ile mesafe doğruluğu
- [ ] Barometreyle kat sayımı (bilinen bir binada 3 kat çık, 3 kat in)
- [ ] Gerçek Sağlık geçmişinin aktarımı
- [ ] İnternet kapalıyken kayıt
