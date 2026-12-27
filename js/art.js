/* Oyun çizimleri. Hepsi 240x170 SVG; resim dosyası gerekmez. */
/* Kart işaretleri: merkez 0,0 ve yaklaşık 20 birim boy */
const SUIT = {
  maca: ['#111', 'M0-10C3-5 10-1 10 4c0 5-6 6-8.500 2.500C2 9 3 10 4 11h-8c1-1 2-2 2.500-4.500C-4 10-10 9-10 4-10-1-3-5 0-10z'],
  kupa: ['#c8141d', 'M0 10C-4 4-10 0-10-5c0-6 8-6.500 10-1 2-5.500 10-5 10 1C10 0 4 4 0 10z'],
  karo: ['#c8141d', 'M0-11 8 0 0 11-8 0z'],
  sinek: ['#111', 'M0-10a5 5 0 0 1 4 8 5 5 0 1 1-2.800 7.500C1.500 8 2.500 10 4 11h-8c1.500-1 2.500-3 2.800-5.500A5 5 0 1 1-4-2a5 5 0 0 1 4-8z']
};

const ART = (() => {
  const svg = (s, fit = 'xMaxYMid') => `<svg viewBox="0 0 240 170" preserveAspectRatio="${fit}" aria-hidden="true" focusable="false">${s}</svg>`;
  const range = n => [...Array(n).keys()];

  function mayin() {
    const S = 34, COLS = 7, ROWS = 5;
    const flags = ['4,0', '1,3'], boom = '5,3';
    const mines = [...flags, boom];
    const closed = ['5,0', '6,0', '6,1', '0,3', '0,4', '1,4', '6,3', '6,4', '5,4'];
    const ink = ['', '#0000ff', '#007b00', '#ff0000', '#00007b'];
    const around = (x, y) => mines.filter(m => {
      const [a, b] = m.split(',').map(Number);
      return Math.abs(a - x) < 2 && Math.abs(b - y) < 2;
    }).length;
    let out = '';
    for (const y of range(ROWS)) for (const x of range(COLS)) {
      const k = `${x},${y}`, n = around(x, y);
      let c = '';
      if (flags.includes(k) || closed.includes(k)) {
        c = `<path fill="#fff" d="M0 0h34l-4 4H4v26l-4 4z"/><path fill="#7b7b7b" d="M34 34H0l4-4h26V4l4-4z"/>`;
        if (flags.includes(k)) c += `<path fill="#111" d="M17 7h2.500v16H17zM12 23h12v2h2v3H10v-3h2z"/><path fill="#ff0000" d="M19 7v10L9 12z"/>`;
      } else {
        c = `<path d="M.5 34V.5H34" fill="none" stroke="#7b7b7b"/>`;
        if (k === boom) c = `<path fill="#ff0000" d="M1 1h33v33H1z"/><g stroke="#111" stroke-width="2.500"><path d="M17 5v24M5 17h24M9 9l16 16M25 9 9 25"/></g><circle cx="17" cy="17" r="8" fill="#111"/><path fill="#fff" d="M12 12h4v4h-4z"/>`;
        else if (n) c += `<text x="17.500" y="26" text-anchor="middle" font-family="Verdana,Arial,sans-serif" font-weight="900" font-size="24" fill="${ink[n]}">${n}</text>`;
      }
      out += `<g transform="translate(${x * S + 2} ${y * S})"><path fill="#c0c0c0" d="M0 0h34v34H0z"/>${c}</g>`;
    }
    return svg(out, 'xMaxYMid slice');
  }

  function tavla() {
    const X = 18, W = 35, TOP = 9, BOT = 161;
    let out = `<path fill="#7a3f1d" d="M0 0h240v170H0z"/><path fill="#93522a" d="M0 0h5v170H0z"/><path fill="#3b1a0a" d="M13 6h220v158H13z"/><path fill="#d8a566" d="M16 9h214v152H16z"/>`;
    for (const i of range(6)) {
      const a = X + i * W, tip = a + W / 2;
      out += `<path fill="${i % 2 ? '#f3dfb4' : '#6d2415'}" d="M${a} ${TOP}h${W}L${tip} 76z"/>`;
      out += `<path fill="${i % 2 ? '#6d2415' : '#f3dfb4'}" d="M${a} ${BOT}h${W}L${tip} 94z"/>`;
    }
    const pul = (i, n, top, dark) => range(n).map(j => {
      const x = X + i * W + W / 2, y = top ? TOP + 16 + j * 31 : BOT - 16 - j * 31;
      const [base, edge, ring] = dark ? ['#241a17', '#000', '#5c4a43'] : ['#fbf4e4', '#b9a37c', '#cfbd97'];
      return `<circle cx="${x + 1.500}" cy="${y + 2.500}" r="15.500" fill="#0004"/><circle cx="${x}" cy="${y}" r="15" fill="${base}" stroke="${edge}"/><circle cx="${x}" cy="${y}" r="9.500" fill="none" stroke="${ring}" stroke-width="2"/>`;
    }).join('');
    out += pul(0, 2, 1, 1) + pul(2, 2, 1, 1) + pul(5, 2, 1, 0) + pul(0, 2, 0, 0) + pul(1, 2, 0, 0) + pul(4, 1, 0, 1) + pul(5, 2, 0, 1);
    const zar = (x, y, r, pips) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-11" y="-9" width="26" height="26" rx="5" fill="#0005"/><rect x="-13" y="-13" width="26" height="26" rx="5" fill="#fff" stroke="#c9c0ae"/>${pips.map(([a, b]) => `<circle cx="${a * 6.500}" cy="${b * 6.500}" r="2.600" fill="#111"/>`).join('')}</g>`;
    const six = [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]], five = [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]];
    return svg(out + zar(117, 90, -14, six) + zar(153, 82, 18, five));
  }

  const suit = (k, x, y, s) => `<path fill="${SUIT[k][0]}" transform="translate(${x} ${y}) scale(${s})" d="${SUIT[k][1]}"/>`;

  function batak() {
    const hand = [['J', 'karo'], ['Q', 'kupa'], ['10', 'sinek'], ['K', 'maca'], ['A', 'maca']];
    const card = ([v, k], i) => `<g transform="rotate(${-32 + i * 16} 122 250)"><rect x="77" y="24" width="94" height="136" rx="8" fill="#0003"/><rect x="75" y="20" width="94" height="136" rx="8" fill="#fff" stroke="#8b8b8b"/>
      <text x="88" y="43" text-anchor="middle" font-family="Zilla,Georgia,serif" font-weight="700" font-size="24" letter-spacing="${v === '10' ? -2 : 0}" fill="${SUIT[k][0]}">${v}</text>${suit(k, 88, 57, .8)}${i === 4 ? suit(k, 125, 92, 2.500) : ''}</g>`;
    return svg(`<g transform="translate(22 16) scale(.8)">${hand.map(card).join('')}</g>`);
  }

  const paper = (v, k, x, y, r, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-45" y="-64" width="94" height="136" rx="8" fill="#0004"/><rect x="-47" y="-68" width="94" height="136" rx="8" fill="#fff" stroke="#8b8b8b"/><text x="-32" y="-42" text-anchor="middle" font-family="Zilla,Georgia,serif" font-weight="700" font-size="28" fill="${SUIT[k][0]}">${v}</text>${suit(k, -32, -26, .9)}${suit(k, 6, 14, 2.700)}</g>`;
  const chip = (x, y, c, r = 25) => `<g transform="translate(${x} ${y})"><circle cx="1" cy="3" r="${r}" fill="#0006"/><circle r="${r}" fill="${c}"/><circle r="${r - 3.500}" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="${(r - 3.500) * .52} ${(r - 3.500) * .527}"/><circle r="${r - 10}" fill="${c}" stroke="#fff" stroke-width="1.500"/></g>`;
  const blackjack = () => svg(paper('A', 'maca', 128, 88, -10) + paper('K', 'kupa', 186, 92, 9));
  const holdem = () => svg(paper('A', 'karo', 92, 72, -12, .8) + paper('A', 'sinek', 140, 72, 6, .8) + chip(200, 70, '#111') + chip(200, 62, '#111') + chip(174, 118, '#c4161f') + chip(174, 110, '#c4161f') + chip(174, 102, '#c4161f') + chip(219, 118, '#1557b0') + chip(219, 110, '#1557b0'));
  function craps() {
    const cube = (x, y, r, pips) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-33" y="-29" width="72" height="72" rx="11" fill="#0005"/><rect x="-36" y="-36" width="72" height="72" rx="11" fill="#c4161f" stroke="#7c0a11" stroke-width="2"/>${pips.map(([a, b]) => `<circle cx="${a * 19}" cy="${b * 19}" r="7" fill="#fff"/>`).join('')}</g>`;
    return svg(cube(116, 92, -14, [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]]) + cube(192, 78, 16, [[-1, -1], [1, 1]]));
  }
  function sudoku() {
    const C = 34, rows = ['53  7  ', '6  195 ', ' 98    ', '8   6  ', '4  8 3 '];
    let out = `<path fill="#fffdf6" d="M2 0h238v170H2z"/>`;
    rows.forEach((row, y) => [...row].forEach((d, x) => { if (d !== ' ') out += `<text x="${x * C + 19}" y="${y * C + 27}" text-anchor="middle" font-family="Zilla,Georgia,serif" font-weight="700" font-size="27" fill="${(x + y) % 4 === 1 ? '#1557b0' : '#22120a'}">${d}</text>`; }));
    for (const i of range(8)) out += `<path d="M${i * C + 2} 0v170" stroke="#22120a" stroke-width="${i % 3 ? 1 : 3.500}"/>`;
    for (const i of range(6)) out += `<path d="M2 ${i * C}h238" stroke="#22120a" stroke-width="${i % 3 ? 1 : 3.500}"/>`;
    return svg(out, 'xMaxYMid slice');
  }

  return { mayin: mayin(), tavla: tavla(), batak: batak(), blackjack: blackjack(), holdem: holdem(), craps: craps(), sudoku: sudoku() };
})();
