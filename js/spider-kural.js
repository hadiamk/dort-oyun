/* Spider soliter kuralları. Ekranla ilgisi yoktur. 104 kart: güç c%13, seri dağıtımdaki seri sayısına göre.
   Yerler: 'd' deste (beş kez onar kart), 'b' tamamlanan diziler, 's0'-'s9' sütunlar. */
const SpiderKural = (() => {
  const say = c => (c % 13 + 1) % 13 + 1;
  const SUTUN = Array.from({ length: 10 }, (_, i) => 's' + i), YERLER = ['d', 'b', ...SUTUN];
  /* Kartın yüzü: 0-51 */
  const yuz = (S, c) => Math.floor(c / 13) % S.renk * 13 + c % 13;
  const seri = (S, c) => Math.floor(c / 13) % S.renk;

  function dagit(renk) {
    const d = Ortak.shuffle([...Array(104).keys()]);
    const s = SUTUN.map((_, i) => { const n = i < 4 ? 6 : 5; return { k: d.splice(0, n), kapali: n - 1 }; });
    return { renk, d, b: [], s, hamle: 0 };
  }
  const dizi = (S, yer) => yer === 'd' ? S.d : yer === 'b' ? S.b : S.s[yer[1]].k;
  const bitti = S => S.b.length === 104;
  /* Aynı seriden, birer birer azalan: b, a'nın üstünde */
  const bagli = (S, a, b) => say(a) === say(b) + 1 && seri(S, a) === seri(S, b);
  function alinir(S, yer, i) {
    if (yer[0] !== 's') return false;
    const { k, kapali } = S.s[yer[1]];
    if (i < kapali || i >= k.length) return false;
    for (let j = i + 1; j < k.length; j++) if (!bagli(S, k[j - 1], k[j])) return false;
    return true;
  }
  function olur(S, bas, i, son) {
    if (bas === son || son[0] !== 's' || !alinir(S, bas, i)) return false;
    const ust = dizi(S, son).at(-1);
    return ust === undefined || say(ust) === say(dizi(S, bas)[i]) + 1;
  }
  const ac_ = t => { if (t.kapali && t.kapali === t.k.length) t.kapali--; };
  /* Papazdan asa tamamlanan aynı seri masadan kalkar */
  function kaldir(S) {
    for (const [i, t] of S.s.entries()) {
      const j = t.k.length - 13;
      if (j >= t.kapali && say(t.k[j]) === 13 && alinir(S, 's' + i, j)) { S.b.push(...t.k.splice(j).reverse()); ac_(t); }
    }
  }
  function tasi(S, bas, i, son) {
    if (!olur(S, bas, i, son)) return false;
    const t = S.s[bas[1]];
    dizi(S, son).push(...t.k.splice(i));
    ac_(t); kaldir(S); S.hamle++;
    return true;
  }
  const bosVar = S => S.s.some(t => !t.k.length);
  /* Her sütuna bir kart açar; boş sütun varken açılmaz */
  function ac(S) {
    if (!S.d.length || bosVar(S)) return false;
    for (const t of S.s) t.k.push(S.d.pop());
    kaldir(S); S.hamle++;
    return true;
  }
  /* Dokunulan kart: önce aynı seri, sonra başka seri, en son boş sütun */
  const puan = (S, c, y) => { const u = dizi(S, y).at(-1); return u === undefined ? 0 : seri(S, u) === seri(S, c) ? 2 : 1; };
  function hedef(S, bas, i) {
    const c = dizi(S, bas)[i];
    return SUTUN.filter(y => olur(S, bas, i, y)).sort((a, b) => puan(S, c, b) - puan(S, c, a) || dizi(S, b).length - dizi(S, a).length)[0] ?? null;
  }
  /* İşe yarayan hamle: aynı seriyi birleştiren, sonra başka bir kartın üstüne taşıyıp altını açan */
  function ipucu(S) {
    let iyi = null, en = 0;
    for (const y of SUTUN) {
      const { k, kapali } = S.s[y[1]];
      let i = k.length - 1;
      while (i > 0 && alinir(S, y, i - 1)) i--;
      if (i < 0) continue;
      const son = hedef(S, y, i);
      if (!son) continue;
      const p = puan(S, k[i], son), acar = i === kapali, zaten = i > kapali && say(k[i - 1]) === say(k[i]) + 1;
      const v = p === 2 ? 8 + (acar ? 3 : 0) : p === 1 && !zaten ? 4 + (acar ? 3 : 0) : p === 0 && acar && kapali ? 3 : p === 0 && i > kapali && !zaten ? 1 : 0;
      if (v > en) { en = v; iyi = { bas: y, i, son }; }
    }
    if (iyi) return iyi;
    if (S.d.length && !bosVar(S)) return { ac: true };
    /* Deste açılabilsin diye boş sütuna kart koymak */
    const dolu = S.d.length && SUTUN.find(y => dizi(S, y).length > 1);
    return dolu ? { bas: dolu, i: dizi(S, dolu).length - 1, son: SUTUN.find(y => !dizi(S, y).length) } : null;
  }
  return { say, seri, yuz, dagit, dizi, bitti, alinir, olur, tasi, ac, bosVar, hedef, ipucu, toplanir: () => false, topla: () => false, SUTUN, YERLER };
})();
