/* 101 Okey kuralları ve bilgisayar oyuncular. Ekranla ilgisi yoktur.
   Taş: 0-103 (renk ve sayı çift çift), 104-105 sahte okey. Sıra 0-1-2-3 döner. */
const OkeyKural = (() => {
  const { rnd, shuffle } = Ortak;
  const print = id => ({ c: Math.floor((id >> 1) / 13), n: (id >> 1) % 13 + 1 });
  /* Taşın oyundaki karşılığı; okey ise null */
  function face(id, ok) {
    if (id > 103) return ok;
    const t = print(id);
    return t.c === ok.c && t.n === ok.n ? null : t;
  }
  const worth = (id, ok) => face(id, ok)?.n ?? 101;

  const match = (kat, el = 7) => deal({ kat, el, eller: [], no: 0, starter: rnd(4), total: [0, 0, 0, 0] });
  function deal(old) {
    const d = shuffle([...Array(106).keys()]);
    const ind = d.splice(d.findIndex(x => x < 104), 1)[0], g = print(ind);
    const starter = old.no ? (old.starter + 1) % 4 : old.starter;
    const hands = [0, 1, 2, 3].map(p => d.splice(0, p === starter ? 22 : 21));
    /* Göstergenin eşi kime geldiyse gösterge onundur */
    const es = hands.findIndex(h => h.includes(ind ^ 1));
    return {
      gos: es < 0 ? null : { p: es, id: ind ^ 1 }, kat: old.kat, el: old.el, eller: old.eller, no: old.no + 1, starter, total: old.total, hands, stock: d, ind, ok: { c: g.c, n: g.n % 13 + 1 },
      disc: [[], [], [], []], melds: [], opened: [null, null, null, null], openAt: [-1, -1, -1, -1], minS: 101, minP: 5,
      turn: starter, phase: 'play', must: null, count: 0, pen: [0, 0, 0, 0], gain: null, end: null
    };
  }

  /* Eldeki taşlardan en yüksek toplamlı perleri bulur. must verilirse o taşın kullanılmasına öncelik verir. */
  function solve(ids, ok, must = null) {
    const wild = ids.filter(i => !face(i, ok)).sort((a, b) => (b === must) - (a === must));
    const t = ids.filter(i => face(i, ok)).map(id => ({ id, ...face(id, ok) })).sort((a, b) => a.n - b.n || a.c - b.c || (b.id === must) - (a.id === must));
    const at = [0, 1, 2, 3].map(() => Array.from({ length: 15 }, () => []));
    t.forEach((x, i) => at[x.c][x.n].push(i));
    const memo = new Map();
    const find = (c, n, m) => at[c][n].find(i => m & 1 << i) ?? -1;
    function go(mask, j) {
      if (!mask) return null;
      const key = mask * 3 + j;
      if (memo.has(key)) return memo.get(key);
      const low = 31 - Math.clz32(mask & -mask), x = t[low], rest = mask & ~(1 << low);
      let top = go(rest, j), v = top ? top.v : 0;
      const tryMeld = (m, used, meld, sum) => {
        const next = go(m, j - used);
        const gain = (next ? next.v : 0) + sum * 100 + meld.ids.length
          + (must !== null && meld.ids.some(i => i === must || (i < 0 && must === wild[0])) ? 1e6 : 0);
        if (gain > v) { v = gain; top = { v, meld, next }; }
      };
      const run = (s, n, m, used, list, sum) => {
        if (list.length > 2) tryMeld(m, used, { t: 'run', c: x.c, s, ids: list }, sum);
        if (n > 13 || list.length > 4) return;
        const i = find(x.c, n, m);
        if (i >= 0) run(s, n + 1, m & ~(1 << i), used, [...list, t[i].id], sum + n);
        if (used < j) run(s, n + 1, m, used + 1, [...list, -1], sum + n);
      };
      for (let k = 0; k <= j && x.n - k > 0; k++)
        run(x.n - k, x.n + 1, rest, k, [...Array(k).fill(-1), x.id], (k + 1) * x.n - k * (k + 1) / 2);
      const other = [0, 1, 2, 3].filter(c => c !== x.c).map(c => find(c, x.n, rest)).filter(i => i >= 0);
      for (let b = 0; b < 1 << other.length; b++) {
        const pick = other.filter((_, k) => b & 1 << k);
        let m = rest;
        for (const i of pick) m &= ~(1 << i);
        for (let used = Math.max(0, 2 - pick.length); used <= j && pick.length + 1 + used < 5; used++)
          tryMeld(m, used, { t: 'grp', n: x.n, ids: [x.id, ...pick.map(i => t[i].id), ...Array(used).fill(-1)] }, x.n * (pick.length + 1 + used));
      }
      memo.set(key, top);
      return top;
    }
    const melds = [];
    let sum = 0, w = 0;
    for (let r = go((1 << t.length) - 1, wild.length); r; r = r.next) {
      melds.push({ ...r.meld, ids: r.meld.ids.map(i => i < 0 ? wild[w++] : i) });
    }
    for (const m of melds) sum += value(m);
    return { melds, sum, has: must === null || melds.some(m => m.ids.includes(must)) };
  }
  const value = m => m.t === 'run' ? m.ids.reduce((s, _, i) => s + m.s + i, 0) : m.t === 'grp' ? m.n * m.ids.length : 0;

  /* Yan yana dizilmiş taşlar per mi; okey eksik taşın yerine geçer. İki türlü okunabiliyorsa değerlisi alınır */
  function per(ids, ok) {
    const f = ids.map(i => face(i, ok)), g = f.filter(Boolean), out = [];
    if (ids.length < 3 || !g.length) return null;
    if (ids.length < 5 && g.every(x => x.n === g[0].n) && new Set(g.map(x => x.c)).size === g.length) out.push({ t: 'grp', n: g[0].n, ids });
    for (const ters of [false, true]) {
      const h = ters ? ids.slice().reverse() : ids, x = h.map(id => face(id, ok)), k = x.findIndex(Boolean), c = x[k].c, bas = x[k].n - k;
      if (ids.length > 13 || !x.every((y, i) => !y || (y.c === c && y.n === bas + i))) continue;
      /* 12-13'ün sağındaki okey 14 olamaz, 11 sayılır; 1'in solundaki de sona geçer */
      const s = Math.max(1, Math.min(bas, 14 - ids.length)), son = x.reduce((e, y, i) => y ? i : e, 0), dis = [...h.slice(0, k), ...h.slice(son + 1)], on = x[k].n - s;
      out.push({ t: 'run', c, s, ids: [...dis.slice(0, on), ...h.slice(k, son + 1), ...dis.slice(on)] });
    }
    /* 5-7'nin yanına konan okey aradaki 6 sayılır; artan okey sona, yer yoksa başa geçer */
    const joker = ids.filter(id => !face(id, ok));
    if (joker.length && ids.length < 14 && !out.some(m => m.t === 'run') && g.every(x => x.c === g[0].c)) {
      const gercek = ids.filter(id => face(id, ok)), no = id => face(id, ok).n;
      if (no(gercek[0]) > no(gercek.at(-1))) gercek.reverse();
      const bos = joker.slice(), dizi = [];
      let s = no(gercek[0]), n = s;
      for (const id of gercek) { while (n < no(id) && bos.length) { dizi.push(bos.shift()); n++; } if (n++ !== no(id)) return out[0] ?? null; dizi.push(id); }
      for (const o of bos) if (n <= 13) { dizi.push(o); n++; } else { dizi.unshift(o); s--; }
      out.push({ t: 'run', c: g[0].c, s, ids: dizi });
    }
    return out.sort((a, b) => value(b) - value(a))[0] ?? null;
  }
  /* Istakada oyuncunun kendi dizdiği perler: boşlukla ayrılan her sıra en yüksek toplamı verecek biçimde bölünür */
  function dizili(rack, ok) {
    const melds = [];
    for (let i = 0; i < rack.length;) {
      if (rack[i] === null) { i++; continue; }
      let j = i;
      while (j < rack.length && rack[j] !== null) j++;
      const sira = rack.slice(i, j), en = Array(sira.length + 1).fill(null);
      en[sira.length] = { v: 0, m: [] };
      for (let a = sira.length - 1; a >= 0; a--) {
        en[a] = en[a + 1];
        for (let b = a + 3; b <= sira.length && b - a < 14; b++) {
          const m = per(sira.slice(a, b), ok);
          if (m && en[b].v + value(m) > en[a].v) en[a] = { v: en[b].v + value(m), m: [m, ...en[b].m] };
        }
      }
      melds.push(...en[0].m);
      i = j;
    }
    return { melds, sum: melds.reduce((s, m) => s + value(m), 0) };
  }

  /* Taşı ıstakada to yerine koyar; doluysa en yakın boşluğa kadar olanlar kayar. Taş eski perine değil, yeni konduğu taşlara ait olur:
     arada iki perin ortasında kalırsa eskisinden bir boşlukla ayrılır, bir boşluk öteye bırakılmışsa yanına yapışır. Yeni dizilişi verir */
  function yerlestir(rack, ok, id, to) {
    const from = rack.indexOf(id), satir = rack.length / 3;
    if (from < 0 || to < 0 || from === to) return rack;
    const peri = r => dizili(r, ok).melds.find(m => m.ids.includes(id))?.ids ?? [], toplam = r => dizili(r, ok).sum;
    const eski = peri(rack), hedef = rack[to], r = rack.slice();
    r[from] = null;
    if (r[to] !== null) {
      let gap = -1;
      for (let k = 1; k < r.length && gap < 0; k++) { if (r[to + k] === null) gap = to + k; else if (r[to - k] === null) gap = to - k; }
      r.splice(gap, 1); r.splice(to, 0, null);
    }
    r[to] = id;
    if (hedef !== null && eski.includes(hedef)) return r;
    const uyar = x => { const m = peri(x); return hedef !== null ? m.includes(hedef) : m.some(i => i !== id && !eski.includes(i)); };
    const ayri = x => !peri(x).some(i => i !== id && eski.includes(i));
    if (uyar(r) && ayri(r)) return r;
    /* yer'in önüne v girer; açılan yer iki yandaki en yakın boşluktan gelir */
    const sok = (x, yer, v) => {
      const sag = x.indexOf(null, yer), sol = yer ? x.lastIndexOf(null, yer - 1) : -1, out = [];
      if (sag >= 0) { const y = x.slice(); y.splice(sag, 1); y.splice(yer, 0, v); out.push(y); }
      if (sol >= 0) { const y = x.slice(); y.splice(sol, 1); y.splice(yer - 1, 0, v); out.push(y); }
      return out;
    };
    /* Taşın üstüne bırakıldıysa önü de arkası da denenir; gerekirse öbür perle araya boşluk girer */
    const bos = rack.map(i => i === id ? null : i), aday = hedef === null ? [r] : [...sok(bos, to, id), ...sok(bos, to + 1, id)];
    for (const x of aday.slice()) { const k = x.indexOf(id); aday.push(...sok(x, k, null), ...sok(x, k + 1, null)); }
    if (hedef === null) for (const j of [to - 1, to + 1]) {
      if (j < 0 || j >= r.length || j === from || Math.floor(j / satir) !== Math.floor(to / satir) || r[j] !== null) continue;
      const x = r.slice(); x[to] = null; x[j] = id; aday.push(x);
    }
    return aday.filter(uyar).sort((a, b) => ayri(b) - ayri(a) || toplam(b) - toplam(a))[0] ?? r;
  }

  /* Gösterge hakkı: göstergenin eşi elinde olan oyuncunun o taşı, yalnızca çiftte her taşın eşi yerine geçer. Perle açan kullanamaz */
  const gos = (S, p) => S.gos && S.gos.p === p && S.opened[p] !== 's' && S.hands[p].includes(S.gos.id) ? S.gos.id : null;

  /* Istakada yan yana duran çiftler; g, varsa oyuncunun gösterge taşı */
  function ciftler(rack, ok, g = null) {
    const out = [], es = (x, y) => { const a = face(x, ok), b = face(y, ok); return a && b ? a.c === b.c && a.n === b.n : !!(a || b); };
    for (let i = 0; i + 1 < rack.length; i++) {
      const x = rack[i], y = rack[i + 1], z = rack[i + 2] ?? null;
      if (x === null || y === null) continue;
      /* Gösterge, yanındaki hazır çifti bozmaz */
      if (es(x, y) || (g !== null && (x === g || y === g) && !(x === g && z !== null && es(y, z)))) { out.push({ t: 'pair', ids: [x, y] }); i++; }
    }
    return out;
  }

  function pairs(ids, ok, g = null) {
    const same = new Map(), wild = [], out = [];
    for (const id of ids) {
      const f = face(id, ok);
      if (id === g) continue;
      if (!f) { wild.push(id); continue; }
      const k = f.c * 20 + f.n;
      if (same.has(k)) { out.push({ t: 'pair', ids: [same.get(k), id] }); same.delete(k); } else same.set(k, id);
    }
    /* Önce gösterge harcanır, okey eldekini tamamlar */
    if (g !== null && ids.includes(g)) wild.push(g);
    const single = [...same.values()].sort((a, b) => face(b, ok).n - face(a, ok).n);
    while (wild.length && single.length) out.push({ t: 'pair', ids: [single.shift(), wild.pop()] });
    return out;
  }

  /* Bitmek için son taş atılır; bu yüzden elde en az bir taş kalmalı */
  function trim(melds, hand, must) {
    const n = melds.reduce((s, m) => s + m.ids.length, 0);
    if (n < hand.length) return melds;
    const long = melds.find(m => m.t !== 'pair' && m.ids.length > 3 && m.ids.at(-1) !== must);
    if (long) return melds.map(m => m === long ? { ...m, ids: m.ids.slice(0, -1) } : m);
    const drop = melds.filter(m => !m.ids.includes(must)).sort((a, b) => value(a) - value(b))[0];
    return drop ? melds.filter(m => m !== drop) : [];
  }

  /* Yerdeki okeyin yerine konabilecek taş: okeyin perdeki yeri, uymuyorsa -1.
     Aynı sayılı perde okeyin rengi ancak dört taş tamamsa bellidir; üçlüde iki renk birden eksik olduğundan okey alınmaz */
  function okeyYeri(m, id, ok) {
    const f = face(id, ok), j = m.ids.findIndex(i => !face(i, ok));
    if (!f || j < 0) return -1;
    if (m.t === 'run') { const k = f.n - m.s; return f.c === m.c && k >= 0 && k < m.ids.length && !face(m.ids[k], ok) ? k : -1; }
    const g = m.ids.map(i => face(i, ok)).filter(Boolean);
    if (g.length !== m.ids.length - 1) return -1;
    if (m.t === 'pair') return g[0].c === f.c && g[0].n === f.n ? j : -1;
    return m.ids.length === 4 && f.n === m.n && !g.some(x => x.c === f.c) ? j : -1;
  }
  /* Taş bu pere eklenebilir ya da oradaki okeyin yerine geçebilir */
  function canAdd(m, id, ok) {
    if (okeyYeri(m, id, ok) >= 0) return true;
    if (m.t === 'pair') return false;
    const f = face(id, ok);
    if (m.t === 'grp') return m.ids.length < 4 && (!f || (f.n === m.n && !m.ids.some(i => face(i, ok)?.c === f.c)));
    const last = m.s + m.ids.length - 1;
    return f ? f.c === m.c && (f.n === m.s - 1 || f.n === last + 1) : last < 13 || m.s > 1;
  }
  const spot = (S, id) => { const i = S.melds.findIndex(m => okeyYeri(m, id, S.ok) >= 0); return i >= 0 ? i : S.melds.findIndex(m => canAdd(m, id, S.ok)); };
  const live = (S, id) => face(id, S.ok) !== null && spot(S, id) >= 0;

  const need = S => ({ s: S.kat ? S.minS : 101, p: S.kat ? S.minP : 5 });

  /* Oyuncunun şimdi yere indirebileceği perler: {kind, melds, sum} ya da null.
     elle: {per, cift}, oyuncunun ıstakada dizdikleri; verilirse yalnızca onlar sayılır */
  function offer(S, p, prefer = 's', elle = null) {
    const h = S.hands[p], n = need(S), must = S.turn === p ? S.must : null;
    const series = () => seri(elle ? elle.per : solve(h, S.ok, must).melds);
    const seri = liste => {
      const melds = trim(liste, h, must), sum = melds.reduce((a, m) => a + value(m), 0);
      if (!melds.length || (must !== null && !melds.some(m => m.ids.includes(must)))) return null;
      return S.opened[p] === 's' || sum >= n.s ? { kind: 's', melds, sum } : null;
    };
    const twos = () => {
      const melds = trim(elle ? elle.cift : pairs(h, S.ok, gos(S, p)), h, must);
      if (!melds.length || (must !== null && !melds.some(m => m.ids.includes(must)))) return null;
      return S.opened[p] || melds.length >= n.p ? { kind: 'p', melds, sum: melds.length } : null;
    };
    /* Seriyle açan, masada çift açan varsa çift de indirebilir */
    if (S.opened[p]) return S.opened[p] === 'p' ? twos() : series() || (S.opened.includes('p') ? twos() : null);
    return prefer === 'p' ? twos() || series() : series() || twos();
  }

  function draw(S) {
    const id = S.stock.pop();
    S.hands[S.turn].push(id); S.phase = 'play';
    return id;
  }
  const left = p => (p + 3) % 4;
  /* Yerden alınan taş o elde kullanılmak zorunda */
  function canTake(S) {
    const p = S.turn, id = S.disc[left(p)].at(-1);
    if (S.phase !== 'draw' || id === undefined) return false;
    if (S.opened[p] && spot(S, id) >= 0) return true;
    const T = { ...S, hands: S.hands.map((h, q) => q === p ? [...h, id] : h), must: id };
    return !!offer(T, p);
  }
  function take(S) {
    const id = S.disc[left(S.turn)].pop();
    S.hands[S.turn].push(id); S.must = id; S.phase = 'play';
    return id;
  }
  function giveBack(S) {
    S.hands[S.turn] = S.hands[S.turn].filter(i => i !== S.must);
    S.disc[left(S.turn)].push(S.must); S.must = null; S.phase = 'draw';
  }
  function lay(S, o) {
    const p = S.turn, used = new Set(o.melds.flatMap(m => m.ids));
    S.hands[p] = S.hands[p].filter(i => !used.has(i));
    if (used.has(S.must)) S.must = null;
    S.melds.push(...o.melds.map(m => ({ ...m, by: p })));
    if (!S.opened[p]) {
      S.opened[p] = o.kind; S.openAt[p] = S.count;
      if (o.kind === 's') S.minS = o.sum + 1; else S.minP = o.sum + 1;
      if (S.opened.every(x => x === 'p')) finish(S, -1, false, true);
    }
  }
  function add(S, id, to = spot(S, id), basa = false) {
    const i = to, p = S.turn;
    if (i < 0 || !canAdd(S.melds[i], id, S.ok)) return false;
    /* Asıl taş okeyin yerine geçer, okey ele gelir */
    const yer = okeyYeri(S.melds[i], id, S.ok);
    if (yer >= 0) {
      const okey = S.melds[i].ids[yer];
      S.melds[i] = { ...S.melds[i], ids: S.melds[i].ids.map((x, k) => k === yer ? id : x) };
      S.hands[p] = S.hands[p].map(x => x === id ? okey : x);
      if (S.must === id) S.must = null;
      return { okey };
    }
    if (S.hands[p].length < 2) return false;
    const m = S.melds[i], f = face(id, S.ok), ids = m.ids.slice();
    let s = m.s;
    if (m.t === 'run' && (f ? f.n === m.s - 1 : m.s + ids.length > 13 || (basa && m.s > 1))) { ids.unshift(id); s--; } else ids.push(id);
    S.melds[i] = { ...m, ids, s };
    S.hands[p] = S.hands[p].filter(x => x !== id);
    if (S.must === id) S.must = null;
    return true;
  }
  function discard(S, id) {
    const p = S.turn, okey = face(id, S.ok) === null;
    S.hands[p] = S.hands[p].filter(x => x !== id);
    const fine = S.hands[p].length > 0 && (okey || live(S, id));
    S.disc[p].push(id);
    if (!S.hands[p].length) return finish(S, p, okey, false);
    if (fine) S.pen[p] += 101;
    S.turn = (p + 1) % 4; S.count++; S.phase = 'draw';
    if (!S.stock.length) finish(S, -1, false, false);
    return fine;
  }
  function finish(S, p, okey, cancel) {
    const pair = p >= 0 && S.opened[p] === 'p';
    const hand = p >= 0 && S.openAt[p] === S.count && S.opened.every((o, q) => q === p || !o);
    const k = (okey ? 2 : 1) * (pair ? 2 : 1) * (hand ? 2 : 1);
    S.phase = 'end'; S.end = { p, okey, pair, hand, cancel };
    S.gain = S.hands.map((h, q) => cancel ? 0 : S.pen[q] + (q === p ? -101 * k
      : k * (S.opened[q] ? h.reduce((s, i) => s + worth(i, S.ok), 0) * (S.opened[q] === 'p' ? 2 : 1) : 202)));
    S.total = S.total.map((x, q) => x + S.gain[q]);
    S.eller = [...S.eller, S.gain];
    return false;
  }

  /* Bilgisayarın atacağı taş: işe en az yarayan, mümkünse işlek olmayan */
  function aiDiscard(S) {
    const p = S.turn, h = S.hands[p], f = i => face(i, S.ok);
    if (h.length === 1) return h[0];
    const two = pairs(h, S.ok, gos(S, p)), forPairs = S.opened[p] === 'p' || (!S.opened[p] && two.length >= need(S).p - 1);
    const kept = new Set((forPairs ? two : solve(h, S.ok).melds).flatMap(m => m.ids));
    const next = S.opened[(p + 1) % 4];
    const score = i => {
      const a = f(i);
      if (!a) return 1e4;
      let v = (kept.has(i) ? 60 : 0) + (live(S, i) ? 900 : 0);
      if (S.opened[p]) v -= a.n * 2;
      else for (const o of h) {
        const b = f(o);
        if (o === i || !b) continue;
        if (b.n === a.n && b.c !== a.c) v += 5;
        if (b.c === a.c) { const d = Math.abs(a.n - b.n); v += d === 1 ? 7 : d === 2 ? 4 : d === 0 && forPairs ? 40 : 0; }
      }
      return v + (S.opened[p] ? 0 : a.n * (next ? .1 : .35));
    };
    return h.map(i => [score(i), i]).sort((a, b) => a[0] - b[0])[0][1];
  }

  /* Bilgisayarın sırası; her adımda ne yaptığını söyler */
  function* ai(S) {
    const p = S.turn;
    if (S.phase === 'draw') {
      if (canTake(S)) yield { a: 'take', id: take(S) };
      else { draw(S); yield { a: 'draw' }; }
    }
    if (S.must !== null && S.opened[p] && spot(S, S.must) >= 0) { const id = S.must, r = add(S, id); yield { a: r.okey === undefined ? 'add' : 'okey', id }; }
    /* Yerden alınan okey yeni per çıkarabilir; yapacak iş kalmayana kadar sürer */
    for (let more = true; more;) {
      more = false;
      const o = offer(S, p);
      if (o) { const first = !S.opened[p]; more = true; lay(S, o); yield { a: first ? 'open' : 'lay', o }; if (S.phase === 'end') return; }
      if (S.opened[p]) {
        for (const id of S.hands[p]) {
          if (S.hands[p].length > 1 && live(S, id)) {
            const r = add(S, id); more = true; yield { a: r.okey === undefined ? 'add' : 'okey', id }; break;
          }
        }
      }
    }
    const id = aiDiscard(S), fine = discard(S, id);
    yield { a: 'discard', id, fine };
  }
  return { print, face, worth, match, deal, solve, per, dizili, yerlestir, ciftler, pairs, gos, value, need, offer, canAdd, okeyYeri, spot, live, draw, canTake, take, giveBack, lay, add, discard, ai, left };
})();
