/* Barbut ekranı */
const Barbut = (() => {
  const K = BarbutKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id);
  const kayit = Ortak.store('dort-oyun.barbut', d => Array.isArray(d.dice) && Array.isArray(d.past) && Array.isArray(d.seats) && 'kars' in d && typeof d.phase === 'string');
  const LAF = {
    basSen: ['Evet beyler, alışverişler', 'Sıra sizde abi', 'Atıyosunuz abi'],
    basO: ['Evet beyler, alışverişler', 'Bende abi', 'Ben atıyorum abi'],
    atSen: ['Atıyosunuz abi', 'Sizde abi'],
    atO: ['Atıyorum abi', 'Bende abi'],
    bosSen: ['Boş abi, sizde', 'Boş abi, atıyosunuz'],
    bosO: ['Boş abi, bende', 'Boş abi, atıyorum'],
    al: ['Aldınız abi', 'Sizin abi'],
    ver: ['Verdiniz abi', 'Olmadı abi'],
    zarSen: ['Zar düşer abi, sıra sizde', 'Zar düştü abi, atıyosunuz'],
    zarO: ['Zar düşer abi, sıra bende', 'Zar düştü abi, bende']
  };
  const soyle = k => { $('bb-laf').textContent = Ortak.laf(LAF[k]); };
  let root, tool, kural = false, S = null, run = 0, busy = false, shown = null;

  /* Önceki sürümde yarım kalan elin bahsi geri verilir */
  function eskiyiKapat() {
    try { const d = JSON.parse(localStorage.getItem('dort-oyun.barbut')); if (d && !d.seats) { if (d.phase === 'roll') B.add(d.bet); localStorage.removeItem('dort-oyun.barbut'); } } catch {}
  }
  const taraf = y => y > 0 ? 'Atana' : 'Karşıya';

  /* faces: zarlar yuvarlanırken görünen yüzler; shown: o sırada ekranda kalan eski durum */
  function draw(faces) {
    const V = shown ? shown.S : S, bank = shown ? shown.bank : B.get(), bet = V.phase !== 'roll', broke = bet && bank < 10 && !busy, son = V.phase === 'end';
    const atan = V.sira, [a, b] = faces || V.dice, ben = (son ? V.who : V.sira) === 0, zorla = K.zorunlu(V, 0), elde = busy ? V.sira : son ? V.who : V.sira;
    [1, 2, 3].forEach(p => {
      const k = V.seats[p], el = $('bb-p' + p);
      el.className = `yer3${!k.here ? ' bosta' : elde === p ? ' sira' : ''}`;
      el.innerHTML = k.here ? `<i class="yuz">${p}</i><b>${fis(k.chips)}</b><small>${son ? `<span class="${k.son > 0 ? 'arti' : 'eksi'}">${k.son > 0 ? '+' : '−'}${fis(Math.abs(k.son))}</span>` : `${p === V.who ? '<em>Atan</em>' : p === V.kars ? '<em>Karşı</em>' : taraf(k.yan)} ${fis(k.bet)}`}</small>` : `<i class="yuz">${p}</i><small>Boş</small>`;
    });
    $('bb-dice').className = busy ? `atiliyor k${atan}` : '';
    $('bb-dice').innerHTML = Ortak.zar(a, 0, 'a') + Ortak.zar(b, 0, 'b');
    $('bb-dice').disabled = busy || (bet && !son && !V.bet);
    $('bb-dice').setAttribute('aria-label', `Zarları at. Son atış ${V.dice.join(' ve ')}`);
    const [x, y] = V.dice;
    $('bb-msg').textContent = busy ? atan ? `${atan} atıyor` : 'Zar atıyorsun'
      : son ? `${x}-${y}. ${V.net > 0 ? `${fis(V.net)} kazandın` : `${fis(-V.net)} kaybettin`}`
      : V.phase === 'roll' && V.rolls ? `${x}-${y} boş, ${ben ? 'zar sana geçti' : `zar ${V.sira} numaraya geçti`}`
      : V.haber || (zorla > 0 ? 'Zar sende, sen atansın' : zorla ? `${V.who} atan, karşısında sen varsın` : `${V.who} atan, ${V.kars} karşı`);
    $('bb-msg').classList.toggle('kazandi-yazi', !busy && son && V.net > 0);
    $('bb-past').innerHTML = V.past.map(h => `<i class="${h.r > 0 ? 'arti' : 'eksi'}">${h.z.slice().sort((p, q) => q - p).join('-')}</i>`).join('');
    for (const el of root.querySelectorAll('[data-pair]')) el.classList.toggle('geldi', !busy && son && el.dataset.pair === [x, y].sort().join(''));
    $('bb-bank').textContent = `Fişin ${fis(bank - (bet ? V.bet : 0))}`;
    $('bb-seri').textContent = Math.abs(V.seri) > 1 ? `${Math.abs(V.seri)} el üst üste ${V.seri > 0 ? 'kazandın' : 'kaybettin'}` : '';
    $('bb-yan').hidden = broke || son || !!zorla;
    for (const d of $('bb-yan').children) { d.setAttribute('aria-pressed', +d.dataset.y === V.yan); d.disabled = !bet || busy; }
    $('bb-dialog').hidden = !kural;
    $('bb-bet').hidden = broke; $('bb-refill').hidden = !broke;
    $('bb-chips').innerHTML = Ortak.fisler(bet && !busy ? bank - V.bet : 0);
    $('bb-clear').disabled = !bet || !V.bet || busy;
    $('bb-go').disabled = busy || (bet && !son && !V.bet);
    $('bb-go').textContent = `${son ? 'Yeni el' : ben ? 'Zarı at' : `${V.sira} atsın`}${V.bet && !son ? ` (${fis(V.bet)})` : ''}`;
  }
  const save = () => kayit.save(S);
  /* Sonraki elin bahisleri; son bahis hazır bekler */
  function yeniEl() { if (S.phase !== 'end') return; K.hazirla(S); }

  async function roll() {
    if (busy) return;
    /* Biten elden sonra önce masanın yeni bahisleri görünür */
    if (S.phase === 'end') { yeniEl(); save(); draw(); return soyle(S.who ? 'basO' : 'basSen'); }
    if (S.phase === 'bet') {
      if (!S.bet || S.bet > B.get()) return;
      B.add(-S.bet); K.start(S);
    }
    const id = ++run;
    do {
      soyle(S.sira ? 'atO' : 'atSen');
      const before = { S: structuredClone(S), bank: B.get() }, a = Ortak.rnd(6) + 1, b = Ortak.rnd(6) + 1;
      /* Sonuç hemen kaydedilir; uygulama kapansa da atış değişmez */
      B.add(K.roll(S, a, b));
      if (S.phase === 'end') S.bet = S.last <= B.get() ? S.last : 0;
      save();
      busy = true; shown = before;
      draw([a, b]);
      /* Zarlar atanın yerinden masaya yuvarlanır; yüzler yavaşlayarak döner, sonunda gelen zar kalır */
      if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
        const z = $('bb-dice').children;
        for (const ms of [60, 60, 70, 80, 90, 110, 140, 170]) {
          for (const e of z) e.style.backgroundPosition = `${Ortak.rnd(6) * 20}% 0%`;
          await Ortak.wait(ms);
          if (id !== run) return;
        }
        [a, b].forEach((n, i) => { z[i].style.backgroundPosition = `${(n - 1) * 20}% 0%`; });
        await Ortak.wait(320);
        if (id !== run) return;
      }
      shown = null; busy = S.phase === 'roll' && S.sira > 0; /* Zar bilgisayardaysa kendisi atar */
      draw();
      soyle(S.phase === 'roll' ? S.sira ? 'bosO' : 'bosSen' : S.degisti && !S.who ? 'zarSen' : S.won ? 'al' : 'ver');
      if (busy) {
        $('bb-msg').textContent = `${a}-${b} boş, zar ${S.sira} numaraya geçti`;
        await Ortak.wait(800);
        if (id !== run) return;
      }
    } while (busy);
  }
  function init(el) {
    root = el;
    const list = (title, l, c) => `<div class="${c}"><b>${title}</b><div>${l.map(p => `<span data-pair="${p.slice().sort().join('')}" role="img" aria-label="${p.join(' ')}">${p.map(n => Ortak.zar(n)).join('')}</span>`).join('')}</div></div>`;
    root.innerHTML = `
      <div id="bb-table"><div class="cuha"></div>
        <div id="bb-seats"><div id="bb-p1"></div><div id="bb-p2"></div><div id="bb-p3"></div></div>
        <p id="bb-laf" class="laf"></p><button type="button" id="bb-dice"></button><p id="bb-msg" role="status"></p><div id="bb-past" class="gecmis" aria-label="Son zarlar"></div></div>
      <div id="bb-list">${list('Kazandırır', K.WIN, 'iyi')}${list('Kaybettirir', K.LOSE, 'kotu')}</div>
      <div class="durum"><b id="bb-bank"></b><span id="bb-seri"></span></div>
      <div id="bb-yan" role="group" aria-label="Kimden yanasın"><button type="button" data-y="1">Atana koy</button><button type="button" data-y="-1">Karşıya koy</button></div>
      <div id="bb-bet"><div id="bb-chips" class="fisler"></div><div class="tuslar"><button type="button" id="bb-clear">Bahsi sil</button><button type="button" id="bb-go" class="ana"></button></div></div>
      <div id="bb-refill" class="tuslar"><button type="button" class="ana">Fişin bitti, ${fis(B.START)} fiş al</button></div>
      <div id="bb-dialog" class="pencere" role="dialog" aria-label="Barbut kuralları" hidden><div><h2>Barbut</h2>
        <p>Masaya istenen kadar kişi oturur, zarı iki kişi atar: atan ve karşı. Burada sen ve en çok 3 kişi var.</p>
        <p>Önce atan atar. Boş gelirse zar öbürüne geçer, sonuç çıkana kadar sırayla atılır.</p>
        <p>Zarı kim atarsa 6-6, 5-5, 3-3, 6-5 ile o kazanır; 4-4, 2-2, 1-1, 2-1 ile kaybeder.</p>
        <p>Atan kazanırsa zar onda kalır. Kaybederse karşı atan olur; yalnız 1-2 ile kaybeder ya da karşı 6-5 atarsa yerler değişmez.</p>
        <p>Zar sende değilken atana ya da karşıya koyarsın. Kazanınca bahsin kadar alırsın.</p>
        <button type="button" id="bb-shut">Tamam</button></div></div>`;
    tool = Ortak.tool('Kurallar', () => { kural = true; draw(); });
    $('bb-shut').addEventListener('click', () => { kural = false; draw(); });
    $('bb-chips').addEventListener('click', e => {
      const n = +(e.target.closest('button')?.dataset.n ?? 0);
      if (!n || busy || S.phase === 'roll' || S.bet + n > B.get()) return;
      yeniEl(); S.bet += n; save(); draw();
    });
    $('bb-yan').addEventListener('click', e => { const y = +(e.target.closest('button')?.dataset.y ?? 0); if (!y || busy || S.phase === 'roll') return; yeniEl(); if (!K.zorunlu(S, 0)) S.yan = y; save(); draw(); });
    $('bb-clear').addEventListener('click', () => { if (S.phase !== 'roll') { yeniEl(); S.bet = 0; save(); draw(); } });
    $('bb-go').addEventListener('click', roll);
    $('bb-dice').addEventListener('click', roll);
    $('bb-refill').addEventListener('click', () => { B.set(B.START); yeniEl(); S.bet = 0; save(); draw(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      eskiyiKapat();
      S = kayit.load();
      S ??= K.fresh();
      if (S.phase !== 'roll' && S.bet > B.get()) S.bet = 0;
      draw(); soyle(S.sira ? 'basO' : 'basSen');
      $('back').parentElement.append(tool);
    },
    close() { run++; busy = false; shown = null; kural = false; tool.remove(); root.hidden = true; }
  };
})();
