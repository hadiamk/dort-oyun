/* Texas Hold'em ekranı */
const Holdem = (() => {
  const K = HoldemKural, fis = Ortak.fis, $ = id => document.getElementById(id);
  const { yaz, yigin } = Masa;
  const kayit = Ortak.store('dort-oyun.holdem', d => ['chips', 'cards', 'board', 'deck', 'put', 'bet', 'folded', 'out', 'acted', 'say'].every(k => Array.isArray(d[k])) && d.chips.length === K.N);
  let root, tool, S = null, run = 0, setup = false, fast = false, to = 0, ayar = false, on = null, guc = ['', 0];
  const alive = () => S.chips.filter(c => c > 0).length;
  /* Sen elensen de masada misafir varsa turnuva sürer */
  const bitti = () => alive() === 1 || (!S.chips[0] && !S.chips.some((c, p) => c && Oda.insan(p)));
  /* kim: misafirin ekranında koltuğun masadaki asıl numarası */
  const asil = p => S.kim?.[p] ?? p, insan = p => Masa.insan(p, asil(p)), ad = p => Masa.ad(p, asil(p));

  function result() {
    const w = S.end.win.map(ad), name = S.end.name[S.end.win[0]];
    if (S.end.win.length > 1) return `${w.join(' ve ')} potu bölüştü${name ? `: ${name}` : ''}`;
    const p = S.end.win[0], n = fis(S.end.gain[p]);
    return `${p ? `${w[0]} ${n} aldı` : `Potu aldın: ${n}`}${name ? `, ${name}` : ''}`;
  }
  function message() {
    if (Oda.misafir && S.out[0]) return S.chips[0] || S.ek?.[0] ? 'Fişin geldi, sonraki elde oyundasın' : 'Elendin, masa sahibi fiş verebilir';
    if (S.phase === 'end') return result();
    if (S.phase === 'street') return K.acik(S) ? 'Eller açıldı' : '';
    if (S.turn) return `${ad(S.turn)} düşünüyor`;
    const { call } = K.options(S);
    return call ? `Sıra sende, görmek ${fis(call)}` : 'Sıra sende';
  }
  /* El sürerken verilen fiş el bitince eklenir */
  function ekle() { if (S.ek && S.phase === 'end') { S.chips = S.chips.map((c, p) => c + S.ek[p]); delete S.ek; } }

  const kay = (a, b, n, bekle) => { if (!fast) Masa.kay($('hd-table'), a, b, n, bekle); };

  /* Elinin adı ve beş basamaklı gücü; rakiplerin kartları bilinmeden hesaplanır */
  const GUC = ['', 'Zayıf', 'Şöyle böyle', 'Fena değil', 'Güçlü', 'Çok güçlü'];
  function gucum() {
    if (S.folded[0] || S.out[0] || !S.cards[0].length) return 0;
    const n = K.inHand(S).length, k = [S.no, S.board.length, n, ...S.cards[0]].join();
    if (guc[0] !== k) {
      const e = n > 1 ? K.equity(S, 0, 400) : 1, r = e * n;
      guc = [k, e > .8 || r >= 1.9 ? 5 : r >= 1.35 ? 4 : r >= 1 ? 3 : r >= .7 ? 2 : 1];
    }
    return guc[1];
  }
  const elim = () => S.folded[0] || !S.cards[0].length ? '' : S.board.length ? K.title([...S.cards[0], ...S.board]) : S.cards[0][0] % 13 === S.cards[0][1] % 13 ? 'Per' : '';

  function koltuk(p, acik, five) {
    const el = $('hd-p' + p), end = S.phase === 'end', goster = acik && !S.folded[p] && S.cards[p][0] != null, kazandi = end && S.end.win.includes(p);
    el.className = `hs${!end && S.phase === 'act' && S.turn === p ? ' sira' : ''}${S.folded[p] ? ' pas' : ''}${S.out[p] ? ' yok' : ''}${kazandi ? ' alan' : ''}${insan(p) ? ' insan' : ''}${goster ? ' acik' : ''}`;
    yaz(el.children[1], Masa.yuz(p, asil(p)));
    el.children[2].firstChild.textContent = ad(p);
    el.children[2].lastChild.textContent = S.out[p] ? 'Elendi' : fis(S.chips[p]);
    if (p) yaz(el.children[0], S.folded[p] ? '' : S.cards[p].map((c, i) => Kart.html(goster ? c : null, `${goster ? five && !five.has(c) ? 'sonuk' : 'don' : 'dagit'} d${i}`)).join('') + `<!--${S.no}-->`);
    el.children[3].hidden = S.dealer !== p;
    const soz = S.out[p] ? '' : end && S.end.show && !S.folded[p] ? S.end.name[p] : S.say[p] ?? '';
    const tur = /^(Artır|Bahis)/.test(soz) ? 'art' : /^Rest/.test(soz) ? 'rest' : soz === 'Pas' ? 'pasla' : end && S.end.show && !S.folded[p] ? 'el' : '';
    yaz(el.children[4], soz ? `<b class="${tur}">${soz.replace(/: (\d+)$/, (_, n) => ' ' + fis(+n))}</b>` : '');
    const bahis = end ? 0 : S.bet[p];
    yaz(el.children[5], bahis ? `${yigin(bahis)}<b>${fis(bahis)}</b>` : '');
  }
  /* Bir önceki çizimden bu yana kayan fişler */
  function hareket() {
    const pot = $('hd-fis'), end = S.phase === 'end';
    if (on && on.no <= S.no) {
      const yeni = on.no !== S.no, sokak = !yeni && (on.stage !== S.stage || (end && on.phase !== 'end'));
      for (let p = 0; p < K.N; p++) {
        const once = yeni ? 0 : on.bet[p], el = $('hd-p' + p);
        if (sokak) { if (once) kay(el.children[5].getBoundingClientRect().width ? el.children[5] : el.children[1], pot, once); }
        else if (S.bet[p] > once && !end) kay(el.children[1], el.children[5], S.bet[p] - once);
      }
      if (end && !yeni && on.phase !== 'end') {
        S.end.win.forEach(p => kay(pot, $('hd-p' + p).children[1], S.end.gain[p], fast ? 0 : 650));
        if (S.end.win.includes(0)) kutlama();
      }
    }
    if (!end) Masa.sil($('hd-kutla'));
    on = { no: S.no, stage: S.stage, phase: S.phase, bet: S.bet.slice() };
  }
  function kutlama() {
    const n = S.end.gain[0] - S.put[0];
    Masa.kutla($('hd-kutla'), S.end.win.length > 1 ? 'Potu bölüştün' : 'Kazandın!', `${n > 0 ? '+' : ''}${fis(n)}`, S.end.name[0]);
  }

  function draw() {
    if (!Oda.misafir) ekle();
    const end = S.phase === 'end', my = S.phase === 'act' && S.turn === 0 && !setup, o = my ? K.options(S) : null, acik = K.acik(S);
    /* Kazanan eli yapan beş kart parlar, ötekiler söner */
    const five = end && S.end.show && S.board.length === 5 ? new Set(S.end.win.flatMap(p => K.besli([...S.cards[p], ...S.board]))) : null;
    const isik = c => five ? five.has(c) ? 'parlak' : 'sonuk' : '';
    for (let p = 0; p < K.N; p++) koltuk(p, acik, five);
    for (let i = 0; i < 5; i++) {
      const c = S.board[i], el = $('hd-board').children[i];
      yaz(el, c === undefined ? '<div class="yuva"></div>' : Kart.html(c, `cevir d${i < 3 ? i : 0}`) + `<!--${S.no}-->`);
      el.className = c === undefined ? '' : isik(c);
    }
    const pot = end ? S.end.gain.reduce((a, b) => a + b, 0) : K.pot(S);
    yaz($('hd-pot'), `<small>Pot</small> <b>${fis(pot)}</b>`);
    yaz($('hd-fis'), end || pot === S.bet.reduce((a, b) => a + b, 0) ? '' : yigin(pot - S.bet.reduce((a, b) => a + b, 0)));
    $('hd-info').textContent = `El ${S.no} · Kör ${fis(S.bb / 2)}/${fis(S.bb)}`;
    yaz($('hd-hand'), S.cards[0].map((c, i) => Kart.html(c, `dagit d${i}`)).join('') + `<!--${S.no}-->`);
    [...$('hd-hand').children].forEach((x, i) => { x.classList.toggle('solgun', S.folded[0]); x.classList.toggle('sonuk', !!five && !S.folded[0] && !five.has(S.cards[0][i])); });
    const g = end ? 0 : gucum();
    $('hd-name').textContent = elim();
    $('hd-guc').hidden = !g;
    if (g) { $('hd-guc').className = 'g' + g; $('hd-guc').lastChild.textContent = GUC[g]; }
    if ($('hd-msg').textContent !== message()) $('hd-msg').textContent = message();

    const skip = S.folded[0] && !end, can = my && o.raise;
    if (!can) ayar = false;
    $('hd-act').hidden = skip || end || ayar;
    $('hd-ayar').hidden = $('hd-hazir').hidden = !ayar;
    $('hd-msg').hidden = ayar;
    $('hd-son').hidden = !(end || skip);
    $('hd-next').hidden = !(end || skip);
    $('hd-next').textContent = end ? bitti() ? 'Sonucu gör' : 'Sonraki el' : 'Eli hızlı bitir';
    $('hd-next').disabled = skip && fast;
    if (my) to = Math.max(o.min, Math.min(o.max, to || o.min));
    $('hd-fold').disabled = !my || !o.call;
    $('hd-call').disabled = !my;
    yaz($('hd-call'), my && o.call ? o.call === S.chips[0] ? `Rest<small>${fis(o.call)}</small>` : `Gör<small>${fis(o.call)}</small>` : 'Geç');
    $('hd-up').disabled = !can;
    $('hd-up').textContent = my && !S.cur ? 'Bahis' : 'Artır';
    if (can) {
      const r = $('hd-kol');
      r.min = o.min; r.max = Math.max(o.max, o.min); r.step = 10; r.value = to; r.disabled = o.max <= o.min;
      r.style.setProperty('--d', `${o.max > o.min ? (to - o.min) / (o.max - o.min) * 100 : 100}%`);
      r.setAttribute('aria-valuetext', fis(to));
      yaz($('hd-tamam'), `${to >= o.max ? 'Rest' : S.cur ? 'Artır' : 'Bahis'}<small>${fis(to)}</small>`);
      $('hd-minus').disabled = to <= o.min; $('hd-plus').disabled = to >= o.max;
    }
    hareket();

    Oda.yay();
    $('hd-dialog').hidden = !setup;
    if (setup) {
      const won = !S.fake && end && alive() === 1 && S.chips[0], lost = !S.fake && end && !S.chips[0] && bitti();
      $('hd-title').textContent = won ? 'Turnuvayı kazandın!' : lost ? `${alive() + 1}. oldun` : 'Masaya otur';
      $('hd-text').textContent = `Herkese 1.000 fiş, son kalan kazanır. Körler ${K.EVERY} elde bir yükselir.`;
      $('hd-cancel').hidden = !!(S.fake || won || lost);
    }
  }
  const save = () => { if (!S.fake && !Oda.misafir) kayit.save(S); };

  async function go() {
    const id = ++run;
    for (;;) {
      draw();
      if (Oda.misafir || setup || S.phase === 'end' || (S.phase !== 'street' && (S.turn === 0 || Oda.insan(S.turn)))) return;
      const runout = S.phase === 'street' && K.acik(S);
      await Ortak.wait(fast ? 60 : S.phase === 'street' ? runout ? 1500 : 850 : 700 + Ortak.rnd(500));
      if (id !== run) return;
      if (S.phase === 'street') { K.street(S); to = 0; } else K.act(S, ...K.ai(S));
      save();
    }
  }
  function hamle(p, e) {
    if (setup || S.turn !== p) return;
    if (S.phase === 'act' && ['fold', 'call', 'raise'].includes(e.a)) K.act(S, e.a === 'fold' && !K.options(S).call ? 'call' : e.a, Number.isFinite(e.to) ? e.to : 0);
    else return;
    save(); go();
  }
  const masa = {
    id: 'texas-holdem', yer: [1, 3, 2, 4], turnuva: true, para: p => S.chips[p] + (S.ek?.[p] ?? 0),
    ver(p, n) { if (S.fake) return false; S.ek ??= Array(K.N).fill(0); S.ek[p] += n; save(); draw(); return S.ek ? true : undefined; }, hamle, degis: () => go(),
    esle: p => q => q < 0 ? q : (q - p + K.N) % K.N,
    gorus(p) {
      if (S.fake) return null;
      const m = this.esle(p), d = a => a.map((_, q) => a[(q + p) % K.N]), acik = K.acik(S);
      return { ...S, kim: d([0, 1, 2, 3, 4]), chips: d(S.chips), ek: S.ek && d(S.ek), out: d(S.out), deck: [], cards: d(S.cards.map((k, q) => q === p || (acik && !S.folded[q]) ? k : k.map(() => null))), dealer: m(S.dealer),
        folded: d(S.folded), bet: d(S.bet), put: d(S.put), acted: d(S.acted), say: d(S.say), turn: m(S.turn),
        end: S.end && { show: S.end.show, gain: d(S.end.gain), win: S.end.win.map(m), name: d(S.end.show ? S.end.name : S.end.name.map(() => '')) } };
    },
    goster(v) {
      if (S && (S.turn !== v.turn || S.phase !== v.phase || S.stage !== v.stage)) { to = 0; ayar = false; }
      S = v; setup = fast = false; go();
    }
  };
  function mine(what) {
    if (setup || S.phase !== 'act' || S.turn) return;
    const e = { a: what, to };
    ayar = false;
    if (Oda.misafir) { draw(); return Oda.gonder(e); }
    to = 0; hamle(0, e);
  }
  /* Bahsi potun payına göre ayarlar */
  function size(kind, n) {
    const o = K.options(S), step = S.bb;
    if (kind === 'minus') to -= step;
    else if (kind === 'plus') to += step;
    else if (kind === 'all') to = o.max;
    else if (kind === 'kol') to = n > o.max - 10 ? o.max : n;
    else to = S.cur + (K.pot(S) + o.call) * (kind === 'half' ? .5 : 1);
    to = Math.max(o.min, Math.min(o.max, Math.round(to / 10) * 10));
    draw();
  }
  const benim = () => S.phase === 'act' && !S.turn && !setup;
  function init(el) {
    root = el;
    const hs = p => `<div id="hd-p${p}" class="hs"><div class="hs-kart"></div><i class="hs-yuz"></i><p class="hs-ad"><b></b><span></span></p><em class="hs-d" title="Dağıtan" hidden>D</em><div class="hs-soz"></div><div class="hs-bet"></div></div>`;
    root.innerHTML = `
      <div id="hd-table"><div class="masa" aria-hidden="true"></div>
        <div class="sira1">${hs(2)}${hs(3)}</div>
        <div class="sira2">${hs(1)}<div id="hd-orta"><div id="hd-fis"></div><p id="hd-pot"></p><p id="hd-info"></p></div>${hs(4)}</div>
        <div id="hd-board" aria-label="Ortadaki kartlar">${'<div></div>'.repeat(5)}</div>
        <div id="hd-me">${hs(0)}<div id="hd-hand" aria-label="Kartların"></div><div id="hd-el"><b id="hd-name"></b><div id="hd-guc" hidden><i></i><i></i><i></i><i></i><i></i><span></span></div></div></div>
        <div id="hd-kutla" class="kutla"></div>
      </div>
      <div id="hd-alt"><p id="hd-msg" role="status"></p>
        <div id="hd-hazir" hidden><button type="button" data-s="half">½ pot</button><button type="button" data-s="pot">Pot</button><button type="button" data-s="all">Rest</button><button type="button" id="hd-vaz">Vazgeç</button></div>
        <div id="hd-act"><button type="button" id="hd-fold">Pas</button><button type="button" id="hd-call"></button><button type="button" id="hd-up"></button></div>
        <div id="hd-ayar" hidden><button type="button" id="hd-minus" data-s="minus" aria-label="Azalt">−</button><input type="range" id="hd-kol" aria-label="Bahis"><button type="button" id="hd-plus" data-s="plus" aria-label="Çoğalt">+</button><button type="button" id="hd-tamam"></button></div>
        <div id="hd-son" hidden><button type="button" id="hd-next" hidden></button></div>
      </div>
      <div id="hd-dialog" class="pencere" role="dialog" aria-label="Texas Hold'em" hidden><div>${Masa.rakipler([1, 2, 3, 4])}<h2 id="hd-title"></h2><p id="hd-text"></p><button type="button" id="hd-start">Başla</button><button type="button" id="hd-cancel" class="vazgec">Vazgeç</button></div></div>`;
    tool = Ortak.tool('Yeni turnuva', () => { run++; setup = true; draw(); });
    for (const k of ['hd-hazir', 'hd-ayar']) $(k).addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b && benim()) size(b.dataset.s); });
    $('hd-kol').addEventListener('input', e => { if (benim()) size('kol', +e.target.value); });
    $('hd-fold').addEventListener('click', () => mine('fold'));
    $('hd-call').addEventListener('click', () => mine('call'));
    $('hd-up').addEventListener('click', () => { if (benim()) { ayar = true; draw(); } });
    $('hd-vaz').addEventListener('click', () => { ayar = false; draw(); });
    $('hd-tamam').addEventListener('click', () => mine('raise'));
    $('hd-next').addEventListener('click', () => {
      if (S.phase !== 'end') { fast = true; return go(); }
      if (bitti()) { setup = true; return draw(); }
      S = K.deal(S); fast = false; to = 0; save(); go();
    });
    $('hd-start').addEventListener('click', () => { S = K.match(); on = { no: 0 }; setup = false; fast = false; to = 0; save(); go(); });
    $('hd-cancel').addEventListener('click', () => { setup = false; go(); });
  }
  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      on = null; ayar = false;
      if (v) { S = null; Oda.ac(masa); return masa.goster(v); }
      S = kayit.load(); setup = !S; fast = false; to = 0;
      if (!S) S = { ...K.match(), fake: true };
      $('back').parentElement.append(tool);
      Oda.ac(masa);
      go();
    },
    goster: v => masa.goster(v),
    close() { run++; Masa.sil($('hd-kutla')); Oda.kapat(); tool.remove(); root.hidden = true; }
  };
})();
