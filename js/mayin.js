/* Mayın Tarlası. Her tahta, oyuncuya verilmeden önce yalnızca mantıkla çözülür;
   tahmin gerektiren tahtalar atılır. */
const MayinTahta = (() => {
  const around = (w, h) => [...Array(w * h).keys()].map(i => {
    const x = i % w, y = (i - x) / w, out = [];
    for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++)
      if (a >= 0 && b >= 0 && a < w && b < h && (a !== x || b !== y)) out.push(b * w + a);
    return out;
  });

  const count = (near, mine) => near.map((n, i) => mine[i] ? -1 : n.filter(j => mine[j]).length);

  /* Oyuncunun gördüğü bilgiyle çözmeye çalışır. Sayılara yalnızca açılmış karelerde bakar. */
  function solvable(near, nums, total, start) {
    const N = near.length, open = Array(N).fill(false), bomb = Array(N).fill(false);
    let opened = 0, found = 0;
    const reveal = s => {
      const q = [s];
      while (q.length) {
        const i = q.pop();
        if (open[i]) continue;
        open[i] = true; opened++;
        if (nums[i] === 0) q.push(...near[i]);
      }
    };
    const mark = i => { if (!bomb[i]) { bomb[i] = true; found++; } };
    reveal(start);
    while (opened < N - total) {
      const rules = new Map();
      let moved = false;
      for (let i = 0; i < N; i++) {
        if (!open[i] || !nums[i]) continue;
        const cells = near[i].filter(j => !open[j] && !bomb[j]);
        if (!cells.length) continue;
        const need = nums[i] - near[i].filter(j => bomb[j]).length;
        if (need === 0) { cells.forEach(reveal); moved = true; }
        else if (need === cells.length) { cells.forEach(mark); moved = true; }
        else rules.set(i, { cells, need });
      }
      if (moved) continue;
      /* İki sayıyı karşılaştırma */
      pairs: for (const [i, A] of rules) {
        const close = new Set(near[i].flatMap(j => near[j]));
        for (const k of close) {
          const B = rules.get(k);
          if (!B || k === i) continue;
          const a = A.cells.filter(c => !B.cells.includes(c));
          if (a.length === A.cells.length || A.need - B.need !== a.length) continue;
          const b = B.cells.filter(c => !A.cells.includes(c));
          if (!a.length && !b.length) continue;
          a.forEach(mark); b.forEach(reveal);
          moved = true;
          break pairs;
        }
      }
      if (moved) continue;
      /* Kalan mayın sayısı */
      if (found === total) { for (let i = 0; i < N; i++) if (!bomb[i]) reveal(i); continue; }
      return false;
    }
    return true;
  }

  function make(w, h, total, start) {
    const near = around(w, h), safe = new Set([start, ...near[start]]);
    const free = [...near.keys()].filter(i => !safe.has(i));
    for (;;) {
      for (let i = 0; i < total; i++) {
        const j = i + Math.floor(Math.random() * (free.length - i));
        [free[i], free[j]] = [free[j], free[i]];
      }
      const mine = Array(w * h).fill(false);
      for (let i = 0; i < total; i++) mine[free[i]] = true;
      if (solvable(near, count(near, mine), total, start)) return mine;
    }
  }
  return { around, count, solvable, make };
})();

const Mayin = (() => {
  const LEVELS = {
    kolay: { name: 'Kolay', w: 9, h: 9, mines: 10 },
    orta:  { name: 'Orta', w: 10, h: 15, mines: 24 },
    zor:   { name: 'Zor', w: 11, h: 20, mines: 44 }
  };
  const KEY = 'dort-oyun.mayin';
  const FLAG = '<svg viewBox="6 5 22 24" aria-hidden="true"><path fill="#111" d="M17 7h2.500v16H17zM12 23h12v2h2v3H10v-3h2z"/><path fill="#f00" d="M19 7v10L9 12z"/></svg>';
  const BOMB = '<svg viewBox="4 4 26 26" aria-hidden="true"><path stroke="#111" stroke-width="2.500" d="M17 5v24M5 17h24M9 9l16 16M25 9 9 25"/><circle cx="17" cy="17" r="8" fill="#111"/><path fill="#fff" d="M12 12h4v4h-4z"/></svg>';
  const CROSS = '<svg class="cross" viewBox="0 0 34 34" aria-hidden="true"><path stroke="#d00" stroke-width="4" d="M5 5l24 24M29 5 5 29"/></svg>';
  const MOUTH = {
    play: '<circle cx="11" cy="13" r="2"/><circle cx="21" cy="13" r="2"/><path d="M9 19q7 7 14 0" fill="none" stroke="#111" stroke-width="2"/>',
    won: '<path d="M5 11h22v2l-2 0q-1 5-4 5t-4-5h-2q-1 5-4 5t-4-5H5z"/><path d="M10 21q6 5 12 0" fill="none" stroke="#111" stroke-width="2"/>',
    lost: '<path d="m9 11 4 4m0-4-4 4m10-4 4 4m0-4-4 4M10 24q6-6 12 0" fill="none" stroke="#111" stroke-width="2"/>'
  };
  const SEG = ['M3 1h12l-3 3H6z', 'M16 2v12l-3-2V5z', 'M16 16v12l-3-3v-7z', 'M3 29h12l-3-3H6z', 'M2 16v12l3-3v-7z', 'M2 2v12l3-2V5z', 'M4 15l2-1.500h6l2 1.500-2 1.500H6z'];
  const LIT = { 0: '012345', 1: '12', 2: '01346', 3: '01236', 4: '1256', 5: '02356', 6: '023456', 7: '012', 8: '0123456', 9: '012356', '-': '6' };

  let root, store, level, g, near, cells = [], flagMode = false, timer = null;
  const $ = id => document.getElementById(id);
  const time = s => s < 60 ? `${s} sn` : `${Math.floor(s / 60)} dk ${s % 60} sn`;

  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch {}
    store = { level: 'kolay', best: {}, games: {} };
    if (d && typeof d === 'object') {
      if (Object.hasOwn(LEVELS, d.level)) store.level = d.level;
      for (const k in LEVELS) {
        if (d.best?.[k] > 0) store.best[k] = Number(d.best[k]);
        const s = d.games?.[k], n = LEVELS[k].w * LEVELS[k].h;
        if (s && Array.isArray(s.mine) && s.mine.length === n && s.open?.length === n && s.flag?.length === n) store.games[k] = s;
      }
    }
  }
  function save() {
    store.level = level;
    store.games[level] = g;
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {}
  }

  const fresh = () => {
    const n = LEVELS[level].w * LEVELS[level].h;
    return { mine: Array(n).fill(false), open: Array(n).fill(false), flag: Array(n).fill(false), state: 'new', sec: 0, hit: -1, record: false };
  };

  function led(id, n, label) {
    const t = n < 0 ? '-' + String(Math.min(99, -n)).padStart(2, '0') : String(Math.min(999, n)).padStart(3, '0');
    $(id).setAttribute('aria-label', `${label}: ${n}`);
    $(id).innerHTML = `<svg viewBox="0 0 58 30" aria-hidden="true">${[...t].map((c, i) =>
      `<g transform="translate(${i * 20} 0)">${SEG.map((d, s) => `<path d="${d}" fill="${LIT[c].includes(s) ? '#ff1a1a' : '#450505'}"/>`).join('')}</g>`).join('')}</svg>`;
  }

  let nums = [];
  function drawCell(i) {
    const c = cells[i], over = g.state === 'lost', where = `${Math.floor(i / LEVELS[level].w) + 1}. satır ${i % LEVELS[level].w + 1}. sütun: `;
    let cls = '', html = '', say = 'kapalı';
    if (g.open[i]) {
      cls = 'on n' + nums[i];
      html = nums[i] || '';
      say = nums[i] ? String(nums[i]) : 'boş';
    } else if (g.flag[i]) {
      html = FLAG; say = 'bayrak';
      if (over && !g.mine[i]) { html += CROSS; say = 'yanlış bayrak'; }
    } else if (over && g.mine[i]) {
      cls = i === g.hit ? 'on hit' : 'on'; html = BOMB; say = 'mayın';
    }
    if (c.dataset.k === cls + say) return;
    c.dataset.k = cls + say;
    c.className = cls;
    c.innerHTML = html;
    c.setAttribute('aria-label', where + say);
  }

  function draw() {
    cells.forEach((_, i) => drawCell(i));
    led('m-left', LEVELS[level].mines - g.flag.filter(Boolean).length, 'Kalan mayın');
    led('m-time', g.sec, 'Süre');
    $('m-face').innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#ffdf1b" stroke="#111" stroke-width="1.500"/>${MOUTH[g.state] || MOUTH.play}</svg>`;
    $('m-flag').setAttribute('aria-pressed', flagMode);
    for (const b of root.querySelectorAll('[data-level]')) {
      b.setAttribute('aria-pressed', b.dataset.level === level);
      const best = store.best[b.dataset.level];
      b.lastElementChild.textContent = best ? 'Rekor ' + time(best) : 'Rekor yok';
    }
    const done = g.state === 'won' || g.state === 'lost';
    $('m-end').hidden = !done;
    $('m-levels').inert = done;
    const text = g.state === 'won' ? `Kazandın! ${time(g.sec)}${g.record ? ', yeni rekor' : ''}` : done ? 'Mayına bastın' : '';
    if ($('m-text').textContent !== text) $('m-text').textContent = text;
  }

  function size() {
    if (!root || root.hidden) return;
    /* Kutular ekranın enini doldurur; uzun tahta aşağı kayar, düğmeler üstte kalır. */
    const s = Math.min((root.clientWidth - 10) / LEVELS[level].w, 46);
    $('m-board').style.setProperty('--s', Math.floor(s) + 'px');
  }

  function build() {
    const { w, h } = LEVELS[level], b = $('m-board');
    near = MayinTahta.around(w, h);
    nums = MayinTahta.count(near, g.mine);
    b.style.setProperty('--w', w);
    b.innerHTML = '<button type="button"></button>'.repeat(w * h);
    cells = [...b.children];
    draw(); size();
  }

  const running = () => g?.state === 'play' && !root.hidden && !document.hidden;
  function clock() {
    clearInterval(timer);
    timer = running() ? setInterval(() => {
      g.sec++; led('m-time', g.sec, 'Süre');
      if (g.sec % 5 === 0) save();
    }, 1000) : null;
  }

  function reveal(i) {
    const q = [i];
    while (q.length) {
      const c = q.pop();
      if (g.open[c] || g.flag[c]) continue;
      g.open[c] = true;
      if (nums[c] === 0) q.push(...near[c]);
    }
  }

  /* Sayıya dokunma: etrafındaki bayrak sayısı tutuyorsa kalan kutular açılır,
     tutmuyorsa o kutular kısa süre basılı görünür. */
  function chord(i) {
    const rest = near[i].filter(j => !g.open[j] && !g.flag[j]);
    if (!nums[i] || !rest.length) return false;
    if (near[i].filter(j => g.flag[j]).length !== nums[i]) {
      const hint = rest.map(j => cells[j]);
      hint.forEach(c => c.classList.add('hint'));
      setTimeout(() => hint.forEach(c => c.classList.remove('hint')), 250);
      return false;
    }
    openCells(rest);
    return true;
  }

  function openCells(list) {
    const L = LEVELS[level], hit = list.find(j => g.mine[j]);
    list.filter(j => !g.mine[j]).forEach(reveal);
    if (hit !== undefined) { g.state = 'lost'; g.hit = hit; }
    else if (g.open.filter(Boolean).length === L.w * L.h - L.mines) {
      g.state = 'won';
      g.flag = [...g.mine];
      g.sec = Math.max(1, g.sec);
      g.record = !store.best[level] || g.sec < store.best[level];
      if (g.record) store.best[level] = g.sec;
    }
  }

  function tap(i) {
    if (g.state === 'won' || g.state === 'lost') return;
    if (g.open[i]) {
      if (!chord(i)) return;
      if (g.state !== 'play') clock();
    } else if (flagMode) g.flag[i] = !g.flag[i];
    else if (g.flag[i]) return;
    else {
      const L = LEVELS[level];
      if (g.state === 'new') {
        g.mine = MayinTahta.make(L.w, L.h, L.mines, i);
        nums = MayinTahta.count(near, g.mine);
        g.state = 'play';
      }
      openCells([i]);
      if (!timer || g.state !== 'play') clock();
    }
    draw(); save();
  }

  function start(keep) {
    flagMode = false;
    g = keep && store.games[level] || fresh();
    build(); save(); clock();
  }

  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="m-top">
        <div id="m-levels" role="group" aria-label="Seviye">${Object.entries(LEVELS).map(([k, l]) => `<button type="button" data-level="${k}">${l.name}<small></small></button>`).join('')}</div>
        <div id="m-end" hidden><b id="m-text" role="status"></b><button type="button" id="m-new">Yeni oyun</button></div>
      </div>
      <div id="m-panel">
        <div class="led" id="m-left" role="img"></div>
        <button type="button" id="m-flag" aria-pressed="false">${FLAG}Bayrak</button>
        <button type="button" id="m-face" aria-label="Yeni oyun"></button>
        <div class="led" id="m-time" role="img"></div>
      </div>
      <div id="m-board" role="group" aria-label="Mayın tarlası"></div>`;
    load();
    level = store.level;
    $('m-board').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b) tap(cells.indexOf(b));
    });
    $('m-flag').addEventListener('click', () => { flagMode = !flagMode; draw(); });
    $('m-face').addEventListener('click', () => start());
    $('m-new').addEventListener('click', () => { start(); $('m-face').focus({ preventScroll: true }); });
    $('m-levels').addEventListener('click', e => {
      const k = e.target.closest('button')?.dataset.level;
      if (k && k !== level) { save(); level = k; start(true); }
    });
    addEventListener('resize', size);
    document.addEventListener('visibilitychange', () => { clock(); if (document.hidden && !root.hidden) save(); });
  }

  return {
    open(el) { el.hidden = false; if (!root) init(el); start(true); },
    close() { save(); root.hidden = true; clock(); }
  };
})();
