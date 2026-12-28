/* Kılıç ekranı */
const Kilic = (() => {
  const K = KilicKural, B = Ortak.kasa, fis = Ortak.fis, $ = id => document.getElementById(id);
  const kayit = Ortak.store('dort-oyun.kilic', d => Array.isArray(d.deck) && Array.isArray(d.sides) && d.sides.length === 2 && Array.isArray(d.past));
  let root, tool, S = null, run = 0, fast = false, rules = false, seen = 0;
  const LAF = {
    sec: ['Kartınızı seçin abi', 'Hangi kart abi?', 'Söyleyin abi, ne arıyoruz?'],
    koy: ['Bahsi koyun abi', 'Ne kadar abi?'],
    hazir: ['Açıyorum abi, hazır mısınız?', 'Kâğıtlar hazır abi, buyurun'],
    cok: ['Ooo abi, büyük oynuyosunuz', 'Yürek var abi sizde'],
    kasa: ['Bende abi', 'Bana abi', 'Bu bana'], sen: ['Sizde abi', 'Size abi', 'Bu size'],
    al: ['Sizde abi! Helal olsun', 'Geldi abi, aldınız', 'Buyurun abi, sizin'],
    ver: ['Bende kaldı abi, kısmet', 'Bana düştü abi, bi dahakine', 'Olmadı abi, bi daha?']
  };
  const soyle = k => { $('kl-laf').textContent = Ortak.laf(LAF[k]); };
  const bekle = () => soyle(S.pick < 0 ? 'sec' : !S.bet ? 'koy' : S.bet >= 500 ? 'cok' : 'hazir');
  const name = r => Kart.VAL[r], betting = () => S.phase !== 'open';

  const row = (cards, hit) => {
    const from = Math.max(0, cards.length - 6);
    return cards.slice(from).map((c, i, a) => Kart.html(c, (hit && i === a.length - 1 ? 'vuran' : '') + (i === a.length - 1 ? ' yeni' : ''))).join('') || '<div class="kart yer"></div>';
  };
  function draw() {
    const bank = B.get(), bet = betting(), n = S.sides[0].length + S.sides[1].length, broke = bet && bank < 10;
    [0, 1].forEach(s => {
      $('kl-' + s).className = `sira-kart${S.phase === 'end' && S.won === !!s ? ' kazanan-sira' : ''}`;
      $('kl-c' + s).innerHTML = row(S.sides[s], S.phase === 'end' && S.won === !!s);
      if (n === seen || (S.sides[0].length > S.sides[1].length ? 0 : 1) !== s) $('kl-c' + s).querySelector('.yeni')?.classList.remove('yeni');
    });
    seen = n;
    $('kl-pick').innerHTML = S.pick < 0 ? '<div class="kart yer"></div>' : `<div class="kart secim"><b>${name(S.pick)}</b></div>`;
    $('kl-msg').textContent = S.phase === 'open' ? `${name(S.pick)} aranıyor` : S.phase === 'end' ? S.won ? `${name(S.pick)} sana geldi, ${fis(S.last)} kazandın` : `${name(S.pick)} kasaya geldi, ${fis(S.last)} kaybettin` : S.pick < 0 ? 'Kartını seç' : S.bet ? 'Kartları aç' : 'Bahsini koy';
    $('kl-past').innerHTML = S.past.map(x => `<i class="${x ? 'arti' : 'eksi'}">${x ? 'Sen' : 'Kasa'}</i>`).join('');
    $('kl-ranks').hidden = $('kl-bet').hidden = !bet || broke; $('kl-fast').hidden = bet; $('kl-refill').hidden = !broke;
    $('kl-ranks').innerHTML = Kart.VAL.map((v, r) => `<button type="button" data-r="${r}" aria-pressed="${S.pick === r}">${v}</button>`).join('');
    $('kl-chips').innerHTML = Ortak.fisler(bank - S.bet);
    $('kl-bank').textContent = `Fişin ${fis(bank - (bet ? S.bet : 0))}`;
    $('kl-on').textContent = S.bet ? `Bahis ${fis(S.bet)}` : '';
    $('kl-clear').disabled = !S.bet;
    $('kl-go').disabled = !S.bet || S.pick < 0;
    $('kl-dialog').hidden = !rules;
  }
  const save = () => kayit.save(S);
  async function go() {
    const id = ++run;
    draw();
    while (S.phase === 'open') {
      await Ortak.wait(fast ? 60 : 520);
      if (id !== run) return;
      const back = K.open(S);
      if (back) B.add(back);
      if (S.phase === 'end') S.bet = S.last <= B.get() ? S.last : 0;
      save(); draw();
      soyle(S.phase === 'end' ? S.won ? 'al' : 'ver' : S.sides[0].length > S.sides[1].length ? 'kasa' : 'sen');
    }
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="kl-0"><div class="kl-kasa"><p>Kasa</p><p id="kl-laf" class="laf"></p></div><div id="kl-c0" class="yelpaze"></div></div>
      <div id="kl-mid"><div id="kl-pick"></div><div><p id="kl-msg" role="status"></p><div id="kl-past" class="gecmis" aria-label="Son eller"></div></div></div>
      <div id="kl-1"><p>Sen</p><div id="kl-c1" class="yelpaze"></div></div>
      <div id="kl-ranks" role="group" aria-label="Kart seç"></div>
      <div class="durum"><b id="kl-bank"></b><p id="kl-on"></p></div>
      <div id="kl-bet"><div id="kl-chips" class="fisler"></div><div class="tuslar"><button type="button" id="kl-clear">Bahsi sil</button><button type="button" id="kl-go" class="ana">Kartları aç</button></div></div>
      <div id="kl-fast" class="tuslar"><button type="button" class="ana">Hızlı aç</button></div>
      <div id="kl-refill" class="tuslar"><button type="button" class="ana">Fişin bitti, ${fis(B.START)} fiş al</button></div>
      <div id="kl-dialog" class="pencere" role="dialog" aria-label="Kılıç kuralları" hidden><div><h2>Kılıç</h2>
        <p>Bir kart seç, bahsini koy.</p><p>Kâğıtlar sırayla bir kasaya, bir sana açılır. Seçtiğin kart ilk kimin önüne düşerse o kazanır. Kartın cinsi önemli değildir.</p><p>İlk kâğıt kasaya açılır. Kazanınca bahsin kadar alırsın.</p>
        <button type="button" id="kl-shut">Tamam</button></div></div>`;
    tool = Ortak.tool('Kurallar', () => { rules = true; draw(); });
    $('kl-shut').addEventListener('click', () => { rules = false; draw(); });
    /* Biten elin kartları yeni seçimle masadan kalkar */
    const clear = () => { if (S.phase === 'end') { S.phase = 'bet'; S.sides = [[], []]; } };
    $('kl-ranks').addEventListener('click', e => { const b = e.target.closest('button'); if (b && betting()) { clear(); S.pick = +b.dataset.r; save(); draw(); bekle(); } });
    $('kl-chips').addEventListener('click', e => { const n = +(e.target.closest('button')?.dataset.n ?? 0); if (n && betting() && S.bet + n <= B.get()) { clear(); S.bet += n; save(); draw(); bekle(); } });
    $('kl-clear').addEventListener('click', () => { clear(); S.bet = 0; save(); draw(); bekle(); });
    $('kl-go').addEventListener('click', () => {
      if (!betting() || !S.bet || S.pick < 0 || S.bet > B.get()) return;
      B.add(-S.bet); K.start(S); fast = false; save(); go();
    });
    $('kl-fast').addEventListener('click', () => { fast = true; });
    $('kl-refill').addEventListener('click', () => { B.set(B.START); clear(); S.bet = 0; save(); draw(); bekle(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      const old = kayit.load();
      S = old ?? K.fresh(); rules = !old; fast = false; seen = S.sides[0].length + S.sides[1].length;
      if (!old) save();
      if (betting() && S.bet > B.get()) S.bet = 0;
      $('back').parentElement.append(tool);
      if (betting()) bekle();
      go();
    },
    close() { run++; tool.remove(); root.hidden = true; }
  };
})();
