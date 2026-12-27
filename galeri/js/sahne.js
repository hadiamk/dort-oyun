/* 3B sahne: ışık, zemin, araç, malzemeler, kamera. Yalnızca değişiklik olunca çizer. */
import * as T from '../kutuphane/three.module.min.js';
import { GLTFLoader } from '../kutuphane/GLTFLoader.js';
import { OrbitControls } from '../kutuphane/OrbitControls.js';
import { MeshoptDecoder } from '../kutuphane/meshopt_decoder.js';
import { tekerYap } from './teker.js';
import * as kabin from './kabin.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const ORTAM = {
  studyo: { ust: 0x23262b, alt: 0x17181b, zemin: 0x3a3d42, cevre: 1, gunes: 1.6, gunesRenk: 0xffffff, pozlama: 1, yon: [2.5, 6, 2] },
  gunduz: { ust: 0x8fb2d6, alt: 0x8a8a84, zemin: 0x8d8e8b, cevre: 1.05, gunes: 3.2, gunesRenk: 0xfff3df, pozlama: .92, yon: [4, 6, 3] },
  aksam: { ust: 0x3b4a6b, alt: 0x3a2f2c, zemin: 0x4a4542, cevre: .8, gunes: 2.6, gunesRenk: 0xffa45e, pozlama: 1, yon: [6, 2.6, 4] },
  gece: { ust: 0x10141f, alt: 0x0e1014, zemin: 0x2a2d33, cevre: 1, gunes: 1.1, gunesRenk: 0xa9c0ff, pozlama: 1.05, yon: [-3, 6, -2] }
};

export class Sahne {
  constructor(tuval, bitti) {
    const r = this.r = new T.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    this.tuval = tuval; this.s = new T.Scene(); this.k = new T.PerspectiveCamera(32, 1, .05, 60); this.bitti = bitti; this.ic = null; this.kirli = true; this.altPay = 0;
    this.o = new OrbitControls(this.k, tuval); Object.assign(this.o, { enableDamping: true, dampingFactor: .09, enablePan: false, minDistance: 3.1, maxDistance: 11, maxPolarAngle: 1.53, rotateSpeed: .75 }); this.o.target.set(0, .68, 0);
    this.o.addEventListener('change', () => this.kirli = true); this.o.addEventListener('start', () => this.gecis = null);
    this.gunes = new T.DirectionalLight(0xffffff, 2); this.gunes.castShadow = true; Object.assign(this.gunes.shadow, { bias: -.0004, normalBias: .025, radius: 5 }); this.gunes.shadow.mapSize.set(2048, 2048);
    Object.assign(this.gunes.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 16 }); this.s.add(this.gunes, this.gunes.target);
    this.icIsik = new T.PointLight(0xfff4e6, 0, 3, 1.2); this.icDolgu = new T.HemisphereLight(0xffffff, 0x8a8680, 0); this.s.add(this.icIsik, this.icDolgu);
    this.zeminKur(); this.malzemeKur(); this.ortam('studyo'); this.bakis();
    new ResizeObserver(() => this.boyut()).observe(tuval.parentElement);
    tuval.addEventListener('webglcontextlost', e => { e.preventDefault(); this.kayip = true; });
    tuval.addEventListener('webglcontextrestored', () => { this.kayip = false; this.cevreler = {}; this.ortam(this.ortamAdi); this.golge(); });
    this.dongu = this.dongu.bind(this);
  }
  boyut() {
    const e = this.tuval.parentElement, w = e.clientWidth, h = e.clientHeight; if (!w || !h) return;
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false); this.k.aspect = w / h; this.kadraj(); this.kirli = true;
  }
  /* Dar ekranda araç yandan da sığsın; alttaki panel kadarını yukarı kaydır */
  kadraj() {
    const w = this.tuval.parentElement.clientWidth, h = this.tuval.parentElement.clientHeight; if (!h) return;
    const p = this.altPay; this.k.fov = this.ic ? this.icFov : T.MathUtils.clamp(2 * Math.atan(.285 / Math.min(1.25, w / h)) * 57.3, 26, 62);
    this.k.aspect = w / h; if (p) this.k.setViewOffset(w, h, 0, p / 2, w, h); else this.k.clearViewOffset(); this.k.updateProjectionMatrix(); this.kirli = true;
  }
  pay(px) { this.altPay = px; this.kadraj(); }

  zeminKur() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const k = c.getContext('2d'), g = k.createRadialGradient(256, 256, 60, 256, 256, 256);
    g.addColorStop(0, '#fff'); g.addColorStop(.45, '#bbb'); g.addColorStop(1, '#000'); k.fillStyle = g; k.fillRect(0, 0, 512, 512);
    this.zemin = new T.Mesh(new T.CircleGeometry(9, 64), new T.MeshStandardMaterial({ roughness: .42, metalness: .1, alphaMap: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    this.zemin.rotation.x = -Math.PI / 2; this.zemin.receiveShadow = true; this.zemin.renderOrder = -2;
    const a = document.createElement('canvas'); a.width = 256; a.height = 512; const q = a.getContext('2d'); q.filter = 'blur(1px)';
    /* yumuşak temas gölgesi: iç içe yuvarlak dikdörtgenler */
    for (let i = 0; i < 34; i++) { q.fillStyle = 'rgba(0,0,0,.062)'; q.beginPath(); const m = 14 + i * 1.9; q.roundRect(m, m * 1.35, 256 - 2 * m, 512 - 2.7 * m, 60); q.fill(); }
    this.temas = new T.Mesh(new T.PlaneGeometry(2.5, 5.2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(a), transparent: true, depthWrite: false, toneMapped: false }));
    this.temas.rotation.x = -Math.PI / 2; this.temas.position.y = .003; this.temas.renderOrder = -1; this.s.add(this.zemin, this.temas);
  }
  /* Stüdyo yansımaları: büyük ışık panelleri olan küçük bir oda */
  cevre(ad) {
    this.cevreler ??= {}; if (this.cevreler[ad]) return this.cevreler[ad];
    const o = ORTAM[ad], s = new T.Scene(), c = new T.Color(), ust = new T.Color(o.ust), alt = new T.Color(o.alt);
    const g = new T.SphereGeometry(20, 32, 24), p = g.attributes.position, r = new Float32Array(p.count * 3);
    const ufuk = { studyo: 0x3a3e44, gunduz: 0xe6e9ea, aksam: 0xf08a4a, gece: 0x27304a }[ad], u = new T.Color(ufuk);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; y > 0 ? c.copy(u).lerp(ust, Math.min(1, y ** .55)) : c.copy(alt); c.toArray(r, i * 3); }
    g.setAttribute('color', new T.BufferAttribute(r, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const panel = (w, h, x, y, z, k, renk = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(renk).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    if (ad === 'studyo') { panel(2.6, 13, 0, 8, 0, 9); panel(1.1, 13, -5.5, 7, 0, 7); panel(1.1, 13, 5.5, 7, 0, 7); panel(9, 1.2, 0, 3.4, 11, 4); panel(9, 1.2, 0, 3.4, -11, 4); panel(1, 5, 11, 2.5, 5, 3); panel(1, 5, -11, 2.5, -5, 3); }
    else if (ad === 'gunduz') { panel(5, 5, 8, 12, 6, 16, 0xfff4e0); panel(16, 6, -6, 9, -6, 1.5); }
    else if (ad === 'aksam') { panel(4, 2.2, 12, 3.4, 8, 16, 0xffa050); panel(18, 2, -8, 3, 10, 1.6, 0xff9a70); }
    else { panel(.7, 9, -4, 8, 0, 9, 0xcfdcff); panel(.7, 9, 4, 8, 0, 9, 0xffe2bd); panel(10, .8, 0, 3, 12, 5, 0xffcf9a); panel(1, 4, 10, 3, 4, 4, 0xbfd0ff); }
    const pm = new T.PMREMGenerator(this.r), t = pm.fromScene(s, .012).texture; pm.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    return this.cevreler[ad] = t;
  }
  ortam(ad) {
    const o = ORTAM[ad] ?? ORTAM.studyo; this.ortamAdi = ad in ORTAM ? ad : 'studyo';
    this.s.environment = this.cevre(this.ortamAdi); this.s.environmentIntensity = o.cevre; this.r.toneMappingExposure = o.pozlama;
    this.gunes.color.set(o.gunesRenk); this.gunes.intensity = o.gunes; this.gunes.position.set(...o.yon); this.zemin.material.color.set(o.zemin); this.icAyar(); this.golge();
  }
  golge() { this.r.shadowMap.needsUpdate = true; this.kirli = true; }

  malzemeKur() {
    const S = p => new T.MeshStandardMaterial({ side: T.DoubleSide, ...p }), P = p => new T.MeshPhysicalMaterial({ side: T.DoubleSide, ...p });
    const m = this.m = {
      boya: P({ color: 0x888888, metalness: .55, roughness: .42, clearcoat: 1, clearcoatRoughness: .035 }), siyah: S({ color: 0x141516, roughness: .62 }), parlak: P({ color: 0x08090a, roughness: .22, clearcoat: .7, clearcoatRoughness: .08 }),
      krom: S({ color: 0xc9ccd0, metalness: 1, roughness: .14 }), gumus: S({ color: 0x9fa3a7, metalness: .85, roughness: .36 }), alt: S({ color: 0x0d0d0e, roughness: .95 }), ayna: S({ color: 0xdfe3e6, metalness: 1, roughness: .02 }),
      cam: P({ color: 0x05070a, roughness: .02, metalness: 0, transparent: true, opacity: .35, depthWrite: false, envMapIntensity: 1.3 }), oncam: P({ color: 0x070a0c, roughness: .02, transparent: true, opacity: .2, depthWrite: false, envMapIntensity: 1.3 }),
      farcam: P({ color: 0xe8eef2, roughness: .03, transparent: true, opacity: .14, depthWrite: false }), stopcam: P({ color: 0x8a0508, roughness: .06, transparent: true, opacity: .62, depthWrite: false, emissive: 0xff1410, emissiveIntensity: .03 }),
      far: S({ color: 0xe4e9ec, roughness: .18, metalness: .25, emissive: 0xffffff, emissiveIntensity: .12 }), farzemin: S({ color: 0x5c6064, metalness: .8, roughness: .3 }), stop: P({ color: 0x7d0609, roughness: .12, clearcoat: 1, emissive: 0xff1410, emissiveIntensity: .1 }), turuncu: P({ color: 0xc25a10, roughness: .15 }),
      plaka: S({ color: 0xe9e9e6, roughness: .5 }), ic: S({ color: 0x2b2c2f, roughness: .78 }), doseme: S({ color: 0x1b1b1d, roughness: .72 }), deri: S({ color: 0x17181a, roughness: .55 }), hali: S({ color: 0x131314, roughness: 1 }),
      jant: P({ color: 0xb9bcc0, metalness: .78, roughness: .3, clearcoat: .5, clearcoatRoughness: .1 }), jant2: S({ color: 0x2a2c2f, metalness: .8, roughness: .4 }), lastik: S({ color: 0x141415, roughness: .88 }), disk: S({ color: 0x8d9195, metalness: .95, roughness: .34 }), kaliper: P({ color: 0x7d8084, metalness: .2, roughness: .42, clearcoat: .4 })
    };
    m.stop.side = m.stopcam.side = T.FrontSide;
    /* İçeriden (ya da camdan) bakınca kaportanın arka yüzü boya değil, döşeme görünsün */
    for (const a of ['boya', 'siyah', 'parlak', 'krom']) m[a].onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (!gl_FrontFacing) { diffuseColor.rgb = vec3(.05); metalnessFactor = 0.; roughnessFactor = .95; }'); };
    kabin.malzemeler(m);
  }

  yukleyici() { this.yk ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); return this.yk; }
  async coz(veri) { return (await this.yukleyici().parseAsync(veri, '')).scene; }
  async bbsKoy(veri) {
    if (this.bbs || !veri) return; const s = await this.coz(veri); s.updateMatrixWorld(true); const b = new T.Box3().setFromObject(s, true); s.userData.derinlik = b.max.x - b.min.x; this.bbs = s;
  }
  bosalt() {
    if (!this.arac) return; const paylas = new Set(Object.values(this.m));
    this.arac.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [].concat(o.material)) if (!paylas.has(m)) { for (const d of Object.values(m)) d?.isTexture && d.dispose(); m.dispose(); } });
    this.s.remove(this.arac); this.arac = null; this.teker = {}; this.govde = null; this.dis = null; this.kirli = true;
  }
  async yukle(veri, tanim) {
    const kok = await this.coz(veri); this.bosalt(); this.tanim = tanim;
    if (tanim.dis) return this.disKur(kok, tanim);
    const ek = kok.getObjectByName('ARAC')?.userData.galeri ?? {}; this.ek = ek; this.teker = {};
    kok.traverse(o => { if (!o.isMesh) return; const ad = o.material.name; o.material = this.m[ad] ?? this.m.siyah; o.userData.rol = ad; const seffaf = /cam$/.test(ad); o.castShadow = !seffaf; o.receiveShadow = ['boya', 'ic', 'doseme'].includes(ad); if (seffaf) o.renderOrder = ad.endsWith('oncam') || ad === 'cam' ? 3 : 2; });
    this.govde = kok.getObjectByName('GOVDE');
    for (const [ad, t] of Object.entries(ek.teker)) { const g = kok.getObjectByName('TEKER_' + ad); this.teker[ad] = { ...t, g, yer: g.position.clone(), asil: g.children.slice() }; }
    const t = Object.values(this.teker), R = t.reduce((a, b) => a + b.R, 0) / t.length; this.R = R;
    this.asilInc = Math.round((t[0].Rj - .011) / .0127); this.asilEn = Math.round((tanim.lastikEn ?? .225) * 200) * 5;
    this.arac = kok; this.s.add(kok); this.kabinKur(tanim.kimlik); this.temas.scale.set((ek.kutu[1][0] - ek.kutu[0][0]) / 2.1, (ek.kutu[1][2] - ek.kutu[0][2]) / 4.6, 1); this.golge();
    return { inc: this.asilInc, ucgen: this.say() };
  }
  say() { let n = 0; this.arac.traverse(o => { if (o.isMesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); return Math.round(n); }
  kabinKur(k) {
    const g = new T.Group(), m = this.m, koy = (o, x, y, z, rx = 0) => { o.position.set(x, y, z); o.rotation.x += rx; g.add(o); }; KABIN[k]?.(g, m, koy); for (const o of this.govde.children) if (g.userData.gizle?.includes(o.userData.rol)) o.visible = false; this.govde.add(g);
    g.traverse(o => { o.frustumCulled = true; }); this.kabin = g;
  }

  /* Dışarıdan alınan GLB: boyu 4,5 m'ye getir, yere oturt, boya yüzeyini addan bul */
  disKur(kok, tanim) {
    const d = new T.Group(); d.add(kok); this.teker = {}; this.govde = null; this.dis = { kok, malz: new Map() }; kok.rotation.y = (tanim.yon ?? 0) * Math.PI / 2; kok.updateMatrixWorld(true);
    let b = new T.Box3().setFromObject(kok, true); const z = b.getSize(V()); kok.scale.multiplyScalar(4.5 / Math.max(z.x, z.z, z.y)); kok.updateMatrixWorld(true); b = new T.Box3().setFromObject(kok, true); const c = b.getCenter(V()); kok.position.x -= c.x; kok.position.z -= c.z; kok.position.y -= b.min.y;
    kok.traverse(o => { if (!o.isMesh) return; o.castShadow = true; for (const m of [].concat(o.material)) this.dis.malz.set(m.name || m.uuid, m); });
    this.arac = d; this.s.add(d); this.temas.scale.set(.95, 1, 1); this.golge(); const adlar = [...this.dis.malz.keys()];
    this.dis.boya = tanim.boya ?? adlar.find(a => /boya|paint|body|kaporta|carros/i.test(a)) ?? null; return { ucgen: this.say(), malz: adlar };
  }
  sec(x, y) { /* dokunulan malzemenin adı */
    const k = this.tuval.getBoundingClientRect(), r = new T.Raycaster(); r.setFromCamera(new T.Vector2((x - k.left) / k.width * 2 - 1, 1 - (y - k.top) / k.height * 2), this.k); const i = r.intersectObject(this.arac, true)[0]; const m = i && [].concat(i.object.material)[0]; return m && (m.name || m.uuid);
  }

  /* Bütün seçimleri uygular */
  uygula(a) {
    if (!this.arac) return; const m = this.m;
    if (this.dis) { for (const [ad, q] of this.dis.malz) { q.userData.asil ??= q.color?.clone(); q.color?.copy(ad === this.dis.boya && a.renk ? new T.Color(a.renk) : q.userData.asil); } this.kirli = true; return; }
    m.boya.color.set(a.renk); const y = { metalik: [.55, .42, 1], duz: [0, .5, 1], mat: [.25, .62, 0] }[a.kaplama] ?? [.55, .42, 1]; [m.boya.metalness, m.boya.roughness] = y; m.boya.clearcoat = y[2];
    m.jant.color.set(a.jantRenk); m.jant2.color.set(a.jantRenk).multiplyScalar(.35); m.kaliper.color.set(a.kaliper); m.doseme.color.set(a.doseme);
    m.cam.opacity = .22 + a.cam * .0074; m.oncam.opacity = .16;
    m.far.emissiveIntensity = a.far ? 5 : .12; m.farzemin.emissive.set(0xfff1d8); m.farzemin.emissiveIntensity = a.far ? .9 : 0; m.stop.emissiveIntensity = a.far ? 1.3 : .1; m.stopcam.emissiveIntensity = a.far ? .55 : .03;
    this.govde.position.y = a.yukseklik / 1000;
    const im = [a.jant, a.inc, a.lastik, a.iz].join(); if (im !== this.tekerImza || this.tekerArac !== this.arac) { this.tekerImza = im; this.tekerArac = this.arac; this.tekerKur(a); }
    this.golge();
  }
  tekerKur(a) {
    const asil = a.jant === 'orijinal', ayni = asil && a.inc === this.asilInc && a.lastik === this.asilEn; let ornek;
    for (const t of Object.values(this.teker)) {
      const s = Math.sign(t.yer.x); if (t.yeni) { t.g.remove(t.yeni); if (!ornek) t.yeni.traverse(o => { if (o.isMesh && o.userData.benim) o.geometry.dispose(); }); t.yeni = null; ornek = ornek ?? null; }
      const dis = s > 0 ? t.x1 : -t.x0; t.g.position.set(t.yer.x + s * a.iz / 1000, t.yer.y, t.yer.z);
      for (const o of t.asil) { const r = o.userData.rol, j = r === 'jant' || r === 'jant2' || r === 'siyah'; o.visible = j ? asil : r === 'lastik' ? ayni : true; if (r === 'disk' || r === 'kaliper') { o.userData.x0 ??= o.position.x; o.position.x = o.userData.x0 - (asil ? 0 : s * (a.jant === 'bbs' ? .075 : .02)); } if (j) { o.userData.s0 ??= o.scale.clone(); const k = ayni ? 1 : (a.inc * .0127 + .011) / t.Rj; o.scale.copy(o.userData.s0).multiply(V(1, k, k)); o.userData.p0 ??= o.position.clone(); o.position.copy(o.userData.p0).multiply(V(1, k, k)); } }
      if (!ayni) { const w = a.lastik / 1000, g = tekerYap({ jant: a.jant, inc: a.inc }, t.R, w, this.m, this.bbs); g.rotation.y = s > 0 ? 0 : Math.PI; g.position.x = s * (dis - Math.abs(t.yer.x) - w / 2); t.g.add(g); t.yeni = g; }
    }
  }

  /* Kamera */
  uzak() { return this.k.aspect < .8 ? 9.3 : 7; }
  bakis(ad = 'capraz', hemen = true) {
    if (this.ic) this.disari(); const a = { capraz: [.62, 1.33], on: [0, 1.42], arka: [Math.PI, 1.42], sag: [-Math.PI / 2, 1.45], sol: [Math.PI / 2, 1.45], ust: [Math.PI / 2, .02] }[ad]; if (!a) return; const s0 = new T.Spherical().setFromVector3(this.k.position.clone().sub(this.o.target));
    const uz = this.uzak() * ({ on: .72, arka: .72, ust: .98 }[ad] ?? .94), s1 = new T.Spherical(uz, Math.max(.02, a[1]), a[0]); let d = s1.theta - s0.theta; d -= Math.round(d / 6.28319) * 6.28319; s1.theta = s0.theta + d;
    if (hemen) { this.k.position.setFromSpherical(s1).add(this.o.target); this.o.update(); this.kirli = true; } else this.gecis = { s0, s1, t: performance.now() };
  }
  iceri(yer = 'surucu') {
    const [x, y, z] = this.tanim.goz ?? [.36, 1.15, -.05], P = { surucu: [x, y, z - .1, -.06, -.24], yolcu: [-x, y, z - .1, .06, -.24], arka: [0, y + .02, z - .78, 0, -.16] }[yer]; this.gecis = null; if (!this.ic) this.icFov = this.k.aspect < .8 ? 82 : 62; this.ic = { yer, yaw: P[3], pitch: P[4] }; this.o.enabled = false; this.k.position.set(P[0], P[1], P[2]); this.k.near = .03; this.icAyar(); this.kadraj(); this.icBak();
  }
  icAyar() { this.icIsik.position.set(0, 1.12, .12); this.icIsik.intensity = this.ic ? { studyo: 1.7, gunduz: 1.3, aksam: 1.3, gece: .9 }[this.ortamAdi] : 0; this.icDolgu.intensity = this.ic ? { studyo: 2.6, gunduz: 2.4, aksam: 1.7, gece: .7 }[this.ortamAdi] : 0; }
  icBak() { const { yaw, pitch } = this.ic; this.k.rotation.set(pitch, Math.PI + yaw, 0, 'YXZ'); this.kirli = true; }
  icSurukle(dx, dy) { const h = this.icFov / this.tuval.clientHeight * .0175; this.ic.yaw += dx * h; this.ic.pitch = T.MathUtils.clamp(this.ic.pitch + dy * h, -1.25, .8); this.icBak(); }
  icYakin(k) { this.icFov = T.MathUtils.clamp(this.icFov * k, 28, 88); this.kadraj(); }
  disari() { this.ic = null; this.k.near = .05; this.o.enabled = true; this.icAyar(); this.kadraj(); this.k.up.set(0, 1, 0); this.k.position.set(3, 2, 5); }

  basla() { if (!this.calisir) { this.calisir = true; this.kirli = true; requestAnimationFrame(this.dongu); } }
  dur() { this.calisir = false; }
  dongu(t) {
    if (!this.calisir) return; requestAnimationFrame(this.dongu); if (this.kayip) return;
    if (this.gecis) { const g = this.gecis, u = Math.min(1, (t - g.t) / 650), e = u < 0 ? 0 : 1 - (1 - u) ** 3, L = (a, b) => a + (b - a) * e; this.k.position.setFromSpherical(new T.Spherical(L(g.s0.radius, g.s1.radius), L(g.s0.phi, g.s1.phi), L(g.s0.theta, g.s1.theta))).add(this.o.target); if (u >= 1) this.gecis = null; this.kirli = true; }
    if (!this.ic) this.o.update(); if (this.kirli) { this.kirli = false; this.r.render(this.s, this.k); }
  }
  /* Kart resmi: arka planı saydam küçük görüntü */
  async resim() {
    if (!this.arac || this.kayip) return null; const w = 900, h = 460, k = new T.PerspectiveCamera(10.6, w / h, .1, 40);
    k.position.set(6.1, 2.1, 10); k.lookAt(-.13, .62, 0); this.icIsik.visible = this.icDolgu.visible = false;
    const g = this.r.getSize(new T.Vector2()), pr = this.r.getPixelRatio(); this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.zemin.visible = false; this.r.render(this.s, k); const b = await new Promise(t => this.tuval.toBlob(t, 'image/png')); this.zemin.visible = true; this.icIsik.visible = this.icDolgu.visible = true; this.r.setPixelRatio(pr); this.r.setSize(g.x, g.y, false); this.kirli = true; return b;
  }
}
const KABIN = {
  sportage(g, m, koy) { koy(kabin.vitesKolu(m), 0, .8, .1); g.add(kabin.gostergeKoy(m, .3, .1, .36, 1.01, .69, .04), kabin.ekranKoy(m, .27, .115, .035, 1.01, .69, .04)); },
  corolla(g, m) { g.userData.gizle = ['ic', 'doseme']; g.add(kabin.tamKabin(m, { en: 1.3, taban: .2, tavan: 1.36, camAlti: .93, raf: .55, onZ: .52, arkaZ: -1.35, yan: .36, koltukZ: -.32, arkaKoltukZ: -1.12 })); },
  juke(g, m) { g.add(kabin.tamKabin(m, { en: 1.36, taban: .33, tavan: 1.5, camAlti: 1.02, raf: .42, onZ: .52, arkaZ: -1.3, yan: .36, koltukZ: -.32, arkaKoltukZ: -1.05 })); },
  i30(g, m, koy) { koy(kabin.vitesKolu(m), 0, .625, .16); g.add(kabin.gostergeKoy(m, .25, .085, .36, 1.03, .72, .25), kabin.ekranKoy(m, .2, .11, 0, .915, .685, .42)); }
};
