/* Poker masasındakilerin yüzleri: hepsi burada çizildi */
const Yuzler = (() => {
  const kafa = (ten, golge) => `<path d="M41 60h18v16c0 6-18 6-18 0z" fill="${golge}"/><ellipse cx="31" cy="48" rx="4" ry="6" fill="${golge}"/><ellipse cx="69" cy="48" rx="4" ry="6" fill="${golge}"/><path d="M31 42c0-15 8-23 19-23s19 8 19 23c0 17-8 29-19 29S31 59 31 42z" fill="${ten}"/><path d="M50 19c11 0 19 8 19 23 0 17-8 29-19 29 9-5 12-16 12-28S58 23 50 19z" fill="${golge}" opacity=".45"/>`;
  const goz = (y = 45, renk = '#2b1a12') => `<g><ellipse cx="42" cy="${y}" rx="4.300" ry="3" fill="#fff"/><ellipse cx="58" cy="${y}" rx="4.300" ry="3" fill="#fff"/><circle cx="42.600" cy="${y}" r="2.200" fill="${renk}"/><circle cx="58.600" cy="${y}" r="2.200" fill="${renk}"/></g>`;
  const kas = (renk, w = 2.600, d = 0) => `<path d="M37 ${39 + d}q5-3 9.500-.500M53.500 ${38.500 + d}q5-2.500 9.500.500" fill="none" stroke="${renk}" stroke-width="${w}" stroke-linecap="round"/>`;
  const burun = renk => `<path d="M50 46q-3 7-2.500 8.500 2.500 1.800 5 .200" fill="none" stroke="${renk}" stroke-width="1.700" stroke-linecap="round"/>`;
  const gul = (renk, y = 61) => `<path d="M43.500 ${y}q6.500 5 13 0" fill="none" stroke="${renk}" stroke-width="2.200" stroke-linecap="round"/>`;
  const omuz = (renk, ek = '') => `<path d="M10 102c1-19 13-26 29-29 5 7 17 7 22 0 16 3 28 10 29 29z" fill="${renk}"/>${ek}`;
  const cerceve = (a, b, ic) => `<svg viewBox="0 0 100 100" aria-hidden="true" style="background:radial-gradient(circle at 50% 35%,${a},${b} 75%)">${ic}</svg>`;

  const CIZ = {
    /* Sen: güneş gözlüğü, kapüşon */
    sen: () => cerceve('#ffd873', '#c57a16',
      omuz('#23304f', '<path d="M30 78q20 17 40 0l3 6q-23 20-46 0z" fill="#17213a"/><path d="M44 88v12M56 88v12" stroke="#dfe6f5" stroke-width="2" stroke-linecap="round"/>')
      + kafa('#e8b48c', '#c98d62') + '<path d="M29 43c-3-21 9-29 22-29 14 0 22 9 20 28-3-5-3-10-6-13-9 4-22 4-29 0-4 3-4 9-7 14z" fill="#2a1a12"/><path d="M36 22q9-7 21-3-10 0-21 3z" fill="#5a3a26"/>'
      + '<path d="M34 41h14.500c1 7-1.500 10.500-7 10.500S34 48 34 41zM51.500 41H66c0 7-2 10.500-7.500 10.500s-8-3.500-7-10.500z" fill="#12141c"/><path d="M31 42h38" stroke="#12141c" stroke-width="2.400"/><path d="M37 43l5 0-4 5zM54.500 43l5 0-4 5z" fill="#fff" opacity=".4"/>'
      + burun('#a9704a') + '<path d="M44 61q8 4 13-2" fill="none" stroke="#8c3b2e" stroke-width="2.200" stroke-linecap="round"/>'),
    /* Rıza: kır sakallı kaptan */
    riza: () => cerceve('#8fd0ee', '#1d5f93',
      omuz('#16294d', '<path d="M39 73l11 14-9 15h-9zM61 73L50 87l9 15h9z" fill="#0e1c38"/><path d="M43 76l7 11 7-11z" fill="#f4f1e8"/><circle cx="37" cy="95" r="2" fill="#f0c052"/><circle cx="63" cy="95" r="2" fill="#f0c052"/>')
      + kafa('#e6ab84', '#c5805a') + '<path d="M30 44c0 21 8 32 20 32s20-11 20-32c-2 7-5 10-8 11-4-3-8-3-12-1-4-2-8-2-12 1-3-1-6-4-8-11z" fill="#e9e6df"/><path d="M50 76c12 0 20-11 20-32-2 7-5 10-8 11 0 11-5 18-12 21z" fill="#bdb9b0" opacity=".7"/>'
      + goz(44, '#2d5a78') + kas('#d7d3ca', 3.400) + burun('#a9623f') + '<path d="M40 58q5-5 10-1 5-4 10 1-5 3-10 1.500-5 1.500-10-1.500z" fill="#f7f4ee"/><path d="M45.500 63q4.500 2.500 9 0" stroke="#8a3f34" stroke-width="2" fill="none" stroke-linecap="round"/>'
      + '<path d="M26 26c-2-13 11-18 24-18s26 5 24 18c-7 4-41 4-48 0z" fill="#fbfaf5"/><path d="M50 8c13 0 26 5 24 18-4 2-10 3-14 3 5-8 1-17-10-21z" fill="#d6dae2"/><path d="M29 25h42v8c-13-3-29-3-42 0z" fill="#16294d"/><path d="M29 32c10-5 32-5 42 0 1 4-1 5-3 5-12-4-24-4-36 0-2 0-4-1-3-5z" fill="#0b1428"/><circle cx="50" cy="26" r="4.500" fill="#f0c052"/><path d="M50 23v6M47.500 27q2.500 3 5 0" stroke="#7a5510" stroke-width="1.200" fill="none"/>'),
    /* Nermin: kızıl kıvırcık saç, yuvarlak gözlük */
    nermin: () => cerceve('#ffc3ad', '#b13f53',
      '<g fill="#a3381d"><circle cx="28" cy="38" r="13"/><circle cx="24" cy="53" r="12"/><circle cx="28" cy="67" r="11"/><circle cx="72" cy="38" r="13"/><circle cx="76" cy="53" r="12"/><circle cx="72" cy="67" r="11"/><circle cx="38" cy="23" r="13"/><circle cx="62" cy="23" r="13"/><circle cx="50" cy="19" r="12"/></g>'
      + omuz('#2b7a68', '<path d="M39 73q11 15 22 0l3 2q-14 20-28 0z" fill="#1c594b"/>') + kafa('#f4c9ab', '#d99a78')
      + '<g fill="#c94d28"><circle cx="37" cy="26" r="8"/><circle cx="49" cy="23" r="9"/><circle cx="62" cy="26" r="8"/><circle cx="31" cy="34" r="6"/><circle cx="69" cy="34" r="6"/></g><g fill="none" stroke="#ea7a4c" stroke-width="1.600" stroke-linecap="round"><path d="M33 22q5-5 9-1M45 17q5-4 10 0M58 21q5-2 8 3M22 48q-3 6 1 10M78 48q3 6-1 10"/></g>'
      + goz(46, '#3f6b3a') + kas('#8b3219', 2) + '<g fill="#ffffff2e" stroke="#3a2030" stroke-width="2"><circle cx="41.500" cy="46" r="7.600"/><circle cx="58.500" cy="46" r="7.600"/></g><path d="M49 45q1-1 2 0" stroke="#3a2030" stroke-width="2" fill="none"/>'
      + '<path d="M50 50q-2 5-1.500 6 1.500 1 3 0" fill="none" stroke="#c07d5d" stroke-width="1.500" stroke-linecap="round"/><path d="M43.500 61q3.500-2.500 6.500-.800 3-1.700 6.500.800-6.500 6.500-13 0z" fill="#c22f42"/><circle cx="30" cy="58" r="2.600" fill="#ffd766"/><circle cx="70" cy="58" r="2.600" fill="#ffd766"/>'),
    /* Cemal: kasket, pala bıyık */
    cemal: () => cerceve('#b7db8a', '#3d6b2c',
      omuz('#efe6d2', '<path d="M10 102c1-17 10-24 22-27l12 27zM90 102c-1-17-10-24-22-27l-12 27z" fill="#5b3a24"/><path d="M40 74l10 11 10-11 4 5-10 13-4-5-4 5-10-13z" fill="#fff"/>')
      + kafa('#d99a6c', '#b57446') + '<path d="M31 40v10M69 40v10" stroke="#1d1512" stroke-width="4.500"/><path d="M33 54c2 12 9 18 17 18s15-6 17-18c-3 8-9 12-17 12s-14-4-17-12z" fill="#4a2e20" opacity=".35"/>'
      + goz(45) + kas('#1d1512', 4, -.500) + '<path d="M50 45q-4 8-3 9.500 3 2 6 0" fill="none" stroke="#94562f" stroke-width="2" stroke-linecap="round"/><path d="M50 56c-4-3-9-1-12 1-3 2-6 1-8-1 1 7 7 9 12 8 4-1 6-3 8-3s4 2 8 3c5 1 11-1 12-8-2 2-5 3-8 1-3-2-8-4-12-1z" fill="#17100d"/><path d="M46 66q4 2 8 0" stroke="#7d3529" stroke-width="2" fill="none" stroke-linecap="round"/>'
      + '<path d="M24 33c-3-17 11-23 27-23 17 0 28 8 25 21-2 3-6 3-9 2-11-4-24-4-34 0-4 2-8 2-9 0z" fill="#6f6558"/><path d="M51 10c17 0 28 8 25 21-2 3-6 3-9 2 1-11-5-19-16-23z" fill="#514940"/><path d="M27 34c12-8 34-8 46 0-2 5-7 5-10 3-9-3-17-3-26 0-3 2-8 2-10-3z" fill="#3d362f"/><path d="M34 14l-4 17M45 11l-3 18M57 11l2 18M67 15l4 15M27 22q24-8 48 0" stroke="#8d8273" stroke-width="1" opacity=".6" fill="none"/>'),
    /* Selin: küt siyah saç, boynunda kulaklık */
    selin: () => cerceve('#d9b8ff', '#5a3aa8',
      '<path d="M24 47c-2-24 11-34 26-34s28 10 26 34l1 23c-9 6-45 6-54 0z" fill="#17131f"/>' + omuz('#e2553d', '<path d="M39 73q11 13 22 0l5 1.500q-16 21-32 0z" fill="#b33c29"/>') + kafa('#f0c39c', '#d39768')
      + '<path d="M28 47c-1-18 7-29 22-29s23 11 22 29l-3 1c0-6-1-10-3-13-11 3-24 3-32 0-2 3-3 7-3 13z" fill="#221b2e"/><path d="M37 23q11-7 24-1-12-1-24 1z" fill="#5d4f7d"/><path d="M28 44c-1 11 0 19 3 25l-6 1c-3-9-2-18 0-26zM72 44c1 11 0 19-3 25l6 1c3-9 2-18 0-26z" fill="#221b2e"/>'
      + goz(46.500, '#3b2417') + '<path d="M36.500 44.500q5-4 10 0M53.500 44.500q5-4 10 0" fill="none" stroke="#17131f" stroke-width="2" stroke-linecap="round"/>' + burun('#b97b52') + gul('#b8364a', 61)
      + '<path d="M27 74c3 14 43 14 46 0" fill="none" stroke="#eef0f6" stroke-width="4"/><rect x="21" y="68" width="11" height="17" rx="5" fill="#1fb7a6"/><rect x="68" y="68" width="11" height="17" rx="5" fill="#1fb7a6"/>'),
    /* Krupiye: topuz saç, yelek, papyon */
    krupiye: () => cerceve('#ffe3a0', '#8f6414',
      '<circle cx="50" cy="14" r="10" fill="#4a2413"/>' + omuz('#f7f4ee', '<path d="M22 78c5-3 10-4 16-5l12 24 12-24c6 1 11 2 16 5l-5 24H27z" fill="#1d1a26"/><path d="M50 82l-9-5v10zM50 82l9-5v10z" fill="#c22f42"/><circle cx="50" cy="82" r="2.400" fill="#8f1d2e"/>') + kafa('#f1c6a2', '#d59c74')
      + '<path d="M29 45c-3-20 7-31 21-31s24 11 21 31c-3-5-5-12-7-16-9-1-16-3-22-7-3 6-9 12-13 23z" fill="#5f2f19"/><path d="M40 19q9-5 19 0" fill="none" stroke="#8d4c2b" stroke-width="2" stroke-linecap="round"/>'
      + goz(45.500, '#5b3a1c') + kas('#4a2413', 2.200) + burun('#bb7d55') + gul('#c22f42', 60) + '<circle cx="30.500" cy="56" r="2" fill="#fff"/><circle cx="69.500" cy="56" r="2" fill="#fff"/>'),
    /* Misafir: telefonla gelen gerçek oyuncu */
    misafir: () => cerceve('#a5f0c2', '#1c8a55',
      omuz('#f4f7fb', '<path d="M39 73q11 13 22 0l4 1.500q-15 18-30 0z" fill="#c9d3e2"/>') + kafa('#e9b58f', '#c68a62')
      + '<path d="M29 42c-3-20 8-28 21-28 12 0 23 6 21 28-2-3-3-7-4-11-8 1-20-1-26-7-2 7-8 9-12 18z" fill="#6b3f22"/>' + goz() + kas('#4d2c17') + burun('#a9704a') + '<path d="M42 59q8 9 16 0z" fill="#fff" stroke="#8c3b2e" stroke-width="1.600" stroke-linejoin="round"/>')
  };
  return { ciz: k => (CIZ[k] ?? CIZ.misafir)() };
})();
