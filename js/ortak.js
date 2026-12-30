/* Oyunların ortak kullandığı parçalar */
const Ortak = (() => {
  /* 0..n-1 arası, her sayının gelme olasılığı eşit */
  const box = new Uint32Array(1);
  function rnd(n) {
    const top = Math.floor(4294967296 / n) * n;
    do crypto.getRandomValues(box); while (box[0] >= top);
    return box[0] % n;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* Kayıt: telefon izin vermezse oyun yine çalışır, yalnızca kayıt kalıcı olmaz */
  function store(key, valid) {
    let text = null;
    return {
      save(d) { text = JSON.stringify(d); try { localStorage.setItem(key, text); } catch {} },
      load() {
        try { text = localStorage.getItem(key) ?? text; } catch {}
        try { const d = JSON.parse(text); return d && valid(d) ? d : null; } catch { return null; }
      }
    };
  }

  /* Blackjack ile Craps aynı oyun fişlerini kullanır; gerçek para yoktur */
  const START = 1000, bank = store('dort-oyun.kasa', d => Number.isInteger(d.chips) && d.chips >= 0);
  const kasa = {
    START,
    get: () => bank.load()?.chips ?? START,
    set: chips => bank.save({ chips }),
    add(n) { kasa.set(kasa.get() + n); }
  };

  /* Kaldırılan Craps'in masasında kalan fişler kasaya döner */
  try {
    const old = JSON.parse(localStorage.getItem('dort-oyun.craps'));
    localStorage.removeItem('dort-oyun.craps');
    const left = Object.values(old?.bets ?? {}).reduce((a, b) => a + b, 0);
    if (left > 0) kasa.add(left);
  } catch {}
  /* Kaldırılan Kılıç'ın masasında kalan bahis de öyle */
  try {
    const old = JSON.parse(localStorage.getItem('dort-oyun.kilic'));
    localStorage.removeItem('dort-oyun.kilic');
    const left = old?.phase === 'open' ? old.last || old.bet : 0;
    if (left > 0) kasa.add(left);
  } catch {}

  function tool(label, run) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'arac'; b.textContent = label;
    b.addEventListener('click', run);
    return b;
  }
  const fis = n => n.toLocaleString('tr-TR');
  /* Bahis fişleri; have: elde kalan fiş */
  const fisler = have => [10, 50, 100, 500].map(n => `<button type="button" class="fis f${n}" data-n="${n}" ${have >= n ? '' : 'disabled'} aria-label="${n} ekle"></button>`).join('');
  /* Zar resmi: red 1 ise kırmızı takım */
  const zar = (n, red = 0, cls = '', style = '') => `<i class="zar ${cls}" style="background-position:${(n - 1) * 20}% ${red * 100}%;${style}"></i>`;
  /* Karşıdakinin lafı: listeden, bir öncekinden farklı biri */
  let sonLaf = '';
  function laf(list) {
    const l = list.filter(x => x !== sonLaf);
    return sonLaf = (l.length ? l : list)[rnd(l.length || list.length)];
  }
  /* Masaya oturan bilgisayar oyuncu: fişi, alışılmış bahsi ve kaç el kalacağı */
  const otur = () => ({ here: true, chips: 100 * (5 + rnd(26)), taban: 10 * (1 + rnd(10)), left: 4 + rnd(12), bet: 0 });
  return { otur, rnd, shuffle, wait, store, kasa, tool, fis, fisler, zar, laf };
})();

/* İskambil kartı: 0-51, seri = c/13, güç = c%13 (0 ikili, 12 as) */
const Kart = (() => {
  const SUITS = ['maca', 'kupa', 'sinek', 'karo'], SAY = ['Maça', 'Kupa', 'Sinek', 'Karo'];
  const VAL = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const suit = c => Math.floor(c / 13), rank = c => c % 13;
  const sign = s => `<svg class="isaret" viewBox="-11 -12 22 24" aria-hidden="true"><path fill="${SUIT[SUITS[s]][0]}" d="${SUIT[SUITS[s]][1]}"/></svg>`;
  /* Sayı kartlarındaki işaretlerin yerleri: [sütun, yükseklik] */
  const L = 0, M = 1, R = 2, two = ys => ys.flatMap(y => [[L, y], [R, y]]);
  const PIPS = [[[M, 0], [M, 100]], [[M, 0], [M, 50], [M, 100]], two([0, 100]), [...two([0, 100]), [M, 50]], two([0, 50, 100]), [...two([0, 50, 100]), [M, 25]],
    [...two([0, 50, 100]), [M, 25], [M, 75]], [...two([0, 33.300, 66.700, 100]), [M, 50]], [...two([0, 33.300, 66.700, 100]), [M, 16.700], [M, 83.300]]];
  const middle = c => {
    const v = rank(c), s = suit(c);
    if (v > 8 && v < 12) return `<img class="resim" src="resim/kart/${'JQK'[v - 9]}${'SHCD'[s]}.webp" alt="" draggable="false">`;
    if (c === 12) return '<img class="resim as" src="resim/kart/AS.webp" alt="" draggable="false">';
    const [ink, d] = SUIT[SUITS[s]];
    const at = v === 12 ? [[31, 50, 2]] : PIPS[v].map(([x, y]) => [9 + x * 22, 11 + y * .78, y > 50 ? -.8 : .8]);
    return `<svg class="pipler" viewBox="0 0 62 100" aria-hidden="true"><g fill="${ink}">${at.map(([x, y, k]) => `<path transform="translate(${x} ${y}) scale(${k})" d="${d}"/>`).join('')}</g></svg>`;
  };
  /* Köşede sayı ve işaret, ortada kartın resmi */
  const face = c => `<span class="kose${suit(c) % 2 ? ' al' : ''}"><b class="${rank(c) === 8 ? 'on' : ''}">${VAL[rank(c)]}</b>${sign(suit(c))}</span>${middle(c)}`;
  const say = c => `${SAY[suit(c)]} ${VAL[rank(c)]}`;
  const html = (c, cls = '') => c === null ? `<div class="kart kapali-kart ${cls}" role="img" aria-label="Kapalı kart"></div>` : `<div class="kart ${cls}" role="img" aria-label="${say(c)}">${face(c)}</div>`;
  return { SAY, VAL, suit, rank, sign, face, say, html };
})();
