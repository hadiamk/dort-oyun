/* Barbut kuralları. Zarı iki kişi atar: atan (who) ve karşı (kars); boş gelince zar öbürüne geçer. Ödeme bire birdir. 0 masa sahibi, 1-3 bilgisayar ya da misafir.
   tip 'iki': masada yalnız sen ve karşındaki var, herkes dört ayrı çift zardan serisini kurar. İlk atanı tek zar belirler. Kim atarsa atsın, gelen zar kimin serisindeyse o kazanır.
     Bir seride en çok üç eş zar olur; bilgisayar seninki kadar eş zar seçer, böylece şans eşittir. sec: [senin serin, karşının serisi], zar kodu büyük*10+küçük.
   tip 'klasik': ikiden çok kişi. Zarı atana 3-3, 5-5, 6-6 ve 6-5 kazandırır; 1-1, 2-2, 4-4 ve 2-1 kaybettirir.
     Atan kazanırsa, 2-1 ile kaybederse ya da karşı 6-5 ile kazanırsa yerler değişmez; yoksa karşı atan olur, karşısına sıradaki geçer. Ötekiler iki taraftan birine koyar.
   Tek başına ya da bir misafirle tipi masa sahibi seçer (tercih); iki misafir gelince oyun hep klasiktir. yan: 1 atandan, -1 karşıdan yana. */
const BarbutKural = (() => {
  const HEPSI = [1, 2, 3, 4, 5, 6].flatMap(a => Array.from({ length: a }, (_, i) => a * 10 + i + 1)), BOY = 4, ES = 3;
  const kod = (a, b) => Math.max(a, b) * 10 + Math.min(a, b), es = c => c % 11 === 0;
  const AD = { 11: 'Hepyek', 21: 'Dü yek', 22: 'Dubara', 31: 'Se yek', 32: 'Seba-i dü', 33: 'Dü se', 41: 'Cihar-ı yek', 42: 'Cihar-ı dü', 43: 'Cihar-ı se', 44: 'Dört cihar', 51: 'Penc-i yek', 52: 'Penc-i dü', 53: 'Penc-i se', 54: 'Cihar-ı penç', 55: 'Dü beş', 61: 'Şeş-i yek', 62: 'Şeş-i dü', 63: 'Şeş-i se', 64: 'Şeş-i cihar', 65: 'Şeş beş', 66: 'Dü şeş' };
  /* 36 atışın kaçında gelir */
  const sans = l => l.reduce((a, c) => a + (es(c) ? 1 : 2), 0);
  const otur = () => ({ ...Ortak.otur(), yan: 1, son: 0 }), bosYer = () => ({ here: false, chips: 0, bet: 0, son: 0 });
  /* İki kişide seriler tamam, karşıdaki misafirin fişi var */
  const hazir = S => S.sec.every(l => l.length === BOY) && !(S.seats[S.kars]?.misafir && S.seats[S.kars].chips < 10);
  const bahis = k => Math.min(Math.floor(k.chips / 10) * 10, k.taban * (1 + Ortak.rnd(3)));

  const iki = S => S.tip === 'iki';
  const kalabalik = S => [1, 2, 3].filter(p => S.seats[p].misafir).length > 1;
  const tipi = S => kalabalik(S) ? 'klasik' : S.tercih;
  /* Zarı atan iki kişi kendine koyar */
  const zorunlu = (S, p) => p === S.who ? 1 : p === S.kars ? -1 : 0;
  const WIN = [66, 55, 33, 65], LOSE = [44, 22, 11, 21];

  function fresh(tercih = 'iki') {
    const S = { phase: 'bet', tip: '', tercih, bet: 0, last: 0, who: 0, kars: 0, sira: 0, yan: 1, sec: [[], []], tek: [], dice: [6, 5], rolls: 0, y: 0, won: null, past: [], seats: [null, otur(), otur(), otur()], seri: 0, net: 0, haber: '' };
    hazirla(S);
    return S;
  }
  /* Sıradaki, parası olan oyuncu; kimse yoksa masaya yenisi oturur */
  function siradaki(S, p) {
    for (let q = (p + 1) % 4; q !== p; q = (q + 1) % 4) if (!q || S.seats[q].chips >= 10) return q;
    const y = [1, 2, 3].find(q => q !== p && !S.seats[q].misafir) ?? (p ? 0 : 1);
    if (y && !S.seats[y].misafir) S.seats[y] = otur();
    return y;
  }
  /* Bilgisayar, sen dört zarını seçince kendininkini kurar */
  function botSec(S) {
    if (S.seats[S.kars].misafir || S.sec[0].length < BOY || S.sec[1].length === BOY) return;
    const bos = Ortak.shuffle(HEPSI.filter(c => !S.sec[0].includes(c))), n = S.sec[0].filter(es).length;
    S.sec[1] = [...bos.filter(es).slice(0, n), ...bos.filter(c => !es(c)).slice(0, BOY - n)].sort((a, b) => b - a);
  }
  /* İki kişilik masa: misafir varsa karşında o, yoksa bir bilgisayar */
  function ikiKur(S, degisti, h) {
    const m = [1, 2, 3].find(p => S.seats[p].misafir), k = S.seats[S.kars], kalir = !m && k?.here && k.left > 0 && k.chips >= 10, p = m ?? (kalir ? S.kars : 1);
    if (!m && !kalir) { S.seats[p] = otur(); if (!degisti) h.push('Karşına yenisi oturdu'); }
    for (const q of [1, 2, 3]) if (q !== p) S.seats[q] = bosYer();
    S.who = 0; S.kars = p;
    if (m) S.sec[1] = S.seats[p].seri.filter(c => !S.sec[0].includes(c));
    else { if (!kalir || degisti) S.sec[1] = []; botSec(S); }
  }
  /* Klasik masa: kalkan gider, boş yere biri oturabilir */
  function klasikKur(S, degisti, h) {
    for (const p of [1, 2, 3]) {
      const k = S.seats[p];
      if (k.misafir) continue;
      if (degisti) { if (!k.here || k.chips < 10) S.seats[p] = otur(); }
      else if (k.here && !zorunlu(S, p) && (k.left <= 0 || k.chips < 10)) { S.seats[p] = bosYer(); h.push(`${p} kalktı`); }
      else if (!k.here && Ortak.rnd(3) === 0) { S.seats[p] = otur(); h.push(`${p} oturdu`); }
    }
    if (degisti) { S.who = siradaki(S, Ortak.rnd(4)); S.kars = siradaki(S, S.who); }
  }
  /* Seriye zar ekler ya da çıkarır; karşı tarafın zarı alınamaz */
  function degistir(S, p, c) {
    const t = p === 0 ? 0 : p === S.kars ? 1 : -1, k = S.seats[S.kars];
    if (!iki(S) || t < 0 || S.phase !== 'bet' || !HEPSI.includes(c)) return false;
    let l = S.sec[t];
    /* Bilgisayar seçimini sonra yapar, zarı seni engellemez */
    const bot = !t && !k.misafir;
    if (l.includes(c)) l = l.filter(x => x !== c);
    else if ((!bot && S.sec[1 - t].includes(c)) || l.length === BOY || (es(c) && l.filter(es).length === ES)) return false;
    else l = [...l, c].sort((a, b) => b - a);
    S.sec[t] = l;
    if (bot) S.sec[1] = [];
    if (t) k.seri = l; else botSec(S);
    return true;
  }

  /* Yeni el: masa kurulur, bilgisayarlar bahsini koyar */
  function hazirla(S) {
    const h = [], tip = tipi(S), degisti = tip !== S.tip;
    S.tip = tip;
    (iki(S) ? ikiKur : klasikKur)(S, degisti, h);
    for (const p of [1, 2, 3]) {
      const k = S.seats[p];
      k.son = 0;
      if (!k.here) continue;
      k.yan = zorunlu(S, p) || (k.misafir ? k.yan : Ortak.rnd(2) ? 1 : -1);
      if (!k.misafir) k.bet = bahis(k); else if (k.bet > k.chips) k.bet = 0;
    }
    S.yan = zorunlu(S, 0) || S.yan; S.sira = S.who;
    S.y = 0; S.tek = []; S.rolls = 0; S.phase = 'bet'; S.haber = h.join(', ');
  }
  function tipSec(S, t) {
    if (S.phase === 'roll' || kalabalik(S) || !['iki', 'klasik'].includes(t)) return false;
    S.tercih = t; hazirla(S);
    return true;
  }
  /* Eli başlatır. İki kişide tek zarda büyük atan başlar, eşitse yeniden atılır; S.tek atılan bütün tek zarlar: [sen, karşı] */
  function start(S, zar = () => Ortak.rnd(6) + 1) {
    S.phase = 'roll'; S.rolls = 0; S.won = null; S.last = S.bet; S.tek = []; S.sira = S.who;
    /* Zarı atacak misafir bahis koymadıysa en az bahisle girer */
    for (const p of [S.who, S.kars]) { const k = S.seats[p]; if (k?.misafir && !k.bet) k.bet = Math.min(10, k.chips); }
    if (!iki(S)) return;
    do S.tek.push([zar(), zar()]); while (S.tek.at(-1)[0] === S.tek.at(-1)[1]);
    S.dice = S.tek.at(-1); S.sira = S.dice[0] > S.dice[1] ? 0 : S.kars;
  }
  /* 1: atan (iki kişide sen) kazandı, -1: karşı, 0: boş */
  function judge(S, a, b) {
    const c = kod(a, b), [x, y] = iki(S) ? S.sec : [WIN, LOSE], r = x.includes(c) ? 1 : y.includes(c) ? -1 : 0;
    return !iki(S) && S.sira !== S.who ? -r || 0 : r;
  }
  function roll(S, a, b) {
    const y = judge(S, a, b), ilk = S.sira === S.who;
    S.dice = [a, b]; S.rolls++; S.atti = S.sira;
    if (!y) { S.sira = ilk ? S.kars : S.who; return 0; }
    S.y = y; S.won = y === S.yan; S.net = S.won ? S.bet : -S.bet;
    S.seri = S.won ? Math.max(0, S.seri) + 1 : Math.min(0, S.seri) - 1;
    for (const p of [1, 2, 3]) {
      const k = S.seats[p];
      if (!k.here) continue;
      k.son = y === k.yan ? k.bet : -k.bet; k.chips += k.son; k.left--;
      if (k.misafir && k.son) { k.ust = k.son > 0 ? Math.max(0, k.ust ?? 0) + 1 : Math.min(0, k.ust ?? 0) - 1; k.past = [{ z: [a, b], r: Math.sign(k.son) }, ...k.past].slice(0, 8); }
    }
    const back = S.won ? S.bet * 2 : 0;
    S.past = [{ z: [a, b], r: S.won ? 1 : -1 }, ...S.past].slice(0, 8); S.phase = 'end'; S.bet = 0; S.degisti = false;
    if (iki(S)) return back;
    S.degisti = y < 0 && kod(a, b) !== (ilk ? 21 : 65);
    /* Fişi biten atan yerinde kalamaz */
    if (S.who && S.seats[S.who].chips < 10) S.degisti = true;
    if (S.degisti) { S.who = S.kars; S.kars = siradaki(S, S.who); }
    else if (S.kars && S.seats[S.kars].chips < 10) S.kars = siradaki(S, S.kars) === S.who ? siradaki(S, S.who) : siradaki(S, S.kars);
    S.sira = S.who;
    return back;
  }
  function misafir(S, p, geldi, fis = 1000) {
    const k = S.seats[p], elde = S.phase === 'roll' && k.here;
    if (geldi) S.seats[p] = { here: true, misafir: true, chips: fis, bet: elde ? Math.min(fis, k.bet) : 0, yan: k.yan ?? 1, son: 0, ust: 0, past: [], seri: [] };
    else S.seats[p] = zorunlu(S, p) || (elde && k.bet) ? { ...otur(), bet: k.bet || 10, yan: k.yan, left: 0 } : bosYer();
    /* İki kişilik masada karşı taraf, kalabalıklaşınca da oyun hemen değişir; süren el bozulmaz */
    if (S.phase === 'bet' && (iki(S) || tipi(S) !== S.tip)) hazirla(S);
  }
  return { HEPSI, BOY, ES, AD, WIN, LOSE, kod, es, sans, hazir, iki, kalabalik, zorunlu, fresh, tipSec, degistir, hazirla, start, judge, roll, misafir };
})();
