/* Oval masalı oyunların ortak parçaları: oyuncular, fiş yığını, kayan fişler, kutlama */
const Masa = (() => {
  const fis = Ortak.fis, KIM = [['sen', 'Sen'], ['riza', 'Rıza'], ['nermin', 'Nermin'], ['cemal', 'Cemal'], ['selin', 'Selin']];
  const sakin = matchMedia('(prefers-reduced-motion:reduce)');
  /* Misafirin ekranında koltuklar döner; asil, koltuğun masadaki asıl numarasıdır */
  const insan = (p, asil = p) => p > 0 && (!!Oda.im(p) || asil === 0);
  const ad = (p, asil = p) => p === 0 ? 'Sen' : insan(p, asil) ? `${p}. oyuncu` : KIM[asil][1];
  const yuz = (p, asil = p) => Yuzler.ciz(p === 0 ? 'sen' : insan(p, asil) ? 'misafir' : KIM[asil][0]);
  /* Haberlerdeki koltuk numarası ada çevrilir */
  const adla = s => s.replace(/\b([1-3])\b(?!\.)/g, (_, p) => ad(+p));
  /* Değişmeyen parça yeniden yazılmaz: canlandırmalar bir kez oynar */
  const yaz = (el, html) => { if (el.yazi !== html) { el.yazi = html; el.innerHTML = html; } };
  /* Küçük fiş yığını: en çok altı fiş */
  function yigin(n) {
    const l = [];
    for (const d of [500, 100, 50, 10]) while (n >= d && l.length < 6) { l.push(d); n -= d; }
    return `<i class="yigin">${l.map((d, i) => `<i class="pfis f${d}" style="--i:${i}"></i>`).join('')}</i>`;
  }
  /* m içinde a'dan b'ye fiş kayar */
  function kay(m, a, b, n, bekle = 0) {
    if (sakin.matches || !m.animate) return;
    const k = m.getBoundingClientRect(), x = a.getBoundingClientRect(), y = b.getBoundingClientRect();
    if (!x.width || !y.width) return;
    const el = document.createElement('div');
    el.className = 'kayan'; el.innerHTML = yigin(n);
    m.append(el);
    const yer = r => `translate(${r.left + r.width / 2 - k.left - 11}px,${r.top + r.height / 2 - k.top - 11}px)`;
    el.animate([{ transform: yer(x), opacity: 0 }, { transform: yer(x), opacity: 1, offset: .08 }, { transform: yer(y), opacity: 1, offset: .92 }, { transform: yer(y), opacity: 0 }], { duration: 430, delay: bekle, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' }).onfinish = () => el.remove();
  }
  const saat = new WeakMap();
  const sil = el => { clearTimeout(saat.get(el)); el.innerHTML = ''; };
  function kutla(el, baslik, yazi, alt = '') {
    sil(el);
    el.innerHTML = `<div><b>${baslik}</b><span>${yazi}</span>${alt ? `<small>${alt}</small>` : ''}${sakin.matches ? '' : Array.from({ length: 14 }, (_, i) => `<i class="pfis f${[10, 50, 100, 500][i % 4]}" style="--x:${Math.round(Math.cos(i * 2.4) * (150 + i * 4))}px;--y:${Math.round(Math.sin(i * 2.4) * (95 + i * 5))}px;--g:${i * 18}ms"></i>`).join('')}</div>`;
    saat.set(el, setTimeout(() => sil(el), 2600));
  }
  /* Yatay künye: yüz solda, ad ve fiş sağda */
  const kunye = (yuzu, adi, alt) => `<i class="hs-yuz">${yuzu}</i><p class="hs-ad"><b>${adi}</b><span>${alt}</span></p>`;
  const rakipler = l => `<div class="rakipler">${l.map(p => `<span><i>${Yuzler.ciz(KIM[p][0])}</i>${KIM[p][1]}</span>`).join('')}</div>`;
  return { insan, ad, yuz, adla, yaz, yigin, kay, kutla, sil, kunye, rakipler, fis, sakin };
})();
