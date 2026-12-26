/* Limoniamo — la scena, disegnata su canvas.
   Unità: 1u = k pixel; origine ai piedi del chiosco, y verso l'alto è negativa.
   La scena è l'interfaccia: prezzo, bicchieri, cartelli, bottega, meteo e imprevisti si vedono qui. */
const Scene = (() => {
  let cv, cx, dpr = 1, VW = 0, VH = 0, raf = 0, last = 0, T = 0;
  const reg = { l: 0, t: 0, r: 0, b: 0 }, goal = { l: 0, t: 0, r: 0, b: 0 };
  const S = { weather: 'sole', temp: 27, price: 100, stock: 8, stockMax: 8, signs: 2, up: [], bad: [], risk: 0, intro: null, event: null, idle: true };
  let tod = .3, todGoal = .3, reduced = false, day = null, walkers = [], floats = [], nextWalk = 0, pour = 0, sad = 0, cat = { awake: 0, x: 0, y: 0 }, gull = { t: -9, x: 0, y: 0 }, flash = 0, wetness = 0, wx = {}, art = null;
  let k = 1, ox = 0, oy = 0, half = 200;
  const C = { cobalt: '#1c3fae', deep: '#14266b', lemon: '#ffd42e', lemon2: '#f0b400', white: '#ffffff', coral: '#f2553d', leaf: '#2f8a4e', leaf2: '#1f6a3c' };

  // ---------- colore ----------
  const px = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => { a = Array.isArray(a) ? a : px(a); b = Array.isArray(b) ? b : px(b); return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t); };
  const css = (c, a = 1) => { c = Array.isArray(c) ? c : px(c); return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; };
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const SKY = {
    temporale: { top: '#46587a', bot: '#9db0bf', sea: '#38607c', sea2: '#6a93a6', amb: '#1c2747', a: .26, cloud: '#6d7f95', cloud2: '#566880', n: 9 },
    nuvoloso: { top: '#7fa8cb', bot: '#dfebf0', sea: '#3f83aa', sea2: '#82b9cb', amb: '#4a5f80', a: .1, cloud: '#f3f7fa', cloud2: '#c9d7e1', n: 8 },
    variabile: { top: '#4b9fdf', bot: '#d5effa', sea: '#2583bb', sea2: '#69c2d9', amb: '#ffffff', a: 0, cloud: '#ffffff', cloud2: '#d5e4ee', n: 5 },
    sole: { top: '#1c86de', bot: '#b9e8fb', sea: '#1272ba', sea2: '#3fbcdc', amb: '#ffe9a8', a: .05, cloud: '#ffffff', cloud2: '#dceefa', n: 2 },
    caldo: { top: '#1a80d4', bot: '#ffeec2', sea: '#0f74b4', sea2: '#46c4d6', amb: '#ffd37a', a: .1, cloud: '#fffaf0', cloud2: '#ffe9c9', n: 1 },
    torrido: { top: '#2a8bcb', bot: '#ffd485', sea: '#1a7cac', sea2: '#69cbc8', amb: '#ffb347', a: .17, cloud: '#fff3dc', cloud2: '#ffe0b0', n: 0 },
  };
  const DUSK = { top: '#2b2f7c', mid: '#c2568b', bot: '#ffb06a', sea: '#3a3f86', sea2: '#e98a78', amb: '#3a2470', a: .3 };
  const DUSKR = { top: '#1f2946', mid: '#46577a', bot: '#7d8ca0', sea: '#26415c', sea2: '#4d6d85', amb: '#141c3a', a: .42 };
  function look() {
    const now = SKY[S.weather], d = S.weather === 'temporale' || S.weather === 'nuvoloso' ? DUSKR : DUSK;
    const e = clamp((tod - .62) / .38); const q = e * e * (3 - 2 * e);
        const tgt = { top: mix(now.top, d.top, q), mid: mix(mix(now.top, now.bot, .55), d.mid, q), bot: mix(now.bot, d.bot, q), sea: mix(now.sea, d.sea, q), sea2: mix(now.sea2, d.sea2, q), amb: mix(now.amb, d.amb, q), a: lerp(now.a, d.a, q), cloud: mix(now.cloud, d.mid, q * .6), cloud2: mix(now.cloud2, d.top, q * .55), n: now.n, night: q };
    if (!wx.top) wx = tgt; else for (const i in tgt) wx[i] = Array.isArray(tgt[i]) ? mix(wx[i], tgt[i], .06) : i === 'n' ? tgt.n : lerp(wx[i], tgt[i], .06);
    return wx;
  }

  // ---------- pennelli ----------
  let g; // contesto corrente
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const box = (x, y, w, h, c, r = 0) => { g.fillStyle = c; if (r) { rr(x, y, w, h, r); g.fill(); } else g.fillRect(x, y, w, h); };
  const dot = (x, y, r, c, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry || r, 0, 0, 7); g.fill(); };
  const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const line = (pts, c, w, cap = 'round') => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  const text = (s, x, y, size, c, font = '800 {}px Gabarito,system-ui,sans-serif', al = 'center') => { g.font = font.replace('{}', size); g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const DISPLAY = '400 {}px Shrikhand,Georgia,serif';
  function lemon(x, y, r, a = -.5, dim = 0) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = css(mix(C.lemon, '#c98a00', dim)); g.beginPath(); g.moveTo(-r * 1.38, 0); g.quadraticCurveTo(-r * 1.05, -r * .3, -r * .85, -r * .62); g.bezierCurveTo(-r * .4, -r * 1.12, r * .4, -r * 1.12, r * .85, -r * .62); g.quadraticCurveTo(r * 1.05, -r * .3, r * 1.42, 0); g.quadraticCurveTo(r * 1.05, r * .3, r * .85, r * .62); g.bezierCurveTo(r * .4, r * 1.12, -r * .4, r * 1.12, -r * .85, r * .62); g.quadraticCurveTo(-r * 1.05, r * .3, -r * 1.38, 0); g.fill();
    g.fillStyle = 'rgba(200,120,0,.26)'; g.beginPath(); g.moveTo(-r * .95, r * .5); g.bezierCurveTo(-r * .4, r * 1.12, r * .4, r * 1.12, r * .95, r * .5); g.bezierCurveTo(r * .4, r * .72, -r * .4, r * .72, -r * .95, r * .5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(-r * .25, -r * .5, r * .34, r * .13, -.15, 0, 7); g.fill(); g.restore();
  }
  function leaf(x, y, l, a, c) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .5, -l * .34, l, 0); g.quadraticCurveTo(l * .5, l * .3, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = l * .03; g.beginPath(); g.moveTo(l * .06, 0); g.lineTo(l * .9, 0); g.stroke(); g.restore(); }
  const euro = c => (c / 100).toFixed(2).replace('.', ',');

  // ---------- elementi pre-disegnati ----------
  function offs(w, h, R, fn) { const c = document.createElement('canvas'); c.width = Math.ceil(w * R); c.height = Math.ceil(h * R); const old = g; g = c.getContext('2d'); g.scale(R, R); fn(); g = old; return c; }
  function tileArt(kind) { // piastrelle 30×30 dipinte a mano
    box(0, 0, 30, 30, '#fbfdff');
    if (kind === 0) {
      g.lineWidth = 2.6; g.strokeStyle = C.cobalt; for (const [a, b] of [[0, 0], [30, 0], [0, 30], [30, 30]]) { dot(a, b, 9.4, C.cobalt); dot(a, b, 5.6, C.lemon); g.beginPath(); g.arc(a, b, 13, 0, 7); g.lineWidth = 1.1; g.stroke(); }
      poly([[15, 6.5], [19, 15], [15, 23.5], [11, 15]], C.cobalt); poly([[6.5, 15], [15, 11], [23.5, 15], [15, 19]], C.cobalt); dot(15, 15, 2.6, C.lemon);
    } else {
      leaf(15, 14, 11, -2.5, C.leaf); leaf(15, 14, 11, -.6, C.leaf2); lemon(15, 17, 6.6, -.45);
      g.strokeStyle = C.cobalt; g.lineWidth = 1.4; g.strokeRect(2, 2, 26, 26); for (const [a, b] of [[2, 2], [28, 2], [2, 28], [28, 28]]) dot(a, b, 3, C.cobalt);
    }
    g.strokeStyle = 'rgba(20,38,107,.28)'; g.lineWidth = .7; g.strokeRect(.35, .35, 29.3, 29.3);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(13, 0); g.lineTo(0, 13); g.fill();
  }
  const HILL = x => 96 + 118 * (1 - Math.exp(-(x - 40) / 95)) + 10 * Math.sin(x / 47);
  function village(lights) {
    const r = Engine.rng('paese');
    const W = 620, H = 290; g.translate(-30, H);
    if (!lights) {
      const gr = g.createLinearGradient(0, -230, 0, -40); gr.addColorStop(0, '#7f9c62'); gr.addColorStop(1, '#4d7d55'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(30, 0); g.lineTo(34, -44); for (let x = 40; x <= W + 30; x += 8) g.lineTo(x, -HILL(x) - 14); g.lineTo(W + 30, 0); g.fill();
      for (let i = 0; i < 120; i++) { const x = 60 + r() * W, y = -HILL(x) - 8 + r() * 60; dot(x, y, 5 + r() * 8, ['#5f8a55', '#4a7a50', '#8aa365', '#3f6c48'][i % 4], 4 + r() * 5); }
      for (let i = 0; i < 7; i++) { const x = 95 + i * 84 + r() * 30, y = -HILL(x) - 6; dot(x, y - 13, 3.8, '#2d5a3e', 15); }
    }
    const cols = ['#f7c6a0', '#f8e6b4', '#ef9c7e', '#fff6e6', '#f3b6ab', '#ecd17a', '#ffffff', '#f9d9c2', '#e98a6e'];
    for (let row = 6; row >= 0; row--) {
      const base = -44 - row * 25; let x = 48 + row * 3 + r() * 12;
      while (x < W) {
        const w = 21 + r() * 17, h = 24 + r() * 19, gap = r(), c = cols[Math.floor(r() * cols.length)], roof = r(), wn = Math.floor(w / 10), shut = ['#2f7a63', '#2b5fae', '#8a4b34'][Math.floor(r() * 3)];
        const ok = -base + h < HILL(x + w / 2) + 16, lit = [r(), r(), r(), r(), r(), r(), r(), r()];
        if (ok) {
          if (!lights) {
            box(x, base - h, w, h + 14, c); box(x + w * .72, base - h, w * .28, h + 14, 'rgba(90,40,70,.15)');
            if (roof < .4) { g.fillStyle = '#d9704a'; g.beginPath(); g.moveTo(x - 1.5, base - h); g.lineTo(x + w * .2, base - h - 6); g.lineTo(x + w * .8, base - h - 6); g.lineTo(x + w + 1.5, base - h); g.fill(); }
            else if (roof < .6) { g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(x + w / 2, base - h, w / 2, 7, 0, Math.PI, 0); g.fill(); }
            else { box(x - 1, base - h - 2, w + 2, 3, '#ffffff'); if (roof > .85) { box(x + 3, base - h - 9, w - 6, 1.6, '#7a5a3c'); for (let i = 0; i < 4; i++) dot(x + 5 + i * (w - 10) / 3, base - h - 9.5, 3, '#4f9153', 2.4); } }
          }
          let n = 0; for (let yy = 0; yy < 2; yy++) for (let i = 0; i < wn; i++) {
            const a = x + 4 + i * (w - 8.5) / Math.max(1, wn - 1 || 1), b = base - h + 6 + yy * 14; if (b > base - 5) continue; const on = lit[n++ % 8] < .6;
            if (lights) { if (on) { g.fillStyle = '#ffd97a'; rr(a, b, 4.4, 7, [2.2, 2.2, 0, 0]); g.fill(); dot(a + 2.2, b + 4, 7, 'rgba(255,200,90,.16)'); } }
            else { box(a - 1.7, b + .5, 1.8, 6.5, shut); box(a + 4.3, b + .5, 1.8, 6.5, shut); g.fillStyle = '#35507e'; rr(a, b, 4.4, 7, [2.2, 2.2, 0, 0]); g.fill(); }
          }
        }
        x += w + (gap < .16 ? 9 : -1);
      }
      if (row === 3 && !lights) { // la chiesa con la cupola maiolicata
        const X = 142, Y = -132; box(X, Y - 20, 46, 60, '#fff8e8'); box(X + 33, Y - 20, 13, 60, 'rgba(90,40,70,.14)');
        g.save(); g.beginPath(); g.moveTo(X + 3, Y - 20); g.bezierCurveTo(X + 3, Y - 52, X + 43, Y - 52, X + 43, Y - 20); g.clip();
        for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) poly([[X + j * 6 + (i % 2) * 3, Y - 48 + i * 4], [X + 3 + j * 6 + (i % 2) * 3, Y - 51 + i * 4], [X + 6 + j * 6 + (i % 2) * 3, Y - 48 + i * 4], [X + 3 + j * 6 + (i % 2) * 3, Y - 43 + i * 4]], ['#f3c833', '#2f8a5b', '#2456b8'][(i + j) % 3]);
        g.fillStyle = 'rgba(20,20,60,.18)'; g.fillRect(X + 30, Y - 55, 16, 40); g.restore();
        box(X + 20, Y - 52, 6, 8, '#fff8e8'); dot(X + 23, Y - 53, 4, '#2456b8', 3.4); line([[X + 23, Y - 57], [X + 23, Y - 64]], '#7a5a3c', 1); line([[X + 20.5, Y - 61.5], [X + 25.5, Y - 61.5]], '#7a5a3c', 1);
        box(X + 47, Y - 46, 14, 86, '#fdeec9'); box(X + 57, Y - 46, 4, 86, 'rgba(90,40,70,.16)'); g.fillStyle = '#35507e'; rr(X + 50.5, Y - 40, 7, 12, [3.5, 3.5, 0, 0]); g.fill(); poly([[X + 45, Y - 46], [X + 54, Y - 57], [X + 63, Y - 46]], '#d9704a');
      }
    }
  }
  function branch() { // ramo di limoni in primo piano
    const r = Engine.rng('ramo7');
    line([[0, 14], [40, 22], [84, 20], [128, 34]], '#6b4a2c', 5); line([[50, 21], [74, 44], [92, 62]], '#6b4a2c', 3.2); line([[14, 16], [26, 40], [30, 62]], '#6b4a2c', 3.4);
    const spots = [[8, 12], [22, 18], [34, 20], [48, 22], [62, 22], [78, 20], [92, 22], [106, 27], [122, 32], [62, 32], [74, 44], [86, 56], [92, 62], [20, 30], [27, 44], [30, 60]];
    for (let q = 0; q < 2; q++) spots.forEach(([x, y], i) => { for (let j = 0; j < 3; j++) leaf(x, y, 20 + r() * 12, r() * 6.28, q ? ['#3c9c56', '#2f8a4e', '#53ad5c'][(i + j) % 3] : ['#1f6a3c', '#26774a'][(i + j) % 2]); if (!q) return; });
    [[30, 66, 11, 1.4], [92, 72, 11.5, 1.2], [56, 40, 10, 1.7], [118, 48, 10, 1.3], [10, 34, 9.5, 1.6]].forEach(a => lemon(...a));
    spots.forEach(([x, y], i) => i % 2 || leaf(x, y, 15 + r() * 7, 1 + r() * 1.4, '#62b867'));
  }
  function build() {
    const R = Math.min(3, Math.max(2, dpr * 1.25));
    art = { t0: offs(30, 30, R * 1.4, () => tileArt(0)), t1: offs(30, 30, R * 1.4, () => tileArt(1)), town: offs(620, 290, R * .9, () => village(false)), lights: offs(620, 290, R * .9, () => village(true)), branch: offs(200, 140, R * 1.1, () => { g.translate(30, 34); branch(); }), coin: offs(20, 21, R * 1.6, () => { g.translate(10, 10); coinArt(7.5); }) };
    for (const m of ['ok', 'caro', 'finita']) art[m] = offs(26, 28, R * 1.6, () => badgeArt(m));
  }

  // ---------- persone ----------
  const SKIN = ['#f3c9a5', '#e8b088', '#c98a5e', '#8d5a3b', '#f7d6bb', '#6b4230'], HAIR = ['#2d2119', '#5b3820', '#a5683a', '#e0b25c', '#1a1a22', '#b9b4b0', '#c4512d'], TOP = ['#f2553d', '#1c3fae', '#ffffff', '#ffd42e', '#2f8a4e', '#ef8fb0', '#4fb6d8', '#ff9a4d', '#7a4fb0'], LOW = ['#22346e', '#f7f1e3', '#8a5a3c', '#3f6fb8', '#c9a26a', '#40444f'];
  const any = a => a[Math.floor(Math.random() * a.length)];
  function someone(o = {}) {
    const kid = o.kid || Math.random() < .12, el = !kid && Math.random() < .14;
    return { skin: any(SKIN), hair: el ? any(['#d9d6d2', '#b9b4b0']) : any(HAIR), style: Math.floor(Math.random() * 6), top: any(TOP), low: any(LOW), wear: any(['pants', 'shorts', 'skirt', 'dress', 'pants', 'shorts']), hat: Math.random() < (S.temp >= 30 ? .5 : .2) ? any(['straw', 'cap']) : null, shades: Math.random() < (S.temp >= 25 ? .4 : .1), stripe: Math.random() < .28, sc: (kid ? .66 : el ? .92 : .95 + Math.random() * .12), umb: any(TOP), bag: Math.random() < .2, ph: Math.random() * 6, ...o };
  }
  function person(p, x, y, dir, walk, o = {}) {
    g.save(); g.translate(x, y); dot(0, 0, 13 * p.sc, 'rgba(20,20,60,.2)', 3.4); g.scale(dir * p.sc, p.sc);
    const run = p.run ? 1.6 : 1, sw = o.still ? 0 : Math.sin(walk), bob = o.still ? Math.sin(T * 2 + p.ph) * .4 : -Math.abs(Math.cos(walk)) * 1.6 * run;
    const legc = p.wear === 'pants' ? p.low : p.skin, A = 9 * run;
    const leg = (s, dark) => { const fx = s * A, fy = o.still || s >= 0 ? 0 : 2.2 * s * run, kx = fx * .45 + 2 * Math.abs(s); line([[0, -28 + bob], [kx, -14 + bob / 2], [fx, -2.5 + fy]], dark ? css(mix(legc, '#1a1440', .2)) : legc, 6); box(fx - 3.6, -4 + fy, 9.4, 4.2, p.wear === 'pants' ? '#2a2a38' : '#ffffff', 2); };
    leg(-sw || -.22 * (o.still ? 1 : 0), true); leg(sw || .22 * (o.still ? 1 : 0), false);
    g.translate(0, bob); if (p.run) g.rotate(.12);
    const arm = (s, dark) => { const sx = 0, sy = -45, a = s * .75 * run; const ex = sx + Math.sin(a) * 10, ey = sy + Math.cos(a) * 10; const hx = ex + Math.sin(a + (p.run ? 1.4 : .35)) * 9, hy = ey + Math.cos(a + (p.run ? 1.4 : .35)) * 9; const col = dark ? css(mix(p.skin, '#1a1440', .16)) : p.skin; line([[sx, sy], [ex, ey], [hx, hy]], col, 4.4); line([[sx, sy], [lerp(sx, ex, .7), lerp(sy, ey, .7)]], dark ? css(mix(p.top, '#1a1440', .22)) : p.top, 6); };
    arm(-sw, true);
    if (p.bag) { box(-13, -38, 9, 13, '#c9844a', 2); }
    if (p.pack) box(-14, -49, 9, 17, p.pack, 3);
    if (p.wear === 'shorts' || p.wear === 'pants') box(-7.6, -33, 15.2, p.wear === 'shorts' ? 13 : 8, p.low, 3);
    if (p.wear === 'skirt' || p.wear === 'dress') poly([[-7, -34], [7, -34], [11.5, -16], [-11.5, -16]], p.wear === 'dress' ? p.top : p.low);
    box(-8.2, -51, 16.4, 21, p.top, 5.5);
    if (p.stripe) for (let i = 0; i < 3; i++) box(-8.2, -46 + i * 5, 16.4, 2, p.top === '#ffffff' ? C.cobalt : 'rgba(255,255,255,.8)');
    if (p.bib) { box(-5.5, -47, 12, 10, '#ffffff', 1); text(p.bib, .5, -41.6, 7.5, C.deep); }
    box(-8.2, -50, 5, 19, 'rgba(26,20,64,.14)', 3);
    line([[1, -52], [1.4, -56]], css(mix(p.skin, '#1a1440', .1)), 5);
    // testa
    const hx = 1.6, hy = -62.5, h = p.hair;
    if (p.style === 1) box(hx - 10, hy - 6, 13, 16, h, 6); if (p.style === 4) { line([[hx - 7, hy - 3], [hx - 13, hy + 1 + sw], [hx - 12, hy + 9]], h, 4.4); } if (p.style === 2) dot(hx - 8, hy - 7, 4.4, h);
    dot(hx, hy, 8.8, p.skin); dot(hx + 8.6, hy + 1.6, 1.8, p.skin);
    if (p.style === 5) for (let i = 0; i < 6; i++) dot(hx + 4.5 - i * 3, hy - 7 + Math.abs(i - 2) * 1.1 + (i > 3 ? 3 : 0), 4.1, h);
    else if (p.style !== 3) { g.fillStyle = h; g.beginPath(); g.arc(hx, hy, 9.3, 2.5, 5.75); g.quadraticCurveTo(hx + 1, hy - 4.6, hx - 3.4, hy - 1.4); g.closePath(); g.fill(); }
    else { g.fillStyle = h; g.beginPath(); g.arc(hx, hy, 9, .3, 2.5); g.quadraticCurveTo(hx, hy + 5, hx + 8, hy + 2.6); g.closePath(); g.fill(); }
    if (p.shades) { box(hx + 1, hy - 3, 7.8, 4.2, '#171a2e', 1.7); line([[hx + 1, hy - 1.6], [hx - 6, hy - 2.2]], '#171a2e', 1); }
    else { dot(hx + 4.8, hy - 1, 1.15, '#171a2e', 1.5); if (o.mad) line([[hx + 2.6, hy - 5], [hx + 6.6, hy - 3.4]], '#171a2e', 1.2); }
    g.strokeStyle = '#8c3a36'; g.lineWidth = 1.2; g.beginPath(); if (o.mad) g.arc(hx + 5, hy + 6.4, 2.2, 3.6, 5.6); else g.arc(hx + 4.6, hy + 2.6, 2.6, .5, 2); g.stroke();
    if (p.hat === 'straw' && !o.rain) { dot(hx, hy - 6, 14.5, '#e2b458', 2.9); g.fillStyle = '#f2cc74'; g.beginPath(); g.moveTo(hx - 8, hy - 6); g.bezierCurveTo(hx - 7.6, hy - 16, hx + 7.6, hy - 16, hx + 8, hy - 6); g.fill(); box(hx - 8, hy - 8.6, 16, 2.6, C.coral); }
    if (p.hat === 'cap') { g.fillStyle = p.capc || C.cobalt; g.beginPath(); g.arc(hx, hy - 2.6, 9.4, Math.PI, 0); g.fill(); box(hx + 4, hy - 4.6, 11, 2.6, p.capc || C.cobalt, 1.3); }
    if (p.run) box(hx - 9.2, hy - 6, 18, 2.8, '#ffffff', 1);
    if (o.glass) { line([[0, -45], [7, -37], [13, -44]], p.skin, 4.4); line([[0, -45], [5, -39]], p.top, 6); glass(14.5, -40, .95, 1); }
    else if (p.phone && o.still) { line([[0, -45], [6, -38], [12, -47]], p.skin, 4.4); box(10, -57, 6, 11, '#171a2e', 1.4); box(10.8, -56, 4.4, 9, '#9fe0ff', .6); }
    else if (o.rain) { line([[0, -45], [6, -38], [8, -50]], p.skin, 4.4); }
    else arm(sw, false);
    if (o.rain) { line([[8, -46], [6, -82]], '#3a3a48', 1.5); g.fillStyle = p.umb; g.beginPath(); g.arc(5, -79, 21, Math.PI, 0); for (let i = 0; i < 3; i++) g.quadraticCurveTo(19 - i * 14, -84, 12 - i * 14, -79); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(5, -100); g.quadraticCurveTo(-3, -92, -2, -80); g.lineTo(12, -80); g.quadraticCurveTo(12, -92, 5, -100); g.fill(); }
    g.restore();
  }
  function glass(x, y, s = 1, full = 1) { g.save(); g.translate(x, y); g.scale(s, s); poly([[-3.8, -9], [3.8, -9], [2.8, 3], [-2.8, 3]], 'rgba(255,255,255,.75)'); if (full) { poly([[-3.4, -6.4], [3.4, -6.4], [2.6, 2.3], [-2.6, 2.3]], '#ffdf4a'); dot(3.6, -9, 2.5, C.lemon); dot(3.6, -9, 1.6, '#fff3a8'); line([[-.6, -3], [-2.6, -14]], C.coral, 1.1); } g.restore(); }
  function bubble(s, x, y, a, bad) { const p = clamp(a * 7) * clamp((1.25 - a) * 6); if (p <= 0) return; g.save(); g.translate(x, y); g.scale(p, p); g.font = '700 11px Gabarito,system-ui,sans-serif'; const w = g.measureText(s).width + 13; box(-w / 2, -21, w, 18, bad ? C.deep : '#ffffff', 9); poly([[-4, -4], [4, -4], [0, 2]], bad ? C.deep : '#ffffff'); text(s, 0, -11.6, 11, bad ? '#ffffff' : C.deep, '700 {}px Gabarito,system-ui,sans-serif'); g.restore(); }

  // ---------- strati di fondo ----------
  function sky(L) {
    const hz = oy - 128 * k, gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, css(L.top)); gr.addColorStop(.62, css(L.mid)); gr.addColorStop(1, css(L.bot)); g.fillStyle = gr; g.fillRect(0, 0, VW, hz + 2);
    // sole
    const wet = S.weather === 'temporale' || S.weather === 'nuvoloso', p = clamp(tod), hot = S.weather === 'torrido' ? 1.45 : S.weather === 'caldo' ? 1.2 : 1;
    const R = 25 * hot * k, sx = ox + lerp(-128, -half * .62, p) * k, top = Math.min(-205, (reg.t + 74 - oy) / k + 30), sy = Math.max(oy + lerp(Math.max(top, -300), -122, Math.pow(p, 2.1)) * k, Math.min(reg.t + R * 1.45 + 4, oy - 150 * k)); // mai sotto il riquadro dei soldi
    if (!wet) {
      g.save(); g.translate(sx, sy); g.rotate(T * .035); g.fillStyle = css(mix('#fff6c9', '#ffb58a', L.night), .2 * (1 - L.night * .5)); for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(-R * .16, -R * 1.22); g.lineTo(-R * .62, -R * 7); g.lineTo(R * .62, -R * 7); g.lineTo(R * .16, -R * 1.22); g.fill(); } g.restore();
      dot(sx, sy, R * 1.5, css(mix('#fff3b0', '#ffc08a', L.night), .28)); dot(sx, sy, R * 1.22, css(mix('#fff3b0', '#ffb07a', L.night), .5)); dot(sx, sy, R, css(mix('#ffe04a', '#ff8a4a', L.night)));
    } else if (S.weather === 'nuvoloso') dot(sx, sy, R * 1.1, 'rgba(255,255,255,.45)');
    if (L.night > .5 && !wet) for (let i = 0; i < 26; i++) { const a = (i * 97.3) % 100 / 100, b = (i * 53.7) % 100 / 100; dot(a * VW, b * (hz - 90 * k) * .7, 1 + (i % 3) * .5, `rgba(255,255,255,${(L.night - .5) * 1.5 * (.5 + .5 * Math.sin(T * 1.5 + i))})`); }
    // nuvole
    for (let i = 0; i < L.n; i++) {
      const sp = (4 + i % 3 * 2) * (S.event === 'vento' ? 7 : 1) * k, w = VW + 260 * k, x = ((i * 0.381966 * w * 1.7 + T * sp) % w) - 130 * k, y = reg.t + (20 + (i * 47) % 120) * k + (oy - 250 * k - reg.t) * .1, s = (.65 + (i * 31 % 10) / 14) * k;
      cloud(x, y, s, css(L.cloud, .95), css(L.cloud2, .95));
    }
    if (S.risk >= .15 && !wet && !day) { // temporale possibile: una nube scura si affaccia sul mare, più grande quanto più è probabile
      const s = (.42 + S.risk * .8) * k, x = ox - half * .5 * k + Math.sin(T * .12) * 8 * k, y = hz - 24 * k; g.strokeStyle = `rgba(90,110,145,${.55})`; g.lineWidth = 1.4 * k; g.beginPath(); for (let i = 0; i < 9; i++) { const q = (T * 1.6 + i * .37) % 1, a = x + (-44 + i * 11) * s; g.moveTo(a - q * 3 * s, y + (14 + q * 26) * s); g.lineTo(a - (q * 3 + 1.500) * s, y + (22 + q * 26) * s); } g.stroke(); cloud(x, y, s, '#66788f', '#4d5e76');
    }
    // mare
    const gs = g.createLinearGradient(0, hz, 0, oy - 38 * k); gs.addColorStop(0, css(L.sea)); gs.addColorStop(1, css(L.sea2)); g.fillStyle = gs; g.fillRect(0, hz, VW, 100 * k);
    g.fillStyle = css(mix('#ffffff', L.bot, .5), .5); for (let i = 0; i < 30; i++) { const y = hz + (3 + (i * 13.7) % 78) * k, near = (y - hz) / (80 * k), x = ((i * 71.3 * k + Math.sin(T * .5 + i) * 7 * k) % (VW + 40)) - 20; g.fillRect(x, y, (7 + near * 18) * k * (.6 + .4 * Math.sin(T * 1.3 + i * 2)), Math.max(1, (.7 + near) * k)); }
    if (!wet) { g.fillStyle = css(mix('#fff2a8', '#ffb27a', L.night), .5); for (let i = 0; i < 9; i++) { const w = (22 - i * .7 + 6 * Math.sin(T * 1.6 + i * 1.9)) * k; g.fillRect(sx - w / 2, hz + (3 + i * 8) * k, w, 2 * k); } }
  }
  function cloud(x, y, s, a, b) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = b; g.beginPath(); g.ellipse(6, 9, 62, 13, 0, 0, 7); g.ellipse(-22, 0, 24, 18, 0, 0, 7); g.ellipse(14, -8, 32, 26, 0, 0, 7); g.ellipse(44, 3, 22, 15, 0, 0, 7); g.fill(); g.fillStyle = a; g.beginPath(); g.ellipse(0, 5, 58, 12, 0, 0, 7); g.ellipse(-26, -4, 22, 16, 0, 0, 7); g.ellipse(9, -13, 30, 24, 0, 0, 7); g.ellipse(39, -1, 20, 14, 0, 0, 7); g.fill(); g.restore(); }
  function sail(L) { const x = -half + ((T * 3 + half * .7) % (half * 1.1)), y = -118 + Math.sin(T) * 1; g.save(); g.translate(x, y); g.rotate(Math.sin(T * .9) * .03); poly([[-11, 0], [12, 0], [8, 5], [-8, 5]], css(mix('#ffffff', L.amb, L.a))); poly([[1, -2], [1, -27], [14, -3]], css(mix('#ffffff', L.bot, .15))); poly([[-1, -2], [-1, -23], [-10, -3]], css(mix(C.coral, L.amb, L.a))); g.restore(); }

  // ---------- terrazza ----------
  function terrace() {
    const n = Math.ceil(half / 30) + 1;
    box(-half - 5, -50, half * 2 + 10, 50, '#f4f1ee'); for (let i = -n; i < n; i++) g.drawImage(art.t0, i * 30, -39, 30, 30);
    box(-half - 5, -9, half * 2 + 10, 9, '#d9d3dc'); box(-half - 5, -53, half * 2 + 10, 7, '#ffffff'); box(-half - 5, -46, half * 2 + 10, 5, 'rgba(26,20,64,.2)');
    const bot = (VH - oy) / k + 4; box(-half - 5, 0, half * 2 + 10, bot, '#f0dfc6'); box(-half - 5, 0, half * 2 + 10, 5, 'rgba(26,20,64,.16)');
    const ys = [0, 11, 26, 47, 78, 124, 190, 290, 420], vx = (x, y) => x * (1 + y / 62);
    for (let r = 0; r < ys.length - 1 && ys[r] < bot; r++) {
      const a = ys[r], b = ys[r + 1]; for (let i = -Math.ceil(half / 34) - 1; i <= Math.ceil(half / 34) + 1; i++) { const m = i * 34, c = (a + b) / 2; if ((i + r) % 2) { poly([[vx(m, a), a], [vx(m + 34, a), a], [vx(m + 34, b), b], [vx(m, b), b]], 'rgba(255,252,244,.62)'); } if (Math.abs(vx(m, c)) < half + 20) poly([[vx(m, b) - vx(4.6, b), b], [vx(m, b), b - (b - a) * .26], [vx(m, b) + vx(4.6, b), b], [vx(m, b), b + (b - a) * .3]], C.cobalt); }
    }
    if (wetness > .02) { for (let i = 0; i < 5; i++) dot(-150 + i * 78, 26 + (i * 17) % 34, 34 * wetness, `rgba(140,175,205,${.5 * wetness})`, 5 * wetness); }
    pot(-half + 26, 6, 1); pot(half - 20, 6, .85);
  }
  function pot(x, y, s) { if (half < 175 && x > 0) return; g.save(); g.translate(x, y); g.scale(s, s); dot(0, 0, 17, 'rgba(20,20,60,.2)', 4); line([[0, -26], [1, -66]], '#7a5533', 4.4); const sw = Math.sin(T * .9 + x) * 1.4; for (const [a, b, r] of [[-11, -76, 15], [12, -78, 16], [0, -92, 17], [0, -72, 14]]) dot(a + sw, b, r, '#2b7d47'); for (const [a, b, r] of [[-13, -81, 9], [8, -85, 10], [-2, -99, 10]]) dot(a + sw, b, r, '#4ba65a'); for (const [a, b] of [[-15, -69], [13, -70], [3, -83], [-6, -95], [16, -86], [0, -66]]) lemon(a + sw, b, 4.3, 1.3); poly([[-14, -28], [14, -28], [10, 0], [-10, 0]], '#d1683f'); poly([[4, -28], [14, -28], [10, 0], [4, 0]], 'rgba(80,20,40,.2)'); box(-16, -31, 32, 7, '#e07a4e', 2); g.restore(); }
  function posters() {
    const off = S.event === 'vento' && day;
    for (let i = 0; i < S.signs; i++) {
      const side = i % 2 ? 1 : -1, n = Math.floor(i / 2), step = Math.min(27, (half - 112) / 4.4); let x = side * (108 + n * step), y = -31, a = ((i * 37) % 11 - 5) * .014;
      if (off) { const q = clamp((day.t - i * .35) / 1.8); x += q * q * 420; y -= Math.sin(q * 3) * 90; a += q * 9; if (q >= 1) continue; }
      if (x + 14 < -half || x - 14 > half) continue;
      g.save(); g.translate(x, y); g.rotate(a); box(-10.5, -14.5, 23, 31, 'rgba(26,20,64,.25)', 1); box(-11.5, -16, 23, 31, i % 3 ? '#ffffff' : C.lemon, 1); lemon(0, -6, 5.4, -.5, i % 3 ? 0 : .12); box(-8, 3.4, 16, 2.4, C.deep); box(-5.5, 8, 11, 2, C.coral); dot(0, -14, 1.2, C.coral); g.restore();
    }
  }

  // ---------- chiosco ----------
  function kiosk() {
    dot(4, 3, 104, 'rgba(20,20,60,.22)', 8);
    const inr = g.createLinearGradient(0, -124, 0, -50); inr.addColorStop(0, '#12235f'); inr.addColorStop(1, '#2450b4'); g.fillStyle = inr; g.fillRect(-78, -126, 156, 78);
    box(-74, -96, 148, 3, '#0f1d52'); for (let i = 0; i < 9; i++) { const x = -66 + i * 9; box(x, -111, 5.6, 15, ['#ffd42e', '#f2553d', '#7fd0e6', '#ffffff'][i % 4], 2); box(x + 1.5, -115, 2.6, 5, '#ffffff'); } for (let i = 0; i < 5; i++) lemon(34 + i * 8.5, -101 - (i % 2) * 1.4, 4.6, -.4 + i * .3);
    keeper();
    box(-82, -126, 6, 80, '#ffffff'); box(76, -126, 6, 80, '#e4e2ee');
    // bancone
    box(-80, -50, 160, 50, '#ffffff'); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) g.drawImage((i + r) % 2 ? art.t1 : art.t0, -80 + i * 26.67, -50 + r * 25, 26.67, 25);
    box(56, -50, 24, 50, 'rgba(26,20,64,.12)'); box(-80, -50, 160, 6, 'rgba(26,20,64,.2)');
    box(-88, -58, 176, 9, '#ffffff', 3); box(-88, -52, 176, 3, '#cfd2e4', 1.5);
    // prezzo
    const pr = euro(S.price) + ' €'; box(-37, -39, 76, 31, 'rgba(20,20,60,.25)', 7); box(-38, -41, 76, 31, C.lemon, 7); g.strokeStyle = C.deep; g.lineWidth = 1.6; rr(-35.4, -38.4, 70.8, 25.8, 5); g.stroke(); text(pr, 0, -24.6, pr.length > 6 ? 17 : 19.5, C.deep);
    counter();
    awning(); plaque();
  }
  function keeper() {
    const x = 6, bounce = Math.sin(T * 2.2) * .8 - pour * 2, sk = '#eab38b'; g.save(); g.translate(x, -58 + bounce);
    box(-13, -27, 26, 34, '#ffffff', 8); for (let i = 0; i < 4; i++) box(-13, -23 + i * 6, 26, 2.4, C.cobalt); poly([[-8, -20], [8, -20], [10, 8], [-10, 8]], C.lemon); line([[-7, -20], [-6, -27]], C.lemon, 2.4); line([[7, -20], [6, -27]], C.lemon, 2.4); lemon(0, -8, 4, -.5, .2);
    const up = pour * 14; line([[-12, -21], [-22, -12 - up * .3], [-27, -4 - up]], '#ffffff', 6); line([[-19, -14 - up * .2], [-28, -5 - up]], sk, 4.6); const wave = S.idle && !day ? Math.max(0, Math.sin(T * .5)) > .86 : false; line([[12, -21], [21, wave ? -26 : -12], [wave ? 27 + Math.sin(T * 9) * 3 : 24, wave ? -38 : -1]], sk, 4.6); line([[12, -21], [17, wave ? -24 : -16]], '#ffffff', 6);
    box(-3, -33, 6, 8, '#d99c74'); g.fillStyle = '#4a2a1b'; g.beginPath(); g.arc(0, -41, 11.6, 0, 7); g.fill(); dot(0, -39.5, 10.4, sk, 10.6); const bl = Math.sin(T * 1.1) > .985 ? .2 : 1.7; dot(-3.6, -40, 1.3, '#1d1a2e', bl); dot(3.6, -40, 1.3, '#1d1a2e', bl); dot(-6.4, -36, 2, 'rgba(242,85,61,.32)', 1.4); dot(6.4, -36, 2, 'rgba(242,85,61,.32)', 1.4);
    g.strokeStyle = '#8c3a36'; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); if (sad > 0) g.arc(0, -31.4, 3.4, 3.7, 5.7); else g.arc(0, -37, 4, .35, 2.8); g.stroke();
    dot(0, -47.5, 20, '#dcae50', 4); g.fillStyle = '#f2cc74'; g.beginPath(); g.moveTo(-11, -48); g.bezierCurveTo(-10, -62, 10, -62, 11, -48); g.fill(); box(-11, -51.6, 22, 3.6, C.coral); leaf(8, -51, 8, -.9, C.leaf); lemon(8, -50, 3.2); g.restore();
  }
  function counter() {
    const f = clamp(S.stock / Math.max(1, S.stockMax)), n = Math.min(9, S.stock), y = -58;
    // boccione
    g.save(); g.translate(-60, y); box(-13, -4, 26, 4, '#c98a4e', 1); box(-12, -40, 24, 36, 'rgba(255,255,255,.55)', 5); g.save(); rr(-11, -39, 22, 34, 4); g.clip(); const lv = 34 * f; g.fillStyle = '#ffe25c'; g.beginPath(); g.moveTo(-12, -5); g.lineTo(-12, -5 - lv + Math.sin(T * 3) * .7); g.quadraticCurveTo(0, -5 - lv - Math.sin(T * 3) * 1.4, 12, -5 - lv + Math.sin(T * 3 + 1) * .7); g.lineTo(12, -5); g.fill(); if (f > .15) { dot(-4, -5 - lv * .5, 4, '#fff3a8'); dot(-4, -5 - lv * .5, 2.8, C.lemon); if (f > .4) { dot(5, -5 - lv * .8, 4, '#fff3a8'); dot(5, -5 - lv * .8, 2.8, C.lemon); } } g.restore(); box(-9, -37, 3, 28, 'rgba(255,255,255,.6)', 1.5); box(-13, -44, 26, 5, C.coral, 2); dot(0, -45.5, 3, C.coral); box(10, -11, 7, 3, '#8a93ad', 1); g.restore();
    for (let i = 0; i < n; i++) glass(-37 + (i % 5) * 9.4 - (i > 4 ? -4.5 : 0), y - 3 + (i > 4 ? 1.5 : -1.5), .95);
    // cassetta di limoni
    const extra = S.event === 'limoni' ? 1 : 0; g.save(); g.translate(56, y); for (const [a, b] of [[-11, -13], [-1, -15], [9, -13], [-6, -18], [5, -19]]) lemon(a, b, 5.4, a * .2); if (extra) for (const [a, b] of [[-10, -23], [0, -26], [9, -23], [0, -32]]) lemon(a, b, 5.4, a * .3); box(-18, -11, 36, 11, '#c98a4e', 1); box(-18, -7, 36, 1.6, '#a86c38'); box(-18, -3, 36, 1.4, '#a86c38'); if (S.event === 'zucchero') { box(-14, -30, 20, 19, '#ffffff', 5); text('€', -4, -20, 13, C.coral); } g.restore();
    if (S.up.includes('spremitore')) { g.save(); g.translate(29, y); box(-8, -5, 16, 5, '#9aa4bf', 2); box(-3, -24, 6, 20, '#c5cddf', 2); line([[2, -23], [13, -33 + pour * 9]], '#7d87a5', 2.6); dot(13, -33 + pour * 9, 2.6, C.coral); poly([[-9, -20], [9, -20], [5, -12], [-5, -12]], '#e8ecf6'); lemon(0, -22, 4.6, 0); g.restore(); }
    if (S.up.includes('radio')) { g.save(); g.translate(76, y); box(-9, -15, 20, 15, C.coral, 3); dot(-2.5, -7.5, 4.4, '#ffe9d8'); dot(-2.5, -7.5, 2, '#7a2a20'); box(4, -12, 5, 3, '#ffe9d8', 1); line([[7, -15], [12, -28]], '#9aa4bf', 1.2); g.restore(); for (let i = 0; i < 3; i++) { const q = (T * .4 + i / 3) % 1; g.globalAlpha = Math.sin(q * 3.14); text(i % 2 ? '♪' : '♫', 84 + Math.sin(q * 6 + i) * 6, y - 22 - q * 38, 12, '#ffffff'); g.globalAlpha = 1; } }
  }
  function awning() {
    const n = 9, xt = i => -80 + i * 160 / n, xb = i => -96 + i * 192 / n, w = S.event === 'vento' ? Math.sin(T * 9) * 2.4 : Math.sin(T * 1.4) * .5;
    box(-78, -122, 156, 12, 'rgba(10,14,50,.35)');
    for (let i = 0; i < n; i++) { const c = i % 2 ? '#ffffff' : C.lemon, y = -124 + Math.sin(i * 1.3 + T * (S.event === 'vento' ? 12 : 1.6)) * (S.event === 'vento' ? 1.8 : .5) + w * .3; g.fillStyle = c; g.beginPath(); g.moveTo(xt(i), -158); g.lineTo(xt(i + 1) + .4, -158); g.quadraticCurveTo(lerp(xt(i + 1), xb(i + 1), .75), -146, xb(i + 1) + .4, y); g.arc((xb(i) + xb(i + 1)) / 2, y, 192 / n / 2 + .2, 0, Math.PI); g.quadraticCurveTo(lerp(xt(i), xb(i), .75), -146, xt(i), -158); g.fill(); g.fillStyle = i % 2 ? 'rgba(28,63,174,.12)' : 'rgba(214,130,0,.25)'; g.beginPath(); g.arc((xb(i) + xb(i + 1)) / 2, y, 192 / n / 2 + .2, 0, Math.PI); g.fill(); }
    box(-82, -161, 164, 5, '#ffffff', 2.5);
  }
  function plaque() {
    const neon = S.up.includes('insegna') && !S.bad.includes('insegna'), q = neon ? .75 + .25 * Math.sin(T * 5) * (Math.sin(T * .7) > .9 ? 1 : .2) : 0;
    line([[-52, -160], [-52, -170]], '#e4e2ee', 4); line([[52, -160], [52, -170]], '#e4e2ee', 4);
    if (neon) for (let i = 3; i > 0; i--) { g.fillStyle = `rgba(255,224,110,${.11 * q})`; rr(-74 - i * 5, -206 - i * 5, 148 + i * 10, 42 + i * 10, 24 + i * 5); g.fill(); }
    box(-73, -203, 148, 42, 'rgba(20,20,60,.25)', 21); box(-74, -206, 148, 42, C.lemon, 21); box(-70, -202, 140, 34, C.cobalt, 17); if (neon) { g.strokeStyle = `rgba(255,244,190,${q})`; g.lineWidth = 2; rr(-66.5, -198.5, 133, 27, 13.5); g.stroke(); for (let i = 0; i < 12; i++) dot(-62 + i * 11.3, -204, 1.7, (i + Math.floor(T * 3)) % 2 ? '#fff6c9' : '#ff9d5c'); }
    text('Limonata', 0, -184.500, 24, neon ? '#fff8d8' : '#ffffff', DISPLAY); lemon(63, -206, 9, -.6); leaf(63, -213, 12, -1.1, C.leaf);
  }
  // attrezzo rotto: cerotto e una nuvoletta di fumo
  const SPOT = { ombrellone: [-126, -112], spremitore: [29, -78], ghiaccio: [-90, -14], radio: [78, -74], frigo: [103, -40], insegna: [-58, -186], tenda: [-91, -84], carretto: [0, 0] };
  function broken() {
    for (const k of S.bad) { const [x, y] = k === 'carretto' ? [cartX(), -34] : SPOT[k] || [0, 0]; for (let i = 0; i < 3; i++) { const q = (T * .45 + i / 3) % 1; dot(x + Math.sin(q * 5 + i) * 5, y - 10 - q * 30, 4 + q * 6, `rgba(70,75,95,${.4 * (1 - q)})`); } dot(x, y, 9.5, '#ffffff'); dot(x, y, 7.800, '#e5432f'); line([[x - 3, y - 3], [x + 3, y + 3]], '#ffffff', 2.400); line([[x + 3, y - 3], [x - 3, y + 3]], '#ffffff', 2.400); }
  }
  const cartX = () => ['concorrente', 'lavori', 'vigile', 'bar'].includes(S.event) ? -Math.min(half - 34, 158) : Math.min(half - 34, 160);
  function table(x, y, c) { g.save(); g.translate(x, y); dot(0, 1, 26, 'rgba(20,20,60,.16)', 4); line([[0, 0], [0, -78]], '#f4f1ee', 2.400); g.fillStyle = c; g.beginPath(); g.moveTo(-27, -70); g.quadraticCurveTo(0, -98, 27, -70); g.quadraticCurveTo(18, -75, 9, -70); g.quadraticCurveTo(0, -75, -9, -70); g.quadraticCurveTo(-18, -75, -27, -70); g.fill(); dot(0, -24, 15, '#ffffff', 3.600); glass(-5, -27, .8, 1); glass(5, -26, .8, 1); line([[-20, 0], [-20, -13], [-11, -13], [-11, 0]], '#1c3fae', 2); line([[20, 0], [20, -13], [11, -13], [11, 0]], '#1c3fae', 2); g.restore(); }
  function gear(front) { // gli acquisti della Maratona e dell'Estate
    const U = k => S.up.includes(k) && ['menta', 'marchio', 'cassaforte', 'cassetta', 'contratto'].includes(k) === front;
    if (U('terrazza')) { table(-Math.min(half - 30, 172), 16, C.coral); if (half > 200) table(Math.min(half - 30, 214), 16, '#2f8a4e'); }
    if (U('tenda')) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(s < 0 ? -97 + i * 5 : 82 + i * 5, -122, 5, 72 + Math.sin(T * 2 + i) * 1.5, i % 2 ? '#ffffff' : C.cobalt, 1);
    if (U('menta')) for (const x of [-64, 64]) { line([[x, -122], [x, -112]], '#ffffff', 1); for (let i = 0; i < 6; i++) leaf(x, -108, 10, i * 1.050 + Math.sin(T + i) * .06, i % 2 ? '#4ba65a' : '#2f8a4e'); poly([[x - 7, -108], [x + 7, -108], [x + 5, -98], [x - 5, -98]], '#e07a4e'); }
    if (U('marchio')) for (let i = 0; i < 3; i++) { const x = 38 + i * 7; box(x - 2.600, -72, 5.200, 14, '#cfe6f7', 2); box(x - 2.600, -67, 5.200, 6, C.lemon); box(x - 1.300, -76, 2.600, 5, C.coral, 1); }
    if (U('carretto')) { const x = cartX(); g.save(); g.translate(x, 6); dot(0, 1, 30, 'rgba(20,20,60,.18)', 4.500); line([[-20, -36], [-20, -72]], '#ffffff', 2.400); line([[20, -36], [20, -72]], '#ffffff', 2.400); for (let i = 0; i < 6; i++) box(-27 + i * 9, -82, 9, 13, i % 2 ? '#ffffff' : C.coral, 2); box(-25, -36, 50, 26, C.lemon, 3); box(-25, -36, 50, 5, '#ffffff', 2); lemon(0, -20, 7); for (const a of [-14, 14]) { dot(a, -7, 8, C.deep); dot(a, -7, 4.500, '#ffffff'); dot(a, -7, 2, C.deep); } for (let i = 0; i < 3; i++) glass(-12 + i * 10, -39, .85, 1); g.restore(); }
    if (U('pressa')) { g.save(); g.translate(-122, 10); box(-14, -44, 28, 6, '#7d87a5', 2); box(-12, -38, 4, 34, '#aab4cb'); box(8, -38, 4, 34, '#aab4cb'); const q = Math.abs(Math.sin(T * 1.600)) * 9; box(-2.500, -38, 5, 9 + q, '#c5cddf'); box(-9, -30 + q, 18, 5, C.cobalt, 1); lemon(0, -14, 5, 0); box(-15, -8, 30, 9, '#7d87a5', 2); g.restore(); }
    if (U('cassaforte')) { g.save(); g.translate(62, 9); box(-12, -22, 24, 21, '#6a7693', 2); box(-9, -19, 18, 15, '#aab4cb', 1); dot(0, -11.500, 4.500, '#6a7693'); line([[0, -15], [0, -8]], C.lemon, 1.300); line([[-3.500, -11.500], [3.500, -11.500]], C.lemon, 1.300); g.restore(); }
    if (U('cassetta')) { g.save(); g.translate(-56, 9); line([[-5, -13], [-5, -18], [5, -18], [5, -13]], C.deep, 1.800); box(-13, -13, 26, 13, '#e5432f', 2); box(-13, -9, 26, 2, '#a52714'); box(-3, -10, 6, 4, C.lemon); g.restore(); }
    if (U('contratto')) { g.save(); g.translate(-79, -88); g.rotate(-.06); box(-8, -11, 16, 21, '#ffffff', 1); for (let i = 0; i < 3; i++) box(-5.500, -7 + i * 4, 11, 1.300, '#8f9bbb'); dot(4, 6, 2.200, C.coral); g.restore(); }
  }
  function extras() { // bottega e imprevisti accanto al chiosco
    gear(false);
    if (S.up.includes('ombrellone')) { const x = -126; line([[x, 4], [x, -128]], '#f4f1ee', 3.4); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffffff' : C.coral; g.beginPath(); g.moveTo(x, -142); g.quadraticCurveTo(x - 46 + i * 15.3, -134, x - 46 + i * 15.33, -106); g.quadraticCurveTo(x - 38 + i * 15.33, -112, x - 46 + (i + 1) * 15.33, -106); g.quadraticCurveTo(x - 46 + (i + 1) * 15.3, -134, x, -142); g.fill(); } dot(x, -143, 2.6, C.lemon); }
    if (S.up.includes('frigo')) { box(88, -66, 34, 69, 'rgba(20,20,60,.18)', 5); box(86, -70, 34, 72, '#e5432f', 6); box(110, -70, 10, 72, 'rgba(60,0,30,.18)', 5); box(90, -64, 22, 42, '#bfe8f5', 3); for (let i = 0; i < 6; i++) box(92 + (i % 3) * 6.6, -61 + Math.floor(i / 3) * 20, 5, 15, i % 2 ? '#ffe25c' : '#ffd42e', 1.6); box(90, -44, 22, 1.4, '#ffffff'); box(90, -16, 22, 10, '#ffffff', 2); text('fresca', 101, -10.6, 6.5, '#e5432f'); }
    if (S.up.includes('ghiaccio')) { const x = -90; g.save(); g.translate(x, 12); box(-17, -22, 34, 22, '#4fb6d8', 4); box(-17, -22, 34, 7, '#e9fbff', 3); for (let i = 0; i < 4; i++) { g.save(); g.translate(-11 + i * 7.4, -24 - (i % 2) * 3); g.rotate(i); box(-3.4, -3.4, 6.8, 6.8, 'rgba(225,248,255,.95)', 1.4); g.restore(); } text('ghiaccio', 0, -8, 7.4, '#ffffff'); g.restore(); }
    const e = S.event;
    if (e === 'concorrente') { const x = Math.min(half - 26, 158); g.save(); g.translate(x, 2); g.scale(.82, .82); box(-24, -36, 48, 36, '#b9484a'); box(-24, -36, 48, 5, '#ffffff'); person({ skin: '#e8b088', hair: '#1a1a22', style: 3, top: '#40444f', low: '#22346e', wear: 'pants', hat: 'cap', capc: '#b9484a', sc: .9, ph: 1 }, 0, -8, -1, 0, { still: true }); box(-24, -30, 48, 30, '#b9484a'); for (let i = 0; i < 4; i++) box(-24 + i * 12, -104, 12, 15, i % 2 ? '#ffffff' : '#7b8799', 1); line([[-22, -90], [-22, -30]], '#dcdce6', 2.4); line([[22, -90], [22, -30]], '#dcdce6', 2.4); text('0,50 €', 0, -15, 13, '#ffffff'); g.restore(); }
    if (e === 'lavori') for (const x of [-half + 58, -half + 86, half - 62]) { g.save(); g.translate(x, 36); poly([[-9, 0], [9, 0], [3, -25], [-3, -25]], '#ff7a2e'); poly([[-6.6, -8], [6.6, -8], [4.8, -15], [-4.8, -15]], '#ffffff'); box(-12, -2, 24, 4, '#d65a16', 1); g.restore(); }
    if (e === 'lavori') { const x = Math.min(half - 30, 150); g.save(); g.translate(x, 8); line([[-20, 0], [-20, -40]], '#6a7086', 3); line([[20, 0], [20, -40]], '#6a7086', 3); box(-28, -42, 56, 14, '#ffffff', 2); for (let i = 0; i < 4; i++) poly([[-26 + i * 14, -28], [-19 + i * 14, -28], [-13 + i * 14, -42], [-20 + i * 14, -42]], C.coral); g.restore(); }
    if (e === 'vigile') { const x = Math.min(half - 30, 140); person({ skin: '#e8b088', hair: '#2d2119', style: 3, top: '#ffffff', low: '#1d2a55', wear: 'pants', hat: 'cap', capc: '#1d2a55', sc: 1.08, ph: 2 }, x, 16, -1, 0, { still: true, mad: true }); if (Math.sin(T * .8) > .2) bubble('Permesso?', x, -64, .5, true); }
    if (e === 'mercatino') for (let i = 0; i < 4; i++) { const x = [-172, -238, 170, 236][i]; if (Math.abs(x) > half + 24) continue; const c = ['#2f8a4e', '#7a4fb0', '#f2553d', '#4fb6d8'][i]; g.save(); g.translate(x, 0); box(-24, -34, 48, 34, '#c98a4e'); for (let j = 0; j < 6; j++) dot(-19 + j * 7.6, -36, 4.2, ['#f2553d', '#ff9a4d', '#2f8a4e'][j % 3]); for (let j = 0; j < 5; j++) box(-28 + j * 11.2, -84, 11.2, 17, j % 2 ? '#ffffff' : c, 2); line([[-24, -70], [-24, 0]], '#ffffff', 2); line([[24, -70], [24, 0]], '#ffffff', 2); g.restore(); }
    if (e === 'festa' || e === 'concerto') { const cols = [C.coral, C.lemon, '#4fb6d8', '#ffffff', '#ef8fb0']; for (let r = 0; r < 2; r++) { const y0 = -226 - r * 34; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 40; i++) { const x = -half + i * half / 20, y = y0 + Math.abs(Math.sin(i / 40 * Math.PI * 3)) * 22; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); for (let i = 0; i < 26; i++) { const u = (i + .5) / 26, x = -half + u * half * 2, y = y0 + Math.abs(Math.sin(u * Math.PI * 3)) * 22; if (e === 'festa') poly([[x - 5, y], [x + 5, y], [x + Math.sin(T * 3 + i) * 1.6, y + 11]], cols[(i + r) % 5]); else { dot(x, y + 3, 6, 'rgba(255,220,120,.25)'); dot(x, y + 3, 2.8, cols[(i + r + Math.floor(T * 2)) % 5]); } } } }
    if (e === 'concerto') { const x = -half + 40; g.save(); g.translate(Math.max(-172, x), 0); box(-30, -10, 60, 10, '#2b2350'); box(-26, -62, 14, 52, '#1c1838', 2); box(12, -62, 14, 52, '#1c1838', 2); for (const a of [-19, 19]) { dot(a, -48, 5, '#4a4478'); dot(a, -28, 6 + Math.sin(T * 14) * .7, '#4a4478'); } person({ skin: '#c98a5e', hair: '#c4512d', style: 5, top: C.lemon, low: '#22346e', wear: 'pants', sc: .8, ph: 0 }, 0, -10 - Math.abs(Math.sin(T * 7)) * 5, 1, 0, { still: true }); line([[8, -60], [8, -10]], '#dcdce6', 1.6); dot(8, -62, 2.4, '#1c1838'); g.restore(); for (let i = 0; i < 5; i++) { const q = (T * .35 + i / 5) % 1; g.globalAlpha = Math.sin(q * 3.14); text(i % 2 ? '♪' : '♫', Math.max(-172, x) + Math.sin(i * 4 + q * 5) * 28, -70 - q * 70, 17, '#ffffff'); g.globalAlpha = 1; } }
    if (e === 'vespe') for (let i = 0; i < 9; i++) { const a = T * 2.3 + i * 1.9, x = Math.sin(a) * (60 + i * 11), y = -84 + Math.cos(a * 1.37 + i) * 40; dot(x, y, 3.4, C.lemon, 2.4); box(x - 1, y - 2.2, 1.6, 4.4, '#2b2118'); dot(x, y - 3, 2.6, 'rgba(255,255,255,.75)', 1.7); }
    if (e === 'bar') { const x = Math.min(half - 32, 150); g.save(); g.translate(x, 2); box(-27, -88, 54, 88, '#e9d9c4', 2); box(-22, -66, 44, 66, '#8892a8'); for (let i = 0; i < 9; i++) box(-22, -64 + i * 7.2, 44, 1.6, '#6e7890'); box(-27, -88, 54, 16, '#7b3f2a', 2); text('Bar', 0, -79.6, 13, '#ffe9c9', DISPLAY); g.rotate(-.08); box(-20, -46, 40, 17, '#ffffff', 2); text('Ferie', 0, -37, 11, C.coral); g.restore(); }
  }
  function seagull(x, y, s, flap, loot) { g.save(); g.translate(x, y); g.scale(s, Math.abs(s)); const w = Math.sin(flap) * 12; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, 12, 5, 0, 0, 7); g.fill(); poly([[-10, 0], [-20, -3], [-19, 4]], '#ffffff'); dot(12, -3, 4.6, '#ffffff'); poly([[15.5, -4], [23, -1.6], [15.5, .4]], '#ff9a2e'); dot(13.6, -4, 1, '#171a2e'); g.fillStyle = '#c3cbdc'; g.beginPath(); g.moveTo(4, -2); g.quadraticCurveTo(-4, -14 - w, -22, -12 - w * 1.5); g.quadraticCurveTo(-10, -4, -8, 1); g.fill(); poly([[-22, -12 - w * 1.5], [-14, -11 - w * 1.2], [-14, -8 - w]], '#3a4058'); if (loot) glass(22, 9, 1.1); g.restore(); }
  function kitty() {
    const x = cat.x = Math.min(half - 30, 132), y = cat.y = 40, aw = cat.awake > 0; g.save(); g.translate(x, y); dot(0, 1, 23, 'rgba(20,20,60,.2)', 5); const br = Math.sin(T * 1.7) * .5, B = '#23253a';
    g.strokeStyle = B; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(17, -5); const f = Math.sin(T * (aw ? 5 : 1.1)) * (aw ? 8 : 3); g.quadraticCurveTo(31, -4, aw ? 28 + f * .3 : 19, aw ? -24 + f : 1.5); g.stroke();
    dot(2, -9 - br * .5, 19, B, 10.5 + br); dot(-6, -5, 8, '#ffffff', 5); const hy = aw ? -23 : -11, hx = -15; dot(hx, hy, 9.6, B, 8.8); poly([[hx - 9, hy - 4], [hx - 8.4, hy - 15], [hx - 1, hy - 8]], B); poly([[hx + 9, hy - 4], [hx + 8.4, hy - 15], [hx + 1, hy - 8]], B); dot(hx, hy + 3.6, 5, '#ffffff', 3.8); dot(hx, hy + 1.6, 1.3, '#ef8fb0');
    if (aw) { dot(hx - 3.8, hy - 1.6, 2.4, C.lemon); dot(hx + 3.8, hy - 1.6, 2.4, C.lemon); dot(hx - 3.8, hy - 1.6, .9, '#111', 2); dot(hx + 3.8, hy - 1.6, .9, '#111', 2); } else { g.strokeStyle = '#cfd2e4'; g.lineWidth = 1.1; for (const s of [-1, 1]) { g.beginPath(); g.arc(hx + s * 4, hy - 2, 2, .4, 2.7); g.stroke(); } const q = (T * .28) % 1; g.globalAlpha = Math.sin(q * 3.14) * .9; text('z', hx - 6 - q * 9, hy - 14 - q * 18, 8 + q * 6, C.cobalt); g.globalAlpha = 1; }
    if (aw && cat.awake > 1.2) { const q = 1 - (cat.awake - 1.2) / 1.8; g.globalAlpha = 1 - q; text('♥', hx, hy - 20 - q * 20, 16, C.coral); g.globalAlpha = 1; } g.restore();
  }
  function weatherFx(dt) {
    const wetT = S.weather === 'temporale' ? 1 : 0; wetness = lerp(wetness, wetT, Math.min(1, dt * 1.4));
    if (wetness > .05) { g.strokeStyle = `rgba(215,232,248,${.55 * wetness})`; g.lineWidth = 1.3; g.beginPath(); const n = Math.round(VW * VH / 6500), sl = S.event === 'vento' ? .7 : .22; for (let i = 0; i < n; i++) { const sp = 720 + (i % 5) * 130, y = ((i * 137.5 + T * sp) % (VH + 40)) - 20, x = ((i * 91.7 - y * sl) % (VW + 60) + VW + 60) % (VW + 60) - 30; g.moveTo(x, y); g.lineTo(x - 13 * sl, y + 13); } g.stroke(); if (!reduced && Math.random() < dt * .1) { flash = 1; hooks.thunder && hooks.thunder(); } }
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * .4})`; g.fillRect(0, 0, VW, VH); flash -= dt * 4; }
    if (S.event === 'vento') { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { const x = ((T * 520 + i * 311) % (VW + 300)) - 200, y = reg.t + 60 + (i * 83) % Math.max(80, oy - reg.t - 60); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 50, y - 13, x + 90, y + 11, x + 150, y - 3); g.stroke(); } }
    if (S.event === 'festa' && (day || S.idle)) for (let i = 0; i < 44; i++) { const y = ((i * 61 + T * (42 + i % 5 * 11)) % (oy + 40 * k)), x = (i * 97.3 + Math.sin(T * 1.6 + i) * 22) % VW; g.save(); g.translate(x, y); g.rotate(T * 3 + i); box(-3, -2, 6, 4, [C.coral, C.lemon, '#4fb6d8', '#ffffff', '#ef8fb0'][i % 5]); g.restore(); }
    if (S.weather === 'torrido' && wx.night < .5) { g.fillStyle = 'rgba(255,236,170,.1)'; for (let i = 0; i < 4; i++) { const y = oy - (20 + i * 15) * k; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= VW; x += 24) g.lineTo(x, y + Math.sin(x * .03 + T * 3 + i) * 3); g.lineTo(VW, y + 8 * k); g.lineTo(0, y + 8 * k); g.fill(); } }
  }

  // ---------- apertura: alba, una moneta da due euro, e il chiosco spunta da lì ----------
  const POP = 2.05;
  function bigCoin(x, y, r, spin) { g.save(); g.translate(x, y); g.scale(Math.max(.12, Math.abs(spin)), 1); dot(1.500, 1.500, r, '#8b93a8'); dot(0, 0, r, '#dfe4ee'); dot(0, 0, r * .72, '#e3ab1c'); dot(0, -.500, r * .66, '#ffcf3a'); if (Math.abs(spin) > .35) text('2€', 0, r * .06, r * .72, '#8a5f00'); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-r * .4, -r * .5, r * .3, r * .12, -.7, 0, 7); g.fill(); g.restore(); }
  function opening(front) {
    const t = S.intro; if (t === null) return; const F = -5, land = 1.2;
    if (!front) { if (t > land && t < land + 1) { const q = t - land; g.strokeStyle = `rgba(255,236,150,${.8 * (1 - q)})`; g.lineWidth = 3 * (1 - q); g.beginPath(); g.ellipse(0, 4, 20 + q * 95, 4 + q * 17, 0, 0, 7); g.stroke(); } return; }
    if (t > .35 && t < POP + .1) {
      let y = F - 12, sp = 1; if (t < land) { const q = (t - .35) / (land - .35); y = F - 12 - 430 * (1 - q * q); sp = Math.cos(t * 17); } else if (t < land + .5) { const q = (t - land) / .5; y -= Math.sin(q * Math.PI) * 74; sp = Math.cos(t * 17); } else if (t < land + .78) { const q = (t - land - .5) / .28; y -= Math.sin(q * Math.PI) * 24; sp = Math.cos(t * 13); }
      dot(0, 4, clamp(16 + (y + 17) * .03, 4, 16), 'rgba(20,20,60,.25)', 3.500); if (t < land) { g.globalAlpha = .22; for (let i = 1; i < 5; i++) bigCoin(0, y - i * 15, 15 - i * 2, sp); g.globalAlpha = 1; } bigCoin(0, y, 16, sp);
    }
    if (t > POP && t < POP + 1.5) for (let i = 0; i < 16; i++) { const q = t - POP, a = -Math.PI * (.1 + .8 * i / 15), v = 190 + (i * 53) % 110, x = Math.cos(a) * v * q, y = -70 + Math.sin(a) * v * q + 250 * q * q; g.globalAlpha = clamp((1.5 - q) * 3); i % 3 ? lemon(x, y, 5.500 + i % 3, q * 7 + i) : leaf(x, y, 15, q * 6 + i, '#3c9c56'); g.globalAlpha = 1; }
  }
  const built = () => { if (S.intro === null) return 1; const b = clamp((S.intro - POP) / .95); return b <= 0 ? 0 : b >= 1 ? 1 : 1 - Math.pow(2, -8 * b) * Math.cos(b * 11); };
  function intro() { if (reduced) return; S.intro = 0; S.signs = 0; S.idle = false; walkers = []; tod = 1; todGoal = 1; wx = {}; gull = { t: -9 }; }
  function endIntro() { if (S.intro === null) return; S.intro = null; S.idle = true; S.signs = 4; todGoal = .3; nextWalk = T + 1; dirty = true; }

  // ---------- la giornata ----------
  const LINES = { caro: ['Quanto?!', 'Troppo cara', 'Passo', 'Mamma mia', 'Vado al bar'], finita: ['Finita?!', 'Uffa', 'Di già?', 'Ma dai'], ok: ['Che buona!', 'Fresca!', 'Ne valeva la pena', 'Ancora!'] };
  // Quattro posti al banco, uno per cliente: chi arriva si ferma, paga (o resta a secco) e riparte.
  const SLOTS = [-74, 82, -104, 112];
  function startDay(res, o) {
    const list = res.people, D = clamp(13 + list.length / 12, 13, 21), run = S.event === 'corsa', spr = [], free = SLOTS.map(() => 0), hold = run ? .62 : .95;
    const pose = run ? () => ({ run: true, bib: String(1 + Math.floor(Math.random() * 98)), wear: 'shorts', top: any([C.coral, '#4fb6d8', C.lemon]), hat: null }) : S.event === 'gita' ? () => { const c = any([C.coral, C.lemon]); return Math.random() < .8 ? { kid: true, hat: 'cap', capc: c, pack: any(['#4fb6d8', '#7a4fb0', '#2f8a4e']) } : {}; } : S.event === 'passaparola' ? () => ({ phone: Math.random() < .6 }) : () => ({});
    let quiet = 0, lastDear = -9; const gap = D / (VW > 700 ? 34 : 24);
    for (const p of list) {
      const at = 1.4 + p.at * D, say = at > quiet && Math.random() < (p.r === 'ok' ? .3 : .75), base = { look: someone(pose()), r: p.r, at, rain: S.weather === 'temporale', v: run ? 150 : 66 + Math.random() * 22 };
      if (p.r === 'caro') { // passa davanti, legge il prezzo, tira dritto
        if (at - lastDear < gap) continue; lastDear = at; const left = Math.random() < .5;
        spr.push({ ...base, dir: left ? 1 : -1, stop: (left ? -1 : 1) * (48 + Math.random() * 60), y: 40 + Math.random() * 18, wait: .75, line: say ? any(LINES.caro) : null });
      } else {
        const j = free.findIndex(t => t <= at - .5); if (j < 0) continue; free[j] = at + hold; const x = SLOTS[j];
        spr.push({ ...base, dir: x < 0 ? 1 : -1, stop: x, y: 9 + (j > 1 ? 9 : 0) + Math.random() * 3, wait: hold, early: .5, line: say ? any(LINES[p.r]) : null });
      }
      if (say) quiet = at + 1.5;
    }
    S.stockMax = Math.max(1, res.stock); S.stock = res.stock - res.stolen;
    day = { res, spr, D, t: 0, i: 0, sold: 0, dear: 0, dry: 0, income: 0, coins: [], recent: [], end: D + 4.6, close: D + 2.1, cost: res.spendCups + res.spendSigns + res.fee + (res.rent || 0), even: 0, fin: 0, o, speed: o.speed || 1, tod0: .18, gulls: res.stolen ? [D * .22, D * .5, D * .78] : [], left: res.stock - res.stolen, out: 0 };
    walkers = []; floats = []; if (reduced) { day.speed = 9; day.spr = []; }
  }
  function tickDay(dt) {
    const d = day; d.t += dt * d.speed; const list = d.res.people;
    // la moneta parte dalla mano e la vendita si conta quando cade nel barattolo
    while (d.i < list.length && 1.4 + list[d.i].at * d.D + .42 <= d.t) {
      const p = list[d.i++]; d.recent.push(p.r); if (d.recent.length > 9) d.recent.shift();
      if (p.r === 'ok') { d.sold++; d.income += d.res.income / d.res.sold; d.left--; pour = 1; const f = floats[floats.length - 1]; if (f && f.a < .3) { f.c += S.price; f.s = '+' + euro(f.c); f.a = Math.min(f.a, .04); } else floats.push({ x: 14, y: -92, a: 0, c: S.price, s: '+' + euro(S.price) }); hooks.sale && hooks.sale(); }
      else if (p.r === 'finita') { d.dry++; sad = 1.4; hooks.sour && hooks.sour(); } else d.dear++;
    }
    if (!d.even && d.cost && d.income >= d.cost) { d.even = d.t; hooks.even && hooks.even(); } if (!d.fin && d.t >= d.close) { d.fin = d.t; hooks.close && hooks.close(d.income >= d.cost); }
    if (d.left <= 0 && !d.out && d.res.stock) d.out = d.t; S.stock = d.left; pour = Math.max(0, pour - dt * d.speed * 4); sad = Math.max(0, sad - dt * d.speed);
    const p = clamp((d.t - .4) / (d.D + 1.6)); todGoal = tod = d.tod0 + p * .82;
    d.o.tick({ sold: d.sold, dear: d.dear, dry: d.dry, income: Math.round(d.income), left: d.left, p, passed: d.i, recent: d.recent });
    if (d.t >= d.end) { const o = d.o; day = null; S.stock = 0 + d.left; todGoal = 1; o.end(); }
  }
  // gli stessi tre segni della schermata dei risultati: paga, troppo caro, a secco
  const MARK = { ok: '#1b8a4b', caro: '#5468b4', finita: '#e5432f' };
  function badge(r, x, y, a) {
    const q = clamp(a * 6) * clamp((2.6 - a) * 3); if (q <= 0) return; const s = q * (1 + .25 * Math.max(0, 1 - a * 3.5)); g.save(); g.translate(x, y); g.scale(s, s); g.drawImage(art[r], -13, -13, 26, 28); g.restore();
  }
  function badgeArt(r) {
    g.translate(13, 13); poly([[-4, 8], [4, 8], [0, 14]], '#ffffff'); dot(0, 0, 11.6, '#ffffff'); dot(0, 0, 9.6, MARK[r]);
    if (r === 'ok') { text('€', 0, .8, 14, '#ffffff'); }
    else if (r === 'caro') { line([[-4, -4], [4, 4]], '#ffffff', 2.8); line([[4, -4], [-4, 4]], '#ffffff', 2.8); }
    else { g.strokeStyle = '#ffffff'; g.lineWidth = 1.7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-4.6, -5.4); g.lineTo(-3.3, 5.4); g.lineTo(3.3, 5.4); g.lineTo(4.6, -5.4); g.stroke(); line([[-2.4, 3], [2.4, 3]], '#ffffff', 1.4); }
  }
  function coinArt(r) { dot(0, 1, r, '#b97f00'); dot(0, 0, r, C.lemon); g.strokeStyle = '#c98f00'; g.lineWidth = r * .16; g.beginPath(); g.arc(0, 0, r * .72, 0, 7); g.stroke(); text('€', 0, r * .08, r * 1.25, '#9a6a00'); }
  function coin(x, y, spin) { g.save(); g.translate(x, y); g.scale(Math.max(.18, Math.abs(spin)), 1); g.drawImage(art.coin, -10, -10, 20, 21); g.restore(); }
  function jar() { // barattolo dei soldi: si riempie con l'incasso
    const d = day, cost = Math.max(100, d.res.spendCups + d.res.spendSigns), f = clamp(d.income / cost / 2.4), n = Math.ceil(f * 21); g.save(); g.translate(14, -58); g.scale(1 + pour * .06, 1 + pour * .06);
    box(-12, -27, 24, 27, 'rgba(255,255,255,.72)', 5); for (let i = 0; i < n; i++) { const row = Math.floor(i / 3); dot(-6.4 + (i % 3) * 6.4 + (row % 2 ? 1 : -1), -3 - row * 3.2, 4, '#c98f00', 2.4); dot(-6.4 + (i % 3) * 6.4 + (row % 2 ? 1 : -1), -4 - row * 3.2, 4, C.lemon, 2.4); }
    g.strokeStyle = 'rgba(20,38,107,.55)'; g.lineWidth = 1.2; rr(-12, -27, 24, 27, 5); g.stroke(); box(-13, -30, 26, 4, '#ffffff', 2); g.strokeRect(-13, -30, 26, 4); box(-9, -24, 2.6, 18, 'rgba(255,255,255,.8)', 1.3); g.restore();
  }
  function soldOut() { const q = clamp((day.t - day.out) * 4), s = q * (1 + .3 * Math.max(0, 1 - (day.t - day.out) * 2.5)); g.save(); g.translate(0, -140); g.rotate(-.07); g.scale(s, s); box(-49, -17, 100, 36, 'rgba(20,20,60,.3)', 8); box(-51, -20, 102, 36, '#e5432f', 8); g.strokeStyle = '#ffffff'; g.lineWidth = 2; rr(-47.5, -16.5, 95, 29, 5.5); g.stroke(); text('Finita!', 0, -1.4, 22, '#ffffff', DISPLAY); g.restore(); }
  function sparkle(x, y, q, n, R) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .3, d = R * (1 - Math.pow(1 - q, 3)), z = 4.500 * (1 - q); poly([[x + Math.cos(a) * d, y + Math.sin(a) * d - z], [x + Math.cos(a) * d + z * .35, y + Math.sin(a) * d], [x + Math.cos(a) * d, y + Math.sin(a) * d + z], [x + Math.cos(a) * d - z * .35, y + Math.sin(a) * d]], i % 2 ? '#ffffff' : C.lemon); } }
  function sign(s, x, y, size, fill, edge) { g.font = `800 ${size}px Gabarito,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * .26; g.strokeStyle = edge; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); }
  function moments() { // i due momenti della giornata: spese coperte, e la chiusura
    const Y = -Math.max(200, Math.min(258, (oy - reg.t) / k - 30)), d = day; if (d.even && !d.fin) { const q = (d.t - d.even) / 1.7; if (q < 1) { const s = clamp(q * 8) * (1 + .25 * Math.max(0, 1 - q * 5)); sparkle(14, -80, clamp(q * 1.500), 12, 62); g.save(); g.globalAlpha = clamp((1 - q) * 4); g.translate(0, Y + 22 - q * 14); g.scale(s, s); sign('Spese coperte!', 0, 0, 23, '#ffffff', '#1b8a4b'); g.restore(); } }
    if (!d.fin) return; const t = d.t - d.fin, net = Math.round(d.income) - d.cost, win = net >= 0, s = clamp(t * 5) * (1 + .3 * Math.max(0, 1 - t * 3)), str = (net > 0 ? '+' : net < 0 ? '−' : '') + euro(Math.abs(net)) + ' €';
    if (win && net > 0) for (let i = 0; i < 18; i++) { const q = t - i * .045; if (q < 0 || q > 1.700) continue; const v = (i % 2 ? 1 : -1) * (25 + (i * 37) % 95), x = 14 + v * q, y = -86 - 215 * q + 215 * q * q; coin(x, y, Math.cos(q * 10 + i)); }
    g.save(); g.translate(0, Y); g.scale(s, s); sign(str, 0, 0, Math.min(48, 330 / str.length * 1.250), '#ffffff', win ? '#1b8a4b' : '#c9301a'); sign(win ? 'guadagno di oggi' : 'oggi in perdita', 0, 33, 14.500, '#ffffff', win ? '#1b8a4b' : '#c9301a'); g.restore();
  }
  function lane(dt) {
    const rainy = S.weather === 'temporale', L = [], talk = [];
    if (day) { jar(); if (day.out && !day.fin) soldOut(); for (const s of day.spr) {
      const t = day.t, in0 = s.at - (s.early || 0), out0 = s.at + s.wait; let x, still = false, dir = s.dir, y = s.y; const paid = s.r === 'ok' && t > s.at + .42;
      if (t < in0) x = s.stop - dir * s.v * (in0 - t); else if (t < out0) { x = s.stop; still = true; } else { if (s.r === 'finita') dir = -dir; x = s.stop + dir * s.v * (t - out0); if (s.r === 'ok') y = s.y + clamp((t - out0) * 2) * 26; }
      if (Math.abs(x) > half + 50) continue; const wk = x / 6.4 * dir / s.look.sc, jump = paid ? Math.max(0, Math.sin((t - s.at - .42) * 9)) * (t < out0 ? 5 : 0) : 0, h = 82 * s.look.sc + (rainy ? 30 : 0), shake = s.r !== 'ok' && still && t > s.at ? Math.sin((t - s.at) * 26) * 1.5 : 0;
      L.push([y, () => person(s.look, x + shake, y - jump, dir, wk, { still, glass: paid, mad: s.r !== 'ok' && t > s.at, rain: s.rain })]);
      if (s.r === 'ok' && t > s.at - .1 && t < s.at + .42) { const q = clamp((t - s.at + .1) / .52), sx = x + dir * 14, sy = y - 42; talk.push(() => coin(lerp(sx, 14, q), lerp(sy, -90, q) - Math.sin(q * Math.PI) * 34, Math.cos(q * 9))); }
      const mark = s.r === 'ok' ? s.at + .42 : s.at; if (t > mark && t < mark + 2.7) { talk.push(() => badge(s.r, x, y - jump - h - 4, t - mark)); if (s.line && t < mark + 1.7) talk.push(() => bubble(s.line, x, y - h - 15, (t - mark) / 1.35, s.r !== 'ok')); }
    } }
    else if (!reduced) {
      if (S.idle && T > nextWalk && walkers.length < 7) { nextWalk = T + 1.3 + Math.random() * 2.4; const dir = Math.random() < .5 ? 1 : -1; walkers.push({ look: someone(), dir, x: -dir * (half + 35), y: 30 + Math.random() * 34, v: 30 + Math.random() * 20 }); }
      walkers = walkers.filter(w => (w.x += w.dir * w.v * dt, Math.abs(w.x) < half + 60)); for (const w of walkers) L.push([w.y, () => person(w.look, w.x, w.y, w.dir, w.x / 6.4 * w.dir / w.look.sc, { rain: rainy })]);
    }
    L.push([40, kitty]); L.sort((a, b) => a[0] - b[0]).forEach(a => a[1]()); talk.forEach(f => f());
    floats = floats.filter(f => (f.a += dt * .85 * (day ? Math.min(2.4, day.speed) : 1)) < 1); for (const f of floats) { g.globalAlpha = clamp((1 - f.a) * 2.4); const y = f.y - f.a * 52, z = 19 * (1 + .3 * Math.max(0, 1 - f.a * 6)); g.font = `800 ${z}px Gabarito,system-ui,sans-serif`; g.lineWidth = 5; g.strokeStyle = '#0f5a30'; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(f.s, f.x, y); g.fillStyle = '#ffffff'; g.fillText(f.s, f.x, y); g.globalAlpha = 1; }
  }
  function gulls(dt) {
    if (day && day.gulls.length && day.t > day.gulls[0]) { day.gulls.shift(); gull = { t: 0, steal: true }; hooks.gull && hooks.gull(); }
    if (gull.t < 0) { gull.t += dt * .5; if (gull.t >= 0) gull = { t: 0, steal: false, h: -190 - Math.random() * 50 }; return; }
    gull.t += dt * (day ? Math.min(2, day.speed) : 1) * (gull.steal ? .55 : .1); const q = gull.t; if (q >= 1) { gull = { t: -6 - Math.random() * 6 }; return; }
    gull.x = lerp(-half - 40, half + 40, q); gull.y = gull.steal ? -72 - 130 * Math.pow(Math.abs(q - .42) / .58, 1.2) : gull.h + Math.sin(q * 9) * 12; seagull(gull.x, gull.y, gull.steal ? 1.35 : .8, T * (gull.steal ? 14 : 5), gull.steal && q > .43);
  }

  // ---------- ciclo ----------
  const hooks = {};
  function frame(now) {
    raf = requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (reduced && !day && !dirty) return; dirty = false; if (!reduced) T += dt; draw(dt);
  }
  let dirty = true;
  function draw(dt) {
    g = cx; if (day) tickDay(dt); if (!VW) return;
    const e = reduced ? 1 : 1 - Math.pow(.0025, dt); let mv = 0; for (const i in reg) { mv += Math.abs(goal[i] - reg[i]); reg[i] = lerp(reg[i], goal[i], e); } if (mv > 1) dirty = true;
    if (S.intro !== null) { const a = S.intro; S.intro += dt; if (a < 1.2 && S.intro >= 1.2) { cat.awake = 3; hooks.clink && hooks.clink(); } if (a < 1.75 && S.intro >= 1.75) todGoal = .3; if (S.intro > 4.4) endIntro(); }
    tod = lerp(tod, todGoal, reduced ? 1 : 1 - Math.pow(.18, dt)); if (cat.awake > 0) cat.awake -= dt;
    const vw = reg.r - reg.l, vh = reg.b - reg.t; k = clamp(Math.min(vh / 292, vw / 330), .55, 3); ox = (reg.l + reg.r) / 2; const slack = Math.max(0, vh - 292 * k); oy = reg.b - 64 * k - slack * .3; half = Math.max(ox, VW - ox) / k; const vis = vw / 2 / k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); const L = look(); sky(L);
    const full = half; half = Math.max(165, vis);
    g.save(); g.translate(ox, oy); g.scale(k, k);
    half = full; const cat0 = vis;
    sail(L); g.drawImage(art.town, 34, -290 + 0, 620, 290); poly([[-half - 9, -46], [-half - 9, -112], [-half + 30, -124], [-half + 62, -96], [-half + 96, -86], [-half + 128, -46]], '#5b8a68'); poly([[-half - 9, -46], [-half - 9, -96], [-half + 40, -84], [-half + 74, -46]], '#467656'); g.restore();
    g.fillStyle = css(L.bot, .14 + L.night * .1); g.fillRect(0, 0, VW, oy);
    if (L.a > .01) { g.fillStyle = css(L.amb, L.a); g.fillRect(0, 0, VW, oy); }
    g.save(); g.translate(ox, oy); g.scale(k, k); if (L.night > .05) { g.globalAlpha = L.night; g.drawImage(art.lights, 34, -290, 620, 290); g.globalAlpha = 1; }
    terrace(); half = Math.max(165, cat0); posters(); extras(); opening(false); const up = built(); if (up > .01) { g.save(); g.scale(.55 + .45 * up, up); kiosk(); gear(true); broken(); g.restore(); } g.restore();
    if (L.night > .05 || L.a > .12) { g.fillStyle = css(L.amb, Math.min(.26, L.a * .65)); g.fillRect(0, 0, VW, VH); }
    g.save(); g.translate(ox, oy); g.scale(k, k);
    if (L.night > .1 && built() > .9) { const gl = g.createRadialGradient(0, -80, 6, 0, -80, 130); gl.addColorStop(0, `rgba(255,214,120,${.42 * L.night})`); gl.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = gl; g.fillRect(-130, -210, 260, 260); for (let i = 0; i < 9; i++) { dot(-80 + i * 20, -112 + Math.sin(i) * 1.4, 5, `rgba(255,220,130,${.35 * L.night})`); dot(-80 + i * 20, -112 + Math.sin(i) * 1.4, 2, `rgba(255,246,205,${L.night})`); } }
    half = Math.max(half, full); lane(dt); opening(true); half = Math.max(165, cat0); if (!reduced) gulls(dt); g.restore();
    weatherFx(dt);
    // il ramo entra da destra: a sinistra restano liberi sole, nuvole e pioggia
    const bs = clamp(k * .8, .62, 1.5), sw = reduced ? 0 : Math.sin(T * (S.event === 'vento' ? 4 : .8)) * (S.event === 'vento' ? .05 : .018);
    g.save(); g.translate(VW + 6, reg.t + (VW > 860 ? -18 : 16)); g.scale(-1, 1); g.rotate(sw); g.drawImage(art.branch, -30 * bs, -34 * bs, 200 * bs, 140 * bs); g.restore();
    if (day) { g.save(); g.translate(ox, oy); g.scale(k, k); moments(); g.restore(); } // cifre sempre davanti a tutto
  }
  function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); VW = cv.clientWidth; VH = cv.clientHeight; cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr); dirty = true; }
  function init(c, o = {}) {
    cv = c; cx = c.getContext('2d'); Object.assign(hooks, o); const mq = matchMedia('(prefers-reduced-motion: reduce)'); reduced = mq.matches; mq.addEventListener && mq.addEventListener('change', () => { reduced = mq.matches; dirty = true; });
    resize(); build(); new ResizeObserver(resize).observe(cv); last = performance.now(); raf = requestAnimationFrame(frame);
    if (document.fonts) document.fonts.ready.then(() => { build(); dirty = true; });
  }
  function region(r, now) { Object.assign(goal, r); if (now || !reg.r) Object.assign(reg, r); dirty = true; }
  function set(o) { Object.assign(S, o); if ('stock' in o) S.stockMax = Math.max(o.stock, o.stockMax || 0, 1); dirty = true; }
  function hit(x, y) { // tocchi sulla scena
    const u = (x - ox) / k, v = (y - oy) / k; if (Math.hypot(u - cat.x, v - cat.y + 12) < 32) { cat.awake = 3; dirty = true; return 'gatto'; }
    if (gull.t >= 0 && !gull.steal && Math.hypot(u - gull.x, v - gull.y) < 34) { gull.t = Math.min(.95, gull.t + .05); return 'gabbiano'; }
    if (Math.abs(u) < 80 && v < -58 && v > -120) { pour = 1; return 'banco'; } return null;
  }
  return { init, region, set, hit, intro, endIntro, opening: () => S.intro !== null, day: startDay, speed: n => { if (day) day.speed = n; }, skip: () => { if (day) { day.speed = 400; } }, clock: (v, now) => { todGoal = v; if (now) tod = v; dirty = true; }, busy: () => !!day, stop: () => { day = null; floats = []; }, _S: S };
})();
