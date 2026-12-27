import * as depo from './depo.js';
import { ARACLAR, RENKLER, JANTRENK, DOSEME, KALIPER } from './araclar.js';
import { JANTLAR } from './teker.js';

const $ = a => document.getElementById(a), AYAR = 'sanal-galeri.ayar.';
const el = (ad, oz = {}, ...ic) => { const e = document.createElement(ad); for (const [k, v] of Object.entries(oz)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...ic); return e; };
const kayit = { al(k) { try { return JSON.parse(localStorage.getItem(AYAR + k)) ?? {}; } catch { return {}; } }, koy(k, v) { try { localStorage.setItem(AYAR + k, JSON.stringify(v)); } catch { /* depolama kapalı */ } } };
const GOK = { studyo: ['#40444a', '#24262a'], gunduz: ['#8fb0d0', '#a5a8a6'], aksam: ['#4c5472', '#a4664a'], gece: ['#0e1118', '#17191d'] };
const bol = (n, b) => `${n.toLocaleString('tr')}${b}`;

let sahne, tanim, secim, bilgi, acik = null, seciyor = false, resimler = [];
const varsayilan = (t, b = {}) => ({ renk: t.renk, kaplama: 'metalik', jant: 'orijinal', inc: b.inc ?? 18, lastik: 225, iz: 0, jantRenk: '#b9bcc0', kaliper: '#7d8084', cam: 25, doseme: '#1b1b1d', yukseklik: 0, far: false, ortam: 'studyo' });

/* ---------- Ana ekran ---------- */
async function evCiz() {
  const [mod, res] = await Promise.all([depo.adlar('model'), depo.adlar('resim')]); resimler.forEach(URL.revokeObjectURL); resimler = [];
  const dis = kayit.al('dis').liste ?? [], hepsi = [...ARACLAR, ...dis.filter(d => mod.includes(d.kimlik)).map(d => ({ ...d, dis: true, yil: '', marka: '' }))];
  const kartlar = await Promise.all(hepsi.map(async t => {
    const hazir = mod.includes(t.kimlik), k = el('button', { type: 'button', className: 'kart', disabled: !hazir, onclick: () => git(t.kimlik) }, el('b', {}, `${t.marka} ${t.ad}`.trim()), el('span', {}, t.dis ? 'Eklediğin model' : `${t.yil} · ${t.govde}`));
    if (hazir && res.includes(t.kimlik)) { const u = URL.createObjectURL(new Blob([await depo.oku('resim', t.kimlik)])); resimler.push(u); k.append(el('img', { src: u, alt: '' })); }
    else if (!hazir) k.append(el('p', { className: 'yok' }, 'Model henüz yüklenmedi'));
    return k;
  }));
  $('kartlar').replaceChildren(...kartlar); $('kurulum').hidden = ARACLAR.every(a => mod.includes(a.kimlik));
}
function durum(m, hata = false) { const d = $('durum'); d.hidden = !m; d.textContent = m ?? ''; d.classList.toggle('hata', hata); }

async function dosyaAl(liste) {
  if (!liste.length) return; durum('Dosya okunuyor…'); let n = 0;
  try {
    for (const f of liste) {
      const b = await f.arrayBuffer();
      if (depo.paketMi(b)) { const p = depo.paketAc(b); for (const d of p) { durum(`Kaydediliyor: ${++n} / ${p.length}`); await depo.yaz(d.kutu, d.ad, d.veri); if (d.kutu === 'model') kunyeKoy(d.ad, depo.glbBilgi(d.veri)); } continue; }
      const g = depo.glbBilgi(b); if (!g) throw new Error(`“${f.name}” bu galerinin paketi ya da GLB modeli değil.`);
      if (g.uzanti.some(u => /draco|basisu/i.test(u))) throw new Error(`“${f.name}” desteklenmeyen bir sıkıştırma kullanıyor (${g.uzanti.join(', ')}). Düz GLB olarak indir.`);
      let k = g.kimlik; if (!k) { k = 'dis-' + Date.now().toString(36) + n; const d = kayit.al('dis'); d.liste = [...(d.liste ?? []), { kimlik: k, ad: (g.kaynak?.title ?? f.name.replace(/\.[^.]+$/, '')).slice(0, 40), renk: null }]; await depo.yaz('model', k, b); kayit.koy('dis', d); } else await depo.yaz('model', k, b);
      kunyeKoy(k, g); n++;
    }
    await navigator.storage?.persist?.().catch(() => false); durum('Hazır. Modeller bu telefona kaydedildi.');
  } catch (e) { durum(e.name === 'QuotaExceededError' ? 'Telefonda yeterli boş yer yok.' : e instanceof SyntaxError ? 'Dosya bozuk görünüyor. Yeniden indirip dene.' : e.message, true); }
  await evCiz();
}
function kunyeKoy(k, g) { const d = kayit.al('kunye'); d[k] = g?.kaynak ?? null; kayit.koy('kunye', d); }
function kunyeAc() {
  const d = kayit.al('kunye'), bag = (h, y) => { const a = String(h ?? '').match(/https?:\/\/[^\s)]+/); return a ? el('a', { href: a[0], target: '_blank', rel: 'noopener' }, y) : document.createTextNode(y); }, ad = s => String(s ?? '').replace(/\s*\(https?:.*\)/, '');
  const s = Object.values(d).filter(Boolean).map(k => { const p = el('p', {}, bag(k.source, k.title ?? 'Model'), ' – ', bag(k.author, ad(k.author) || 'bilinmiyor'), ', ', bag(k.license, ad(k.license) || 'lisans yazılmamış')); return p; });
  $('kunye-liste').replaceChildren(...s, el('p', {}, 'Modeller küçültüldü, parçaları ayrıldı ve yeniden renklendirildi. Vites kolu, ekranlar, Juke ve Corolla kabini ile BBS dışındaki jantlar bu uygulama için çizildi. Marka adları sahiplerine aittir; uygulamanın üreticilerle ilgisi yoktur.'), el('p', {}, '3B motoru: three.js (MIT), meshoptimizer (MIT).')); $('kunye').showModal();
}

/* ---------- Araç ekranı ---------- */
const git = k => { location.hash = k; };
async function yol() {
  const k = decodeURIComponent(location.hash.slice(1)), dis = (kayit.al('dis').liste ?? []).find(d => d.kimlik === k), t = ARACLAR.find(a => a.kimlik === k) ?? (dis && { ...dis, dis: true });
  if (!t) { await resimKaydet(); sahne?.dur(); sahne?.bosalt(); tanim = null; $('arac').hidden = true; $('ev').hidden = false; document.title = 'Galerim'; return evCiz(); }
  if (tanim?.kimlik !== k) await ac(t);
}
async function ac(t) {
  $('ev').hidden = true; $('arac').hidden = false; $('yukleniyor').hidden = false; $('yukleniyor').textContent = 'Hazırlanıyor…'; tanim = t; acik = null; seciyor = false; document.title = t.ad;
  $('arac-ad').textContent = `${t.marka ?? ''} ${t.ad}`.trim(); $('arac-alt').textContent = t.dis ? 'Eklediğin model' : `${t.yil} · ${t.govde}`; $('panel').replaceChildren(); $('alt').hidden = $('sifirla').hidden = true;
  try {
    const veri = await depo.oku('model', t.kimlik); if (!veri) return git('');
    if (!sahne) { const { Sahne } = await import('./sahne.js'); sahne = new Sahne($('tuval')); parmak(); if (new URLSearchParams(location.search).has('sinama')) window.sahne = sahne; }
    sahne.boyut(); const [b] = await Promise.all([sahne.yukle(veri, t), depo.oku('model', 'bbs').then(v => sahne.bbsKoy(v))]); if (tanim !== t) return;
    bilgi = b; const v = varsayilan(t, b); if (!t.dis) v.lastik = sahne.asilEn; secim = { ...v, ...kayit.al(t.kimlik) };
    $('alt').hidden = $('sifirla').hidden = false; ortamKoy(); sahne.uygula(secim); bakisCiz('capraz'); sekmeCiz(); payAyar(); sahne.bakis('capraz'); sahne.basla(); $('yukleniyor').hidden = true;
  } catch (e) { console.error(e); $('yukleniyor').textContent = sahne ? 'Model açılamadı. Geri dönüp modeli yeniden ekle.' : 'Bu tarayıcı 3B görüntüyü açamadı.'; }
}
async function resimKaydet() { if (!sahne?.arac || !tanim) return; try { const k = tanim.kimlik, b = await sahne.resim(); if (b) await depo.yaz('resim', k, await b.arrayBuffer()); } catch { /* resim olmadan da çalışır */ } }
function degis(p) { Object.assign(secim, p); kayit.koy(tanim.kimlik, secim); sahne.uygula(secim); }
function ortamKoy() { const [a, b] = GOK[secim.ortam] ?? GOK.studyo; $('arac').style.setProperty('--g1', a); $('arac').style.setProperty('--g2', b); sahne.ortam(secim.ortam); }
const payAyar = () => sahne?.pay(innerHeight > innerWidth ? $('alt').offsetHeight - 40 : 0);

function bakisCiz(sec) {
  const L = sahne.ic ? [['surucu', 'Sürücü'], ['yolcu', 'Yolcu'], ['arka', 'Arka koltuk'], ['dis', 'Dışarı çık']] : [...(tanim.dis ? [] : [['ic', 'İçine gir']]), ['capraz', 'Çapraz'], ['on', 'Ön'], ['arka', 'Arka'], ['sol', 'Sol'], ['sag', 'Sağ'], ['ust', 'Üst']];
  $('bakis').replaceChildren(...L.map(([k, ad]) => el('button', { type: 'button', 'aria-pressed': k === sec, onclick: () => {
    if (k === 'ic') { sahne.iceri(); bakisCiz('surucu'); } else if (k === 'dis') { sahne.bakis('capraz'); bakisCiz('capraz'); } else if (sahne.ic) { sahne.iceri(k); bakisCiz(k); } else { sahne.bakis(k, matchMedia('(prefers-reduced-motion:reduce)').matches); bakisCiz(k); }
  } }, ad)));
}
const renkler = (ad, liste, oz) => { const ozel = !liste.some(([, c]) => c === secim[oz]) && secim[oz];
  const s = el('div', { className: 'serit', role: 'group', 'aria-label': ad }), sec = (b, c) => { degis({ [oz]: c }); s.querySelectorAll('.renk').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  s.append(...liste.map(([n, c]) => { const b = el('button', { type: 'button', className: 'renk', 'aria-pressed': secim[oz] === c, onclick: () => sec(b, c) }, el('i', { style: `--c:${c}` }), n); return b; }));
  const g = el('input', { type: 'color', value: ozel || '#336699', 'aria-label': `${ad}: başka renk` }), i = el('i', { style: `--c:${ozel || 'conic-gradient(#b33,#bb3,#3a5,#3ab,#33b,#b3a,#b33)'}` }), l = el('label', { className: 'renk', 'aria-pressed': !!ozel }, g, i, 'Başka'); g.addEventListener('input', () => { i.style.setProperty('--c', g.value); sec(l, g.value); }); s.append(l); return [el('h3', {}, ad), s]; };
const secenek = (ad, liste, oz, sonra) => { const s = el('div', { className: 'serit', role: 'group', 'aria-label': ad }); s.append(...liste.map(([k, n, kapali]) => el('button', { type: 'button', className: 'sec', disabled: !!kapali, 'aria-pressed': secim[oz] === k, onclick: e => { degis({ [oz]: k }); s.querySelectorAll('.sec').forEach(x => x.setAttribute('aria-pressed', x === e.currentTarget)); sonra?.(); } }, n))); return [el('h3', {}, ad), s]; };
const olcu = (ad, oz, min, max, step, yaz) => { const k = 'olcu-' + oz, o = el('output', { htmlFor: k }, yaz(secim[oz])); return el('div', { className: 'olcu' }, el('label', { htmlFor: k }, ad), o, el('input', { id: k, type: 'range', min, max, step, value: secim[oz], oninput: e => { const v = +e.target.value; o.textContent = yaz(v); degis({ [oz]: v }); } })); };

const SEKME = {
  Boya: () => [...renkler('Kaporta rengi', RENKLER, 'renk'), ...(tanim.dis ? disAyar() : secenek('Boya türü', [['metalik', 'Metalik'], ['duz', 'Düz parlak'], ['mat', 'Mat']], 'kaplama'))],
  Jant: () => [...secenek('Jant', JANTLAR.map(([k, a]) => [k, a, k === 'bbs' && !sahne.bbs]), 'jant'), ...secenek('Jant ölçüsü', [15, 16, 17, 18, 19, 20, 21].filter(i => i * .0127 + .011 < sahne.R - .035).map(i => [i, i === bilgi.inc ? `${i}″ (modeldeki)` : `${i}″`]), 'inc'), ...renkler('Jant rengi', JANTRENK, 'jantRenk'), ...renkler('Fren kaliperi', KALIPER, 'kaliper')],
  Lastik: () => [olcu('Lastik genişliği', 'lastik', 185, 305, 5, v => bol(v, ' mm')), olcu('Tekerleği dışarı al', 'iz', 0, 40, 5, v => bol(v, ' mm')), olcu('Gövde yüksekliği', 'yukseklik', -60, 60, 5, v => v > 0 ? `+${v} mm` : bol(v, ' mm')), el('p', { className: 'not' }, 'Lastiğin dış çapı sabit kalır: jant büyüdükçe yanak incelir.')],
  Cam: () => [olcu('Cam filmi', 'cam', 0, 100, 5, v => v ? `%${v}` : 'Yok'), el('p', { className: 'not' }, 'Ön cam şeffaf kalır.')],
  İç: () => renkler('Döşeme', DOSEME, 'doseme'),
  Işık: () => [...secenek('Ortam', [['studyo', 'Stüdyo'], ['gunduz', 'Gündüz'], ['aksam', 'Gün batımı'], ['gece', 'Gece']], 'ortam', ortamKoy), ...(tanim.dis ? [] : secenek('Farlar', [[false, 'Kapalı'], [true, 'Açık']], 'far'))],
  Bilgi: () => {
    const n = kayit.al('bilgi-' + tanim.kimlik), alan = (k, ad, v = '') => el('div', {}, el('dt', {}, el('label', { htmlFor: 'b-' + k }, ad)), el('dd', {}, el('input', { id: 'b-' + k, value: n[k] ?? v, placeholder: 'Yaz', autocomplete: 'off', onchange: e => { n[k] = e.target.value; kayit.koy('bilgi-' + tanim.kimlik, n); } })));
    const sabit = (a, b) => el('div', {}, el('dt', {}, a), el('dd', {}, b));
    if (tanim.dis) return [el('dl', {}, sabit('Üçgen sayısı', bilgi.ucgen.toLocaleString('tr')), alan('not', 'Not')), el('div', { className: 'serit' }, el('button', { type: 'button', className: 'sec', onclick: disSil }, 'Modeli sil'))];
    return [el('dl', {}, ...tanim.bilgi.map(([a, b]) => sabit(a, b)), alan('motor', 'Motor', tanim.motor), alan('guc', 'Güç', tanim.guc), alan('sanziman', 'Şanzıman', tanim.sanziman), alan('donanim', 'Donanım paketi'), alan('km', 'Kilometre'), alan('not', 'Not')), el('p', { className: 'not' }, 'Motor bilgisi en yaygın sürüme göre dolduruldu; kendi aracına göre düzeltebilirsin.'), el('p', { className: 'not' }, tanim.fark)];
  }
};
function sekmeCiz() {
  const L = tanim.dis ? ['Boya', 'Işık', 'Bilgi'] : Object.keys(SEKME);
  $('sekme').replaceChildren(...L.map(a => el('button', { type: 'button', 'aria-expanded': a === acik, 'aria-controls': 'panel', onclick: () => { acik = acik === a ? null : a; if (acik === 'İç' && !sahne.ic) { sahne.iceri(); bakisCiz('surucu'); } panelCiz(); sekmeCiz(); } }, a)));
}
function panelCiz() { const p = $('panel'); p.replaceChildren(...(acik ? SEKME[acik]() : [])); p.scrollTop = 0; p.querySelectorAll('.serit').forEach(s => { const b = s.querySelector('[aria-pressed=true]'); if (b) s.scrollLeft = b.offsetLeft - s.clientWidth / 2 + b.offsetWidth / 2; }); payAyar(); }

function disGuncel(p) { const d = kayit.al('dis'); d.liste = d.liste.map(x => x.kimlik === tanim.kimlik ? { ...x, ...p } : x); kayit.koy('dis', d); Object.assign(tanim, p); }
const disAyar = () => [el('h3', {}, 'Bu model için'), el('div', { className: 'serit' },
  el('button', { type: 'button', className: 'sec', onclick: e => { seciyor = true; e.currentTarget.textContent = 'Şimdi kaportaya dokun'; } }, 'Boyanacak yeri seç'),
  el('button', { type: 'button', className: 'sec', onclick: () => degis({ renk: null }) }, 'Kendi rengi'),
  el('button', { type: 'button', className: 'sec', onclick: async () => { disGuncel({ yon: ((tanim.yon ?? 0) + 1) % 4 }); await sahne.yukle(await depo.oku('model', tanim.kimlik), tanim); sahne.uygula(secim); } }, 'Çevir 90°'))];
async function disSil(e) { const b = e.currentTarget; if (!b.dataset.emin) { b.dataset.emin = 1; b.textContent = 'Silmek için yeniden dokun'; return; } const k = tanim.kimlik, d = kayit.al('dis'); d.liste = d.liste.filter(x => x.kimlik !== k); kayit.koy('dis', d); sahne.bosalt(); tanim = null; await depo.sil('model', k); await depo.sil('resim', k); git(''); }

/* İçerideyken sürükle: etrafa bak; iki parmak: yaklaş */
function parmak() {
  const t = $('tuval'), p = new Map(); let ara = 0, yol = 0;
  t.addEventListener('pointerdown', e => { p.set(e.pointerId, [e.clientX, e.clientY]); yol = 0; ara = 0; if (sahne.ic) t.setPointerCapture(e.pointerId); });
  t.addEventListener('pointermove', e => { const o = p.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; yol += Math.abs(dx) + Math.abs(dy); p.set(e.pointerId, [e.clientX, e.clientY]); if (!sahne.ic) return;
    if (p.size === 1) sahne.icSurukle(dx, dy); else { const [a, b] = [...p.values()], m = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ara) sahne.icYakin(ara / m); ara = m; } });
  const bit = e => { if (p.delete(e.pointerId) && e.type === 'pointerup' && yol < 12 && seciyor) { const m = sahne.sec(e.clientX, e.clientY); if (m) { seciyor = false; disGuncel({ boya: m }); sahne.dis.boya = m; secim.renk ??= '#a8141a'; degis({}); panelCiz(); } } else if (yol > 12 && !sahne.ic) $('bakis').querySelectorAll('[aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', false)); ara = 0; };
  t.addEventListener('pointerup', bit); t.addEventListener('pointercancel', bit); t.addEventListener('wheel', e => { if (sahne.ic) sahne.icYakin(1 + e.deltaY * .001); }, { passive: true });
}

$('once').hidden = !/iPhone|iPad/.test(navigator.userAgent) || navigator.standalone === true;
$('ekle').onclick = $('paket').onclick = () => $('dosya').click(); $('dosya').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; await dosyaAl(f); };
$('geri').onclick = () => git(''); $('kunye-ac').onclick = kunyeAc; $('kunye-kapa').onclick = () => $('kunye').close();
$('sifirla').onclick = () => { const v = varsayilan(tanim, bilgi); if (!tanim.dis) v.lastik = sahne.asilEn; secim = v; degis({}); ortamKoy(); panelCiz(); };
addEventListener('hashchange', yol); addEventListener('resize', payAyar); document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (!sahne || !tanim) return; document.hidden ? sahne.dur() : sahne.basla(); });
navigator.serviceWorker?.register('sw.js').catch(() => {});
yol().catch(e => { console.error(e); durum('Telefonun deposu açılamadı. Gizli sekmede çalışmaz; normal sekmede aç.', true); });
