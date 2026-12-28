/* Kılıç ekranı */
const Kilic = (() => {
  const K = KilicKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id);
  const kayit = Ortak.store('dort-oyun.kilic', d => Array.isArray(d.deck) && Array.isArray(d.sides) && d.sides.length === 2 && Array.isArray(d.past) && Array.isArray(d.seats));
  let root, tool, S = null, run = 0, fast = false, rules = false, seen = 0;
  const LAF = {
    sec: ['Evet beyler, alışverişler', 'Kart seçin abi'],
    koy: ['Evet beyler, alışverişler', 'Bahis abi'],
    hazir: ['Açıyorum abi', 'Tamam abi, açıyorum'],
    kasa: ['Bende abi', 'Bana abi'], sen: ['Sizde abi', 'Size abi'],
    al: ['Sizde abi, aldınız', 'Aldınız abi'],
    ver: ['Bende abi, aldım', 'Kasa aldı abi'],
    kasaAl: ['Kasa aldı abi', 'Sizde abi'], kasaVer: ['Kasa verdi abi', 'Biz aldık abi']
  };
  const soyle = k => { $('kl-laf').textContent = Ortak.laf(LAF[k]); };
  const fisim = () => Oda.misafir ? S.banka : B.get();
  const bekle = () => soyle(S.kasa ? 'hazir' : S.pick < 0 ? 'sec' : !S.bet ? 'koy' : 'hazir');
  const name = r => Kart.VAL[r], betting = () => S.phase !== 'open';

  /* Önceki sürümde yarım kalan elin bahsi geri verilir */
  function eskiyiKapat() {
    try { const d = JSON.parse(localStorage.getItem('dort-oyun.kilic')); if (d && !d.seats) { if (d.phase === 'open') B.add(d.bet); localStorage.removeItem('dort-oyun.kilic'); } } catch {}
  }
  /* Aranan kartlar: el bitene kadar çıkmayanlar ve son açılan */
  const aranan = c => K.oyuncular(S).some(p => S.seats[p].pick === c % 13) || (!S.kasa && S.pick === c % 13);
  function mesaj() {
    if (Oda.misafir && S.phase !== 'bet' && !S.last) return 'Bu eli oynamadın';
    if (Oda.misafir && S.phase === 'bet' && S.bet && S.pick >= 0) return 'Kartların açılmasını bekle';
    if (S.phase === 'end') return S.net > 0 ? `${fis(S.net)} kazandın` : S.net < 0 ? `${fis(-S.net)} kaybettin` : 'Başa baş';
    if (S.phase === 'open') return S.kasa ? 'Kasa sensin' : S.won === null ? `${name(S.pick)} aranıyor` : S.won ? `${name(S.pick)} sana geldi` : `${name(S.pick)} kasaya geldi`;
    return S.haber || (S.kasa ? 'Bahisler sana karşı' : S.pick < 0 ? 'Kartını seç' : S.bet ? 'Kartları aç' : 'Bahsini koy');
  }
  const row = (cards) => {
    const from = Math.max(0, cards.length - 6);
    return cards.slice(from).map((c, i, a) => Kart.html(c, (S.phase !== 'bet' && aranan(c) ? 'vuran' : '') + (i === a.length - 1 ? ' yeni' : ''))).join('') || '<div class="kart yer"></div>';
  };
  function draw() {
    const bank = fisim(), bet = betting(), n = S.sides[0].length + S.sides[1].length, broke = bet && bank < 10;
    [0, 1].forEach(s => {
      $('kl-' + s).className = `sira-kart${S.phase !== 'bet' && !S.kasa && S.won === !!s ? ' kazanan-sira' : ''}`;
      $('kl-c' + s).innerHTML = row(S.sides[s]);
      if (n === seen || (S.sides[0].length > S.sides[1].length ? 0 : 1) !== s) $('kl-c' + s).querySelector('.yeni')?.classList.remove('yeni');
    });
    seen = n;
    $('kl-pick').innerHTML = S.kasa ? '' : S.pick < 0 ? '<div class="kart yer"></div>' : `<div class="kart secim"><b>${name(S.pick)}</b></div>`;
    $('kl-msg').textContent = mesaj();
    $('kl-past').innerHTML = S.past.map(x => `<i class="${x > 0 ? 'arti' : x ? 'eksi' : ''}">${x > 0 ? '+' : x ? '−' : '='}</i>`).join('');
    [1, 2, 3].forEach(p => {
      const k = S.seats[p], e = $('kl-p' + p);
      e.className = `yer3${!k.here ? ' bosta' : ''}`;
      e.innerHTML = `<i class="yuz${Oda.im(p)}">${p}</i>${k.kasaci ? '<b>Kasa</b><small>Bahisleri o karşılıyor</small>' : k.here ? `<b><u>${name(k.pick) ?? '?'}</u> ${fis(k.chips)}</b><small>${(k.won ?? null) === null || !k.bet ? k.bet ? `Bahis ${fis(k.bet)}` : 'Bahis yok' : `<span class="${k.won ? 'arti' : 'eksi'}">${k.won ? '+' : '−'}${fis(k.bet)}</span>`}</small>` : '<small>Boş</small>'}`;
    });
    $('kl-ad0').textContent = S.kasa ? 'Kasa (sen)' : 'Kasa'; $('kl-ad1').textContent = S.kasa ? 'Oyuncular' : 'Sen';
    for (const b of $('kl-rol').children) { b.setAttribute('aria-pressed', (b.dataset.k === '1') === S.kasa); b.disabled = !bet; }
    $('kl-rol').hidden = S.phase !== 'bet' || broke || Oda.misafir;
    const son = S.phase === 'end'; $('kl-1').hidden = $('kl-pick').hidden = S.phase === 'bet'; $('kl-ranks').hidden = !bet || broke || S.kasa || son; $('kl-bet').hidden = !bet || broke; $('kl-chips').hidden = $('kl-clear').hidden = S.kasa || son; $('kl-fast').hidden = bet; $('kl-refill').hidden = !broke;
    $('kl-ranks').innerHTML = Kart.VAL.map((v, r) => `<button type="button" data-r="${r}" aria-pressed="${S.pick === r}">${v}</button>`).join('');
    $('kl-chips').innerHTML = Ortak.fisler(bank - S.bet);
    $('kl-bank').textContent = `Fişin ${fis(bank - (bet ? S.bet : 0))}`;
    $('kl-on').textContent = S.kasa ? `Karşıladığın ${fis(S.phase === 'bet' ? K.toplam(S) : S.last)}` : S.phase === 'open' ? `Bahis ${fis(S.last)}` : S.bet ? `Bahis ${fis(S.bet)}` : '';
    $('kl-clear').disabled = !S.bet;
    $('kl-go').disabled = Oda.misafir || S.phase !== 'end' && (S.kasa ? K.toplam(S) > bank : !S.bet || S.pick < 0);
    $('kl-go').textContent = Oda.misafir ? S.phase === 'end' ? 'Yeni el bekleniyor' : 'Bekleniyor' : S.phase === 'end' ? 'Yeni el' : S.kasa && K.toplam(S) > bank ? 'Fişin yetmiyor' : 'Kartları aç';
    $('kl-dialog').hidden = !rules;
    Oda.yay();
  }
  const save = () => { if (!Oda.misafir) kayit.save(S); };
  function hamle(p, e) {
    const k = S.seats[p];
    if (!k?.misafir || S.phase !== 'bet') return;
    if (e.a === 'kart' && Number.isInteger(e.r) && e.r >= 0 && e.r < 13) k.pick = e.r;
    else if (e.a === 'koy' && [10, 50, 100, 500].includes(e.n) && k.bet + e.n <= k.chips) k.bet += e.n;
    else if (e.a === 'sil') k.bet = 0;
    else return;
    save(); draw();
  }
  const sozum = () => soyle(S.net > 0 ? 'al' : 'ver');
  const masa = {
    para: p => S.seats[p].chips, ver(p, n) { S.seats[p].chips += n; save(); draw(); },
    id: 'kilic', yer: [2, 1, 3], hamle, esle: p => q => q === p ? 0 : q === 0 ? p : q,
    degis(p, geldi) { K.misafir(S, p, geldi, Oda.fisi(p)); save(); draw(); },
    gorus(p) {
      const k = S.seats[p], bas = S.phase === 'bet';
      if (!k.misafir) return null;
      const ev = S.kasa ? { here: true, kasaci: true, pick: -1, bet: 0, chips: 0, won: null } : { here: true, pick: S.pick, chips: B.get(), bet: bas ? S.bet : S.last, won: S.won };
      return { phase: S.phase, sides: S.sides, haber: S.haber, kasa: false, pick: k.pick, bet: S.phase === 'open' ? 0 : k.bet, last: k.oynadi, won: k.oynadi ? k.won : null, net: k.oynadi && k.won !== null ? (k.won ? 1 : -1) * k.oynadi : 0, past: k.past, banka: k.chips - (S.phase === 'open' && k.won === null ? k.bet : 0),
        seats: S.seats.map((x, q) => q === p ? ev : q === 0 ? null : x) };
    },
    goster(v) {
      const once = S;
      S = v; rules = false; draw();
      if (v.phase === 'bet') { if (once?.phase !== 'bet' || once.pick !== v.pick || once.bet !== v.bet) bekle(); }
      else if (v.phase === 'end') { if (once?.phase !== 'end' && v.last) sozum(); }
      else soyle(v.sides[0].length > v.sides[1].length ? 'kasa' : 'sen');
    }
  };
  async function go() {
    const id = ++run;
    draw();
    if (Oda.misafir) return;
    while (S.phase === 'open') {
      await Ortak.wait(fast ? 60 : !S.kasa && S.won !== null ? 160 : 520);
      if (id !== run) return;
      const back = K.open(S);
      if (back) B.add(back);
      if (S.phase === 'end') S.bet = !S.kasa && S.last <= B.get() ? S.last : 0;
      save(); draw();
      soyle(S.phase === 'end' ? S.net > 0 ? S.kasa ? 'kasaAl' : 'al' : S.kasa ? 'kasaVer' : 'ver' : (S.sides[0].length > S.sides[1].length) !== S.kasa ? 'kasa' : 'sen');
    }
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="kl-0"><div class="kl-kasa"><p id="kl-ad0"></p><p id="kl-laf" class="laf"></p></div><div id="kl-c0" class="yelpaze"></div></div>
      <div id="kl-mid"><div id="kl-pick"></div><div><p id="kl-msg" role="status"></p><div id="kl-past" class="gecmis" aria-label="Son eller"></div></div></div>
      <div id="kl-1"><p id="kl-ad1"></p><div id="kl-c1" class="yelpaze"></div></div>
      <div id="kl-seats"><div id="kl-p1"></div><div id="kl-p2"></div><div id="kl-p3"></div></div>
      <div id="kl-rol" role="group" aria-label="Yerin"><button type="button" data-k="0">Oyuncu ol</button><button type="button" data-k="1">Kasa ol</button></div>
      <div id="kl-ranks" role="group" aria-label="Kart seç"></div>
      <div class="durum"><b id="kl-bank"></b><p id="kl-on"></p></div>
      <div id="kl-bet"><div id="kl-chips" class="fisler"></div><div class="tuslar"><button type="button" id="kl-clear">Bahsi sil</button><button type="button" id="kl-go" class="ana">Kartları aç</button></div></div>
      <div id="kl-fast" class="tuslar"><button type="button" class="ana">Hızlı aç</button></div>
      <div id="kl-refill" class="tuslar"><button type="button" class="ana">Fişin bitti, ${fis(B.START)} fiş al</button></div>
      <div id="kl-dialog" class="pencere" role="dialog" aria-label="Kılıç kuralları" hidden><div><h2>Kılıç</h2>
        <p>İki taraf vardır: kasa ve oyuncu. Bir kart seç, bahsini koy.</p><p>Kâğıtlar sırayla bir kasaya, bir sana açılır. Seçtiğin kart ilk kimin önüne düşerse o kazanır. Kartın cinsi önemli değildir.</p><p>İlk kâğıt kasaya açılır, onun için kasa biraz avantajlıdır. Kazanınca bahsin kadar alırsın.</p><p>1, 2 ve 3 aynı kâğıda kendi kartıyla koyar. Kasa olursan hepsinin bahsini sen karşılarsın.</p>
        <button type="button" id="kl-shut">Tamam</button></div></div>`;
    tool = Ortak.tool('Kurallar', () => { rules = true; draw(); });
    $('kl-shut').addEventListener('click', () => { rules = false; draw(); });
    /* Biten elin kartları yeni seçimle masadan kalkar */
    const clear = () => { if (S.phase === 'end') K.hazirla(S); };
    $('kl-rol').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !betting()) return; clear(); S.kasa = b.dataset.k === '1'; S.bet = 0; save(); draw(); bekle(); });
    $('kl-ranks').addEventListener('click', e => { const b = e.target.closest('button'); if (b && Oda.misafir) return Oda.gonder({ a: 'kart', r: +b.dataset.r }); if (b && betting()) { clear(); S.pick = +b.dataset.r; save(); draw(); bekle(); } });
    $('kl-chips').addEventListener('click', e => { const n = +(e.target.closest('button')?.dataset.n ?? 0); if (n && Oda.misafir) return Oda.gonder({ a: 'koy', n }); if (n && betting() && S.bet + n <= B.get()) { clear(); S.bet += n; save(); draw(); bekle(); } });
    $('kl-clear').addEventListener('click', () => { if (Oda.misafir) return Oda.gonder({ a: 'sil' }); clear(); S.bet = 0; save(); draw(); bekle(); });
    $('kl-go').addEventListener('click', () => {
      if (S.phase === 'end') { clear(); save(); draw(); return bekle(); }
      const n = K.konan(S);
      if (S.phase !== 'bet' || !n || (!S.kasa && S.pick < 0) || n > B.get()) return;
      B.add(-n); K.start(S); fast = false; save(); go();
    });
    $('kl-fast').addEventListener('click', () => { fast = true; });
    $('kl-refill').addEventListener('click', () => { if (Oda.misafir) return Oda.soyle('Fişim bitti, fiş verir misin?'); B.set(B.START); clear(); S.bet = 0; save(); draw(); bekle(); });
  }
  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      $('kl-refill').firstElementChild.textContent = v ? 'Masa sahibinden fiş iste' : `Fişin bitti, ${fis(B.START)} fiş al`;
      if (v) { S = null; seen = 0; Oda.ac(masa); return masa.goster(v); }
      eskiyiKapat();
      const old = kayit.load();
      S = old ?? K.fresh(); rules = !old; fast = false; seen = S.sides[0].length + S.sides[1].length;
      if (!old) save();
      if (betting() && S.bet > B.get()) S.bet = 0;
      $('back').parentElement.append(tool);
      for (const p of [1, 2, 3]) if (S.seats[p].misafir) K.misafir(S, p, false);
      if (S.phase === 'bet' && !K.oyuncular(S).length) K.hazirla(S);
      Oda.ac(masa);
      if (betting()) bekle();
      go();
    },
    goster: v => masa.goster(v),
    close() { run++; Oda.kapat(); tool.remove(); root.hidden = true; }
  };
})();
