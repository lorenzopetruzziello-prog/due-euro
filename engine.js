/* Limoniamo — motore di gioco.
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
  // il prezzo massimo segue i gradi, non il cielo: più caldo vuol dire sempre più disposti a pagare. Il cielo decide quanta gente passa
  const GRADI = [[17, 75], [21, 105], [25, 150], [29, 200], [33, 255], [37, 320]];
  const maxAt = t => { for (let i = 1; i < GRADI.length; i++) if (t <= GRADI[i][0]) { const [a, x] = GRADI[i - 1], [b, y] = GRADI[i]; return x + (y - x) * (Math.max(a, t) - a) / (b - a); } return GRADI[GRADI.length - 1][1]; };
  // taratura: la scala dei gradi rende di più, quindi passa un po' meno gente (nell'Estate sempre meno verso la fine, col suolo pubblico più leggero). La Maratona è ricca apposta
  const FOLLA = { base: .95, story: 1.05, cala: .28, grow: 1.15 }, SUOLO = 4.5;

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
  // giorni segnati sul calendario dell'estate (solo Maratona): si sanno in anticipo, così ti prepari
  const BIG = {
    nave: { good: true, name: 'Nave da crociera', head: 'Sbarca la nave da crociera', text: 'Gente quasi doppia (+80%) e un po\u2019 più disposta a spendere (+15%)', people: 1.8, wtp: 1.15, look: 'mercatino' },
    patrono: { good: true, name: 'Festa del patrono', head: 'È la festa del patrono', text: 'Gente più che doppia, portafogli aperti (+20%)', people: 2.2, wtp: 1.2, look: 'festa' },
    mareggiata: { good: false, name: 'Mareggiata', head: 'Mareggiata sul lungomare', text: 'Poca gente, e il mare rovina gli attrezzi', people: .7, look: 'vento' },
    ferragosto: { good: true, name: 'Ferragosto', head: 'È Ferragosto', text: 'Folla da record (+160%), pronta a spendere (+25%)', people: 2.6, wtp: 1.25, look: 'festa' },
    notte: { good: true, name: 'Notte bianca', head: 'Notte bianca, ultima sera d\u2019estate', text: 'Folla tripla e prezzi da stadio (+30%)', people: 3, wtp: 1.3, look: 'concerto' },
  };
  const ev = k => EVENTS[k] || BIG[k];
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
    // solo nella Maratona, dal giorno indicato
    cassetta: { name: 'Cassetta attrezzi', price: 1400, text: 'Gli attrezzi si consumano la metà e ripararli costa la metà', story: 4, solid: true },
    contratto: { name: 'Contratto col contadino', price: 2200, text: 'Per te i limoni smettono di rincarare: prima lo firmi, più risparmi', story: 5, lvl: 1, solid: true },
    tenda: { name: 'Tenda da pioggia', price: 1600, text: 'Con nuvole o temporale passa il 30% di gente in più', old: 'Con nuvole o temporale la gente paga il 20% in più', story: 6, lvl: 1 },
    cassaforte: { name: 'Cassaforte', price: 1200, text: 'I ladri se ne vanno a mani vuote', story: 8, lvl: 1, solid: true },
    menta: { name: 'Vaso di menta', price: 2400, text: 'Ogni giorno la gente paga il 10% in più', story: 10, lvl: 1, solid: true },
    carretto: { name: 'Secondo carretto', price: 5500, text: 'Il 35% di gente in più, tutti i giorni', story: 14, lvl: 2 },
    // solo nella Maratona, quando sei abbastanza famoso
    marchio: { name: 'Bottiglia col tuo nome', price: 9000, text: 'Ogni giorno la gente paga il 15% in più', lvl: 2 },
    pressa: { name: 'Pressa industriale', price: 14000, text: 'Ogni bicchiere costa 7 cent in meno', lvl: 3 },
    terrazza: { name: 'Terrazza coi tavolini', price: 18000, text: 'Il 45% di gente in più, tutti i giorni', lvl: 3 },
  };

  // listino della partita corta: in sette giorni un attrezzo deve potersi ripagare anche se lo compri a metà settimana
  const SETTIMANA = { ombrellone: 150, frigo: 250, radio: 300, spremitore: 400, ghiaccio: 600, insegna: 900 };
  const priceOf = (g, k) => g.set.gradi && !long(g.set) && g.set.days <= 7 && SETTIMANA[k] ? SETTIMANA[k] : SHOP[k].price;

  // ---------- modalità ----------
  const BASE = {
    days: 7, cash: 200, cost: 20, sign: 30, events: 2, eventsWhen: 'mattina', strong: false,
    off: [], forecast: 'affidabili', fame: true, shop: true, rewind: false, story: false, grow: false,
    gradi: true, // false: partite e sfide nate prima della Versione 9, che finiscono con le regole di allora
  };
  const MODES = {
    classica: { name: 'Classica', text: 'Sette giorni, due imprevisti, bottega e fama.', set: {} },
    purista: { name: 'Purista', text: 'Solo meteo, prezzo e testa. Previsioni esatte, nessun imprevisto.', set: { events: 0, forecast: 'esatte', fame: false, shop: false } },
    follia: { name: 'Follia', text: 'Un imprevisto esagerato ogni giorno.', set: { events: 7, strong: true } },
    maratona: { name: 'Maratona', text: 'Trenta giorni per diventare famoso: più ti conoscono, più vendi e più caro puoi vendere.', set: { days: 30, grow: true } },
    estate: { name: 'Estate intera', text: 'La più dura. Cinque capitoli: tutto rincara, gli attrezzi si rompono e puoi perdere quello che hai.', set: { days: 30, story: true } },
    maratona1: { name: 'Maratona breve', text: 'Trenta giorni con le regole semplici.', set: { days: 30, forecast: 'affidabili', gradi: false } }, // la vecchia Maratona: resta per le sfide già create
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
    if (long(s)) summer(code, s, days, deck);
    return days;
  }

  // ---------- l'estate: capitoli, rincari, usura, bivi ----------
  const sd = (g, i = g.day) => i * 30 / g.set.days; // giorno "estivo": l'estate si adatta a partite più corte
  const CHAPTERS = [
    { ic: 'sole', name: 'Si apre', text: 'Due euro e tanta sete. Fatti conoscere.', list: ['I limoni rincarano poco alla volta', 'Dal quinto giorno il Comune chiede il suolo pubblico, ogni sera'] },
    { ic: 'gente', name: 'Il paese ti nota', text: 'Passa più gente, e più gente ti chiede qualcosa.', list: ['Il suolo pubblico costa di più ogni giorno', 'Gli attrezzi cominciano a consumarsi: tienili d\u2019occhio in bottega'] },
    { ic: 'caldo', name: 'Alta stagione', text: 'I guadagni crescono. Anche i guai.', list: ['Più imprevisti, e non tutti gentili', 'Alla fine del capitolo arriva la mareggiata: chi ha attrezzi rischia'] },
    { ic: 'torrido', name: 'Agosto non perdona', text: 'Tutto costa caro e un giorno sbagliato si sente.', list: ['Se una sera non paghi il suolo pubblico, il Comune si prende un attrezzo', 'In fondo c\u2019è Ferragosto: la folla più grande dell\u2019estate'] },
    { ic: 'corona', name: 'Gran finale', text: 'Sei giorni per mettere al sicuro la stagione.', list: ['Affitto e limoni al massimo', 'L\u2019ultima sera è la Notte bianca: tieni i soldi per riempire il boccione'] },
  ];
  const chapter = (g, i = g.day) => g.set.story ? Math.min(4, Math.floor(i * 5 / g.set.days)) : -1;
  const inflation = (g, i = g.day) => g.lock !== null && g.lock !== undefined && g.up.includes('contratto') ? g.lock : Math.floor(sd(g, i) * (g.set.story ? .7 : .3));
  const rent = (g, i = g.day) => !g.set.story || i <= g.freeTill || sd(g, i) < 4 ? 0 : Math.round((g.set.gradi ? SUOLO : 7) * Math.pow(sd(g, i) - 3, 2.2) / 10) * 10;
  const live = (g, i) => g.fx.filter(f => i >= f.from && i <= f.to), fxMul = (g, k, i = g.day) => live(g, i).reduce((a, f) => a * (f[k] || 1), 1), fxSum = (g, k, i = g.day) => live(g, i).reduce((a, f) => a + (f[k] || 0), 0);
  const shut = g => !!g.set.story && g.shut === g.day;
  const long = x => !!(x.story || x.grow);
  const listed = (g, k) => { const i = SHOP[k]; return (!i.needs || !!g.set[i.needs]) && ((i.story === undefined && i.lvl === undefined) || (!!g.set.story && i.story !== undefined) || (!!g.set.grow && i.lvl !== undefined)); };
  const unlocked = (g, k) => { const i = SHOP[k]; return i.story === undefined && i.lvl === undefined ? true : listed(g, k) && (g.set.story ? sd(g) >= i.story : g.lvl >= i.lvl); };
  // la fama nella Maratona: arriva a 4 invece che a 1,5, porta folla e alza i prezzi accettati
  const LEVELS = [[0, 'Il chiosco sotto casa'], [1.3, 'Famoso nel quartiere'], [1.8, 'Famoso in città'], [2.4, 'Famoso su tutta la costa'], [3.1, 'Leggenda della limonata']];
  const fameMax = g => g.set.grow ? 4 : 1.5, level = f => LEVELS.filter(l => f >= l[0]).length - 1;
  const luck = (g, k) => rng(`sorte-${g.code}-${g.day}-${k}`)();
  const cents = (v, st = 50) => Math.round(v / st) * st;

  // calendario: cinque giorni segnati, imprevisti sempre più fitti, un bivio ogni quattro giorni circa
  function summer(code, s, days, deck) {
    const r = rng('estate-' + code), n = s.days, mark = {}, last = c => Math.ceil((c + 1) * n / 5) - 1;
    ['nave', 'patrono', 'mareggiata', 'ferragosto', 'notte'].forEach((k, c) => { if (k !== 'mareggiata' || s.story) mark[last(c)] = k; });
    let bag = []; const prev = [];
    days.forEach((d, i) => {
      d.event = null; const a = r(), b = r();
      if (mark[i]) {
        d.event = mark[i]; d.big = true; const w = { mareggiata: 'temporale', ferragosto: 'torrido', notte: 'caldo' }[mark[i]];
        if (w) { d.forecast = d.real = w; d.risk = 0; d.alt = w; d.ftemp = d.temp = Math.round(WEATHER[w].t[0] + b * (WEATHER[w].t[1] - WEATHER[w].t[0])); } return;
      }
      if (!s.events || !deck.length || i < 1) return; const c = Math.floor(i * 5 / n), p = Math.min(.95, [.18, .27, .36, .43, .5][c] * s.events / 2); if (a >= p) return;
      if (!bag.length) { bag = [...deck]; for (let x = bag.length - 1; x > 0; x--) { const j = Math.floor(r() * (x + 1)); [bag[x], bag[j]] = [bag[j], bag[x]]; } }
      const j = bag.findIndex(k => !EVENTS[k].big && !(k === 'vigile' && i < 3) && !prev.includes(k)); if (j < 0) return; d.event = bag.splice(j, 1)[0]; prev.push(d.event); if (prev.length > 3) prev.shift();
    });
    // bivi: mai lo stesso due volte, mai nei giorni segnati (la mareggiata ha il suo)
    const cards = Object.keys(BIVI).filter(k => k !== 'mare' && (s.fame || !BIVI[k].fame) && (!BIVI[k].only || s[BIVI[k].only])); for (let x = cards.length - 1; x > 0; x--) { const j = Math.floor(r() * (x + 1)); [cards[x], cards[j]] = [cards[j], cards[x]]; }
    const m = Math.min(cards.length, Math.max(1, Math.round(n * 7 / 30))), gap = (n - 2) / m;
    for (let x = 0; x < m; x++) { let i = Math.round(1 + gap * (x + .35 + r() * .5)); while (i < n && (mark[i] || days[i].bivio)) i++; if (i < n - 1) days[i].bivio = cards[x]; }
    if (s.story) days[last(2)].bivio = 'mare';
  }

  const addFx = (g, k, len, f) => g.fx.push({ k, from: g.day, to: g.day + len - 1, ...f }), stake = g => Math.max(200, cents(g.cash * .25)), bump = (g, v) => { g.fame = Math.round(Math.min(fameMax(g), Math.max(.6, g.fame + v * (g.set.grow ? g.fame : 1))) * 1000) / 1000; };
  const E2 = c => (c / 100).toFixed(2).replace('.', ',') + ' €';
  // ogni bivio: testo, due scelte con le conseguenze scritte in chiaro, effetti
  const BIVI = {
    zio: { ic: 'moneta', head: 'Lo zio Carmine ha un affare', text: g => `Vuole ${E2(stake(g))} per un carico di meloni. Dice che è sicuro. Lo dice sempre.`, a: ['Dagli i soldi', g => `6 volte su 10 tra tre giorni ti rende ${E2(cents(stake(g) * 2.4))}. Altrimenti niente`], b: ['Digli di no', () => 'Resti con i tuoi soldi e un pranzo in silenzio'], can: g => g.cash >= stake(g) + 100, yes: g => { const x = stake(g); g.cash -= x; g.later.push({ day: Math.min(g.set.days - 1, g.day + 3), k: 'zio', win: luck(g, 'zio') < .6 ? cents(x * 2.4) : 0 }); } },
    giornale: { fame: true, ic: 'taccuino', head: 'Una giornalista vuole assaggiare', text: () => 'Scrive per il giornale locale. Ha sete e una penna in mano.', a: ['Offri tu', () => 'Ti costa 4 €, la fama sale parecchio'], b: ['Falle il conto', () => 'Incassi 3 €, ma ne scriverà'], can: g => g.cash >= 450, yes: g => { g.cash -= 400; bump(g, .2); }, no: g => { g.cash += 300; bump(g, -.12); } },
    verdi: { fame: true, ic: 'limoni', head: 'Limoni acerbi sottocosto', text: () => 'Un tizio col furgone vende limoni verdi. Costano poco, e si sente.', a: ['Comprali', () => 'Per 4 giorni ogni bicchiere costa 8 cent in meno, ma la fama cala'], b: ['Lascia stare', () => 'Continui con i tuoi limoni'], yes: g => { addFx(g, 'verdi', 4, { cost: -8 }); bump(g, -.13); } },
    pullman: { ic: 'gita', head: 'Un pullman chiede lo sconto', text: () => 'Cinquanta turisti, una guida che contratta e tanto caldo.', a: ['Accetta', () => 'Oggi e domani il 60% di gente in più, ma paga il 20% in meno'], b: ['Prezzo pieno', () => 'Vanno a bere altrove'], yes: g => addFx(g, 'pullman', 2, { people: 1.6, wtp: .8 }) },
    sagra: { ic: 'mercatino', head: 'Un posto alla sagra', text: g => `Il sindaco ti offre lo spazio migliore per tre giorni, a ${E2(cents(600 + sd(g) * 55))}.`, a: ['Prendilo', () => 'Per 3 giorni il 45% di gente in più'], b: ['Resta dove sei', () => 'Risparmi, e guardi la folla da lontano'], can: g => g.cash >= cents(600 + sd(g) * 55) + 100, yes: g => { g.cash -= cents(600 + sd(g) * 55); addFx(g, 'sagra', 3, { people: 1.45 }); } },
    nipote: { only: 'story', ic: 'gente', head: 'Tuo nipote vuole aiutarti', text: () => 'Chiama i clienti che è un piacere. Con gli attrezzi, meno.', a: ['Fallo lavorare', () => 'Per 5 giorni il 20% di gente in più, ma gli attrezzi si consumano il triplo'], b: ['Mandalo al mare', () => 'Attrezzi al sicuro'], yes: g => addFx(g, 'nipote', 5, { people: 1.2, wear: 3 }) },
    ladro: { ic: 'occhio', head: 'Gira un ladro in paese', text: g => has(g, 'cassaforte') ? 'Ha già svuotato due chioschi. Tu però hai la cassaforte.' : 'Ha già svuotato due chioschi. Il tuo è il prossimo?', a: ['Dormi al chiosco', () => 'Soldi al sicuro, ma oggi sei stanco: il 25% di gente in meno'], b: ['Vai a casa', g => has(g, 'cassaforte') ? 'La cassaforte non si apre: non rischi niente' : '4 volte su 10 stanotte sparisce un terzo della cassa'], yes: g => addFx(g, 'sonno', 1, { people: .75 }), no: g => { g.thief = g.day; } },
    gara: { ic: 'corsa', head: 'Il rivale ti sfida', text: g => `Scommette ${E2(stake(g))} che oggi non vendi ${target(g)} bicchieri.`, a: ['Accetta', g => `Se ne vendi almeno ${target(g)} vinci ${E2(stake(g))}, altrimenti li perdi`], b: ['Ignoralo', () => 'Che parli pure'], can: g => g.cash >= stake(g) + 300, yes: g => { g.bet = { day: g.day, n: target(g), x: stake(g) }; } },
    ricetta: { ic: 'goccia', head: 'La ricetta segreta', text: () => 'Nonna Pina apre il quaderno: scorza grattugiata e un pizzico di sale.', a: ['Usa la ricetta', () => 'Per sempre: ogni bicchiere costa 3 cent in più, la gente paga l\u20198% in più'], b: ['Tieni la tua', () => 'Lei annuisce. Se lo ricorderà'], yes: g => addFx(g, 'ricetta', 999, { cost: 3, wtp: 1.08 }) },
    comune: { only: 'story', ic: 'vigile', head: 'Il Comune propone un patto', text: g => `Paghi subito ${E2(prepay(g))} e per 5 giorni non versi il suolo pubblico.`, a: ['Paga in anticipo', g => `Risparmi ${E2(owed(g) - prepay(g))}, se resti in piedi`], b: ['Paga giorno per giorno', () => 'Ti tieni i soldi in tasca adesso'], can: g => prepay(g) > 0 && g.cash >= prepay(g) + 200, yes: g => { g.cash -= prepay(g); g.freeTill = g.day + 4; } },
    tv: { only: 'grow', fame: true, ic: 'passaparola', head: 'Chiama la televisione', text: g => `Un programma di cucina ti vuole in puntata. Viaggio e vestito a carico tuo: ${E2(stake(g))}.`, a: ['Vai in puntata', () => '7 volte su 10 la fama fa un balzo. Altrimenti ti tagliano al montaggio'], b: ['Resta al chiosco', () => 'I clienti non aspettano'], can: g => g.cash >= stake(g) + 200, yes: g => { g.cash -= stake(g); g.later.push({ day: Math.min(g.set.days - 1, g.day + 1), k: 'tv', win: luck(g, 'tv') < .7 ? 1 : 0 }); } },
    mare: { ic: 'vento', head: 'Arriva la mareggiata', text: g => tools(g).length ? `Onde fin sulla terrazza. Hai ${tools(g).length === 1 ? 'un attrezzo' : tools(g).length + ' attrezzi'} da salvare.` : 'Onde fin sulla terrazza. Per fortuna hai poco da perdere.', a: ['Chiudi e metti al riparo', () => 'Oggi non vendi niente, gli attrezzi si salvano'], b: ['Resta aperto', () => 'I pochi che passano pagano il 40% in più, ma stanotte il mare rovina gli attrezzi'], yes: g => { g.shut = g.day; }, no: g => { addFx(g, 'mare', 1, { wtp: 1.4 }); g.storm = g.day; } },
  };
  const owed = g => { let t = 0; for (let i = g.day; i < Math.min(g.set.days, g.day + 5); i++) t += rent({ ...g, freeTill: -1 }, i); return t; }, prepay = g => cents(owed(g) * .65, 10), target = g => Math.max(5, Math.round(best(g).sold * .85));
  const tools = g => g.up.filter(k => !SHOP[k].solid);
  const bivio = g => { if (!long(g.set) || g.over || g.asked === g.day) return null; const d = g.week[g.day], k = d && d.bivio; return k ? k : null; };
  function card(g) { const k = bivio(g); if (!k) return null; const c = BIVI[k]; return { k, ic: c.ic, head: c.head, text: c.text(g), a: { t: c.a[0], s: c.a[1](g), ok: !c.can || c.can(g) }, b: { t: c.b[0], s: c.b[1](g) } }; }
  function choose(g, yes) { const k = bivio(g); if (!k) return false; const c = BIVI[k]; if (yes && c.can && !c.can(g)) return false; if (yes) c.yes(g); else if (c.no) c.no(g); g.asked = g.day; return true; }

  // attrezzi: si consumano ogni notte, sotto metà vita possono rompersi
  const breakRisk = (g, k) => g.hp && g.hp[k] > 0 && g.hp[k] <= 50 ? Math.min(.6, (55 - g.hp[k]) / 110) : 0;
  function repairCost(g, k) { if (!g.hp || g.hp[k] === undefined || g.hp[k] >= 100) return 0; const p = SHOP[k].price * (has(g, 'cassetta') ? .5 : 1); return Math.max(50, cents(g.hp[k] === 0 ? p * .6 : p * .32 * (100 - g.hp[k]) / 100, 10)); }
  function repair(g, k) { const c = repairCost(g, k); if (!c || !g.up.includes(k) || g.cash < c) return false; g.cash -= c; g.shopSpent += c; g.hp[k] = 100; return true; }
  // tutti in un colpo: i prezzi non dipendono l'uno dall'altro, quindi il totale è la somma
  const worn = g => g.hp ? g.up.filter(k => repairCost(g, k) > 0) : [], repairSum = g => worn(g).reduce((a, k) => a + repairCost(g, k), 0);
  function repairAll(g) { const l = worn(g); if (!l.length || g.cash < repairSum(g)) return false; for (const k of l) repair(g, k); return true; }
  // la sera: scommessa e suolo pubblico non pagato
  function dusk(g, rec) {
    if (g.bet && g.bet.day === g.day) { const w = rec.sold >= g.bet.n, x = w ? g.bet.x : -Math.min(g.cash, g.bet.x); g.cash += x; rec.bet = { n: g.bet.n, x }; if (w) g.won = true; g.bet = null; }
    if (rec.unpaid > 0) { const k = [...g.up].sort((a, b) => SHOP[b].price - SHOP[a].price)[0]; if (k) { g.up = g.up.filter(x => x !== k); delete g.hp[k]; if (k === 'contratto') g.lock = null; rec.seized = k; } }
    rec.cash = g.cash;
  }
  // la notte: quello che trovi al mattino
  function night(g) {
    g.news = []; const say = (ic, good, t) => g.news.push({ ic, good, t }); if (g.day >= g.set.days - 1) return;
    if (g.storm === g.day) { for (const k of tools(g)) g.hp[k] = Math.max(0, g.hp[k] - 45); if (tools(g).length) say('vento', false, 'Il mare ha rovinato gli attrezzi: controllali in bottega.'); }
    if (g.thief === g.day && !has(g, 'cassaforte') && luck(g, 'ladro') < .4) { const x = cents(g.cash / 3, 10); g.cash -= x; say('occhio', false, `Il ladro è passato: mancano ${E2(x)}.`); } else if (g.thief === g.day) say('occhio', true, has(g, 'cassaforte') ? 'Il ladro ha trovato la cassaforte e ha rinunciato.' : 'Il ladro non si è visto. Per questa volta.');
    if (g.set.grow) { const l = level(g.fame); if (l > g.lvl) { g.lvl = l; const nw = Object.keys(SHOP).filter(k => SHOP[k].lvl === l && listed(g, k)).map(k => SHOP[k].name); say('corona', true, `${LEVELS[l][1]}!${nw.length ? ` In bottega: ${nw.join(', ')}.` : ' Più in alto di così non si va.'}`); } }
    if (g.set.story) { const w = (5.4 + 3.4 * sd(g) / 29) * fxMul(g, 'wear') * (has(g, 'cassetta') ? .5 : 1);
    for (const k of tools(g)) { if (!g.hp[k]) continue; const risk = breakRisk(g, k); g.hp[k] = Math.max(1, Math.round(g.hp[k] - w * (.7 + .6 * luck(g, 'usura-' + k)))); if (luck(g, 'rotto-' + k) < risk) { g.hp[k] = 0; say('rotella', false, `${SHOP[k].name}: si è rotto stanotte.`); } } }
    for (const l of g.later) if (l.day === g.day + 1 && l.k === 'tv') { if (l.win) { bump(g, .25); say('passaparola', true, 'La puntata è andata in onda: la fama è volata.'); } else say('passaparola', false, 'Ti hanno tagliato al montaggio. Si vede solo il gomito.'); } else if (l.day === g.day + 1) { if (l.win) { g.cash += l.win; say('moneta', true, `Lo zio Carmine è tornato con ${E2(l.win)}. Non ci credeva nemmeno lui.`); } else say('moneta', false, 'Lo zio Carmine non risponde più al telefono. I meloni nemmeno.'); }
    if (g.loan && g.cash >= g.loan * 4) { g.cash -= g.loan; say('cuore', true, `Nonna Pina si è ripresa i suoi ${E2(g.loan)}. Se serve, è di nuovo pronta ad aiutarti.`); g.loan = 0; }
    g.later = g.later.filter(l => l.day > g.day + 1); g.fx = g.fx.filter(f => f.to > g.day);
  }
  const ahead = g => { if (!long(g.set)) return null; for (let i = g.day + 1; i <= Math.min(g.set.days - 1, g.day + 3); i++) if (g.week[i].big) return { n: i - g.day, k: g.week[i].event }; return null; };

  // ---------- la folla di un giorno ----------
  const signBoost = (n, mult) => 1 + .6 * (1 - Math.pow(.62, n)) * mult;
  const has = (g, k) => g.up.includes(k) && !(g.hp && g.hp[k] === 0); // un attrezzo rotto non serve
  const NONE = {};
  const eventOf = (g, i) => { const k = g.week[i] && g.week[i].event; return k ? strong(ev(k), g.set.strong) : NONE; };

  function unitCost(g, i = g.day) { return Math.max(5, g.set.cost + (eventOf(g, i).cost || 0) - (has(g, 'spremitore') ? 5 : 0) - (has(g, 'pressa') ? 7 : 0) + (long(g.set) ? inflation(g, i) + fxSum(g, 'cost', i) : 0)); }

  function crowd(g) {
    const d = g.week[g.day], w = WEATHER[d.real], e = eventOf(g, g.day);
    const mid = (w.t[0] + w.t[1]) / 2;
    let base = w.people * (1 + (d.temp - mid) * .025) * (e.people || 1);
    if (g.set.gradi) base *= g.set.story ? FOLLA.story - FOLLA.cala * sd(g) / 29 : g.set.grow ? FOLLA.grow : FOLLA.base;
    if (g.set.fame) base *= g.fame;
    if (has(g, 'insegna')) base *= 1.2;
    if (has(g, 'ombrellone') && (d.real === 'nuvoloso' || d.real === 'temporale')) base *= 1.4;
    let max = (g.set.gradi ? maxAt(d.temp) : w.max * (1 + (d.temp - mid) * .015)) * (e.wtp || 1);
    if (has(g, 'ghiaccio') && d.temp >= 27) max *= 1.15;
    if (long(g.set)) {
      base *= shut(g) ? 0 : (g.set.story ? 1 + .2 * sd(g) / 29 : 1) * fxMul(g, 'people') * (has(g, 'carretto') ? 1.35 : 1) * (has(g, 'terrazza') ? 1.45 : 1);
      if (g.set.grow) max *= (1 + .13 * (g.fame - 1)) * (has(g, 'marchio') ? 1.15 : 1);
      const riparo = has(g, 'tenda') && (d.real === 'nuvoloso' || d.real === 'temporale'); if (riparo && g.set.gradi) base *= 1.3;
      max *= fxMul(g, 'wtp') * (has(g, 'menta') ? 1.1 : 1) * (riparo && !g.set.gradi ? 1.2 : 1);
    }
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
    const due = rent(g), paid = Math.min(due, Math.max(0, g.cash - spendCups - spendSigns + income - fee));
    const profit = income - spendCups - spendSigns - fee - paid;
    return { people, passed: n, wanted: sold + dry, sold, dear, dry, unsold: left, stolen, stock, unit, spendCups, spendSigns, income, fee, rent: paid, unpaid: due - paid, profit };
  }

  // la mossa migliore possibile, con la stessa folla e gli stessi soldi in tasca
  function best(g, c = crowd(g)) {
    const unit = unitCost(g), e = c.e, due = rent(g);
    let b = { cups: 0, price: 100, signs: 0, profit: -Infinity };
    const consider = (cups, price, signs, sold) => {
      const gross = sold * price - cups * unit - signs * g.set.sign;
      const fee = Math.min(e.fee || 0, Math.max(0, g.cash + gross));
      const net = gross - fee - Math.min(due, Math.max(0, g.cash + gross - fee));
      if (net > b.profit) b = { cups, price, signs, sold, profit: net };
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
    if (long(s)) Object.assign(g, { ...(s.story ? { hp: {} } : { lvl: 0 }), fx: [], later: [], news: [], lock: null, freeTill: -1, asked: -1 });
    g.week = buildWeek(g.code, s);
    return g;
  }
  const hydrate = g => (g.week = buildWeek(g.code, g.set), g);
  const strip = g => { const { week, ...rest } = g; return rest; };

  const limits = g => { const u = unitCost(g); return { maxCups: shut(g) ? 0 : Math.min(9999, Math.floor(g.cash / u)), unit: u }; };
  const valid = (g, d) => d.cups >= 0 && d.signs >= 0 && d.signs <= 10 && d.price >= 5 && d.price <= PMAX && d.cups * unitCost(g) + d.signs * g.set.sign <= g.cash && !(shut(g) && d.cups + d.signs > 0) && !bivio(g);

  // gioca il giorno: restituisce il resoconto e aggiorna la partita
  function play(g, dec) {
    const c = crowd(g), res = resolve(g, dec, c), b = best(g, c), d = g.week[g.day];
    const before = { cash: g.cash, fame: g.fame, carry: g.carry };
    g.cash += res.profit;
    let df = 0;
    if (g.set.fame) {
      if (res.passed) {
        const refused = res.dear / res.passed;
        const w = g.set.grow ? g.fame : 1; // da famoso servono più clienti serviti per salire, e una delusione costa di più
        df += (g.set.grow ? .11 : .06) * Math.min(1, res.sold / (12 * w)) * (has(g, 'radio') ? (g.set.grow ? 1.4 : 2) : 1);
        if (res.wanted) df -= .12 * res.dry / res.wanted * w * (g.set.grow ? 1.5 : 1);
        if (refused > .62) df -= .14 * (refused - .62) / .38 * w * (g.set.grow ? 1.5 : 1);
        else if (refused < .35 && res.sold > 4) df += .02 * w;
      }
      if (!res.stock) df = -.03;
      g.fame = Math.round(Math.min(fameMax(g), Math.max(.6, g.fame + df)) * 1000) / 1000;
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
    if (long(g.set)) { const t = b.profit + res.rent + res.unpaid; rec.eff = t > 0 ? Math.max(0, Math.min(1, (res.profit + res.rent) / t)) : 1; dusk(g, rec); } // l'affitto non dipende da come giochi il giorno
    g.hist.push(rec);
    return { rec, people };
  }
  const broke = g => g.cash < unitCost(g, Math.min(g.day, g.week.length - 1)) && !g.carry;
  function nextDay(g) { if (long(g.set)) night(g); g.day++; if (g.day >= g.set.days) finish(g); return g; }
  function finish(g) { g.over = true; if (g.loan) { g.repaid = Math.min(g.cash, g.loan); g.cash -= g.repaid; } return g; }
  // nell'estate la nonna presta di più e convince il Comune ad aspettare due sere
  const loanOf = g => g.set.story ? 200 + cents(rent(g), 100) : 200, backOf = g => Math.round(loanOf(g) * 1.5);
  function lend(g) { const x = loanOf(g); g.loan = backOf(g); g.cash += x; if (g.set.story) g.freeTill = Math.max(g.freeTill, g.day + 1); return g; }
  function buy(g, k) { const it = SHOP[k]; if (!it || g.up.includes(k) || g.cash < priceOf(g, k) || !unlocked(g, k)) return false; if (k === 'contratto') g.lock = inflation(g, g.day); const p = priceOf(g, k); g.cash -= p; g.shopSpent += p; g.up.push(k); if (g.hp && !it.solid) g.hp[k] = 100; return true; }

  function summary(g) {
    const sum = f => g.hist.reduce((a, h) => a + f(h), 0);
    const st = long(g.set), got = sum(h => Math.max(0, h.profit + (st ? h.rent : 0))), top = sum(h => Math.max(0, h.best.profit + (st ? h.rent + h.unpaid : 0)));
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
  return { maxAt, priceOf, LEVELS, level, fameMax, listed, long, ev, BIG, CHAPTERS, chapter, sd, rent, inflation, live, shut, unlocked, bivio, card, choose, tools, breakRisk, repairCost, repair, worn, repairSum, repairAll, ahead, loanOf, backOf, has, WEATHER, EVENTS, SHOP, MODES, BASE, PMAX, rng, newCode, dayCode, settingsFor, strong, newGame, hydrate, strip, buildWeek, crowd, resolve, best, unitCost, limits, valid, play, nextDay, finish, broke, lend, buy, summary, eventOf, signBoost };
})();
if (typeof module !== 'undefined') module.exports = Engine;
