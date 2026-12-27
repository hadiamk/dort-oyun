/* Soru bankası. Her satır: soru, DOĞRU cevap, üç yanlış cevap, açıklama (şıklar oyunda karıştırılır).
   Numara satırın yerinden gelir (ör. tarih-1-0): yeni soruyu listenin SONUNA ekle, eskilerin yerini değiştirme. */
const KATEGORILER = { tarih: 'Tarih', cografya: 'Coğrafya', bilim: 'Bilim', edebiyat: 'Dil ve Edebiyat', sanat: 'Sanat', spor: 'Spor' };
const ZORLUKLAR = { 1: 'Kolay', 2: 'Orta', 3: 'Zor' };

const SORULAR = (() => {
  const LISTE = {
    tarih: {
      1: [
        ['Türkiye Cumhuriyeti hangi yıl ilan edildi?', '1923', '1919', '1920', '1938', 'Cumhuriyet 29 Ekim 1923\'te ilan edildi.'],
        ['İstanbul\'u 1453\'te fetheden Osmanlı padişahı kimdir?', 'Fatih Sultan Mehmet', 'Yavuz Sultan Selim', 'Kanuni Sultan Süleyman', 'Osman Bey', 'II. Mehmet, fetihten sonra "Fatih" unvanıyla anıldı.'],
        ['Türkiye Büyük Millet Meclisi hangi tarihte açıldı?', '23 Nisan 1920', '19 Mayıs 1919', '30 Ağustos 1922', '29 Ekim 1923', 'Bu gün, Ulusal Egemenlik ve Çocuk Bayramı olarak kutlanır.'],
        ['Mustafa Kemal 19 Mayıs 1919\'da hangi şehre çıktı?', 'Samsun', 'Trabzon', 'Sinop', 'Ordu', 'Samsun\'a çıkış, Millî Mücadele\'nin başlangıcı kabul edilir.'],
        ['Gize Piramitleri\'ni hangi uygarlık yaptı?', 'Antik Mısır', 'Sümerler', 'İnkalar', 'Romalılar', 'En büyükleri olan Keops Piramidi, MÖ 26. yüzyıldan kalmadır.'],
        ['Osmanlı Beyliği\'nin kurucusu kimdir?', 'Osman Bey', 'Orhan Bey', 'Ertuğrul Gazi', 'I. Murad', 'Devlet, adını da Osman Bey\'den alır.'],
        ['Türkiye\'nin ilk cumhurbaşkanı kimdir?', 'Mustafa Kemal Atatürk', 'İsmet İnönü', 'Celâl Bayar', 'Fevzi Çakmak', 'Atatürk 1923\'ten 1938\'e kadar bu görevde kaldı.'],
        ['Malazgirt Meydan Muharebesi hangi yıl yapıldı?', '1071', '1176', '1243', '1453', 'Sultan Alparslan, Bizans ordusunu yendi.'],
        ['1492\'de Atlas Okyanusu\'nu aşıp Amerika kıyılarına ulaşan denizci kimdir?', 'Kristof Kolomb', 'Ferdinand Macellan', 'Vasco da Gama', 'James Cook', 'Kolomb, Hindistan\'a batıdan ulaşmaya çalışıyordu.'],
        ['Berlin Duvarı hangi yıl yıkıldı?', '1989', '1961', '1979', '1991', 'Duvar 1961\'de yapılmış, 9 Kasım 1989\'da geçişe açılmıştı.'],
        ['30 Ağustos\'ta hangi bayram kutlanır?', 'Zafer Bayramı', 'Cumhuriyet Bayramı', 'Gençlik ve Spor Bayramı', 'Ulusal Egemenlik ve Çocuk Bayramı', '1922\'deki Başkomutanlık Meydan Muharebesi\'nin kazanılması kutlanır.'],
        ['Titanik gemisi hangi yıl battı?', '1912', '1898', '1905', '1923', 'Gemi, ilk yolculuğunda bir buz dağına çarptı.']
      ],
      2: [
        ['Miryokefalon Savaşı\'nda Anadolu Selçukluları kimi yendi?', 'Bizans', 'Moğollar', 'Memlükler', 'Harzemşahlar', '1176\'daki savaşta Selçukluların başında II. Kılıç Arslan vardı.'],
        ['Lozan görüşmelerinde Türk heyetine kim başkanlık etti?', 'İsmet Paşa', 'Rauf Bey', 'Fethi Bey', 'Kâzım Karabekir', 'Antlaşma 24 Temmuz 1923\'te imzalandı.'],
        ['Hititler, Kadeş Antlaşması\'nı kiminle yaptı?', 'Mısırlılar', 'Asurlular', 'Frigler', 'Persler', 'Metni günümüze ulaşan en eski barış antlaşmalarından biridir.'],
        ['Madenî parayı ilk kez bastığı kabul edilen Anadolu uygarlığı hangisidir?', 'Lidyalılar', 'Hititler', 'Urartular', 'Frigler', 'İlk sikkeler MÖ 7. yüzyılda altın-gümüş alaşımından basıldı.'],
        ['Fransız Devrimi hangi yıl başladı?', '1789', '1776', '1804', '1815', 'Bastille Hapishanesi 14 Temmuz 1789\'da basıldı.'],
        ['I. Dünya Savaşı\'nı tetikleyen suikast hangi şehirde oldu?', 'Saraybosna', 'Viyana', 'Belgrad', 'Berlin', 'Avusturya-Macaristan veliahdı Franz Ferdinand, 28 Haziran 1914\'te öldürüldü.'],
        ['Tahtta en uzun süre kalan Osmanlı padişahı kimdir?', 'Kanuni Sultan Süleyman', 'II. Abdülhamid', 'IV. Mehmed', 'Fatih Sultan Mehmet', 'Kanuni 1520\'den 1566\'ya kadar, yaklaşık 46 yıl hüküm sürdü.'],
        ['Türkiye\'de kadınlar milletvekili seçme ve seçilme hakkını hangi yıl kazandı?', '1934', '1926', '1930', '1945', '1930\'da belediye seçimleri için verilen hak, 1934\'te genişletildi.'],
        ['Avrupa\'da hareketli harflerle matbaayı geliştiren kimdir?', 'Johannes Gutenberg', 'Leonardo da Vinci', 'Galileo Galilei', 'Erasmus', 'Gutenberg, 15. yüzyıl ortasında Mainz\'da çalıştı.'],
        ['Mısır\'ı Osmanlı topraklarına katan padişah kimdir?', 'Yavuz Sultan Selim', 'Kanuni Sultan Süleyman', 'Fatih Sultan Mehmet', 'II. Bayezid', '1517\'deki Ridaniye Savaşı, Memlük Devleti\'ne son verdi.'],
        ['Hititlerin başkenti neresiydi?', 'Hattuşa', 'Gordion', 'Sardes', 'Tuşpa', 'Kalıntıları Çorum\'un Boğazkale ilçesindedir.'],
        ['Tanzimat Fermanı hangi yıl ilan edildi?', '1839', '1808', '1856', '1876', 'Mustafa Reşid Paşa, fermanı Gülhane\'de okudu.']
      ],
      3: [
        ['Anadolu Selçukluları 1243\'te Moğollara hangi savaşta yenildi?', 'Kösedağ', 'Yassıçemen', 'Katvan', 'Ankara', 'Yenilgiden sonra Anadolu, Moğol denetimine girdi.'],
        ['Karlofça Antlaşması hangi yıl imzalandı?', '1699', '1718', '1739', '1774', 'Osmanlı, Avrupa\'da ilk kez büyük ölçekte toprak kaybetti.'],
        ['Urartuların başkenti neresiydi?', 'Tuşpa', 'Hattuşa', 'Sardes', 'Gordion', 'Tuşpa, bugünkü Van Kalesi\'nin bulunduğu yerdedir.'],
        ['1648 Vestfalya Barışı hangi savaşı bitirdi?', 'Otuz Yıl Savaşları', 'Yüz Yıl Savaşları', 'Yedi Yıl Savaşı', 'Napolyon Savaşları', 'Barış, modern devletler düzeninin başlangıcı sayılır.'],
        ['751\'deki Talas Savaşı\'nda Abbasiler kiminle savaştı?', 'Çin (Tang Hanedanı)', 'Bizans', 'Sasaniler', 'Hazarlar', 'Karluk Türkleri savaşta Abbasilerin tarafına geçti.'],
        ['Orhun Yazıtları\'nı 1893\'te çözen bilim insanı kimdir?', 'Vilhelm Thomsen', 'Wilhelm Radloff', 'Jean-François Champollion', 'Philip Johan von Strahlenberg', 'Danimarkalı dilci, ilk olarak "Tengri" sözcüğünü okudu.'],
        ['Sened-i İttifak hangi padişah döneminde imzalandı?', 'II. Mahmud', 'III. Selim', 'Abdülmecid', 'I. Abdülhamid', '1808\'de padişah ile ayanlar arasında yapıldı.'],
        ['Magna Carta\'yı 1215\'te kabul etmek zorunda kalan İngiltere kralı kimdir?', 'Kral John', 'VIII. Henry', 'I. Richard', 'I. William', 'Belge, kralın yetkilerini sınırlayan ilk metinlerdendir.'],
        ['Kurtuluş Savaşı\'nın silahlı mücadelesini bitiren ateşkes hangisidir?', 'Mudanya', 'Mondros', 'Gümrü', 'Sevr', 'Ateşkes 11 Ekim 1922\'de imzalandı.'],
        ['"Siyasetname"yi yazan Selçuklu veziri kimdir?', 'Nizamülmülk', 'Yusuf Has Hacib', 'Kaşgarlı Mahmud', 'Farabi', 'Nizamiye medreseleri de adını ondan alır.'],
        ['Osmanlı donanmasının yenildiği İnebahtı Deniz Savaşı hangi yıl yapıldı?', '1571', '1522', '1538', '1683', 'Cervantes de bu savaşa katılmış ve yaralanmıştı.'],
        ['Konstantinopolis\'i 1204\'te ele geçiren Haçlı seferi hangisidir?', 'Dördüncü', 'Birinci', 'Üçüncü', 'Beşinci', 'Şehirde 1261\'e kadar süren Latin İmparatorluğu kuruldu.']
      ]
    },
    cografya: {
      1: [
        ['Türkiye\'nin en kalabalık şehri hangisidir?', 'İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Türkiye\'de her beş-altı kişiden biri İstanbul\'da yaşar.'],
        ['Türkiye\'nin en büyük gölü hangisidir?', 'Van Gölü', 'Tuz Gölü', 'Beyşehir Gölü', 'Eğirdir Gölü', 'Van Gölü\'nün suyu tuzlu ve sodalıdır.'],
        ['Türkiye\'nin en yüksek dağı hangisidir?', 'Ağrı Dağı', 'Erciyes Dağı', 'Süphan Dağı', 'Kaçkar Dağı', 'Zirvesi 5.137 metredir.'],
        ['Peribacalarıyla ünlü Göreme hangi ilimizdedir?', 'Nevşehir', 'Konya', 'Kayseri', 'Sivas', 'Göreme, UNESCO Dünya Mirası Listesi\'ndedir.'],
        ['Pamukkale travertenleri hangi ilimizdedir?', 'Denizli', 'Aydın', 'Muğla', 'Burdur', 'Beyaz teraslar, sıcak sudaki kirecin çökelmesiyle oluşur.'],
        ['Avustralya\'nın başkenti neresidir?', 'Canberra', 'Sidney', 'Melbourne', 'Perth', 'Canberra, Sidney ile Melbourne arasındaki çekişme yüzünden başkent olarak kuruldu.'],
        ['Dünyanın en büyük okyanusu hangisidir?', 'Büyük Okyanus (Pasifik)', 'Atlas Okyanusu', 'Hint Okyanusu', 'Arktik Okyanusu', 'Pasifik, bütün karaların toplamından daha geniştir.'],
        ['Karadeniz ile Marmara Denizi\'ni birbirine bağlayan boğaz hangisidir?', 'İstanbul Boğazı', 'Çanakkale Boğazı', 'Cebelitarık Boğazı', 'Hürmüz Boğazı', 'Boğaz yaklaşık 30 kilometre uzunluğundadır.'],
        ['Brezilya\'nın resmî dili nedir?', 'Portekizce', 'İspanyolca', 'Fransızca', 'İngilizce', 'Ülke 1822\'ye kadar Portekiz\'e bağlıydı.'],
        ['Yüz ölçümü en büyük ülke hangisidir?', 'Rusya', 'Kanada', 'Çin', 'ABD', 'Rusya yaklaşık 17 milyon kilometrekaredir.'],
        ['Türkiye\'de çay üretimiyle öne çıkan il hangisidir?', 'Rize', 'Antalya', 'Adana', 'Kayseri', 'Çay, bol yağışlı ve ılıman iklimi sever.'],
        ['Everest hangi sıradağlardadır?', 'Himalayalar', 'And Dağları', 'Alpler', 'Kafkaslar', 'Everest, Nepal ile Çin sınırındadır.']
      ],
      2: [
        ['Tamamı Türkiye sınırları içinde akan en uzun nehir hangisidir?', 'Kızılırmak', 'Sakarya', 'Yeşilırmak', 'Fırat', 'Kızılırmak yaklaşık 1.355 kilometredir, Karadeniz\'e dökülür.'],
        ['Kanada\'nın başkenti neresidir?', 'Ottawa', 'Toronto', 'Vancouver', 'Montreal', 'Ottawa, Ontario eyaletindedir.'],
        ['Türkiye\'nin yüz ölçümü en büyük ili hangisidir?', 'Konya', 'Sivas', 'Ankara', 'Erzurum', 'Konya\'yı Sivas izler.'],
        ['Türkiye\'nin yüz ölçümü en küçük ili hangisidir?', 'Yalova', 'Kilis', 'Bartın', 'Osmaniye', 'Yalova 1995\'te il oldu.'],
        ['Dünyanın en derin gölü hangisidir?', 'Baykal Gölü', 'Tanganika Gölü', 'Victoria Gölü', 'Hazar Denizi', 'Sibirya\'daki gölün derinliği 1.600 metreyi aşar.'],
        ['Machu Picchu hangi ülkededir?', 'Peru', 'Şili', 'Bolivya', 'Meksika', 'İnkalardan kalan şehir, And Dağları\'ndadır.'],
        ['Dev heykelleriyle ünlü Nemrut Dağı millî parkı hangi ilimizdedir?', 'Adıyaman', 'Şanlıurfa', 'Mardin', 'Diyarbakır', 'Heykeller, Kommagene Kralı I. Antiokhos için yapıldı.'],
        ['Norveç\'in başkenti neresidir?', 'Oslo', 'Stockholm', 'Helsinki', 'Kopenhag', 'Stockholm İsveç\'in, Helsinki Finlandiya\'nın, Kopenhag Danimarka\'nın başkentidir.'],
        ['Dünyanın en büyük adası hangisidir?', 'Grönland', 'Madagaskar', 'Borneo', 'Yeni Gine', 'Grönland, Danimarka Krallığı\'na bağlı özerk bir bölgedir.'],
        ['Sümela Manastırı hangi ilimizdedir?', 'Trabzon', 'Rize', 'Giresun', 'Artvin', 'Manastır, Maçka ilçesinde sarp bir yamaca kuruludur.'],
        ['Tuna Nehri hangi denize dökülür?', 'Karadeniz', 'Adriyatik Denizi', 'Ege Denizi', 'Baltık Denizi', 'Tuna, Almanya\'daki Kara Orman\'dan doğar.'],
        ['Türkiye\'nin en uzun kara sınırı hangi ülkeyledir?', 'Suriye', 'İran', 'Irak', 'Yunanistan', 'Sınır yaklaşık 911 kilometredir.']
      ],
      3: [
        ['Mostar Köprüsü hangi nehrin üzerindedir?', 'Neretva', 'Drina', 'Sava', 'Tuna', '1993\'te yıkılan köprü, 2004\'te yeniden açıldı.'],
        ['Kazakistan\'ın başkenti neresidir?', 'Astana', 'Almatı', 'Şimkent', 'Taşkent', 'Başkent 1997\'de Almatı\'dan taşındı.'],
        ['Kilimanjaro Dağı hangi ülkededir?', 'Tanzanya', 'Kenya', 'Uganda', 'Etiyopya', '5.895 metreyle Afrika\'nın en yüksek dağıdır.'],
        ['Türkiye\'nin en batı noktası hangi adadadır?', 'Gökçeada', 'Bozcaada', 'Cunda', 'Marmara Adası', 'Nokta, adadaki Avlaka Burnu\'dur.'],
        ['Titicaca Gölü hangi iki ülke arasındadır?', 'Peru ve Bolivya', 'Şili ve Arjantin', 'Brezilya ve Uruguay', 'Ekvador ve Kolombiya', 'Göl, deniz seviyesinden yaklaşık 3.800 metre yüksektedir.'],
        ['Neolitik yerleşim Çatalhöyük hangi ilimizdedir?', 'Konya', 'Karaman', 'Burdur', 'Aksaray', 'Çatalhöyük, Konya\'nın Çumra ilçesindedir.'],
        ['Moğolistan\'ın başkenti neresidir?', 'Ulanbator', 'Bişkek', 'Duşanbe', 'Aşkabat', 'Ülke nüfusunun yaklaşık yarısı bu şehirde yaşar.'],
        ['Hangi başkent en güneydedir?', 'Wellington', 'Canberra', 'Buenos Aires', 'Montevideo', 'Yeni Zelanda\'nın başkenti, 41. güney enlemindedir.'],
        ['Buzulların oyduğu vadilere deniz suyunun dolmasıyla oluşan kıyı tipi hangisidir?', 'Fiyort', 'Ria', 'Dalmaçya', 'Haliç', 'En tanınmış örnekleri Norveç\'tedir.'],
        ['Fildişi Sahili\'nin resmî başkenti neresidir?', 'Yamoussoukro', 'Abidjan', 'Akra', 'Dakar', 'En büyük şehri olan Abidjan, 1983\'e kadar başkentti.'],
        ['Obruklar özellikle hangi kayacın erimesiyle oluşur?', 'Kireç taşı', 'Granit', 'Bazalt', 'Andezit', 'Konya Ovası, obruklarıyla tanınır.'],
        ['Büyük bölümü kuruyan Aral Gölü hangi iki ülke arasındadır?', 'Kazakistan ve Özbekistan', 'Kazakistan ve Rusya', 'Türkmenistan ve İran', 'Kırgızistan ve Tacikistan', 'Gölü besleyen nehirlerin tarımda kullanılması kurumaya yol açtı.']
      ]
    },
    bilim: {
      1: [
        ['Güneş\'e en yakın gezegen hangisidir?', 'Merkür', 'Venüs', 'Mars', 'Dünya', 'Merkür, aynı zamanda en küçük gezegendir.'],
        ['Suyun kimyasal formülü nedir?', 'H₂O', 'CO₂', 'O₂', 'NaCl', 'Bir su molekülünde iki hidrojen, bir oksijen atomu vardır.'],
        ['Güneş sisteminin en büyük gezegeni hangisidir?', 'Jüpiter', 'Satürn', 'Neptün', 'Uranüs', 'Jüpiter\'in kütlesi, diğer gezegenlerin toplamından fazladır.'],
        ['Bitkilerin güneş ışığıyla besin üretmesine ne denir?', 'Fotosentez', 'Solunum', 'Mayalanma', 'Terleme', 'Bu sırada karbondioksit kullanılır, oksijen açığa çıkar.'],
        ['Su, deniz seviyesinde kaç °C\'de kaynar?', '100', '80', '90', '120', 'Yükseğe çıkıldıkça basınç düşer, su daha düşük sıcaklıkta kaynar.'],
        ['İnsan vücudunun en büyük organı hangisi kabul edilir?', 'Deri', 'Karaciğer', 'Akciğer', 'Kalp', 'Bir yetişkinin derisi yaklaşık 1,5-2 metrekaredir.'],
        ['"Kızıl Gezegen" olarak bilinen gezegen hangisidir?', 'Mars', 'Venüs', 'Jüpiter', 'Merkür', 'Rengini, yüzeyindeki demir oksitten alır.'],
        ['Örümceklerin kaç bacağı vardır?', '8', '6', '10', '12', 'Örümcekler böcek değildir; böceklerin 6 bacağı olur.'],
        ['Altının kimyasal simgesi nedir?', 'Au', 'Ag', 'Al', 'Fe', 'Simge, Latince "aurum" sözcüğünden gelir.'],
        ['Evrensel kütle çekim yasasını ortaya koyan bilim insanı kimdir?', 'Isaac Newton', 'Albert Einstein', 'Galileo Galilei', 'Nikola Tesla', 'Newton, yasayı 1687\'de Principia\'da yayımladı.'],
        ['Karada en hızlı koşan hayvan hangisidir?', 'Çita', 'Aslan', 'Antilop', 'Tazı', 'Çita, kısa mesafede saatte 100 kilometreye yaklaşabilir.'],
        ['1 bayt kaç bittir?', '8', '4', '10', '16', 'Bir bayt, 256 farklı değer alabilir.']
      ],
      2: [
        ['Penisilini keşfeden bilim insanı kimdir?', 'Alexander Fleming', 'Louis Pasteur', 'Robert Koch', 'Edward Jenner', 'Keşif 1928\'de, küflenen bir deney kabı sayesinde yapıldı.'],
        ['Ay\'a ilk ayak basan insan kimdir?', 'Neil Armstrong', 'Buzz Aldrin', 'Yuri Gagarin', 'Michael Collins', 'Apollo 11, 20 Temmuz 1969\'da Ay\'a indi.'],
        ['Elementleri periyodik tabloda düzenlemesiyle tanınan kimyager kimdir?', 'Dmitri Mendeleyev', 'Niels Bohr', 'John Dalton', 'Antoine Lavoisier', 'Mendeleyev, 1869\'da bulunmamış elementlere de yer bıraktı.'],
        ['Dünya atmosferinde en çok bulunan gaz hangisidir?', 'Azot', 'Oksijen', 'Karbondioksit', 'Argon', 'Havanın yaklaşık yüzde 78\'i azottur.'],
        ['İnsülin hangi organda üretilir?', 'Pankreas', 'Karaciğer', 'Böbrek', 'Mide', 'İnsülin, kan şekerini düşüren hormondur.'],
        ['World Wide Web\'i geliştiren kimdir?', 'Tim Berners-Lee', 'Bill Gates', 'Steve Jobs', 'Linus Torvalds', 'Web, 1989\'da CERN\'de önerildi.'],
        ['Yetişkin bir insanda genellikle kaç kemik bulunur?', '206', '186', '226', '256', 'Bebeklerde sayı daha fazladır, bazı kemikler büyürken kaynaşır.'],
        ['Elektrik direncinin birimi nedir?', 'Ohm', 'Volt', 'Amper', 'Watt', 'Volt gerilimin, amper akımın, watt gücün birimidir.'],
        ['C vitamini eksikliği hangi hastalığa yol açar?', 'Skorbüt', 'Raşitizm', 'Beriberi', 'Gece körlüğü', 'Skorbüt, uzun deniz yolculuklarında sık görülürdü.'],
        ['Güneş ışığı Dünya\'ya yaklaşık ne kadar sürede ulaşır?', '8 dakika', '8 saniye', '80 dakika', '8 saat', 'Işık, yaklaşık 150 milyon kilometre yol alır.'],
        ['Polonyum ve radyumu eşiyle birlikte keşfeden bilim insanı kimdir?', 'Marie Curie', 'Lise Meitner', 'Rosalind Franklin', 'Ada Lovelace', 'Curie, iki farklı bilim dalında Nobel kazandı: fizik ve kimya.'],
        ['Aşağıdaki bazlardan hangisi normalde DNA\'da bulunmaz?', 'Urasil', 'Adenin', 'Guanin', 'Timin', 'Urasil, RNA\'da timinin yerini alır.']
      ],
      3: [
        ['Aziz Sancar, 2015 Nobel Kimya Ödülü\'nü hangi konudaki çalışmasıyla aldı?', 'DNA onarımı', 'Lityum iyon piller', 'Kuantum noktaları', 'Protein tasarımı', 'Ödülü Tomas Lindahl ve Paul Modrich ile paylaştı.'],
        ['Oda sıcaklığında sıvı olan ametal hangisidir?', 'Brom', 'Klor', 'İyot', 'Kükürt', 'Cıva da sıvıdır, ama metaldir.'],
        ['Plüton hangi yıl "cüce gezegen" sınıfına alındı?', '2006', '1999', '2001', '2012', 'Kararı Uluslararası Astronomi Birliği verdi.'],
        ['Hücrede ATP\'nin büyük bölümü hangi organelde üretilir?', 'Mitokondri', 'Ribozom', 'Golgi aygıtı', 'Lizozom', 'Mitokondrinin kendine ait DNA\'sı da vardır.'],
        ['Elektronu 1897\'de keşfeden fizikçi kimdir?', 'J. J. Thomson', 'Ernest Rutherford', 'James Chadwick', 'Niels Bohr', 'Chadwick ise 1932\'de nötronu keşfetti.'],
        ['Satürn\'ün en büyük uydusu hangisidir?', 'Titan', 'Ganymede', 'Europa', 'Triton', 'Titan\'ın kalın bir atmosferi vardır.'],
        ['Altın oranın yaklaşık değeri kaçtır?', '1,618', '1,414', '2,718', '3,142', '1,414 karekök 2\'nin, 2,718 e sayısının yaklaşık değeridir.'],
        ['Cahit Arf hangi alandaki çalışmalarıyla tanınır?', 'Matematik', 'Astronomi', 'Kimya', 'Tıp', '10 liralık banknotun arkasında Arf ile ilgili bir formül yer alır.'],
        ['Mutlak sıfır yaklaşık kaç °C\'dir?', '−273,15', '−100', '−200', '−459,67', '−459,67, aynı sıcaklığın Fahrenheit karşılığıdır.'],
        ['ABO kan gruplarını keşfeden bilim insanı kimdir?', 'Karl Landsteiner', 'William Harvey', 'Robert Koch', 'Gregor Mendel', 'Landsteiner, bu keşifle 1930\'da Nobel aldı.'],
        ['İlk bilgisayar programı sayılan algoritmayı yayımlayan kimdir?', 'Ada Lovelace', 'Grace Hopper', 'Hedy Lamarr', 'Katherine Johnson', 'Algoritma, Babbage\'ın Analitik Makine\'si içindi.'],
        ['X ışınlarını 1895\'te keşfeden fizikçi kimdir?', 'Wilhelm Conrad Röntgen', 'Henri Becquerel', 'Heinrich Hertz', 'Michael Faraday', 'Röntgen, 1901\'de ilk Nobel Fizik Ödülü\'nü aldı.']
      ]
    },
    edebiyat: {
      1: [
        ['İstiklal Marşı\'nın şairi kimdir?', 'Mehmet Akif Ersoy', 'Namık Kemal', 'Yahya Kemal Beyatlı', 'Tevfik Fikret', 'Marş, 12 Mart 1921\'de Meclis\'te kabul edildi.'],
        ['Nasreddin Hoca\'nın türbesi hangi ilçemizdedir?', 'Akşehir', 'Beypazarı', 'Safranbolu', 'Ürgüp', 'Akşehir, Konya\'ya bağlıdır.'],
        ['"Romeo ve Juliet"i kim yazdı?', 'William Shakespeare', 'Victor Hugo', 'Goethe', 'Dante', 'Oyun, İtalya\'nın Verona şehrinde geçer.'],
        ['"İnce Memed" romanının yazarı kimdir?', 'Yaşar Kemal', 'Orhan Kemal', 'Kemal Tahir', 'Sabahattin Ali', 'Roman dört ciltten oluşur, Çukurova\'da geçer.'],
        ['Türk alfabesinde kaç harf vardır?', '29', '26', '28', '31', '8 ünlü, 21 ünsüz harf vardır.'],
        ['"Küçük Prens"i kim yazdı?', 'Antoine de Saint-Exupéry', 'Jules Verne', 'Victor Hugo', 'Hans Christian Andersen', 'Yazar aynı zamanda pilottu.'],
        ['"Siyah" sözcüğünün eş anlamlısı hangisidir?', 'Kara', 'Ak', 'Al', 'Boz', '"Ak" beyaz, "al" kırmızı demektir.'],
        ['"Sefiller" romanının yazarı kimdir?', 'Victor Hugo', 'Honoré de Balzac', 'Émile Zola', 'Gustave Flaubert', 'Romanın kahramanı Jean Valjean\'dır.'],
        ['2006 Nobel Edebiyat Ödülü\'nü kazanan Türk yazar kimdir?', 'Orhan Pamuk', 'Yaşar Kemal', 'Elif Şafak', 'Ahmet Ümit', 'Pamuk, Nobel kazanan ilk Türk vatandaşıdır.'],
        ['"Don Kişot"un yazarı kimdir?', 'Miguel de Cervantes', 'Dante', 'Jorge Luis Borges', 'Homeros', 'Romanın ilk bölümü 1605\'te yayımlandı.'],
        ['Hangi sözcüğün yazımı doğrudur?', 'Herkes', 'Herkez', 'Her kes', 'Herkeş', 'Sözcük bitişik ve sonda "s" ile yazılır.'],
        ['"Damlaya damlaya göl olur" atasözü neyi öğütler?', 'Birikimin önemini', 'Acele etmeyi', 'Az konuşmayı', 'Cesur olmayı', 'Küçük şeyler birikince büyük bir bütün oluşturur.']
      ],
      2: [
        ['"Kürk Mantolu Madonna"nın yazarı kimdir?', 'Sabahattin Ali', 'Sait Faik Abasıyanık', 'Reşat Nuri Güntekin', 'Peyami Safa', 'Romanda Raif Efendi ile Maria Puder\'in öyküsü anlatılır.'],
        ['"Çalıkuşu" romanının yazarı kimdir?', 'Reşat Nuri Güntekin', 'Halide Edib Adıvar', 'Hüseyin Rahmi Gürpınar', 'Yakup Kadri Karaosmanoğlu', 'Çalıkuşu, Feride\'nin takma adıdır.'],
        ['"Suç ve Ceza"nın yazarı kimdir?', 'Dostoyevski', 'Tolstoy', 'Çehov', 'Gogol', 'Romanın başkişisi Raskolnikov\'dur.'],
        ['"Mesnevi" kimin eseridir?', 'Mevlânâ', 'Yunus Emre', 'Hacı Bektaş Veli', 'Fuzûlî', 'Eser Farsça yazılmıştır ve altı ciltten oluşur.'],
        ['İlk Türkçe sözlük sayılan "Divanü Lügati\'t-Türk"ü kim yazdı?', 'Kaşgarlı Mahmud', 'Yusuf Has Hacib', 'Ali Şir Nevai', 'Ahmed Yesevi', 'Eser 11. yüzyılda, Araplara Türkçe öğretmek için yazıldı.'],
        ['"1984" romanının yazarı kimdir?', 'George Orwell', 'Aldous Huxley', 'Ray Bradbury', 'H. G. Wells', '"Büyük Birader" kavramı bu romandan gelir.'],
        ['"Ben Sana Mecburum" şiiri kime aittir?', 'Attilâ İlhan', 'Cemal Süreya', 'Orhan Veli Kanık', 'Özdemir Asaf', 'Şiir, 1960\'ta yayımlanan aynı adlı kitaptadır.'],
        ['"İstanbul\'u Dinliyorum" şiiri kime aittir?', 'Orhan Veli Kanık', 'Yahya Kemal Beyatlı', 'Nâzım Hikmet', 'Ümit Yaşar Oğuzcan', 'Şiir "gözlerim kapalı" sözüyle tanınır.'],
        ['Kafka\'nın "Dönüşüm"ünde Gregor Samsa neye dönüşür?', 'Böceğe', 'Kuşa', 'Kurda', 'Balığa', 'Öykü, Samsa\'nın bir sabah değişmiş olarak uyanmasıyla başlar.'],
        ['"Kitap" sözcüğünün "kitabı" olmasında hangi ses olayı vardır?', 'Ünsüz yumuşaması', 'Ünsüz benzeşmesi', 'Ünlü düşmesi', 'Ünlü daralması', 'Sondaki p, ünlüyle başlayan ek alınca b olur.'],
        ['"İlyada" destanı kime mal edilir?', 'Homeros', 'Vergilius', 'Sofokles', 'Hesiodos', 'Destan, Troya Savaşı\'nın bir bölümünü anlatır.'],
        ['"Tek başına" anlamındaki sözcük nasıl yazılır?', 'Yalnız', 'Yanlız', 'Yalınız', 'Yanlınız', 'Sözcük "yalın"dan, "yanlış" ise "yanılmak"tan gelir.']
      ],
      3: [
        ['"Kutadgu Bilig" kimin eseridir?', 'Yusuf Has Hacib', 'Kaşgarlı Mahmud', 'Edip Ahmet Yükneki', 'Ahmed Yesevi', 'Eser, Karahanlı hükümdarına sunuldu; adı "mutluluk veren bilgi" demektir.'],
        ['İlk Türkçe romanlardan "Taaşşuk-ı Talat ve Fitnat"ı kim yazdı?', 'Şemsettin Sami', 'Namık Kemal', 'Ahmet Mithat Efendi', 'Recaizade Mahmut Ekrem', 'Roman 1872\'de tefrika edilmeye başladı.'],
        ['"Tutunamayanlar"ın yazarı kimdir?', 'Oğuz Atay', 'Yusuf Atılgan', 'Ahmet Hamdi Tanpınar', 'Bilge Karasu', 'Romanın başkişileri Turgut Özben ile Selim Işık\'tır.'],
        ['"Saatleri Ayarlama Enstitüsü"nün anlatıcısı kimdir?', 'Hayri İrdal', 'Turgut Özben', 'Zebercet', 'Raif Efendi', 'Romanı Ahmet Hamdi Tanpınar yazdı.'],
        ['"Yüzyıllık Yalnızlık" hangi hayalî kasabada geçer?', 'Macondo', 'Comala', 'Yoknapatawpha', 'Santa Teresa', 'Kasabayı Buendía ailesi kurar.'],
        ['"Leylâ vü Mecnûn" adlı Türkçe mesnevisiyle tanınan divan şairi kimdir?', 'Fuzûlî', 'Bâkî', 'Nedîm', 'Nef\'î', 'Fuzûlî, 16. yüzyılda Bağdat çevresinde yaşadı.'],
        ['Hangisi Garip akımının kurucularından değildir?', 'Cemal Süreya', 'Orhan Veli Kanık', 'Melih Cevdet Anday', 'Oktay Rifat', 'Cemal Süreya, İkinci Yeni şairlerindendir.'],
        ['"İlahi Komedya"da Dante\'ye Cehennem\'de kim rehberlik eder?', 'Vergilius', 'Homeros', 'Aristoteles', 'Ovidius', 'Cennet\'te ise rehberi Beatrice\'dir.'],
        ['İstanbul\'u karamsar bir dille anlatan "Sis" şiiri kime aittir?', 'Tevfik Fikret', 'Cenap Şahabettin', 'Ahmet Haşim', 'Yahya Kemal Beyatlı', 'Şiir 1902\'de, istibdat döneminde yazıldı.'],
        ['"Savaş ve Barış" hangi hükümdarın Rusya seferini anlatır?', 'Napolyon', 'XII. Karl', 'II. Wilhelm', 'Büyük Friedrich', 'Napolyon\'un seferi 1812\'de yapıldı.'],
        ['Aliterasyon nedir?', 'Ünsüz seslerin yinelenmesi', 'Karşıt sözcüklerin kullanılması', 'Abartılı anlatım', 'İnsan dışı varlıkları konuşturma', 'Ünlü seslerin yinelenmesine ise asonans denir.'],
        ['"Anayurt Oteli"nin yazarı kimdir?', 'Yusuf Atılgan', 'Oğuz Atay', 'Adalet Ağaoğlu', 'Ferit Edgü', 'Ömer Kavur, romanı 1987\'de filme çekti.']
      ]
    },
    sanat: {
      1: [
        ['"Mona Lisa" tablosu kime aittir?', 'Leonardo da Vinci', 'Michelangelo', 'Vincent van Gogh', 'Pablo Picasso', 'Tablo Paris\'teki Louvre Müzesi\'ndedir.'],
        ['"Yıldızlı Gece" tablosu kime aittir?', 'Vincent van Gogh', 'Claude Monet', 'Salvador Dalí', 'Edvard Munch', 'Van Gogh, tabloyu 1889\'da yaptı.'],
        ['"Kaplumbağa Terbiyecisi" kimin tablosudur?', 'Osman Hamdi Bey', 'Şeker Ahmed Paşa', 'İbrahim Çallı', 'Abidin Dino', 'Osman Hamdi Bey aynı zamanda müzeci ve arkeologdu.'],
        ['Standart bir piyanoda kaç tuş vardır?', '88', '64', '76', '92', '52\'si beyaz, 36\'sı siyahtır.'],
        ['Edirne\'deki Selimiye Camii\'nin mimarı kimdir?', 'Mimar Sinan', 'Sedefkâr Mehmed Ağa', 'Davud Ağa', 'Mimar Kemaleddin', 'Cami 1575\'te tamamlandı.'],
        ['Klasik gitarda kaç tel bulunur?', '6', '4', '5', '8', 'Bas gitarda ise genellikle 4 tel olur.'],
        ['"Hababam Sınıfı"nda İnek Şaban\'ı kim oynadı?', 'Kemal Sunal', 'Tarık Akan', 'Halit Akçatepe', 'Şener Şen', 'Filmler, Rıfat Ilgaz\'ın eserinden uyarlandı.'],
        ['"Kuğu Gölü" balesinin bestecisi kimdir?', 'Çaykovski', 'Mozart', 'Beethoven', 'Bach', 'Bale ilk kez 1877\'de Moskova\'da sahnelendi.'],
        ['Sarı ile mavi boya karışınca hangi renk oluşur?', 'Yeşil', 'Mor', 'Turuncu', 'Kahverengi', 'Kırmızı ile mavi mor, kırmızı ile sarı turuncu verir.'],
        ['"Arkadaşım Eşek" şarkısını kim söyledi?', 'Barış Manço', 'Cem Karaca', 'Erkin Koray', 'Fikret Kızılok', 'Manço, "7\'den 77\'ye" programıyla da sevildi.'],
        ['Gölge oyununda Karagöz\'ün arkadaşı kimdir?', 'Hacivat', 'Kavuklu', 'Pişekâr', 'Beberuhi', 'Kavuklu ile Pişekâr, orta oyununun kişileridir.'],
        ['"Şarlo" karakterini yaratan sanatçı kimdir?', 'Charlie Chaplin', 'Buster Keaton', 'Stan Laurel', 'Harold Lloyd', 'Şarlo; melon şapkası, bastonu ve bıyığıyla tanınır.']
      ],
      2: [
        ['Mimar Sinan hangi yapıyı "ustalık eserim" diye anmıştır?', 'Selimiye Camii', 'Süleymaniye Camii', 'Şehzade Camii', 'Mihrimah Sultan Camii', 'Şehzade çıraklık, Süleymaniye kalfalık eseri diye anılır.'],
        ['"Guernica" tablosu kime aittir?', 'Pablo Picasso', 'Salvador Dalí', 'Joan Miró', 'Francisco Goya', 'Tablo, 1937\'de Guernica\'nın bombalanmasını anlatır.'],
        ['"Çığlık" tablosu kime aittir?', 'Edvard Munch', 'Gustav Klimt', 'Egon Schiele', 'Wassily Kandinsky', 'Munch Norveçlidir, eserin birden çok sürümünü yaptı.'],
        ['"Dört Mevsim" konçertolarının bestecisi kimdir?', 'Antonio Vivaldi', 'Johann Sebastian Bach', 'Georg Friedrich Händel', 'Wolfgang Amadeus Mozart', 'Eser dört keman konçertosundan oluşur.'],
        ['1997 yapımı "Titanic" filminin yönetmeni kimdir?', 'James Cameron', 'Steven Spielberg', 'Ridley Scott', 'Christopher Nolan', 'Film 11 Oscar kazandı.'],
        ['2014\'te "Kış Uykusu" ile Altın Palmiye kazanan yönetmen kimdir?', 'Nuri Bilge Ceylan', 'Zeki Demirkubuz', 'Fatih Akın', 'Semih Kaplanoğlu', 'Film Kapadokya\'da geçer.'],
        ['Floransa\'daki dev mermer "Davut" heykelini kim yaptı?', 'Michelangelo', 'Bernini', 'Rodin', 'Raffaello', 'Heykel 5 metreden yüksektir, 1504\'te tamamlandı.'],
        ['Ebru sanatında desen önce nerede oluşturulur?', 'Yoğunlaştırılmış suyun üzerinde', 'Cam üzerinde', 'İpek üzerinde', 'Ahşap üzerinde', 'Desen, suyun yüzeyinden kâğıda alınır.'],
        ['Eyfel Kulesi hangi yıldaki dünya fuarı için yapıldı?', '1889', '1850', '1900', '1925', 'Fuar, Fransız Devrimi\'nin 100. yılındaydı.'],
        ['"Uzun İnce Bir Yoldayım" türküsü kime aittir?', 'Âşık Veysel', 'Neşet Ertaş', 'Mahzuni Şerif', 'Karacaoğlan', 'Âşık Veysel, Sivas\'ın Şarkışla ilçesindendir.'],
        ['Dokuzuncu Senfoni\'sini işitme yetisini yitirmişken besteleyen kimdir?', 'Beethoven', 'Schubert', 'Brahms', 'Haydn', 'Senfoninin "Neşeye Övgü" teması Avrupa Marşı\'dır.'],
        ['"Düşünen Adam" heykeli kime aittir?', 'Auguste Rodin', 'Constantin Brâncuși', 'Alberto Giacometti', 'Donatello', 'Figür, önce "Cehennem Kapısı" için tasarlandı.']
      ],
      3: [
        ['Hangisi "Türk Beşleri"nden değildir?', 'Fazıl Say', 'Ulvi Cemal Erkin', 'Ahmed Adnan Saygun', 'Cemal Reşit Rey', 'Diğer iki üye Hasan Ferit Alnar ile Necil Kâzım Akses\'tir.'],
        ['Yılmaz Güney\'in yazdığı "Yol" filmini sette kim yönetti?', 'Şerif Gören', 'Ömer Kavur', 'Atıf Yılmaz', 'Zeki Ökten', 'Film, 1982\'de Altın Palmiye\'yi paylaştı.'],
        ['Eriyen saatleriyle ünlü "Belleğin Azmi" kime aittir?', 'Salvador Dalí', 'René Magritte', 'Joan Miró', 'Max Ernst', 'Tablo 1931 tarihlidir ve New York\'taki MoMA\'dadır.'],
        ['İzlenimcilik (empresyonizm) adını kimin tablosundan aldı?', 'Claude Monet', 'Édouard Manet', 'Auguste Renoir', 'Edgar Degas', 'Tablonun adı "İzlenim: Gün Doğumu"dur.'],
        ['Barselona\'daki Sagrada Família\'nın mimarı kimdir?', 'Antoni Gaudí', 'Le Corbusier', 'Frank Gehry', 'Oscar Niemeyer', 'Yapımına 1882\'de başlandı.'],
        ['1964\'te Berlin\'de Altın Ayı kazanan "Susuz Yaz"ı kim yönetti?', 'Metin Erksan', 'Lütfi Akad', 'Halit Refiğ', 'Memduh Ün', 'Film, Necati Cumalı\'nın öyküsünden uyarlandı.'],
        ['"Carmen" operasının bestecisi kimdir?', 'Georges Bizet', 'Giuseppe Verdi', 'Giacomo Puccini', 'Gioachino Rossini', 'Opera, 1875\'te Paris\'te sahnelendi.'],
        ['"Yedi Samuray" filminin yönetmeni kimdir?', 'Akira Kurosawa', 'Yasujiro Ozu', 'Kenji Mizoguchi', 'Hayao Miyazaki', 'Film, "Yedi Silahşörler"e ilham verdi.'],
        ['"Las Meninas" (Nedimeler) tablosu kime aittir?', 'Diego Velázquez', 'Francisco Goya', 'El Greco', 'Murillo', 'Ressam, tabloda kendisini de çizmiştir.'],
        ['"Yunus Emre Oratoryosu"nun bestecisi kimdir?', 'Ahmed Adnan Saygun', 'Cemal Reşit Rey', 'Ulvi Cemal Erkin', 'Hasan Ferit Alnar', 'Eser ilk kez 1946\'da Ankara\'da seslendirildi.'],
        ['"İnci Küpeli Kız" tablosu kime aittir?', 'Johannes Vermeer', 'Rembrandt', 'Frans Hals', 'Peter Paul Rubens', 'Tablo, Lahey\'deki Mauritshuis Müzesi\'ndedir.'],
        ['Marcel Duchamp\'ın "Çeşme"si hangi akımla anılır?', 'Dadaizm', 'Kübizm', 'Fütürizm', 'Fovizm', '1917 tarihli eser, imzalanmış hazır bir pisuvardır.']
      ]
    },
    spor: {
      1: [
        ['Futbolda bir takım sahaya kaç oyuncuyla çıkar?', '11', '9', '10', '12', 'Kaleci bu sayıya dahildir.'],
        ['Olimpiyat bayrağında kaç halka vardır?', '5', '4', '6', '7', 'Halkalar beş kıtayı temsil eder.'],
        ['Basketbolda isabetli bir serbest atış kaç sayıdır?', '1', '2', '3', '4', 'Saha içi atışlar 2 ya da 3 sayıdır.'],
        ['Kırkpınar Yağlı Güreşleri hangi ilimizde yapılır?', 'Edirne', 'Antalya', 'Balıkesir', 'Samsun', 'Güreşler Sarayiçi\'nde yapılır.'],
        ['"Cep Herkülü" lakabıyla tanınan halterci kimdir?', 'Naim Süleymanoğlu', 'Halil Mutlu', 'Hamza Yerlikaya', 'Taner Sağır', 'Üç olimpiyatta altın madalya kazandı: 1988, 1992 ve 1996.'],
        ['Salon voleybolunda bir takım sahada kaç oyuncu bulundurur?', '6', '5', '7', '8', 'Plaj voleybolunda ise takımlar ikişer kişidir.'],
        ['Wimbledon hangi sporun turnuvasıdır?', 'Tenis', 'Golf', 'Kriket', 'Ragbi', 'Dört büyük turnuvadan çimde oynanan tek turnuvadır.'],
        ['Türkiye, 2002 FIFA Dünya Kupası\'nı kaçıncı bitirdi?', 'Üçüncü', 'İkinci', 'Dördüncü', 'Beşinci', 'Türkiye, üçüncülük maçında Güney Kore\'yi 3-2 yendi.'],
        ['2000 yılında UEFA Kupası\'nı hangi Türk takımı kazandı?', 'Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Final, penaltı atışlarıyla kazanıldı.'],
        ['Satrançta "L" biçiminde hareket eden taş hangisidir?', 'At', 'Fil', 'Kale', 'Vezir', 'At, diğer taşların üzerinden atlayabilen tek taştır.'],
        ['Maraton koşusu yaklaşık kaç kilometredir?', '42', '21', '36', '50', 'Resmî uzunluk 42,195 kilometredir.'],
        ['Bir futbol maçının normal süresi kaç dakikadır?', '90', '80', '100', '120', 'Maç, 45 dakikalık iki yarıdan oluşur.']
      ],
      2: [
        ['Galatasaray, 2000 UEFA Kupası finalinde kimi yendi?', 'Arsenal', 'Real Madrid', 'Barcelona', 'Leeds United', 'Final Kopenhag\'da oynandı.'],
        ['İlk modern olimpiyat oyunları 1896\'da hangi şehirde yapıldı?', 'Atina', 'Paris', 'Londra', 'Roma', 'Oyunların canlanmasına Pierre de Coubertin öncülük etti.'],
        ['Usain Bolt\'un 2009\'da kırdığı 100 metre dünya rekoru kaç saniyedir?', '9,58', '9,63', '9,69', '9,72', 'Rekor, Berlin\'deki Dünya Şampiyonası\'nda kırıldı.'],
        ['1930\'daki ilk FIFA Dünya Kupası\'nı hangi ülke kazandı?', 'Uruguay', 'Arjantin', 'Brezilya', 'İtalya', 'Uruguay, turnuvanın ev sahibiydi.'],
        ['Teniste 40-40 beraberliğine ne ad verilir?', 'Deuce', 'Tie-break', 'Ace', 'Break', 'Oyunu almak için art arda iki sayı kazanmak gerekir.'],
        ['Basketbol çemberinin yerden yüksekliği kaç metredir?', '3,05', '2,85', '3,25', '3,50', 'Bu, 10 fit demektir.'],
        ['Fransa Bisiklet Turu\'nda genel klasman lideri hangi mayoyu giyer?', 'Sarı', 'Yeşil', 'Pembe', 'Kırmızı puantiyeli', 'Pembe mayo, İtalya Turu\'nun lider mayosudur.'],
        ['"Filenin Sultanları" hangi millî takımın lakabıdır?', 'Kadın voleybol', 'Kadın basketbol', 'Kadın hentbol', 'Kadın futbol', 'Takım 2023\'te Avrupa şampiyonu oldu.'],
        ['2005\'te İstanbul\'daki Şampiyonlar Ligi finalini kim kazandı?', 'Liverpool', 'Milan', 'Chelsea', 'Juventus', 'Liverpool, 3-0 geriden gelip Milan\'ı penaltılarla yendi.'],
        ['Judo hangi ülkede doğdu?', 'Japonya', 'Güney Kore', 'Çin', 'Tayland', 'Judoyu 1882\'de Jigoro Kano kurdu.'],
        ['"12 Dev Adam" hangi millî takımın lakabıdır?', 'Erkek basketbol', 'Erkek futbol', 'Erkek hentbol', 'Erkek voleybol', 'Lakap, 2001 Avrupa Şampiyonası\'nda yaygınlaştı.'],
        ['Dekatlon kaç yarışmadan oluşur?', '10', '5', '7', '12', 'Kadınlarda yapılan heptatlon ise 7 yarışmadır.']
      ],
      3: [
        ['Halil Mutlu kaç olimpiyat altını kazandı?', '3', '1', '2', '4', 'Altınları 1996, 2000 ve 2004\'te kazandı.'],
        ['Türkiye, 2010 FIBA Dünya Şampiyonası finalinde kime yenildi?', 'ABD', 'İspanya', 'Sırbistan', 'Litvanya', 'Final İstanbul\'da oynandı.'],
        ['Hangisi modern pentatlonda hiç yer almamıştır?', 'Bisiklet', 'Eskrim', 'Yüzme', 'Atış', 'Bisiklet, triatlonun parçasıdır.'],
        ['İlk Kış Olimpiyatları 1924\'te nerede yapıldı?', 'Chamonix', 'St. Moritz', 'Oslo', 'Lake Placid', 'Chamonix, Fransa Alpleri\'ndedir.'],
        ['Türkiye\'ye ilk olimpiyat altınını kazandıran sporcu kimdir?', 'Yaşar Erkan', 'Yaşar Doğu', 'Ahmet Kireççi', 'Gazanfer Bilge', 'Yaşar Erkan, 1936 Berlin\'de grekoromen güreşte birinci oldu.'],
        ['Maradona, "Tanrı\'nın Eli" golünü 1986\'da hangi ülkeye attı?', 'İngiltere', 'Batı Almanya', 'Belçika', 'Brezilya', 'Aynı maçta "Yüzyılın Golü" sayılan golü de attı.'],
        ['Türkiye, EURO 2008 yarı finalinde kime yenildi?', 'Almanya', 'İspanya', 'Rusya', 'Hırvatistan', 'Maç 3-2 bitti; Hırvatistan çeyrek finalde elenmişti.'],
        ['Snooker\'da faulsüz bir frame\'de yapılabilecek en yüksek seri kaçtır?', '147', '120', '167', '180', 'Her kırmızıdan sonra siyahı, sonra bütün renkleri sokmak gerekir.'],
        ['Süreyya Ayhan, 2002\'de hangi mesafede Avrupa şampiyonu oldu?', '1500 metre', '800 metre', '5000 metre', '10.000 metre', 'Şampiyona Münih\'te yapıldı.'],
        ['2012 Londra Olimpiyatları\'nda tekvandoda altın kazanan Türk sporcu kimdir?', 'Servet Tazegül', 'Bahri Tanrıkulu', 'Rıza Kayaalp', 'Taha Akgül', 'Tazegül, erkekler 68 kiloda birinci oldu.'],
        ['Golfte bir çukuru par\'ın bir vuruş altında bitirmeye ne denir?', 'Birdie', 'Eagle', 'Bogey', 'Albatros', 'Eagle iki vuruş altı, bogey bir vuruş üstüdür.'],
        ['Davis Kupası hangi sporun turnuvasıdır?', 'Tenis', 'Golf', 'Yelken', 'Polo', 'Erkek millî takımları arasında 1900\'den beri oynanır.']
      ]
    }
  };
  return Object.entries(LISTE).flatMap(([kat, seviyeler]) => Object.entries(seviyeler).flatMap(([z, liste]) =>
    liste.map(([soru, dogru, y1, y2, y3, bilgi], i) => ({ id: `${kat}-${z}-${i}`, kat, zorluk: +z, soru, siklar: [dogru, y1, y2, y3], bilgi }))));
})();

/* Toplu sorular (js/sorular/*.js): bir soru kalıbı ve üç zorlukta "konu|cevap" çiftleri.
   Yanlış şıklar aynı kalıbın listede yakın duran cevaplarından gelir; 'yil' ve 'sayi' ise yakın sayılar üretilir.
   Seçim sorunun numarasına bağlıdır: aynı soru her açılışta aynı şıklarla gelir. */
const TOPLU = (() => {
  const karma = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; };
  const secici = id => { let h = karma(id) || 1; return n => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h % n; }; };
  const cek = (dizi, n, r) => { dizi = [...dizi]; const c = []; while (c.length < n && dizi.length) c.push(dizi.splice(r(dizi.length), 1)[0]); return c; };
  /* "Almanya" ile "Batı Almanya" aynı soruda şık olamaz */
  const sozler = new Map();
  const kelime = s => {
    if (!sozler.has(s)) sozler.set(s, ` ${s.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `);
    return sozler.get(s);
  };
  const benzer = (a, b) => kelime(a).includes(kelime(b)) || kelime(b).includes(kelime(a));

  function yillar(yil, r) {
    const [az, cok] = yil >= 1900 ? [2, 12] : yil >= 1500 ? [5, 40] : [10, 90], c = new Set();
    while (c.size < 3) {
      const y = yil + (az + r(cok - az + 1)) * (r(2) ? 1 : -1);
      if (y <= 2025 && y > 0) c.add(y);
    }
    return [...c].map(String);
  }
  function sayilar(n, r) {
    const adim = n < 20 ? 1 : n < 100 ? 2 : 5, c = new Set();
    while (c.size < 3) { const y = n + adim * (1 + r(4)) * (r(2) ? 1 : -1); if (y > 0) c.add(y); }
    return [...c].map(String);
  }
  function yanlislar(x, hepsi, r) {
    const yasak = hepsi.filter(y => y.a === x.a).map(y => y.b), secilen = [];
    const ekle = (aday, pencere) => {
      const uygun = [...new Set(aday.map(y => y.b))].filter(b => ![...yasak, ...secilen].some(d => benzer(b, d))).slice(0, pencere);
      for (const b of cek(uygun, uygun.length, r)) if (secilen.length < 3 && !secilen.some(d => benzer(b, d))) secilen.push(b);
    };
    const uzaklik = (y, z) => Math.abs(y.i - x.i) - Math.abs(z.i - x.i);
    ekle(hepsi.filter(y => y.z === x.z).sort(uzaklik), 10);
    ekle(hepsi.filter(y => Math.abs(y.z - x.z) === 1).sort(uzaklik), 10);
    ekle(hepsi, Infinity);
    return secilen;
  }
  return (kat, gruplar) => {
    for (const [tur, kalip, tip, ...seviyeler] of gruplar) {
      const hepsi = seviyeler.flatMap((metin, s) => metin.split(';').filter(m => m.trim()).map((m, i) => {
        const [a, b] = m.trim().split('|');
        return { a, b, i, z: s + 1 };
      }));
      const konu = new Map(hepsi.map(y => [y.b, y.a]).reverse());
      for (const x of hepsi) {
        const id = `${kat}-${tur}-${x.z}-${x.i}`, r = secici(id), soru = kalip.replace('{}', () => x.a);
        let siklar;
        SORULAR.push({ id, kat, tur, zorluk: x.z, soru: soru[0].toLocaleUpperCase('tr') + soru.slice(1), bilgi: '',
          /* Şıklar ilk istendiğinde üretilir: binlercesini açılışta üretmek telefonu bekletir */
          get siklar() { return siklar ??= [x.b, ...(tip === 'yil' ? yillar(+x.b, r) : tip === 'sayi' ? sayilar(+x.b, r) : yanlislar(x, hepsi, r))]; },
          /* Yanlış seçilen şıkkın neyin cevabı olduğu */
          get karsilik() { return tip ? null : this.siklar.map(b => konu.get(b)); } });
      }
    }
  };
})();
