/* Blackjack kasino kuralları: kasa her 17'de durur, as ya da onluda kapalı kartına bakar, blackjack 3'e 2, sigorta 2'ye 1 öder.
   İlk iki kartta ikiye katlanır ya da yarı bahisle çekilinir; bölünce de katlanır, en çok 4 el olur, bölünen aslara tek kart gelir.
   Kesme kartına gelinince el biter, sonra deste değişir. Koltuklar: 0 oyuncu, 1-3 bilgisayar; hepsi aynı desteden oynar.
   Koltuktaki misafir (k.misafir) kendi bahsini (k.koy) ve kararını verir, fişi koltuğunda durur.
   Fonksiyonlar oyuncunun fişindeki değişimi döndürür. */
const BlackjackKural = (() => {
  const DESTE = [2, 4, 6, 8], EN_AZ = 10, EN_COK = 5000, SIRA = [1, 2, 0, 3];
  const kart = n => Ortak.shuffle(Array.from({ length: 52 * n }, (_, i) => i % 52));
  /* Kesme kartının altında destenin dörtte biri kalır; iki destede bir ele yetecek kadar */
  const kesme = n => Math.max(40, 13 * n);
  function yeniDeste(S) { S.decks = S.want; S.shoe = kart(S.decks); S.shoe.pop(); S.yeni = true; }
  const otur = () => ({ here: true, chips: 100 * (5 + Ortak.rnd(26)), taban: 10 * (1 + Ortak.rnd(10)), left: 3 + Ortak.rnd(10), bet: 0, hands: [] });
  const bos = () => ({ here: false, hands: [] });
  function fresh(decks = 6) {
    const S = { decks, want: decks, shoe: [], phase: 'bet', bet: 0, last: 0, ins: 0, seats: [{ here: true, hands: [] }, otur(), bos(), otur()], turn: 0, at: 0, n: 0, dealer: [], net: 0, haber: '' };
    yeniDeste(S); S.yeni = false;
    return S;
  }
  const worth = c => c % 13 === 12 ? 11 : Math.min(10, c % 13 + 2);
  /* {n: toplam, soft: as 11 sayılıyor mu} */
  function total(cards) {
    let n = cards.reduce((s, c) => s + worth(c), 0), aces = cards.filter(c => c % 13 === 12).length;
    while (n > 21 && aces) { n -= 10; aces--; }
    return { n, soft: aces > 0 };
  }
  const natural = cards => cards.length === 2 && total(cards).n === 21;
  const hands = S => S.seats.flatMap(k => k.hands);
  const oynayan = S => SIRA.filter(p => S.seats[p].hands.length);
  const el = S => S.seats[S.turn].hands[S.at];

  function cek(S) {
    /* Deste el ortasında biterse masada olmayan kartlar yeniden karılır */
    if (!S.shoe.length) {
      const masa = [...S.dealer, ...hands(S).flatMap(h => h.c)];
      S.shoe = kart(S.decks).filter(c => { const i = masa.indexOf(c); if (i >= 0) masa.splice(i, 1); return i < 0; });
    }
    return S.shoe.pop();
  }

  function deal(S) {
    S.yeni = false;
    if (S.shoe.length <= kesme(S.decks) || S.want !== S.decks) yeniDeste(S);
    const h = [];
    for (const p of [1, 2, 3]) {
      const m = S.seats[p];
      if (m.misafir) {
        m.bet = m.koy <= m.chips ? m.koy : 0; m.son = m.bet; m.net = 0; m.ins = 0; m.koy = 0; m.chips -= m.bet;
        m.hands = m.bet ? [{ c: [], bet: m.bet, done: false, res: '', aces: false }] : [];
        continue;
      }
      if (m.gidiyor) S.seats[p] = bos();
      else if (!S.seats[p].here && Ortak.rnd(3) === 0) { S.seats[p] = otur(); h.push(p); }
      const k = S.seats[p];
      if (!k.here) continue;
      k.bet = Math.min(Math.floor(k.chips / 10) * 10, k.taban * (1 + (Ortak.rnd(4) === 0)));
      k.chips -= k.bet;
      k.hands = [{ c: [], bet: k.bet, done: false, res: '', aces: false }];
    }
    S.haber = h.length ? `${h.join(' ve ')} masaya oturdu` : '';
    S.seats[0].hands = [{ c: [], bet: S.bet, done: false, res: '', aces: false }];
    S.dealer = []; S.last = S.bet; S.net = 0; S.ins = 0; S.n = 0; S.turn = 0; S.at = 0; S.phase = 'deal';
    return -S.bet;
  }
  /* Kasa kapalı kartına bakar; blackjack varsa el hemen biter */
  function bak(S) {
    if (natural(S.dealer)) return settle(S);
    for (const h of hands(S)) if (natural(h.c)) h.done = true;
    S.phase = 'play'; S.turn = oynayan(S)[0]; S.at = 0;
    return next(S);
  }
  /* Sigorta sorusuna herkes cevap verince kasa kartına bakar */
  function insure(S, yes, p = 0) {
    const k = S.seats[p], n = p ? k.son / 2 : S.last / 2;
    if (!S.sor.includes(p)) return 0;
    S.sor = S.sor.filter(q => q !== p);
    if (yes && p && k.chips >= n) { k.ins = n; k.chips -= n; }
    else if (yes && !p) S.ins = n;
    return (S.sor.length ? 0 : bak(S)) - (yes && !p ? n : 0);
  }

  const kasa = (S, bank) => S.turn ? S.seats[S.turn].chips : bank;
  const canDouble = (S, bank) => S.phase === 'play' && el(S).c.length === 2 && !el(S).aces && kasa(S, bank) >= el(S).bet;
  const canSplit = (S, bank) => canDouble(S, bank) && worth(el(S).c[0]) === worth(el(S).c[1]) && S.seats[S.turn].hands.length < 4;
  const canFold = S => S.phase === 'play' && el(S).c.length === 2 && S.seats[S.turn].hands.length === 1;

  /* Sıradaki ele, sonra sıradaki oyuncuya geçer; herkes bittiyse sıra kasadadır */
  function next(S) {
    const s = oynayan(S);
    for (let i = s.indexOf(S.turn); i < s.length; i++) {
      const at = S.seats[s[i]].hands.findIndex(h => !h.done);
      if (at >= 0) { S.turn = s[i]; S.at = at; return 0; }
    }
    S.phase = 'dealer'; S.turn = 0; S.at = 0;
    return 0;
  }
  function act(S, what) {
    const h = el(S), k = S.seats[S.turn], ben = !S.turn;
    let d = 0;
    if (what === 'stand') h.done = true;
    else if (what === 'fold') { h.done = h.fold = true; h.res = 'Çekildi'; }
    else if (what === 'hit') { h.c.push(cek(S)); h.done = total(h.c).n >= 21; }
    else if (what === 'double') { d = -h.bet; h.bet *= 2; h.c.push(cek(S)); h.done = true; }
    else if (what === 'split') {
      const aces = worth(h.c[0]) === 11, b = { c: [h.c.pop()], bet: h.bet, done: false, res: '', aces };
      d = -h.bet; h.aces = aces;
      k.hands.splice(S.at + 1, 0, b);
      for (const x of [h, b]) { x.c.push(cek(S)); x.done = aces || total(x.c).n === 21; }
    }
    if (total(h.c).n > 21) h.res = 'Battı';
    if (!ben) { k.chips += d; d = 0; }
    next(S);
    return d;
  }

  /* Bilgisayarın kararı: kasanın açık kartına göre temel strateji */
  function plan(S, bank) {
    const h = el(S), { n, soft } = total(h.c), u = worth(S.dealer[0]), v = worth(h.c[0]), kat = canDouble(S, bank);
    if (canSplit(S, bank) && (v === 11 || v === 8 || (v === 9 && u <= 9 && u !== 7) || (v === 7 && u <= 7) || (v === 6 && u <= 6) || (v === 4 && (u === 5 || u === 6)) || (v <= 3 && u <= 7))) return 'split';
    if (canFold(S) && !soft && ((n === 16 && u >= 9 && v !== 8) || (n === 15 && u === 10))) return 'fold';
    if (soft) {
      if (kat && u <= 6 && n < 19 && u >= (n >= 17 ? 3 : n >= 15 ? 4 : 5)) return 'double';
      return n >= 19 || (n === 18 && u <= 8) ? 'stand' : 'hit';
    }
    if (kat && ((n === 11 && u <= 10) || (n === 10 && u <= 9) || (n === 9 && u >= 3 && u <= 6))) return 'double';
    return n >= 17 || (n >= 13 && u <= 6) || (n === 12 && u >= 4 && u <= 6) ? 'stand' : 'hit';
  }

  /* Oyuncunun beklemediği tek adım: kart dağıtma, bilgisayarın hamlesi ya da kasanın kartı */
  const bekler = S => S.phase === 'deal' || S.phase === 'dealer' || (S.phase === 'play' && S.turn !== 0 && !S.seats[S.turn].misafir);
  /* Misafir oturur ya da kalkar; ortadaki el sürer, kalkanın yerine bilgisayar bitirir. Dönen değer fişteki değişimdir */
  function misafir(S, p, geldi, fis = 1000) {
    const k = S.seats[p];
    if (geldi) { S.seats[p] = { here: true, hands: k.hands, chips: fis, koy: 0, son: k.hands[0]?.bet ?? 0, net: 0, ins: 0, misafir: true }; return 0; }
    const sira = S.phase === 'ins' && S.sor.includes(p);
    S.seats[p] = { ...otur(), hands: k.hands, bet: k.son ?? 0, left: 0, gidiyor: S.phase === 'bet' || S.phase === 'end' };
    if (!sira) return 0;
    S.sor = S.sor.filter(q => q !== p);
    return S.sor.length ? 0 : bak(S);
  }
  function step(S) {
    if (S.phase === 'play') return act(S, plan(S, 0));
    if (S.phase === 'dealer') {
      /* Batan, çekilen ya da blackjack yapandan başkası kalmadıysa kasa çekmez */
      if (total(S.dealer).n < 17 && S.seats.some(k => k.hands.some(h => !h.fold && total(h.c).n <= 21 && !(k.hands.length === 1 && natural(h.c))))) { S.dealer.push(cek(S)); return 0; }
      return settle(S);
    }
    const s = oynayan(S), i = S.n++ % (s.length + 1);
    (i < s.length ? S.seats[s[i]].hands[0].c : S.dealer).push(cek(S));
    if (S.n < 2 * (s.length + 1)) return 0;
    if (worth(S.dealer[0]) === 11) { S.phase = 'ins'; S.sor = s.filter(q => !q || S.seats[q].misafir); return 0; }
    return bak(S);
  }

  function settle(S) {
    const d = total(S.dealer).n, dn = natural(S.dealer);
    let back = dn ? S.ins * 3 : 0;
    S.net = back - S.ins;
    for (const p of oynayan(S)) {
      const k = S.seats[p];
      let al = 0, koy = 0;
      for (const h of k.hands) {
        const n = total(h.c).n, bj = k.hands.length === 1 && natural(h.c);
        let x;
        if (h.fold) x = .5;
        else if (bj && !dn) { x = 2.5; h.res = 'Blackjack'; }
        else if (n > 21) x = 0;
        else if (dn && !bj) { x = 0; h.res = 'Kaybetti'; }
        else if (d > 21 || n > d) { x = 2; h.res = 'Kazandı'; }
        else if (n === d) { x = 1; h.res = 'Berabere'; }
        else { x = 0; h.res = 'Kaybetti'; }
        h.done = true; al += h.bet * x; koy += h.bet;
      }
      if (k.misafir) { if (dn) al += k.ins * 3; k.chips += al; k.net = al - koy - k.ins; k.koy = k.son <= k.chips ? k.son : 0; }
      else if (p) { k.chips += al; k.gidiyor = --k.left <= 0 || k.chips < EN_AZ; }
      else { back += al; S.net += al - koy; }
    }
    S.phase = 'end'; S.bet = 0; S.turn = 0; S.at = 0;
    return back;
  }
  return { DESTE, EN_AZ, EN_COK, kesme, fresh, total, natural, worth, deal, insure, canDouble, canSplit, canFold, act, plan, bekler, misafir, step, settle };
})();
