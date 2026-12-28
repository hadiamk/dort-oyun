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

  const count = c => { const t = K.total(c); return t.soft && t.n < 21 ? `${t.n - 10} / ${t.n}` : t.n; };
  const betting = () => S.phase === 'bet' || S.phase === 'end';
  /* Son çizimden sonra gelen kartlar kartlıktan kayarak gelir */
  let simdi = {};
  const yeniMi = (yer, i) => gorulen && i >= (gorulen[yer] ?? 0) ? 'yeni' : '';
  const elim = (h, yer) => { simdi[yer] = h.c.length; return `<div class="elim">${h.c.map((c, i) => Kart.html(c, yeniMi(yer, i))).join('')}</div>`; };

  function koltuk(p) {
    const k = S.seats[p], sira = S.phase === 'play' && S.turn === p;
    if (!k.here) return `<div class="koltuk bosta"><i class="no">${p}</i><small>Boş</small></div>`;
    return `<div class="koltuk${sira ? ' sira' : ''}"><div class="eller e${k.hands.length}">${k.hands.map((h, i) => `<div class="${sira && i === S.at && k.hands.length > 1 ? 'aktif' : ''}">${k.hands.length > 1 ? '' : elim(h, p + '-' + i)}${h.c.length ? `<b>${count(h.c)}</b>` : ''}</div>`).join('')}</div>
      <span><i class="no">${p}</i><small>${k.gidiyor && S.phase === 'end' ? 'Kalkıyor' : k.hands.length ? `Bahis ${fis(k.hands.reduce((s, h) => s + h.bet, 0))}` : 'Bekliyor'}</small></span>
      <em class="${/Kazan|Black/.test(k.hands[0]?.res) ? 'iyi' : ''}">${k.hands.length > 1 && S.phase === 'end' ? k.hands.map(h => h.res).filter((x, i, a) => a.indexOf(x) === i).join(', ') : k.hands.length > 1 ? 'Böldü' : k.hands[0]?.res ?? ''}</em></div>`;
  }

  function mesaj() {
    if (S.phase === 'end') {
      const s = S.net > 0 ? `${fis(S.net)} kazandın` : S.net < 0 ? `${fis(-S.net)} kaybettin` : 'Bahsin geri geldi';
      return s;
    }
    if (S.phase === 'deal') return S.yeni ? 'Yeni deste, kartlar karıldı' : S.haber || 'Kartlar dağıtılıyor';
    if (S.phase === 'ins') return 'Sigorta ister misin?';
    if (S.phase === 'play') return S.turn ? `Sıra: ${S.turn}` : K.canSplit(S, B.get()) ? 'İkili geldi, bölebilirsin' : 'Sıra sende';
    if (S.phase === 'dealer') return 'Kasa oynuyor';
    return S.bet ? '' : 'Bahsini koy';
  }

  function draw() {
    const bank = B.get(), hide = ['deal', 'ins', 'play'].includes(S.phase), bet = betting(), mine = S.phase === 'play' && !S.turn, ben = S.seats[0].hands;
    simdi = { kasa: S.dealer.length, acik: !hide };
    const son = S.shoe.length <= K.kesme(S.decks);
    $('bj-shoe').innerHTML = `<span>${S.decks} deste, ${S.shoe.length} kart kaldı</span><i style="--k:${S.shoe.length / S.decks / 52};--c:${K.kesme(S.decks) / S.decks / 52}"></i><small>${son || S.want !== S.decks ? 'Bu elden sonra deste değişecek' : `Desteyi değiştirmeye ${S.shoe.length - K.kesme(S.decks)} kart`}</small>`;
    $('bj-dealer').innerHTML = `<p class="toplam">Kasa${S.dealer.length ? ` <b>${hide ? K.worth(S.dealer[0]) : count(S.dealer)}</b>` : ''}${!hide && K.natural(S.dealer) ? ' <strong>Blackjack</strong>' : ''}</p><div class="elim">${S.dealer.map((c, i) => Kart.html(hide && i ? null : c, i === 1 && !hide && gorulen && !gorulen.acik ? 'cevir' : yeniMi('kasa', i))).join('') || '<div class="kart yer"></div><div class="kart yer"></div>'}</div><div id="bj-kutu" style="--k:${S.shoe.length / S.decks / 52}" aria-hidden="true"><i></i></div>`;
    $('bj-seats').innerHTML = [1, 2, 3].map(koltuk).join('');
    $('bj-hands').className = `kac${Math.min(4, ben.length)}`;
    $('bj-hands').innerHTML = ben.length ? ben.map((h, i) => `<div class="bjel${mine && i === S.at ? ' aktif' : ''}${/Kazan|Black/.test(h.res) ? ' kazandi' : h.res === 'Battı' ? ' batti' : ''}">${elim(h, '0-' + i)}
      <p class="toplam">${h.c.length ? `<b>${count(h.c)}</b> ` : ''}${h.res ? `<strong>${BEN[h.res] ?? h.res}</strong>` : `Bahis ${fis(h.bet)}`}</p></div>`).join('') : '<div class="bjel"><div class="elim"><div class="kart yer"></div><div class="kart yer"></div></div><p class="toplam">Sen</p></div>';
    $('bj-bank').textContent = `Fişin ${fis(bank - (bet ? S.bet : 0))}`;
    $('bj-msg').textContent = mesaj();
    const broke = bet && bank < K.EN_AZ, ins = S.phase === 'ins';
    $('bj-bet').hidden = !bet || broke; $('bj-play').hidden = bet || ins; $('bj-ins').hidden = !ins; $('bj-refill').hidden = !broke;
    $('bj-chips').innerHTML = Ortak.fisler(Math.min(bank, K.EN_COK) - S.bet);
    $('bj-clear').disabled = $('bj-deal').disabled = !S.bet;
    $('bj-deal').textContent = S.bet ? `Dağıt (${fis(S.bet)})` : 'Dağıt';
    for (const b of $('bj-play').children) b.disabled = !mine;
    if (mine) { $('bj-double').disabled = !K.canDouble(S, bank); $('bj-split').disabled = !K.canSplit(S, bank); $('bj-fold').disabled = !K.canFold(S); }
    $('bj-yes').textContent = `Sigorta al (${fis(S.last / 2)})`; $('bj-yes').disabled = bank < S.last / 2;
    tool.textContent = `${S.want} deste`;
    $('bj-split').classList.toggle('parla', mine && K.canSplit(S, bank));
    /* Yeni kart kartlığın ağzından başlar */
    const agiz = $('bj-kutu').lastElementChild.getBoundingClientRect();
    for (const k of root.querySelectorAll('.yeni')) { const r = k.getBoundingClientRect(); k.style.setProperty('--dx', `${agiz.left + agiz.width / 2 - r.left - r.width / 2}px`); k.style.setProperty('--dy', `${agiz.top - r.top}px`); }
    gorulen = simdi;
    $('bj-ayar').hidden = !ayar;
    for (const b of $('bj-deste').children) b.setAttribute('aria-pressed', +b.dataset.d === S.want);
  }
  /* El kazanılınca ortada kazanç yazar */
  function kutla() {
    const e = $('bj-kutla'), bj = S.seats[0].hands[0]?.res === 'Blackjack';
    e.innerHTML = '';
    if (S.net > 0) e.innerHTML = `<b>${bj ? 'Blackjack!<br>' : ''}+${fis(S.net)}</b>`;
  }
  const save = () => kayit.save(S);
  /* Son bahis hazır bekler, tek dokunuşla yeni el başlar */
  function again() { if (S.phase === 'end' && !S.bet) S.bet = S.last <= B.get() ? S.last : 0; }

  async function go() {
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
      <div id="bj-dealer"></div>
      <div id="bj-seats"></div>
      <div id="bj-hands"></div>
      <div class="durum"><b id="bj-bank"></b><p id="bj-msg" role="status"></p></div>
      <div id="bj-bet"><div id="bj-chips" class="fisler"></div><div class="tuslar"><button type="button" id="bj-clear">Bahsi sil</button><button type="button" id="bj-deal" class="ana"></button></div></div>
      <div id="bj-play" class="tuslar bes"><button type="button" data-do="hit" class="ana">Kart çek</button><button type="button" data-do="stand" class="ana">Dur</button><button type="button" id="bj-double" data-do="double">Katla</button><button type="button" id="bj-split" data-do="split">Böl</button><button type="button" id="bj-fold" data-do="fold">Çekil</button></div>
      <div id="bj-ins" class="tuslar"><button type="button" id="bj-no">İstemem</button><button type="button" id="bj-yes" class="ana"></button></div>
      <div id="bj-refill" class="tuslar"><button type="button" class="ana">Fişin bitti, ${fis(B.START)} fiş al</button></div>
      <div id="bj-kutla" class="pencere" aria-hidden="true"></div>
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
      if (n && betting() && S.bet + n <= Math.min(B.get(), K.EN_COK)) { S.bet += n; save(); draw(); }
    });
    $('bj-clear').addEventListener('click', () => { S.bet = 0; save(); draw(); });
    $('bj-deal').addEventListener('click', () => {
      if (!betting() || !S.bet || S.bet > B.get()) return;
      $('bj-kutla').innerHTML = ''; gorulen = { acik: false }; B.add(K.deal(S)); go();
    });
    $('bj-play').addEventListener('click', e => {
      const what = e.target.closest('button')?.dataset.do;
      if (S.phase !== 'play' || S.turn || !what) return;
      B.add(K.act(S, what)); go();
    });
    for (const [id, yes] of [['bj-yes', true], ['bj-no', false]]) $(id).addEventListener('click', () => { if (S.phase === 'ins') { B.add(K.insure(S, yes)); go(); if (S.phase === 'end') kutla(); } });
    $('bj-refill').addEventListener('click', () => { B.set(B.START); S.bet = 0; save(); draw(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      eskiyiKapat();
      S = kayit.load() ?? K.fresh(); gorulen = null; $('bj-kutla').innerHTML = '';
      if (betting() && S.bet > B.get()) S.bet = 0;
      $('back').parentElement.append(tool);
      go();
    },
    close() { run++; ayar = false; tool.remove(); root.hidden = true; }
  };
})();
