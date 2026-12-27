/* Blackjack ekranı */
const Blackjack = (() => {
  const K = BlackjackKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id), CHIPS = [10, 50, 100, 500];
  const kayit = Ortak.store('dort-oyun.blackjack', d => Array.isArray(d.shoe) && Array.isArray(d.hands) && Array.isArray(d.dealer) && typeof d.phase === 'string');
  let root, S = null, run = 0;

  const count = c => { const t = K.total(c); return t.soft && t.n < 21 ? `${t.n - 10} / ${t.n}` : t.n; };
  const betting = () => S.phase === 'bet' || S.phase === 'end';

  function draw() {
    const bank = B.get(), hide = S.phase === 'play', bet = betting();
    $('bj-dealer').innerHTML = `<p class="toplam">Kasa${S.dealer.length ? ` <b>${hide ? K.worth(S.dealer[0]) : count(S.dealer)}</b>` : ''}</p><div class="elim">${S.dealer.map((c, i) => Kart.html(hide && i ? null : c)).join('') || '<div class="kart yer"></div><div class="kart yer"></div>'}</div>`;
    const many = S.hands.length;
    $('bj-hands').className = `kac${Math.min(3, many)}`;
    $('bj-hands').innerHTML = S.hands.map((h, i) => `<div class="bjel${hide && i === S.at && many > 1 ? ' aktif' : ''}"><div class="elim">${h.c.map(c => Kart.html(c)).join('')}</div>
      <p class="toplam"><b>${count(h.c)}</b> ${h.res ? `<strong>${h.res}</strong>` : `Bahis ${fis(h.bet)}`}</p></div>`).join('') || '<div class="bjel"><div class="elim"><div class="kart yer"></div><div class="kart yer"></div></div><p class="toplam">Sen</p></div>';
    $('bj-bank').textContent = `Fişin ${fis(bank - (bet ? S.bet : 0))}`;
    $('bj-msg').textContent = S.phase === 'end' ? S.net > 0 ? `${fis(S.net)} kazandın` : S.net < 0 ? `${fis(-S.net)} kaybettin` : 'Bahsin geri geldi'
      : S.phase === 'play' ? 'Sıra sende' : S.phase === 'dealer' ? 'Kasa oynuyor' : S.bet ? '' : 'Bahsini koy';
    const broke = bet && bank < 10;
    $('bj-bet').hidden = !bet || broke; $('bj-play').hidden = bet; $('bj-refill').hidden = !broke;
    $('bj-chips').innerHTML = CHIPS.map(n => `<button type="button" class="fis f${n}" data-n="${n}" ${bank - S.bet >= n ? '' : 'disabled'} aria-label="${n} ekle">${n}</button>`).join('');
    $('bj-clear').disabled = !S.bet;
    $('bj-deal').disabled = !S.bet;
    $('bj-deal').textContent = S.bet ? `Dağıt (${fis(S.bet)})` : 'Dağıt';
    for (const b of $('bj-play').children) b.disabled = !hide;
    if (hide) { $('bj-double').disabled = !K.canDouble(S, bank); $('bj-split').disabled = !K.canSplit(S, bank); }
  }
  const save = () => kayit.save(S);
  /* Son bahis hazır bekler, tek dokunuşla yeni el başlar */
  function again() { if (S.phase === 'end' && !S.bet) S.bet = S.last <= B.get() ? S.last : 0; }

  async function go() {
    const id = ++run;
    again(); save(); draw();
    while (S.phase === 'dealer') {
      await Ortak.wait(650);
      if (id !== run) return;
      if (K.draws(S)) K.draw(S); else { B.add(K.settle(S)); again(); }
      save(); draw();
    }
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="bj-dealer"></div>
      <p id="bj-rule">Blackjack 3'e 2 öder. Kasa 17'de durur.</p>
      <div id="bj-hands"></div>
      <div class="durum"><b id="bj-bank"></b><p id="bj-msg" role="status"></p></div>
      <div id="bj-bet"><div id="bj-chips" class="fisler"></div><div class="tuslar"><button type="button" id="bj-clear">Bahsi sil</button><button type="button" id="bj-deal" class="ana"></button></div></div>
      <div id="bj-play" class="tuslar dort"><button type="button" data-do="hit" class="ana">Kart çek</button><button type="button" data-do="stand" class="ana">Dur</button><button type="button" id="bj-double" data-do="double">İkiye katla</button><button type="button" id="bj-split" data-do="split">Böl</button></div>
      <div id="bj-refill" class="tuslar"><button type="button" class="ana">Fişin bitti, ${fis(B.START)} fiş al</button></div>`;
    $('bj-chips').addEventListener('click', e => {
      const n = +(e.target.closest('button')?.dataset.n ?? 0);
      if (n && betting() && S.bet + n <= B.get()) { S.bet += n; save(); draw(); }
    });
    $('bj-clear').addEventListener('click', () => { S.bet = 0; save(); draw(); });
    $('bj-deal').addEventListener('click', () => {
      if (!betting() || !S.bet || S.bet > B.get()) return;
      B.add(-S.bet); B.add(K.deal(S)); go();
    });
    $('bj-play').addEventListener('click', e => {
      const what = e.target.closest('button')?.dataset.do;
      if (S.phase !== 'play' || !what) return;
      if ((what === 'double' && !K.canDouble(S, B.get())) || (what === 'split' && !K.canSplit(S, B.get()))) return;
      B.add(K[what](S)); go();
    });
    $('bj-refill').addEventListener('click', () => { B.set(B.START); S.bet = 0; save(); draw(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      S = kayit.load() ?? K.fresh();
      if (betting() && S.bet > B.get()) S.bet = 0;
      go();
    },
    close() { run++; root.hidden = true; }
  };
})();
