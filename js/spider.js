/* Spider: ortak kart masasının ayarları */
const Spider = KartMasasi({
  on: 'sp', ad: 'Spider Soliter', kayit: 'spider', K: SpiderKural, sayi: 104, sutun: 10, sigar: 5.2,
  tam: S => S && [1, 2, 4].includes(S.renk) && [S.d, S.b, S.s].every(Array.isArray) && S.s.length === 10
    && new Set([...S.d, ...S.b, ...S.s.flatMap(t => t.k)]).size === 104,
  yuz: SpiderKural.yuz,
  anlatim: 'Papazdan asa aynı seriyi diz, dizi masadan kalkar. Sekiz diziyi de kaldıran kazanır. Karta dokun ya da sürükle.',
  secenek: [[1, 'Tek seri', 'Yalnızca maça, kolay'], [2, 'İki seri', 'Maça ve kupa, orta'], [4, 'Dört seri', 'Bütün seriler, zor']],
  bilgi: S => `Dizi ${S.b.length / 13} / 8`,
  acmaz: S => S.d.length && SpiderKural.bosVar(S) ? 'Önce boş sütuna bir kart koy' : '',
  /* Destede kalan her dağıtım ayrı bir kart sırtı olarak görünür */
  yeri: (S, yer, i, o) => yer === 'd' ? [o.x(9) - Math.floor(i / 10) * o.w * .28, 0] : [o.x(0) + Math.floor(i / 13) * o.w * .5, 0]
});
