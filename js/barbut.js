/* Barbut ekranı */
const Barbut = (() => {
  const K = BarbutKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id), RAKIP = 'Rakip';
  const kayit = Ortak.store('dort-oyun.barbut', d => Array.isArray(d.dice) && Array.isArray(d.past) && typeof d.phase === 'string' && (d.who === 0 || d.who === 1));
  const LAF = {
    basSen: ['Sizde abi, buyurun', 'Zar sizde abi, atıyosunuz', 'Atıyosunuz abi', 'Buyurun abi, zar sizin'],
    basBen: ['Bende abi, atıyorum', 'Zar bende abi, koyun bahsi', 'Ben atıyorum abi, hayırlısı'],
    cok: ['Ooo abi, büyük oynuyosunuz', 'Yürek var abi sizde', 'Emin misiniz abi?'],
    atSen: ['Atıyosunuz abi', 'Sallayın abi, sallayın', 'Haydi abi, hayırlısı'],
    atBen: ['Atıyorum abi', 'Geliyo abi, geliyo', 'Bismillah abi'],
    bosSen: ['Boş abi, bi daha atın', 'Olmadı abi, sizde hâlâ', 'Yok abi, yine sizde'],
    bosBen: ['Boş abi, yine bende', 'Olmadı abi, bi daha atıyorum'],
    al: ['Aldınız abi, helal olsun', 'Sizde abi, güle güle harcayın', 'Güzel geldi abi, tebrikler'],
    alZar: ['Düştüm abi, zar sizde', 'Benden gitti abi, atıyosunuz'],
    ver: ['Bende abi, bi dahakine artık', 'Bana güldü abi bu sefer', 'Kısmet abi, yine gelir'],
    verZar: ['Düştünüz abi, zar bana geçti', 'Olmadı abi, zar bende artık']
  };
  const soyle = k => { $('bb-laf').textContent = Ortak.laf(LAF[k]); };
  /* Beklerken: zar kimdeyse ona göre */
  const bekle = () => soyle(S.who ? 'basBen' : 'basSen');
  let root, S = null, run = 0, busy = false, shown = null;
  const pair = ([a, b]) => `<span role="img" aria-label="${a} ${b}">${Ortak.zar(a)}${Ortak.zar(b)}</span>`;

  /* view: zarlar dönerken gösterilen eski durum */
  function draw(faces) {
    const V = shown ? shown.S : S, bank = shown ? shown.bank : B.get(), bet = V.phase !== 'roll', broke = bet && bank < 10 && !busy;
    const [a, b] = faces || V.dice, mine = V.who === 0;
    $('bb-dice').innerHTML = Ortak.zar(a, 0, busy ? 'doner' : 'a') + Ortak.zar(b, 0, busy ? 'doner iki' : 'b');
    $('bb-dice').disabled = busy;
    $('bb-dice').setAttribute('aria-label', `Zarları at. Son atış ${V.dice.join(' ve ')}`);
    [0, 1].forEach(p => { $('bb-p' + p).className = `koltuk${V.who === p ? ' sira' : ''}`; });
    $('bb-s0').textContent = `${fis(bank - (bet ? V.bet : 0))} fiş`;
    $('bb-s1').textContent = mine ? 'Karşında' : 'Zar onda';
    const [x, y] = V.dice;
    $('bb-msg').textContent = busy ? mine ? 'Zar atıyorsun' : `${RAKIP} atıyor`
      : V.phase === 'end' ? `${x}-${y}. ${V.won ? `${fis(V.last)} kazandın` : `${fis(V.last)} kaybettin`}`
      : V.phase === 'roll' ? V.rolls ? `${x}-${y} boş, ${mine ? 'yeniden at' : `${RAKIP} yeniden atacak`}` : ''
      : V.bet ? mine ? 'Zara dokun ve at' : 'Zar rakipte, dokun da atsın' : 'Bahsini koy';
    $('bb-past').innerHTML = V.past.map(w => `<i class="${w ? 'arti' : 'eksi'}">${w ? '+' : '−'}</i>`).join('');
    for (const el of root.querySelectorAll('[data-pair]')) el.classList.toggle('geldi', !busy && V.phase === 'end' && el.dataset.pair === [x, y].sort().join(''));
    $('bb-bet').hidden = broke; $('bb-refill').hidden = !broke;
    $('bb-chips').innerHTML = Ortak.fisler(bet && !busy ? bank - V.bet : 0);
    $('bb-clear').disabled = !bet || !V.bet || busy;
    $('bb-go').disabled = busy || (bet && !V.bet);
    $('bb-go').textContent = `${mine ? 'Zarı at' : `${RAKIP} atsın`}${V.bet ? ` (${fis(V.bet)})` : ''}`;
  }
  const save = () => kayit.save(S);

  async function roll() {
    if (busy) return;
    if (S.phase !== 'roll') {
      if (!S.bet || S.bet > B.get()) return;
      B.add(-S.bet); K.start(S);
    }
    const id = ++run;
    do {
      soyle(S.who ? 'atBen' : 'atSen');
      const before = { S: structuredClone(S), bank: B.get() }, a = Ortak.rnd(6) + 1, b = Ortak.rnd(6) + 1;
      /* Sonuç hemen kaydedilir; uygulama kapansa da atış değişmez */
      B.add(K.roll(S, a, b));
      if (S.phase === 'end') S.bet = S.last <= B.get() ? S.last : 0;
      save();
      busy = true; shown = before;
      const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
      for (let i = 0; i < (calm ? 1 : 7); i++) {
        draw(calm ? null : [Ortak.rnd(6) + 1, Ortak.rnd(6) + 1]);
        await Ortak.wait(90);
        if (id !== run) return;
      }
      shown = null; busy = S.phase === 'roll' && S.who === 1; /* Rakip sonuç çıkana kadar kendisi atar */
      draw();
      soyle(S.phase === 'roll' ? S.who ? 'bosBen' : 'bosSen' : S.won ? before.S.who ? 'alZar' : 'al' : before.S.who ? 'ver' : 'verZar');
      if (busy) {
        $('bb-msg').textContent = `${a}-${b} boş, ${RAKIP} yeniden atıyor`;
        await Ortak.wait(900);
        if (id !== run) return;
      }
    } while (busy);
  }
  function init(el) {
    root = el;
    const list = (title, l, c) => `<div class="${c}"><b>${title}</b><div>${l.map(p => `<span data-pair="${p.slice().sort().join('')}">${pair(p)}</span>`).join('')}</div></div>`;
    root.innerHTML = `
      <div id="bb-seats"><div id="bb-p1"><i class="yuz" aria-hidden="true">${RAKIP[0]}</i><b>${RAKIP}</b><span id="bb-s1"></span></div><div id="bb-p0"><i class="yuz" aria-hidden="true">S</i><b>Sen</b><span id="bb-s0"></span></div></div>
      <div id="bb-table"><div class="cuha"></div><p id="bb-laf" class="laf"></p><button type="button" id="bb-dice"></button><p id="bb-msg" role="status"></p><div id="bb-past" class="gecmis" aria-label="Son eller"></div></div>
      <div id="bb-list">${list('Atan kazanır', K.WIN, 'iyi')}${list('Atan kaybeder', K.LOSE, 'kotu')}</div>
      <div id="bb-bet"><div id="bb-chips" class="fisler"></div><div class="tuslar"><button type="button" id="bb-clear">Bahsi sil</button><button type="button" id="bb-go" class="ana"></button></div></div>
      <div id="bb-refill" class="tuslar"><button type="button" class="ana">Fişin bitti, ${fis(B.START)} fiş al</button></div>`;
    $('bb-chips').addEventListener('click', e => {
      const n = +(e.target.closest('button')?.dataset.n ?? 0);
      if (!n || busy || S.phase === 'roll' || S.bet + n > B.get()) return;
      S.phase = 'bet'; S.bet += n; save(); draw();
      if (S.bet >= 500) soyle('cok'); else bekle();
    });
    $('bb-clear').addEventListener('click', () => { if (S.phase !== 'roll') { S.phase = 'bet'; S.bet = 0; save(); draw(); bekle(); } });
    $('bb-go').addEventListener('click', roll);
    $('bb-dice').addEventListener('click', roll);
    $('bb-refill').addEventListener('click', () => { B.set(B.START); S.phase = 'bet'; S.bet = 0; save(); draw(); bekle(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      S = kayit.load() ?? K.fresh();
      if (S.phase !== 'roll' && S.bet > B.get()) S.bet = 0;
      draw(); bekle();
    },
    close() { run++; busy = false; shown = null; root.hidden = true; }
  };
})();
