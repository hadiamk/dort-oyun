'use strict';
const $ = (s) => document.querySelector(s);
// taban: eksen, küçük oynamaları büyük göstermesin diye en az bu kadar aralık gösterir.
const OLCUMLER = [
  { ad: 'sicaklik', baslik: 'Sıcaklık', birim: '°C', basamak: 1, taban: 4 },
  { ad: 'nem', baslik: 'Nem', birim: '%', basamak: 0, taban: 10 },
  { ad: 'voc', baslik: 'Hava kalitesi (VOC endeksi)', birim: '', basamak: 0, taban: 100, sifir: true },
  { ad: 'isik', baslik: 'Işık', birim: 'lüks', basamak: 0, taban: 50, sifir: true },
  { ad: 'basinc', baslik: 'Basınç', birim: 'hPa', basamak: 0, taban: 10 },
];
const SVG = 'http://www.w3.org/2000/svg';
let aralik = '24s', gecmis = null, vapid = null, ayarYuklendi = false, istekNo = 0;

const sayi = (d, b) => d.toLocaleString('tr-TR', { minimumFractionDigits: b, maximumFractionDigits: b });
const yaz = (o, d) => (d == null ? 'Veri yok' : o.birim === '%' ? '%' + sayi(d, o.basamak) : `${sayi(d, o.basamak)} ${o.birim}`.trim());
const tarih = (t, s) => new Date(t * 1000).toLocaleString('tr-TR', s || { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const el = (ad, ozellik = {}, ...cocuk) => { const e = Object.assign(document.createElement(ad), ozellik); e.append(...cocuk); return e; };
const sv = (ad, oz) => { const e = document.createElementNS(SVG, ad); for (const k in oz) e.setAttribute(k, oz[k]); return e; };

async function api(yol, method = 'GET', govde) {
  const y = await fetch('/api/' + yol, { method, headers: govde ? { 'Content-Type': 'application/json' } : {}, body: govde && JSON.stringify(govde) });
  const veri = await y.json();
  if (y.status === 401 && yol !== 'giris') { $('#panel').hidden = true; $('#giris').hidden = false; }
  if (!y.ok) throw new Error(veri.hata);
  return veri;
}

function vocYorum(d) { return d <= 100 ? 'Normal' : d <= 200 ? 'Biraz yüksek' : 'Yüksek, havalandır'; }

async function sonGetir() {
  let v;
  try { v = await api('son'); } catch (h) {
    if (!$('#panel').hidden) { $('#durum').textContent = 'Sunucuya ulaşılamadı. Aşağıdaki değerler eski olabilir.'; $('#durum').className = 'eski'; }
    return false;
  }
  $('#giris').hidden = true; $('#panel').hidden = false;
  vapid = v.vapid;
  const dk = v.son ? Math.floor((v.simdi - v.son.zaman) / 60) : null;
  const eski = dk !== null && dk >= 5;
  $('#durum').className = eski ? 'eski' : '';
  $('#durum').textContent = dk === null ? 'Cihazdan henüz veri gelmedi.' : eski ? `Cihaz susuyor. Son veri: ${tarih(v.son.zaman)}` : dk < 1 ? 'Az önce güncellendi' : `${dk} dakika önce güncellendi`;
  $('#kutular').replaceChildren(...OLCUMLER.map((o) => {
    const d = v.son?.[o.ad], b = el('b');
    if (d == null) b.append('–'); else if (o.birim === '%') b.append('%' + sayi(d, o.basamak));
    else { b.append(sayi(d, o.basamak)); if (o.birim) b.append(el('small', { textContent: o.birim })); }
    return el('div', { className: 'kutu' }, el('span', { textContent: o.ad === 'voc' ? 'Hava kalitesi (VOC)' : o.baslik }), b,
      el('span', { textContent: d == null ? 'Veri yok' : o.ad === 'voc' ? vocYorum(d) : '' }));
  }));
  $('#uyarilar').replaceChildren(...(v.uyarilar.length ? v.uyarilar.map((u) => el('li', {}, el('time', { textContent: tarih(u.zaman) }), u.metin)) : [el('li', { textContent: 'Henüz uyarı yok.' })]));
  if (!ayarYuklendi) {
    for (const [k, d] of Object.entries(v.ayar)) { const g = $('#ayarFormu').elements[k]; if (!g) continue; if (k === 'baglanti') g.checked = d; else g.value = d ?? ''; }
    ayarYuklendi = true;
  }
  return true;
}

async function gecmisGetir() {
  const no = ++istekNo;
  $('#grafikler').classList.add('bekle');
  try {
    const g = await api('gecmis?aralik=' + aralik);
    if (no !== istekNo) return;
    gecmis = g; ciz();
  } catch { /* durum satırı bağlantı sorununu gösterir */ } finally { if (no === istekNo) $('#grafikler').classList.remove('bekle'); }
}

function eksen(degerler, o) {
  let alt = Math.min(...degerler), ust = Math.max(...degerler);
  if (o.sifir) alt = 0;
  if (ust - alt < o.taban) { const orta = (alt + ust) / 2; if (o.sifir) ust = o.taban; else { alt = orta - o.taban / 2; ust = orta + o.taban / 2; } }
  const ham = (ust - alt) / 3, us = 10 ** Math.floor(Math.log10(ham)), adim = [1, 2, 5, 10].map((k) => k * us).find((a) => a >= ham);
  const isaret = [];
  for (let t = Math.floor(alt / adim) * adim; ; t += adim) { isaret.push(t); if (t >= ust) break; }
  return isaret;
}

function grafik(o) {
  const cikti = el('output'), kutu = el('div', { className: 'grafik' }, el('div', { className: 'baslik' }, el('h2', { textContent: o.baslik }), cikti));
  $('#grafikler').append(kutu);
  const n = gecmis.noktalar.filter((p) => p[o.ad] != null);
  if (!n.length) { kutu.append(el('p', { className: 'soluk', textContent: 'Bu aralıkta veri yok.' })); return; }
  const W = kutu.clientWidth - 28, H = 160, sol = 46, sag = 8, ust = 8, alt = 22;
  const isaret = eksen(n.map((p) => p[o.ad]), o), y0 = isaret[0], y1 = isaret.at(-1);
  const X = (t) => sol + (Math.min(Math.max(t, gecmis.bas), gecmis.son) - gecmis.bas) / (gecmis.son - gecmis.bas) * (W - sol - sag);
  const Y = (d) => H - alt - (d - y0) / (y1 - y0) * (H - ust - alt);
  const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: 'img', 'aria-label': `${o.baslik}, en düşük ${yaz(o, Math.min(...n.map((p) => p[o.ad])))}, en yüksek ${yaz(o, Math.max(...n.map((p) => p[o.ad])))}` });
  for (const t of isaret) {
    s.append(sv('line', { class: 'izgara', x1: sol, x2: W - sag, y1: Y(t), y2: Y(t) }));
    const m = sv('text', { x: sol - 6, y: Y(t) + 4, 'text-anchor': 'end' }); m.textContent = t.toLocaleString('tr-TR', { maximumFractionDigits: 1 }); s.append(m);
  }
  for (let i = 0; i <= 3; i++) {
    const t = gecmis.bas + (gecmis.son - gecmis.bas) * i / 3;
    const m = sv('text', { x: X(t), y: H - 5, 'text-anchor': i === 0 ? 'start' : i === 3 ? 'end' : 'middle' });
    m.textContent = tarih(t, aralik === '24s' ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' }); s.append(m);
  }
  // Kesinti varsa çizgi koparılır, eksik veri düz çizgiyle doldurulmaz.
  let yol = '';
  n.forEach((p, i) => { yol += (i && p.zaman - n[i - 1].zaman <= gecmis.dilim * 2.5 ? 'L' : 'M') + X(p.zaman).toFixed(1) + ' ' + Y(p[o.ad]).toFixed(1); if (n[i - 1]?.zaman === undefined || p.zaman - n[i - 1].zaman > gecmis.dilim * 2.5) yol += 'h0'; });
  s.append(sv('path', { class: 'egri', d: yol }));
  const imlec = sv('line', { class: 'imlec', y1: ust, y2: H - alt, visibility: 'hidden' }), nokta = sv('circle', { class: 'nokta', r: 5, visibility: 'hidden' });
  s.append(imlec, nokta); kutu.append(s);
  let secili = n.length - 1;
  const goster = (i) => {
    secili = i; const p = n[i], x = X(p.zaman);
    imlec.setAttribute('x1', x); imlec.setAttribute('x2', x); nokta.setAttribute('cx', x); nokta.setAttribute('cy', Y(p[o.ad]));
    for (const e of [imlec, nokta]) e.setAttribute('visibility', 'visible');
    cikti.replaceChildren(el('b', { textContent: yaz(o, p[o.ad]) }), ' ' + tarih(p.zaman));
  };
  const gizle = () => { for (const e of [imlec, nokta]) e.setAttribute('visibility', 'hidden'); cikti.replaceChildren(); };
  const bul = (e) => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width; let en = 0; n.forEach((p, i) => { if (Math.abs(X(p.zaman) - x) < Math.abs(X(n[en].zaman) - x)) en = i; }); goster(en); };
  s.addEventListener('pointermove', bul); s.addEventListener('pointerdown', bul); s.addEventListener('pointerleave', gizle);
  s.addEventListener('focus', () => goster(secili)); s.addEventListener('blur', gizle);
  s.addEventListener('keydown', (e) => { const y = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (y) { e.preventDefault(); goster(Math.min(n.length - 1, Math.max(0, secili + y))); } });
}

function ciz() {
  if (!gecmis) return;
  $('#grafikler').replaceChildren(); OLCUMLER.forEach(grafik);
  $('#tablo').replaceChildren(el('thead', {}, el('tr', {}, el('th', { textContent: 'Zaman' }), ...OLCUMLER.map((o) => el('th', { textContent: o.ad === 'voc' ? 'VOC' : o.baslik })))),
    el('tbody', {}, ...[...gecmis.noktalar].reverse().map((p) => el('tr', {}, el('td', { textContent: tarih(p.zaman) }), ...OLCUMLER.map((o) => el('td', { textContent: p[o.ad] == null ? '–' : yaz(o, p[o.ad]) }))))));
}

const pushVar = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function bildirimDurumu() {
  const p = $('#bildirimDurum'), d = $('#bildirimAc');
  if (!pushVar) { p.textContent = 'Bildirim için bu sayfayı Safari’de Paylaş > Ana Ekrana Ekle ile ekle ve oradan aç.'; d.hidden = true; return; }
  const k = await navigator.serviceWorker.register('/sw.js'), a = await k.pushManager.getSubscription();
  if (Notification.permission === 'denied') { p.textContent = 'Bildirim izni kapalı. Ayarlar > Bildirimler bölümünden aç.'; d.hidden = true; return; }
  p.textContent = a ? 'Bu cihazda bildirimler açık.' : 'Bu cihazda bildirimler kapalı.';
  d.textContent = a ? 'Deneme bildirimi gönder' : 'Bildirimleri aç';
}
$('#bildirimAc').addEventListener('click', async () => {
  const p = $('#bildirimDurum');
  try {
    // İzin, dokunuşun hemen ardından istenmelidir; iPhone aksi hâlde sormaz.
    if (await Notification.requestPermission() !== 'granted') return bildirimDurumu();
    const k = await navigator.serviceWorker.ready;
    const a = await k.pushManager.getSubscription() || await k.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapid });
    await api('abone', 'POST', { adres: a.endpoint });
    const { gonderilen } = await api('bildirim-dene', 'POST');
    await bildirimDurumu();
    p.textContent = gonderilen ? 'Deneme bildirimi gönderildi.' : 'Bildirim gönderilemedi. Biraz sonra tekrar dene.';
  } catch (h) { p.textContent = 'Bildirim açılamadı: ' + h.message; }
});

$('#girisFormu').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#girisHata').textContent = '';
  try { await api('giris', 'POST', { sifre: $('#sifre').value }); $('#sifre').value = ''; await basla(); } catch (h) { $('#girisHata').textContent = h.message; }
});
$('#ayarFormu').addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target.elements, ayar = { baglanti: f.baglanti.checked };
  for (const k of ['sicaklikAlt', 'sicaklikUst', 'nemAlt', 'nemUst', 'vocUst']) ayar[k] = f[k].value === '' ? null : Number(f[k].value);
  try { await api('ayar', 'PUT', ayar); $('#ayarSonuc').textContent = 'Kaydedildi.'; } catch (h) { $('#ayarSonuc').textContent = h.message; }
});
$('#aralik').addEventListener('click', (e) => {
  if (!e.target.dataset.a) return; aralik = e.target.dataset.a;
  for (const b of $('#aralik').children) b.setAttribute('aria-pressed', b === e.target);
  gecmisGetir();
});
$('#cikis').addEventListener('click', async () => { await api('cikis', 'POST'); location.reload(); });

async function basla() { if (await sonGetir()) { gecmisGetir(); bildirimDurumu(); } else if ($('#panel').hidden) $('#giris').hidden = false; }
setInterval(() => { if (!document.hidden && !$('#panel').hidden) sonGetir(); }, 60000);
setInterval(() => { if (!document.hidden && !$('#panel').hidden) gecmisGetir(); }, 300000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#panel').hidden) { sonGetir(); gecmisGetir(); } });
let genislik = innerWidth; addEventListener('resize', () => { if (innerWidth !== genislik) { genislik = innerWidth; ciz(); } });
basla();
