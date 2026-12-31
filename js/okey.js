/* 101 Okey ekranı */
const Okey = (() => {
  const K = OkeyKural, ELLER = [7, 11, 21], SLOTS = 33, ROW = 11;
  const INK = ['kirmizi', 'siyahi', 'mavi', 'sari'], SAY = ['Kırmızı', 'Siyah', 'Mavi', 'Sarı'];
  const $ = id => document.getElementById(id);
  const { wait } = Ortak;
  const asil = p => S.kim?.[p] ?? p, ad = p => Masa.ad(p, asil(p));
  const kayit = Ortak.store('dort-oyun.okey', d => Array.isArray(d.hands) && d.hands.length === 4 && Array.isArray(d.stock) && Array.isArray(d.melds) && Array.isArray(d.rack) && [27, 30, SLOTS].includes(d.rack.length));
  let root, tool, S = null, run = 0, setup = false, pick = null, warn = null, kural = false, note = '', give = null, drag = null, fresh = null, atilan = -1, olay = null, hedef = -1, puan = false, kac = 7;

  function yukle() {
    const d = kayit.load();
    if (!d) return null;
    /* Önceki sürüm: dokuzarlı ıstaka, beş el, el dökümü yok */
    if (d.rack.length === 27) d.rack = [0, 9, 18].flatMap(i => [...d.rack.slice(i, i + 9), null]);
    /* Sonraki sürüm: onarlı ıstaka, gösterge hakkı yok */
    if (d.rack.length === 30) d.rack = [0, 10, 20].flatMap(i => [...d.rack.slice(i, i + 10), null]);
    if (d.gos === undefined) { const p = d.hands.findIndex(h => h.includes(d.ind ^ 1)); d.gos = p < 0 || d.opened[p] ? null : { p, id: d.ind ^ 1 }; }
    d.el ??= 5; d.eller ??= [];
    return d;
  }
  /* Okey masada da ıstakada da kapalı durur; sahte okey lacivert taştır, köşesinde yerine geçtiği sayı yazar. */
  const okeyMi = id => K.face(id, S.ok) === null;
  const label = id => { if (okeyMi(id)) return 'Okey'; const t = id > 103 ? S.ok : K.print(id); return `${id > 103 ? 'Sahte okey, ' : ''}${SAY[t.c]} ${t.n}`; };
  /* yerine: okeyin perde yerini tuttuğu sayı */
  const tile = (id, yerine) => { if (okeyMi(id)) return `<i class="yildiz">★</i>${yerine ? `<u>${yerine}</u>` : ''}`; if (id > 103) return `<i class="yildiz">❖</i><u class="${INK[S.ok.c]}">${S.ok.n}</u>`; const t = K.print(id); return `<b class="${INK[t.c]}">${t.n}</b><i class="${INK[t.c]}"></i>${typeof yerine === 'string' ? `<u>${yerine}</u>` : ''}`; };
  const cins = id => okeyMi(id) ? ' sirt' : id > 103 ? ' sahte' : '';
  const tas = (id, cls = '', yerine) => `<span class="tas${cins(id)} ${cls}">${tile(id, yerine)}</span>`;
  /* Çiftte gösterge ya da okey, yanındaki taşın sayısını alır */
  const esi = (m, i) => { const a = K.face(m.ids[i], S.ok), b = K.face(m.ids[1 - i], S.ok); return a && b && a.c === b.c && a.n === b.n ? 0 : !a || m.ids[i] === (S.ind ^ 1) ? String(b?.n ?? '★') : 0; };
  const sayisi = (m, i) => m.t === 'run' ? m.s + i : m.t === 'grp' ? m.n : esi(m, i);
  const sirtlar = n => `<div class="sira-tas" aria-hidden="true">${'<i></i>'.repeat(n)}</div>`;

  const save = () => { if (!Oda.misafir) kayit.save(S); };

  /* Istaka eldeki taşlarla aynı kalır; yeni taş ilk boş yere konur */
  function rack() {
    const h = new Set(S.hands[0]);
    S.rack = S.rack.map(i => h.has(i) ? i : null);
    for (const i of S.hands[0]) if (!S.rack.includes(i)) S.rack[S.rack.lastIndexOf(null)] = i;
  }
  function arrange(kind) {
    S.sort = kind;
    const h = S.hands[0], sets = kind === 'p' ? K.pairs(h, S.ok, K.gos(S, 0)) : K.solve(h, S.ok).melds.sort((a, b) => b.ids.length - a.ids.length || K.value(b) - K.value(a));
    const used = new Set(sets.flatMap(m => m.ids));
    const rest = h.filter(i => !used.has(i)).sort((a, b) => { const x = K.face(a, S.ok) || { c: 9, n: 0 }, y = K.face(b, S.ok) || { c: 9, n: 0 }; return x.c - y.c || x.n - y.n; });
    /* Her per ve çift bütün olarak bir kata girer, aralarında birer boşluk kalır */
    const kat = [[], [], []];
    for (const m of sets) {
      const r = kat.find(r => r.length + (r.length ? 1 : 0) + m.ids.length <= ROW);
      if (r) r.push(...(r.length ? [null] : []), ...m.ids); else rest.push(...m.ids);
    }
    /* Artan taşlar en boş kattan başlar; yer yetiyorsa perlerden boşlukla ayrılır */
    const sira = kat.slice().sort((a, b) => a.length - b.length);
    let bol = sira.reduce((n, r) => n + ROW - r.length, 0) - rest.length;
    for (const r of sira) {
      if (!rest.length) break;
      if (r.length && r.length < ROW && bol > 0) { r.push(null); bol--; }
      r.push(...rest.splice(0, ROW - r.length));
    }
    S.rack = kat.flatMap(r => [...r, ...Array(ROW - r.length).fill(null)]);
  }

  /* Yerdeki perlerin hepsi kaydırmadan görünsün: sığmadıkça taşlar küçülür, önce alttaki yuvarlaklar kalkar */
  function sigdir() {
    const el = $('ok-melds');
    const kucul = [1, .95, .9, .85, .8, .75, .7, .65, .6, .55];
    for (const [genis, k, sik] of [[0, 1, 0], [0, .9, 0], [1, 1, 0], [1, .9, 0], ...kucul.map(k => [1, k, 1])]) {
      $('ok-masa').classList.toggle('genis', !!genis);
      el.style.setProperty('--k', k); el.classList.toggle('sik', !!sik);
      if (el.scrollHeight <= el.clientHeight + 1) return;
    }
  }

  function draw() {
    rack();
    const mine = !setup && S.turn === 0, playing = mine && S.phase === 'play', h = S.hands[0];
    if (!h.includes(pick)) pick = null;
    /* Yalnızca ıstakada yan yana dizilmiş per ve çiftler sayılır */
    const elle = K.dizili(S.rack, S.ok), gos = K.gos(S, 0), two = K.ciftler(S.rack, S.ok, gos);
    const ciftci = S.opened[0] === 'p' || (!S.opened[0] && S.sort === 'p');
    const inSet = new Map([...(ciftci ? two : []), ...(S.opened[0] === 'p' ? [] : elle.melds)].flatMap(m => m.ids.map((id, i) => [id, sayisi(m, i)])));
    give = playing ? K.offer(S, 0, S.sort, { per: elle.melds, cift: two }) : null;
    const open = S.opened[0], fits = playing && open && pick !== null && h.length > 1, can = fits && K.live(S, pick), n = K.need(S);

    [1, 2, 3].forEach(p => {
      const el = $('ok-p' + p), o = S.opened[p], ceza = S.total[p] + (S.gain ? 0 : S.pen[p]);
      el.className = `oturan${S.turn === p && S.phase !== 'end' ? ' sira' : ''}${Masa.insan(p, asil(p)) ? ' insan' : ''}`;
      Masa.yaz(el, `${sirtlar(S.hands[p].length)}<div role="img" aria-label="${ad(p)}, ${S.hands[p].length} taş, ${ceza} puan${o ? ', açtı' : ''}"><i class="hs-yuz">${Masa.yuz(p, asil(p))}</i><p class="hs-ad"><b>${ad(p)}</b><span>${S.hands[p].length} taş</span><small>${ceza} puan</small></p>${o ? `<em class="${o}">${o === 's' ? 'Açtı' : 'Çift'}</em>` : ''}</div>`);
    });
    /* Herkes sağındaki köşeye atar; sol alttaki köşe 3. oyuncunundur, oradan alınır */
    [1, 2].forEach(p => { const d = S.disc[p].at(-1); $('ok-d' + p).innerHTML = d === undefined ? '<span class="tas bos"></span>' : `<span role="img" aria-label="${ad(p)} attı: ${label(d)}">${tas(d, atilan === p ? 'dustu' : '')}</span>`; });
    $('ok-melds').innerHTML = S.melds.length ? S.melds.map((m, i) => `<div class="per${fits && K.canAdd(m, pick, S.ok) ? ' uygun' : ''}" data-m="${i}" role="group" aria-label="${m.ids.map(label).join(', ')}">${m.ids.map((id, i) => tas(id, '', sayisi(m, i))).join('')}</div>`).join('')
      : `<p>Açmak için<br><b>${n.s}</b> puanlık per<br>ya da <b>${n.p}</b> çift</p>`;
    const from = S.disc[3].at(-1), wantDraw = mine && S.phase === 'draw';
    $('ok-stock').innerHTML = `<span class="tas sirt deste"></span><small>${S.stock.length} taş</small>`;
    $('ok-stock').disabled = !wantDraw;
    $('ok-stock').setAttribute('aria-label', `Desteden taş çek, ${S.stock.length} taş kaldı`);
    $('ok-take').innerHTML = `${from === undefined ? '<span class="tas bos"></span>' : tas(from, atilan === 3 ? 'dustu' : '')}`;
    $('ok-take').disabled = !wantDraw || from === undefined;
    $('ok-take').setAttribute('aria-label', from === undefined ? 'Yerde taş yok' : `Yerden al: ${label(from)}`);
    $('ok-ind').innerHTML = `${tas(S.ind)}<small>${gos === null ? 'Gösterge' : 'Gösterge sende'}</small>`;
    $('ok-ind').className = gos === null || S.phase === 'end' ? '' : 'sende';
    $('ok-ind').setAttribute('aria-label', `Gösterge ${label(S.ind)}${gos === null ? '' : ', çifte almak için dokun'}`);
    const last = S.disc[0].at(-1), ready = playing && S.must === null;
    $('ok-mine').className = `atik${ready ? ' hazir' : ''}`;
    $('ok-mine').innerHTML = last === undefined ? '<span class="tas bos">At</span>' : tas(last);

    $('ok-rack').innerHTML = S.rack.map((id, i) => id === null ? `<span class="yuva" data-i="${i}"></span>`
      : `<button type="button" class="tas${cins(id)}${id === gos ? ' gos' : ''}${inSet.has(id) ? ' perde' : ''}${id === pick ? ' secili' : ''}${id === S.must ? ' alinan' : ''}${id === fresh ? ' yenitas' : ''}${S.phase !== 'end' && K.live(S, id) ? ' islek' : ''}" data-i="${i}" data-id="${id}" aria-pressed="${id === pick}" aria-label="${label(id)}${okeyMi(id) && inSet.get(id) ? `, ${inSet.get(id)} yerine` : ''}">${tile(id, inSet.get(id))}${id === pick && playing && (can || S.must === null) ? `<em>${can ? K.okeyYeri(S.melds[K.spot(S, id)], id, S.ok) >= 0 ? 'Okeyi al' : 'İşle' : warn === id ? 'Yine de at' : 'At'}</em>` : ''}</button>`).join('');

    let msg = note;
    if (!msg) {
      if (S.phase === 'end') msg = '';
      else if (!mine) msg = `Sıra: ${ad(S.turn)}`;
      else if (wantDraw) msg = S.disc[3].length ? 'Taş çek ya da yerden al' : 'Desteden taş çek';
      else if (S.must !== null) msg = 'Aldığın taşı per yap ya da geri ver';
      else if (pick === null && !give && open === 'p' && elle.melds.length) msg = 'Çift açtın, per indiremezsin';
      else if (pick === null && !give && open === 's' && two.length && !S.opened.includes('p')) msg = 'Çift açan yok, çift indiremezsin';
      else msg = pick === null ? 'Taşı sağ alt köşeye sürükle' : can ? K.okeyYeri(S.melds[K.spot(S, pick)], pick, S.ok) >= 0 ? 'Bir daha dokun, okeyi al' : 'Bir daha dokun, işle' : fits && okeyMi(pick) ? 'Okeyi koyacağın sarı pere dokun' : 'Bir daha dokun, at';
    }
    if ($('ok-msg').textContent !== msg) $('ok-msg').textContent = msg;
    const olcu = (a, v, g) => `<span class="olcu${v >= g ? ' tamam' : ''}" style="--d:${Math.min(100, Math.round(v / g * 100))}%">${a} <b>${v}</b> / ${g}</span>`;
    Masa.yaz($('ok-sum'), open ? `<span class="olcu tamam" style="--d:100%">${open === 's' ? 'Açtın' : 'Çift açtın'}, ${h.length} taş</span>` : `${olcu('Per', elle.sum, n.s)} ${olcu('Çift', two.length, n.p)}`);
    Masa.yaz($('ok-puan'), Masa.kunye(Masa.yuz(0), 'Sen', `${S.total[0] + (S.gain ? 0 : S.pen[0])} puan ›`));
    $('ok-puan').hidden = playing && S.must !== null;

    sigdir();
    Oda.yay();

    const act = $('ok-open');
    act.textContent = open ? open === 'p' || give?.kind === 'p' ? 'Çift indir' : 'Per indir' : give ? `${give.kind === 'p' ? 'Çift aç' : 'Aç'} (${give.sum})` : 'Aç';
    act.disabled = !give;
    $('ok-back').hidden = !(playing && S.must !== null);

    const end = S.phase === 'end', over = end && S.no >= S.el;
    $('ok-dialog').hidden = !(end || setup || puan || kural);
    $('ok-kural').hidden = !kural;
    $('ok-tablo').hidden = !puan || kural;
    if (puan) {
      const ceza = S.gain ? [0, 0, 0, 0] : S.pen;
      $('ok-dokum').innerHTML = `<thead><tr><th>El</th>${[0, 1, 2, 3].map(p => `<th>${ad(p).replace(' oyuncu', '')}</th>`).join('')}</tr></thead><tbody>${S.eller.map((g, i) => `<tr><td>${S.no - (S.gain ? 0 : 1) - S.eller.length + i + 1}</td>${g.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}${ceza.some(Boolean) ? `<tr><td>Bu el ceza</td>${ceza.map(x => `<td>${x}</td>`).join('')}</tr>` : ''}</tbody><tfoot><tr><td>Toplam</td>${S.total.map((x, p) => `<td>${x + ceza[p]}</td>`).join('')}</tr></tfoot>`;
      $('ok-kacinci').textContent = `${S.no}. el / ${S.el}. ${S.kat ? 'Katlamalı' : 'Katlamasız'}. En az puanı olan kazanır.`;
    }
    $('ok-setup').hidden = !setup || puan || kural;
    for (const b of $('ok-kac').children) b.setAttribute('aria-pressed', +b.dataset.el === kac);
    $('ok-cancel').hidden = S.fake;
    $('ok-end').hidden = !end || setup || puan || kural;
    if (end && !setup) {
      const e = S.end, low = Math.min(...S.total), first = [0, 1, 2, 3].filter(p => S.total[p] === low);
      const how = [e.okey && 'okey atarak', e.pair && 'çiftten', e.hand && 'elden'].filter(Boolean).join(', ');
      const hand = e.cancel ? 'Dört kişi de çift açtı, el iptal' : e.p < 0 ? 'Taş bitti, kimse bitiremedi' : `${e.p ? ad(e.p) + ' bitirdi' : 'Bitirdin!'}${how ? ` (${how})` : ''}`;
      $('ok-title').textContent = over ? first.length > 1 ? 'Maç berabere' : first[0] ? `Maçı ${ad(first[0])} kazandı` : 'Maçı kazandın!' : hand;
      $('ok-how').textContent = over ? `Son el: ${hand}. En az puanı olan kazanır.` : 'En az puanı olan kazanır.';
      $('ok-score').innerHTML = '<tr><th>Oyuncu</th><th>Bu el</th><th>Toplam</th></tr>' + [0, 1, 2, 3].map(p => `<tr class="${p ? '' : 'ben'}"><td><i class="minik">${Masa.yuz(p, asil(p))}</i>${ad(p)}</td><td>${S.gain[p]}</td><td><b>${S.total[p]}</b></td></tr>`).join('');
      $('ok-next').textContent = over ? 'Yeni maç' : `Sonraki el (${S.no + 1} / ${S.el})`;
    }
  }

  function tell(p, s) {
    if (s.a === 'draw') return `${ad(p)} taş çekti`;
    if (s.a === 'take') return `${ad(p)} yerden ${label(s.id)} aldı`;
    if (s.a === 'open') return s.o.kind === 's' ? `${ad(p)} ${s.o.sum} ile açtı` : `${ad(p)} ${s.o.sum} çift açtı`;
    if (s.a === 'lay') return `${ad(p)} ${s.o.kind === 'p' ? 'çift' : 'per'} indirdi`;
    if (s.a === 'okey') return `${ad(p)} ${label(s.id)} koydu, okeyi aldı`;
    if (s.a === 'add') return `${ad(p)} ${label(s.id)} işledi`;
    return `${ad(p)} ${label(s.id)} attı${s.fine ? ', 101 ceza' : ''}`;
  }

  /* Rakibin sırası bitince kaydedilir; yarıda çıkılırsa rakip sırasını baştan oynar. */
  async function go() {
    const id = ++run;
    draw();
    if (Oda.misafir) return;
    while (!setup && S.phase !== 'end' && S.turn && !Oda.insan(S.turn)) {
      await wait(500);
      if (id !== run) return;
      const p = S.turn;
      for (const s of K.ai(S)) {
        if (s.a === 'discard' || S.phase === 'end') save();
        note = tell(p, s); atilan = s.a === 'discard' ? p : -1; olay = { p, s: { a: s.a, id: s.a === 'draw' ? undefined : s.id, fine: s.fine, o: s.o && { kind: s.o.kind, sum: s.o.sum } } }; draw(); atilan = -1;
        await wait(s.a === 'open' ? 1500 : s.a === 'draw' ? 450 : 800);
        if (id !== run) return;
      }
      note = ''; olay = null;
      draw();
    }
  }

  /* Misafirin hamlesi; kurala uymuyorsa hiçbir şey değişmez */
  function hamle(p, e) {
    if (setup || S.turn !== p) return;
    const h = S.hands[p], oyna = S.phase === 'play';
    if (e.a === 'stock' && S.phase === 'draw') K.draw(S);
    else if (e.a === 'take' && S.phase === 'draw' && K.canTake(S)) K.take(S);
    else if (e.a === 'back' && oyna && S.must !== null) K.giveBack(S);
    else if (e.a === 'lay' && oyna) {
      const hep = e.melds.flat();
      if (new Set(hep).size !== hep.length || !hep.every(i => h.includes(i))) return;
      const per = e.kind === 's' ? e.melds.map(i => K.per(i, S.ok)) : [], cift = e.kind === 'p' ? e.melds.map(i => i.length === 2 ? K.ciftler(i, S.ok, K.gos(S, p))[0] : null) : [];
      const o = [...per, ...cift].includes(null) || cift.includes(undefined) ? null : K.offer(S, p, e.kind, { per, cift });
      if (!o) return;
      K.lay(S, o);
    }
    else if (e.a === 'join' && oyna && S.opened[p] && h.includes(e.id)) { if (!K.add(S, e.id, e.to, !!e.basa)) return; }
    else if (e.a === 'at' && oyna && S.must === null && h.includes(e.id)) { K.discard(S, e.id); save(); return go(); }
    else return;
    save(); draw();
  }
  const masa = {
    id: 'okey-101', yer: [2, 1, 3], hamle, degis: () => go(),
    esle: p => q => q < 0 ? q : (q - p + 4) % 4,
    gorus(p) {
      if (S.fake) return null;
      const m = this.esle(p), d = a => a && a.map((_, q) => a[(q + p) % 4]), { rack, sort, ...A } = S;
      return { ...A, kim: d([0, 1, 2, 3]), gos: S.gos?.p === p ? { ...S.gos, p: 0 } : null, olay: olay && { p: m(olay.p), s: olay.s }, starter: m(S.starter), total: d(S.total), eller: S.eller.map(d), hands: d(S.hands.map((h, q) => q === p ? h : h.map(() => null))), stock: S.stock.map(() => null),
        disc: d(S.disc), melds: S.melds.map(x => ({ ...x, by: m(x.by) })), opened: d(S.opened), openAt: d(S.openAt), pen: d(S.pen), gain: d(S.gain), turn: m(S.turn), must: S.turn === p ? S.must : null, end: S.end && { ...S.end, p: m(S.end.p) } };
    },
    /* Istaka misafirin telefonunda durur; gelen ve giden taşlar yerine konur */
    goster(v) {
      const eski = S?.rack && S.no === v.no ? S.rack : null, el = v.hands[0];
      v.rack = eski ?? Array(SLOTS).fill(null); v.sort = S?.sort ?? 's'; setup = false; S = v;
      const giden = v.rack.filter(i => i !== null && !el.includes(i)), gelen = el.filter(i => !v.rack.includes(i));
      if (!eski || giden.length > 1 || gelen.length > 1) arrange(S.sort);
      else if (giden.length === 1 && gelen.length === 1) { S.rack[S.rack.indexOf(giden[0])] = fresh = gelen[0]; note = 'Okeyi aldın'; }
      else if (gelen.length === 1) { fresh = gelen[0]; rack(); if (hedef >= 0) yapis(fresh, hedef); note = ''; }
      hedef = -1;
      if (v.olay) { note = tell(v.olay.p, v.olay.s); atilan = v.olay.s.a === 'discard' ? v.olay.p : -1; } else if (S.turn) note = '';
      go(); atilan = -1;
      if (v.olay) note = '';
    }
  };

  function start(kat) {
    S = kat === undefined ? K.deal(S) : K.match(kat, kac);
    S.rack = Array(SLOTS).fill(null); S.sort = 's';
    arrange('s');
    pick = null; warn = null; note = ''; fresh = null; setup = false;
    save(); go();
  }

  /* Cezalı taş ilk denemede atılmaz, uyarı çıkar */
  function out(id) {
    const h = S.hands[0];
    if (S.must !== null) { note = 'Önce yerden aldığın taşı kullan ya da geri ver'; pick = id; return draw(); }
    const bad = h.length > 1 && (K.face(id, S.ok) === null ? 'Bu okey, atarsan 101 ceza yersin' : K.live(S, id) ? 'İşlek taş, atarsan 101 ceza yersin' : '');
    if (bad && warn !== id) { warn = id; pick = id; note = bad; return draw(); }
    warn = null; pick = null; note = ''; fresh = null;
    if (Oda.misafir) return Oda.gonder({ a: 'at', id });
    K.discard(S, id); save(); go();
  }
  const canPlay = () => !setup && !S.turn && S.phase === 'play';

  /* Taşı pere işler; to verilmezse uyan ilk pere */
  function join(id, to, e) {
    /* Okey bırakıldığı uca geçer: perin sol yarısı başı, sağ yarısı sonu */
    const k = e && $('ok-melds').querySelector(`[data-m="${to}"]`)?.getBoundingClientRect(), basa = !!k && e.clientX < k.left + k.width / 2;
    if (!S.opened[0]) note = 'Taş işlemek için önce açman gerekiyor';
    else if (Oda.misafir && K.canAdd(S.melds[to ?? K.spot(S, id)], id, S.ok)) { pick = null; warn = null; note = ''; return Oda.gonder({ a: 'join', id, to: to ?? K.spot(S, id), basa }); }
    else {
      const i = S.rack.indexOf(id), m = S.melds[to], r = K.add(S, id, to, basa);
      if (r) {
        note = ''; pick = null; warn = null;
        /* Alınan okey, verilen taşın ıstakadaki yerine gelir */
        if (r.okey !== undefined) { S.rack[i] = fresh = r.okey; note = 'Okeyi aldın'; }
        save();
      }
      else note = m?.t === 'grp' && m.ids.some(okeyMi) && K.face(id, S.ok)?.n === m.n ? 'Bu perden okey alınmaz' : 'Bu taş o pere uymuyor';
    }
    draw();
  }

  /* Çifte giden göstergeyi alır: eşi elindeyse o taş çiftte her taşa eş olur */
  function gosterge() {
    if (setup || S.phase === 'end') return;
    if (S.gos?.p === 0 && S.opened[0] === 's') note = 'Perle açtın, gösterge yalnız çiftte geçer';
    else if (K.gos(S, 0) === null) note = 'Göstergenin eşi sende yok, alamazsın';
    else { arrange('p'); pick = null; note = 'Gösterge sende: çiftte her taşa eş olur'; if (!S.turn) save(); }
    draw();
  }
  function press(what) {
    if (what === 'gos') return gosterge();
    if (S.turn || setup || S.phase === 'end') return;
    note = ''; warn = null;
    if (Oda.misafir) {
      if (what === 'take' && !K.canTake(S)) { note = S.opened[0] ? 'Bu taşı şu an kullanamazsın, desteden çek' : 'Bu taşla açamıyorsun, desteden çek'; return draw(); }
      if (what === 'back') pick = null;
      return Oda.gonder(what === 'lay' ? { a: 'lay', kind: give?.kind, melds: give?.melds.map(m => m.ids) ?? [] } : { a: what });
    }
    if (what === 'stock') { fresh = K.draw(S); }
    else if (what === 'take') {
      if (K.canTake(S)) fresh = K.take(S);
      else { note = S.opened[0] ? 'Bu taşı şu an kullanamazsın, desteden çek' : 'Bu taşla açamıyorsun, desteden çek'; return draw(); }
    }
    else if (what === 'back') { K.giveBack(S); pick = null; }
    else if (what === 'lay' && give) { K.lay(S, give); pick = null; arrange(S.sort); }
    save(); draw();
  }

  /* Taş, konduğu yerdeki perin parçası olur; per çıkınca çift düzeninden per düzenine geçilir */
  function yapis(id, to) {
    S.rack = K.yerlestir(S.rack, S.ok, id, to);
    if (S.opened[0] !== 'p' && K.dizili(S.rack, S.ok).melds.some(m => m.ids.includes(id))) S.sort = 's';
  }
  const uzak = (el, e) => { const r = el.getBoundingClientRect(); return Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); };

  /* Parmak perin tam üstüne gelmese de en yakın uyan per bulunur */
  const yakin = (e, d) => [...$('ok-melds').querySelectorAll('.uygun')].map(m => [uzak(m, e), m]).filter(x => x[0] < d).sort((a, b) => a[0] - b[0])[0]?.[1];

  /* Sürükleme: desteden ya da yerden ıstakaya, ıstakada yer değiştirme, ıstakadan sağ alt köşeye (atma) ya da bir perin üstüne (işleme).
     Dokunarak da oynanır: seçili taşa ikinci dokunuş onu atar ya da işler. */
  function dragging(box) {
    const slot = e => {
      const r = box.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * ROW), y = Math.floor((e.clientY - r.top) / r.height * 3);
      return x >= 0 && x < ROW && y >= 0 && y < 3 ? y * ROW + x : -1;
    };
    root.addEventListener('pointerdown', e => {
      const b = e.target.closest('#ok-rack button, #ok-stock, #ok-take');
      if (!b || b.disabled || drag || setup) return;
      drag = { al: b.id === 'ok-stock' ? 'stock' : b.id === 'ok-take' ? 'take' : '', id: +b.dataset.id, el: b.classList.contains('tas') ? b : b.querySelector('.tas'), x: e.clientX, y: e.clientY, p: e.pointerId, on: false };
    });
    addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.p) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on && Math.hypot(dx, dy) < 9) return;
      if (!drag.on) {
        const r = drag.el.getBoundingClientRect(), g = document.createElement('span');
        g.className = `tas ucan${drag.el.classList.contains('sirt') ? ' sirt' : ''}`; g.innerHTML = drag.el.innerHTML; g.querySelector('em')?.remove(); if (!drag.al && okeyMi(drag.id)) g.querySelector('u')?.remove();
        g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;font-size:${getComputedStyle(drag.el).fontSize}`;
        root.append(g);
        drag.on = true; drag.g = g; drag.el.classList.add('tasinan');
        root.classList.add(drag.al ? 'aliyor' : 'tasiyor');
        if (!drag.al && canPlay() && S.opened[0]) for (const m of $('ok-melds').querySelectorAll('.per')) m.classList.toggle('uygun', K.canAdd(S.melds[m.dataset.m], drag.id, S.ok));
      }
      drag.g.style.transform = `translate(${dx}px,${dy}px) scale(1.12)`;
    });
    const drop = e => {
      if (!drag || e.pointerId !== drag.p) return;
      const d = drag;
      drag = null;
      if (!d.on) return;
      d.g.remove();
      root.dataset.moved = '1';
      setTimeout(() => delete root.dataset.moved, 0);
      root.classList.remove('tasiyor', 'aliyor');
      if (e.type !== 'pointerup') return draw();
      if (d.al) {
        if (uzak(box, e) < 30 && !S.turn && S.phase === 'draw') {
          const to = slot(e);
          hedef = Oda.misafir ? to : -1;
          press(d.al);
          if (S.phase === 'play' && to >= 0) { yapis(fresh, to); save(); }
        }
        return draw();
      }
      if (canPlay() && S.hands[0].includes(d.id)) {
        const m = document.elementFromPoint(e.clientX, e.clientY)?.closest('.per');
        if (m) return join(d.id, +(m.classList.contains('uygun') ? m : yakin(e, 24) ?? m).dataset.m, e);
        if (uzak($('ok-mine'), e) < 34 && slot(e) < 0) return out(d.id);
        const y = slot(e) < 0 ? yakin(e, 40) : null;
        if (y) return join(d.id, +y.dataset.m, e);
      }
      yapis(d.id, slot(e)); save(); draw();
    };
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
    box.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || root.dataset.moved) return;
      const id = +b.dataset.id;
      if (id === pick && canPlay()) {
        if (S.opened[0] && S.hands[0].length > 1 && K.live(S, id)) return join(id); /* okey yalnızca bilerek, perin üstüne konur */
        return out(id);
      }
      pick = pick === id ? null : id;
      warn = null; if (!S.turn) note = '';
      draw();
    });
  }

  function init(el) {
    root = el;
    root.innerHTML = `
      <div id="ok-masa"><div class="masa" aria-hidden="true"></div>
        <div id="ok-d2" class="atik"></div><div id="ok-p2"></div><div id="ok-d1" class="atik"></div>
        <div id="ok-p3"></div><div id="ok-melds" aria-label="Yerdeki perler"></div><div id="ok-p1"></div>
        <button type="button" id="ok-take" class="atik" data-do="take"></button><div id="ok-orta"><button type="button" id="ok-ind" data-do="gos"></button><button type="button" id="ok-stock" data-do="stock"></button></div><div id="ok-mine"></div></div>
      <div id="ok-info"><button type="button" id="ok-puan" class="kunye" aria-label="Puan durumu"></button><div><p id="ok-msg" role="status"></p><p id="ok-sum"></p></div><button type="button" id="ok-back" hidden>Geri ver</button></div>
      <div id="ok-rack" role="group" aria-label="Istakan"></div>
      <div id="ok-bar"><button type="button" data-sort="s">Per diz</button><button type="button" data-sort="p">Çift diz</button><button type="button" id="ok-open" data-do="lay"></button></div>
      <div id="ok-dialog" class="pencere" role="dialog" aria-label="101 Okey" hidden><div>
        <div id="ok-setup">${Masa.rakipler([1, 2, 3])}<h2>Yeni maç</h2><p>Kaç el oynansın? En az puanı olan kazanır.</p>
          <div id="ok-kac" class="kac">${ELLER.map(n => `<button type="button" data-el="${n}">${n} el</button>`).join('')}</div>
          <button type="button" data-kat="0">Katlamasız<small>Herkes 101 ile açar</small></button>
          <button type="button" data-kat="1">Katlamalı<small>Her açan, bir öncekinden yüksek açar</small></button>
          <button type="button" class="vazgec" data-kural="1">Kurallar</button><button type="button" id="ok-cancel" class="vazgec">Vazgeç</button></div>
<div id="ok-kural"><h2>101 kuralları</h2><div class="kaydir">
          <h3>Taşlar</h3>
          <p>Herkese 21, başlayana 22 taş dağıtılır. <b>Okey</b>, göstergenin aynı renkte bir üstüdür ve her taşın yerine geçer. Gösterge 13 ise okey 1'dir. ❖ sahte okey, okeyin kendi sayısı olarak oynanır.</p>
          <h3>Per ve çift</h3>
          <p><b>Per:</b> Aynı renkten en az 3 sıralı taş ya da aynı sayıdan 3 veya 4 ayrı renk. 12-13-1 olmaz.</p>
          <p><b>Çift:</b> Aynı renk ve sayıdan iki taş.</p>
          <h3>Açmak</h3>
          <p>Perlerin toplamı en az 101 olmalı ya da en az 5 çiftin olmalı. Katlamalıda bir önceki açandan yüksek açılır.</p>
          <h3>Çifte gitmek ve gösterge</h3>
          <p>El dağıtıldığında göstergenin eşi sende ise <b>gösterge senindir</b>. O taş çiftte istediğin taşın eşi olur. Göstergeye dokununca çiftlerin dizilir. Perde bu taş yalnız kendi sayısıdır.</p>
          <p>Çift açan per indiremez, çift indirir ve taş işler. Perle açan, masada çift açan varsa çift de indirebilir.</p>
          <h3>Taş almak ve işlemek</h3>
          <p>Desteden çekersin. Solundakinin attığını ancak o sırada kullanabiliyorsan alırsın.</p>
          <p>Açtıktan sonra yerdeki perlere taş ekleyebilirsin.</p>
          <p>Yerdeki okeyin yerine asıl taşı koyarsan okey senin olur. Aynı sayılı perde bunun için dört taş tamam olmalı.</p>
          <h3>Ceza ve puan</h3>
          <p>İşlek taş ya da okey atmak 101 cezadır. En az puanı olan kazanır.</p>
          <table class="puanlar"><tr><th>El bitince</th><th>Puan</th></tr><tr><td>Bitiren</td><td>−101</td></tr><tr><td>Perle açan</td><td>Elindeki taşlar</td></tr><tr><td>Çift açan</td><td>Taşların 2 katı</td></tr><tr><td>Açmayan</td><td>202</td></tr><tr><td>Elde kalan okey</td><td>101 sayılır</td></tr></table>
          <p>Okey atarak, çiftten ya da kimse açmadan bitmek hepsini ikişer kat artırır. Deste biterse kimse 101 düşmez.</p>
          </div><button type="button" id="ok-kural-kapat">Tamam</button></div>
        <div id="ok-tablo"><h2>Puan durumu</h2><p id="ok-kacinci"></p><div class="kaydir"><table id="ok-dokum"></table></div><button type="button" id="ok-kapat">Kapat</button><button type="button" class="vazgec" data-kural="1">Kurallar</button></div>
        <div id="ok-end"><h2 id="ok-title"></h2><p id="ok-how"></p><table id="ok-score"></table><p class="bekle">Devamını masa sahibi başlatır</p><button type="button" id="ok-next"></button></div>
      </div></div>`;
    tool = Ortak.tool('Yeni maç', () => { run++; S = yukle() || S; puan = false; note = ''; setup = true; draw(); });
    $('ok-masa').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !root.dataset.moved) press(b.dataset.do); });
    $('ok-bar').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b?.dataset.sort) { arrange(b.dataset.sort); draw(); if (!S.turn) save(); }
      else if (b) press(b.dataset.do);
    });
    $('ok-dialog').addEventListener('click', e => { if (e.target.closest('[data-kural]')) { kural = true; draw(); } });
    $('ok-kural-kapat').addEventListener('click', () => { kural = false; draw(); });
    $('ok-setup').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b?.dataset.kural) return;
      if (b?.dataset.el) { kac = +b.dataset.el; draw(); }
      else if (b?.dataset.kat) start(b.dataset.kat === '1');
      else if (b) { setup = false; go(); }
    });
    $('ok-next').addEventListener('click', () => { if (S.no >= S.el) { setup = true; draw(); } else start(); });
    $('ok-puan').addEventListener('click', () => { puan = true; draw(); });
    $('ok-kapat').addEventListener('click', () => { puan = false; draw(); });
    $('ok-back').addEventListener('click', () => press('back'));
    $('ok-melds').addEventListener('click', e => { const m = pick === null ? null : yakin(e, 24); if (m) join(pick, +m.dataset.m, e); });
    addEventListener('resize', () => { if (!root.hidden) sigdir(); });
    document.fonts?.ready.then(() => { if (!root.hidden) sigdir(); });
    dragging($('ok-rack'));
  }

  return {
    open(el, v) {
      el.hidden = false;
      if (!root) init(el);
      if (v) { S = null; puan = kural = false; pick = null; warn = null; note = ''; Oda.ac(masa); return masa.goster(v); }
      S = yukle(); puan = kural = false; pick = null; warn = null; note = '';
      setup = !S;
      if (!S) { S = { ...K.match(false), rack: Array(SLOTS).fill(null), sort: 's', fake: true }; arrange('s'); }
      $('back').parentElement.append(tool);
      Oda.ac(masa);
      go();
    },
    goster: v => masa.goster(v),
    close() { run++; Oda.kapat(); drag?.g?.remove(); drag = null; root.classList.remove('tasiyor', 'aliyor'); tool.remove(); root.hidden = true; }
  };
})();
