/* Batak ekranı */
const Batak = (() => {
  const K = BatakKural, KEY = 'dort-oyun.batak', HANDS = 5;
  const WHO = ['Sen', 'Ayşe', 'Kemal', 'Selin'];
  const SUITS = ['maca', 'kupa', 'sinek', 'karo'], SAY = ['Maça', 'Kupa', 'Sinek', 'Karo'];
  const VAL = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let root, tool, S = null, saved = null, run = 0, setup = false, pick = [], koz = -1, shown = false;

  const sign = s => `<svg class="isaret" viewBox="-11 -12 22 24" aria-hidden="true"><path fill="${SUIT[SUITS[s]][0]}" d="${SUIT[SUITS[s]][1]}"/></svg>`;
  /* İskambil kâğıdı: köşede sayı ve işaret, ortada büyük işaret ya da resimli kart çerçevesi */
  const face = c => {
    const v = K.rank(c), red = K.suit(c) % 2 ? ' al' : '', mark = sign(K.suit(c));
    return `<span class="kose${red}"><b>${VAL[v]}</b>${mark}</span><span class="orta${red}${v > 8 && v < 12 ? ' resim' : v === 12 ? ' as' : ''}">${v > 8 && v < 12 ? `<b>${VAL[v]}</b>` : ''}${mark}</span>`;
  };
  const say = c => `${SAY[K.suit(c)]} ${VAL[K.rank(c)]}`;

  function save() {
    saved = JSON.stringify(S);
    try { localStorage.setItem(KEY, saved); } catch {}
  }
  function load() {
    try { saved = localStorage.getItem(KEY) ?? saved; } catch {}
    try {
      const d = JSON.parse(saved);
      if (d && Array.isArray(d.hands) && d.hands.length === 4 && Array.isArray(d.trick) && Array.isArray(d.total) && Array.isArray(d.voids)) return d;
    } catch {}
    return null;
  }

  function message() {
    const t = S.turn;
    if (S.phase === 'bid') return t ? `${WHO[t]} düşünüyor` : 'İhaleye gir ya da pas de';
    if (S.phase === 'trump') return t ? `${WHO[t]} ${S.bid} ile aldı, kozu seçiyor` : S.hands[0].length > S.size ? 'Kozu seç, gömeceğin 4 karta dokun' : 'İhale sende, kozu seç';
    if (S.phase === 'show') return t ? `Eli ${WHO[t]} aldı` : 'Eli sen aldın';
    if (S.phase === 'play') return t ? `Sıra: ${WHO[t]}` : 'Sıra sende';
    return '';
  }

  function draw() {
    const play = S.phase === 'play' && S.turn === 0, bury = S.phase === 'trump' && S.turn === 0;
    const ok = play ? K.legal(S.hands[0], S.trick, S.trump, S.broken) : [];
    const hand = S.hands[0].slice().sort((a, b) => K.suit(a) - K.suit(b) || b - a);
    const row = Math.max(Math.ceil(hand.length / 2), hand.length > 7 ? 0 : hand.length);
    $('bt-hand').innerHTML = [hand.slice(0, row), hand.slice(row)].map(h => `<div style="--n:${Math.max(2, h.length)}">${h.map(c => `<button type="button" data-c="${c}" aria-label="${say(c)}" class="kart${play && !ok.includes(c) ? ' yok' : ''}${pick.includes(c) ? ' secili' : ''}">${face(c)}</button>`).join('')}</div>`).join('');
    for (let p = 0; p < 4; p++) {
      const said = S.said[p], mine = p === S.by && S.phase !== 'bid';
      const text = S.phase === 'bid' ? said === null ? 'Bekliyor' : said ? `${said} dedi` : 'Pas' : mine ? `${S.won[p]} / ${S.bid} el` : `${S.won[p]} el`;
      const el = $('bt-p' + p);
      el.className = `koltuk${S.turn === p && S.phase !== 'end' ? ' sira' : ''}${mine ? ' ihaleci' : ''}`;
      el.innerHTML = `<i class="yuz" aria-hidden="true">${WHO[p][0]}</i><b>${WHO[p]}</b><span>${text}</span><small>${S.total[p]} puan</small>${p ? `<div class="sirtlar" aria-hidden="true">${'<i></i>'.repeat(S.hands[p].length)}</div>` : ''}`;
    }
    $('bt-trick').innerHTML = S.trick.map((x, i) => `<div class="kart y${x.p}${i === S.trick.length - 1 && S.phase !== 'show' || (i === 3 && !shown) ? ' yeni' : ''}${S.phase === 'show' && x.p === S.turn ? ' alan' : ''}" role="img" aria-label="${WHO[x.p]}: ${say(x.c)}">${face(x.c)}</div>`).join('');
    shown = S.phase === 'show';
    $('bt-koz').innerHTML = S.trump >= 0 ? `Koz ${sign(S.trump)} ${SAY[S.trump]}` : `El ${S.no} / ${HANDS}`;
    if ($('bt-msg').textContent !== message()) $('bt-msg').textContent = message();

    const box = $('bt-ask'), asking = !S.turn && (S.phase === 'bid' || bury);
    box.hidden = !asking || setup;
    if (asking && S.phase === 'bid') {
      const min = Math.max(5, S.bid + 1);
      box.innerHTML = `<p>${S.by >= 0 ? `En yüksek: ${WHO[S.by]}, ${S.bid}` : 'Kaç el alırsın?'}</p><div>${Array.from({ length: S.size - min + 1 }, (_, i) => `<button type="button" data-bid="${min + i}">${min + i}</button>`).join('')}<button type="button" data-bid="0" class="pas">Pas</button></div>`;
    } else if (asking) {
      const out = S.hands[0].length - S.size;
      box.innerHTML = `<p>İhale ${S.bid}. Koz ne olsun?</p><div>${[0, 1, 2, 3].map(s => `<button type="button" class="koz" data-koz="${s}" aria-label="${SAY[s]}" aria-pressed="${koz === s}">${sign(s)}</button>`).join('')}</div>${out ? `<button type="button" id="bt-gom" ${koz >= 0 && pick.length === out ? '' : 'disabled'}>Göm (${pick.length} / ${out})</button>` : ''}`;
    }

    const end = S.phase === 'end', over = end && S.no >= HANDS;
    $('bt-dialog').hidden = !(end || setup);
    $('bt-setup').hidden = !setup;
    $('bt-cancel').hidden = !saved || S.fake;
    $('bt-end').hidden = !end || setup;
    if (end && !setup) {
      const top = Math.max(...S.total), first = [0, 1, 2, 3].filter(p => S.total[p] === top);
      $('bt-title').textContent = over ? (first.length > 1 ? 'Maç berabere' : first[0] ? `Maçı ${WHO[first[0]]} kazandı` : 'Maçı kazandın!')
        : `${S.by ? WHO[S.by] : 'Sen'}: ${S.bid} dedi, ${S.won[S.by]} aldı${S.gain[S.by] < 0 ? ', battı' : ''}`;
      $('bt-score').innerHTML = `<tr><th>Oyuncu</th><th>Aldığı</th><th>Bu el</th><th>Toplam</th></tr>` + WHO.map((w, p) => `<tr class="${p ? '' : 'ben'}"><td>${w}</td><td>${S.won[p]}</td><td>${S.gain[p]}</td><td><b>${S.total[p]}</b></td></tr>`).join('');
      $('bt-next').textContent = over ? 'Yeni maç' : `Sonraki el (${S.no + 1} / ${HANDS})`;
    }
  }

  async function go() {
    const id = ++run;
    for (;;) {
      draw();
      if (setup || S.phase === 'end' || (S.turn === 0 && S.phase !== 'show')) return;
      await wait(S.phase === 'show' ? 1300 : S.phase === 'trump' ? 1500 : 750);
      if (id !== run) return;
      if (S.phase === 'bid') K.bid(S, K.aiBid(S));
      else if (S.phase === 'trump') K.trump(S, ...K.aiTrump(S));
      else if (S.phase === 'show') K.collect(S);
      else K.put(S, K.aiCard(S));
      save();
    }
  }

  function start(mode) {
    S = mode ? K.match(mode) : K.deal(S);
    pick = []; koz = -1; setup = false;
    save(); go();
  }

  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="bt-table">
        <div class="cuha"></div>${[2, 3, 1].map(p => `<div id="bt-p${p}"></div>`).join('')}
        <div id="bt-koz"></div><div id="bt-trick"></div><div id="bt-ask" hidden></div>
      </div>
      <div id="bt-low"><div id="bt-p0"></div><p id="bt-msg" role="status"></p></div>
      <div id="bt-hand" role="group" aria-label="Kartların"></div>
      <div id="bt-dialog" class="pencere" role="dialog" aria-label="Batak" hidden><div>
        <div id="bt-setup"><h2>Yeni maç</h2><p>${HANDS} el oynanır, en çok puanı toplayan kazanır.</p>
          <button type="button" data-mode="ihale">İhaleli<small>13 kart</small></button>
          <button type="button" data-mode="gom">Gömmeli<small>12 kart, ihaleyi alan 4 kart alıp 4 kart gömer</small></button>
          <button type="button" id="bt-cancel" class="vazgec">Vazgeç</button></div>
        <div id="bt-end"><h2 id="bt-title"></h2><table id="bt-score"></table><button type="button" id="bt-next"></button></div>
      </div></div>`;
    tool = document.createElement('button');
    tool.type = 'button'; tool.className = 'arac'; tool.textContent = 'Yeni maç';
    tool.addEventListener('click', () => { run++; setup = true; draw(); });
    $('bt-hand').addEventListener('click', e => {
      const c = +(e.target.closest('button')?.dataset.c ?? -1);
      if (c < 0 || S.turn || setup) return;
      if (S.phase === 'play' && K.legal(S.hands[0], S.trick, S.trump, S.broken).includes(c)) { K.put(S, c); save(); go(); }
      else if (S.phase === 'trump' && S.hands[0].length > S.size) {
        if (pick.includes(c)) pick = pick.filter(x => x !== c);
        else if (pick.length < S.hands[0].length - S.size) pick.push(c);
        draw();
      }
    });
    $('bt-ask').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || S.turn) return;
      if (b.dataset.bid) { K.bid(S, +b.dataset.bid); save(); go(); }
      else if (b.dataset.koz) {
        koz = +b.dataset.koz;
        if (S.hands[0].length === S.size) { K.trump(S, koz); save(); go(); } else draw();
      } else if (b.id === 'bt-gom') { K.trump(S, koz, pick); pick = []; save(); go(); }
    });
    $('bt-setup').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b?.dataset.mode) start(b.dataset.mode);
      else if (b) { setup = false; go(); }
    });
    $('bt-next').addEventListener('click', () => { if (S.no >= HANDS) { setup = true; draw(); } else start(); });
  }

  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      S = load(); pick = []; koz = -1;
      setup = !S;
      if (!S) S = { ...K.match('ihale'), fake: true };
      $('back').parentElement.append(tool);
      go();
    },
    close() { run++; tool.remove(); root.hidden = true; }
  };
})();
