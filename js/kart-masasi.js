/* Soliter ve Spider'ın ortak ekranı. Kartlar hep aynı elemandır, yalnızca yerleri değişir; böylece kayarak gider.
   cfg: { on, ad, K, tam, anlatim, secenek, dagit, sayi, yuz(S,c), sutun, sigar, olc(W,w), yeri(S,yer,i,o), bilgi(S) } */
function KartMasasi(cfg) {
  const K = cfg.K, $ = id => document.getElementById(id.replace(/^sl/, cfg.on));
  const kayit = Ortak.store(`dort-oyun.${cfg.kayit}`, d => cfg.tam(d.S) && Array.isArray(d.geri));
  const skor = Ortak.store(`dort-oyun.${cfg.kayit}-skor`, d => Number.isInteger(d.oyun) && Number.isInteger(d.galip));
  let root, tool, S = null, geri = [], kurulum = false, note = '', isaret = null, tut = null, kart = [], olcu = null, run = 0, topluyor = false, yuzler = '';

  const puan = () => skor.load() ?? { oyun: 0, galip: 0, enAz: null };
  const save = () => kayit.save({ S, geri });
  const ad = c => `${Kart.SAY[Kart.suit(c)]} ${{ 1: 'as', 11: 'vale', 12: 'kız', 13: 'papaz' }[K.say(c)] ?? K.say(c)}`, yaz = c => ad(cfg.yuz(S, c));

  function yuz(c) {
    const v = Kart.rank(c), resim = v > 8 && v < 12;
    return `<span class="kose${Kart.suit(c) % 2 ? ' al' : ''}"><b class="${v === 8 ? 'on' : ''}">${Kart.VAL[v]}</b>${Kart.sign(Kart.suit(c))}</span>${resim ? `<img class="resim" src="resim/kart/${'JQK'[v - 9]}${'SHCD'[Kart.suit(c)]}.webp" alt="" draggable="false">` : `<span class="orta">${Kart.sign(Kart.suit(c))}</span>`}`;
  }

  /* Her yerin sol üst köşesi; sütunlar uzayınca kartlar sıklaşır */
  function olc() {
    const m = $('sl-masa'), W = m.clientWidth, H = m.clientHeight;
    const n = cfg.sutun, dar = n > 7 ? 2.500 : 4;
    const w = Math.floor(Math.min((W - (n - 1) * dar) / n, H / cfg.sigar, 92)), h = w * 1.42, ara = Math.min((W - n * w) / (n - 1), w * .3), sol = (W - n * w - (n - 1) * ara) / 2;
    olcu = { w, h, H, x: i => sol + i * (w + ara), ust: h + Math.max(8, w * .22) };
    m.style.setProperty('--w', w + 'px');
  }
  function yeri(yer, i) {
    const o = olcu;
    if (yer[0] !== 's') return cfg.yeri(S, yer, i, o);
    const t = S.s[yer[1]], acik = t.k.length - t.kapali - 1, bos = o.H - o.ust - o.h;
    let k = o.w * .17, a = o.w * .46;
    const boy = t.kapali * k + Math.max(0, acik) * a;
    if (boy > bos) { k *= bos / boy; a *= bos / boy; }
    return [o.x(+yer[1]), o.ust + Math.min(i, t.kapali) * k + Math.max(0, i - t.kapali) * a];
  }

  function draw() {
    /* Spider'da kartların yüzü seçilen seri sayısına göre değişir */
    const y = Array.from({ length: cfg.sayi }, (_, c) => cfg.yuz(S, c));
    if (y.join() !== yuzler) { yuzler = y.join(); y.forEach((c, i) => { kart[i].innerHTML = yuz(c); }); }
    const koy = (el, [x, y]) => { el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px'); };
    for (const el of $('sl-masa').querySelectorAll('.yer')) {
      const y = el.dataset.yer;
      koy(el, yeri(y, 0));
      if (y === 'd') { const don = S.a?.length; el.innerHTML = don ? '↻' : ''; el.setAttribute('aria-label', don ? 'Desteyi yeniden çevir' : 'Deste bitti'); }
    }
    for (const yer of K.YERLER) K.dizi(S, yer).forEach((c, i, d) => {
      const el = kart[c], kapali = yer === 'd' || yer[0] === 's' && i < S.s[yer[1]].kapali, ust = i === d.length - 1;
      el.dataset.yer = yer; el.dataset.i = i;
      el.classList.toggle('kapali-kart', kapali);
      el.classList.toggle('ipucu', !!isaret && (isaret.ac ? yer === 'd' && ust : isaret.bas === yer && i >= isaret.i));
      el.style.zIndex = i + 1;
      const kullan = yer === 'd' ? ust : K.alinir(S, yer, i);
      el.tabIndex = kullan ? 0 : -1;
      el.setAttribute('aria-hidden', !kullan);
      el.setAttribute('aria-label', yer === 'd' ? `Desteden aç, ${d.length} kart` : yaz(c));
      if (!tut?.on || !tut.kartlar.includes(el)) koy(el, yeri(yer, i));
    });
    if (isaret?.ac && !S.d.length) $('sl-masa').querySelector('[data-yer=d].yer').classList.add('ipucu');
    else $('sl-masa').querySelector('[data-yer=d].yer').classList.remove('ipucu');

    const son = K.bitti(S), p = puan();
    $('sl-hamle').textContent = `Hamle ${S.hamle}`;
    $('sl-deste').textContent = cfg.bilgi(S);
    $('sl-msg').textContent = note;
    $('sl-geri').disabled = !geri.length || son || topluyor;
    $('sl-ipucu').hidden = K.toplanir(S);
    $('sl-ipucu').disabled = son || topluyor;
    $('sl-topla').hidden = !K.toplanir(S);
    $('sl-topla').disabled = topluyor;
    $('sl-dialog').hidden = !(kurulum || son && !topluyor);
    $('sl-kur').hidden = !kurulum;
    $('sl-vazgec').hidden = son;
    $('sl-son').hidden = kurulum || !son;
    if (son) $('sl-sonuc').textContent = `${S.hamle} hamlede bitirdin.${p.enAz ? ` En iyin ${p.enAz} hamle.` : ''}`;
    $('sl-puan').textContent = p.oyun ? `${p.oyun} oyunda ${p.galip} galibiyet` : '';
  }

  /* Hamleyi yapar, geri almak için öncesini saklar */
  function yap(is) {
    const once = JSON.stringify(S);
    if (!is()) return false;
    geri = [...geri, once].slice(-200);
    /* Oyun ilk hamlede sayılır; yalnızca bakıp geçilen dağıtım sayılmaz */
    if (!S.sayildi) { S.sayildi = true; const p = puan(); skor.save({ ...p, oyun: p.oyun + 1 }); }
    note = ''; isaret = null;
    son(); save();
    return true;
  }
  function son() {
    if (!K.bitti(S) || S.yazildi) return;
    S.yazildi = true;
    const p = puan();
    skor.save({ ...p, galip: p.galip + 1, enAz: p.enAz ? Math.min(p.enAz, S.hamle) : S.hamle });
  }
  const bos = () => S && !kurulum && !topluyor && !K.bitti(S);

  function dokun(yer, i, el) {
    if (!bos()) return;
    if (yer === 'd') { if (yap(() => K.ac(S))) draw(); else if (cfg.acmaz) { note = cfg.acmaz(S); draw(); } return; }
    if (!K.alinir(S, yer, i)) return;
    const son = K.hedef(S, yer, i);
    /* Hanedeki kart yalnızca sürüklenerek geri iner */
    if (son && yer[0] !== 'h') { yap(() => K.tasi(S, yer, i, son)); draw(); }
    else { el.classList.remove('olmaz'); void el.offsetWidth; el.classList.add('olmaz'); }
  }
  async function topla() {
    if (!bos()) return;
    const id = ++run;
    topluyor = true;
    yap(() => K.topla(S)); draw();
    while (!K.bitti(S)) {
      await Ortak.wait(70);
      if (id !== run) return;
      if (!K.topla(S)) break;
      son(); save(); draw();
    }
    await Ortak.wait(350);
    if (id !== run) return;
    topluyor = false; draw();
  }

  function surukle(m) {
    m.addEventListener('pointerdown', e => {
      const el = e.target.closest('.kart');
      if (!el || tut || !bos()) return;
      const yer = el.dataset.yer, i = +el.dataset.i;
      if (!K.alinir(S, yer, i)) return;
      tut = { p: e.pointerId, yer, i, x: e.clientX, y: e.clientY, on: false, kartlar: K.dizi(S, yer).slice(i).map(c => kart[c]) };
    });
    addEventListener('pointermove', e => {
      if (!tut || e.pointerId !== tut.p) return;
      const dx = e.clientX - tut.x, dy = e.clientY - tut.y;
      if (!tut.on && Math.hypot(dx, dy) < 8) return;
      if (!tut.on) { tut.on = true; tut.yerler = tut.kartlar.map((_, k) => yeri(tut.yer, tut.i + k)); }
      tut.kartlar.forEach((el, k) => { el.classList.add('tasinan'); el.style.setProperty('--x', tut.yerler[k][0] + dx + 'px'); el.style.setProperty('--y', tut.yerler[k][1] + dy + 'px'); });
    });
    const birak = e => {
      if (!tut || e.pointerId !== tut.p) return;
      const t = tut;
      tut = null;
      if (!t.on) return;
      m.dataset.tasindi = '1';
      setTimeout(() => delete m.dataset.tasindi, 0);
      t.kartlar.forEach(el => el.classList.remove('tasinan'));
      if (e.type === 'pointerup' && bos()) {
        /* Taşınan kartın en çok örttüğü uygun yer; yanlış yere bırakılan kart geri döner */
        const x = t.yerler[0][0] + e.clientX - t.x, y = t.yerler[0][1] + e.clientY - t.y, o = olcu;
        const ort = yer => {
          const [a] = yeri(yer, 0), [, b] = yeri(yer, Math.max(0, K.dizi(S, yer).length - 1));
          const yan = o.w - Math.abs(a - x), dik = yer[0] === 's' ? (y > o.ust - o.h * .5 ? o.h * 1.5 - Math.max(0, y - b) : 0) : o.h - Math.abs(y);
          return yan > 0 && dik > 0 ? yan * dik : 0;
        };
        const son = K.YERLER.filter(q => K.olur(S, t.yer, t.i, q) && ort(q) > 0).sort((a, b) => ort(b) - ort(a))[0];
        if (son) yap(() => K.tasi(S, t.yer, t.i, son));
      }
      draw();
    };
    addEventListener('pointerup', birak);
    addEventListener('pointercancel', birak);
    m.addEventListener('click', e => {
      const el = e.target.closest('[data-yer]');
      if (el && !m.dataset.tasindi) dokun(el.dataset.yer, +el.dataset.i, el);
    });
  }

  function basla(secim) {
    run++; topluyor = false;
    S = K.dagit(secim); geri = []; note = ''; isaret = null; kurulum = false;
    save(); draw();
  }
  const boyut = () => { if (S && !root.hidden) { olc(); draw(); } };

  function init(el) {
    root = el;
    root.innerHTML = `
      <div class="km-bilgi durum"><span id="sl-hamle"></span><span id="sl-deste"></span></div>
      <div id="sl-masa" class="km-alan" role="group" aria-label="${cfg.ad} masası">${K.YERLER.filter(y => y !== 'a').map(y => `<${y === 'd' ? 'button type="button"' : 'div'} class="kart yer" data-yer="${y}">${y[0] === 'h' ? Kart.sign(+y[1]) : ''}</${y === 'd' ? 'button' : 'div'}>`).join('')}${Array.from({ length: cfg.sayi }, (_, c) => `<button type="button" class="kart" data-c="${c}"></button>`).join('')}</div>
      <p id="sl-msg" role="status"></p>
      <div class="tuslar"><button type="button" id="sl-geri">Geri al</button><button type="button" id="sl-ipucu">İpucu</button><button type="button" id="sl-topla" class="ana" hidden>Hepsini topla</button></div>
      <div id="sl-dialog" class="pencere" role="dialog" aria-label="${cfg.ad}" hidden><div>
        <div id="sl-kur"><h2>Yeni oyun</h2><p>${cfg.anlatim}</p>
          ${cfg.secenek.map(([v, b, a]) => `<button type="button" data-cek="${v}">${b}<small>${a}</small></button>`).join('')}
          <button type="button" id="sl-vazgec" class="vazgec">Vazgeç</button></div>
        <div id="sl-son"><h2>Kazandın!</h2><p id="sl-sonuc"></p><button type="button" id="sl-yeni">Yeni oyun</button></div>
        <p id="sl-puan" class="km-puan"></p>
      </div></div>`;
    root.innerHTML = root.innerHTML.replaceAll('id="sl-', `id="${cfg.on}-`);
    root.classList.add('km');
    kart = Array.from({ length: cfg.sayi }, (_, c) => root.querySelector(`[data-c="${c}"]`));
    tool = Ortak.tool('Yeni oyun', () => { if (!topluyor) { kurulum = true; draw(); } });
    surukle($('sl-masa'));
    $('sl-geri').addEventListener('click', () => { if (!bos() || !geri.length) return; S = { ...JSON.parse(geri.pop()), sayildi: true }; note = ''; isaret = null; save(); draw(); });
    $('sl-ipucu').addEventListener('click', () => {
      if (!bos()) return;
      isaret = K.ipucu(S);
      note = !isaret ? 'İşe yarar hamle görünmüyor. Geri alabilir ya da yeni oyun açabilirsin'
        : isaret.ac ? S.d.length ? 'Desteden kart aç' : 'Desteyi yeniden çevir' : `${yaz(K.dizi(S, isaret.bas)[isaret.i])} oynanabilir`;
      draw();
    });
    $('sl-topla').addEventListener('click', topla);
    $('sl-kur').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.cek) basla(+b.dataset.cek); else if (b) { kurulum = false; draw(); } });
    $('sl-yeni').addEventListener('click', () => { kurulum = true; draw(); });
  }
  return {
    open(el) {
      el.hidden = false;
      if (!root) init(el);
      const d = kayit.load();
      kurulum = !d; note = ''; isaret = null; topluyor = false;
      if (d) ({ S, geri } = d);
      else { S = K.dagit(cfg.secenek[0][0]); geri = []; }
      $('back').parentElement.append(tool);
      addEventListener('resize', boyut);
      olc(); draw();
    },
    close() { run++; topluyor = false; tut = null; removeEventListener('resize', boyut); tool.remove(); root.hidden = true; }
  };
}
