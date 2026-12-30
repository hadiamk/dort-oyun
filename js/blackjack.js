/* Blackjack ekranı */
const Blackjack = (() => {
  const K = BlackjackKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id);
  const kayit = Ortak.store('dort-oyun.blackjack', d => Array.isArray(d.shoe) && Array.isArray(d.seats) && Array.isArray(d.dealer) && typeof d.phase === 'string');
  let root, tool, S = null, run = 0, ayar = false, gorulen = null;
  const BEN = { Kazandı: 'Kazandın', Kaybetti: 'Kaybettin', Battı: 'Battın', Çekildi: 'Çekildin' };

  /* Önceki sürümde yarım kalan elin bahsi geri verilir */
  function eskiyiKapat() {
    try {
      const d = JSON.parse(localStorage.getItem('dort-oyun.blackjack'));
      if (d && !d.seats) { if (d.phase === 'play' || d.phase === 'dealer') B.add(d.hands.reduce((s, h) => s + h.bet, 0)); localStorage.removeItem('dort-oyun.blackjack'); }
    } catch {}
  }

  /* Misafirin fişi masa sahibinin telefonunda, kendi koltuğunda durur */
  const fisim = () => Oda.misafir ? S.kasa : B.get(), ekle = n => { if (!Oda.misafir) B.add(n); };
  const count = c => { const t = K.total(c); return t.soft && t.n < 21 ? `${t.n - 10} / ${t.n}` : t.n; };
  const betting = () => S.phase === 'bet' || S.phase === 'end';
  /* Son çizimden sonra gelen kartlar kartlıktan kayarak gelir */
  let simdi = {};
  const yeniMi = (yer, i) => gorulen && i >= (gorulen[yer] ?? 0) ? 'yeni' : '';
  const elim = (h, yer) => { simdi[yer] = h.c.length; return `<div class="elim">${h.c.map((c, i) => Kart.html(c, yeniMi(yer, i))).join('')}</div>`; };

  function koltuk(p) {
    const k = S.seats[p], sira = S.phase === 'play' && S.turn === p;
    const bekliyor = betting() && k.misafir && k.koy ? fis(k.koy) : 'Bekliyor', bahis = k.hands.reduce((s, h) => s + h.bet, 0);
    if (!k.here) return `<div class="koltuk bosta"><i class="halka"></i><small>Boş</small></div>`;
    return `<div class="koltuk${sira ? ' sira' : ''}"><div class="eller e${k.hands.length}">${k.hands.map((h, i) => `<div class="${sira && i === S.at && k.hands.length > 1 ? 'aktif' : ''}">${k.hands.length > 1 ? '' : elim(h, p + '-' + i)}${h.c.length ? `<b>${count(h.c)}</b>` : ''}</div>`).join('')}</div>
      <span class="kunye${Masa.insan(p) ? ' insan' : ''}">${Masa.kunye(Masa.yuz(p), Masa.ad(p), k.gidiyor && S.phase === 'end' ? 'Kalkıyor' : k.hands.length ? fis(bahis) : bekliyor)}</span>
      <em class="${/Kazan|Black/.test(k.hands[0]?.res) ? 'iyi' : /Kaybet|Bat/.test(k.hands[0]?.res) ? 'kotu' : ''}">${k.hands.length > 1 && S.phase === 'end' ? k.hands.map(h => h.res).filter((x, i, a) => a.indexOf(x) === i).join(', ') : k.hands.length > 1 ? 'Böldü' : k.hands[0]?.res ?? ''}</em></div>`;
  }

  function mesaj() {
    if (S.phase === 'end') {
      if (!S.seats[0].hands.length) return S.bet ? 'Bahsin hazır' : 'Bahsini koy';
      const s = S.net > 0 ? `${fis(S.net)} kazandın` : S.net < 0 ? `${fis(-S.net)} kaybettin` : 'Bahsin geri geldi';
      return s;
    }
    if (S.phase === 'deal') return S.yeni ? 'Yeni deste, kartlar karıldı' : Masa.adla(S.haber) || 'Kartlar dağıtılıyor';
    if (S.phase === 'ins') return S.sor?.includes(0) ?? true ? 'Sigorta ister misin?' : 'Sigorta soruluyor';
    if (S.phase === 'play') return S.turn ? `${Masa.ad(S.turn)} oynuyor` : K.canSplit(S, fisim()) ? 'İkili geldi, bölebilirsin' : 'Sıra sende';
    if (S.phase === 'dealer') return 'Kasa oynuyor';
    return S.bet ? Oda.misafir ? 'Dağıtılmasını bekle' : '' : 'Bahsini koy';
  }

  function draw() {
    const bank = fisim(), hide = ['deal', 'ins', 'play'].includes(S.phase), bet = betting(), mine = S.phase === 'play' && !S.turn, ben = S.seats[0].hands;
    simdi = { kasa: S.dealer.length, acik: !hide };
    const son = S.shoe.length <= K.kesme(S.decks);
    $('bj-shoe').innerHTML = `<span>${S.decks} deste, ${S.shoe.length} kart kaldı</span><i style="--k:${S.shoe.length / S.decks / 52};--c:${K.kesme(S.decks) / S.decks / 52}"></i><small>${son || S.want !== S.decks ? 'Bu elden sonra deste değişecek' : `Desteyi değiştirmeye ${S.shoe.length - K.kesme(S.decks)} kart`}</small>`;
    $('bj-dealer').innerHTML = `<div id="bj-kasa" class="hs${S.phase === 'dealer' ? ' sira' : ''}"><i class="hs-yuz">${Yuzler.ciz('krupiye')}</i><p class="hs-ad"><b>Kasa</b><span>${S.dealer.length ? hide ? K.worth(S.dealer[0]) : count(S.dealer) : '–'}</span></p><div class="hs-soz">${!hide && K.natural(S.dealer) ? '<b class="art">Blackjack</b>' : !hide && K.total(S.dealer).n > 21 ? '<b class="rest">Battı</b>' : ''}</div></div><div class="elim">${S.dealer.map((c, i) => Kart.html(hide && i ? null : c, i === 1 && !hide && gorulen && !gorulen.acik ? 'cevir' : yeniMi('kasa', i))).join('') || '<div class="kart yer"></div><div class="kart yer"></div>'}</div><div id="bj-kutu" style="--k:${S.shoe.length / S.decks / 52}" aria-hidden="true"><i></i></div>`;
    $('bj-seats').innerHTML = [1, 2, 3].map(koltuk).join('');
    $('bj-hands').className = `kac${Math.min(4, ben.length)}`;
    $('bj-hands').innerHTML = ben.length ? ben.map((h, i) => `<div class="bjel${mine && i === S.at ? ' aktif' : ''}${/Kazan|Black/.test(h.res) ? ' kazandi' : h.res === 'Battı' ? ' batti' : ''}">${elim(h, '0-' + i)}
      <p class="toplam">${h.c.length ? `<b>${count(h.c)}</b> ` : ''}${h.res ? `<strong>${BEN[h.res] ?? h.res}</strong>` : `<span class="bahis">${Masa.yigin(h.bet)}${fis(h.bet)}</span>`}</p></div>`).join('') : '<div class="bjel"><div class="elim"><div class="kart yer"></div><div class="kart yer"></div></div><p class="toplam">' + (S.bet ? `<span class="bahis">${Masa.yigin(S.bet)}${fis(S.bet)}</span>` : 'Bahsini koy') + '</p></div>';
    Masa.yaz($('bj-bank'), Masa.kunye(Masa.yuz(0), 'Sen', fis(bank - (bet ? S.bet : 0))));
    $('bj-msg').textContent = mesaj();
    const broke = bet && bank < K.EN_AZ, ins = S.phase === 'ins' && (S.sor?.includes(0) ?? true);
    $('bj-bet').hidden = !bet || broke; $('bj-play').hidden = bet || ins; $('bj-ins').hidden = !ins; $('bj-refill').hidden = !broke;
    $('bj-chips').innerHTML = Ortak.fisler(Math.min(bank, K.EN_COK) - S.bet);
    $('bj-clear').disabled = !S.bet; $('bj-deal').disabled = !S.bet || Oda.misafir;
    $('bj-deal').textContent = Oda.misafir ? S.bet ? `Bahis ${fis(S.bet)}` : 'Bahis yok' : S.bet ? `Dağıt (${fis(S.bet)})` : 'Dağıt';
    for (const b of $('bj-play').children) b.disabled = !mine;
    if (mine) { $('bj-double').disabled = !K.canDouble(S, bank); $('bj-split').disabled = !K.canSplit(S, bank); $('bj-fold').disabled = !K.canFold(S); }
    $('bj-yes').textContent = `Sigorta al (${fis(S.last / 2)})`; $('bj-yes').disabled = bank < S.last / 2;
    tool.textContent = `${S.want} deste`;
    $('bj-split').classList.toggle('parla', mine && K.canSplit(S, bank));
    /* Yeni kart kartlığın ağzından başlar */
    const agiz = $('bj-kutu').lastElementChild.getBoundingClientRect();
    for (const k of root.querySelectorAll('.yeni')) { const r = k.getBoundingClientRect(); k.style.setProperty('--dx', `${agiz.left + agiz.width / 2 - r.left - r.width / 2}px`); k.style.setProperty('--dy', `${agiz.top - r.top}px`); }
    gorulen = simdi;
    Oda.yay();
    $('bj-ayar').hidden = !ayar;
    for (const b of $('bj-deste').children) b.setAttribute('aria-pressed', +b.dataset.d === S.want);
  }
  /* El kazanılınca ortada kazanç yazar */
  function kutla() {
    const bj = S.seats[0].hands[0]?.res === 'Blackjack', kasa = $('bj-kasa'), el = $('bj-hands');
    if (S.net > 0) { Masa.kutla($('bj-kutla'), bj ? 'Blackjack!' : 'Kazandın!', `+${fis(S.net)}`); Masa.kay($('bj-table'), kasa, el, S.net); }
    else { Masa.sil($('bj-kutla')); if (S.net < 0) Masa.kay($('bj-table'), el, kasa, -S.net); }
  }
  const save = () => { if (!Oda.misafir) kayit.save(S); };
  function hamle(p, e) {
    const k = S.seats[p];
    if (!k?.misafir) return;
    if (betting()) {
      if (e.a === 'koy' && [10, 50, 100, 500].includes(e.n) && k.koy + e.n <= Math.min(k.chips, K.EN_COK)) k.koy += e.n;
      else if (e.a === 'sil') k.koy = 0;
      else return;
      save(); return draw();
    }
    if (e.a === 'sig' && S.phase === 'ins') { B.add(K.insure(S, !!e.e, p)); if (S.phase === 'end') { again(); kutla(); } return go(); }
    if (S.phase !== 'play' || S.turn !== p || !(['hit', 'stand'].includes(e.a) || (e.a === 'double' && K.canDouble(S, 0)) || (e.a === 'split' && K.canSplit(S, 0)) || (e.a === 'fold' && K.canFold(S)))) return;
    K.act(S, e.a); go();
  }
  const masa = {
    para: p => S.seats[p].chips, ver(p, n) { S.seats[p].chips += n; save(); draw(); },
    id: 'blackjack', yer: [2, 1, 3], hamle, esle: p => q => q === p ? 0 : q === 0 ? p : q,
    degis(p, geldi) { B.add(K.misafir(S, p, geldi, Oda.fisi(p))); if (S.phase === 'end') again(); go(); },
    gorus(p) {
      const m = this.esle(p), k = S.seats[p];
      if (!k.misafir) return null;
      const kapali = ['deal', 'ins', 'play'].includes(S.phase);
      return { ...S, shoe: { length: S.shoe.length }, dealer: S.dealer.map((c, i) => kapali && i ? null : c), seats: S.seats.map((_, q) => q === 0 ? { ...k } : q === p ? { ...S.seats[0], misafir: true, koy: S.bet } : S.seats[q]), turn: m(S.turn), sor: (S.sor ?? []).map(m),
        bet: betting() ? k.koy : 0, last: k.son, net: k.net, ins: k.ins, kasa: k.chips };
    },
    goster(v) {
      const once = S?.phase;
      S = v;
      if (v.phase === 'deal' && once !== 'deal') { gorulen = { acik: false }; Masa.sil($('bj-kutla')); }
      draw();
      if (v.phase === 'end' && once && once !== 'end' && v.seats[0].hands.length) kutla();
    }
  };
  /* Son bahis hazır bekler, tek dokunuşla yeni el başlar */
  function again() { if (S.phase === 'end' && !S.bet) S.bet = S.last <= B.get() ? S.last : 0; }

  async function go() {
    if (Oda.misafir) return draw();
    const id = ++run;
    again(); save(); draw();
    while (K.bekler(S)) {
      await Ortak.wait(S.phase === 'deal' ? S.n ? 240 : 450 : S.phase === 'dealer' ? S.dealer.length === 2 || K.total(S.dealer).n > 11 ? 950 : 700 : 560);
      if (id !== run) return;
      B.add(K.step(S)); again(); save(); draw();
      if (S.phase === 'end') kutla();
    }
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="bj-shoe"></div>
      <div id="bj-table"><div class="masa" aria-hidden="true"></div>
        <div id="bj-dealer"></div>
        <div id="bj-seats"></div>
        <div id="bj-hands"></div>
        <div id="bj-kutla" class="kutla" aria-hidden="true"></div>
      </div>
      <div class="durum"><div id="bj-bank" class="kunye"></div><p id="bj-msg" role="status"></p></div>
      <div id="bj-bet"><div id="bj-chips" class="fisler"></div><div class="tuslar"><button type="button" id="bj-clear">Bahsi sil</button><button type="button" id="bj-deal" class="ana"></button></div></div>
      <div id="bj-play" class="tuslar bes"><button type="button" data-do="hit" class="ana">Kart çek</button><button type="button" data-do="stand" class="ana">Dur</button><button type="button" id="bj-double" data-do="double">Katla</button><button type="button" id="bj-split" data-do="split">Böl</button><button type="button" id="bj-fold" data-do="fold">Çekil</button></div>
      <div id="bj-ins" class="tuslar"><button type="button" id="bj-no">İstemem</button><button type="button" id="bj-yes" class="ana"></button></div>
      <div id="bj-refill" class="tuslar"><button type="button" class="ana">Fişin bitti, ${fis(B.START)} fiş al</button></div>
      <div id="bj-ayar" class="pencere" role="dialog" aria-label="Deste ve kurallar" hidden><div><h2>Kaç deste?</h2>
        <div id="bj-deste" class="kac dortlu">${K.DESTE.map(n => `<button type="button" data-d="${n}">${n}</button>`).join('')}</div>
        <p>Destenin dörtte üçü oynanınca kesme kartı gelir, o el bitince deste değişir. Sen değiştirirsen sıradaki elde yeni deste gelir.</p>
        <p>Blackjack 3'e 2 öder. Kasa 17'de durur. Bahis ${K.EN_AZ} ile ${fis(K.EN_COK)} arası. Sigorta 2'ye 1 öder. Çekilirsen bahsinin yarısı geri gelir. En çok 4 ele bölünür, bölünen aslara tek kart gelir.</p>
        <button type="button" id="bj-kapat">Tamam</button></div></div>`;
    tool = Ortak.tool('', () => { ayar = true; draw(); });
    $('bj-kapat').addEventListener('click', () => { ayar = false; draw(); });
    $('bj-deste').addEventListener('click', e => { const n = +(e.target.closest('button')?.dataset.d ?? 0); if (n) { S.want = n; save(); draw(); } });
    $('bj-chips').addEventListener('click', e => {
      const n = +(e.target.closest('button')?.dataset.n ?? 0);
      if (n && betting()) Masa.kay($('bj-table'), e.target, $('bj-hands').querySelector('.toplam'), n);
      if (Oda.misafir) { if (n) Oda.gonder({ a: 'koy', n }); return; }
      if (n && betting() && S.bet + n <= Math.min(B.get(), K.EN_COK)) { S.bet += n; save(); draw(); }
    });
    $('bj-clear').addEventListener('click', () => { if (Oda.misafir) return Oda.gonder({ a: 'sil' }); S.bet = 0; save(); draw(); });
    $('bj-deal').addEventListener('click', () => {
      if (Oda.misafir || !betting() || !S.bet || S.bet > B.get()) return;
      Masa.sil($('bj-kutla')); gorulen = { acik: false }; B.add(K.deal(S)); go();
    });
    $('bj-play').addEventListener('click', e => {
      const what = e.target.closest('button')?.dataset.do;
      if (S.phase !== 'play' || S.turn || !what) return;
      if (Oda.misafir) return Oda.gonder({ a: what });
      B.add(K.act(S, what)); go();
    });
    for (const [id, yes] of [['bj-yes', true], ['bj-no', false]]) $(id).addEventListener('click', () => { if (S.phase === 'ins') { if (Oda.misafir) return Oda.gonder({ a: 'sig', e: yes }); B.add(K.insure(S, yes)); go(); if (S.phase === 'end') kutla(); } });
    $('bj-refill').addEventListener('click', () => { if (Oda.misafir) return Oda.soyle('Fişim bitti, fiş verir misin?'); B.set(B.START); S.bet = 0; save(); draw(); });
  }
  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      $('bj-refill').firstElementChild.textContent = v ? 'Masa sahibinden fiş iste' : `Fişin bitti, ${fis(B.START)} fiş al`;
      if (v) { S = null; gorulen = null; Masa.sil($('bj-kutla')); Oda.ac(masa); return masa.goster(v); }
      eskiyiKapat();
      S = kayit.load() ?? K.fresh(); gorulen = null; Masa.sil($('bj-kutla'));
      if (betting() && S.bet > B.get()) S.bet = 0;
      $('back').parentElement.append(tool);
      /* Yarım kalmış masadaki eski misafirler kalkar */
      for (const p of [1, 2, 3]) if (S.seats[p].misafir) B.add(K.misafir(S, p, false));
      Oda.ac(masa);
      go();
    },
    goster: v => masa.goster(v),
    close() { run++; Oda.kapat(); ayar = false; tool.remove(); root.hidden = true; }
  };
})();
