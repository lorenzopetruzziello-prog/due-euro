/* Limoniamo — disegni SVG dell'interfaccia: meteo, imprevisti, bottega, maioliche, nonna. Tutti su griglia 24×24. */
const Art = (() => {
  const c = { b: '#1c3fae', d: '#14266b', y: '#ffd42e', r: '#f2553d', g: '#2f8a4e', w: '#ffffff', s: '#4fb6d8', o: '#ff9a4d', n: '#8a5a3c', k: '#8f9bbb' };
  const P = (d, f, x = '') => `<path d="${d}" fill="${c[f] || f}" ${x}/>`, O = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c[f] || f}"/>`, L = (d, s, w = 2) => `<path d="${d}" fill="none" stroke="${c[s] || s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const lemon = (x = 12, y = 12, s = 1) => `<g transform="translate(${x} ${y}) rotate(-28) scale(${s})">${P('M-9.500 0C-7.500-1-7-3-6-4.300-3-8 3-8 6-4.300 7-3 7.500-1 9.800 0 7.500 1 7 3 6 4.300 3 8-3 8-6 4.300-7 3-7.500 1-9.500 0z', 'y')}${P('M-6.500 3.500C-3 8 3 8 6.500 3.500 3 5.500-3 5.500-6.500 3.500z', '#dca000')}</g>`;
  const sun = (f, r = 5) => O(12, 12, r, f) + L([0, 45, 90, 135, 180, 225, 270, 315].map(a => { const q = a * Math.PI / 180, n = v => v.toFixed(1); return `M${n(12 + Math.cos(q) * (r + 2.6))} ${n(12 + Math.sin(q) * (r + 2.6))}L${n(12 + Math.cos(q) * (r + 5))} ${n(12 + Math.sin(q) * (r + 5))}`; }).join(''), f, 2.2);
  const cloud = (f, x = 0, y = 0) => `<g transform="translate(${x} ${y})">${P('M6.500 19a4.500 4.500 0 0 1-.4-9A6 6 0 0 1 17.600 9.600 4.700 4.700 0 0 1 17.500 19z', f)}</g>`;
  const cup = P('M6 6h12l-2 15.500H8z', '#cfe6f7') + P('M6.700 10h10.600L15.900 20.500H8.100z', 'y') + L('M12 13 9.500 2.500', 'r', 1.8) + O(17, 6.500, 3.4, 'y') + O(17, 6.500, 2, '#fff3a8');
  const man = (x, f, y = 0) => O(x, 8 + y, 2.6, f) + P(`M${x - 3.6} ${19 + y}v-4a3.600 3.600 0 0 1 7.200 0v4z`, f);
  const I = {
    sole: sun('#ffb400'), caldo: sun('#ff8a1f', 5.4), torrido: sun('#f2553d', 6),
    nuvoloso: cloud('#9db2d6', 1.5, -4) + cloud('#7f97c4'), variabile: `<g transform="translate(-3 -3.500) scale(.9)">${sun('#ffb400')}</g>` + cloud('#8fa6d0', 1.5, 1),
    temporale: cloud('#6478a8', 0, -4) + P('M12.500 12.500h4l-2.500 4h2.500l-5.500 7 1.500-5H9.500z', 'y') + L('M6.500 17l-1 3M18.500 17l-1 3', 's', 2),
    zucchero: P('M5 7l2-3h10l2 3v13H5z', 'w', 'stroke="#1c3fae" stroke-width="1.500"') + L('M12 17V10M9 12.500l3-3 3 3', 'r', 2.4),
    concorrente: P('M3 5h18l1 6H2z', 'k') + P('M7 5h3.500v6H7zM14 5h3.500v6H14z', 'w') + P('M4 13h16v8H4z', 'r') + P('M4 13h16v2H4z', 'w'),
    lavori: P('M12 2l6 17H6z', 'o') + P('M9.700 8.500h4.600l1.300 4H8.400z', 'w') + P('M3 19h18v3H3z', '#d65a16'),
    vento: L('M2 9h12a3 3 0 1 0-3-3M2 13h17a3 3 0 1 1-3 3M2 17h8', 'b', 2.4),
    vigile: P('M4 9c0-5 16-5 16 0l-1.500 3h-13z', 'd') + P('M3.500 12h17v2.500h-17z', 'k') + O(12, 8.200, 2, 'y') + P('M7 14.500h10v2a5 5 0 0 1-10 0z', '#e8b088'),
    vespe: `<g transform="rotate(-20 12 12)">${P('M9 9C5 1 14 1 12.500 9z', '#cfe6f7')}${P('M4 13c0-6 14-6 16 0-2 6-16 6-16 0z', 'y')}${P('M8 9.200h2.500v7.700H8zM13 8.900h2.500v8H13z', 'd')}</g>` + O(6.5, 13.5, 1, 'd'),
    gabbiano: P('M2 8c5-1 8 1 10 5 2-4 5-6 10-5-3 1-5 3-6 7-1 3-3 4-4 4s-3-1-4-4C7 11 5 9 2 8z', 'w', 'stroke="#1c3fae" stroke-width="1.300"') + P('M11 18.500h2l-1 3.500z', 'o'),
    sciopero: P('M3 6h18v12H3z', 's') + P('M5 8.500h5.500V13H5zM13 8.500h6V13h-6z', 'w') + O(7.5, 18.5, 2.4, 'd') + O(16.5, 18.5, 2.4, 'd') + L('M3 21 21 3', 'r', 2.8),
    corsa: O(15.500, 4.500, 2.600, '#e8b088') + L('M14 8.500l-4 5 3.500 2.500-1 5.500M10 13.500 5 18M13.500 9.500l4 3h3M13 8.500l-5 .5-2 3', 'r', 2.6),
    limoni: lemon(8, 14, .85) + lemon(15.500, 9.500, .85),
    mercatino: P('M3 4h18l1.500 6h-21z', 'g') + P('M7.200 4h4.400l-.3 6H6zM16 4h3.200l1.500 6h-4z', 'w') + P('M4 14h16v7H4z', 'n') + O(8, 13.500, 2.200, 'r') + O(12.500, 13.500, 2.200, 'o') + O(17, 13.500, 2.200, 'g'),
    passaparola: P('M7 2h10v20H7z', 'd', 'rx="2"') + P('M8.500 4.500h7v13h-7z', '#cfe6f7') + P('M12 14.500l-2.800-2.700a1.900 1.900 0 0 1 2.800-2.500 1.900 1.900 0 0 1 2.800 2.500z', 'r'),
    gita: O(12, 11, 6, '#f3c9a5') + P('M5.500 10.500a6.500 6.500 0 0 1 13 0z', 'r') + P('M16 8.800h6v1.900h-6z', 'r') + O(10, 12.500, .9, 'd') + O(14, 12.500, .9, 'd') + P('M7 22c0-6 10-6 10 0z', 's'),
    bar: P('M4 3h16v18H4z', 'n') + P('M6 8h12v13H6z', 'k') + L('M6 11h12M6 14h12M6 17h12', '#5f6b8e', 1) + `<g transform="rotate(-9 12 14)">${P('M6.500 11.500h11v5h-11z', 'w')}${L('M8.500 14h7', 'r', 1.6)}</g>`,
    festa: L('M2 5c6 4 14 4 20 0', 'd', 1.4) + P('M3.500 6l4 1.500-3 4.500zM9.500 8h5L12 13zM16.500 7.500l4-1.500-1 6z', 'r') + P('M9.500 8h5L12 13z', 'y') + O(6, 18, 1.4, 's') + O(12, 19, 1.6, 'g') + O(18, 17.500, 1.4, 'o'),
    concerto: P('M8 5l11-3v3.500L10.500 8v9H8z', 'b') + O(7.200, 18, 3.300, 'b') + P('M16.500 5h2.500v10h-2.500z', 'b') + O(15.700, 15.700, 3.300, 'b'),
    ombrellone: P('M12 3C6 3 2 7 1.500 12c3-2 5-2 7 0 2-2 5-2 7 0 2-2 4-2 7 0C22 7 18 3 12 3z', 'r') + P('M12 3c-2.500 2-3.500 5-3.500 9 2-2 5-2 7 0 0-4-1-7-3.500-9z', 'w') + L('M12 11v11', 'n', 2),
    spremitore: P('M5 10h14l-3 6H8z', 'k') + P('M7 17h10v4H7z', 'b') + P('M8 10c0-6 8-6 8 0z', 'y') + L('M16 9l5-6', 'r', 2.2),
    ghiaccio: `<g stroke="#1c3fae" stroke-width="1.200">${P('M3 10h9v9H3z', '#bfeaf8')}${P('M12 5h9v9h-9z', '#e2f7fd')}${P('M13 15h7v7h-7z', '#8fd6ec')}</g>`,
    radio: L('M8 8l8-6', 'k', 1.8) + P('M2 8h20v13H2z', 'r') + O(8, 14.500, 4, '#ffe9d8') + O(8, 14.500, 1.700, 'd') + P('M14.500 11h5v2.500h-5zM14.500 15.500h5V18h-5z', '#ffe9d8'),
    frigo: P('M5 2h14v19H5z', 'r') + P('M7 4.500h10V15H7z', '#cfe6f7') + P('M8.500 6.500h2.300V14H8.500zM13 6.500h2.300V14H13z', 'y') + P('M7 17h10v2H7z', 'w'),
    insegna: P('M2 6h20v12H2z', 'b', 'stroke="#ffd42e" stroke-width="2"') + lemon(12, 12, .5) + O(5, 9, 1, 'w') + O(19, 9, 1, 'w') + O(5, 15, 1, 'w') + O(19, 15, 1, 'w'),
    cup, taccuino: P('M4 3h16v18H4z', 'w', 'stroke="#1c3fae" stroke-width="1.600"') + P('M4 3h4v18H4z', 'b') + L('M11 8h6M11 12h6M11 16h4', 'k', 1.6),
    bottega: P('M3 9h18v12H3z', 'w', 'stroke="#1c3fae" stroke-width="1.500"') + P('M2 3h20l1 6H1z', 'r') + P('M6.500 3h4l-.3 6H5zM14 3h4l1.500 6h-5z', 'w') + P('M9 13h6v8H9z', 'b'),
    cartello: P('M5 3h14v12H5z', 'w', 'stroke="#1c3fae" stroke-width="1.600"') + lemon(12, 9, .5) + L('M12 15v7', 'n', 2.4),
    moneta: O(12, 12, 9.500, '#dca000') + O(12, 11, 9.500, 'y') + L('M15.500 7.500a5 5 0 1 0 0 7M7.500 9.800h6M7.500 12.300h5', 'd', 1.9),
    gente: man(6.500, 's', 1) + man(17.500, 'o', 1) + man(12, 'b'),
    gatto: P('M4 3l5 4h6l5-4v11a8 8 0 0 1-16 0z', 'd') + O(9, 13, 1.700, 'y') + O(15, 13, 1.700, 'y') + P('M10.800 16.500h2.400L12 18z', '#ef8fb0'),
    stella: P('M12 1.500l3.100 6.700 7.300.8-5.400 5 1.500 7.200L12 17.600l-6.500 3.600L7 14 1.600 9l7.300-.8z', 'y', 'stroke="#14266b" stroke-width="1.200" stroke-linejoin="round"'),
    corona: P('M2 7l5 4 5-7 5 7 5-4-2 12H4z', 'y', 'stroke="#14266b" stroke-width="1.200" stroke-linejoin="round"') + O(12, 14.500, 1.800, 'r'),
    occhio: P('M1 12c5-9 17-9 22 0-5 9-17 9-22 0z', 'w', 'stroke="#1c3fae" stroke-width="1.600"') + O(12, 12, 4.500, 'b') + O(12, 12, 1.800, 'd') + O(13.600, 10.400, 1.200, 'w'),
    goccia: P('M12 2c5 7 7 9 7 13a7 7 0 0 1-14 0c0-4 2-6 7-13z', 'y') + P('M8 15a4 4 0 0 0 4 4', 'none', 'stroke="#fff" stroke-width="1.800" stroke-linecap="round"'),
    paga: O(12, 12, 11, '#1b8a4b') + L('M16 8a5.200 5.200 0 1 0 0 8M7 10.400h6.500M7 13.400h6.500', 'w', 2),
    caro: O(12, 12, 11, '#5468b4') + L('M8 8l8 8M16 8l-8 8', 'w', 3),
    secco: O(12, 12, 11, '#e5432f') + L('M7 6.500l1.500 11h7l1.500-11M9.500 14.800h5', 'w', 2),
    rotella: P('M10.02 4.77L10.33 1.94L13.67 1.94L13.98 4.77L15.72 5.49L17.93 3.70L20.30 6.07L18.51 8.28L19.23 10.02L22.06 10.33L22.06 13.67L19.23 13.98L18.51 15.72L20.30 17.93L17.93 20.30L15.72 18.51L13.98 19.23L13.67 22.06L10.33 22.06L10.02 19.23L8.28 18.51L6.07 20.30L3.70 17.93L5.49 15.72L4.77 13.98L1.94 13.67L1.94 10.33L4.77 10.02L5.49 8.28L3.70 6.07L6.07 3.70L8.28 5.49Z', 'b') + O(12, 12, 3.400, 'y'),
    calendario: P('M3 5h18v16H3z', 'w', 'stroke="#1c3fae" stroke-width="1.600" stroke-linejoin="round"') + P('M3 5h18v5H3z', 'r') + L('M8 2.500v4M16 2.500v4', 'd', 2.200) + lemon(12, 15.500, .42),
    aiuto: O(12, 12, 11, 'b') + L('M8.700 9.200a3.300 3.300 0 1 1 4.900 2.900c-1.200.7-1.600 1.300-1.600 2.500', 'w', 2.400) + O(12, 18, 1.500, 'y'),
    parete: `<g transform="translate(1 1) scale(.367)">${[[0, 0], [31, 0], [0, 31], [31, 31]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><path d="M0 0h29v29H0z" fill="${i % 3 ? '#ffd42e' : '#1c3fae'}"/><path d="M14.500 4 25 14.500 14.500 25 4 14.500z" fill="${i % 3 ? '#1c3fae' : '#ffffff'}"/><circle cx="14.500" cy="14.500" r="4" fill="${i % 3 ? '#ffffff' : '#f2553d'}"/></g>`).join('')}</g>`,
    sfida: `<g transform="rotate(-14 8 13)">${P('M2.500 6.500h9.500L10.400 21H4.100z', '#cfe6f7')}${P('M3 10.500h8.500L10.200 20H4.300z', 'y')}</g><g transform="rotate(14 16 13)">${P('M12 6.500h9.500L19.900 21h-6.300z', '#cfe6f7')}${P('M12.500 10.500H21L19.700 20h-5.900z', 'y')}</g>` + L('M12 1v3M7.500 2l1.300 2.500M16.500 2l-1.300 2.500', 'r', 1.900),
    nave: P('M2 14h20l-3 7H5z', 'b') + P('M5 9h14v5H5z', 'w', 'stroke="#1c3fae" stroke-width="1"') + P('M8 5h8v4H8z', 'w', 'stroke="#1c3fae" stroke-width="1"') + P('M13 1h3v4h-3z', 'r') + O(8, 11.500, 1, 's') + O(12, 11.500, 1, 's') + O(16, 11.500, 1, 's'),
    patrono: L('M12 22V12', 'n', 2) + O(12, 8, 3, 'y') + L('M12 2v2.500M12 11.500V14M6 8h2.500M15.500 8H18M7.800 3.800l1.800 1.800M14.400 10.400l1.800 1.800M16.200 3.800l-1.800 1.800M9.600 10.400l-1.800 1.800', 'r', 2) + O(4, 16, 1.500, 's') + O(20, 16, 1.500, 'g') + O(19, 4, 1.200, 'o') + O(5, 4, 1.200, 'b'),
    mareggiata: P('M1 21V13C4 4 13 2 18 7c-4-1-6 2-5 5 2-1 5 0 6 3 1 2 3 2 4 2v4z', 'b') + P('M1 21v-3c3-3 6-3 9 0s8 2 13 0v3z', 's') + O(20, 6, 1.200, 's') + O(16, 3, 1, 's'),
    ferragosto: P('M2 12a10 10 0 0 1 20 0z', 'r') + P('M8 12c0-5 1.500-8.500 4-10 2.500 1.500 4 5 4 10z', 'y') + L('M12 12v9', 'n', 2) + P('M2 20c4-2 7-2 10 0s6 2 10 0v3H2z', '#f0cf8e'),
    notte: P('M14 2a10 10 0 1 0 8 14A9 9 0 0 1 14 2z', 'y') + P('M18 4l.900 2.100 2.300.200-1.700 1.500.500 2.200L18 8.800 16 10l.500-2.200-1.700-1.500 2.300-.200z', 'r'),
    cassetta: L('M8 8V4h8v4', 'd', 2.200) + P('M2 8h20v13H2z', 'r') + P('M2 12h20v2H2z', '#b8301c') + P('M9.500 11h5v4h-5z', 'y'),
    contratto: P('M4 2h16v20H4z', 'w', 'stroke="#1c3fae" stroke-width="1.600"') + L('M7.500 7h9M7.500 11h9', 'k', 1.700) + L('M7.500 17.500c2-3 3 1.500 5-.500', 'b', 1.600) + O(16, 17, 2.300, 'r'),
    tenda: P('M2 4h20l-2 10H4z', 'b') + P('M7.500 4h3.500l-.500 10H6.700zM14.500 4H18l-.700 10h-3.600z', 'w') + L('M5 17l-1 4M10 17l-1 4M15 17l-1 4M20 17l-1 4', 's', 2),
    cassaforte: P('M3 3h18v16H3z', '#6a7693') + P('M5.500 5.500h13v11h-13z', '#aab4cb') + O(12, 11, 3.500, '#6a7693') + L('M12 7.500v7M8.500 11h7', 'y', 1.500) + P('M5 19h3v3H5zM16 19h3v3h-3z', '#4c5672'),
    menta: P('M7 14h10l-1.500 8h-7z', 'o') + P('M12 14C5 14 3 9 4 4c5 0 8 4 8 10z', 'g') + P('M12 14c7 0 9-5 8-10-5 0-8 4-8 10z', '#4ba65a') + L('M12 14V7', '#1f6a3c', 1.300),
    carretto: P('M3 9h15v8H3z', 'y') + P('M3 9h15v2.500H3z', 'w') + P('M4 2h13l1.500 4h-16z', 'r') + L('M5 6v3M16 6v3M18 11h4', 'n', 1.800) + O(7, 19, 3, 'd') + O(14.500, 19, 3, 'd') + O(7, 19, 1, 'w') + O(14.500, 19, 1, 'w'),
    marchio: P('M9.500 1h5v5c3 2 3.500 4 3.500 7v9H6v-9c0-3 .500-5 3.500-7z', '#cfe6f7') + P('M6 12h12v7H6z', 'y') + P('M9.500 1h5v2.500h-5z', 'r') + L('M9 15.500h6', 'd', 2),
    pressa: P('M3 2h18v4H3z', 'k') + P('M10 6h4v5h-4z', '#aab4cb') + P('M5 11h14v3H5z', 'b') + `<g transform="translate(12 16.300) scale(.62 .3)">${lemon(0, 0, 1)}</g>` + P('M3 19h18v3H3z', 'k'),
    terrazza: P('M1.500 8C4 2 11 2 13.500 8z', 'r') + L('M7.500 8v13M4 13.500h7', 'n', 1.800) + P('M14 13h8v2h-8z', 'b') + L('M18 15v6M15.500 21h5M5 21h5', 'b', 1.800) + P('M16.500 8.500h3l-.500 4.500h-2z', 'y'),
    cuore: P('M12 21 3.500 12.500a5.300 5.300 0 0 1 8.500-6 5.300 5.300 0 0 1 8.500 6z', 'r'),
  };
  const svg = (k, x = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${x}>${I[k] || ''}</svg>`;
  // piastrella di maiolica con un soggetto al centro
  const tile = (k, on = true) => `<svg class="tile" viewBox="0 0 60 60" aria-hidden="true"><path fill="#fbfdff" d="M0 0h60v60H0z"/><g fill="#1c3fae"><circle r="14"/><circle cx="60" r="14"/><circle cy="60" r="14"/><circle cx="60" cy="60" r="14"/></g><g fill="#ffd42e"><circle r="8"/><circle cx="60" r="8"/><circle cy="60" r="8"/><circle cx="60" cy="60" r="8"/></g><path fill="none" stroke="#1c3fae" stroke-width="1.500" d="M18 3h24M18 57h24M3 18v24M57 18v24"/><path fill="#1c3fae" d="M30 1.500l3 3.500-3 3.500L27 5zM30 51.500l3 3.500-3 3.500-3-3.500zM1.500 30 5 27l3.500 3L5 33zM51.500 30l3.500-3 3.500 3-3.500 3z"/>${on ? `<svg x="14" y="14" width="32" height="32" viewBox="0 0 24 24">${I[k]}</svg>` : '<path d="M25 25a5.500 5.500 0 1 1 7 5.500c-1.500.6-2 1.500-2 3.500M30 39v.5" fill="none" stroke="#1c3fae" stroke-width="3" stroke-linecap="round"/>'}<path fill="none" stroke="#14266b" stroke-opacity=".3" d="M.5.5h59v59H.5z"/></svg>`;
  const lemonDot = f => { // fama: limone pieno, mezzo o vuoto
    const id = 'l' + Math.round(f * 10), sh = 'M1 12c2-1 2-3.500 3.200-5.500 3.300-5.500 12.300-5.500 15.600 0C21 8.500 21 11 23 12c-2 1-2 3.500-3.200 5.500-3.300 5.500-12.300 5.500-15.600 0C3 15.500 3 13 1 12z';
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${id}"><path d="M0 0h${(24 * f).toFixed(1)}v24H0z"/></clipPath></defs><path d="${sh}" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1.800"/><path d="${sh}" fill="#ffc400" clip-path="url(#${id})"/></svg>`;
  };
  // nonna Pina: occhiali da sole, chignon, rossetto e nessun filtro
  const nonna = m => {
    const br = m === 'male' ? 'M33 39l12 4M67 39l-12 4' : m === 'wow' ? 'M32 36q7-5 13-1M68 36q-7-5-13-1' : 'M32 40q7-4 13-1M68 40q-7-4-13-1';
    const mo = m === 'male' ? '<path d="M42 71q8-6 16 0" fill="none" stroke="#c22a3a" stroke-width="3.500" stroke-linecap="round"/>' : m === 'wow' ? '<path d="M39 66q11 3 22 0-2 12-11 12T39 66z" fill="#c22a3a"/><path d="M42 67.500q8 2 16 0l-1 3H43z" fill="#fff"/>' : '<path d="M41 68q9 6 18-1" fill="none" stroke="#c22a3a" stroke-width="3.500" stroke-linecap="round"/>';
    return `<svg viewBox="0 0 100 100" role="img" aria-label="Nonna Pina"><defs><clipPath id="nn"><circle cx="50" cy="50" r="48"/></clipPath></defs><circle cx="50" cy="50" r="48" fill="#f2553d"/><g clip-path="url(#nn)"><circle cx="50" cy="17" r="12" fill="#d9dbe6"/><path d="M40 16q10-7 20 0" fill="none" stroke="#b4b9cc" stroke-width="2"/><path d="M12 104c0-26 18-28 38-28s38 2 38 28z" fill="#1c3fae"/><g fill="#ffd42e"><ellipse cx="25" cy="93" rx="6" ry="4.500" transform="rotate(-30 25 93)"/><ellipse cx="75" cy="92" rx="6" ry="4.500" transform="rotate(30 75 92)"/></g><path d="M41 72h18v10q-9 7-18 0z" fill="#d99c74"/><ellipse cx="50" cy="48" rx="28" ry="29" fill="#d9dbe6"/><path d="M27 50c0-20 10-24 23-24s23 4 23 24c0 18-11 31-23 31S27 68 27 50z" fill="#f0bd96"/><path d="M26 46c4-14 14-16 24-19 10 3 20 5 24 19 3-16-8-27-24-27S23 30 26 46z" fill="#eceef5"/><path d="M50 27c-5 4-14 5-20 13M50 27c5 4 14 5 20 13" fill="none" stroke="#c3c8d8" stroke-width="1.600"/><circle cx="33" cy="64" r="5" fill="#f2553d" opacity=".28"/><circle cx="67" cy="64" r="5" fill="#f2553d" opacity=".28"/><path d="${br}" fill="none" stroke="#a9aec2" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="52" r="10.500" fill="#171a3a" stroke="#ffd42e" stroke-width="3"/><circle cx="62" cy="52" r="10.500" fill="#171a3a" stroke="#ffd42e" stroke-width="3"/><path d="M48 51q2-2 4 0M27 51l-4-2M73 51l4-2" stroke="#ffd42e" stroke-width="3" fill="none"/><path d="M33 47l5-3M57 47l5-3" stroke="#fff" stroke-opacity=".7" stroke-width="2.500" stroke-linecap="round"/><path d="M50 56q-4 6 1 7" fill="none" stroke="#c98a62" stroke-width="2" stroke-linecap="round"/>${mo}<circle cx="24.500" cy="64" r="3.500" fill="#ffd42e"/><circle cx="75.500" cy="64" r="3.500" fill="#ffd42e"/></g></svg>`;
  };
  return { svg, tile, lemonDot, nonna };
})();
