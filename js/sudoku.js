/* Sudoku ekranı */
const Sudoku = (() => {
  const K = SudokuKural, $ = id => document.getElementById(id);
  const depo = Ortak.store('dort-oyun.sudoku', d => Array.isArray(d.g) && d.g.length === 81 && Array.isArray(d.sol) && d.sol.length === 81 && Array.isArray(d.n) && Array.isArray(d.first) && Array.isArray(d.old) && K.LEVELS[d.level]);
  const rekor = Ortak.store('dort-oyun.sudoku-rekor', d => typeof d === 'object');
  const kayit = { save: d => { if (!konugum) depo.save(d); }, load: () => depo.load() };
  let konugum = false, root, tool, S = null, at = -1, notes = false, setup = false, busy = false, note = '', timer = 0;
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const done = () => S && S.g.every((v, i) => v === S.sol[i]);

  function draw() {
    const v = at >= 0 && S ? S.g[at] : 0, over = done();
    $('sd-grid').innerHTML = Array.from({ length: 81 }, (_, c) => {
      const x = S ? S.g[c] : 0, bad = S && x && !S.first[c] && K.clash(S.g, c);
      const cls = [S?.first[c] ? 'ilk' : '', c === at ? 'sec' : at >= 0 && K.PEERS[at].includes(c) ? 'yol' : '', v && x === v && c !== at ? 'ayni' : '', bad ? 'hata' : ''].join(' ');
      const small = S && !x && S.n[c] ? `<span class="notlar">${Array.from({ length: 9 }, (_, d) => `<i>${S.n[c] & 1 << d ? d + 1 : ''}</i>`).join('')}</span>` : '';
      return `<button type="button" data-c="${c}" class="${cls}" aria-label="Satır ${Math.floor(c / 9) + 1}, sütun ${c % 9 + 1}: ${x || 'boş'}">${x || small}</button>`;
    }).join('');
    $('sd-pad').innerHTML = Array.from({ length: 9 }, (_, i) => {
      const left = S ? 9 - S.g.filter(x => x === i + 1).length : 9;
      return `<button type="button" data-d="${i + 1}" ${left > 0 && !over ? '' : 'disabled'} aria-label="${i + 1}, ${Math.max(0, left)} tane kaldı">${i + 1}<small>${Math.max(0, left)}</small></button>`;
    }).join('');
    $('sd-note').setAttribute('aria-pressed', notes);
    $('sd-note').textContent = notes ? 'Not: açık' : 'Not: kapalı';
    $('sd-undo').disabled = !S?.old.length || over;
    $('sd-hint').disabled = $('sd-del').disabled = !S || over;
    $('sd-msg').textContent = note || (at < 0 ? 'Boş bir kutuya dokun' : S.g[at] ? '' : notes ? 'Not almak için sayıya dokun' : 'Sayıyı seç');
    time();
    Oda.yay();
    $('sd-dialog').hidden = !(setup || over);
    $('sd-setup').hidden = !setup;
    $('sd-wait').hidden = !busy;
    $('sd-cancel').hidden = !S || over || busy;
    for (const b of $('sd-setup').querySelectorAll('[data-lv]')) b.disabled = busy;
    $('sd-end').hidden = setup || !over;
    if (over && !setup) {
      const best = rekor.load()?.[S.level];
      $('sd-result').textContent = `${K.LEVELS[S.level].name}, süre ${clock(S.time)}${S.hints ? `, ${S.hints} ipucu` : ''}.${best ? ` En iyi süren ${clock(best)}.` : ''}`;
    }
  }
  const time = () => { $('sd-info').textContent = S ? `${K.LEVELS[S.level].name}   ${clock(S.time)}` : ''; };
  const keep = () => { S.old = [...S.old, { g: S.g.slice(), n: S.n.slice() }].slice(-60); };

  /* Misafirler aynı tahtayı birlikte çözer */
  function hamle(p, e) {
    if (!S || busy || done()) return;
    const c = e.c, bos = Number.isInteger(c) && c >= 0 && c < 81 && !S.first[c];
    if ((e.a === 'yaz' || e.a === 'not') && bos && Number.isInteger(e.d) && e.d > 0 && e.d < 10) {
      if (e.a === 'not') { if (S.g[c]) return; keep(); S.n[c] ^= 1 << e.d - 1; }
      else {
        keep();
        S.g[c] = S.g[c] === e.d ? 0 : e.d; S.n[c] = 0;
        if (S.g[c]) for (const q of K.PEERS[c]) S.n[q] &= ~(1 << e.d - 1);
      }
    }
    else if (e.a === 'sil' && bos && (S.g[c] || S.n[c])) { keep(); S.g[c] = 0; S.n[c] = 0; }
    else if (e.a === 'geri' && S.old.length) { const o = S.old.pop(); S.g = o.g; S.n = o.n; }
    else if (e.a === 'ipucu') { const b = at; hint(); if (p) at = b; }
    else return;
    if (e.a !== 'ipucu') { note = ''; finish(); }
  }
  const yap = e => { note = ''; if (Oda.misafir) Oda.gonder(e); else hamle(0, e); };
  const masa = {
    id: 'sudoku', yer: [1, 2, 3, 4], hamle, esle: () => q => q,
    gorus: () => S && !busy ? { ...S, old: S.old.length ? [0] : [], not: note } : null,
    goster(v) {
      const c = S && v.hints > S.hints ? v.g.findIndex((x, i) => x !== S.g[i]) : -1;
      if (S && v.sol.join() !== S.sol.join()) at = -1;
      S = v; setup = false; note = v.not; if (c >= 0) at = c;
      draw();
    }
  };
  const put = d => { if (at >= 0) yap({ a: notes ? 'not' : 'yaz', c: at, d }); };
  function finish() {
    if (done() && !S.hints && !Oda.konuklar.length) {
      const all = rekor.load() ?? {};
      if (!all[S.level] || S.time < all[S.level]) rekor.save({ ...all, [S.level]: S.time });
    } else if (S.g.every(Boolean) && !done()) note = 'Tahta doldu ama yanlış var, İpucu yanlışı gösterir';
    kayit.save(S); draw();
  }
  function hint() {
    const wrong = S.g.findIndex((v, i) => v && v !== S.sol[i]);
    if (wrong >= 0) { at = wrong; note = 'Seçili kutudaki sayı yanlış'; return draw(); }
    const c = K.hint(S.g, S.sol);
    keep(); at = c; S.g[c] = S.sol[c]; S.n[c] = 0; S.hints++;
    for (const p of K.PEERS[c]) S.n[p] &= ~(1 << S.g[c] - 1);
    note = `Bu kutu ${S.g[c]} olmalı`;
    finish();
  }
  function start(level) {
    busy = true; draw();
    setTimeout(() => {
      const { g, sol } = K.make(level);
      S = { level, g, sol, first: g.map(v => v ? 1 : 0), n: Array(81).fill(0), old: [], time: 0, hints: 0 };
      busy = false; setup = false; at = -1; note = ''; notes = false;
      kayit.save(S);
      if (!root.hidden) draw();
    }, 60);
  }

  function init(el) {
    root = el;
    root.innerHTML = `
      <p id="sd-info"></p>
      <div id="sd-grid" role="group" aria-label="Sudoku tahtası"></div>
      <p id="sd-msg" role="status"></p>
      <div id="sd-tools"><button type="button" id="sd-undo">Geri al</button><button type="button" id="sd-del">Sil</button><button type="button" id="sd-note"></button><button type="button" id="sd-hint">İpucu</button></div>
      <div id="sd-pad" role="group" aria-label="Sayılar"></div>
      <div id="sd-dialog" class="pencere" role="dialog" aria-label="Sudoku" hidden><div>
        <div id="sd-setup"><h2>Yeni bulmaca</h2><p>Hepsinin tek çözümü var ve tahminsiz çözülür.</p>
          ${Object.entries(K.LEVELS).map(([k, l]) => `<button type="button" data-lv="${k}">${l.name}</button>`).join('')}
          <p id="sd-wait" role="status" hidden>Hazırlanıyor…</p>
          <button type="button" id="sd-cancel" class="vazgec">Vazgeç</button></div>
        <div id="sd-end"><h2>Çözdün!</h2><p id="sd-result"></p><p class="bekle">Devamını masa sahibi başlatır</p><button type="button" id="sd-next">Yeni bulmaca</button></div>
      </div></div>`;
    tool = Ortak.tool('Yeni', () => { setup = true; draw(); });
    $('sd-grid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { at = +b.dataset.c; note = ''; draw(); } });
    $('sd-pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (at < 0 || S.first[at]) { note = 'Önce boş bir kutu seç'; draw(); } else put(+b.dataset.d); } });
    $('sd-note').addEventListener('click', () => { notes = !notes; note = ''; draw(); });
    $('sd-del').addEventListener('click', () => { if (at >= 0) yap({ a: 'sil', c: at }); });
    $('sd-undo').addEventListener('click', () => yap({ a: 'geri' }));
    $('sd-hint').addEventListener('click', () => yap({ a: 'ipucu' }));
    $('sd-setup').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.lv) start(b.dataset.lv); else if (b) { setup = false; draw(); } });
    $('sd-next').addEventListener('click', () => { setup = true; draw(); });
  }
  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      konugum = !!v;
      S = v ? null : kayit.load(); at = -1; note = ''; setup = !S && !v;
      if (!v) $('back').parentElement.append(tool);
      timer = setInterval(() => { if (S && !setup && !document.hidden && !done()) { S.time++; time(); if (S.time % 5 === 0) kayit.save(S); } }, 1000);
      Oda.ac(masa);
      if (v) masa.goster(v); else draw();
    },
    goster: v => masa.goster(v),
    close() { clearInterval(timer); Oda.kapat(); if (S && !busy) kayit.save(S); tool.remove(); root.hidden = true; }
  };
})();
