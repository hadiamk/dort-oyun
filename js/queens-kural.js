/* Queens: n x n tahta, n renk. Her satırda, her sütunda ve her renkte tam bir vezir olur; iki vezir çaprazdan da değemez.
   Yalnız bitişik çapraz yasaktır, satrançtaki gibi uzaktan çapraz serbesttir. Tahta renk[kutu], çözüm sol[satır] = sütun.
   Yalnızca mantıkla, tahminsiz çözülen tahtalar seçilir; böyle çözülen tahtanın çözümü de tektir. */
const QueensKural = (() => {
  /* Üretici milyonlarca sayı ister; burada kumar olmadığından hızlı rastgelelik yeter */
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* zor: gereken en ileri adım. 0 tek kalan yer, 1 bir grubun bütün yerlerini kapatan kutu, 2 ikili grup, 3 üçlü ya da daha büyük grup */
  const LEVELS = { kolay: { name: 'Kolay', n: 7, en: [0, 1] }, orta: { name: 'Orta', n: 8, en: [2, 2] }, zor: { name: 'Zor', n: 9, en: [3, 3] } };
  const boy = renk => Math.sqrt(renk.length);
  const gorur = (renk, n, a, b) => {
    if (a === b) return false;
    if (renk[a] === renk[b]) return true;
    const c = a % n, d = b % n, r = (a - c) / n, s = (b - d) / n;
    return r === s || c === d || (Math.abs(r - s) === 1 && Math.abs(c - d) === 1);
  };
  const gruplar = renk => {
    const n = boy(renk), k = [...Array(n).keys()], hep = [...renk.keys()];
    return [k.map(i => hep.filter(c => Math.floor(c / n) === i)), k.map(i => hep.filter(c => c % n === i)), k.map(i => hep.filter(c => renk[c] === i))];
  };

  /* Verilen vezirlerden başlayıp en kolay adımı arar. {zor, puan: ileri adımların toplam ağırlığı, sira: bulunan vezirler sırayla, bitti}; ilk: ilk vezirde durur */
  function coz(renk, vezir = [], ilk = false) {
    const n = boy(renk), tur = gruplar(renk), acik = renk.map(() => true), var_ = new Set(), sira = [];
    let zor = 0, puan = 0;
    const koy = c => { var_.add(c); acik[c] = false; for (let p = 0; p < acik.length; p++) if (acik[p] && gorur(renk, n, c, p)) acik[p] = false; };
    vezir.forEach(koy);
    const kalan = () => tur.map(l => l.map(u => u.some(c => var_.has(c)) ? null : u.filter(c => acik[c])));
    for (;;) {
      if (var_.size === n) return { zor, puan, sira, bitti: true };
      const k = kalan(), dolu = k.flat().filter(Boolean);
      if (dolu.some(u => !u.length)) return { zor, puan, sira, bitti: false };
      const tek = dolu.find(u => u.length === 1);
      if (tek) { koy(tek[0]); sira.push(tek[0]); if (ilk) return { zor, puan, sira, bitti: false }; continue; }
      /* gorur(c, c) yanlıştır, kutu kendi grubunu kapatmış sayılmaz */
      const sil = [], kisa = dolu.filter(u => u.length < 9);
      for (let c = 0; c < acik.length; c++) if (acik[c] && kisa.some(u => u.every(x => gorur(renk, n, c, x)))) sil.push(c);
      if (sil.length) { for (const c of sil) acik[c] = false; zor = Math.max(zor, 1); puan++; continue; }
      const g = altGrup(renk, k, acik, n);
      if (!g) return { zor, puan, sira, bitti: false };
      for (const c of g.sil) acik[c] = false;
      zor = Math.max(zor, g.k > 2 ? 3 : 2); puan += g.k > 2 ? 20 : 5;
    }
  }
  /* k grup (renk, satır, sütun) başka türden k gruba sığıyorsa oradaki öbür kutular kapanır */
  function altGrup(renk, kalan, acik, n) {
    const no = [c => Math.floor(c / n), c => c % n, c => renk[c]];
    for (let k = 2; k < n - 1; k++) for (const [a, b] of [[2, 0], [2, 1], [0, 2], [1, 2], [0, 1], [1, 0]]) {
      const l = kalan[a].map((u, i) => u && { i, u, m: u.reduce((m, c) => m | 1 << no[b](c), 0) }).filter(Boolean);
      let bul = null;
      const sec = (from, set, m) => {
        if (bul || bit(m) > k) return;
        if (set.length === k) {
          const ic = new Set(set.flatMap(x => x.u)), sil = [...acik.keys()].filter(c => acik[c] && !ic.has(c) && m & 1 << no[b](c));
          if (sil.length) bul = { k, sil };
          return;
        }
        for (let i = from; i < l.length; i++) sec(i + 1, [...set, l[i]], m | l[i].m);
      };
      sec(0, [], 0);
      if (bul) return bul;
    }
    return null;
  }
  const bit = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };

  /* Başka bir çözüm varsa onu, yoksa null */
  function baska(renk, sol) {
    const n = sol.length, q = [];
    let sutun = 0, rk = 0;
    const git = r => {
      if (r === n) return q.some((c, i) => c !== sol[i]);
      for (const c of shuffle([...Array(n).keys()])) {
        const k = renk[r * n + c];
        if (sutun & 1 << c || rk & 1 << k || (r && Math.abs(q[r - 1] - c) < 2)) continue;
        q[r] = c; sutun |= 1 << c; rk |= 1 << k;
        if (git(r + 1)) return true;
        q.length = r; sutun &= ~(1 << c); rk &= ~(1 << k);
      }
      return false;
    };
    return git(0) ? q : null;
  }
  const komsu = (c, n) => { const l = []; if (c >= n) l.push(c - n); if (c < n * n - n) l.push(c + n); if (c % n) l.push(c - 1); if (c % n < n - 1) l.push(c + 1); return l; };
  /* Renk, c kutusu çıkınca da tek parça kalıyor mu */
  function bagli(renk, c, n) {
    const l = [...renk.keys()].filter(x => x !== c && renk[x] === renk[c]), gor = new Set([l[0]]), is = [l[0]];
    while (is.length) for (const y of komsu(is.pop(), n)) if (y !== c && renk[y] === renk[c] && !gor.has(y)) { gor.add(y); is.push(y); }
    return l.length > 0 && gor.size === l.length;
  }
  /* Önce vezirler dizilir, renkler onların çevresinde büyür. Başka çözüm çıktıkça onun bir veziri komşu renge geçirilip o çözüm bozulur */
  function dene(n) {
    let sol;
    do sol = shuffle([...Array(n).keys()]); while (sol.some((c, i) => i && Math.abs(c - sol[i - 1]) < 2));
    const renk = Array(n * n).fill(-1), agir = sol.map(() => .15 + Math.random() ** 2);
    sol.forEach((c, r) => { renk[r * n + c] = r; });
    for (let bos = n * n - n; bos;) {
      const l = [];
      renk.forEach((k, c) => { if (k < 0) for (const y of komsu(c, n)) if (renk[y] >= 0) l.push([c, renk[y]]); });
      let t = Math.random() * l.reduce((a, x) => a + agir[x[1]], 0);
      const x = l.find(x => (t -= agir[x[1]]) <= 0) ?? l[0];
      renk[x[0]] = x[1]; bos--;
    }
    for (let i = 0; i < 60; i++) {
      const q = baska(renk, sol);
      if (!q) return { renk, sol };
      const aday = [];
      q.forEach((c, r) => { const x = r * n + c; if (c !== sol[r] && bagli(renk, x, n)) for (const y of komsu(x, n)) if (renk[y] !== renk[x]) aday.push([x, renk[y]]); });
      if (!aday.length) return null;
      const [x, k] = aday[rnd(aday.length)];
      renk[x] = k;
    }
    return null;
  }
  /* Çözülen tahtada sınırdaki kutular komşu renge geçirilerek adım adım istenen zorluğa çıkılır */
  function make(level) {
    const { n, en } = LEVELS[level];
    for (;;) {
      const t = dene(n);
      let c = t && coz(t.renk);
      if (!c?.bitti || c.zor > en[1]) continue;
      const { renk, sol } = t, tekli = () => renk.some(k => renk.indexOf(k) === renk.lastIndexOf(k));
      for (let i = 0; i < 250 && (c.zor < en[0] || (level === 'zor' && tekli())); i++) {
        const x = rnd(n * n), k = renk[x], y = shuffle(komsu(x, n)).find(y => renk[y] !== k);
        if (sol[Math.floor(x / n)] === x % n || y === undefined || !bagli(renk, x, n)) continue;
        renk[x] = renk[y];
        const d = coz(renk);
        if (d.bitti && d.zor <= en[1] && d.puan >= c.puan) c = d; else renk[x] = k;
      }
      if (c.zor < en[0] || (level === 'zor' && tekli())) continue;
      /* Yan yana renkler her tahtada başka olsun diye karılır */
      const boya = shuffle([...Array(n).keys()]);
      return { renk: renk.map(k => boya[k]), sol, zor: c.zor };
    }
  }

  /* İşaret: 0 boş, 1 çarpı, 2 vezir. Kurala uymayan vezirler */
  const cakisan = (renk, m) => { const n = boy(renk), v = [...m.keys()].filter(c => m[c] === 2); return new Set(v.filter(a => v.some(b => gorur(renk, n, a, b)))); };
  const bitti = (sol, m) => { const n = sol.length; return m.every((x, c) => (x === 2) === (sol[Math.floor(c / n)] === c % n)); };
  /* Yanlış işaret varsa o, yoksa mantıkla sıradaki vezir: {c, yanlis} */
  function ipucu(renk, sol, m) {
    const n = sol.length, dogru = c => sol[Math.floor(c / n)] === c % n;
    const y = m.findIndex((x, c) => x === 2 && !dogru(c));
    if (y >= 0) return { c: y, yanlis: 'vezir' };
    const v = [...m.keys()].filter(c => m[c] === 2), c = coz(renk, v, true).sira[0] ?? sol.map((k, r) => r * n + k).find(x => m[x] !== 2);
    const x = m.findIndex((x, c) => x === 1 && dogru(c));
    return x >= 0 ? { c: x, yanlis: 'carpi' } : { c };
  }
  return { LEVELS, make, ipucu, cakisan, bitti, baska, bagli, boy, gorur, gruplar, coz };
})();
