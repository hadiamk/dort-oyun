/* Queens ekranı */
const Queens = (() => {
  const K = QueensKural, $ = id => document.getElementById(id);
  const depo = Ortak.store('dort-oyun.queens', d => K.LEVELS[d.level] && Array.isArray(d.sol) && Array.isArray(d.renk) && d.renk.length === d.sol.length ** 2 && Array.isArray(d.m) && d.m.length === d.renk.length && Array.isArray(d.old));
  const rekor = Ortak.store('dort-oyun.queens-rekor', d => typeof d === 'object'), ayar = Ortak.store('dort-oyun.queens-ayar', d => typeof d.oto === 'boolean');
  const VEZIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 7.500a1.700 1.700 0 1 1 2.300 1.600L8.200 13l2.700-6.900a1.900 1.900 0 1 1 2.200 0L15.800 13l2.900-3.900A1.700 1.700 0 1 1 20.200 9.300L18.600 18H5.400L3.800 9.300A1.700 1.700 0 0 1 3 7.500zM5.400 19.300h13.200V21.500H5.400z"/></svg>';
  let konugum = false, root, tool, kurallar, S = null, at = -1, oto = true, setup = false, kural = false, busy = false, note = '', timer = 0, ciz = null;
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const done = () => !!S && K.bitti(S.sol, S.m), save = () => { if (S && !konugum) depo.save(S); };
  /* Otomatik çarpı saklanmaz, vezirlerden hesaplanır: vezir kalkınca çarpıları da kalkar */
  const kapali = () => { const n = S.sol.length, v = [...S.m.keys()].filter(c => S.m[c] === 2); return S.m.map((x, c) => oto && !x && v.some(q => K.gorur(S.renk, n, q, c))); };

  function draw() {
    const over = done(), n = S ? S.sol.length : 7, oc = S ? kapali() : [], bad = S ? K.cakisan(S.renk, S.m) : new Set(), vezir = S ? S.m.filter(x => x === 2).length : 0;
    $('qn-grid').style.setProperty('--n', n);
    $('qn-grid').innerHTML = !S ? '' : S.m.map((x, c) => {
      const v = ciz?.l.has(c) ? ciz.v : x, r = S.renk[c], cizgi = `${c % n < n - 1 && S.renk[c + 1] !== r ? ' sag' : ''}${c < n * n - n && S.renk[c + n] !== r ? ' alt' : ''}`;
      return `<button type="button" data-c="${c}" class="q${r}${cizgi}${bad.has(c) ? ' hata' : ''}${c === at ? ' sec' : ''}" aria-label="Satır ${Math.floor(c / n) + 1}, sütun ${c % n + 1}, renk ${r + 1}: ${v === 2 ? 'vezir' : v || oc[c] ? 'çarpı' : 'boş'}">${v === 2 ? VEZIR : v === 1 ? '<i></i>' : oc[c] ? '<i class="oto"></i>' : ''}</button>`;
    }).join('');
    $('qn-undo').disabled = !S?.old.length || over;
    $('qn-sil').disabled = !S?.m.some(Boolean) || over;
    $('qn-hint').disabled = !S || over;
    $('qn-oto').setAttribute('aria-pressed', oto);
    $('qn-oto').textContent = oto ? 'Çarpı: otomatik' : 'Çarpı: elle';
    $('qn-msg').textContent = note || (bad.size ? 'Kırmızı vezirler birbirine uymuyor' : vezir ? `${vezir} / ${n} vezir` : 'Bir dokunuş çarpı, ikincisi vezir');
    time();
    Oda.yay();
    $('qn-dialog').hidden = !(setup || over || kural);
    $('qn-kural').hidden = !kural;
    $('qn-setup').hidden = !setup || kural;
    $('qn-wait').hidden = !busy;
    $('qn-cancel').hidden = !S || over || busy;
    for (const b of $('qn-setup').querySelectorAll('[data-lv]')) b.disabled = busy;
    $('qn-end').hidden = setup || kural || !over;
    if (over && !setup) {
      const best = rekor.load()?.[S.level];
      $('qn-result').textContent = `${K.LEVELS[S.level].name}, süre ${clock(S.time)}${S.hints ? `, ${S.hints} ipucu` : ''}.${best ? ` En iyi süren ${clock(best)}.` : ''}`;
    }
  }
  const time = () => { $('qn-info').textContent = S ? `${K.LEVELS[S.level].name}   ${clock(S.time)}` : ''; };
  const keep = () => { S.old = [...S.old, S.m.slice()].slice(-60); };

  /* Misafirler aynı tahtayı birlikte çözer */
  function hamle(p, e) {
    if (!S || busy || done()) return;
    const kutu = c => Number.isInteger(c) && c >= 0 && c < S.m.length;
    if (e.a === 'koy' && kutu(e.c) && [0, 1, 2].includes(e.v)) { if (S.m[e.c] === e.v) return; keep(); S.m[e.c] = e.v; }
    /* Parmakla sürüklenen kutular: yalnız çarpı konur ya da silinir, vezire dokunulmaz */
    else if (e.a === 'ciz' && Array.isArray(e.l) && e.l.length <= S.m.length && e.l.every(kutu) && (e.v === 0 || e.v === 1)) {
      const l = e.l.filter(c => S.m[c] !== 2 && S.m[c] !== e.v);
      if (!l.length) return;
      keep(); for (const c of l) S.m[c] = e.v;
    }
    else if (e.a === 'sil' && S.m.some(Boolean)) { keep(); S.m = S.m.map(() => 0); }
    else if (e.a === 'geri' && S.old.length) S.m = S.old.pop();
    else if (e.a === 'ipucu') return hint();
    else return;
    note = ''; at = -1; finish();
  }
  function hint() {
    const i = K.ipucu(S.renk, S.sol, S.m);
    if (i.yanlis) note = i.yanlis === 'vezir' ? 'Sarı çerçeveli vezir yanlış yerde' : 'Sarı çerçeveli kutuda çarpı olmamalı';
    else { keep(); S.m[i.c] = 2; S.hints++; note = 'Vezir buraya gelir'; }
    at = i.c; finish();
  }
  function finish() {
    if (done() && !S.hints && !Oda.konuklar.length) {
      const all = rekor.load() ?? {};
      if (!all[S.level] || S.time < all[S.level]) rekor.save({ ...all, [S.level]: S.time });
    }
    save(); draw();
  }
  const yap = e => { note = ''; at = -1; if (Oda.misafir) { Oda.gonder(e); draw(); } else hamle(0, e); };
  const masa = {
    id: 'queens', yer: [1, 2, 3, 4], hamle, esle: () => q => q,
    gorus: () => S && !busy ? { ...S, old: S.old.length ? [0] : [], not: note, at } : null,
    goster(v) { S = v; setup = false; note = v.not; at = v.at; draw(); }
  };
  /* Sırayla: boş, çarpı, vezir, boş. Otomatik çarpılı kutuda ilk dokunuş vezir koyar */
  function dokun(c) {
    if (!S || done()) return;
    yap({ a: 'koy', c, v: S.m[c] === 2 ? 0 : S.m[c] === 1 || kapali()[c] ? 2 : 1 });
  }
  function start(level) {
    busy = true; draw();
    setTimeout(() => {
      const { renk, sol } = K.make(level);
      S = { level, renk, sol, m: renk.map(() => 0), old: [], time: 0, hints: 0 };
      busy = false; setup = false; at = -1; note = '';
      save();
      if (!root.hidden) draw();
    }, 60);
  }

  function init(el) {
    root = el;
    root.innerHTML = `
      <p id="qn-info"></p>
      <div id="qn-grid" role="group" aria-label="Queens tahtası"></div>
      <p id="qn-msg" role="status"></p>
      <div id="qn-tools"><button type="button" id="qn-undo">Geri al</button><button type="button" id="qn-sil">Temizle</button><button type="button" id="qn-oto"></button><button type="button" id="qn-hint">İpucu</button></div>
      <div id="qn-dialog" class="pencere" role="dialog" aria-label="Queens" hidden><div>
        <div id="qn-setup"><h2>Yeni bulmaca</h2><p>Her satıra, her sütuna ve her renge bir vezir koy. Vezirler çaprazdan da değemez.</p>
          ${Object.entries(K.LEVELS).map(([k, l]) => `<button type="button" data-lv="${k}">${l.name}<small>${l.n} x ${l.n}</small></button>`).join('')}
          <p id="qn-wait" role="status" hidden>Hazırlanıyor…</p>
          <button type="button" id="qn-cancel" class="vazgec">Vazgeç</button></div>
        <div id="qn-kural"><h2>Queens</h2>
          <p>Her satırda, her sütunda ve her renkte tam bir vezir olur. Vezirler çaprazdan da değemez, uzaktan çapraz serbesttir.</p>
          <p>Bir dokunuş çarpı, ikincisi vezir koyar, üçüncüsü siler. Parmağını sürüklersen sıra sıra çarpı konur.</p>
          <p>Her tahtanın tek çözümü var, tahmin gerekmez.</p>
          <button type="button" id="qn-shut">Tamam</button></div>
        <div id="qn-end"><h2>Çözdün!</h2><p id="qn-result"></p><p class="bekle">Devamını masa sahibi başlatır</p><button type="button" id="qn-next">Yeni bulmaca</button></div>
      </div></div>`;
    kurallar = Ortak.tool('Kurallar', () => { kural = true; draw(); });
    tool = Ortak.tool('Yeni', () => { setup = true; kural = false; draw(); });
    const g = $('qn-grid'), bul = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#qn-grid button'); return b ? +b.dataset.c : -1; };
    g.addEventListener('pointerdown', e => {
      const c = bul(e);
      if (ciz || c < 0 || !S || done()) return;
      g.setPointerCapture(e.pointerId);
      ciz = { p: e.pointerId, ilk: c, son: c, v: S.m[c] === 1 ? 0 : 1, l: new Set() };
    });
    g.addEventListener('pointermove', e => {
      if (!ciz || e.pointerId !== ciz.p) return;
      const c = bul(e);
      if (c < 0 || c === ciz.son) return;
      const ekle = x => { if (S.m[x] !== 2) ciz.l.add(x); }, n = S.sol.length;
      /* Hızlı sürüklemede atlanan kutular da işaretlenir */
      const y0 = Math.floor(ciz.son / n), x0 = ciz.son % n, dy = Math.floor(c / n) - y0, dx = c % n - x0, k = Math.max(Math.abs(dy), Math.abs(dx));
      for (let i = 0; i <= k; i++) ekle((y0 + Math.round(dy * i / k)) * n + x0 + Math.round(dx * i / k));
      ciz.son = c; draw();
    });
    const birak = e => {
      if (!ciz || e.pointerId !== ciz.p) return;
      const z = ciz; ciz = null;
      if (z.son !== z.ilk || z.l.size) { if (z.l.size && e.type === 'pointerup') yap({ a: 'ciz', l: [...z.l], v: z.v }); else draw(); }
      else if (e.type === 'pointerup') dokun(z.ilk);
    };
    g.addEventListener('pointerup', birak); g.addEventListener('pointercancel', birak);
    /* Klavye ve ekran okuyucu */
    g.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !e.detail) { const c = b.dataset.c; dokun(+c); g.querySelector(`[data-c="${c}"]`)?.focus(); } });
    $('qn-undo').addEventListener('click', () => yap({ a: 'geri' }));
    $('qn-sil').addEventListener('click', () => yap({ a: 'sil' }));
    $('qn-hint').addEventListener('click', () => yap({ a: 'ipucu' }));
    $('qn-oto').addEventListener('click', () => { oto = !oto; if (!konugum) ayar.save({ oto }); draw(); });
    $('qn-shut').addEventListener('click', () => { kural = false; draw(); });
    $('qn-setup').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.lv) start(b.dataset.lv); else if (b) { setup = false; draw(); } });
    $('qn-next').addEventListener('click', () => { setup = true; draw(); });
  }
  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      konugum = !!v; ciz = null; kural = false;
      oto = (v ? null : ayar.load())?.oto ?? true;
      S = v ? null : depo.load(); at = -1; note = ''; setup = !S && !v;
      if (!v) $('back').parentElement.append(kurallar, tool);
      timer = setInterval(() => { if (S && !setup && !kural && !document.hidden && !done()) { S.time++; time(); if (S.time % 5 === 0) save(); } }, 1000);
      Oda.ac(masa);
      if (v) masa.goster(v); else draw();
    },
    goster: v => masa.goster(v),
    close() { clearInterval(timer); Oda.kapat(); if (!busy) save(); kurallar.remove(); tool.remove(); root.hidden = true; }
  };
})();
