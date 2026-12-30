/* Barbut ekranı */
const Barbut = (() => {
  const K = BarbutKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id);
  const kayit = Ortak.store('dort-oyun.barbut', d => Array.isArray(d.dice) && Array.isArray(d.past) && Array.isArray(d.seats) && Array.isArray(d.sec) && !!d.tip && typeof d.phase === 'string');
  /* Karşıdakinin lafları; # gelen zarın adı */
  const LAF = {
    sec: ['Serinizi söyleyin abi', 'Dört çift seçin abi'],
    bas: ['Evet beyler, alışverişler', 'Bahisler abi', 'Koyuyosunuz abi'],
    tek: ['Tek zar atıyoruz abi', 'Büyük atan başlar abi'],
    tekSen: ['Siz başlıyosunuz abi', 'Büyük sizde, atıyosunuz abi'],
    tekO: ['Büyük bende, atıyorum abi', 'Ben başlıyorum abi'],
    atSen: ['Atıyosunuz abi', 'Sizde abi'],
    atO: ['Atıyorum abi', 'Bende abi'],
    bosSen: ['#, boş. Sizde abi', '#. Boş abi, atıyosunuz'],
    bosO: ['#, boş. Bende abi', '#. Boş abi, atıyorum'],
    al: ['#! Kazandınız abi', '# geldi, aldınız abi', '#! Sizin abi'],
    ver: ['#. Olmadı abi', '# geldi, verdiniz abi', '#. Bu el bende abi'],
    zarSen: ['#. Zar düştü abi, sizde', '#, zar düşer abi. Atıyosunuz abi'],
    izle: ['# geldi abi, el bitti']
  };
  const ad = p => Masa.ad(p);
  const adi = z => K.AD[K.kod(...z)];
  const soyle = (k, z) => { $('bb-laf').textContent = Ortak.laf(LAF[k]).replace('#', z ? adi(z) : ''); };
  let root, tool, kural = false, secim = false, S = null, run = 0, busy = false, shown = null, atis = null, sonAtis = 0;

  /* Eski kuralla yarım kalan elin bahsi geri verilir */
  function eskiyiKapat() {
    try { const d = JSON.parse(localStorage.getItem('dort-oyun.barbut')); if (d && !d.tip) { if (d.phase === 'roll') B.add(d.bet); localStorage.removeItem('dort-oyun.barbut'); } } catch {}
  }
  /* Zarı atan iki kişi; misafirin telefonunda herkes kendini 0 görür. benim: iki kişilikte kaçıncı seri benim */
  const cift = V => [V.who, V.kars];
  const benim = V => K.iki(V) ? cift(V).indexOf(0) : -1;
  const seciyor = V => V.phase === 'bet' && benim(V) >= 0 && V.sec[benim(V)].length < K.BOY;
  const taraf = y => y > 0 ? 'Atana' : 'Karşıya';
  const zarlar = c => Ortak.zar(Math.floor(c / 10)) + Ortak.zar(c % 10);

  function durum(V) {
    const t = benim(V), kars = cift(V)[t === 1 ? 0 : 1], z = K.zorunlu(V, 0);
    const haber = Masa.adla(V.haber).replace('Karşına yenisi oturdu', `${ad(kars)} yeni fişle oturdu`);
    if (!K.iki(V)) return haber || (z > 0 ? 'Zar sende, sen atansın' : z ? `${ad(V.who)} atan, sen karşısın` : `${ad(V.who)} atan, ${ad(V.kars)} karşı`);
    if (t < 0) return 'Yeni el bekleniyor';
    if (seciyor(V)) return haber || `Karşında ${ad(kars)} var, serini seç`;
    if (V.seats[kars]?.misafir && V.seats[kars].chips < 10) return `Fişi bitti: ${ad(kars)}`;
    if (!K.hazir(V)) return `${ad(kars)} serisini seçiyor`;
    return haber || `Karşında ${ad(kars)} var`;
  }

  /* faces: zarlar yuvarlanırken görünen yüzler; shown: o sırada ekranda kalan eski durum */
  function draw(faces) {
    if (busy) Masa.sil($('bb-kutla'));
    const V = shown ? shown.S : S, bank = Oda.misafir ? V.banka : shown ? shown.bank : B.get(), bet = V.phase !== 'roll', broke = bet && bank < 10 && !busy, son = V.phase === 'end';
    const [a, b] = faces || V.dice, tek = !!atis?.tek && !!shown || !!V.atis?.tek, atan = V.sira, iki = K.iki(V), t = benim(V), [x, y] = V.dice, yanim = Math.max(0, t), elde = iki && V.phase !== 'roll' ? 0 : V.sira;
    [1, 2, 3].forEach(p => {
      const k = V.seats[p], el = $('bb-p' + p);
      el.hidden = iki && !k.here;
      el.className = `hs${!k.here ? ' yok' : !tek && elde === p ? ' sira' : ''}${k.here && Masa.insan(p) ? ' insan' : ''}${son && k.son > 0 ? ' alan' : ''}`;
      Masa.yaz(el.children[0], k.here ? Masa.yuz(p) : '');
      Masa.yaz(el.children[1], `<b>${k.here ? ad(p) : 'Boş'}</b><span>${k.here ? fis(k.chips) : '–'}</span>`);
      const rol = p === V.who && !iki ? '<b class="art">Atan</b>' : p === V.who || p === V.kars ? '<b class="el">Karşı</b>' : k.bet ? `<b>${taraf(k.yan)}</b>` : '';
      Masa.yaz(el.children[2], !k.here ? '' : son ? k.son ? `<b class="${k.son > 0 ? 'kazanc' : 'rest'}">${k.son > 0 ? '+' : '−'}${fis(Math.abs(k.son))}</b>` : '' : rol);
      Masa.yaz(el.children[3], k.here && k.bet && !son ? `${Masa.yigin(k.bet)}<b>${fis(k.bet)}</b>` : '');
    });
    $('bb-seats').classList.toggle('tek', [1, 2, 3].filter(p => !$('bb-p' + p).hidden).length < 2);
    $('bb-dice').className = busy ? `atiliyor k${tek ? 0 : atan}` : '';
    $('bb-dice').innerHTML = Ortak.zar(a, 0, 'a') + Ortak.zar(b, 0, 'b');
    $('bb-dice').disabled = kilit(V) || son;
    $('bb-dice').setAttribute('aria-label', `Zarları at. Son atış ${V.dice.join(' ve ')}`);
    $('bb-msg').textContent = busy ? tek ? 'Tek zar atılıyor' : atan ? `${ad(atan)} atıyor` : 'Zar atıyorsun'
      : son ? !V.last ? `${adi(V.dice)}. Bu eli oynamadın` : `${adi(V.dice)}. ${V.net > 0 ? `${fis(V.net)} kazandın` : `${fis(-V.net)} kaybettin`}`
      : V.phase === 'roll' ? `${V.rolls ? `${adi(V.dice)}, boş. ` : iki ? `Tek zar ${x}-${y}. ` : ''}Sıra${V.sira ? `: ${ad(V.sira)}` : ' sende'}` : durum(V);
    $('bb-msg').classList.toggle('kazandi-yazi', !busy && son && V.net > 0);
    $('bb-past').innerHTML = V.past.map(h => `<i class="${h.r > 0 ? 'arti' : 'eksi'}">${h.z.slice().sort((p, q) => q - p).join('-')}</i>`).join('');

    /* İki kişide üstte senin serin, altta karşınınki; klasikte zarı atana kazandıran ve kaybettiren zarlar */
    $('bb-list').innerHTML = [yanim, 1 - yanim].map((s, i) => {
      const l = iki ? V.sec[s] : [K.WIN, K.LOSE][i], alt = !iki ? '' : `<small>${l.length === K.BOY ? `36 atışta ${K.sans(l)}` : `${l.length} / ${K.BOY}`}</small>`;
      const ad = !iki ? ['Kazandırır', 'Kaybettirir'][i] : t < 0 ? ad(cift(V)[s]) : i ? 'Karşının serisi' : 'Senin serin';
      return `<div class="${i ? 'kotu' : 'iyi'}"><b>${ad}${alt}</b><div>${Array.from({ length: K.BOY }, (_, j) => l[j] ? `<span data-pair="${l[j]}" class="${!busy && son && l[j] === K.kod(x, y) ? 'geldi' : ''}" role="img" aria-label="${K.AD[l[j]]}">${zarlar(l[j])}</span>` : '<span class="yok"></span>').join('')}</div></div>`;
    }).join('');
    $('bb-list').disabled = busy || t < 0 || V.phase === 'roll' || (Oda.misafir && son);
    $('bb-list').setAttribute('aria-label', iki ? 'Serini değiştir' : 'Kazandıran ve kaybettiren zarlar');

    Masa.yaz($('bb-bank'), Masa.kunye(Masa.yuz(0), 'Sen', fis(bank - (bet ? V.bet : 0))));
    const koydum = bet ? son ? 0 : V.bet : V.bet || V.last;
    Masa.yaz($('bb-koz'), koydum ? `${Masa.yigin(koydum)}<b>${fis(koydum)}</b>` : '');
    $('bb-seri').textContent = Math.abs(V.seri) > 1 ? `${Math.abs(V.seri)} el üst üste ${V.seri > 0 ? 'kazandın' : 'kaybettin'}` : V.phase === 'bet' && t >= 0 && V.sec[t].length === K.BOY ? 'Değiştirmek için serine dokun' : '';
    $('bb-yan').hidden = broke || son || iki || !!K.zorunlu(V, 0);
    for (const d of $('bb-yan').children) { d.setAttribute('aria-pressed', +d.dataset.y === V.yan); d.disabled = !bet || busy; }
    /* Tipi masa sahibi seçer; iki misafir gelince oyun kendiliğinden klasik olur */
    $('bb-tip').hidden = Oda.misafir || broke || K.kalabalik(V);
    for (const d of $('bb-tip').children) { d.setAttribute('aria-pressed', d.dataset.tip === V.tip); d.disabled = !bet || busy; }
    for (const d of root.querySelectorAll('[data-kural]')) d.hidden = d.dataset.kural !== V.tip;
    $('bb-dialog').hidden = !kural;
    $('bb-bet').hidden = broke; $('bb-refill').hidden = !broke;
    $('bb-chips').innerHTML = Ortak.fisler(bet && !busy ? bank - V.bet : 0);
    $('bb-clear').disabled = !bet || !V.bet || busy;
    const sor = seciyor(V), kac = V.bet ? ` (${fis(V.bet)})` : '';
    $('bb-go').disabled = !sor && kilit(V);
    $('bb-go').textContent = sor ? 'Serini seç' : son ? Oda.misafir ? 'Yeni el bekleniyor' : 'Yeni el'
      : iki && V.phase === 'bet' ? Oda.misafir ? V.bet ? 'Başlaması bekleniyor' : 'Bahsini koy' : `Tek zar at${kac}`
      : (V.sira ? `${ad(V.sira)} atsın` : 'Zarı at') + (iki || V.sira ? '' : kac);
    secimCiz(V, t);
    Oda.yay();
  }

  /* Seri seçme penceresi: 21 zarın hepsi, Farsça adıyla */
  function secimCiz(V, t) {
    const acik = secim && t >= 0 && V.phase === 'bet' && !kural;
    $('bb-secim').hidden = !acik;
    if (!acik) return;
    const l = V.sec[t], bot = !Oda.misafir && !V.seats[V.kars].misafir, o = bot ? [] : V.sec[1 - t], dolu = l.length === K.BOY, es = l.filter(K.es).length === K.ES;
    $('bb-hepsi').innerHTML = K.HEPSI.slice().reverse().map(c => `<button type="button" data-c="${c}" aria-pressed="${l.includes(c)}" class="${o.includes(c) ? 'onun' : ''}" ${!l.includes(c) && (o.includes(c) || dolu || (es && K.es(c))) ? 'disabled' : ''}><span>${zarlar(c)}</span><small>${K.AD[c]}</small></button>`).join('');
    $('bb-kac').textContent = dolu ? `Serin tamam, 36 atışta ${K.sans(l)} kez gelir` : `${l.length} / ${K.BOY} seçtin${es ? ', eş zar en çok 3' : ''}`;
    $('bb-tamam').textContent = dolu ? 'Tamam' : 'Sonra seçerim';
  }

  /* Zarı sırası gelen atar, bilgisayarınki kendiliğinden atılır. İki kişide eli ve tek zarı masa sahibi başlatır */
  const kilit = V => busy || (V.phase === 'end' ? Oda.misafir : V.phase === 'roll' ? V.sira !== 0 && (Oda.misafir || Oda.insan(V.sira))
    : K.iki(V) ? Oda.misafir || !V.bet || !K.hazir(V) : Oda.misafir ? V.sira !== 0 || (!V.bet && V.banka >= 10) || V.evBekle : Oda.insan(V.sira) || !V.bet);
  const save = () => { if (!Oda.misafir) kayit.save(S); };
  const evBekle = () => !!K.zorunlu(S, 0) && !S.bet;
  const basla = () => { if (S.phase === 'bet') soyle(seciyor(S) ? 'sec' : 'bas'); };
  function hamle(p, e) {
    const k = S.seats[p];
    if (busy || !k?.misafir) return;
    if (e.a === 'zar' && S.sira === p) {
      if (S.phase === 'roll') return at();
      if (S.phase === 'bet' && !K.iki(S) && (k.bet || k.chips < 10) && !evBekle()) return klasikAt();
    }
    if (S.phase === 'roll') return;
    if (e.a === 'koy' && [10, 50, 100, 500].includes(e.n) && k.bet + e.n <= k.chips) k.bet += e.n;
    else if (e.a === 'sil') k.bet = 0;
    else if (e.a === 'yan' && !K.zorunlu(S, p)) k.yan = e.y > 0 ? 1 : -1;
    else if (e.a !== 'sec' || !K.degistir(S, p, e.c)) return;
    save(); draw();
  }
  const masa = {
    para: p => S.seats[p].chips, ver(p, n) { S.seats[p].chips += n; save(); if (!busy) draw(); },
    id: 'barbut', yer: [2, 1, 3], hamle, esle: p => q => q === p ? 0 : q === 0 ? p : q,
    degis(p, geldi) {
      const tip = S.tip;
      K.misafir(S, p, geldi, Oda.fisi(p)); save();
      if (busy) return;
      draw();
      if (S.tip !== tip) basla();
      if (!geldi && S.phase === 'roll' && S.sira === p) at();
    },
    gorus(p) {
      const V = shown ? shown.S : S, m = this.esle(p), k = V.seats[p], y = V.phase, ters = K.iki(V) && p === V.kars;
      if (!k?.misafir) return null;
      const ev = { here: true, chips: (shown ? shown.bank : B.get()) - (y === 'roll' ? 0 : V.bet), bet: y === 'roll' ? V.last : V.bet, yan: V.yan, son: y === 'end' ? V.net : 0 }, cevir = z => ters ? [z[1], z[0]] : z;
      return { phase: y, tip: V.tip, who: m(V.who), kars: m(V.kars), sec: V.sec, bet: k.bet, last: y === 'end' ? Math.abs(k.son) : k.bet, yan: k.yan, sira: m(V.sira), degisti: V.degisti, evBekle: !shown && evBekle(), dice: V.rolls || y !== 'roll' ? V.dice : cevir(V.dice), rolls: V.rolls, past: k.past, seri: k.ust ?? 0, net: k.son, haber: V.haber,
        banka: k.chips - (y === 'roll' ? k.bet : 0), mesgul: busy, atis: shown ? { ...atis, z: atis.tek ? cevir(atis.z) : atis.z } : null, seats: V.seats.map((x, q) => q === p ? ev : q === 0 ? null : x) };
    },
    async goster(v) {
      const id = ++run, once = S;
      S = v; busy = v.mesgul;
      const t = benim(v);
      if (seciyor(v) && !v.sec[t].length && !(once?.phase === 'bet' && benim(once) >= 0)) secim = true;
      if (v.atis && v.atis.n !== sonAtis) { sonAtis = v.atis.n; soyle(v.atis.tek ? 'tek' : v.sira ? 'atO' : 'atSen'); draw(v.atis.z); return salla(v.atis.z, id); }
      draw();
      if (once?.atis && !v.atis) sonuc(once.atis.tek);
      else if (v.phase === 'bet' && (once?.phase !== 'bet' || once.tip !== v.tip || seciyor(once) !== seciyor(v))) basla();
    }
  };
  function yeniEl() { if (S.phase === 'end') K.hazirla(S); }

  /* Kazanılan fiş karşıdan sana, kaybedilen senden karşıya gider */
  function odes() {
    if (S.phase !== 'end' || !S.last || !S.net) return;
    const o = $('bb-p' + (S.kars || S.who)), kars = o && !o.hidden ? o : $('bb-seats'), m = $('bb-table');
    Masa.kay(m, S.net > 0 ? kars : $('bb-bank'), S.net > 0 ? $('bb-bank') : kars, Math.abs(S.net));
    if (S.net > 0) Masa.kutla($('bb-kutla'), 'Kazandın!', `+${fis(S.net)}`, adi(S.dice));
  }
  const sonuc = (tek, acilis) => {
    if (!tek && !acilis) odes();
    if (tek) return soyle(S.sira ? 'tekO' : 'tekSen');
    if (S.phase === 'roll') return soyle(S.sira ? 'bosO' : 'bosSen', S.dice);
    soyle(!S.last ? 'izle' : S.degisti && !S.who ? 'zarSen' : S.net > 0 ? 'al' : 'ver', S.dice);
  };
  /* Zarlar atanın yerinden masaya yuvarlanır; yüzler yavaşlayarak döner, sonunda gelen zar kalır */
  async function salla(son, id) {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return true;
    const z = $('bb-dice').children;
    for (const ms of [60, 60, 70, 80, 90, 110, 140, 170]) {
      for (const e of z) e.style.backgroundPosition = `${Ortak.rnd(6) * 20}% 0%`;
      await Ortak.wait(ms);
      if (id !== run) return false;
    }
    son.forEach((n, i) => { z[i].style.backgroundPosition = `${(n - 1) * 20}% 0%`; });
    await Ortak.wait(320);
    return id === run;
  }
  const insanSira = () => !S.sira || Oda.insan(S.sira);

  function dokun() {
    if (!busy && seciyor(S)) { secim = true; return draw(); }
    if (kilit(S)) return;
    if (Oda.misafir) return Oda.gonder({ a: 'zar' });
    if (S.phase === 'end') { yeniEl(); save(); draw(); return basla(); }
    if (S.phase === 'bet') return K.iki(S) ? tekAt() : klasikAt();
    at();
  }
  function klasikAt() {
    if (S.bet > B.get()) return;
    B.add(-S.bet); K.start(S); save(); at();
  }
  /* El başlar: iki taraf birer tek zar atar, büyük atan başlar */
  async function tekAt() {
    if (S.bet > B.get()) return;
    const id = ++run;
    busy = true;
    /* Sonuç hemen kaydedilir; uygulama kapansa da atış değişmez */
    B.add(-S.bet); K.start(S); save();
    const sonra = S.sira;
    for (const z of S.tek) {
      shown = { S: { ...structuredClone(S), sira: 0 }, bank: B.get() }; atis = { n: Date.now(), z, tek: true };
      soyle('tek'); draw(z);
      if (!await salla(z, id)) return;
      if (z[0] === z[1]) { $('bb-laf').textContent = `${z[0]}-${z[1]} eşit abi, bir daha`; await Ortak.wait(800); if (id !== run) return; }
    }
    shown = null; busy = false; S.sira = sonra;
    busy = !insanSira(); draw(); sonuc(true);
    $('bb-msg').textContent = `Tek zar ${S.dice.join('-')}. ${S.sira ? `${ad(S.sira)} başlıyor` : 'Sen başlıyorsun'}`;
    if (!busy) return;
    await Ortak.wait(1100);
    if (id === run) { busy = false; at(); }
  }
  async function at() {
    if (busy || S.phase !== 'roll') return;
    const id = ++run;
    do {
      soyle(S.sira ? 'atO' : 'atSen');
      const before = { S: structuredClone(S), bank: B.get() }, a = Ortak.rnd(6) + 1, b = Ortak.rnd(6) + 1;
      B.add(K.roll(S, a, b));
      if (S.phase === 'end') S.bet = S.last <= B.get() ? S.last : 0;
      save();
      busy = true; shown = before; atis = { n: Date.now(), z: [a, b] };
      draw([a, b]);
      if (!await salla([a, b], id)) return;
      shown = null; busy = S.phase === 'roll' && !insanSira();
      draw(); sonuc();
      if (busy) {
        $('bb-msg').textContent = `${adi([a, b])}, boş. Sıra: ${ad(S.sira)}`;
        await Ortak.wait(1100);
        if (id !== run) return;
      }
    } while (busy);
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="bb-table"><div class="masa" aria-hidden="true"></div>
        <div id="bb-seats">${[1, 2, 3].map(p => `<div id="bb-p${p}"><i class="hs-yuz"></i><p class="hs-ad"></p><div class="hs-soz"></div><div class="hs-bet"></div></div>`).join('')}</div>
        <p id="bb-laf" class="laf"></p><button type="button" id="bb-dice"></button><p id="bb-msg" role="status"></p><div id="bb-past" class="gecmis" aria-label="Son zarlar"></div><div id="bb-kutla" class="kutla" aria-hidden="true"></div></div>
      <button type="button" id="bb-list"></button>
      <div class="durum"><div id="bb-bank" class="kunye"></div><div id="bb-koz" class="bahis"></div><span id="bb-seri"></span></div>
      <div id="bb-tip" role="group" aria-label="Kaç kişi oynanacak"><button type="button" data-tip="iki">2 kişi, seri seç</button><button type="button" data-tip="klasik">4 kişi, klasik</button></div>
      <div id="bb-yan" role="group" aria-label="Kimden yanasın"><button type="button" data-y="1">Atana koy</button><button type="button" data-y="-1">Karşıya koy</button></div>
      <div id="bb-bet"><div id="bb-chips" class="fisler"></div><div class="tuslar"><button type="button" id="bb-clear">Bahsi sil</button><button type="button" id="bb-go" class="ana"></button></div></div>
      <div id="bb-refill" class="tuslar"><button type="button" class="ana"></button></div>
      <div id="bb-secim" class="pencere" role="dialog" aria-label="Serini seç" hidden><div><h2>Serini seç</h2><p id="bb-kac" role="status"></p><div id="bb-hepsi"></div><button type="button" id="bb-tamam"></button></div></div>
      <div id="bb-dialog" class="pencere" role="dialog" aria-label="Barbut kuralları" hidden><div><h2>Barbut</h2>
        <div data-kural="iki"><p>İki kişi oynarken sen dört çift zar seçersin, karşındaki de başka dört çift. En çok üçü eş zar olabilir.</p>
        <p>Önce tek zar atılır, büyük atan başlar. Sonra zar sırayla atılır.</p>
        <p>Kim atarsa atsın, senin serinden gelirse sen, onun serisinden gelirse o kazanır. İkisinde de yoksa boştur, zar öbürüne geçer.</p>
        <p>3-3 gibi eş zar 36 atışta 1, 6-5 gibi zar 2 kez gelir. Bilgisayar seninki kadar eş zar seçer, şansınız eşit olur.</p></div>
        <div data-kural="klasik"><p>İkiden çok kişi varsa klasik barbut oynanır. Zarı iki kişi atar: atan ve karşı. Boş gelirse zar öbürüne geçer.</p>
        <p>Zarı kim atarsa 6-6, 5-5, 3-3, 6-5 ile o kazanır; 4-4, 2-2, 1-1, 2-1 ile kaybeder.</p>
        <p>Atan kazanırsa zar onda kalır. Kaybederse karşı atan olur; yalnız 2-1 ile kaybeder ya da karşı 6-5 atarsa yerler değişmez.</p>
        <p>Zar sende değilken atana ya da karşıya koyarsın.</p></div>
        <p>Kazanınca bahsin kadar alırsın.</p>
        <button type="button" id="bb-shut">Tamam</button></div></div>`;
    tool = Ortak.tool('Kurallar', () => { kural = true; draw(); });
    $('bb-shut').addEventListener('click', () => { kural = false; draw(); });
    $('bb-list').addEventListener('click', () => { if (busy || S.phase === 'roll') return; if (!Oda.misafir) { yeniEl(); save(); } secim = true; draw(); });
    $('bb-tamam').addEventListener('click', () => { secim = false; draw(); basla(); });
    $('bb-hepsi').addEventListener('click', e => {
      const c = +(e.target.closest('button')?.dataset.c ?? 0);
      if (!c) return;
      if (Oda.misafir) return Oda.gonder({ a: 'sec', c });
      if (!busy && K.degistir(S, 0, c)) { save(); draw(); }
    });
    $('bb-chips').addEventListener('click', e => {
      const n = +(e.target.closest('button')?.dataset.n ?? 0);
      if (n && !busy && S.phase !== 'roll') { Masa.sil($('bb-kutla')); Masa.kay($('bb-table'), e.target, $('bb-koz').parentElement, n); }
      if (n && Oda.misafir) return Oda.gonder({ a: 'koy', n });
      if (!n || busy || S.phase === 'roll' || S.bet + n > B.get()) return;
      yeniEl(); S.bet += n; save(); draw();
    });
    $('bb-yan').addEventListener('click', e => { const y = +(e.target.closest('button')?.dataset.y ?? 0); if (y && Oda.misafir) return Oda.gonder({ a: 'yan', y }); if (!y || busy || S.phase === 'roll') return; yeniEl(); if (!K.zorunlu(S, 0)) S.yan = y; save(); draw(); });
    $('bb-tip').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.tip; if (!t || t === S.tip || busy || Oda.misafir || !K.tipSec(S, t)) return; secim = seciyor(S); save(); draw(); basla(); });
    $('bb-clear').addEventListener('click', () => { if (Oda.misafir) return Oda.gonder({ a: 'sil' }); if (S.phase !== 'roll') { yeniEl(); S.bet = 0; save(); draw(); } });
    $('bb-go').addEventListener('click', dokun);
    $('bb-dice').addEventListener('click', dokun);
    $('bb-refill').addEventListener('click', () => { if (Oda.misafir) return Oda.soyle('Fişim bitti, fiş verir misin?'); B.set(B.START); yeniEl(); S.bet = 0; save(); draw(); });
  }
  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      $('bb-refill').firstElementChild.textContent = v ? 'Masa sahibinden fiş iste' : `Fişin bitti, ${fis(B.START)} fiş al`;
      kural = secim = false; shown = null; atis = null;
      if (v) { S = null; sonAtis = v.atis?.n ?? 0; Oda.ac(masa); return masa.goster(v); }
      eskiyiKapat();
      S = kayit.load();
      S ??= K.fresh();
      if (S.phase !== 'roll' && S.bet > B.get()) S.bet = 0;
      for (const p of [1, 2, 3]) if (S.seats[p].misafir) K.misafir(S, p, false);
      secim = seciyor(S) && !S.sec[0].length;
      Oda.ac(masa);
      draw();
      if (S.phase === 'bet') basla(); else if (S.phase === 'roll') soyle(S.sira ? 'atO' : 'atSen'); else sonuc(false, true);
      $('back').parentElement.append(tool);
    },
    goster: v => masa.goster(v),
    close() { run++; Masa.sil($('bb-kutla')); Oda.kapat(); busy = false; shown = null; tool.remove(); root.hidden = true; }
  };
})();
