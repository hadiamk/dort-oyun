/* Kendi çizdiğimiz iç mekân parçaları: vites kolu, konsol, ekranlar ve Juke için bütün kabin.
   Ölçüler metre; x = 0 orta; ön +z, sürücü (sol) +x tarafında. */
import * as T from '../kutuphane/three.module.min.js';
import { RoundedBoxGeometry } from '../kutuphane/RoundedBoxGeometry.js';

const kutu = (w, h, d, r = .02, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

function yazi(w, h, ciz) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; ciz(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const ekranResmi = () => yazi(1024, 512, (k, w, h) => {
  k.fillStyle = '#0a0d12'; k.fillRect(0, 0, w, h);
  k.fillStyle = '#16202b'; k.fillRect(20, 20, 600, h - 40); k.fillStyle = '#141a22'; k.fillRect(640, 20, w - 660, 226); k.fillRect(640, 266, w - 660, 226);
  k.strokeStyle = '#2d3f50'; k.lineWidth = 14; for (const [a, b, c, d] of [[20, 400, 620, 150], [180, 20, 330, 492], [20, 160, 620, 330], [470, 20, 430, 492]]) { k.beginPath(); k.moveTo(a, b); k.lineTo(c, d); k.stroke(); }
  k.strokeStyle = '#5aa7ff'; k.lineWidth = 12; k.beginPath(); k.moveTo(250, 492); k.lineTo(300, 285); k.lineTo(445, 238); k.lineTo(462, 20); k.stroke();
  k.fillStyle = '#fff'; k.beginPath(); k.arc(300, 285, 15, 0, 7); k.fill();
  k.fillStyle = '#e8edf2'; k.font = '600 74px sans-serif'; k.fillText('21,5°', 672, 126); k.font = '34px sans-serif'; k.fillStyle = '#8b98a5'; k.fillText('Klima', 672, 188);
  k.fillStyle = '#e8edf2'; k.font = '600 40px sans-serif'; k.fillText('Radyo', 672, 340); k.fillStyle = '#8b98a5'; k.font = '34px sans-serif'; k.fillText('Müzik kapalı', 672, 392);
});
const gostergeResmi = () => yazi(1024, 360, (k, w, h) => {
  k.fillStyle = '#07090c'; k.fillRect(0, 0, w, h);
  for (const [x, y] of [[190, '0'], [834, 'P']]) { k.lineWidth = 12; k.strokeStyle = '#26303a'; k.beginPath(); k.arc(x, 180, 140, 2.3, 7.12); k.stroke(); k.strokeStyle = '#cfd8e0'; k.beginPath(); k.arc(x, 180, 140, 2.3, 2.45); k.stroke();
    k.fillStyle = '#eef2f5'; k.font = '600 96px sans-serif'; k.textAlign = 'center'; k.fillText(y, x, 215); }
  k.font = '32px sans-serif'; k.fillStyle = '#8b98a5'; k.fillText('km/s', 190, 265); k.fillText('Hazır', 512, 190);
});

export function malzemeler(mal) {
  if (mal.ekran) return mal;
  const isik = r => new T.MeshBasicMaterial({ map: r, toneMapped: false });
  return Object.assign(mal, { ekran: isik(ekranResmi()), gosterge: isik(gostergeResmi()) });
}

export function parca(grup, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.userData.benim = true; grup.add(o); return o;
}

/* Otomatik vites kolu: körük, metal sap, deri topuz ve düğmesi */
export function vitesKolu(m) {
  const g = new T.Group();
  parca(g, kutu(.105, .012, .17, .006), m.parlak, 0, .006, 0);
  parca(g, kutu(.118, .008, .184, .004), m.krom, 0, .002, 0);
  const koruk = new T.LatheGeometry([[.036, 0], [.034, .012], [.03, .016], [.029, .026], [.024, .03], [.022, .04], [.014, .046]].map(p => new T.Vector2(...p)), 28);
  koruk.scale(1, 1, 1.35); parca(g, koruk, m.doseme, 0, .011, .01);
  const kol = new T.Group(); kol.position.set(0, .045, .01); kol.rotation.x = -.14; g.add(kol);
  parca(kol, new T.CylinderGeometry(.0065, .0075, .06, 16), m.krom, 0, .025, 0);
  const topuz = new T.LatheGeometry([[0, 0], [.013, 0], [.0165, .008], [.0185, .024], [.0225, .046], [.0235, .06], [.021, .073], [.013, .081], [0, .083]].map(p => new T.Vector2(...p)), 32);
  topuz.scale(1, 1, 1.28); parca(kol, topuz, m.deri, 0, .05, 0);
  parca(kol, new T.TorusGeometry(.0165, .0022, 8, 32), m.krom, 0, .056, 0, Math.PI / 2).scale.set(1, 1.28, 1);
  parca(kol, kutu(.008, .02, .012, .004), m.krom, .021, .108, .006, 0, 0, .1);
  const yz = yazi(64, 256, k => { k.fillStyle = '#0a0b0d'; k.fillRect(0, 0, 64, 256); k.font = '600 40px sans-serif'; k.textAlign = 'center'; ['P', 'R', 'N', 'D'].forEach((h, i) => { k.fillStyle = i ? '#b9c0c6' : '#ff5a4a'; k.fillText(h, 32, 52 + i * 58); }); });
  const e = parca(g, new T.PlaneGeometry(.016, .075), new T.MeshBasicMaterial({ map: yz }), .041, .0128, .01, -Math.PI / 2); e.rotation.z = Math.PI;
  return g;
}

/* Orta konsol: ön panele uzanan gövde, bardaklık, kol dayama */
export function konsol(m, { y0 = .3, y = .56, z0 = -.55, z1 = .42, en = .2 }) {
  const g = new T.Group(), L = z1 - z0, h = y - y0;
  parca(g, kutu(en, h, L, .03), m.ic, 0, y0 + h / 2, (z0 + z1) / 2);
  parca(g, kutu(en - .03, .008, L * .56, .004), m.parlak, 0, y + .001, z1 - L * .33);
  parca(g, kutu(en - .015, .075, L * .34, .03), m.doseme, 0, y + .03, z0 + L * .19);
  for (const d of [0, .085]) { parca(g, new T.TorusGeometry(.036, .003, 8, 32), m.krom, 0, y + .006, z1 - L * .57 + d, Math.PI / 2); parca(g, new T.CircleGeometry(.036, 32), m.siyah, 0, y + .0055, z1 - L * .57 + d, -Math.PI / 2); }
  const v = vitesKolu(m); v.position.set(0, y + .004, z1 - L * .27); g.add(v);
  return g;
}
export function ekranKoy(m, w, h, x, y, z, rx = -.12, ry = 0) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(-rx, Math.PI + ry, 0, 'YXZ');
  parca(g, kutu(w + .014, h + .014, .014, .007), m.parlak, 0, 0, -.008); parca(g, new T.PlaneGeometry(w, h), m.ekran, 0, 0, .0005); return g;
}
export function gostergeKoy(m, w, h, x, y, z, rx = .1) {
  const g = ekranKoy({ ...m, ekran: m.gosterge }, w, h, x, y, z, rx); return g;
}
function koltuk(m, w = .5, arka = false) {
  const g = new T.Group();
  parca(g, kutu(w, .13, .5, .055, 5), m.doseme, 0, 0, 0, -.12);
  if (!arka) for (const s of [-1, 1]) parca(g, kutu(.085, .15, .46, .04, 4), m.deri, s * (w / 2 - .02), .03, .01, -.12, 0, s * -.14);
  const sirt = new T.Group(); sirt.position.set(0, .04, -.24); sirt.rotation.x = -.32; g.add(sirt);
  parca(sirt, kutu(w * .94, .6, .13, .055, 5), m.doseme, 0, .3, 0);
  if (!arka) for (const s of [-1, 1]) parca(sirt, kutu(.09, .46, .15, .045, 4), m.deri, s * (w / 2 - .035), .27, .035, 0, s * -.2);
  for (const y of [.18, .34]) parca(sirt, kutu(w * .56, .006, .004, .002, 1), m.siyah, 0, y, .066);
  parca(sirt, kutu(.25, .16, .09, .042, 5), m.doseme, 0, .71, .012);
  for (const s of [-1, 1]) parca(sirt, new T.CylinderGeometry(.006, .006, .12, 10), m.krom, s * .06, .62, 0);
  return g;
}
function direksiyon(m) {
  const g = new T.Group();
  parca(g, new T.TorusGeometry(.18, .0155, 14, 60), m.deri, 0, 0, 0);
  parca(g, kutu(.15, .11, .05, .035, 5), m.ic, 0, -.005, -.02);
  for (const s of [-1, 1]) { parca(g, kutu(.09, .045, .022, .01), m.ic, s * .115, .01, -.006); parca(g, kutu(.045, .028, .006, .003), m.parlak, s * .108, .01, -.02); }
  parca(g, kutu(.04, .09, .02, .009), m.parlak, 0, -.115, -.004);
  parca(g, new T.CylinderGeometry(.035, .045, .2, 20), m.ic, 0, 0, .1, Math.PI / 2); return g;
}
/* Bütün kabin (Juke): ön panel, direksiyon, koltuklar, kapı içleri, taban, tavan */
export function tamKabin(m, o) {
  const g = new T.Group(), { en, taban, tavan, camAlti, onZ, arkaZ, yan } = o;
  parca(g, kutu(en, .04, onZ - arkaZ + .5, .01), m.hali, 0, taban, (onZ + arkaZ) / 2 + .1);
  parca(g, kutu(en, .5, .04, .01), m.hali, 0, taban + .22, onZ + .33, .5);
  /* ön panel */
  const p = new T.Shape(); p.moveTo(.42, .2); p.lineTo(.4, .3); p.quadraticCurveTo(.2, .35, .1, .33); p.quadraticCurveTo(-.02, .31, -.03, .25); p.lineTo(.02, .17); p.lineTo(.03, .1); p.quadraticCurveTo(.05, -.02, .17, -.06); p.lineTo(.42, -.06); p.closePath();
  const pg = new T.ExtrudeGeometry(p, { depth: en - .05, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 14 }); pg.translate(0, 0, -(en - .05) / 2); pg.rotateY(-Math.PI / 2);
  parca(g, pg, m.ic, 0, camAlti - .33, onZ - .06);
  parca(g, kutu(en, .03, o.raf, .014), m.siyah, 0, camAlti - .025, onZ + .32 + o.raf / 2 - .04);
  parca(g, kutu(en - .1, .07, .03, .012), m.doseme, 0, camAlti - .185, onZ - .045, .3);
  parca(g, kutu(en - .08, .006, .012, .003), m.krom, 0, camAlti - .143, onZ - .07);
  for (const x of [en / 2 - .11, .13, -.13, -en / 2 + .11]) { parca(g, new T.TorusGeometry(.043, .006, 10, 32), m.krom, x, camAlti - .1, onZ - .088, -.1); parca(g, new T.CylinderGeometry(.041, .041, .02, 28), m.siyah, x, camAlti - .1, onZ - .078, Math.PI / 2); for (const d of [-.018, 0, .018]) parca(g, kutu(.07, .004, .014, .002, 1), m.parlak, x, camAlti - .1 + d, onZ - .09); }
  g.add(ekranKoy(m, .27, .15, 0, camAlti + .03, onZ - .08, .1));
  parca(g, kutu(.33, .15, .2, .05, 5), m.ic, yan, camAlti - .02, onZ + .02);
  const gs = parca(g, new T.PlaneGeometry(.29, .1), m.gosterge, yan, camAlti - .012, onZ - .082, 0, Math.PI); gs.rotation.set(.15, Math.PI, 0);
  const d = direksiyon(m); d.position.set(yan, camAlti - .075, onZ - .26); d.rotation.x = .38; g.add(d);
  /* koltuklar */
  for (const x of [yan, -yan]) { const k = koltuk(m, .5); k.position.set(x, taban + .29, o.koltukZ); g.add(k); parca(g, kutu(.4, .2, .42, .02), m.siyah, x, taban + .12, o.koltukZ); }
  const a = koltuk(m, en - .16, true); a.position.set(0, taban + .32, o.arkaKoltukZ); g.add(a); parca(g, kutu(en - .1, .26, .46, .03), m.ic, 0, taban + .13, o.arkaKoltukZ);
  parca(g, kutu(en, .03, .5, .01), m.ic, 0, camAlti - .12, o.arkaKoltukZ - .72);
  g.add(konsol(m, { y0: taban, y: taban + .3, z0: o.koltukZ - .3, z1: onZ, en: .2 }));
  /* kapı içleri */
  for (const s of [-1, 1]) for (const [z0, z1] of [[o.koltukZ - .25, onZ + .2], [arkaZ + .3, o.koltukZ - .29]]) { const L = z1 - z0, z = (z0 + z1) / 2, x = s * (en / 2 + .015);
    parca(g, kutu(.035, camAlti - taban - .1, L, .015), m.ic, x, (camAlti + taban) / 2 - .02, z);
    parca(g, kutu(.03, .15, L * .7, .014), m.doseme, x - s * .013, camAlti - .19, z); parca(g, kutu(.07, .045, L * .55, .02), m.ic, x - s * .035, camAlti - .3, z); parca(g, kutu(.012, .018, .11, .006), m.krom, x - s * .028, camAlti - .12, z + L * .24); }
  parca(g, kutu(.2, .055, .02, .01), m.parlak, 0, tavan - .13, onZ - .28, .1, 0, 0);
  return g;
}
