/* Soliter: ortak kart masasının Klondike ayarları */
const Soliter = KartMasasi({
  on: 'sl', ad: 'Soliter', kayit: 'soliter', K: SoliterKural, sayi: 52, sutun: 7, sigar: 4.6,
  tam: S => S && [1, 3].includes(S.cek) && [S.d, S.a, S.h, S.s].every(Array.isArray) && S.s.length === 7 && S.h.length === 4
    && new Set([...S.d, ...S.a, ...S.h.flat(), ...S.s.flatMap(t => t.k)]).size === 52,
  yuz: (S, c) => c,
  anlatim: 'Karta dokun, uygun yere kendi gider; istersen sürükle. Her dağıtımın çözümü vardır; takılırsan geri al ya da ipucuna bak.',
  secenek: [[1, 'Birer aç', 'Desteden tek kart, daha kolay'], [3, 'Üçer aç', 'Desteden üç kart, daha zor']],
  bilgi: S => `Deste ${S.d.length + S.a.length}`,
  yeri: (S, yer, i, o) => yer === 'd' ? [o.x(6), 0] : yer === 'a' ? [o.x(5) - (S.cek === 3 ? Math.min(2, S.a.length - 1 - i) * o.w * .42 : 0), 0] : [o.x(+yer[1]), 0]
});
