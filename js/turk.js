/* Türk pokeri ekranı */
const Turk = (() => {
  const K = TurkKural, fis = Ortak.fis, $ = id => document.getElementById(id);
  const WHO = ['Sen', '1. oyuncu', '2. oyuncu', '3. oyuncu', '4. oyuncu'];
  const kayit = Ortak.store('dort-oyun.turk', d => ['chips', 'cards', 'deck', 'put', 'bet', 'folded', 'out', 'acted', 'say', 'degisti'].every(k => Array.isArray(d[k])) && d.chips.length === K.N);
  let root, tool, S = null, run = 0, setup = false, fast = false, to = 0, at = new Set(), eski = new Set();
  const alive = () => S.chips.filter(c => c > 0).length;

  function message() {
    if (S.phase === 'end') {
      const p = S.end.win[0], n = fis(S.end.gain[p]), ad = S.end.show ? `, ${S.end.name[p].toLocaleLowerCase('tr')}` : '';
      return p ? `${WHO[p]} ${n} aldı${ad}` : `Potu aldın: ${n}${ad}`;
    }
    if (S.phase === 'street') return S.stage ? 'Kartlar açılıyor' : S.acan < 0 ? 'Kimse açmadı, pot kaldı' : 'Kart değişecek';
    if (S.turn) return S.phase === 'degis' ? `${WHO[S.turn]} kart değiştiriyor` : `${WHO[S.turn]} düşünüyor`;
    if (S.phase === 'degis') return at.size ? `${at.size} kart bırakıyorsun` : 'Bırakacağın kartlara dokun, en çok 4';
    const o = K.options(S);
    if (!S.stage && !S.cur) return o.raise ? 'Açabilirsin' : 'Açmak için papaz per gerekir';
    return o.call ? `Sıra sende, görmek ${fis(o.call)}` : 'Sıra sende';
  }
  function draw() {
    const end = S.phase === 'end', my = S.phase === 'act' && S.turn === 0, sec = S.phase === 'degis' && S.turn === 0, o = my ? K.options(S) : null;
    for (let p = 0; p < K.N; p++) {
      const el = $('tp-p' + p), show = end && S.end.show && !S.folded[p];
      el.className = `koltuk${!end && S.phase !== 'street' && S.turn === p ? ' sira' : ''}${S.folded[p] ? ' pas' : ''}${end && S.end.win.includes(p) ? ' kazanan' : ''}`;
      const D = S.dealer === p ? '<em title="Dağıtan">D</em>' : '';
      el.innerHTML = `<i class="yuz" aria-hidden="true">${WHO[p][0]}</i><b>${p ? '' : 'Sen '}${S.out[p] ? 'Elendi' : fis(S.chips[p])} ${D}</b><small>${S.out[p] ? '' : show && p ? S.end.name[p] : S.say[p] || '&nbsp;'}</small>${p && !S.folded[p] ? `<div class="mini">${(show ? K.deger(S.cards[p]).sira : S.cards[p]).map(c => Kart.html(show ? c : null)).join('')}</div>` : ''}`;
    }
    $('tp-pot').innerHTML = `Pot <b>${fis(end ? S.end.gain.reduce((a, b) => a + b, 0) : K.pot(S))}</b>`;
    $('tp-info').innerHTML = `El ${S.no}, çip ${fis(S.cip)}${S.tur > 1 ? `, ${S.tur}. dağıtım` : ''}<br>${S.acan < 0 ? 'Açılış en az papaz per' : `${S.acan ? WHO[S.acan] : 'Sen'} açtı${S.acan ? '' : 'n'}`}`;
    /* Kartların sırası: seri değil sayı, büyükten küçüğe; değişimde gelenler parlar */
    const el = S.cards[0].slice().sort((a, b) => b % 13 - a % 13 || b - a);
    $('tp-hand').innerHTML = el.map(c => `<button type="button" data-c="${c}" ${sec ? '' : 'disabled'} aria-pressed="${at.has(c)}" aria-label="${Kart.say(c)}" class="${at.has(c) ? 'birak' : ''}">${Kart.html(c, `${S.folded[0] ? 'solgun' : ''}${eski.size && !eski.has(c) ? ' yeni' : ''}`)}</button>`).join('');
    $('tp-name').textContent = S.folded[0] ? '' : K.ad(S.cards[0]);
    if ($('tp-msg').textContent !== message()) $('tp-msg').textContent = message();

    const skip = S.folded[0] && !end;
    $('tp-raise').hidden = $('tp-act').hidden = skip || end || sec;
    $('tp-degis').hidden = !sec; $('tp-degis').textContent = at.size ? `${at.size} kart değiştir` : 'Değiştirme, böyle kal';
    $('tp-next').hidden = !(end || skip);
    $('tp-next').textContent = end ? alive() === 1 || !S.chips[0] ? 'Sonucu gör' : 'Sonraki el' : 'Eli hızlı bitir';
    $('tp-next').disabled = skip && fast;
    if (my) to = Math.max(o.min, Math.min(o.max, to || o.min));
    $('tp-fold').disabled = !my || !o.call;
    $('tp-call').disabled = !my;
    $('tp-call').textContent = my && o.call ? o.call === S.chips[0] ? `Rest (${fis(o.call)})` : `Gör (${fis(o.call)})` : 'Geç';
    const can = my && o.raise;
    $('tp-up').disabled = !can;
    $('tp-up').textContent = can ? to >= o.max ? `Rest (${fis(to)})` : `${S.cur ? 'Artır' : S.stage ? 'Bahis' : 'Aç'} (${fis(to)})` : S.stage || S.cur ? 'Artır' : 'Aç';
    for (const b of $('tp-raise').children) b.disabled = !can;
    if (can) { $('tp-minus').disabled = to <= o.min; $('tp-plus').disabled = to >= o.max; }

    $('tp-dialog').hidden = !setup;
    if (setup) {
      const won = !S.fake && end && alive() === 1 && S.chips[0], lost = !S.fake && end && !S.chips[0];
      $('tp-title').textContent = won ? 'Turnuvayı kazandın!' : lost ? `${alive() + 1}. oldun` : 'Türk pokeri';
      $('tp-cancel').hidden = !!(S.fake || won || lost);
    }
  }
  const save = () => { if (!S.fake) kayit.save(S); };

  async function go() {
    const id = ++run;
    for (;;) {
      draw();
      if (setup || S.phase === 'end' || (S.turn === 0 && S.phase !== 'street')) return;
      await Ortak.wait(fast ? 60 : S.phase === 'street' ? 1100 : S.phase === 'degis' ? 600 : 800);
      if (id !== run) return;
      if (S.phase === 'street') { K.street(S); to = 0; eski.clear(); at.clear(); }
      else if (S.phase === 'degis') K.degis(S, K.birak(S.cards[S.turn]));
      else K.act(S, ...K.ai(S));
      save();
    }
  }
  function mine(what) {
    if (setup || S.phase !== 'act' || S.turn) return;
    eski.clear(); K.act(S, what, to); to = 0; save(); go();
  }
  function size(kind) {
    const o = K.options(S);
    if (kind === 'minus') to -= S.bb;
    else if (kind === 'plus') to += S.bb;
    else if (kind === 'all') to = o.max;
    else to = S.cur + (K.pot(S) + o.call) * (kind === 'half' ? .5 : 1);
    to = Math.max(o.min, Math.min(o.max, Math.round(to / 10) * 10));
    draw();
  }
  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="tp-table"><div class="cuha"></div>
        <div id="tp-seats">${[2, 3, 1, 4].map(p => `<div id="tp-p${p}"></div>`).join('')}</div>
        <p id="tp-pot"></p><p id="tp-info"></p>
      </div>
      <p id="tp-msg" role="status"></p>
      <div id="tp-hand" role="group" aria-label="Kartların"></div>
      <div id="tp-me"><div id="tp-p0"></div><p id="tp-name"></p></div>
      <div id="tp-raise"><button type="button" id="tp-minus" data-s="minus" aria-label="Azalt">−</button><button type="button" id="tp-plus" data-s="plus" aria-label="Çoğalt">+</button><button type="button" data-s="half">½ pot</button><button type="button" data-s="pot">Pot</button><button type="button" data-s="all">Rest</button></div>
      <div id="tp-act" class="tuslar"><button type="button" id="tp-fold">Pas</button><button type="button" id="tp-call" class="ana"></button><button type="button" id="tp-up" class="ana"></button></div>
      <div class="tuslar"><button type="button" id="tp-degis" class="ana" hidden></button><button type="button" id="tp-next" class="ana" hidden></button></div>
      <div id="tp-dialog" class="pencere" role="dialog" aria-label="Türk pokeri" hidden><div><h2 id="tp-title"></h2>
        <p>5 oyuncu, 6'dan asa 36 kart, herkese 1.000 fiş. Son kalan kazanır, çip ${K.EVERY} elde bir yükselir.</p>
        <p>En az papaz perle açılır. Sonra en çok 4 kart değişir, bir bahis daha döner. Kimse açmazsa pot kalır.</p>
        <p>Büyükten küçüğe: sıralı renk, kare, <b>renk, ful, üçlü, kent</b>, döper, per.</p>
        <button type="button" id="tp-start">Başla</button><button type="button" id="tp-cancel" class="vazgec">Vazgeç</button></div></div>`;
    tool = Ortak.tool('Yeni turnuva', () => { run++; setup = true; draw(); });
    $('tp-hand').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || S.phase !== 'degis' || S.turn) return;
      const c = +b.dataset.c;
      if (!at.delete(c) && at.size < 4) at.add(c);
      draw();
    });
    $('tp-degis').addEventListener('click', () => { if (S.phase !== 'degis' || S.turn) return; eski = new Set(S.cards[0]); K.degis(S, [...at]); at.clear(); save(); go(); });
    $('tp-raise').addEventListener('click', e => { const b = e.target.closest('button'); if (b && S.phase === 'act' && !S.turn) size(b.dataset.s); });
    $('tp-fold').addEventListener('click', () => mine('fold'));
    $('tp-call').addEventListener('click', () => mine('call'));
    $('tp-up').addEventListener('click', () => mine('raise'));
    $('tp-next').addEventListener('click', () => {
      if (S.phase !== 'end') { fast = true; return go(); }
      if (alive() === 1 || !S.chips[0]) { setup = true; return draw(); }
      S = K.deal(S); fast = false; to = 0; eski.clear(); save(); go();
    });
    $('tp-start').addEventListener('click', () => { S = K.match(); setup = false; fast = false; to = 0; eski.clear(); at.clear(); save(); go(); });
    $('tp-cancel').addEventListener('click', () => { setup = false; go(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      S = kayit.load(); setup = !S; fast = false; to = 0; at.clear(); eski.clear();
      if (!S) S = { ...K.match(), fake: true };
      $('back').parentElement.append(tool);
      go();
    },
    close() { run++; tool.remove(); root.hidden = true; }
  };
})();
