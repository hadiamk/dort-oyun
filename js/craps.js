/* Craps ekranı */
const Craps = (() => {
  const K = CrapsKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id), CHIPS = [10, 50, 100, 500];
  const kayit = Ortak.store('dort-oyun.craps', d => typeof d.bets === 'object' && d.bets && Array.isArray(d.rolls) && Number.isInteger(d.point));
  let root, tool, S = null, chip = 10, busy = false, rules = false, note = '', last = [], run = 0, show = null, V = null;
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const die = n => `<svg class="czar" viewBox="0 0 60 60" aria-hidden="true"><rect x="1" y="1" width="58" height="58" rx="9" fill="#c4161f" stroke="#7c0a11" stroke-width="2"/>${PIPS[n].map(i => `<circle cx="${14 + i % 3 * 16}" cy="${14 + Math.floor(i / 3) * 16}" r="5.500" fill="#fff"/>`).join('')}</svg>`;
  const PAY = { p4: '9:5', p5: '7:5', p6: '7:6', p8: '7:6', p9: '7:5', p10: '9:5' };

  const box = (k, title, small) => {
    const n = V.bets[k], r = last.find(o => o.key === k), off = !n && !K.room(V, k);
    return `<button type="button" data-k="${k}" class="bahis${off ? ' kapali' : ''}${r ? r.win > 0 ? ' kazandi' : r.win < 0 ? ' kaybetti' : '' : ''}" aria-label="${K.NAME[k]}, ${n ? `bahsin ${n}` : 'bahis yok'}"><b>${title}</b><small>${small}</small>${n ? `<span class="konan">${fis(n)}</span>` : ''}</button>`;
  };
  function draw(faces) {
    V = show ? show.S : S;
    const [a, b] = faces || V.rolls[0] || [3, 4], bank = show ? show.bank : B.get(), on = Object.keys(V.bets).length;
    $('cr-dice').innerHTML = `${die(a)}${die(b)}`;
    $('cr-dice').disabled = busy;
    $('cr-dice').setAttribute('aria-label', V.rolls[0] ? `Zarları at. Son atış ${a} ve ${b}` : 'Zarları at');
    $('cr-point').innerHTML = V.point ? `Sayı <b>${V.point}</b>` : 'İlk atış';
    $('cr-last').innerHTML = V.rolls.map(([x, y]) => `<span class="${x + y === 7 ? 'yedi' : ''}">${x + y}</span>`).join('');
    $('cr-msg').textContent = busy ? 'Zarlar atılıyor' : note || (V.point ? `7'den önce ${V.point} gelirse Geçer kazanır` : on ? 'Zara dokun ve at' : 'Bir bahse dokun, sonra zarı at');
    $('cr-table').innerHTML = `<div class="sayilar">${K.PLACES.map(n => box('p' + n, n, PAY['p' + n])).join('')}</div>
      <div class="uclu">${box('field', 'Saha', '2 3 4 9 10 11 12')}${box('any7', 'Yedi', '4 katı')}${box('craps', 'Craps', '2 3 12, 7 katı')}</div>
      <div class="uclu alt">${box('pass', 'Geçer', V.point ? `${V.point} gelirse` : '7, 11 kazanır')}${box('odds', 'Destek', V.point ? 'Geçere ek' : 'Sayı tutunca')}${box('dont', 'Geçmez', V.point ? '7 gelirse' : '2, 3 kazanır')}</div>`;
    for (const b of $('cr-table').querySelectorAll('button')) if (K.PLACES.includes(+b.dataset.k.slice(1)) && +b.dataset.k.slice(1) === V.point) b.classList.add('nokta');
    $('cr-bank').textContent = `Fişin ${fis(bank)}`;
    $('cr-on').textContent = `Masada ${fis(Object.values(V.bets).reduce((x, y) => x + y, 0))}`;
    const broke = bank < 10 && !on && !busy;
    $('cr-chips').hidden = $('cr-roll').hidden = broke; $('cr-refill').hidden = !broke;
    $('cr-chips').innerHTML = CHIPS.map(n => `<button type="button" class="fis f${n}" data-n="${n}" aria-pressed="${chip === n}" aria-label="${n} fişlik bahis">${n}</button>`).join('') + `<button type="button" class="fis silgi" data-n="0" aria-pressed="${chip === 0}">Sil</button>`;
    $('cr-roll').disabled = busy;
    $('cr-dialog').hidden = !rules;
  }
  const save = () => kayit.save(S);

  function press(k) {
    if (busy) return;
    note = ''; last = [];
    if (!chip) {
      if (!S.bets[k]) note = 'Burada bahsin yok';
      else if (K.fixed(S, k)) note = 'Sayı tutulunca Geçer bahsi geri alınamaz';
      else { B.add(S.bets[k]); delete S.bets[k]; }
    } else {
      const n = Math.min(chip, K.room(S, k), B.get());
      if (n > 0) { S.bets[k] = (S.bets[k] || 0) + n; B.add(-n); }
      else note = B.get() < 1 ? 'Fişin kalmadı' : k === 'odds' ? S.point ? S.bets.pass ? 'Destek en çok Geçer bahsinin 3 katı olur' : 'Destek için Geçer bahsin olmalı' : 'Destek, sayı tutulunca konur' : 'Bu bahis yalnızca ilk atıştan önce konur';
    }
    save(); draw();
  }
  async function roll() {
    if (busy) return;
    if (!Object.keys(S.bets).length) { note = 'Önce bir bahse dokun'; return draw(); }
    const id = ++run, a = Ortak.rnd(6) + 1, b = Ortak.rnd(6) + 1;
    /* Sonuç hemen kaydedilir; uygulama kapansa da atış değişmez */
    const before = { S: structuredClone(S), bank: B.get() }, r = K.roll(S, a, b);
    B.add(r.back); save();
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
      busy = true; last = []; show = before;
      for (let i = 0; i < 6; i++) {
        draw([Ortak.rnd(6) + 1, Ortak.rnd(6) + 1]);
        await Ortak.wait(80);
        if (id !== run) return;
      }
      busy = false; show = null;
    }
    last = r.out;
    const net = r.out.reduce((s, o) => s + o.win, 0);
    note = `${r.n} geldi. ${!r.was && S.point ? 'Sayı tutuldu. ' : r.was && r.n === r.was ? 'Sayı geçti. ' : r.was && r.n === 7 ? 'El bitti. ' : ''}${net > 0 ? `${fis(net)} kazandın` : net < 0 ? `${fis(-net)} kaybettin` : ''}`;
    draw();
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="cr-top"><div><p id="cr-point"></p><div id="cr-last" aria-label="Son atışlar"></div></div><button type="button" id="cr-dice"></button></div>
      <p id="cr-msg" role="status"></p>
      <div id="cr-table"></div>
      <div class="durum"><b id="cr-bank"></b><p id="cr-on"></p></div>
      <div id="cr-chips" class="fisler" role="group" aria-label="Bahis fişi"></div>
      <div class="tuslar"><button type="button" id="cr-roll" class="ana">Zarları at</button><button type="button" id="cr-refill" class="ana" hidden>Fişin bitti, ${fis(B.START)} fiş al</button></div>
      <div id="cr-dialog" class="pencere" role="dialog" aria-label="Craps kuralları" hidden><div><h2>Kurallar</h2>
        <p><b>Geçer:</b> İlk atışta 7 ya da 11 kazanır, 2, 3 ya da 12 kaybeder. Başka sayı gelirse o sayı tutulur. 7'den önce yine gelirse kazanırsın.</p>
        <p><b>Geçmez:</b> Geçer'in tersi. İlk atışta 12 gelirse bahis geri gelir.</p>
        <p><b>Destek:</b> Sayı tutulunca Geçer'e eklenir, kasa payı yoktur.</p>
        <p><b>4, 5, 6, 8, 9, 10:</b> O sayı 7'den önce gelirse kazanır. İlk atışta bekler.</p>
        <p><b>Saha, Yedi, Craps:</b> Yalnızca tek atış içindir. Saha'da 2 iki, 12 üç kat öder.</p>
        <button type="button" id="cr-shut">Tamam</button></div></div>`;
    tool = Ortak.tool('Kurallar', () => { rules = true; draw(); });
    $('cr-shut').addEventListener('click', () => { rules = false; draw(); });
    $('cr-table').addEventListener('click', e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); });
    $('cr-chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { chip = +b.dataset.n; note = chip ? '' : 'Geri almak istediğin bahse dokun'; draw(); } });
    $('cr-roll').addEventListener('click', roll);
    $('cr-dice').addEventListener('click', roll);
    $('cr-refill').addEventListener('click', () => { B.set(B.START); note = ''; draw(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      const old = kayit.load();
      S = old ?? K.fresh(); rules = !old;
      if (!old) save();
      note = ''; last = [];
      $('back').parentElement.append(tool);
      draw();
    },
    close() { run++; busy = false; show = null; tool.remove(); root.hidden = true; }
  };
})();
