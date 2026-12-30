/* Batak ekranı */
const Batak = (() => {
  const K = BatakKural, KEY = 'dort-oyun.batak', HANDS = 5;
  const asil = p => S.kim?.[p] ?? p, ad = p => Masa.ad(p, asil(p));
  const { SAY, sign, face, say } = Kart;
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let root, tool, S = null, saved = null, run = 0, setup = false, pick = [], koz = -1, shown = false, eller = '';

  function save() {
    if (Oda.misafir) return;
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
    if (S.phase === 'bid') return t ? `${ad(t)} düşünüyor` : 'İhaleye gir ya da pas de';
    if (S.phase === 'trump') return t ? `${ad(t)} ${S.bid} ile aldı, kozu seçiyor` : S.hands[0].length > S.size ? 'Kozu seç, gömeceğin 4 karta dokun' : 'İhale sende, kozu seç';
    if (S.phase === 'show') return t ? `Eli ${ad(t)} aldı` : 'Eli sen aldın';
    if (S.phase === 'play') return t ? `Sıra: ${ad(t)}` : 'Sıra sende';
    return '';
  }

  function topla() {
    const k = $('bt-table').getBoundingClientRect(), alan = $('bt-trick').querySelector('.alan'), p = alan && +/y(\d)/.exec(alan.className)[1];
    if (!alan) return;
    const h = $('bt-p' + p).children[0].getBoundingClientRect(), hx = h.left + h.width / 2, hy = Math.min(h.top + h.height / 2, k.bottom + 20);
    for (const x of [...$('bt-trick').children]) {
      const r = x.getBoundingClientRect(), c = x.cloneNode(true);
      c.className = 'kart giden'; c.style.left = `${r.left + r.width / 2 - k.left}px`; c.style.top = `${r.top + r.height / 2 - k.top}px`;
      $('bt-table').append(c);
      c.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(-50%,-50%) translate(${hx - r.left - r.width / 2}px,${hy - r.top - r.height / 2}px) scale(.25)`, opacity: .2 }], { duration: 420, easing: 'ease-in' }).onfinish = () => c.remove();
    }
  }

  function draw() {
    const play = S.phase === 'play' && S.turn === 0, bury = S.phase === 'trump' && S.turn === 0;
    const ok = play ? K.legal(S.hands[0], S.trick, S.trump, S.broken) : [];
    const hand = S.hands[0].slice().sort((a, b) => K.suit(a) - K.suit(b) || b - a);
    const row = Math.max(Math.ceil(hand.length / 2), hand.length > 7 ? 0 : hand.length);
    $('bt-hand').innerHTML = [hand.slice(0, row), hand.slice(row)].map(h => `<div style="--n:${Math.max(2, h.length)}">${h.map(c => `<button type="button" data-c="${c}" aria-label="${say(c)}" class="kart${play && !ok.includes(c) ? ' yok' : ''}${pick.includes(c) ? ' secili' : ''}">${face(c)}</button>`).join('')}</div>`).join('');
    /* Yeni el dağıtılınca kartlar sırayla gelir */
    if (eller !== `${S.no}-${S.mode ?? ''}` && S.phase === 'bid') { eller = `${S.no}-${S.mode ?? ''}`; [...$('bt-hand').querySelectorAll('.kart')].forEach((x, i) => { x.classList.add('dagit'); x.style.animationDelay = `${i * 28}ms`; }); }
    for (let p = 0; p < 4; p++) {
      const said = S.said[p], bid = S.phase === 'bid', mine = p === S.by && !bid, el = $('bt-p' + p);
      const soz = bid ? said === null ? '' : said ? `<b class="art">${said} dedi</b>` : '<b class="pasla">Pas</b>' : mine ? `<b class="art">İhale ${S.bid}</b>` : '';
      el.className = `${p ? 'hs' : 'kunye'}${S.turn === p && S.phase !== 'end' ? S.phase === 'show' ? ' alan' : ' sira' : ''}${mine ? ' ihaleci' : ''}${Masa.insan(p, asil(p)) ? ' insan' : ''}`;
      Masa.yaz(el.children[0], Masa.yuz(p, asil(p)));
      Masa.yaz(el.children[1], `<b>${ad(p)}</b><span>${bid ? `${S.total[p]} puan` : `${S.won[p]}${mine ? ` / ${S.bid}` : ''} el`}</span>${bid ? '' : `<small>${S.total[p]} puan</small>`}`);
      Masa.yaz(el.children[2], soz);
      if (p) Masa.yaz(el.children[3], '<i></i>'.repeat(S.hands[p].length));
    }
    /* El bitince dört kart alanın önüne kayar */
    if (shown && !S.trick.length && !Masa.sakin.matches) topla();
    $('bt-trick').innerHTML = S.trick.map((x, i) => `<div class="kart y${x.p}${i === S.trick.length - 1 && S.phase !== 'show' || (i === 3 && !shown) ? ' yeni' : ''}${S.phase === 'show' && x.p === S.turn ? ' alan' : ''}" role="img" aria-label="${ad(x.p)}: ${say(x.c)}">${face(x.c)}</div>`).join('');
    shown = S.phase === 'show';
    $('bt-koz').innerHTML = S.trump >= 0 ? `Koz ${sign(S.trump)} ${SAY[S.trump]}` : `El ${S.no} / ${HANDS}`;
    if ($('bt-msg').textContent !== message()) $('bt-msg').textContent = message();

    const box = $('bt-ask'), asking = !S.turn && (S.phase === 'bid' || bury);
    box.hidden = !asking || setup;
    if (asking && S.phase === 'bid') {
      const min = Math.max(5, S.bid + 1);
      box.innerHTML = `<p>${S.by >= 0 ? `En yüksek: ${ad(S.by)}, ${S.bid}` : 'Kaç el alırsın?'}</p><div>${Array.from({ length: S.size - min + 1 }, (_, i) => `<button type="button" data-bid="${min + i}">${min + i}</button>`).join('')}<button type="button" data-bid="0" class="pas">Pas</button></div>`;
    } else if (asking) {
      const out = S.hands[0].length - S.size;
      box.innerHTML = `<p>İhale ${S.bid}. Koz ne olsun?</p><div>${[0, 1, 2, 3].map(s => `<button type="button" class="koz" data-koz="${s}" aria-label="${SAY[s]}" aria-pressed="${koz === s}">${sign(s)}</button>`).join('')}</div>${out ? `<button type="button" id="bt-gom" ${koz >= 0 && pick.length === out ? '' : 'disabled'}>Göm (${pick.length} / ${out})</button>` : ''}`;
    }

    Oda.yay();
    const end = S.phase === 'end', over = end && S.no >= HANDS;
    $('bt-dialog').hidden = !(end || setup);
    $('bt-setup').hidden = !setup;
    $('bt-cancel').hidden = !saved || S.fake;
    $('bt-end').hidden = !end || setup;
    if (end && !setup) {
      const top = Math.max(...S.total), first = [0, 1, 2, 3].filter(p => S.total[p] === top);
      $('bt-title').textContent = over ? (first.length > 1 ? 'Maç berabere' : first[0] ? `Maçı ${ad(first[0])} kazandı` : 'Maçı kazandın!')
        : `${ad(S.by)}: ${S.bid} dedi, ${S.won[S.by]} aldı${S.gain[S.by] < 0 ? ', battı' : ''}`;
      $('bt-score').innerHTML = `<tr><th>Oyuncu</th><th>Aldığı</th><th>Bu el</th><th>Toplam</th></tr>` + [0, 1, 2, 3].map(p => `<tr class="${p ? '' : 'ben'}"><td><i class="minik">${Masa.yuz(p, asil(p))}</i>${ad(p)}</td><td>${S.won[p]}</td><td>${S.gain[p]}</td><td><b>${S.total[p]}</b></td></tr>`).join('');
      $('bt-next').textContent = over ? 'Yeni maç' : `Sonraki el (${S.no + 1} / ${HANDS})`;
    }
  }

  async function go() {
    const id = ++run;
    for (;;) {
      draw();
      if (Oda.misafir || setup || S.phase === 'end' || (S.phase !== 'show' && (S.turn === 0 || Oda.insan(S.turn)))) return;
      await wait(S.phase === 'show' ? 1300 : S.phase === 'trump' ? 1500 : 750);
      if (id !== run) return;
      if (S.phase === 'bid') K.bid(S, K.aiBid(S));
      else if (S.phase === 'trump') K.trump(S, ...K.aiTrump(S));
      else if (S.phase === 'show') K.collect(S);
      else K.put(S, K.aiCard(S));
      save();
    }
  }

  /* p koltuğunun hamlesi; kurala uymuyorsa hiçbir şey değişmez */
  function hamle(p, e) {
    if (setup || S.turn !== p) return;
    const el = S.hands[p], out = el.length - S.size;
    if (e.a === 'soz' && S.phase === 'bid' && Number.isInteger(e.n) && (!e.n || (e.n >= Math.max(5, S.bid + 1) && e.n <= S.size))) K.bid(S, e.n);
    else if (e.a === 'koz' && S.phase === 'trump' && [0, 1, 2, 3].includes(e.s) && e.gom.length === out && new Set(e.gom).size === out && e.gom.every(c => el.includes(c))) K.trump(S, e.s, e.gom);
    else if (e.a === 'kart' && S.phase === 'play' && K.legal(el, S.trick, S.trump, S.broken).includes(e.c)) K.put(S, e.c);
    else return;
    pick = p ? pick : []; save(); go();
  }
  const yap = e => Oda.misafir ? Oda.gonder(e) : hamle(0, e);
  const masa = {
    id: 'batak', yer: [2, 1, 3], hamle, degis: () => go(),
    esle: p => q => q < 0 ? q : (q - p + 4) % 4,
    gorus(p) {
      if (S.fake) return null;
      const m = this.esle(p), d = a => a && a.map((_, q) => a[(q + p) % 4]), kapali = a => a.map(() => null);
      return { ...S, kim: d([0, 1, 2, 3]), dealer: m(S.dealer), total: d(S.total), hands: d(S.hands.map((h, q) => q === p ? h : kapali(h))), talon: kapali(S.talon), buried: S.by === p ? S.buried : kapali(S.buried),
        by: m(S.by), said: d(S.said), turn: m(S.turn), won: d(S.won), gain: d(S.gain), trick: S.trick.map(x => ({ ...x, p: m(x.p) })), voids: [], played: [] };
    },
    goster(v) { S = v; setup = false; if (S.phase !== 'trump' || S.turn) { pick = []; koz = -1; } go(); }
  };

  function start(mode) {
    S = mode ? K.match(mode) : K.deal(S);
    pick = []; koz = -1; setup = false;
    save(); go();
  }

  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="bt-table">
        <div class="masa" aria-hidden="true"></div>${[2, 3, 1].map(p => `<div id="bt-p${p}"><i class="hs-yuz"></i><p class="hs-ad"></p><div class="hs-soz"></div><div class="sirtlar" aria-hidden="true"></div></div>`).join('')}
        <div id="bt-koz"></div><div id="bt-trick"></div><div id="bt-ask" hidden></div>
      </div>
      <div id="bt-low"><div id="bt-p0"><i class="hs-yuz"></i><p class="hs-ad"></p><div class="hs-soz"></div></div><p id="bt-msg" role="status"></p></div>
      <div id="bt-hand" role="group" aria-label="Kartların"></div>
      <div id="bt-dialog" class="pencere" role="dialog" aria-label="Batak" hidden><div>
        <div id="bt-setup">${Masa.rakipler([1, 2, 3])}<h2>Yeni maç</h2><p>${HANDS} el oynanır, en çok puanı toplayan kazanır.</p>
          <button type="button" data-mode="ihale">İhaleli<small>13 kart</small></button>
          <button type="button" data-mode="gom">Gömmeli<small>12 kart, ihaleyi alan 4 kart alıp 4 kart gömer</small></button>
          <button type="button" id="bt-cancel" class="vazgec">Vazgeç</button></div>
        <div id="bt-end"><h2 id="bt-title"></h2><table id="bt-score"></table><p class="bekle">Devamını masa sahibi başlatır</p><button type="button" id="bt-next"></button></div>
      </div></div>`;
    tool = document.createElement('button');
    tool.type = 'button'; tool.className = 'arac'; tool.textContent = 'Yeni maç';
    tool.addEventListener('click', () => { run++; setup = true; draw(); });
    $('bt-hand').addEventListener('click', e => {
      const c = +(e.target.closest('button')?.dataset.c ?? -1);
      if (c < 0 || S.turn || setup) return;
      if (S.phase === 'play' && K.legal(S.hands[0], S.trick, S.trump, S.broken).includes(c)) yap({ a: 'kart', c });
      else if (S.phase === 'trump' && S.hands[0].length > S.size) {
        if (pick.includes(c)) pick = pick.filter(x => x !== c);
        else if (pick.length < S.hands[0].length - S.size) pick.push(c);
        draw();
      }
    });
    $('bt-ask').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || S.turn) return;
      if (b.dataset.bid) yap({ a: 'soz', n: +b.dataset.bid });
      else if (b.dataset.koz) {
        koz = +b.dataset.koz;
        if (S.hands[0].length === S.size) yap({ a: 'koz', s: koz, gom: [] }); else draw();
      } else if (b.id === 'bt-gom') yap({ a: 'koz', s: koz, gom: pick });
    });
    $('bt-setup').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b?.dataset.mode) start(b.dataset.mode);
      else if (b) { setup = false; go(); }
    });
    $('bt-next').addEventListener('click', () => { if (S.no >= HANDS) { setup = true; draw(); } else start(); });
  }

  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      if (v) { Oda.ac(masa); return masa.goster(v); }
      S = load(); pick = []; koz = -1;
      setup = !S;
      if (!S) S = { ...K.match('ihale'), fake: true };
      $('back').parentElement.append(tool);
      Oda.ac(masa);
      go();
    },
    goster: v => masa.goster(v),
    close() { run++; Oda.kapat(); tool.remove(); root.hidden = true; }
  };
})();
