/* Tavla ekranı. Sen beyaz, bilgisayar siyah. */
const Tavla = (() => {
  const K = TavlaKural, KEY = 'dort-oyun.tavla', GOAL = 5;
  const TRAY = 36, COL = 29, EDGE = 8, BAR = 26, W = 390, D = 28;
  const NAMES = { 11: 'Hepyek', 22: 'Dubara', 33: 'Düse', 44: 'Dörtcihar', 55: 'Dübeş', 66: 'Düşeş', 65: 'Şeşbeş' };
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let root, tool, count, info = false, S, saved = null, H = 430, u = 1, run = 0, pick = 0, moves = [], targets = new Map(), men = [], busy = false, setup = false;

  const fresh = level => ({ gecmis: [], me: K.start(), op: K.start(), turn: 0, phase: 'first', dice: [], by: 0, left: [], undo: [], score: [0, 0], stat: [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], level, msg: 'Zarı büyük atan başlar', won: null, kat: 1, sahip: -1 });

  function save() {
    if (Oda.misafir) return;
    saved = JSON.stringify(S);
    try { localStorage.setItem(KEY, saved); } catch {}
  }
  function load() {
    try { saved = localStorage.getItem(KEY) ?? saved; } catch {}
    try {
      const d = JSON.parse(saved);
      const ok = a => Array.isArray(a) && a.length === 26 && a.every(n => n >= 0) && a.reduce((x, y) => x + y) === 15;
      if (d && ok(d.me) && ok(d.op) && Array.isArray(d.left) && Array.isArray(d.dice) && Array.isArray(d.undo) && Array.isArray(d.score)) {
        d.stat ??= fresh().stat; d.kat ??= 1; d.sahip ??= -1;
        return d;
      }
    } catch {}
    return null;
  }

  function die() {
    const b = new Uint8Array(1);
    do crypto.getRandomValues(b); while (b[0] > 251);
    return b[0] % 6 + 1;
  }
  const rollName = d => {
    const [a, b] = [Math.max(...d), Math.min(...d)];
    return NAMES[a * 10 + b] || `${a}-${b}`;
  };

  /* Yerler: q benim hane numaram, 1 sağ altta, 24 sağ üstte */
  const column = q => q <= 12 ? 12 - q : q - 13;
  const colX = c => EDGE + c * COL + (c > 5 ? BAR : 0) + COL / 2;
  function place(side, p, k, n) {
    if (p === 0) return [W - 14 - k * 9, side ? TRAY / 2 : TRAY + H + TRAY / 2, .78];
    const mid = TRAY + H / 2;
    if (p === 25) return [W / 2, side ? mid - 38 - k * 20 : mid + 38 + k * 20, 1];
    const q = side ? 25 - p : p;
    const room = H / 2 - EDGE - 22 - D, gap = n > 1 ? Math.min(D, room / (n - 1)) : 0;
    const off = EDGE + D / 2 + 1 + k * gap;
    return [colX(column(q)), q > 12 ? TRAY + off : TRAY + H - off, 1];
  }
  const put = (el, [x, y, s]) => { el.style.transform = `translate(${(x - D / 2) * u}px,${(y - D / 2) * u}px) scale(${s})`; };

  function board() {
    const y0 = TRAY, y1 = TRAY + H, tip = Math.min(H / 2 - 30, 175);
    let s = `<defs>${[['koyu', 'ahsap'], ['acik', 'acik-ahsap']].map(([id, f]) => `<pattern id="${id}" width="190" height="190" patternUnits="userSpaceOnUse"><image width="190" height="190" preserveAspectRatio="none" href="resim/${f}.webp"/></pattern>`).join('')}</defs><path fill="url(#koyu)" d="M0 ${y0}h${W}v${H}H0z"/><path fill="#fff3" d="M0 ${y0}h${W}v1.500H0z"/><path fill="#1c0a03" d="M6 ${y0 + 6}h${W - 12}v${H - 12}H6z"/>`;
    for (const x of [EDGE, EDGE + 6 * COL + BAR]) s += `<path fill="url(#acik)" d="M${x} ${y0 + 8}h${6 * COL}v${H - 16}h-${6 * COL}z"/>`;
    for (let c = 0; c < 12; c++) {
      const x = colX(c) - COL / 2;
      s += `<path fill="${c % 2 ? '#fbeccbe6' : '#7a1a12ee'}" d="M${x} ${y0 + 8}h${COL}l${-COL / 2} ${tip}z"/><path fill="${c % 2 ? '#7a1a12ee' : '#fbeccbe6'}" d="M${x} ${y1 - 8}h${COL}l${-COL / 2} ${-tip}z"/>`;
    }
    const bx = EDGE + 6 * COL;
    s += `<path fill="url(#koyu)" d="M${bx} ${y0}h${BAR}v${H}h-${BAR}z"/><path fill="#3b1a0a" d="M${W / 2 - .75} ${y0}h1.500v${H}h-1.500z"/>`;
    for (const y of [y0 + H * .2, y0 + H * .8]) s += `<rect x="${bx + 7}" y="${y - 13}" width="12" height="26" rx="2" fill="#d9a93a"/><path stroke="#7d5c12" d="M${W / 2} ${y - 13}v26"/>`;
    const svg = $('tv-wood');
    svg.setAttribute('viewBox', `0 0 ${W} ${H + 2 * TRAY}`);
    svg.innerHTML = s;
  }

  function size() {
    if (!root || root.hidden) return;
    const top = $('tv-board').getBoundingClientRect().top + scrollY, pad = parseFloat(getComputedStyle(root).paddingBottom);
    const tall = document.documentElement.clientHeight - top - pad - $('tv-bar').offsetHeight - 6;
    const w = Math.min(root.clientWidth, 560, Math.max(300, tall / (310 + 2 * TRAY) * W));
    u = w / W;
    H = Math.max(310, Math.min(560, tall / u - 2 * TRAY));
    $('tv-board').style.cssText = `width:${w}px;height:${(H + 2 * TRAY) * u}px;--u:${u}px`;
    for (const b of root.querySelectorAll('#tv-keys button')) {
      const p = +b.dataset.p;
      const [x, y, w, h] = p === 0 ? [W / 2, TRAY + H, W / 2, TRAY] : p === 25 ? [W / 2 - 13, TRAY + H / 2 + 20, 26, 60]
        : [colX(column(p)) - COL / 2, p > 12 ? TRAY + 8 : TRAY + H / 2, COL, H / 2 - 8];
      b.style.cssText = `left:${x * u}px;top:${y * u}px;width:${w * u}px;height:${h * u}px`;
    }
    board();
    root.classList.add('still'); draw(); root.offsetWidth; root.classList.remove('still');
  }

  /* Pulları duruma uydurur; yeri değişen pul kayarak gider. */
  function sync() {
    for (const side of [0, 1]) {
      const want = (side ? S.op : S.me).slice(), mine = men.filter(m => m.side === side), lost = [];
      const have = Array(26).fill(0);
      for (const m of mine.sort((a, b) => a.k - b.k)) {
        if (m.p >= 0 && have[m.p] < want[m.p]) m.k = have[m.p]++;
        else lost.push(m);
      }
      for (let p = 0; p < 26; p++) while (have[p] < want[p]) { const m = lost.pop(); m.p = p; m.k = have[p]++; m.moved = true; }
      for (const m of mine) {
        put(m.el, place(side, m.p, m.k, want[m.p]));
        m.el.style.zIndex = m.moved ? 40 : m.k + 1;
        m.moved = false;
        const top = m.k === want[m.p] - 1;
        m.el.className = `pul ${side ? 'siyah' : 'beyaz'}${!side && top && m.p && moves.some(x => x[0] === m.p) ? m.p === pick ? ' sec' : ' can' : ''}`;
      }
    }
  }

  function findTargets() {
    targets = new Map();
    if (!pick) return;
    /* Aynı pulla birden çok zar oynanabilir */
    let list = [{ me: S.me, op: S.op, left: S.left, at: pick, path: [], hits: 0 }];
    while (list.length) {
      const next = [];
      for (const s of list) for (const [f, d] of K.steps(s.me, s.op, s.left)) {
        if (f !== s.at) continue;
        const [me, op] = K.apply(s.me, s.op, f, d), left = s.left.slice();
        left.splice(left.indexOf(d), 1);
        const t = { me, op, left, at: Math.max(0, f - d), path: [...s.path, [f, d]], hits: s.hits + op[25] - s.op[25] };
        const old = targets.get(t.at);
        if (!old || (old.path.length === t.path.length && t.hits > old.hits)) targets.set(t.at, t);
        if (t.at) next.push(t);
      }
      list = next.length < 40 ? next : [];
    }
  }

  const one = (v, side, x, cls) => Ortak.zar(v, side, cls, `left:${(x - 19) * u}px;top:${(TRAY + H / 2 - 19) * u}px`);

  /* Oyuncunun o an yapacağı iş: zar atmak, sırayı bitirmek ya da hiçbiri */
  function action() {
    if (busy || setup || S.oto || S.phase === 'over' || S.phase === 'teklif') return '';
    if (S.phase === 'first' || (S.phase === 'roll' && !S.turn)) return 'Zar at';
    return S.phase === 'move' && !S.turn && !moves.length ? 'Bitir' : '';
  }
  function act() {
    const a = action();
    if (a && Oda.misafir) Oda.gonder({ a: a === 'Zar at' ? 'at' : 'bitir' });
    else if (S.phase === 'first' && a) first();
    else if (a === 'Zar at') roll();
    else if (a) endTurn();
  }

  /* İki kat: küp ortadaysa iki taraf da, sonra yalnızca kabul eden teklif edebilir.
     Elindeki değer zaten maçı bitiriyorsa teklif edilmez. */
  const katOlur = p => S.phase === 'roll' && S.turn === p && S.sahip !== 1 - p && S.score[p] + S.kat < GOAL;
  function kabul(p) { S.kat *= 2; S.sahip = p; S.phase = 'roll'; }
  /* Karşıda misafir var mı; varsa hamlesi ve kararı ondan beklenir */
  const konuk = () => Oda.insan(1);
  /* Hamle dökümü: {s: kim, d: zarlar, m: [[nereden, nereye, kırdı mı]]}; durum değişmeden önce yazılır */
  function yaz(side, yol) {
    const g = S.gecmis ?? [], son = g.at(-1), m = [];
    if (!son) return;
    let [a, b] = side ? [S.op, S.me] : [S.me, S.op];
    for (const [f, d] of yol) { const [x, y] = K.apply(a, b, f, d); m.push([f, Math.max(0, f - d), y[25] > b[25] ? 1 : 0]); a = x; b = y; }
    S.gecmis = [...g.slice(0, -1), { ...son, m: [...son.m, ...m] }];
  }
  const sakli = () => ({ me: S.me, op: S.op, left: S.left, n: S.gecmis?.at(-1)?.m.length ?? 0 });
  function geriAl() {
    const { me, op, left, n } = S.undo.pop(), g = S.gecmis ?? [];
    S.me = me; S.op = op; S.left = left;
    if (g.length) S.gecmis = [...g.slice(0, -1), { ...g.at(-1), m: g.at(-1).m.slice(0, n ?? 0) }];
  }
  const adim = ([f, t, k]) => `${f === 25 ? 'kırık' : f}→${t || 'dışarı'}${k ? ' kırdı' : ''}`;
  const kirdi = s => (S.gecmis ?? []).reduce((a, h) => a + (h.s === s ? h.m.filter(x => x[2]).length : 0), 0);
  function cekil(p) {
    S.won = { side: 1 - p, mars: false, cekildi: true, puan: S.kat };
    S.score[1 - p] += S.kat; S.phase = 'over'; S.undo = []; S.msg = '';
  }
  async function teklifEt() {
    if (busy || setup || S.oto || !katOlur(0)) return;
    if (Oda.misafir) return Oda.gonder({ a: 'kat' });
    if (konuk()) { S.phase = 'teklif'; S.teklifci = 0; S.msg = 'İki kat teklif ettin, rakip düşünüyor'; save(); return draw(); }
    const id = ++run, evet = S.score[0] + S.kat >= GOAL || K.katKabul(S.op, S.me, S.level);
    /* Cevap hemen kaydedilir; çıkıp girmek cevabı değiştirmez */
    const once = structuredClone(S);
    if (evet) { kabul(1); S.msg = `Rakip kabul etti, oyun ${S.kat} puan. Zarını at`; } else cekil(1);
    const sonra = S; save();
    S = once; S.msg = 'İki kat teklif ettin, rakip düşünüyor'; busy = true; draw();
    await wait(1100); if (id !== run) return;
    S = sonra; busy = false; draw();
  }
  /* Toplama başlayınca bir kez sorulur */
  const otoSor = () => !busy && !setup && S.turn === 0 && (S.phase === 'roll' || S.phase === 'move' && moves.length > 0) && (S.oto ?? undefined) === undefined && K.toplama(S.me, S.op);
  async function otoOyna() {
    const id = run;
    busy = true; draw();
    await wait(420); if (id !== run) return;
    for (const [f, d] of K.choose(S.me, S.op, S.left, 'zor')) {
      yaz(0, [[f, d]]);
      [S.me, S.op] = K.apply(S.me, S.op, f, d);
      S.left = S.left.slice(); S.left.splice(S.left.indexOf(d), 1);
      draw();
      await wait(280); if (id !== run) return;
    }
    busy = false;
    if (!finished()) endTurn();
  }

  function dice() {
    const el = $('tv-dice');
    const used = S.left.slice(), n = S.dice.length;
    el.innerHTML = S.dice.map((v, i) => {
      const at = used.indexOf(v), on = S.phase !== 'move' || S.turn !== S.by || at >= 0;
      if (at >= 0) used.splice(at, 1);
      const side = S.phase === 'first' || S.pair ? i : S.by;
      const c = S.pair ? 2.500 : 2.500 + i - (n - 1) / 2;
      const x = EDGE + (side ? 0 : 6 * COL + BAR) + (c + .5) * COL + (S.pair ? 0 : (i - (n - 1) / 2) * 11);
      return one(v, side, x, on ? '' : 'used');
    }).join('');
    /* Sıra sendeyken bekleyen zarlar: üstüne dokununca atılır */
    const label = action(), hit = $('tv-roll');
    if (label === 'Zar at') el.innerHTML += [6, 5].map((v, i) => one(v, 0, EDGE + 6 * COL + BAR + 3 * COL + (i ? 21 : -21), 'bekler')).join('');
    hit.hidden = !label;
    hit.setAttribute('aria-label', label === 'Zar at' ? 'Zarları at' : 'Sırayı bitir');
    const wide = Math.max(2, label === 'Zar at' ? 2 : n) * 40 + 24;
    hit.style.cssText = `left:${(EDGE + 6 * COL + BAR + 3 * COL - wide / 2) * u}px;top:${(TRAY + H / 2 - 32) * u}px;width:${wide * u}px;height:${64 * u}px`;
    el.setAttribute('aria-label', n ? 'Zarlar: ' + S.dice.join(', ') : '');
  }

  function draw() {
    const mine = S.turn === 0 && S.phase === 'move' && !busy;
    moves = mine ? K.steps(S.me, S.op, S.left) : [];
    if (!moves.some(m => m[0] === pick)) pick = 0;
    if (!pick && S.me[25] && moves.length) pick = 25;
    findTargets();
    sync(); dice();
    $('tv-marks').innerHTML = [...targets.keys()].filter(Boolean).map(p => {
      const n = S.me[p], [x, y] = place(0, p, n, n + 1);
      return `<i style="transform:translate(${(x - D / 2) * u}px,${(y - D / 2) * u}px)"></i>`;
    }).join('');
    $('tv-me').classList.toggle('hedef', targets.has(0));
    $('tv-s0').textContent = S.score[0]; $('tv-s1').textContent = S.score[1];
    $('tv-me').classList.toggle('sira', S.turn === 0 && S.phase !== 'over' && S.phase !== 'first');
    $('tv-op').classList.toggle('sira', S.turn === 1 && S.phase !== 'over');
    for (const b of root.querySelectorAll('#tv-keys button')) {
      const p = +b.dataset.p, a = S.me[p], c = p && p < 25 ? S.op[25 - p] : 0;
      const live = targets.has(p) || moves.some(m => m[0] === p);
      b.tabIndex = live ? 0 : -1;
      b.setAttribute('aria-label', `${p === 0 ? 'Topladığın pullar' : p === 25 ? 'Kırık pulun' : p + '. hane'}: ${a ? a + ' beyaz' : c ? c + ' siyah' : 'boş'}${targets.has(p) ? ', buraya oyna' : p && p === pick ? ', seçili' : ''}`);
    }
    [S.me, S.op].forEach((a, p) => { $('tv-y' + p).innerHTML = `<b>${a[0]}</b> pul topladı<br>Yolu <b>${K.pips(a)}</b>`; });
    const sonEl = (S.gecmis ?? []).filter(h => h.m.length).at(-1);
    $('tv-son').textContent = sonEl ? `${sonEl.s ? 'Rakip' : 'Sen'} ${sonEl.m.map(adim).join(', ')}` : '';
    if ($('tv-msg').textContent !== S.msg) $('tv-msg').textContent = S.msg;
    const main = $('tv-main');
    const label = action();
    main.textContent = label || 'Zar at';
    main.disabled = !label;
    const teklif = !busy && !S.oto && katOlur(0);
    $('tv-undo').textContent = teklif ? 'İki kat' : 'Geri al';
    $('tv-undo').classList.toggle('kat', teklif);
    $('tv-undo').disabled = !teklif && !(mine && S.undo.length);
    for (const p of [0, 1]) { const el = $('tv-k' + p); el.hidden = S.kat < 2 || S.sahip !== p; el.textContent = S.kat; }
    Oda.yay();
    const over = S.phase === 'over' && !busy, soru = !setup && !info && otoSor(), kat = !setup && !info && !busy && S.phase === 'teklif' && S.teklifci !== 0;
    $('tv-dialog').hidden = !(over || setup || info || soru || kat);
    $('tv-oto').hidden = !soru; $('tv-kat').hidden = !kat;
    if (kat) $('tv-kat-yazi').textContent = `Kabul edersen bu oyun ${S.kat * 2} puan olur ve sonraki teklif hakkı sana geçer. Çekilirsen rakip ${S.kat} puan alır.`;
    $('tv-info').hidden = !info;
    $('tv-over').hidden = !over || setup || info;
    $('tv-setup').hidden = !setup || info;
    if (info) {
      const sum = S.stat.map(x => x.slice(0, 6).reduce((a, n) => a + n, 0) / 2), avg = i => sum[i] ? (S.stat[i].slice(0, 6).reduce((a, n, v) => a + n * (v + 1), 0) / sum[i]).toFixed(1).replace('.', ',') : '-';
      const row = (t, a, b) => `<tr><td>${t}</td><td>${a}</td><td>${b}</td></tr>`;
      const sira = (S.gecmis ?? []).map((h, i) => `<li><b>${i + 1}. ${h.s ? 'Rakip' : 'Sen'} ${h.d.join('-')}</b> ${h.m.length ? h.m.map(adim).join(', ') : S.phase === 'move' && i === S.gecmis.length - 1 ? 'oynuyor' : 'gele'}</li>`).reverse();
      $('tv-hamle').innerHTML = sira.join('') || '<li>Henüz hamle yok</li>';
      $('tv-stat').innerHTML = '<tr><th>Bu oyun</th><th>Sen</th><th>Rakip</th></tr>' + row('Topladığı pul', S.me[0], S.op[0]) + row('Kırdığı pul', kirdi(0), kirdi(1)) + row('Kalan yol', K.pips(S.me), K.pips(S.op));
      $('tv-zar').innerHTML = '<tr><th>Bu maçın zarları</th><th>Sen</th><th>Rakip</th></tr>' + [0, 1, 2, 3, 4, 5].map(v => row(`${v + 1} gelen`, S.stat[0][v], S.stat[1][v])).join('')
        + row('Çift atış', S.stat[0][6], S.stat[1][6]) + row('Toplam atış', sum[0], sum[1]) + row('Atış ortalaması', avg(0), avg(1));
    }
    $('tv-cancel').hidden = !S.live;
    if (over) {
      const match = Math.max(...S.score) >= GOAL, w = S.won;
      $('tv-title').textContent = w.side ? (match ? 'Maçı rakip kazandı' : 'Bu oyunu rakip aldı') : (match ? 'Maçı kazandın!' : 'Oyunu kazandın!');
      $('tv-text').textContent = `${w.cekildi ? w.side ? 'İki katı kabul etmedin. ' : 'Rakip iki kattan çekildi. ' : ''}${w.mars ? 'Mars! ' : ''}${w.puan > 1 ? `${w.puan} puan. ` : ''}Skor: sen ${S.score[0]}, rakip ${S.score[1]}.`;
      $('tv-next').textContent = match ? 'Yeni maç' : 'Sonraki oyun';
    }
  }

  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function shake(id, n) {
    if (!calm.matches) for (let i = 0; i < 6; i++) {
      S.dice = Array.from({ length: n }, die); S.left = S.dice; dice();
      await wait(65);
      if (id !== run) return;
    }
  }

  async function first() {
    const id = run;
    busy = true; S.pair = true; S.live = true; draw();
    let a, b;
    do {
      await shake(id, 2); if (id !== run) return;
      a = die(); b = die();
      S.dice = [a, b]; S.left = [a, b];
      S.msg = a === b ? 'Berabere, yeniden atılıyor' : `Sen ${a}, rakip ${b}. ${a > b ? 'Sen başlıyorsun' : 'Rakip başlıyor'}`;
      draw();
      await wait(a === b ? 900 : 1300); if (id !== run) return;
    } while (a === b);
    S.turn = a > b ? 0 : 1; S.phase = 'roll'; S.dice = []; S.left = []; S.pair = false;
    busy = false;
    save(); draw(); go();
  }

  /* Zar, atıldığı anda kaydedilir: çıkıp girmek zarı değiştirmez. */
  async function roll() {
    const id = run, a = die(), b = die();
    const stat = S.stat.map(x => x.slice());
    stat[S.turn][a - 1]++; stat[S.turn][b - 1]++;
    if (a === b) stat[S.turn][6]++;
    const result = { stat, dice: a === b ? [a, a, a, a] : [a, b], by: S.turn, phase: 'move', undo: [], gecmis: [...(S.gecmis ?? []), { s: S.turn, d: [a, b], m: [] }] };
    const who = S.turn ? 'Rakip: ' : '';
    const kept = { ...S, ...result, left: result.dice, live: true, msg: who + rollName(result.dice) };
    const now = S; S = kept; save(); S = now;
    busy = true; S.by = S.turn; S.msg = S.turn ? 'Rakip zar atıyor' : ''; draw();
    await shake(id, 2); if (id !== run) return;
    S = kept; busy = false;
    if (S.turn && (!konuk() || S.oto1)) return computer();
    if (S.turn) { if (!K.steps(S.op, S.me, S.left).length) return pass(); return draw(); }
    if (S.oto && K.steps(S.me, S.op, S.left).length) return otoOyna();
    if (!K.steps(S.me, S.op, S.left).length) return pass();
    draw();
  }

  async function pass() {
    const id = run;
    S.msg = `${rollName(S.dice)}. Gele, ${S.turn ? 'rakip oynayamıyor' : 'oynayacak yerin yok'}`;
    busy = true; draw();
    await wait(1700); if (id !== run) return;
    busy = false; endTurn();
  }

  function endTurn() {
    S.turn = 1 - S.turn; S.phase = 'roll'; S.undo = []; S.left = [];
    if (S.turn === 0 && !S.msg.includes('Gele')) S.msg += '. Sıra sende';
    save(); draw(); go();
  }

  function finished() {
    const side = S.me[0] === 15 ? 0 : S.op[0] === 15 ? 1 : -1;
    if (side < 0) return false;
    const mars = (side ? S.me : S.op)[0] === 0;
    const puan = S.kat * (mars ? 2 : 1);
    S.won = { side, mars, puan }; S.score[side] += puan;
    S.phase = 'over'; S.undo = []; S.msg = '';
    save(); draw();
    $('tv-next').focus({ preventScroll: true });
    return true;
  }

  async function computer() {
    const id = run;
    busy = true; draw();
    await wait(650); if (id !== run) return;
    const path = K.choose(S.op, S.me, S.left, S.oto1 ? 'zor' : S.level);
    if (!path.length) return pass();
    for (const [f, d] of path) {
      yaz(1, [[f, d]]);
      [S.op, S.me] = K.apply(S.op, S.me, f, d);
      S.left = S.left.slice(); S.left.splice(S.left.indexOf(d), 1);
      draw();
      await wait(620); if (id !== run) return;
    }
    busy = false;
    if (!finished()) endTurn();
  }

  /* Teklif eden sensin, karşıdaki kalktıysa kararı bilgisayar verir */
  function teklifKarar() {
    if (K.katKabul(S.op, S.me, S.level)) { kabul(1); S.msg = `Rakip kabul etti, oyun ${S.kat} puan`; } else cekil(1);
    save(); draw(); go();
  }
  function go() {
    if (Oda.misafir) return;
    if (S.phase === 'teklif' && S.teklifci === 0 && !konuk()) return teklifKarar();
    if (S.turn === 1 && konuk() && !S.oto1) return;
    if (S.phase === 'over' || S.phase === 'teklif' || S.phase === 'first' || setup) return;
    if (S.turn === 0) {
      if (!S.oto) return;
      if (S.phase === 'roll') roll(); else otoOyna();
      return;
    }
    if (S.phase === 'roll' && katOlur(1) && !konuk() && K.katTeklif(S.op, S.me, S.level)) { S.phase = 'teklif'; S.teklifci = 1; save(); draw(); }
    else if (S.phase === 'roll') roll();
    else if (S.phase === 'move') computer();
  }

  /* Misafirin hamlesi: siyah pullar onundur */
  function hamle(p, e) {
    if (setup || busy) return;
    if (e.a === 'at' && S.phase === 'first') return first();
    if (S.phase === 'teklif' && S.teklifci === 0 && (e.a === 'kabul' || e.a === 'cekil')) {
      if (e.a === 'kabul') { kabul(1); S.msg = `Rakip kabul etti, oyun ${S.kat} puan. Zarını at`; } else cekil(1);
      save(); return draw();
    }
    if (S.turn !== 1) return;
    if (e.a === 'at' && S.phase === 'roll') return roll();
    if (e.a === 'kat' && katOlur(1)) { S.phase = 'teklif'; S.teklifci = 1; save(); return draw(); }
    if (e.a === 'oto' && S.oto1 === undefined && K.toplama(S.op, S.me)) { S.oto1 = !!e.e; S.undo = []; save(); draw(); return go(); }
    if (S.phase !== 'move') return;
    if (e.a === 'oyna') {
      let me = S.op, op = S.me, left = S.left.slice();
      for (const [f, d] of e.yol) {
        if (!K.steps(me, op, left).some(m => m[0] === f && m[1] === d)) return;
        [me, op] = K.apply(me, op, f, d); left.splice(left.indexOf(d), 1);
      }
      S.undo.push(sakli()); yaz(1, e.yol);
      S.op = me; S.me = op; S.left = left;
      if (finished()) return;
    }
    else if (e.a === 'geri' && S.undo.length) geriAl();
    else if (e.a === 'bitir' && !K.steps(S.op, S.me, S.left).length) return endTurn();
    else return;
    save(); draw();
  }
  const cevir = a => [a[1], a[0]];
  const masa = {
    id: 'tavla', yer: [1], hamle, esle: p => q => p ? 1 - q : q,
    degis() { if (S.live && !busy && !setup) go(); },
    gorus: () => !S.live ? null : { ...S, me: S.op, op: S.me, turn: 1 - S.turn, by: 1 - S.by, dice: S.pair ? cevir(S.dice) : S.dice, score: cevir(S.score), stat: cevir(S.stat), gecmis: (S.gecmis ?? []).map(h => ({ ...h, s: 1 - h.s })),
      sahip: S.sahip < 0 ? -1 : 1 - S.sahip, teklifci: 1 - (S.teklifci ?? 1), won: S.won && { ...S.won, side: 1 - S.won.side }, undo: S.undo.map(x => ({ me: x.op, op: x.me, left: x.left })), oto: S.oto1, oto1: undefined, mesgul: busy, gele: /Gele/.test(S.msg) },
    goster(v) {
      const id = ++run, d = v.dice;
      S = v; setup = false; busy = v.mesgul;
      const atan = v.turn ? 'Rakip: ' : '';
      S.msg = v.phase === 'over' ? '' : v.phase === 'first' ? v.pair && d.length === 2 ? `Sen ${d[0]}, rakip ${d[1]}` : 'Zarı büyük atan başlar'
        : v.phase === 'teklif' ? v.teklifci === 0 ? 'İki kat teklif ettin, rakip düşünüyor' : '' : v.gele ? `${rollName(d)}. Gele, ${v.turn ? 'rakip oynayamıyor' : 'oynayacak yerin yok'}`
        : v.phase === 'move' ? atan + rollName(d) : busy ? v.turn ? 'Rakip zar atıyor' : '' : v.turn ? 'Sıra rakipte' : 'Sıra sende';
      draw();
      if (busy && v.phase === 'roll') shake(id, 2);
    }
  };

  function play(p) {
    const t = targets.get(p);
    if (Oda.misafir) { pick = 0; return Oda.gonder({ a: 'oyna', yol: t.path }); }
    S.undo.push(sakli()); yaz(0, t.path);
    S.me = t.me; S.op = t.op; S.left = t.left; pick = 0;
    if (finished()) return;
    save(); draw();
  }

  /* Parmak tam denk gelmese de en yakın oynanabilir hane seçilir. */
  function tap(e) {
    if (busy || setup || S.turn || S.phase !== 'move') return;
    const spots = new Set([...targets.keys(), ...moves.map(m => m[0])]);
    let p = -1;
    if (e.detail === 0) p = +(e.target.dataset.p ?? -1);
    else {
      const r = $('tv-board').getBoundingClientRect(), x = (e.clientX - r.left) / u, y = (e.clientY - r.top) / u;
      let best = COL * 1.400;
      for (const q of spots) {
        let d;
        if (q === 0) d = y > TRAY + H - 4 ? -1 : 99;
        else if (q === 25) d = Math.abs(x - W / 2) < 20 ? 0 : 99;
        else d = (y < TRAY + H / 2) === (q > 12) && y < TRAY + H + 6 ? Math.abs(x - colX(column(q))) : 99;
        if (d < best) { best = d; p = q; }
      }
    }
    if (targets.has(p)) return play(p);
    if (!S.me[25]) pick = p === pick || !spots.has(p) ? 0 : p;
    draw();
  }

  function next() {
    const old = S, match = Math.max(...S.score) >= GOAL;
    run++; busy = false;
    S = fresh(S.level);
    if (match) { setup = true; }
    else {
      S.live = true; S.score = old.score; S.stat = old.stat; S.turn = old.won.side; S.phase = 'roll';
      S.msg = S.turn ? 'Kazanan başlar: rakip' : 'Kazanan başlar: sıra sende';
    }
    save(); draw(); go();
  }

  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="tv-board">
        <svg id="tv-wood" aria-hidden="true"></svg>
        <div id="tv-op" class="strip"><b>Rakip</b><span id="tv-s1"></span><small id="tv-y1"></small><em id="tv-k1" class="kup" aria-label="Oyunun katı" hidden></em></div>
        <div id="tv-me" class="strip"><b>Sen</b><span id="tv-s0"></span><small id="tv-y0"></small><em id="tv-k0" class="kup" aria-label="Oyunun katı" hidden></em></div>
        <div id="tv-men" aria-hidden="true"></div>
        <div id="tv-marks" aria-hidden="true"></div>
        <div id="tv-dice" role="img"></div>
        <div id="tv-keys">${[25, ...Array.from({ length: 24 }, (_, i) => 24 - i), 0].map(p => `<button type="button" data-p="${p}"></button>`).join('')}</div>
        <button type="button" id="tv-roll" hidden></button>
        <div id="tv-dialog" role="dialog" aria-label="Tavla" hidden><div>
          <div id="tv-over"><h2 id="tv-title"></h2><p id="tv-text"></p><p class="bekle">Devamını masa sahibi başlatır</p><button type="button" id="tv-next"></button></div>
          <div id="tv-oto" hidden><h2>Toplama başladı</h2><p>Bütün pulların evinde. Gerisini senin yerine kendiliğinden oynayayım mı?</p><button type="button" data-oto="1">Otomatik oyna</button><button type="button" data-oto="" class="sade">Kendim oynarım</button></div>
          <div id="tv-kat" hidden><h2>Rakip iki kat diyor</h2><p id="tv-kat-yazi"></p><button type="button" data-kabul="1">Kabul et</button><button type="button" data-kabul="" class="sade">Çekil</button></div>
          <div id="tv-info"><h2>Oyun dökümü</h2><div class="kaydir"><table id="tv-stat"></table><h3>Hamleler</h3><ol id="tv-hamle"></ol><table id="tv-zar"></table></div><button type="button" id="tv-shut">Kapat</button></div>
          <div id="tv-setup"><h2>Yeni maç</h2><p>${GOAL} puana ulaşan kazanır. Mars 2 puandır. Zar atmadan önce iki kat teklif edebilirsin; rakip de edebilir.</p>
            <button type="button" data-lv="kolay">Kolay rakip</button><button type="button" data-lv="orta">Orta rakip</button><button type="button" data-lv="zor">Zor rakip</button><button type="button" id="tv-cancel">Vazgeç</button></div>
        </div></div>
      </div>
      <div id="tv-bar"><button type="button" id="tv-undo">Geri al</button><p id="tv-msg" role="status"></p><button type="button" id="tv-main"></button><p id="tv-son"></p></div>`;
    men = Array.from({ length: 30 }, (_, i) => {
      const m = { side: i < 15 ? 0 : 1, p: -1, k: 0, el: document.createElement('div') };
      $('tv-men').append(m.el);
      return m;
    });
    tool = document.createElement('button');
    tool.type = 'button'; tool.className = 'arac'; tool.textContent = 'Yeni maç';
    tool.addEventListener('click', () => { run++; busy = false; S = load() || S; setup = true; info = false; draw(); });
    $('tv-keys').addEventListener('click', tap);
    $('tv-main').addEventListener('click', act);
    $('tv-roll').addEventListener('click', act);
    count = document.createElement('button');
    count.type = 'button'; count.className = 'arac'; count.textContent = 'Döküm';
    count.addEventListener('click', () => { info = !info; draw(); });
    $('tv-shut').addEventListener('click', () => { info = false; draw(); });
    $('tv-undo').addEventListener('click', () => { if (S.phase === 'roll') return teklifEt(); if (Oda.misafir) return Oda.gonder({ a: 'geri' }); geriAl(); pick = 0; save(); draw(); });
    $('tv-next').addEventListener('click', next);
    $('tv-oto').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !otoSor()) return; if (Oda.misafir) { Oda.gonder({ a: 'oto', e: !!b.dataset.oto }); return; } S.oto = !!b.dataset.oto; S.undo = []; pick = 0; save(); draw(); go(); });
    $('tv-kat').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || S.phase !== 'teklif') return;
      if (Oda.misafir) return Oda.gonder({ a: b.dataset.kabul ? 'kabul' : 'cekil' });
      if (b.dataset.kabul) { kabul(0); S.msg = `Kabul ettin, oyun ${S.kat} puan`; } else cekil(0);
      save(); draw(); go();
    });
    $('tv-setup').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      setup = false;
      if (b.dataset.lv) { S = fresh(b.dataset.lv); S.live = true; pick = 0; save(); }
      draw(); resume();
    });
    addEventListener('resize', size);
  }

  /* Yarım kalan yerden sürdürür */
  function resume() {
    if (S.phase === 'move' && S.turn === 0 && !S.undo.length && !moves.length && S.left.length === S.dice.length) return pass();
    go();
  }

  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      run++; busy = false; pick = 0; info = false;
      if (v) { S = v; $('back').parentElement.append(count); Oda.ac(masa); masa.goster(v); return size(); }
      S = load() || fresh('zor');
      setup = !S.live;
      $('back').parentElement.append(count, tool);
      Oda.ac(masa);
      size(); resume();
    },
    goster: v => masa.goster(v),
    close() { run++; Oda.kapat(); busy = false; tool.remove(); count.remove(); root.hidden = true; }
  };
})();
