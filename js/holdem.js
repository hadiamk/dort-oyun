/* Texas Hold'em ekranı */
const Holdem = (() => {
  const K = HoldemKural, fis = Ortak.fis, $ = id => document.getElementById(id);
  const WHO = ['Sen', '1. oyuncu', '2. oyuncu', '3. oyuncu', '4. oyuncu'];
  const kayit = Ortak.store('dort-oyun.holdem', d => ['chips', 'cards', 'board', 'deck', 'put', 'bet', 'folded', 'out', 'acted', 'say'].every(k => Array.isArray(d[k])) && d.chips.length === K.N);
  let root, tool, S = null, run = 0, setup = false, fast = false, to = 0;
  const alive = () => S.chips.filter(c => c > 0).length;
  /* Sen elensen de masada misafir varsa turnuva sürer */
  const bitti = () => alive() === 1 || (!S.chips[0] && !S.chips.some((c, p) => c && Oda.insan(p)));

  function result() {
    const w = S.end.win.map(p => WHO[p]), name = S.end.name[S.end.win[0]];
    if (S.end.win.length > 1) return `${w.join(' ve ')} potu bölüştü${name ? `: ${name}` : ''}`;
    const p = S.end.win[0], n = fis(S.end.gain[p]);
    return `${p ? `${w[0]} ${n} aldı` : `Potu aldın: ${n}`}${name ? `, ${name}` : ''}`;
  }
  function message() {
    if (Oda.misafir && S.out[0]) return S.chips[0] || S.ek?.[0] ? 'Fişin geldi, sonraki elde oyundasın' : 'Elendin, masa sahibi fiş verebilir';
    if (S.phase === 'end') return result();
    if (S.phase === 'street') return '';
    if (S.turn) return `${WHO[S.turn]} düşünüyor`;
    const { call } = K.options(S);
    return call ? `Sıra sende, görmek ${fis(call)}` : 'Sıra sende';
  }
  /* El sürerken verilen fiş el bitince eklenir */
  function ekle() { if (S.ek && S.phase === 'end') { S.chips = S.chips.map((c, p) => c + S.ek[p]); delete S.ek; } }
  function draw() {
    if (!Oda.misafir) ekle();
    const end = S.phase === 'end', my = S.phase === 'act' && S.turn === 0, o = my ? K.options(S) : null;
    for (let p = 0; p < K.N; p++) {
      const el = $('hd-p' + p), show = end && S.end.show && !S.folded[p];
      el.className = `koltuk${!end && S.phase === 'act' && S.turn === p ? ' sira' : ''}${S.folded[p] ? ' pas' : ''}${end && S.end.win.includes(p) ? ' kazanan' : ''}`;
      el.innerHTML = `<i class="yuz${Oda.im(p)}" aria-hidden="true">${WHO[p][0]}</i>${p && S.dealer !== p ? '' : `<b>${p ? '' : 'Sen '}${S.dealer === p ? '<em title="Dağıtan">D</em>' : ''}</b>`}<span>${S.out[p] ? 'Elendi' : fis(S.chips[p])}</span><small>${S.out[p] ? '' : show ? S.end.name[p] : S.say[p] || '&nbsp;'}</small>${p && !S.folded[p] ? `<div class="mini">${S.cards[p].map(c => Kart.html(show ? c : null)).join('')}</div>` : ''}`;
    }
    $('hd-board').innerHTML = Array.from({ length: 5 }, (_, i) => S.board[i] === undefined ? '<div class="kart yer"></div>' : Kart.html(S.board[i])).join('');
    $('hd-pot').innerHTML = `Pot <b>${fis(end ? S.end.gain.reduce((a, b) => a + b, 0) : K.pot(S))}</b>`;
    $('hd-info').textContent = `El ${S.no}, kör ${fis(S.bb / 2)} / ${fis(S.bb)}`;
    $('hd-hand').innerHTML = S.cards[0].map(c => Kart.html(c, S.folded[0] ? 'solgun' : '')).join('');
    $('hd-name').textContent = !S.folded[0] && S.board.length ? K.title([...S.cards[0], ...S.board]) : '';
    if ($('hd-msg').textContent !== message()) $('hd-msg').textContent = message();

    const skip = S.folded[0] && !end;
    $('hd-raise').hidden = $('hd-act').hidden = skip || end;
    $('hd-next').hidden = !(end || skip);
    $('hd-next').textContent = end ? bitti() ? 'Sonucu gör' : 'Sonraki el' : 'Eli hızlı bitir';
    $('hd-next').disabled = skip && fast;
    if (my) to = Math.max(o.min, Math.min(o.max, to || o.min));
    $('hd-fold').disabled = !my || !o.call;
    $('hd-call').disabled = !my;
    $('hd-call').textContent = my && o.call ? o.call === S.chips[0] ? `Rest (${fis(o.call)})` : `Gör (${fis(o.call)})` : 'Geç';
    const can = my && o.raise;
    $('hd-up').disabled = !can;
    $('hd-up').textContent = can ? to >= o.max ? `Rest (${fis(to)})` : `${S.cur ? 'Artır' : 'Bahis'} (${fis(to)})` : 'Artır';
    for (const b of $('hd-raise').children) b.disabled = !can;
    if (can) { $('hd-minus').disabled = to <= o.min; $('hd-plus').disabled = to >= o.max; }

    Oda.yay();
    $('hd-dialog').hidden = !setup;
    if (setup) {
      const won = !S.fake && end && alive() === 1 && S.chips[0], lost = !S.fake && end && !S.chips[0] && bitti();
      $('hd-title').textContent = won ? 'Turnuvayı kazandın!' : lost ? `${alive() + 1}. oldun` : 'Yeni turnuva';
      $('hd-text').textContent = `5 oyuncu, herkese 1.000 fiş. Son kalan kazanır. Körler ${K.EVERY} elde bir yükselir.`;
      $('hd-cancel').hidden = !!(S.fake || won || lost);
    }
  }
  const save = () => { if (!S.fake && !Oda.misafir) kayit.save(S); };

  async function go() {
    const id = ++run;
    for (;;) {
      draw();
      if (Oda.misafir || setup || S.phase === 'end' || (S.phase !== 'street' && (S.turn === 0 || Oda.insan(S.turn)))) return;
      const runout = S.phase === 'street' && K.inHand(S).filter(p => S.chips[p] > 0).length < 2;
      await Ortak.wait(fast ? 60 : S.phase === 'street' ? runout ? 1300 : 800 : 800);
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
      const m = this.esle(p), d = a => a.map((_, q) => a[(q + p) % K.N]), acik = S.phase === 'end' && S.end.show;
      return { ...S, chips: d(S.chips), ek: S.ek && d(S.ek), out: d(S.out), deck: [], cards: d(S.cards.map((k, q) => q === p || (acik && !S.folded[q]) ? k : k.map(() => null))), dealer: m(S.dealer),
        folded: d(S.folded), bet: d(S.bet), put: d(S.put), acted: d(S.acted), say: d(S.say), turn: m(S.turn),
        end: S.end && { show: S.end.show, gain: d(S.end.gain), win: S.end.win.map(m), name: d(S.end.show ? S.end.name : S.end.name.map(() => '')) } };
    },
    goster(v) {
      if (S && (S.turn !== v.turn || S.phase !== v.phase || S.stage !== v.stage)) to = 0;
      S = v; setup = fast = false; go();
    }
  };
  function mine(what) {
    if (setup || S.phase !== 'act' || S.turn) return;
    const e = { a: what, to };
    if (Oda.misafir) return Oda.gonder(e);
    to = 0; hamle(0, e);
  }
  /* Bahsi potun payına göre ayarlar */
  function size(kind) {
    const o = K.options(S), step = S.bb;
    if (kind === 'minus') to -= step;
    else if (kind === 'plus') to += step;
    else if (kind === 'all') to = o.max;
    else to = S.cur + (K.pot(S) + o.call) * (kind === 'half' ? .5 : 1);
    to = Math.max(o.min, Math.min(o.max, Math.round(to / 10) * 10));
    draw();
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="hd-table"><div class="cuha"></div>
        <div id="hd-seats">${[2, 3, 1, 4].map(p => `<div id="hd-p${p}"></div>`).join('')}</div>
        <p id="hd-pot"></p><div id="hd-board" aria-label="Ortadaki kartlar"></div><p id="hd-info"></p>
      </div>
      <p id="hd-msg" role="status"></p>
      <div id="hd-me"><div id="hd-p0"></div><div id="hd-hand" aria-label="Kartların"></div><p id="hd-name"></p></div>
      <div id="hd-raise"><button type="button" id="hd-minus" data-s="minus" aria-label="Azalt">−</button><button type="button" id="hd-plus" data-s="plus" aria-label="Çoğalt">+</button><button type="button" data-s="half">½ pot</button><button type="button" data-s="pot">Pot</button><button type="button" data-s="all">Rest</button></div>
      <div id="hd-act" class="tuslar"><button type="button" id="hd-fold">Pas</button><button type="button" id="hd-call" class="ana"></button><button type="button" id="hd-up" class="ana"></button></div>
      <div class="tuslar"><button type="button" id="hd-next" class="ana" hidden></button></div>
      <div id="hd-dialog" class="pencere" role="dialog" aria-label="Texas Hold'em" hidden><div><h2 id="hd-title"></h2><p id="hd-text"></p><button type="button" id="hd-start">Başla</button><button type="button" id="hd-cancel" class="vazgec">Vazgeç</button></div></div>`;
    tool = Ortak.tool('Yeni turnuva', () => { run++; setup = true; draw(); });
    $('hd-raise').addEventListener('click', e => { const b = e.target.closest('button'); if (b && S.phase === 'act' && !S.turn) size(b.dataset.s); });
    $('hd-fold').addEventListener('click', () => mine('fold'));
    $('hd-call').addEventListener('click', () => mine('call'));
    $('hd-up').addEventListener('click', () => mine('raise'));
    $('hd-next').addEventListener('click', () => {
      if (S.phase !== 'end') { fast = true; return go(); }
      if (bitti()) { setup = true; return draw(); }
      S = K.deal(S); fast = false; to = 0; save(); go();
    });
    $('hd-start').addEventListener('click', () => { S = K.match(); setup = false; fast = false; to = 0; save(); go(); });
    $('hd-cancel').addEventListener('click', () => { setup = false; go(); });
  }
  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      if (v) { S = null; Oda.ac(masa); return masa.goster(v); }
      S = kayit.load(); setup = !S; fast = false; to = 0;
      if (!S) S = { ...K.match(), fake: true };
      $('back').parentElement.append(tool);
      Oda.ac(masa);
      go();
    },
    goster: v => masa.goster(v),
    close() { run++; Oda.kapat(); tool.remove(); root.hidden = true; }
  };
})();
