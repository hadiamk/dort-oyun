/* Barbut kuralları: sen ve karşındaki (kars) kendi serinizi kurarsınız, her seri dört ayrı çift zardır (6-5, 3-3 gibi).
   İlk atanı tek zar belirler, sonra zar sırayla atılır. Kim atarsa atsın, gelen zar kimin serisindeyse o kazanır; ikisinde de yoksa boştur.
   Bir seride en çok üç eş zar olur; bilgisayar seninki kadar eş zar seçer, böylece iki tarafın şansı hep eşittir.
   Öteki iki koltuk taraflardan birine koyar, ödeme bire birdir. 0 masa sahibi, 1-3 bilgisayar ya da misafir.
   sec: [senin serin, karşının serisi], zar kodu büyük*10+küçük. yan: 1 senden, -1 karşıdan yana. */
const BarbutKural = (() => {
  const HEPSI = [1, 2, 3, 4, 5, 6].flatMap(a => Array.from({ length: a }, (_, i) => a * 10 + i + 1)), BOY = 4, ES = 3;
  const kod = (a, b) => Math.max(a, b) * 10 + Math.min(a, b), es = c => c % 11 === 0;
  const AD = { 11: 'Hepyek', 21: 'Dü yek', 22: 'Dubara', 31: 'Se yek', 32: 'Seba-i dü', 33: 'Dü se', 41: 'Cihar-ı yek', 42: 'Cihar-ı dü', 43: 'Cihar-ı se', 44: 'Dört cihar', 51: 'Penc-i yek', 52: 'Penc-i dü', 53: 'Penc-i se', 54: 'Cihar-ı penç', 55: 'Dü beş', 61: 'Şeş-i yek', 62: 'Şeş-i dü', 63: 'Şeş-i se', 64: 'Şeş-i cihar', 65: 'Şeş beş', 66: 'Dü şeş' };
  /* 36 atışın kaçında gelir */
  const sans = l => l.reduce((a, c) => a + (es(c) ? 1 : 2), 0);
  const otur = () => ({ ...Ortak.otur(), yan: 1, son: 0 });
  const hazir = S => S.sec.every(l => l.length === BOY);
  const bahis = k => Math.min(Math.floor(k.chips / 10) * 10, k.taban * (1 + Ortak.rnd(3)));

  function fresh() {
    const S = { phase: 'bet', bet: 0, last: 0, kars: 1 + Ortak.rnd(3), sira: 0, sec: [[], []], tek: [], dice: [6, 5], rolls: 0, y: 0, won: null, past: [], seats: [null, otur(), otur(), otur()], seri: 0, net: 0, haber: '' };
    hazirla(S);
    return S;
  }
  /* Bilgisayar, sen dört zarını seçince kendininkini kurar */
  function botSec(S) {
    if (S.seats[S.kars].misafir || S.sec[0].length < BOY || S.sec[1].length === BOY) return;
    const bos = Ortak.shuffle(HEPSI.filter(c => !S.sec[0].includes(c))), n = S.sec[0].filter(es).length;
    S.sec[1] = [...bos.filter(es).slice(0, n), ...bos.filter(c => !es(c)).slice(0, BOY - n)].sort((a, b) => b - a);
  }
  /* Karşına kim geçer: önce misafirler, yoksa bilgisayarlar. degis: kaybeden kalkar, sıradaki gelir */
  function karsiSec(S, degis) {
    const uygun = m => [1, 2, 3].filter(p => S.seats[p].here && !!S.seats[p].misafir === m && S.seats[p].chips >= 10);
    let l = uygun(true);
    if (!l.length) l = uygun(false);
    if (!l.length) { const y = [1, 2, 3].find(p => !S.seats[p].misafir); if (y) S.seats[y] = otur(); l = [y ?? S.kars]; }
    if (degis || !l.includes(S.kars)) { S.kars = l.find(p => p > S.kars) ?? l[0]; S.sec[1] = []; }
    const k = S.seats[S.kars];
    k.yan = -1;
    if (k.misafir) { if (!S.sec[1].length) S.sec[1] = (k.seri ?? []).filter(c => !S.sec[0].includes(c)); }
    else { if (!k.bet) k.bet = bahis(k); botSec(S); }
  }
  /* Seriye zar ekler ya da çıkarır; karşı tarafın zarı alınamaz */
  function degistir(S, p, c) {
    const t = p === 0 ? 0 : p === S.kars ? 1 : -1, k = S.seats[S.kars];
    if (t < 0 || S.phase !== 'bet' || !HEPSI.includes(c)) return false;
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

  /* Yeni el: kalkan gider, boş yere biri oturabilir, bilgisayarlar bahsini koyar */
  function hazirla(S) {
    const h = [];
    for (const p of [1, 2, 3]) {
      const k = S.seats[p];
      k.son = 0;
      if (k.misafir) { if (k.bet > k.chips) k.bet = 0; continue; }
      if (k.here && (k.left <= 0 || k.chips < 10)) { S.seats[p] = { here: false, chips: 0, bet: 0, son: 0 }; h.push(`${p} kalktı`); }
      else if (!k.here && Ortak.rnd(3) === 0) { S.seats[p] = otur(); h.push(`${p} oturdu`); }
      const y = S.seats[p];
      if (y.here) { y.bet = bahis(y); y.yan = Ortak.rnd(2) ? 1 : -1; }
    }
    karsiSec(S, S.y > 0);
    S.y = 0; S.tek = []; S.rolls = 0;
    S.phase = 'bet'; S.haber = h.join(', ');
  }
  /* Eli başlatır: tek zarda büyük atan başlar, eşitse yeniden atılır. S.tek atılan bütün tek zarlar: [sen, karşı] */
  function start(S, zar = () => Ortak.rnd(6) + 1) {
    const k = S.seats[S.kars];
    S.phase = 'roll'; S.rolls = 0; S.won = null; S.last = S.bet; S.tek = [];
    /* Bahis koymayan misafir, karşı taraf olduğu için en az bahisle girer */
    if (k.misafir && !k.bet) k.bet = Math.min(10, k.chips);
    do S.tek.push([zar(), zar()]); while (S.tek.at(-1)[0] === S.tek.at(-1)[1]);
    S.dice = S.tek.at(-1); S.sira = S.dice[0] > S.dice[1] ? 0 : S.kars;
  }
  /* 1: gelen zar senin serinde, -1: karşının, 0: boş */
  const judge = (S, a, b) => S.sec[0].includes(kod(a, b)) ? 1 : S.sec[1].includes(kod(a, b)) ? -1 : 0;
  function roll(S, a, b) {
    const y = judge(S, a, b);
    S.dice = [a, b]; S.rolls++; S.atti = S.sira;
    if (!y) { S.sira = S.sira ? 0 : S.kars; return 0; }
    S.y = y; S.won = y > 0; S.net = y * S.bet;
    S.seri = S.won ? Math.max(0, S.seri) + 1 : Math.min(0, S.seri) - 1;
    for (const p of [1, 2, 3]) {
      const k = S.seats[p];
      if (!k.here) continue;
      k.son = y === k.yan ? k.bet : -k.bet; k.chips += k.son; k.left--;
      if (k.misafir && k.son) { k.ust = k.son > 0 ? Math.max(0, k.ust ?? 0) + 1 : Math.min(0, k.ust ?? 0) - 1; k.past = [{ z: [a, b], r: Math.sign(k.son) }, ...k.past].slice(0, 8); }
    }
    const back = S.won ? S.bet * 2 : 0;
    S.past = [{ z: [a, b], r: y }, ...S.past].slice(0, 8); S.phase = 'end'; S.bet = 0;
    return back;
  }
  function misafir(S, p, geldi, fis = 1000) {
    const k = S.seats[p], elde = S.phase === 'roll' && k.here;
    if (geldi) S.seats[p] = { here: true, misafir: true, chips: fis, bet: elde ? Math.min(fis, k.bet) : 0, yan: k.yan ?? 1, son: 0, ust: 0, past: [], seri: [] };
    else S.seats[p] = elde && (k.bet || p === S.kars) ? { ...otur(), bet: k.bet || 10, yan: k.yan, left: 0 } : { here: false, chips: 0, bet: 0, son: 0 };
    if (S.phase === 'bet') { if (p === S.kars) S.sec[1] = []; karsiSec(S, false); }
  }
  return { HEPSI, BOY, ES, AD, kod, es, sans, hazir, fresh, degistir, hazirla, start, judge, roll, misafir };
})();
