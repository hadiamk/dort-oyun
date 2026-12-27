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

  function tool(label, run) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'arac'; b.textContent = label;
    b.addEventListener('click', run);
    return b;
  }
  const fis = n => n.toLocaleString('tr-TR');
  return { rnd, shuffle, wait, store, kasa, tool, fis };
})();

/* İskambil kartı: 0-51, seri = c/13, güç = c%13 (0 ikili, 12 as) */
const Kart = (() => {
  const SUITS = ['maca', 'kupa', 'sinek', 'karo'], SAY = ['Maça', 'Kupa', 'Sinek', 'Karo'];
  const VAL = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const suit = c => Math.floor(c / 13), rank = c => c % 13;
  const sign = s => `<svg class="isaret" viewBox="-11 -12 22 24" aria-hidden="true"><path fill="${SUIT[SUITS[s]][0]}" d="${SUIT[SUITS[s]][1]}"/></svg>`;
  /* Köşede sayı ve işaret, ortada büyük işaret ya da resimli kart çerçevesi */
  const face = c => {
    const v = rank(c), red = suit(c) % 2 ? ' al' : '', mark = sign(suit(c));
    return `<span class="kose${red}"><b>${VAL[v]}</b>${mark}</span><span class="orta${red}${v > 8 && v < 12 ? ' resim' : v === 12 ? ' as' : ''}">${v > 8 && v < 12 ? `<b>${VAL[v]}</b>` : ''}${mark}</span>`;
  };
  const say = c => `${SAY[suit(c)]} ${VAL[rank(c)]}`;
  const html = (c, cls = '') => c === null ? `<div class="kart kapali-kart ${cls}" role="img" aria-label="Kapalı kart"></div>` : `<div class="kart ${cls}" role="img" aria-label="${say(c)}">${face(c)}</div>`;
  return { SAY, VAL, suit, rank, sign, face, say, html };
})();
