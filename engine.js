/* Due euro — motore di gioco.
   Funzioni pure, nessun DOM. Tutti gli importi sono in centesimi interi.
   Ogni giorno genera una folla di persone, ognuna con un prezzo massimo che è disposta a pagare:
   le vendite si contano persona per persona, quindi anche "la mossa migliore" è calcolata, non stimata. */
const Engine = (() => {
  // ---------- numeri casuali ripetibili ----------
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = hash(seed); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

  // ---------- meteo ----------
  // people: quanti passano; max: prezzo massimo (cent) del cliente più generoso
  const WEATHER = {
    temporale: { name: 'Temporale', t: [17, 21], people: 9, max: 100 },
    nuvoloso: { name: 'Nuvoloso', t: [19, 23], people: 21, max: 135 },
    variabile: { name: 'Variabile', t: [22, 26], people: 28, max: 155 },
    sole: { name: 'Sole', t: [25, 29], people: 37, max: 180 },
    caldo: { name: 'Caldo', t: [30, 32], people: 48, max: 205 },
    torrido: { name: 'Caldo torrido', t: [33, 37], people: 62, max: 245 },
  };
  const LOW = 20; // sotto i 20 cent compra chiunque

  // ---------- imprevisti ----------
  const EVENTS = {
    zucchero: { good: false, name: 'Zucchero alle stelle', head: 'Zucchero alle stelle', text: 'Ogni bicchiere costa 10 cent in più', cost: 10 },
    concorrente: { good: false, name: 'Concorrente all\u2019angolo', head: 'Apre un altro chiosco', text: 'La gente accetta prezzi più bassi del 30%', wtp: .7 },
    lavori: { good: false, name: 'Lavori in strada', head: 'Strada chiusa per lavori', text: 'Passa metà della gente', people: .5 },
    vento: { good: false, name: 'Vento forte', head: 'Vento forte sul lungomare', text: 'I cartelli volano via: non servono a nulla', signs: 0 },
    vigile: { good: false, name: 'Controllo del vigile', head: 'Il vigile controlla i permessi', text: 'A fine giornata paghi 3 €', fee: 300 },
    vespe: { good: false, name: 'Sciame di vespe', head: 'Vespe golose in piazza', text: 'Un passante su quattro scappa', people: .75 },
    gabbiano: { good: false, name: 'Gabbiano ladro', head: 'Gabbiano ladro in azione', text: 'Ti ruba un bicchiere ogni sei', steal: 6 },
    sciopero: { good: false, name: 'Sciopero dei bus', head: 'Sciopero dei bus', text: 'Passa il 35% di gente in meno', people: .65 },
    corsa: { good: true, name: 'Corsa di quartiere', head: 'Oggi la corsa di quartiere', text: 'Il 70% di gente in più, tutta assetata', people: 1.7 },
    limoni: { good: true, name: 'Limoni in offerta', head: 'Limoni a metà prezzo', text: 'Ogni bicchiere costa 10 cent in meno', cost: -10 },
    mercatino: { good: true, name: 'Mercatino in piazza', head: 'Mercatino in piazza', text: 'Più gente (+40%) e più disposta a spendere (+20%)', people: 1.4, wtp: 1.2 },
    passaparola: { good: true, name: 'Passaparola online', head: 'Il tuo chiosco gira in chat', text: 'Ogni cartello vale il doppio', signs: 2 },
    gita: { good: true, name: 'Gita scolastica', head: 'Arriva la gita scolastica', text: 'Il doppio della gente, ma con pochi spiccioli', people: 2, wtp: .62 },
    bar: { good: true, name: 'Bar chiuso per ferie', head: 'Bar della piazza chiuso', text: 'La gente accetta prezzi più alti del 35%', wtp: 1.35 },
    festa: { good: true, name: 'Festa patronale', head: 'È la festa del patrono', text: 'Gente più che doppia, portafogli aperti (+20%)', people: 2.2, wtp: 1.2, big: true },
    concerto: { good: true, name: 'Concerto sulla spiaggia', head: 'Concerto sulla spiaggia', text: 'Folla tripla e prezzi da stadio (+30%)', people: 3, wtp: 1.3, big: true },
  };
  // versione "esagerata": ogni effetto spinto oltre
  const strong = (e, on) => {
    if (!on) return e;
    const o = { ...e };
    if (o.people) o.people = o.people > 1 ? +(1 + (o.people - 1) * 1.8).toFixed(2) : +(o.people * .7).toFixed(2);
    if (o.wtp) o.wtp = o.wtp > 1 ? +(1 + (o.wtp - 1) * 1.6).toFixed(2) : +(o.wtp * .85).toFixed(2);
    if (o.signs > 1) o.signs = 3;
    if (o.cost) o.cost = o.cost > 0 ? 20 : -13;
    if (o.fee) o.fee = 800;
    if (o.steal) o.steal = 3;
    const pct = v => (v > 1 ? '+' : '−') + Math.round(Math.abs(v - 1) * 100) + '%';
    const bits = [];
    if (o.people) bits.push('gente ' + pct(o.people));
    if (o.wtp) bits.push('prezzi accettati ' + pct(o.wtp));
    if (o.signs === 3) bits.push('ogni cartello vale il triplo');
    if (o.signs === 0) bits.push('i cartelli non servono a nulla');
    if (o.cost) bits.push(`ogni bicchiere costa ${Math.abs(o.cost)} cent in ${o.cost > 0 ? 'più' : 'meno'}`);
    if (o.fee) bits.push('a fine giornata paghi 8 €');
    if (o.steal) bits.push('ti ruba un bicchiere ogni tre');
    o.text = bits.join(', ').replace(/^./, c => c.toUpperCase());
    return o;
  };

  // ---------- bottega ----------
  const SHOP = {
    ombrellone: { name: 'Ombrellone', price: 400, text: 'Con nuvole o pioggia passa il 40% di gente in più' },
    spremitore: { name: 'Spremiagrumi', price: 600, text: 'Ogni bicchiere costa 5 cent in meno' },
    ghiaccio: { name: 'Ghiacciaia', price: 800, text: 'Dai 27 gradi in su la gente paga il 15% in più' },
    radio: { name: 'Radiolina', price: 500, text: 'La fama sale al doppio della velocità', needs: 'fame' },
    frigo: { name: 'Frigo', price: 900, text: 'Metà dell\u2019invenduto si salva per domani' },
    insegna: { name: 'Insegna al neon', price: 1500, text: 'Il 20% di gente in più, tutti i giorni' },
  };

  // ---------- modalità ----------
  const BASE = {
    days: 7, cash: 200, cost: 20, sign: 30, events: 2, eventsWhen: 'mattina', strong: false,
    off: [], forecast: 'affidabili', fame: true, shop: true, rewind: false,
  };
  const MODES = {
    classica: { name: 'Classica', text: 'Sette giorni, due imprevisti, bottega e fama.', set: {} },
    purista: { name: 'Purista', text: 'Solo meteo, prezzo e testa. Previsioni esatte, nessun imprevisto.', set: { events: 0, forecast: 'esatte', fame: false, shop: false } },
    follia: { name: 'Follia', text: 'Un imprevisto esagerato ogni giorno.', set: { events: 7, strong: true } },
    maratona: { name: 'Maratona', text: 'Trenta giorni: qui la bottega ripaga davvero.', set: { days: 30, forecast: 'affidabili' } },
    giorno: { name: 'Settimana del giorno', text: 'La stessa settimana per tutti, cambia a mezzanotte.', set: {} },
  };
  const settingsFor = mode => ({ ...BASE, off: [], ...(MODES[mode] ? MODES[mode].set : {}) });
  const dayCode = (d = new Date()) => { // codice della settimana del giorno, dalla data locale
    const r = rng(`giorno-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
    return Array.from({ length: 5 }, () => ALPHA[Math.floor(r() * ALPHA.length)]).join('');
  };

  // ---------- generazione della settimana ----------
  const pick = (r, pairs) => { let s = pairs.reduce((a, p) => a + p[1], 0) * r(); for (const [v, w] of pairs) if ((s -= w) <= 0) return v; return pairs[0][0]; };
  const RISK = { // cosa può andare storto, e con che probabilità (min, max)
    temporale: ['nuvoloso', .15, .3], nuvoloso: ['temporale', .15, .35], variabile: ['temporale', .25, .45],
    sole: ['nuvoloso', .08, .2], caldo: ['temporale', .08, .2], torrido: ['temporale', .05, .15],
  };
  function buildWeek(code, s) {
    const r = rng('meteo-' + code), days = [];
    const heat = Math.floor(r() * 7);
    for (let i = 0; i < s.days; i++) {
      let f = pick(r, [['nuvoloso', 18], ['variabile', 20], ['sole', 28], ['caldo', 18], ['torrido', 11], ['temporale', 7]]);
      if (i === 0) f = pick(r, [['nuvoloso', 1], ['variabile', 2], ['sole', 3]]);
      if (i && i % 7 === heat && !['caldo', 'torrido'].includes(f)) f = r() < .5 ? 'caldo' : 'torrido';
      if (i > 0 && f === 'temporale' && days[i - 1].forecast === 'temporale') f = 'variabile';
      const [alt, lo, hi] = RISK[f];
      let risk = Math.round((lo + r() * (hi - lo)) * 20) / 20;
      const roll = r(), a = r(), b = r();
      if (s.forecast === 'esatte') risk = 0;
      if (s.forecast === 'ballerine') risk = Math.min(.6, Math.round(risk * 1.8 * 20) / 20);
      const real = roll < risk ? alt : f;
      const temp = (w, u) => Math.round(WEATHER[w].t[0] + u * (WEATHER[w].t[1] - WEATHER[w].t[0]));
      const wob = s.forecast === 'esatte' ? 0 : s.forecast === 'ballerine' ? 3 : 1;
      const tf = temp(f, a);
      const tr = real === f ? Math.max(WEATHER[f].t[0], Math.min(WEATHER[f].t[1], tf + Math.round((b * 2 - 1) * wob))) : temp(real, b);
      days.push({ forecast: f, ftemp: tf, risk, alt, real, temp: tr, event: null });
    }
    // imprevisti: estratti dal mazzo attivo, senza doppioni finché il mazzo dura
    const e = rng('imprevisti-' + code), deck = Object.keys(EVENTS).filter(k => !s.off.includes(k));
    let n = deck.length ? Math.round(s.days * s.events / 7) : 0;
    if (s.events > 0 && deck.length) n = Math.max(1, n);
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(e() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const slots = shuffle(days.map((_, i) => i).filter(i => i > 0 || s.events >= 7)).slice(0, n).sort((a, b) => a - b);
    let bag = [];
    for (const i of slots) {
      if (!bag.length) bag = shuffle([...deck]);
      // le feste grandi non cadono nei primi due giorni, quando non avresti i soldi per sfruttarle
      let j = bag.findIndex(k => !(EVENTS[k].big && i < 2) && !(k === 'vigile' && i < 2));
      if (j < 0) j = 0;
      days[i].event = bag.splice(j, 1)[0];
    }
    return days;
  }

  // ---------- la folla di un giorno ----------
  const signBoost = (n, mult) => 1 + .6 * (1 - Math.pow(.62, n)) * mult;
  const has = (g, k) => g.up.includes(k);
  const NONE = {};
  const eventOf = (g, i) => { const k = g.week[i] && g.week[i].event; return k ? strong(EVENTS[k], g.set.strong) : NONE; };

  function unitCost(g, i = g.day) { return Math.max(5, g.set.cost + (eventOf(g, i).cost || 0) - (has(g, 'spremitore') ? 5 : 0)); }

  function crowd(g) {
    const d = g.week[g.day], w = WEATHER[d.real], e = eventOf(g, g.day);
    const mid = (w.t[0] + w.t[1]) / 2;
    let base = w.people * (1 + (d.temp - mid) * .025) * (e.people || 1);
    if (g.set.fame) base *= g.fame;
    if (has(g, 'insegna')) base *= 1.2;
    if (has(g, 'ombrellone') && (d.real === 'nuvoloso' || d.real === 'temporale')) base *= 1.4;
    let max = w.max * (1 + (d.temp - mid) * .015) * (e.wtp || 1);
    if (has(g, 'ghiaccio') && d.temp >= 27) max *= 1.15;
    const mult = e.signs === undefined ? 1 : e.signs;
    const top = Math.round(base * signBoost(10, mult));
    const r = rng(`folla-${g.code}-${g.day}`), off = r(), ppl = [];
    for (let i = 0; i < top; i++) {
      const u = Math.min(1, Math.max(0, (off + i * .61803398875) % 1 + (r() - .5) * .06));
      ppl.push({ wtp: LOW + (max - LOW) * u, at: Math.min(.99, Math.max(.01, (r() + r()) / 2 * .5 + r() * .5)) });
    }
    return { ppl, count: n => Math.min(top, Math.round(base * signBoost(n, mult))), e, max };
  }

  const loot = (stock, e) => e.steal ? Math.floor(stock / e.steal) : 0;

  // la giornata, persona per persona
  function resolve(g, dec, c = crowd(g)) {
    const { e } = c, unit = unitCost(g), n = c.count(dec.signs);
    const spendCups = dec.cups * unit, spendSigns = dec.signs * g.set.sign;
    const stock = dec.cups + g.carry, stolen = loot(stock, e);
    let left = stock - stolen, sold = 0, dear = 0, dry = 0;
    const people = c.ppl.slice(0, n).map(p => ({ ...p })).sort((a, b) => a.at - b.at);
    for (const p of people) {
      if (p.wtp + 1e-9 < dec.price) { p.r = 'caro'; dear++; }
      else if (left > 0) { p.r = 'ok'; left--; sold++; }
      else { p.r = 'finita'; dry++; }
    }
    const income = sold * dec.price;
    const fee = Math.min(e.fee || 0, Math.max(0, g.cash - spendCups - spendSigns + income));
    const profit = income - spendCups - spendSigns - fee;
    return { people, passed: n, wanted: sold + dry, sold, dear, dry, unsold: left, stolen, stock, unit, spendCups, spendSigns, income, fee, profit };
  }

  // la mossa migliore possibile, con la stessa folla e gli stessi soldi in tasca
  function best(g, c = crowd(g)) {
    const unit = unitCost(g), e = c.e;
    let b = { cups: 0, price: 100, signs: 0, profit: -Infinity };
    const consider = (cups, price, signs, sold) => {
      const gross = sold * price - cups * unit - signs * g.set.sign;
      const fee = Math.min(e.fee || 0, Math.max(0, g.cash + gross));
      if (gross - fee > b.profit) b = { cups, price, signs, sold, profit: gross - fee };
    };
    consider(0, 100, 0, 0);
    for (let s = 0; s <= 10; s++) {
      const money = g.cash - s * g.set.sign; if (money < 0) break;
      const n = c.count(s), afford = Math.floor(money / unit);
      const w = c.ppl.slice(0, n).map(p => p.wtp).sort((x, y) => y - x);
      for (let p = 5; p <= PMAX; p += 5) {
        let q = 0, hi = n; while (q < hi) { const m = (q + hi) >> 1; if (w[m] + 1e-9 >= p) q = m + 1; else hi = m; }
        if (!q) break;
        let need = q; if (e.steal) while (need - loot(need, e) < q) need++;
        const cups = Math.min(afford, Math.max(0, need - g.carry));
        const st = cups + g.carry;
        consider(cups, p, s, Math.min(q, st - loot(st, e)));
      }
    }
    return b;
  }
  const PMAX = 500;

  // ---------- partita ----------
  function newGame({ mode = 'classica', set, code } = {}) {
    const s = { ...settingsFor(mode), ...(set || {}) };
    const g = { v: 1, mode, code: code || newCode(), set: s, day: 0, cash: s.cash, fame: 1, carry: 0, up: [], hist: [], loan: 0, official: !s.rewind, shopSpent: 0, over: false };
    g.week = buildWeek(g.code, s);
    return g;
  }
  const hydrate = g => (g.week = buildWeek(g.code, g.set), g);
  const strip = g => { const { week, ...rest } = g; return rest; };

  const limits = g => { const u = unitCost(g); return { maxCups: Math.min(999, Math.floor(g.cash / u)), unit: u }; };
  const valid = (g, d) => d.cups >= 0 && d.signs >= 0 && d.signs <= 10 && d.price >= 5 && d.price <= PMAX && d.cups * unitCost(g) + d.signs * g.set.sign <= g.cash;

  // gioca il giorno: restituisce il resoconto e aggiorna la partita
  function play(g, dec) {
    const c = crowd(g), res = resolve(g, dec, c), b = best(g, c), d = g.week[g.day];
    const before = { cash: g.cash, fame: g.fame, carry: g.carry };
    g.cash += res.profit;
    let df = 0;
    if (g.set.fame) {
      if (res.passed) {
        const refused = res.dear / res.passed;
        df += .06 * Math.min(1, res.sold / 12) * (has(g, 'radio') ? 2 : 1);
        if (res.wanted) df -= .12 * res.dry / res.wanted;
        if (refused > .62) df -= .14 * (refused - .62) / .38;
        else if (refused < .35 && res.sold > 4) df += .02;
      }
      if (!res.stock) df = -.03;
      g.fame = Math.round(Math.min(1.5, Math.max(.6, g.fame + df)) * 1000) / 1000;
    }
    g.carry = has(g, 'frigo') ? Math.floor(res.unsold / 2) : 0;
    const { people, ...nums } = res;
    const rec = {
      ...nums, day: g.day, ...dec, real: d.real, forecast: d.forecast, temp: d.temp, event: d.event,
      best: { cups: b.cups, price: b.price, signs: b.signs, profit: b.profit, sold: b.sold || 0 },
      cash: g.cash, cashBefore: before.cash, fame: g.fame, dFame: g.fame - before.fame, saved: g.carry, carried: before.carry,
      waste: res.unsold * res.unit, missed: res.dry * Math.max(0, dec.price - res.unit),
      eff: b.profit > 0 ? Math.max(0, Math.min(1, res.profit / b.profit)) : 1,
    };
    g.hist.push(rec);
    return { rec, people };
  }
  const broke = g => g.cash < unitCost(g, Math.min(g.day, g.week.length - 1)) && !g.carry;
  function nextDay(g) { g.day++; if (g.day >= g.set.days) finish(g); return g; }
  function finish(g) { g.over = true; if (g.loan) { g.repaid = Math.min(g.cash, g.loan); g.cash -= g.repaid; } return g; }
  function lend(g) { g.loan = 300; g.cash += 200; return g; }
  function buy(g, k) { const it = SHOP[k]; if (!it || has(g, k) || g.cash < it.price) return false; g.cash -= it.price; g.shopSpent += it.price; g.up.push(k); return true; }

  function summary(g) {
    const sum = f => g.hist.reduce((a, h) => a + f(h), 0);
    const got = sum(h => Math.max(0, h.profit)), top = sum(h => Math.max(0, h.best.profit));
    const eff = top ? got / top : 0;
    const RANKS = [[.9, 'Leggenda della costa'], [.78, 'Maestro limonaio'], [.62, 'Bottegaio'], [.42, 'Ambulante'], [0, 'Garzone']];
    return {
      eff, rank: RANKS.find(r => eff >= r[0])[1], top, got,
      waste: sum(h => h.waste), missed: sum(h => h.missed), made: sum(h => h.cups), sold: sum(h => h.sold), unsold: sum(h => h.unsold), dry: sum(h => h.dry),
      over: g.hist.filter(h => h.stock && h.unsold / h.stock > .3).length, under: g.hist.filter(h => h.wanted && h.dry / h.wanted > .2).length,
      high: g.hist.filter(h => h.price - h.best.price >= 25).length, low: g.hist.filter(h => h.best.price - h.price >= 25).length,
      signs: sum(h => Math.max(0, h.signs - h.best.signs) * g.set.sign),
      bestDay: g.hist.reduce((a, h) => !a || h.profit > a.profit ? h : a, null),
    };
  }
  return { WEATHER, EVENTS, SHOP, MODES, BASE, PMAX, rng, newCode, dayCode, settingsFor, strong, newGame, hydrate, strip, buildWeek, crowd, resolve, best, unitCost, limits, valid, play, nextDay, finish, broke, lend, buy, summary, eventOf, signBoost };
})();
if (typeof module !== 'undefined') module.exports = Engine;
