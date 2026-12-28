/* Barbut ekranı */
const Barbut = (() => {
  const K = BarbutKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id);
  const kayit = Ortak.store('dort-oyun.barbut', d => Array.isArray(d.dice) && Array.isArray(d.past) && Array.isArray(d.seats) && Array.isArray(d.sec) && typeof d.phase === 'string');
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
    izle: ['# geldi abi, el bitti']
  };
  const adi = z => K.AD[K.kod(...z)];
  const soyle = (k, z) => { $('bb-laf').textContent = Ortak.laf(LAF[k]).replace('#', z ? adi(z) : ''); };
  let root, tool, kural = false, secim = false, S = null, run = 0, busy = false, shown = null, atis = null, sonAtis = 0;

  /* Eski kuralla yarım kalan elin bahsi geri verilir */
  function eskiyiKapat() {
    try { const d = JSON.parse(localStorage.getItem('dort-oyun.barbut')); if (d && !d.sec) { if (d.phase === 'roll') B.add(d.bet); localStorage.removeItem('dort-oyun.barbut'); } } catch {}
  }
  /* İki taraf: [masa sahibi, karşısı]. Misafirin telefonunda herkes kendini 0 görür */
  const iki = V => V.iki ?? [0, V.kars];
  const benim = V => iki(V).indexOf(0);
  const kime = n => n ? ['', "1'e", "2'ye", "3'e"][n] : 'Sana';
  const zarlar = c => Ortak.zar(Math.floor(c / 10)) + Ortak.zar(c % 10);

  function durum(V) {
    const t = benim(V), kars = iki(V)[t === 1 ? 0 : 1];
    if (V.phase !== 'bet') return '';
    if (t >= 0 && V.sec[t].length < K.BOY) return V.haber || `Karşında ${kars} var, serini seç`;
    if (!K.hazir(V)) return t < 0 ? 'Seriler seçiliyor' : `${kars} serisini seçiyor`;
    return V.haber || (t < 0 ? `${iki(V).join(' ile ')} atışacak` : `Karşında ${kars} var`);
  }

  /* faces: zarlar yuvarlanırken görünen yüzler; shown: o sırada ekranda kalan eski durum */
  function draw(faces) {
    const V = shown ? shown.S : S, bank = Oda.misafir ? V.banka : shown ? shown.bank : B.get(), bet = V.phase !== 'roll', broke = bet && bank < 10 && !busy, son = V.phase === 'end';
    const [a, b] = faces || V.dice, tek = !!atis?.tek && !!shown || !!V.atis?.tek, atan = V.sira, t = benim(V), [x, y] = V.dice, yanim = t < 0 ? V.yan > 0 ? 0 : 1 : t;
    [1, 2, 3].forEach(p => {
      const k = V.seats[p], el = $('bb-p' + p), oyuncu = iki(V).includes(p);
      el.className = `yer3${!k.here ? ' bosta' : V.phase === 'roll' && !tek && V.sira === p ? ' sira' : ''}`;
      el.innerHTML = k.here ? `<i class="yuz${Oda.im(p)}">${p}</i><b>${fis(k.chips)}</b><small>${son ? !k.son ? 'Oynamadı' : `<span class="${k.son > 0 ? 'arti' : 'eksi'}">${k.son > 0 ? '+' : '−'}${fis(Math.abs(k.son))}</span>` : `${oyuncu ? '<em>Karşı</em>' : k.bet ? kime(iki(V)[k.yan > 0 ? 0 : 1]) : 'Bahis yok'} ${k.bet ? fis(k.bet) : ''}`}</small>` : `<i class="yuz">${p}</i><small>Boş</small>`;
    });
    $('bb-dice').className = busy ? `atiliyor k${tek ? 0 : atan}` : '';
    $('bb-dice').innerHTML = Ortak.zar(a, 0, 'a') + Ortak.zar(b, 0, 'b');
    $('bb-dice').disabled = kilit(V) || son;
    $('bb-dice').setAttribute('aria-label', `Zarları at. Son atış ${V.dice.join(' ve ')}`);
    $('bb-msg').textContent = busy ? tek ? 'Tek zar atılıyor' : atan ? `${atan} atıyor` : 'Zar atıyorsun'
      : son ? !V.last ? `${adi(V.dice)}. Bu eli oynamadın` : `${adi(V.dice)}. ${V.net > 0 ? `${fis(V.net)} kazandın` : `${fis(-V.net)} kaybettin`}`
      : V.phase === 'roll' ? `${V.rolls ? `${adi(V.dice)}, boş` : `Tek zar ${x}-${y}`}. Zar ${V.sira ? `${V.sira} numarada` : 'sende'}` : durum(V);
    $('bb-msg').classList.toggle('kazandi-yazi', !busy && son && V.net > 0);
    $('bb-past').innerHTML = V.past.map(h => `<i class="${h.r > 0 ? 'arti' : 'eksi'}">${h.z.slice().sort((p, q) => q - p).join('-')}</i>`).join('');

    /* Üstte senin tarafının serisi, altta karşınınki */
    $('bb-list').innerHTML = [yanim, 1 - yanim].map((s, i) => {
      const l = V.sec[s], n = iki(V)[s], ad = n ? t < 0 ? `${n} numara` : 'Karşının serisi' : 'Senin serin';
      return `<div class="${i ? 'kotu' : 'iyi'}"><b>${ad}<small>${l.length === K.BOY ? `36 atışta ${K.sans(l)}` : `${l.length} / ${K.BOY}`}</small></b><div>${Array.from({ length: K.BOY }, (_, j) => l[j] ? `<span data-pair="${l[j]}" class="${!busy && son && l[j] === K.kod(x, y) ? 'geldi' : ''}" role="img" aria-label="${K.AD[l[j]]}">${zarlar(l[j])}</span>` : '<span class="yok"></span>').join('')}</div></div>`;
    }).join('');
    $('bb-list').disabled = busy || t < 0 || V.phase === 'roll' || (Oda.misafir && son);
    $('bb-list').setAttribute('aria-label', 'Serini değiştir');

    $('bb-bank').textContent = `Fişin ${fis(bank - (bet ? V.bet : 0))}`;
    $('bb-seri').textContent = Math.abs(V.seri) > 1 ? `${Math.abs(V.seri)} el üst üste ${V.seri > 0 ? 'kazandın' : 'kaybettin'}` : V.phase === 'bet' && t >= 0 && V.sec[t].length === K.BOY ? 'Değiştirmek için serine dokun' : '';
    $('bb-yan').hidden = broke || son || t >= 0;
    if (t < 0) for (const d of $('bb-yan').children) { const g = +d.dataset.y; d.textContent = `${kime(iki(V)[g > 0 ? 0 : 1])} koy`; d.setAttribute('aria-pressed', g === V.yan); d.disabled = !bet || busy; }
    $('bb-dialog').hidden = !kural;
    $('bb-bet').hidden = broke; $('bb-refill').hidden = !broke;
    $('bb-chips').innerHTML = Ortak.fisler(bet && !busy ? bank - V.bet : 0);
    $('bb-clear').disabled = !bet || !V.bet || busy;
    const sor = V.phase === 'bet' && t >= 0 && V.sec[t].length < K.BOY;
    $('bb-go').disabled = !sor && kilit(V);
    $('bb-go').textContent = sor ? 'Serini seç' : son ? Oda.misafir ? 'Yeni el bekleniyor' : 'Yeni el' : V.phase === 'bet' ? Oda.misafir ? V.bet ? 'Başlaması bekleniyor' : 'Bahsini koy' : `Tek zar at${V.bet ? ` (${fis(V.bet)})` : ''}` : V.sira ? `${V.sira} atsın` : 'Zarı at';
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

  /* Eli ve tek zarı masa sahibi başlatır, sonra zarı sırası gelen atar; bilgisayarınki kendiliğinden atılır */
  const kilit = V => busy || (V.phase === 'end' ? Oda.misafir : V.phase === 'roll' ? V.sira !== 0 && (Oda.misafir || Oda.insan(V.sira)) : Oda.misafir || !V.bet || !K.hazir(V));
  const save = () => { if (!Oda.misafir) kayit.save(S); };
  const basla = () => { if (S.phase !== 'bet') return; const t = benim(S); soyle(t >= 0 && S.sec[t].length < K.BOY ? 'sec' : 'bas'); };
  function hamle(p, e) {
    const k = S.seats[p];
    if (busy || !k?.misafir) return;
    if (e.a === 'zar' && S.sira === p && S.phase === 'roll') return at();
    if (S.phase === 'roll') return;
    if (e.a === 'koy' && [10, 50, 100, 500].includes(e.n) && k.bet + e.n <= k.chips) k.bet += e.n;
    else if (e.a === 'sil') k.bet = 0;
    else if (e.a === 'yan' && p !== S.kars) k.yan = e.y > 0 ? 1 : -1;
    else if (e.a !== 'sec' || !K.degistir(S, p, e.c)) return;
    save(); draw();
  }
  const masa = {
    para: p => S.seats[p].chips, ver(p, n) { S.seats[p].chips += n; save(); if (!busy) draw(); },
    id: 'barbut', yer: [2, 1, 3], hamle, esle: p => q => q === p ? 0 : q === 0 ? p : q,
    degis(p, geldi) {
      K.misafir(S, p, geldi, Oda.fisi(p)); save();
      if (busy) return;
      draw();
      if (!geldi && S.phase === 'roll' && S.sira === p) at();
    },
    gorus(p) {
      const V = shown ? shown.S : S, m = this.esle(p), k = V.seats[p], y = V.phase, kars = p === V.kars;
      if (!k?.misafir) return null;
      const ev = { here: true, chips: (shown ? shown.bank : B.get()) - (y === 'roll' ? 0 : V.bet), bet: y === 'roll' ? V.last : V.bet, yan: 1, son: y === 'end' ? V.net : 0 }, cevir = z => kars ? [z[1], z[0]] : z;
      return { phase: y, iki: [m(0), m(V.kars)], sec: V.sec, bet: k.bet, last: y === 'end' ? Math.abs(k.son) : k.bet, yan: k.yan, sira: m(V.sira), dice: V.rolls ? V.dice : cevir(V.dice), rolls: V.rolls, past: k.past, seri: k.ust ?? 0, net: k.son, haber: V.haber,
        banka: k.chips - (y === 'roll' ? k.bet : 0), mesgul: busy, atis: shown ? { ...atis, z: atis.tek ? cevir(atis.z) : atis.z } : null, seats: V.seats.map((x, q) => q === p ? ev : q === 0 ? null : x) };
    },
    async goster(v) {
      const id = ++run, once = S;
      S = v; busy = v.mesgul;
      const t = benim(v);
      if (v.phase === 'bet' && t >= 0 && !v.sec[t].length && !(once?.phase === 'bet' && benim(once) >= 0)) secim = true;
      if (v.atis && v.atis.n !== sonAtis) { sonAtis = v.atis.n; soyle(v.atis.tek ? 'tek' : v.sira ? 'atO' : 'atSen'); draw(v.atis.z); return salla(v.atis.z, id); }
      draw();
      if (once?.atis && !v.atis) sonuc(once.atis.tek);
      else if (v.phase === 'bet' && (once?.phase !== 'bet' || (t >= 0 && v.sec[t].length === K.BOY && once.sec[t].length < K.BOY))) basla();
    }
  };
  function yeniEl() { if (S.phase === 'end') K.hazirla(S); }

  const sonuc = tek => {
    if (tek) return soyle(S.sira ? 'tekO' : 'tekSen');
    if (S.phase === 'roll') return soyle(S.sira ? 'bosO' : 'bosSen', S.dice);
    soyle(!S.last ? 'izle' : S.net > 0 ? 'al' : 'ver', S.dice);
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
    const t = benim(S);
    if (!busy && S.phase === 'bet' && t >= 0 && S.sec[t].length < K.BOY) { secim = true; return draw(); }
    if (kilit(S)) return;
    if (Oda.misafir) return Oda.gonder({ a: 'zar' });
    if (S.phase === 'end') { yeniEl(); save(); draw(); return basla(); }
    if (S.phase === 'bet') return tekAt();
    at();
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
    $('bb-msg').textContent = `Tek zar ${S.dice.join('-')}. ${S.sira ? `${S.sira} başlıyor` : 'Sen başlıyorsun'}`;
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
        $('bb-msg').textContent = `${adi([a, b])}, boş. Zar ${S.sira} numarada`;
        await Ortak.wait(1100);
        if (id !== run) return;
      }
    } while (busy);
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="bb-table"><div class="cuha"></div>
        <div id="bb-seats"><div id="bb-p1"></div><div id="bb-p2"></div><div id="bb-p3"></div></div>
        <p id="bb-laf" class="laf"></p><button type="button" id="bb-dice"></button><p id="bb-msg" role="status"></p><div id="bb-past" class="gecmis" aria-label="Son zarlar"></div></div>
      <button type="button" id="bb-list"></button>
      <div class="durum"><b id="bb-bank"></b><span id="bb-seri"></span></div>
      <div id="bb-yan" role="group" aria-label="Kimden yanasın"><button type="button" data-y="1"></button><button type="button" data-y="-1"></button></div>
      <div id="bb-bet"><div id="bb-chips" class="fisler"></div><div class="tuslar"><button type="button" id="bb-clear">Bahsi sil</button><button type="button" id="bb-go" class="ana"></button></div></div>
      <div id="bb-refill" class="tuslar"><button type="button" class="ana"></button></div>
      <div id="bb-secim" class="pencere" role="dialog" aria-label="Serini seç" hidden><div><h2>Serini seç</h2><p id="bb-kac" role="status"></p><div id="bb-hepsi"></div><button type="button" id="bb-tamam"></button></div></div>
      <div id="bb-dialog" class="pencere" role="dialog" aria-label="Barbut kuralları" hidden><div><h2>Barbut</h2>
        <p>Sen dört çift zar seçersin, karşındaki de başka dört çift. En çok üçü eş zar olabilir.</p>
        <p>Önce herkes tek zar atar, büyük atan başlar. Sonra zar sırayla atılır.</p>
        <p>Kim atarsa atsın, senin serinden gelirse sen, onun serisinden gelirse o kazanır. İkisinde de yoksa boştur, zar öbürüne geçer.</p>
        <p>Kazanınca bahsin kadar alırsın. Kaybeden rakip kalkar, sıradaki gelir. Öteki oyuncular iki taraftan birine koyar.</p>
        <p>3-3 gibi eş zar 36 atışta 1, 6-5 gibi zar 2 kez gelir. Bilgisayar seninki kadar eş zar seçer, şansınız eşit olur.</p>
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
      if (n && Oda.misafir) return Oda.gonder({ a: 'koy', n });
      if (!n || busy || S.phase === 'roll' || S.bet + n > B.get()) return;
      yeniEl(); S.bet += n; save(); draw();
    });
    $('bb-yan').addEventListener('click', e => { const y = +(e.target.closest('button')?.dataset.y ?? 0); if (y && Oda.misafir) Oda.gonder({ a: 'yan', y }); });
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
      secim = S.phase === 'bet' && !S.sec[0].length;
      Oda.ac(masa);
      draw();
      if (S.phase === 'bet') basla(); else if (S.phase === 'roll') soyle(S.sira ? 'atO' : 'atSen'); else sonuc();
      $('back').parentElement.append(tool);
    },
    goster: v => masa.goster(v),
    close() { run++; Oda.kapat(); busy = false; shown = null; tool.remove(); root.hidden = true; }
  };
})();
