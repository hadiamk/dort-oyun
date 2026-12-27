/* Jant ve lastikler: ölçüye göre burada üretilir. Dış yüz +x'e bakar, merkez (0,0,0). */
import * as T from '../kutuphane/three.module.min.js';
import { mergeGeometries } from '../kutuphane/BufferGeometryUtils.js';

const INC = 0.0254, TAU = Math.PI * 2;
export const jantYaricap = inc => inc * INC / 2 + 0.011;

/* Verilen [r, x] çizgisini x ekseni çevresinde döndürür */
function torna(nokta, dilim = 72, a0 = 0, a = TAU) {
  const g = new T.LatheGeometry(nokta.map(([r, x]) => new T.Vector2(r, x)), dilim, a0, a);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/* Bir jant kolu: r0'dan r1'e, pahlı kesitli kapalı gövde.
   aci(t), en(t), yuz(t), kalinlik(t): t = 0 göbek, 1 çember */
function kol(r0, r1, aci, en, yuz, kalinlik, adim = 12) {
  const kesit = [[-1, .3], [-.72, 0], [.72, 0], [1, .3], [.8, 1], [-.8, 1]], n = kesit.length, p = [];
  const nokta = (t, [u, v]) => {
    const r = r0 + (r1 - r0) * t, a = aci(t), y = u * en(t) / 2;
    return [yuz(t) - v * kalinlik(t), Math.cos(a) * r - Math.sin(a) * y, Math.sin(a) * r + Math.cos(a) * y];
  };
  for (let i = 0; i < adim; i++) for (let k = 0; k < n; k++) {
    const t = i / adim, t2 = (i + 1) / adim, k2 = kesit[(k + 1) % n];
    const a = nokta(t, kesit[k]), b = nokta(t, k2), c = nokta(t2, k2), d = nokta(t2, kesit[k]);
    p.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

const duz = g => { const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute('uv'); return h; };
const birlestir = l => mergeGeometries(l.map(duz));

function cember(R, w, dudak = .012) {
  const i = R - .011;
  return torna([[i - .012, -w * .5], [R, -w * .5], [R, -w * .5 + .008], [i, -w * .5 + .02], [i - .012, -w * .28], [i - .03, -w * .16], [i - .03, w * .12],
    [i - .008, w * .3], [i, w * .5 - .02], [R, w * .5 - .008], [R + .001, w * .5], [R - dudak, w * .5 + .002], [R - dudak - .008, w * .5 - .012], [i - .02, w * .3], [i - .042, w * .12], [i - .042, -w * .2], [i - .022, -w * .45]], 80);
}
function gobek(r, x, kal) {
  const govde = torna([[.026, x - .006], [r * .82, x - .002], [r, x - .012], [r, x - kal], [.03, x - kal]], 40), bijon = [];
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * TAU + .3, g = torna([[0, .006], [.0075, .006], [.0085, 0], [.0085, -.012]], 6);
    g.translate(x - .002, Math.cos(a) * .054, Math.sin(a) * .054); bijon.push(g);
  }
  return { govde, koyu: [...bijon, torna([[0, x + .003], [.022, x + .002], [.027, x - .004], [.027, x - .02]], 32)] };
}

/* Tasarımlar: her biri {ana, koyu} geometri listesi döndürür */
const TASARIM = {
  beskol(R, w) {
    const x = w * .5 - .018, s = [];
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU;
      s.push(kol(.05, R - .012, () => a, t => .062 - .02 * Math.sin(t * Math.PI) + .018 * t, t => x - .02 * (1 - t) ** 2 - .006 * (1 - t), t => .036 - .014 * t)); }
    return { ana: s, x: x - .024, g: .078 };
  },
  ciftkol(R, w) {
    const x = w * .5 - .012, s = [];
    for (let k = 0; k < 5; k++) for (const y of [-1, 1]) { const a = k / 5 * TAU;
      s.push(kol(.055, R - .01, t => a + y * (.2 - .075 * t), t => .026 - .004 * t, t => x - .034 * (1 - t) ** 1.6, t => .034 - .014 * t)); }
    return { ana: s, x: x - .034, g: .075 };
  },
  onkol(R, w) {
    const x = w * .5 - .012, s = [];
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU;
      s.push(kol(.05, R - .01, () => a, t => .021 + .006 * t, t => x - .036 * (1 - t) ** 1.5, t => .034 - .016 * t)); }
    return { ana: s, x: x - .036, g: .07 };
  },
  turbin(R, w) {
    const x = w * .5 - .014, s = [];
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU;
      s.push(kol(.055, R - .01, t => a + .42 * t * t, t => .017 + .012 * t, t => x - .026 * (1 - t) ** 1.4, t => .03 - .014 * t)); }
    return { ana: s, x: x - .026, g: .072 };
  },
  ag(R, w) {
    const x = w * .5 - .02, s = [], n = 16;
    for (let k = 0; k < n; k++) for (const y of [-1, 1]) { const a = k / n * TAU;
      s.push(kol(.058, R - .016, t => a + y * .36 * t, () => .0105, t => x - .014 * (1 - t) - (y > 0 ? .001 : 0), () => .016, 9)); }
    return { ana: s, x: x - .01, g: .074, dudak: .022 };
  },
  celik(R, w) {
    const x = w * .5 - .045, s = [], n = 12;
    const ic = R - .035;
    s.push(torna([[.03, x], [.085, x], [.105, x + .016], [ic * .72, x + .016]], 60));
    for (let k = 0; k < n; k++) { const a = k / n * TAU;
      s.push(kol(ic * .7, R - .012, () => a, () => .036, t => x + .017 - .02 * t, () => .006, 5)); }
    return { ana: s, x: x + .004, g: .06 };
  }
};
export const JANTLAR = [
  ['orijinal', 'Orijinal'], ['bbs', 'BBS RS16'], ['beskol', 'Beş kollu'], ['ciftkol', 'Çift kollu'], ['onkol', 'On kollu'], ['turbin', 'Türbin'], ['ag', 'Ağ örgü'], ['celik', 'Çelik']
];

const kaydirmaz = (() => { /* lastik sırt deseni */
  let d; return () => {
    if (d) return d;
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const k = c.getContext('2d');
    k.fillStyle = '#fff'; k.fillRect(0, 0, 64, 256); k.strokeStyle = '#000'; k.lineWidth = 5;
    for (const [x0, x1, e] of [[60, 86, 10], [104, 152, -12], [170, 196, 10]]) for (const y of [16, 48]) { k.beginPath(); k.moveTo(y - e, x0); k.lineTo(y + e, x1); k.stroke(); }
    d = new T.CanvasTexture(c); d.wrapS = T.RepeatWrapping; d.repeat.set(46, 1); return d;
  };
})();

export function lastikGeo(R, Rj, w) {
  const i = Rj - .011, h = w / 2, p = [], ek = (r, x) => p.push([r, x]);
  ek(i, -h * .84); ek(Rj + .004, -h * .9); ek((R + Rj) / 2, -h * 1.04); ek(R - .02, -h * .95); ek(R - .006, -h * .84);
  const oluk = [-.52, -.18, .18, .52];
  for (const o of oluk) { const x = o * h; ek(R - .0005 - .003 * o * o, x - .006); ek(R - .009, x - .004); ek(R - .009, x + .004); ek(R - .0005 - .003 * o * o, x + .006); }
  ek(R - .006, h * .84); ek(R - .02, h * .95); ek((R + Rj) / 2 + .006, h * 1.035); ek((R + Rj) / 2, h * 1.045); ek((R + Rj) / 2 - .006, h * 1.04); ek(Rj + .012, h * .95); ek(Rj + .004, h * .9); ek(i, h * .84);
  const g = torna(p, 96), uv = g.attributes.uv, y = g.attributes.position;
  for (let k = 0; k < uv.count; k++) uv.setY(k, .5 + y.getX(k) / w * .98);
  return g;
}

/* secim: {jant, inc, en(mm)} ; olcu: {R, Rj, en(m)} ; mal: ortak malzemeler */
export function tekerYap(secim, R, w, mal, bbs) {
  const Rj = Math.min(jantYaricap(secim.inc), R - .03), grup = new T.Group(), ekle = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = true; o.userData.benim = true; grup.add(o); };
  const wj = w * .94;
  if (secim.jant === 'bbs' && bbs) {
    bbs.traverse(o => { if (!o.isMesh) return;
      const k = o.clone(); k.geometry = o.geometry; o.updateWorldMatrix(true, false);
      const s = new T.Group(); k.matrix.copy(o.matrixWorld); k.matrix.decompose(k.position, k.quaternion, k.scale);
      s.scale.set(wj / bbs.userData.derinlik, Rj, Rj); s.position.x = wj / 2; k.material = o.material.name === 'jant2' ? mal.jant2 : mal.jant; k.castShadow = true; s.add(k); grup.add(s); });
  } else if (secim.jant !== 'orijinal') {
    const t = (TASARIM[secim.jant] ?? TASARIM.beskol)(Rj, wj), g = gobek(t.g, t.x + .008, .05);
    ekle(birlestir([cember(Rj, wj, t.dudak), ...t.ana, g.govde]), mal.jant);
    ekle(birlestir(g.koyu), mal.jant2);
  }
  if (!mal.sirt) { mal.sirt = mal.lastik.clone(); mal.sirt.bumpMap = kaydirmaz(); mal.sirt.bumpScale = 3; }
  ekle(lastikGeo(R, Rj, w), mal.sirt);
  return grup;
}
