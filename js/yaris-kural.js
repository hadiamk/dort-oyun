/* Bilgi yarışması kuralları. Ekranla ilgisi yoktur.
   Durumda soruların kendisi değil numarası durur; şık numarası 0 her zaman doğru cevaptır. */
const YarisKural = (() => {
  const ADET = 10, SURE = 20, EK = 15, PUAN = { 1: 100, 2: 150, 3: 200 }, HIZ = 5, TUR = 2;

  /* Daha önce sorulmamışlar öne gelir; hepsi sorulduysa en eskiden sorulan yeniden gelir */
  function sirala(banka, kat, zorluk, gorulen, karistir) {
    const uygun = banka.filter(q => (!kat || q.kat === kat) && (!zorluk || q.zorluk === zorluk));
    const yas = new Map(gorulen.map((id, i) => [id, i]));
    return karistir(uygun).sort((a, b) => (yas.get(a.id) ?? -1) - (yas.get(b.id) ?? -1));
  }
  const dizilis = karistir => karistir([0, 1, 2, 3]);

  /* kat '' ise bütün kategoriler, zorluk 0 ise kolaydan zora karışık */
  function yeni(banka, kat, zorluk, gorulen, karistir) {
    const turler = {};
    /* Aynı kalıptan ("... başkenti neresidir" gibi) bir yarışta en çok 2 soru */
    const al = (z, n) => {
      const c = [];
      for (const q of sirala(banka, kat, z, gorulen, karistir)) {
        if (c.length === n) break;
        const t = q.tur && `${q.kat}-${q.tur}`;
        if (t && turler[t] === TUR) continue;
        if (t) turler[t] = (turler[t] ?? 0) + 1;
        c.push(q);
      }
      return c;
    };
    const sorular = zorluk ? karistir(al(zorluk, ADET)) : [...al(1, 3), ...al(2, 4), ...al(3, 3)];
    return {
      kat, zorluk, sorular: sorular.map(q => q.id), dizi: sorular.map(() => dizilis(karistir)),
      no: 0, kalan: SURE, puan: 0, kazanc: 0, cevaplar: [], gizli: [], joker: { yari: true, degis: true, sure: true }, faz: 'soru'
    };
  }
  /* sik: 0-3, süre bitince -1 */
  function cevapla(S, q, sik) {
    if (S.faz !== 'soru' || S.gizli.includes(sik)) return false;
    S.kazanc = sik === 0 ? PUAN[q.zorluk] + Math.min(SURE, Math.max(0, Math.floor(S.kalan))) * HIZ : 0;
    S.puan += S.kazanc; S.cevaplar.push(sik); S.faz = 'cevap';
    return true;
  }
  function sonraki(S) {
    if (S.faz !== 'cevap') return;
    if (S.no === S.sorular.length - 1) { S.faz = 'bitti'; return; }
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
    const y = sirala(banka, S.kat, q.zorluk, gorulen, karistir).find(x => !S.sorular.includes(x.id));
    if (!y) return;
    S.joker.degis = false; S.sorular[S.no] = y.id; S.dizi[S.no] = dizilis(karistir); S.kalan = SURE; S.gizli = [];
  }
  const dogru = S => S.cevaplar.filter(c => c === 0).length;

  /* Telefondaki kayıt okunabilir mi */
  const gecerli = (S, banka) => {
    const var_ = new Set(banka.map(q => q.id));
    return Array.isArray(S.sorular) && S.sorular.length > 0 && S.sorular.every(id => var_.has(id)) && Array.isArray(S.dizi) && S.dizi.length === S.sorular.length
      && Array.isArray(S.cevaplar) && Array.isArray(S.gizli) && !!S.joker && Number.isInteger(S.no) && S.no >= 0 && S.no < S.sorular.length
      && Number.isFinite(S.kalan) && Number.isFinite(S.puan) && ['soru', 'cevap', 'bitti'].includes(S.faz);
  };
  return { ADET, SURE, EK, PUAN, HIZ, yeni, cevapla, sonraki, yariYariya, ekSure, degistir, dogru, gecerli };
})();
