/* Soliter (Klondike) kuralları. Ekranla ilgisi yoktur.
   Yerler: 'd' kapalı deste, 'a' açılan kartlar, 'h0'-'h3' toplama haneleri (seri sırasıyla), 's0'-'s6' sütunlar. */
const SoliterKural = (() => {
  /* Kart.rank ikiliyi 0 sayar; burada as 1, papaz 13 */
  const say = c => (c % 13 + 1) % 13 + 1, seri = c => Math.floor(c / 13), renk = c => seri(c) % 2;

  function karistir(cek) {
    const d = Ortak.shuffle([...Array(52).keys()]);
    const s = Array.from({ length: 7 }, (_, i) => ({ k: d.splice(0, i + 1), kapali: i }));
    return { cek, d, a: [], h: [[], [], [], []], s, hamle: 0 };
  }
  const dizi = (S, yer) => yer === 'd' ? S.d : yer === 'a' ? S.a : yer[0] === 'h' ? S.h[yer[1]] : S.s[yer[1]].k;
  const bitti = S => S.h.every(h => h.length === 13);

  /* c, yer'in üstüne konabilir mi; adet: birlikte taşınan kart sayısı */
  function uyar(S, c, yer, adet = 1) {
    const ust = dizi(S, yer).at(-1);
    if (yer[0] === 'h') return adet === 1 && +yer[1] === seri(c) && say(c) === dizi(S, yer).length + 1;
    if (yer[0] !== 's') return false;
    return ust === undefined ? say(c) === 13 : renk(ust) !== renk(c) && say(ust) === say(c) + 1;
  }
  /* yer'de i. karttan başlayarak alınabilir mi: sütunda açık olanlar, öbür yerlerde yalnızca üstteki */
  const alinir = (S, yer, i) => {
    const n = dizi(S, yer).length;
    return yer !== 'd' && i >= 0 && i < n && (yer[0] === 's' ? i >= S.s[yer[1]].kapali : i === n - 1);
  };
  const olur = (S, bas, i, son) => bas !== son && alinir(S, bas, i) && uyar(S, dizi(S, bas)[i], son, dizi(S, bas).length - i);
  function tasi(S, bas, i, son) {
    if (!olur(S, bas, i, son)) return false;
    dizi(S, son).push(...dizi(S, bas).splice(i));
    if (bas[0] === 's') { const t = S.s[bas[1]]; if (t.kapali && t.kapali === t.k.length) t.kapali--; }
    S.hamle++;
    return true;
  }
  /* Desteden kart açar; deste bitince açılanlar ters çevrilip yeniden deste olur */
  function ac(S) {
    if (S.d.length) for (let n = Math.min(S.cek, S.d.length); n; n--) S.a.push(S.d.pop());
    else if (S.a.length) S.d = S.a.splice(0).reverse();
    else return false;
    S.hamle++;
    return true;
  }

  const HANE = ['h0', 'h1', 'h2', 'h3'], SUTUN = ['s0', 's1', 's2', 's3', 's4', 's5', 's6'], YERLER = ['d', 'a', ...HANE, ...SUTUN];
  /* Dokunulan kartın gideceği en iyi yer: önce hane, sonra dolu sütun, sonra boş sütun */
  const hedef = (S, bas, i) => [...HANE, ...SUTUN.filter(y => dizi(S, y).length), ...SUTUN.filter(y => !dizi(S, y).length)].find(y => olur(S, bas, i, y)) ?? null;

  /* İşe yarayan bir hamle: {bas, i, son} ya da desteden açmak için {ac: true}; yoksa null */
  function ipucu(S) {
    const ust = yer => dizi(S, yer).length - 1;
    for (const y of ['a', ...SUTUN]) { const son = HANE.find(h => olur(S, y, ust(y), h)); if (son) return { bas: y, i: ust(y), son }; }
    for (const y of SUTUN) {
      const t = S.s[y[1]], i = t.kapali;
      if (!t.k.length) continue;
      /* Sütunun tamamını taşımak ya kapalı kart açmalı ya da bekleyen papaza yer boşaltmalı */
      const papaz = SUTUN.some(z => z !== y && S.s[z[1]].kapali && say(S.s[z[1]].k[S.s[z[1]].kapali]) === 13) || [...S.a, ...S.d].some(c => say(c) === 13);
      const son = (i || papaz && say(t.k[0]) < 13) && SUTUN.find(z => olur(S, y, i, z));
      if (son) return { bas: y, i, son };
      /* Dizinin bir kısmını almak, altındaki kartı haneye gönderebiliyorsa işe yarar */
      for (let k = i + 1; k < t.k.length; k++) {
        const z = HANE.some(h => uyar(S, t.k[k - 1], h)) && SUTUN.find(q => olur(S, y, k, q));
        if (z) return { bas: y, i: k, son: z };
      }
    }
    const iyi = T => T.a.length && [...HANE, ...SUTUN].find(y => olur(T, 'a', T.a.length - 1, y));
    if (iyi(S)) return { bas: 'a', i: ust('a'), son: iyi(S) };
    /* Desteyi baştan sona çevirince işe yarar kart çıkıyor mu */
    const T = structuredClone(S);
    for (let n = 0; n < 60 && ac(T); n++) if (iyi(T)) return { ac: true };
    return null;
  }

  /* Kapalı kart kalmadıysa gerisi kendiliğinden toplanabilir */
  const toplanir = S => !bitti(S) && S.s.every(t => !t.kapali) && (S.cek === 1 || S.d.length + S.a.length < 2);
  /* Toplamanın bir adımı */
  function topla(S) {
    for (const y of ['a', ...SUTUN]) for (const h of HANE) if (tasi(S, y, dizi(S, y).length - 1, h)) return true;
    return ac(S);
  }
  /* İpucunu izleyen oyuncu bu dağıtımı sonuna kadar bitirebiliyor mu */
  function cozulur(ilk) {
    const S = structuredClone(ilk);
    for (let n = 0; n < 500 && !toplanir(S); n++) {
      const h = ipucu(S);
      if (!h) return false;
      if (h.ac) ac(S); else tasi(S, h.bas, h.i, h.son);
    }
    return toplanir(S);
  }
  /* Kartlar rastgele karılır, çözülemeyen dağıtım atılıp yeniden karılır. Üçlüde yaklaşık 13 dağıtımdan biri uyar */
  function dagit(cek) {
    let S = karistir(cek);
    for (let n = 0; n < 600 && !cozulur(S); n++) S = karistir(cek);
    return S;
  }
  return { say, seri, renk, dagit, cozulur, dizi, bitti, uyar, alinir, olur, tasi, ac, hedef, ipucu, toplanir, topla, HANE, SUTUN, YERLER };
})();
