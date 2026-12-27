/* Sudoku ekranı */
const Sudoku = (() => {
  const K = SudokuKural, $ = id => document.getElementById(id);
  const kayit = Ortak.store('dort-oyun.sudoku', d => Array.isArray(d.g) && d.g.length === 81 && Array.isArray(d.sol) && d.sol.length === 81 && Array.isArray(d.n) && Array.isArray(d.first) && Array.isArray(d.old) && K.LEVELS[d.level]);
  const rekor = Ortak.store('dort-oyun.sudoku-rekor', d => typeof d === 'object');
  let root, tool, S = null, at = -1, notes = false, setup = false, busy = false, note = '', timer = 0;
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

  function put(d) {
    if (at < 0 || S.first[at] || done()) return;
    if (notes) { if (S.g[at]) return; keep(); S.n[at] ^= 1 << d - 1; }
    else {
      keep();
      S.g[at] = S.g[at] === d ? 0 : d; S.n[at] = 0;
      if (S.g[at]) for (const p of K.PEERS[at]) S.n[p] &= ~(1 << d - 1);
    }
    note = '';
    finish();
  }
  function finish() {
    if (done() && !S.hints) {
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
        <div id="sd-end"><h2>Çözdün!</h2><p id="sd-result"></p><button type="button" id="sd-next">Yeni bulmaca</button></div>
      </div></div>`;
    tool = Ortak.tool('Yeni', () => { setup = true; draw(); });
    $('sd-grid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { at = +b.dataset.c; note = ''; draw(); } });
    $('sd-pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (at < 0 || S.first[at]) { note = 'Önce boş bir kutu seç'; draw(); } else put(+b.dataset.d); } });
    $('sd-note').addEventListener('click', () => { notes = !notes; note = ''; draw(); });
    $('sd-del').addEventListener('click', () => { if (at < 0 || S.first[at] || !(S.g[at] || S.n[at])) return; keep(); S.g[at] = 0; S.n[at] = 0; note = ''; finish(); });
    $('sd-undo').addEventListener('click', () => { const o = S.old.pop(); if (o) { S.g = o.g; S.n = o.n; note = ''; kayit.save(S); draw(); } });
    $('sd-hint').addEventListener('click', hint);
    $('sd-setup').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.lv) start(b.dataset.lv); else if (b) { setup = false; draw(); } });
    $('sd-next').addEventListener('click', () => { setup = true; draw(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      S = kayit.load(); at = -1; note = ''; setup = !S;
      $('back').parentElement.append(tool);
      timer = setInterval(() => { if (S && !setup && !document.hidden && !done()) { S.time++; time(); if (S.time % 5 === 0) kayit.save(S); } }, 1000);
      draw();
    },
    close() { clearInterval(timer); if (S && !busy) kayit.save(S); tool.remove(); root.hidden = true; }
  };
})();
