/* Bilgi yarışması kuralları. Ekranla ilgisi yoktur.
   Durumda soruların kendisi değil numarası durur; şık numarası 0 her zaman doğru cevaptır. */
const YarisKural = (() => {
  /* İlk 5 soru kolay, sonraki 7 soru orta, gerisi hep zordur */
  const BASAMAK = [5, 12], PENCERE = 10, SURE = 20, EK = 15, PUAN = { 1: 100, 2: 150, 3: 200 }, HIZ = 5, TUR = 2;

  /* Daha önce sorulmamışlar öne gelir; hepsi sorulduysa en eskiden sorulan yeniden gelir */
  function sirala(banka, kat, zorluk, gorulen, karistir) {
    const uygun = banka.filter(q => (!kat || q.kat === kat) && (!zorluk || q.zorluk === zorluk));
    const yas = new Map(gorulen.map((id, i) => [id, i]));
    return karistir(uygun).sort((a, b) => (yas.get(a.id) ?? -1) - (yas.get(b.id) ?? -1));
  }
  const dizilis = karistir => karistir([0, 1, 2, 3]);

  /* 0'dan başlayan soru sırasının zorluğu */
  const zorluk = no => 1 + BASAMAK.filter(b => no >= b).length;

  /* Sıradaki soru: son 10 soruda aynı kalıptan ("... başkenti neresidir" gibi) en çok 2 tane olur */
  function sec(S, z, banka, gorulen, karistir) {
    const var_ = new Set(S.sorular), son = new Set(S.sorular.slice(-(PENCERE - 1))), turler = {};
    const kalip = q => q.tur && `${q.kat}-${q.tur}`;
    for (const q of banka) if (q.tur && son.has(q.id)) turler[kalip(q)] = (turler[kalip(q)] ?? 0) + 1;
    const aday = sirala(banka, S.kat, z, gorulen, karistir).filter(q => !var_.has(q.id));
    return aday.find(q => (turler[kalip(q)] ?? 0) < TUR) ?? aday[0];
  }
  function ekle(S, banka, gorulen, karistir) {
    const q = sec(S, zorluk(S.sorular.length), banka, gorulen, karistir);
    if (!q) return false;
    S.sorular.push(q.id); S.dizi.push(dizilis(karistir));
    return true;
  }

  /* kat '' ise bütün kategoriler. Yarış ilk yanlışa kadar sürer */
  function yeni(banka, kat, gorulen, karistir) {
    const S = {
      surum: 2, kat, sorular: [], dizi: [], no: 0, kalan: SURE, puan: 0, kazanc: 0, cevaplar: [], gizli: [],
      joker: { yari: true, degis: true, sure: true }, faz: 'soru', islendi: false, rekor: false
    };
    ekle(S, banka, gorulen, karistir);
    return S;
  }
  /* sik: 0-3, süre bitince -1 */
  function cevapla(S, q, sik) {
    if (S.faz !== 'soru' || S.gizli.includes(sik)) return false;
    S.kazanc = sik === 0 ? PUAN[q.zorluk] + Math.min(SURE, Math.max(0, Math.floor(S.kalan))) * HIZ : 0;
    S.puan += S.kazanc; S.cevaplar.push(sik); S.faz = 'cevap';
    return true;
  }
  /* Yanlış cevap ya da süre bitmesi */
  const yandi = S => S.cevaplar.some(c => c !== 0);
  function sonraki(S, banka, gorulen, karistir) {
    if (S.faz !== 'cevap') return;
    /* Zor soruların tamamı bilinirse de yarış biter */
    if (yandi(S) || !ekle(S, banka, gorulen, karistir)) { S.faz = 'bitti'; return; }
    S.no++; S.kalan = SURE; S.gizli = []; S.faz = 'soru';
  }
  function yariYariya(S, karistir) {
    if (S.faz !== 'soru' || !S.joker.yari) return;
    S.joker.yari = false; S.gizli = karistir([1, 2, 3]).slice(0, 2);
  }
  function ekSure(S) {
    if (S.faz !== 'soru' || !S.joker.sure) return;
    S.joker.sure = false; S.kalan += EK;
  }
  /* Aynı kategori ve zorlukta, bu yarışta olmayan bir soru gelir */
  function degistir(S, q, banka, gorulen, karistir) {
    if (S.faz !== 'soru' || !S.joker.degis) return;
    const y = sec(S, q.zorluk, banka, gorulen, karistir);
    if (!y) return;
    S.joker.degis = false; S.sorular[S.no] = y.id; S.dizi[S.no] = dizilis(karistir); S.kalan = SURE; S.gizli = [];
  }
  const dogru = S => S.cevaplar.filter(c => c === 0).length;

  /* Telefondaki kayıt okunabilir mi */
  const gecerli = (S, banka) => {
    const var_ = new Set(banka.map(q => q.id));
    return S.surum === 2 && Array.isArray(S.sorular) && S.sorular.length > 0 && S.sorular.every(id => var_.has(id)) && Array.isArray(S.dizi) && S.dizi.length === S.sorular.length
      && Array.isArray(S.cevaplar) && Array.isArray(S.gizli) && !!S.joker && Number.isInteger(S.no) && S.no >= 0 && S.no < S.sorular.length
      && Number.isFinite(S.kalan) && Number.isFinite(S.puan) && ['soru', 'cevap', 'bitti'].includes(S.faz);
  };
  return { BASAMAK, SURE, EK, PUAN, HIZ, zorluk, yeni, yandi, cevapla, sonraki, yariYariya, ekSure, degistir, dogru, gecerli };
})();
