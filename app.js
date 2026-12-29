/* Limoniamo — interfaccia, salvataggi, nonna. Il modello sta in engine.js, la piazza in scene.js. */
{
  const E = Engine, $ = id => document.getElementById(id), KEY = 'due-euro-v1';
  const eur = c => (c < 0 ? '−' : '') + (Math.abs(c) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '\u00a0€';
  const signed = c => (c > 0 ? '+' : '') + eur(c), pct = v => Math.round(v * 100) + '%';
  const n1 = (n, s, p) => n + ' ' + (n === 1 ? s : p), pick = a => a[Math.floor(Math.random() * a.length)];
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  // ---------- salvataggio: subito nel browser, poi nello spazio privato della persona ----------
  const blank = () => ({ v: 1, at: 0, mode: 'classica', custom: null, prefs: { music: true, fx: true, nonna: 'schietta', fast: false }, game: null, records: {}, medals: {}, codes: [], stats: { games: 0, sold: 0, cat: 0 }, me: { id: Duel.newId(), name: '' }, duels: {} });
  let store = blank(), cloud = null, cloudT = 0, writing = false, again = false;
  const adopt = o => { const b = blank(); return o && o.v === 1 ? { ...b, ...o, prefs: { ...b.prefs, ...o.prefs }, stats: { ...b.stats, ...o.stats }, records: o.records || {}, medals: o.medals || {}, codes: o.codes || [], me: { ...b.me, ...o.me }, duels: o.duels || {} } : b; };
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
  function save() {
    store.at = Date.now(); store.game = G && !G.over ? E.strip(G) : null; if (store.game && G.duel && store.duels[G.duel]) store.duels[G.duel].game = store.game;
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* memoria del browser non disponibile */ }
    clearTimeout(cloudT); cloudT = setTimeout(push, 900);
  }
  async function push() { if (!cloud) return; if (writing) { again = true; return; } writing = true; try { await cloud.set({ json: JSON.stringify(store) }); } catch (e) { /* riprova al prossimo salvataggio */ } writing = false; if (again) { again = false; push(); } }
  function merge(a, b) { // due dispositivi: tiene i record migliori e tutte le medaglie
    const newer = (b.at || 0) > (a.at || 0) ? b : a, out = { ...newer, medals: { ...a.medals, ...b.medals }, records: { ...a.records }, codes: [...new Set([...a.codes, ...b.codes])].slice(-80), stats: {}, duels: { ...a.duels, ...b.duels } };
    for (const k in b.records) if (!out.records[k] || (b.records[k].code !== out.records[k].code && k === 'giorno' ? b.at > a.at : b.records[k].cash > out.records[k].cash)) out.records[k] = b.records[k];
    for (const k of ['games', 'sold', 'cat']) out.stats[k] = Math.max(a.stats[k] || 0, b.stats[k] || 0); return out;
  }
  async function connect() {
    if (!window.claude || !claude.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
      const doc = db.doc(`data/users/${id}/gioco/salvataggio`), snap = await doc.get(); if (snap.metadata && snap.metadata.fromCache && !snap.exists) return;
      if (snap.exists) { let far = null; try { far = JSON.parse(snap.data().json); } catch (e) { /* salvataggio illeggibile: resta quello locale */ } if (far) { const inPlay = view !== 'home', mine = store.game; store = merge(store, adopt(far)); if (inPlay) store.game = mine; else { G = null; if (store.game && !store.game.over) G = E.hydrate(store.game); home(); applyPrefs(); } } }
      cloud = doc; if (store.at) push();
    } catch (e) { /* senza account il gioco resta sul dispositivo */ }
  }

  // ---------- stato ----------
  let G = null, view = 'home', dec = { cups: 6, price: 100, signs: 1 }, lastPlay = null, undo = null;
  const setFor = m => m === 'mia' ? { ...E.settingsFor('classica'), ...(store.custom || {}) } : E.settingsFor(m);
  const finger = s => { let h = 5381; for (const ch of JSON.stringify(Object.keys(s).sort().map(k => s[k]))) h = (h * 33 ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
  const recKey = (m, s) => m === 'mia' ? 'mia-' + finger(s) : m === 'maratona' && s.grow ? 'maratona2' : m; // la vecchia Maratona aveva altre regole
  const modeName = m => m === 'mia' ? 'Su misura' : E.MODES[m].name;
  const lookOf = k => k && E.BIG[k] ? E.BIG[k].look : k, scenario = g => ({ up: [...g.up], bad: g.hp ? g.up.filter(k => g.hp[k] === 0) : [] }), act = t => { G.buf = (G.buf || '') + t; };
  // al mattino i prezzi del mercato si vedono sempre; il resto può essere una sorpresa
  const evOf = (g, i = g.day) => g.week[i] && g.week[i].event;
  const evSeen = g => { const e = evOf(g); return e && (g.set.eventsWhen === 'mattina' || E.ev(e).cost || E.BIG[e]) ? e : null; };

  // ---------- viste ----------
  function show(v) { view = v; for (const s of ['home', 'plan', 'live', 'report', 'final']) $(s).hidden = s !== v; $('logo').hidden = v !== 'home'; $('plate').hidden = v === 'home'; $('body').scrollTop = 0; hud(); requestAnimationFrame(frame); }
  function frame() {
    const w = innerWidth, h = innerHeight, wide = w >= 860, el = $('panel'), gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap')) || 0, p = { top: h + gap - el.offsetHeight, left: w - 24 - el.offsetWidth }, hb = view === 'home' ? $('logo').getBoundingClientRect().bottom - (wide ? 40 : 2) : $('hud').getBoundingClientRect().bottom;
    if (document.body.classList.contains('intro')) { const u = h * .1 + $('logo').offsetHeight; return Scene.region({ l: 0, t: Math.min(u, h * .4), r: w, b: h + gap - Math.max(64, h * .1) }); }
    Scene.region(wide ? { l: 0, t: Math.min(hb, h * .4), r: p.left - 10, b: h } : { l: 0, t: Math.min(hb, p.top - 150), r: w, b: p.top + 4 });
  }
  let cashShown = 200, cashRaf = 0;
  function hud() {
    if (!G) return; const h = G.set.days, d = Math.min(G.day + 1, h);
    $('dayn').textContent = `Giorno ${d} di ${h}`;
    $('track').innerHTML = h <= 14 ? Array.from({ length: h }, (_, i) => `<i class="${i < G.day ? 'done' : i === G.day ? 'now' : ''}"></i>`).join('') : `<i class="done" style="flex:${G.day}"></i><i style="flex:${h - G.day}"></i>`;
    const f = (G.fame - .6) / (E.fameMax(G) - .6) * 5; $('fame').innerHTML = G.set.fame ? Array.from({ length: 5 }, (_, i) => Art.lemonDot(Math.round(Math.max(0, Math.min(1, f - i)) * 4) / 4)).join('') : ''; $('fame').setAttribute('aria-label', G.set.fame ? `Fama ${f.toFixed(1)} su 5` : ''); $('fame').setAttribute('role', 'img');
    cancelAnimationFrame(cashRaf); const from = cashShown, to = G.cash, t0 = performance.now(); if (Math.abs(to - from) < 1) { $('cash').textContent = eur(to); cashShown = to; return; }
    const step = t => { const q = Math.min(1, (t - t0) / 600); cashShown = Math.round(from + (to - from) * (1 - Math.pow(1 - q, 3))); $('cash').textContent = eur(cashShown); if (q < 1) cashRaf = requestAnimationFrame(step); }; cashRaf = requestAnimationFrame(step);
  }
  let toastT = 0; const toast = (h, ms = 2600) => { // sempre sopra a tutto, anche ai fogli aperti
    const el = $('toast'); el.innerHTML = h; clearTimeout(toastT); if (el.showPopover) { try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); void el.offsetWidth; } catch (e) { /* browser senza popover: resta un avviso normale */ } }
    el.classList.add('on'); toastT = setTimeout(() => { el.classList.remove('on'); toastT = setTimeout(() => { try { el.hidePopover && el.hidePopover(); } catch (e) { /* già chiuso */ } }, 260); }, ms);
  };

  // ---------- copertina ----------
  const MODEKEYS = ['classica', 'purista', 'follia', 'maratona', 'estate', 'giorno', 'mia'];
  const MODEART = { classica: 'limoni', purista: 'sole', follia: 'concerto', maratona: 'corona', estate: 'ferragosto', maratona1: 'corsa', giorno: 'calendario', mia: 'rotella' };
  const modeText = m => { const s = setFor(m); return m === 'mia' ? `${n1(s.days, 'giorno', 'giorni')}, ${eur(s.cash)} in tasca, ${s.events ? n1(s.events, 'imprevisto', 'imprevisti') + ' a settimana' : 'nessun imprevisto'}.` : E.MODES[m].text; };
  function recordOf(m) { const r = store.records[recKey(m, setFor(m))]; return r && (m !== 'giorno' || r.code === E.dayCode()) ? `Record ${eur(r.cash)}` : m === 'giorno' && store.codes.includes(E.dayCode()) ? 'Già iniziata oggi: vale come allenamento' : ''; }
  const modeCard = (m, end) => { const r = recordOf(m); return `${Art.tile(MODEART[m])}<div><b>${modeName(m)}</b><span>${modeText(m)}</span>${r ? `<span class="rec">${r}</span>` : ''}</div>${end}`; };
  const playing = () => G && !G.over;
  function home() {
    show('home'); const on = playing(), got = Object.keys(MEDALS).filter(k => store.medals[k]).length;
    $('intro').hidden = on || store.stats.games > 0; $('b-mode').hidden = on; $('b-mode').innerHTML = modeCard(store.mode, '<em>Cambia</em>');
    $('b-play').innerHTML = on ? `Continua<small>${G.duel ? 'Sfida ' + G.duel : modeName(G.mode)}, giorno ${Math.min(G.day + 1, G.set.days)} di ${G.set.days}, ${eur(G.cash)} in cassa</small>` : 'Gioca'; $('b-new').hidden = !on;
    const wait = Object.values(store.duels).filter(d => d.game).length; $('b-duel').innerHTML = Art.svg('sfida') + `<span>Sfida gli amici${on ? '' : `<small>${wait ? n1(wait, 'sfida da finire', 'sfide da finire') : 'Un codice, una classifica'}</small>`}</span>`;
    $('b-help').innerHTML = Art.svg('aiuto') + '<span>Come si gioca</span>'; $('b-medals').innerHTML = Art.svg('parete') + `<span>Maioliche<small>${got} su ${Object.keys(MEDALS).length}</small></span>`;
    Scene.stop(); Scene.set({ weather: 'sole', temp: 28, risk: 0, event: null, up: [], price: 100, stock: 9, stockMax: 9, signs: 4, idle: true }); Scene.clock(.3);
  }
  function modes() {
    $('c-modes').innerHTML = MODEKEYS.map(m => `<button class="mode" data-m="${m}" aria-pressed="${m === store.mode}">${modeCard(m, '<i></i>')}</button>`).join('') + `<div class="end">${store.mode === 'mia' ? '<button class="alt" data-go="rules">Modifica le tue regole</button>' : ''}<button class="big" data-go="play">Gioca: ${modeName(store.mode)}</button>${playing() ? `<p>${G.duel ? 'La sfida in corso resta salvata in Sfida gli amici.' : 'La partita in corso verrà sostituita.'}</p>` : ''}</div>`;
  }
  function begin(code) {
    const m = store.mode, set = setFor(m); code = m === 'giorno' ? E.dayCode() : code || E.newCode();
    const seen = store.codes.includes(code); G = E.newGame({ mode: m, set, code }); if (seen) G.official = false; G.repeat = seen;
    store.codes = [...store.codes.filter(c => c !== code), code].slice(-80); store.stats.games++; undo = null; cashShown = G.cash; dec = { cups: 6, price: 100, signs: 1 }; morning();
    if (seen) toast('<span>Settimana già giocata<small>Conosci il meteo: vale come allenamento, senza record.</small></span>', 3800);
  }

  // ---------- mattina ----------
  // una striscia sola: la cosa più importante di oggi, e accanto i simboli di tutto il resto. Un tocco apre la situazione
  const FXN = { verdi: ['limoni', 'Limoni acerbi'], pullman: ['gita', 'Turisti in sconto'], sagra: ['mercatino', 'Posto alla sagra'], nipote: ['gente', 'Aiuta tuo nipote'], sonno: ['occhio', 'Hai dormito al chiosco'], mare: ['mareggiata', 'Aperto con la mareggiata'], ricetta: ['goccia', 'La ricetta di nonna Pina'] };
  function strip2() {
    const el = $('ev'), ev = evSeen(G), all = E.long(G.set); el.hidden = !ev && !all; if (el.hidden) return; const nx = all && E.ahead(G), due = E.rent(G), L = [];
    if (ev) { const e = E.strong(E.ev(ev), G.set.strong); L.push([ev, e.head, e.text, e.good ? '' : ' bad']); }
    if (all) {
      if (G.bet) L.push(['corsa', `Scommessa: vendi almeno ${G.bet.n} bicchieri`, `In palio ${eur(G.bet.x)}`, ' calm']);
      if (nx && !ev) L.push([nx.k, `${E.ev(nx.k).name} ${nx.n === 1 ? 'domani' : `tra ${nx.n} giorni`}`, E.strong(E.ev(nx.k), G.set.strong).text, ' calm']);
      if (G.set.story) L.push([E.CHAPTERS[E.chapter(G)].ic, E.CHAPTERS[E.chapter(G)].name, due ? `Suolo pubblico stasera: ${eur(due)}` : G.freeTill >= G.day ? 'Suolo pubblico già pagato' : 'Suolo pubblico ancora gratis', ' calm']); else L.push(['corona', E.LEVELS[E.level(G.fame)][1], `Livello di fama ${E.level(G.fame) + 1} su 5`, ' calm']);
      for (const f of E.live(G, G.day)) if (FXN[f.k]) L.push([FXN[f.k][0]]); for (const l of G.later || []) L.push([l.k === 'tv' ? 'passaparola' : 'moneta']); if (nx && ev) L.push([nx.k]); if (G.thief === G.day) L.push(['occhio']);
    }
    const [m, ...o] = L, show2 = o.slice(0, o.length > 3 ? 2 : 3); el.className = 'ev' + m[3];
    el.innerHTML = Art.svg(m[0]) + `<div><b>${m[1]}</b><span>${m[2]}</span></div><i>${show2.map(x => Art.svg(x[0])).join('')}${o.length > show2.length ? `<u>+${o.length - show2.length}</u>` : ''}</i>`;
  }
  const newsList = () => (G.news || []).map(n => `<p class="${n.good ? 'g' : 'b'}">${Art.svg(n.ic)}<span>${n.t}</span></p>`).join('');
  function shopBtn() { const bad = G.hp ? G.up.filter(k => G.hp[k] === 0).length : 0, risk = G.hp ? G.up.filter(k => E.breakRisk(G, k) > 0).length : 0; $('b-shop').innerHTML = Art.svg('bottega') + (bad ? `<em>${n1(bad, 'rotto', 'rotti')}</em>` : risk ? '<em>Ripara</em>' : 'Bottega'); }
  // ---------- situazione: tutto quello che è in corso, in arrivo e deciso ----------
  function fxText(f) { const o = [], q = v => Math.round(Math.abs(v - 1) * 100) + '%'; if (f.people) o.push(`${q(f.people)} di gente in ${f.people > 1 ? 'più' : 'meno'}`); if (f.wtp) o.push(`la gente paga il ${q(f.wtp)} in ${f.wtp > 1 ? 'più' : 'meno'}`.replace('il 8%', 'l\u20198%')); if (f.cost) o.push(`ogni bicchiere costa ${Math.abs(f.cost)} cent in ${f.cost > 0 ? 'più' : 'meno'}`); if (f.wear) o.push('gli attrezzi si consumano il triplo'); return o.join(', ').replace(/^./, c => c.toUpperCase()); }
  function situa() {
    const g = G, sera = g.phase === 'sera', it = (ic, h, t, side, c) => `<div class="si ${c || ''}">${Art.svg(ic)}<div><b>${h}</b>${t ? `<small>${t}</small>` : ''}</div>${side ? `<span>${side}</span>` : ''}</div>`, now = [], left = n => n === 1 ? 'ultimo giorno' : `ancora ${n} giorni`, inD = n => n <= 0 ? 'oggi' : n === 1 ? 'domani' : `tra ${n} giorni`;
    const ev = sera ? evOf(g) : evSeen(g); if (ev) { const e = E.strong(E.ev(ev), g.set.strong); now.push(it(ev, e.name, e.text, 'oggi', e.good ? 'g' : 'b')); }
    if (E.long(g.set)) {
      for (const f of E.live(g, g.day)) if (FXN[f.k]) now.push(it(FXN[f.k][0], FXN[f.k][1], fxText(f), f.to > g.set.days ? 'per sempre' : left(f.to - g.day + 1), f.people < 1 || (f.wtp < 1 && !(f.people > 1)) ? 'b' : 'g'));
      if (g.bet) now.push(it('corsa', 'Scommessa col rivale', `Vendi almeno ${g.bet.n} bicchieri: vinci ${eur(g.bet.x)}, altrimenti li perdi`, 'oggi')); if (g.thief === g.day) now.push(it('occhio', 'Ladro in giro', E.has(g, 'cassaforte') ? 'La cassaforte ti protegge' : '4 volte su 10 stanotte sparisce un terzo della cassa', 'stanotte', E.has(g, 'cassaforte') ? 'g' : 'b'));
      for (const l of g.later || []) now.push(l.k === 'tv' ? it('passaparola', 'Puntata in televisione', 'Se va in onda, la fama fa un balzo', inD(l.day - g.day)) : it('moneta', 'I soldi dello zio Carmine', 'Se torna, torna con più del doppio', inD(l.day - g.day)));
      if (g.set.story) { const a = E.rent(g), nx = g.day + 1 < g.set.days ? E.rent(g, g.day + 1) : 0; now.push(it('vigile', 'Suolo pubblico', a ? `${nx ? `Domani sera ${eur(nx)}. ` : ''}Se non paghi, il Comune si prende un attrezzo` : g.freeTill >= g.day ? `Non paghi fino al giorno ${g.freeTill + 1} compreso` : 'Si comincia a pagare dal quinto giorno', a ? eur(a) : 'gratis', a ? 'b' : 'g')); }
      if (g.set.grow) now.push(it('corona', E.LEVELS[E.level(g.fame)][1], `Passa ${g.fame.toFixed(1).replace('.', ',')} volte la gente dell\u2019inizio, e accetta prezzi ${g.fame >= 1 ? 'più alti' : 'più bassi'} del ${Math.round(Math.abs(g.fame - 1) * 13)}%`, E.level(g.fame) < 4 ? `livello ${E.level(g.fame) + 1} di 5` : 'al massimo', g.fame >= 1 ? 'g' : 'b'));
      const inf = E.inflation(g); if (inf) now.push(it('limoni', 'Rincaro dei limoni', g.up.includes('contratto') ? 'Bloccato dal contratto col contadino' : 'Continua a salire piano piano', `+${inf} cent`, g.up.includes('contratto') ? 'g' : 'b'));
    }
    if (g.carry) now.push(it('frigo', 'Nel frigo', 'Limonata salvata ieri, già pagata', n1(g.carry, 'bicchiere', 'bicchieri'), 'g')); if (g.loan) now.push(it('cuore', 'Prestito di nonna Pina', E.long(g.set) ? `Se lo riprende appena hai ${eur(g.loan * 4)}` : 'Se lo riprende a fine partita', eur(g.loan), 'b'));
    const big = g.week.map((d, i) => d.big ? [i, d.event] : null).filter(Boolean), log = Duel.diary(g, sera), pick = log.filter(x => x.t === 'scelta').reverse(), rest = log.filter(x => x.t !== 'scelta').reverse();
    $('c-situa').innerHTML = `<h3 style="margin-top:4px">In corso</h3>${now.join('') || '<p>Oggi niente di particolare.</p>'}`
      + (big.length ? `<h3>Giorni segnati</h3>${big.map(([i, k]) => it(k, E.ev(k).name, E.strong(E.ev(k), g.set.strong).text, i < g.day ? 'passato' : `giorno ${i + 1}<br>${inD(i - g.day)}`, i < g.day ? 'old' : '')).join('')}` : '')
      + (E.long(g.set) ? `<h3>Le tue scelte</h3>${pick.map(x => it(x.ic, x.head, `<strong>${x.pick}.</strong> ${x.sub}`, `giorno ${x.d + 1}${x.cash ? `<br>${signed(x.cash)}` : ''}`)).join('') || '<p>Non hai ancora dovuto scegliere niente.</p>'}` : '')
      + `<h3>Cosa è successo</h3>${rest.map(x => x.t === 'evento' ? it(x.ic, x.head, x.text, `giorno ${x.d + 1}`, x.good ? 'g' : 'b') : it(x.ic, x.text, '', `giorno ${x.d + 1}`, x.good ? 'g' : 'b')).join('') || '<p>Ancora nessun imprevisto.</p>'}`;
  }
  // carte: il capitolo che comincia, poi la scelta del giorno
  function cards() {
    if (view !== 'plan' || !E.long(G.set)) return; const c = E.chapter(G), d = $('d-card'); if (d.open) return; const nw = G.told !== G.day ? newsList() : ''; G.told = G.day;
    if (c >= 0 && G.seen !== c) { const ch = E.CHAPTERS[c]; $('c-card').innerHTML = `${Art.tile(ch.ic)}<p class="cap">Capitolo ${c + 1} di 5</p><h2 id="t-card" tabindex="-1">${ch.name}</h2><p>${ch.text}</p><ul>${ch.list.map(x => `<li>${x}</li>`).join('')}</ul><button class="big" data-c="go">Avanti</button>`; d.dataset.k = 'cap'; }
    else if (G.set.grow && !G.seen) { $('c-card').innerHTML = `${Art.tile('corona')}<p class="cap">Maratona</p><h2 id="t-card" tabindex="-1">Diventa una leggenda</h2><p>Qui la fama non si ferma. Più sale, più gente passa e più accetta prezzi alti.</p><ul><li>Ogni livello di fama porta attrezzi nuovi in bottega</li><li>Se da famoso lasci la gente a secco o esageri col prezzo, cadi più in fretta</li></ul><button class="big" data-c="go">Avanti</button>`; d.dataset.k = 'cap'; }
    else { const b = E.card(G); if (!b) { if (nw) toast(`<div class="nw">${nw}</div>`, 4600); return; } $('c-card').innerHTML = `${Art.tile(b.ic)}<h2 id="t-card" tabindex="-1">${b.head}</h2><p>${b.text}</p><p class="cap">In cassa hai ${eur(G.cash)}</p><div class="ways"><button data-c="Y" ${b.a.ok ? '' : 'disabled'}><b>${b.a.t}</b><span>${b.a.ok ? b.a.s : 'Non hai abbastanza soldi'}</span></button><button data-c="N"><b>${b.b.t}</b><span>${b.b.s}</span></button></div>`; d.dataset.k = 'bivio'; }
    if (nw) $('c-card').insertAdjacentHTML('afterbegin', `<div class="nw">${nw}</div>`);
    Sound.fx('paper'); d.showModal(); d.scrollTop = 0; $('t-card').focus({ preventScroll: true });
  }
  $('d-card').addEventListener('cancel', e => e.preventDefault());
  $('c-card').onclick = e => {
    const b = e.target.closest('[data-c]'); if (!b || b.disabled) return; const c = b.dataset.c, before = G.cash, k = E.bivio(G);
    if (c === 'go') { G.seen = G.set.story ? E.chapter(G) : true; Sound.fx('tap'); save(); $('d-card').close(); return cards(); }
    if (!E.choose(G, c === 'Y')) return; act(c); Sound.fx(G.cash > before ? 'coin' : c === 'Y' ? 'buy' : 'tap'); $('d-card').close(); if (E.shut(G)) dec = { cups: 0, price: dec.price, signs: 0 }; { const c0 = dec.cups; clampDec(); block = dec.cups < c0 && !E.shut(G) ? `Con i soldi rimasti prepari ${n1(dec.cups, 'bicchiere', 'bicchieri')}.` : ''; } rescale(); save(); hud(); strip2(); paint();
    if (k === 'mare' && E.shut(G)) toast(Art.svg('mareggiata') + '<span>Tutto al riparo<small>Oggi il chiosco resta chiuso.</small></span>', 3000); else if (G.cash !== before) toast(`<span>${signed(G.cash - before)}</span>`, 1600);
  };
  function morning() {
    if (E.broke(G) && G.day < G.set.days) return bust();
    const d = G.week[G.day], ev = evSeen(G); block = ''; clampDec(); rescale(); save(); show('plan'); lastPlay = null;
    const w = E.WEATHER[d.forecast], nx = G.week[G.day + 1];
    $('fc').innerHTML = Art.svg(d.forecast) + `<div><b>${w.name}, ${d.ftemp} °C</b><span>${d.risk ? `${pct(d.risk)} di rischio ${d.alt === 'temporale' ? 'temporale' : 'nuvole'}` : 'Previsione certa'}</span></div>` + (nx ? `<div class="tm"><span>Domani</span><b>${E.WEATHER[nx.forecast].name.replace('Caldo torrido', 'Torrido')} ${nx.ftemp}°</b></div>` : '<div class="tm"><span>Domani</span><b>Fine</b></div>');
    strip2();
    $('b-shop').hidden = !G.set.shop; shopBtn(); $('b-notes').innerHTML = Art.svg('taccuino') + 'Taccuino';
    Scene.set({ weather: d.forecast, temp: d.ftemp, risk: d.alt === 'temporale' ? d.risk : 0, event: lookOf(ev), ...scenario(G), idle: true }); Scene.clock(.24); paint(); setTimeout(cards, 350);
  }
  const priceMax = () => G.set.strong || (G.set.grow && G.fame > 1.8) ? 500 : 300;
  let block = '', scale = null; // block: perché un comando non va oltre
  function clampDec(k) { // k: il comando toccato. Gli altri non si muovono: se i soldi non bastano, è lui a fermarsi
    if (E.shut(G)) { dec.cups = dec.signs = 0; return; } const u = E.unitCost(G), sg = G.set.sign, int = (v, hi) => Math.max(0, Math.min(hi, Math.round(v) || 0));
    dec.price = Math.max(5, Math.min(priceMax(), Math.round(dec.price / 5) * 5 || 5)); dec.signs = int(dec.signs, 10); dec.cups = int(dec.cups, 9999);
    if (k === 'signs') dec.signs = Math.max(0, Math.min(dec.signs, Math.floor((G.cash - dec.cups * u) / sg))); else if (k !== 'cups') dec.signs = Math.min(dec.signs, Math.floor(G.cash / sg));
    dec.cups = Math.max(0, Math.min(dec.cups, Math.floor((G.cash - dec.signs * sg) / u)));
  }
  // la barra dei bicchieri segue la gente vista negli ultimi giorni, non i soldi in tasca. Si ricalcola al mattino e dopo un acquisto, mai mentre la usi
  const STEPS = v => v < 60 ? 1 : v < 300 ? 5 : v < 1000 ? 10 : v < 3000 ? 25 : 50;
  function rescale() {
    const pe = k => k ? E.strong(E.ev(k), G.set.strong).people || 1 : 1, ref = Math.max(0, ...G.hist.slice(-5).filter(h => h.passed).map(h => (h.sold + h.dry) / pe(h.event))), ev = evSeen(G), fx = E.long(G.set) ? E.live(G, G.day).reduce((a, f) => a * (f.people || 1), 1) : 1;
    const want = Math.max(20, (ref || 14) * 1.9 * Math.max(1, pe(ev) * fx)), nice = [20, 30, 40, 60, 80, 100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 4000, 6000, 9999].find(x => x >= want) || 9999, can = Math.max(1, Math.floor(G.cash / E.unitCost(G)));
    scale = { max: Math.min(nice, can), step: nice <= 80 ? 1 : nice <= 400 ? 5 : nice <= 1500 ? 10 : nice <= 4000 ? 25 : 50 };
  }
  function paint(skip) {
    if (!scale) rescale(); const u = E.unitCost(G), mx = Math.max(scale.max, dec.cups), put = (id, v) => { if (id !== skip) $(id).value = v; }, fill = (id, q) => $(id).style.setProperty('--p', `calc(${(q * 100).toFixed(1)}% + ${(13 - q * 26).toFixed(1)}px)`);
    put('v-cups', dec.cups); put('v-price', (dec.price / 100).toFixed(2).replace('.', ',')); put('v-signs', dec.signs);
    const qc = dec.cups / mx; $('r-cups').max = mx; put('r-cups', dec.cups); fill('r-cups', qc); $('r-price').max = priceMax() / 5; put('r-price', dec.price / 5); fill('r-price', (dec.price / 5 - 1) / (priceMax() / 5 - 1)); put('r-signs', dec.signs); fill('r-signs', dec.signs / 10);
    const y = G.hist[G.hist.length - 1]; $('n-cups').textContent = `${eur(u)} l\u2019uno${G.carry ? `, e ${G.carry} già in frigo` : ''}${y && y.passed ? `. Ieri ne volevano ${y.sold + y.dry}` : ''}`; $('n-signs').textContent = `${eur(G.set.sign)} l\u2019uno`;
    const cost = dec.cups * u + dec.signs * G.set.sign, due = E.rent(G), be = Math.ceil((cost + due) / dec.price), stock = dec.cups + G.carry, top = Math.max(0, ...G.hist.map(h => h.sold)); let s;
    if (E.shut(G)) s = 'Oggi il chiosco resta chiuso e gli attrezzi sono al riparo.';
    else if (!stock) s = `Senza bicchieri il chiosco resta chiuso.${dec.signs ? ' I cartelli li paghi lo stesso.' : ''}`;
    else if (dec.price <= u && dec.cups) s = `<span class="w">A ${eur(dec.price)} vendi sotto costo:</span> ogni bicchiere ti costa ${eur(u)}.`;
    else { s = `Spendi <b>${eur(cost)}</b>, te ne restano <b>${eur(G.cash - cost)}</b>. ${due ? `Stasera <b>${eur(due)}</b> di suolo pubblico: sei in` : 'In'} pari con <b>${n1(be, 'venduto', 'venduti')}</b>.`; if (store.prefs.nonna !== 'muta' && G.hist.length > 1 && stock > top * 1.6 && stock > 14) s += ` <span class="w">Finora non hai mai venduto più di ${top} bicchieri.</span>`; }
    if (block) s = `<span class="w">${block}</span> ` + s;
    $('sum').innerHTML = s; $('b-open').textContent = stock ? 'Apri il chiosco' : 'Salta il giorno';
    Scene.set({ price: dec.price, stock, stockMax: Math.max(stock, 9), signs: dec.signs });
  }
  function why(k, asked) { return asked <= dec[k] || k === 'price' ? '' : k === 'signs' ? (asked > 10 ? '' : 'Soldi finiti: per un altro cartello togli qualche bicchiere.') : dec.signs ? 'Soldi finiti: per altri bicchieri togli un cartello.' : 'Con questi soldi non ne prepari di più.'; }
  function change(k, v) { const b = dec[k]; dec[k] = v; clampDec(k); block = why(k, v); if (dec[k] !== b) Sound.fx('tick'); paint(); return dec[k] !== b; }
  function nudge(k, d) { // un tocco su + o −: con le cifre alte il passo cresce e si ferma sui numeri tondi
    if (k !== 'cups') return change(k, dec[k] + STEP[k] * d); const v = dec.cups, st = STEPS(d > 0 ? v : v - 1); return change(k, d > 0 ? Math.floor(v / st) * st + st : Math.ceil(v / st) * st - st);
  }
  const STEP = { cups: 1, price: 5, signs: 1 };

  // ---------- giornata ----------
  function open() {
    if (view !== 'plan' || !E.valid(G, dec)) return; undo = JSON.stringify(E.strip(G)); G.moves = [...(G.moves || []), Duel.move(G.buf || '', dec)]; G.buf = '';
    const d = G.week[G.day], ev = evOf(G), hidden = ev && !evSeen(G); lastPlay = E.play(G, { ...dec }); const rec = lastPlay.rec; rec.risk = d.risk; store.stats.sold += rec.sold; G.phase = 'sera'; rec.kind = null; save();
    cashShown = rec.cashBefore; show('live'); cancelAnimationFrame(cashRaf); $('cash').textContent = eur(rec.cashBefore); $('dayn').textContent = `Giorno ${G.day + 1} di ${G.set.days}`;
    if (!rec.passed && !rec.stock) return evening(false);
    $('b-fast').setAttribute('aria-pressed', store.prefs.fast); Scene.set({ weather: d.real, temp: d.temp, event: lookOf(ev) }); Sound.fx('open'); if (d.real === 'temporale') Sound.fx('thunder');
    const e = ev && E.strong(E.ev(ev), G.set.strong); if (hidden) toast(Art.svg(ev) + `<span>${e.head}<small>${e.text}</small></span>`, 3800); else if (d.real !== d.forecast) toast(Art.svg(d.real) + `<span>${d.real === 'temporale' ? 'Arriva il temporale' : 'Il cielo si copre'}<small>Il rischio era dato al ${pct(d.risk)}.</small></span>`, 3200);
    Scene.day({ ...rec, people: lastPlay.people }, { speed: store.prefs.fast ? 2.4 : 1, tick: liveBoard(rec), end: () => evening(false) });
  }
  const WHO = [['paga', 'ok', 'hanno pagato', 'ha pagato', '--paid'], ['caro', 'caro', 'lo trovano caro', 'lo trova caro', '--dear'], ['secco', 'finita', 'rimasti a secco', 'rimasto a secco', '--coral']];
  // il tabellone della giornata: quanto entra, se le spese sono coperte, chi compra e chi no
  function liveBoard(r) {
    const cost = r.spendCups + r.spendSigns + r.fee + (r.rent || 0), max = Math.max(cost * 1.15, (r.stock - r.stolen) * r.price, 1), was = {}; let said = 0, line = '', outAt = '';
    $('tally').innerHTML = WHO.map(w => `<div>${Art.svg(w[0])}<b>0</b><span>${w[2]}</span></div>`).join(''); const cells = [...$('tally').children].map(c => c.querySelector('b')), bar = $('even');
    bar.querySelector('u').style.left = (cost / max * 100).toFixed(1) + '%'; bar.querySelector('u').hidden = !cost; bar.className = ''; $('l-say').textContent = 'Si apre. Vediamo chi arriva.';
    const pop = (el, v, k) => { if (was[k] === v) return; el.textContent = v; if (was[k] !== undefined) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } was[k] = v; };
    return t => {
      const m = 540 + Math.round(t.p * 60) * 10, hour = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, net = t.income - cost;
      $('hour').innerHTML = `${hour}<small>${t.left > 0 ? 'ne restano ' + t.left : 'boccione vuoto'}</small>`; pop($('l-inc'), eur(t.income), 'i'); [t.sold, t.dear, t.dry].forEach((v, i) => pop(cells[i], v, i));
      bar.querySelector('i').style.width = (Math.min(1, t.income / max) * 100).toFixed(1) + '%'; bar.classList.toggle('up', net >= 0 && t.income > 0); $('evt').className = net >= 0 && t.income > 0 ? 'up' : '';
      $('evt').innerHTML = net >= 0 && t.income > 0 ? `Spese coperte. Stai guadagnando <b>${eur(net)}</b>.` : `Mancano <b>${eur(-net)}</b> per coprire le spese.`;
      if (t.left <= 0 && r.stock && !outAt) { outAt = hour; said = -9; }
      if (t.passed && Math.abs(t.p - said) > .09) {
        const q = k => t.recent.filter(x => x === k).length / t.recent.length; said = t.p;
        const next = !r.stock ? 'Chiosco chiuso: la gente tira dritto.' : outAt ? (t.dry ? `Finita alle ${outAt}. Ora perdi clienti.` : `Finita alle ${outAt}.`) : t.sold === 0 ? 'Nessuno compra: il prezzo spaventa.' : q('caro') >= .75 ? 'Vendi poco: quasi tutti la trovano cara.' : q('ok') >= .6 ? 'Vai forte: comprano quasi tutti.' : q('ok') >= .35 ? 'Si vende bene.' : 'Si vende, ma molti tirano dritto.';
        if (next !== line) { line = next; $('l-say').textContent = next; }
      }
    };
  }

  // ---------- nonna ----------
  const ORD = ['', 'prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava', 'nona', 'decima'];
  function verdict(r) { // cosa è costato di più, con numeri veri
    const b = r.best, gap = b.profit - r.profit, extraSigns = Math.max(0, r.signs - b.signs) * G.set.sign, costs = { spreco: r.waste, secco: r.missed, cartelli: extraSigns };
    const priceGap = Math.abs(r.price - b.price) >= 20 ? gap - r.waste - r.missed - extraSigns : 0; if (priceGap > 0) costs[r.price > b.price ? 'caro' : 'svendi'] = priceGap;
    const worst = Object.keys(costs).sort((x, y) => costs[y] - costs[x])[0]; let kind = r.eff >= .88 ? 'bene' : costs[worst] >= gap * .25 && costs[worst] > 0 ? worst : 'cosi'; if (!r.stock) kind = 'chiuso'; if (r.stock && !r.sold && !r.passed) kind = 'vuoto';
    r.kind = kind; const again = G.hist.filter(h => h.kind === kind).length, p = eur(r.price), bp = eur(b.price), storm = r.real === 'temporale' && r.forecast !== 'temporale';
    const num = { spreco: `${r.stock} preparati, ${r.sold} venduti. L\u2019invenduto è costato ${eur(r.waste)}.`, secco: `${n1(r.dry, 'cliente', 'clienti')} a secco: ${eur(r.missed)} di guadagno mancato.`, cartelli: `${r.signs} cartelli, ne bastavano ${b.signs}.`, caro: `A ${p} ha rinunciato il ${pct(r.dear / Math.max(1, r.passed))} dei passanti. Il prezzo giusto era ${bp}.`, svendi: `Prezzo ${p}, quello giusto era ${bp}.`, bene: `Hai preso il ${pct(r.eff)} del possibile.`, cosi: `Hai preso il ${pct(r.eff)} del possibile.`, chiuso: 'Chiosco chiuso.', vuoto: 'Nessun passante.' }[kind];
    const say = {
      spreco: [`Hai preparato ${r.stock} bicchieri e ne hai venduti ${r.sold}. Il lavandino ringrazia per i ${eur(r.waste)}.`, `${n1(r.unsold, 'bicchiere buttato', 'bicchieri buttati')}. La gente non ha più sete perché tu hai più soldi.`, `Hai guardato il portafoglio, non la piazza. ${n1(r.unsold, 'avanzato', 'avanzati')}, ${eur(r.waste)} nello scarico.`, `Con ${b.cups} bicchieri bastava. Tu ne hai fatti ${r.cups}. Aspettavi una nave da crociera?`],
      secco: [`${n1(r.dry, 'persona aveva', 'persone avevano')} i soldi in mano e tu il boccione vuoto. ${eur(r.missed)} persi.`, `Tutto esaurito non è un trionfo: ${n1(r.dry, 'cliente se n\u2019è andato', 'clienti se ne sono andati')} a secco.`, `Hai finito la limonata e ti senti bravo. A me risulta che hai regalato ${eur(r.missed)} alla fontanella.`],
      cartelli: [`${r.signs} cartelli: sembrava una campagna elettorale. Ne bastavano ${b.signs}.`, `Dopo i primi, ogni cartello porta meno gente. Tu ne hai messi ${r.signs}, il conto si fermava a ${b.signs}.`],
      caro: [`A ${p} in ${r.dear} su ${r.passed} hanno girato i tacchi. Con ${bp} facevi meglio.`, `${p}? A quel prezzo la pretendo su un vassoio d\u2019argento. Oggi il prezzo giusto era ${bp}.`],
      svendi: [`Vendevi a ${p} e la gente ne avrebbe dati ${bp}. Fai limonate o beneficenza?`, `Prezzo da saldo: ${p}. Oggi reggevano ${bp}, e tu avevi paura di chiederli.`],
      bene: [`Potevi fare ${eur(b.profit)}, ne hai fatti ${eur(r.profit)}. Quasi mi commuovo.`, 'Questa giornata la firmavo io. Non ti ci abituare.', `Bicchieri giusti, prezzo giusto. Adesso rifallo domani, che è la parte difficile.`],
      cosi: [`Giornata onesta. Sul tavolo sono rimasti ${eur(gap)}.`, `Niente disastri, niente miracoli: hai preso il ${pct(r.eff)} di quello che c\u2019era.`],
      chiuso: [b.profit > 100 ? `Chiosco chiuso, e oggi si potevano fare ${eur(b.profit)}. Le ferie costano.` : 'Hai fatto bene a restare a letto. Ogni tanto la mossa giusta è nessuna.'], vuoto: ['Non è passato nessuno. Capita, ma non deve capitarti due volte.'],
    }[kind];
    let t = store.prefs.nonna === 'schietta' ? say[(G.hist.length + r.stock) % say.length] : num;
    if (store.prefs.nonna === 'schietta') { if (kind === 'spreco' && again >= 3) t = `È la ${ORD[again] || again + 'ª'} volta che produci troppo: ${r.unsold} avanzati. Non è sfortuna, è un\u2019abitudine.`; else if (kind === 'secco' && again >= 3) t = `È la ${ORD[again] || again + 'ª'} volta che finisci la limonata. Alza il prezzo o le dosi, ma fai qualcosa.`; if (storm && kind !== 'bene' && r.risk) t = `Il temporale era dato al ${pct(r.risk)}. Non è sfortuna, era scritto sul giornale. ${r.unsold ? n1(r.unsold, 'bicchiere avanzato', 'bicchieri avanzati') + '.' : ''}`; }
    return { t, mood: kind === 'bene' ? 'wow' : kind === 'cosi' || (kind === 'chiuso' && b.profit <= 100) ? 'ok' : 'male' };
  }
  const speak = (t, m) => store.prefs.nonna === 'muta' ? '' : `<div class="non">${Art.nonna(m)}<p>${t}</p></div>`;

  // ---------- maioliche ----------
  const MEDALS = {
    primo: ['cup', 'Primo sorso', 'Vendi il primo bicchiere'], goccia: ['goccia', 'Neanche una goccia', 'Zero avanzi e nessuno a secco, con almeno 15 venduti'],
    pioggia: ['temporale', 'Sotto la pioggia', 'Chiudi in guadagno un giorno di temporale'], occhio: ['occhio', 'Occhio clinico', 'Prendi almeno il 95% del possibile in un giorno'],
    record: ['moneta', 'Oltre 88,60', 'Chiudi una partita sopra 88,60 €'], duecento: ['corona', 'Oltre duecento', 'Chiudi una partita di sette giorni sopra 200 €'], mille: ['stella', 'Quattro cifre', 'Arriva a 1.000 € in cassa'],
    fama: ['cuore', 'Sulla bocca di tutti', 'Porta la fama al massimo'], bottega: ['bottega', 'Chiosco completo', 'Compra tutta la bottega in una partita'], maestro: ['limoni', 'Maestro limonaio', 'Chiudi una partita ufficiale con almeno il 78% del possibile'],
    prestito: ['gabbiano', 'Dal lavandino al cielo', 'Prendi il prestito della nonna e chiudi sopra 30 €'], gatto: ['gatto', 'Amico del gatto', 'Accarezza il gatto dieci volte'],
    leggenda: ['stella', 'Leggenda della limonata', 'Finisci una Maratona al massimo livello di fama'], estate: ['ferragosto', 'Fine estate', 'Arriva in fondo a un\u2019Estate intera'], ordine: ['cassetta', 'Tutto in ordine', 'Finisci l\u2019Estate con almeno sei attrezzi funzionanti'], nervi: ['corsa', 'Nervi saldi', 'Vinci la scommessa del rivale'],
  };
  function award(ids) { if (G && G.guest) return ''; const fresh = ids.filter(i => i && !store.medals[i]); for (const i of fresh) store.medals[i] = Date.now(); if (fresh.length) { save(); setTimeout(() => Sound.fx('medal'), 350); } return fresh.map(i => `<div class="new">${Art.tile(MEDALS[i][0])}<div><b>Nuova maiolica: ${MEDALS[i][1]}</b><br>${MEDALS[i][2]}</div></div>`).join(''); }

  // ---------- sera ----------
  function evening(resume) {
    const r = G.hist[G.hist.length - 1], b = r.best, v = verdict(r); save(); duelPush(); Scene.clock(1, resume);
    const med = award([r.sold && 'primo', !r.unsold && !r.dry && r.sold >= 15 && 'goccia', r.real === 'temporale' && r.profit > 0 && 'pioggia', r.bet && r.bet.x > 0 && 'nervi', r.eff >= .95 && r.best.profit > 300 && 'occhio', G.fame >= E.fameMax(G) - .001 && 'fama', G.cash >= 1e5 && 'mille']);
    const e = r.event && E.ev(r.event), last = G.day >= G.set.days - 1, out = r.spendCups + r.spendSigns + r.fee + (r.rent || 0), wide = Math.max(r.income, out, 1), df = Math.round(r.dFame / (E.fameMax(G) - .6) * 50) / 10;
    const spent = [r.cups && `${n1(r.cups, 'bicchiere', 'bicchieri')} ${eur(r.spendCups)}`, r.signs && `${n1(r.signs, 'cartello', 'cartelli')} ${eur(r.spendSigns)}`, r.fee && `vigile ${eur(r.fee)}`, r.rent && `suolo pubblico ${eur(r.rent)}`].filter(Boolean).join(', ');
    const n = [r.sold, r.dear, r.dry], unit = Math.max(1, Math.ceil(Math.max(...n) / 22)), rows = WHO.map((w, i) => n[i] ? `<div class="who">${Art.svg(w[0])}<b>${n[i]}</b><span>${n[i] === 1 ? w[3] : w[2]}</span><div class="p" style="color:var(${w[4]});width:${Math.ceil(n[i] / unit) * 12}px"></div></div>` : '').join('');
    const notes = [r.unsold && `${n1(r.unsold, 'bicchiere avanzato', 'bicchieri avanzati')}${r.saved ? `, ${n1(r.saved, 'salvato', 'salvati')} in frigo` : `, ${r.unsold === 1 ? 'buttato' : 'buttati'}`}`, r.stolen && `${n1(r.stolen, 'rubato', 'rubati')} dal gabbiano`, G.set.fame && Math.abs(df) >= .1 && `fama ${df > 0 ? 'in salita' : 'in calo'} (${df > 0 ? '+' : '−'}${Math.abs(df).toFixed(1).replace('.', ',')})`, unit > 1 && `ogni omino vale ${unit} persone`].filter(Boolean);
    // le tre scelte, giudicate rispetto alla mossa migliore
    const shut = !b.cups && !b.sold, judge = (d, tol, hi, lo) => Math.abs(d) <= tol ? ['y', 'giusto'] : ['', d > 0 ? hi : lo];
    const fix = shut ? '' : [['Bicchieri', r.cups, b.cups, x => x, judge(r.cups - b.cups, Math.max(1, b.cups * .1), 'troppi', 'pochi')], ['Prezzo', r.price, b.price, eur, judge(r.price - b.price, 5, 'alto', 'basso')], ['Cartelli', r.signs, b.signs, x => x, judge(r.signs - b.signs, 1, 'troppi', 'pochi')]].map(([l, y, z, f, [c, w]]) => `<div class="fix"><span>${l}</span><b>${f(y)}</b><em class="${c}">${c ? (l === 'Prezzo' ? 'giusto' : 'giusti') : `${w}, meglio ${f(z)}`}</em></div>`).join('');
    const gain = shut ? 'Oggi la mossa migliore era tenere chiuso.' : r.eff >= .95 ? `Meglio di così non si poteva quasi fare: il massimo era <b>${eur(b.profit)}</b>.` : `Con le scelte consigliate qui sotto, sulla stessa folla, guadagnavi <b>${eur(b.profit)}</b> invece di <b>${eur(r.profit)}</b>.`;
    $('report').innerHTML = `<div class="res"><h2 class="${r.profit < 0 ? 'neg' : r.profit ? '' : 'zero'}" tabindex="-1">${r.profit < 0 ? 'Oggi hai perso' : r.profit ? 'Oggi hai guadagnato' : 'Oggi sei in pari'}<b>${eur(Math.abs(r.profit))}</b></h2><p>${E.WEATHER[r.real].name}, ${r.temp} °C${e ? '<br>' + e.name : ''}</p></div>
      <div class="flow"><span>Entrati</span><div><i style="width:${(r.income / wide * 100).toFixed(1)}%;background:var(--paid)"></i></div><b>${eur(r.income)}</b><span>Spesi</span><div><i style="width:${(out / wide * 100).toFixed(1)}%;background:var(--coral)"></i></div><b>${eur(out)}</b>${spent ? `<small>${spent}</small>` : ''}</div>
      ${r.passed ? `<h3>${n1(r.passed, 'persona è passata', 'persone sono passate')}</h3>${rows}` : ''}${notes.length ? `<p class="key" style="display:block">${notes.join('. ').replace(/(^|\. )./g, c => c.toUpperCase())}.</p>` : ''}
      ${r.bet ? `<div class="ev${r.bet.x > 0 ? '' : ' bad'}">${Art.svg('corsa')}<div><b>Scommessa ${r.bet.x > 0 ? 'vinta' : 'persa'}: ${signed(r.bet.x)}</b><span>Dovevi vendere ${r.bet.n} bicchieri, ne hai venduti ${r.sold}</span></div></div>` : ''}${r.seized ? `<div class="ev bad">${Art.svg(r.seized)}<div><b>Il Comune si è preso: ${E.SHOP[r.seized].name}</b><span>Mancavano ${eur(r.unpaid)} per il suolo pubblico</span></div></div>` : r.unpaid ? `<div class="ev bad">${Art.svg('vigile')}<div><b>Non hai pagato tutto il suolo pubblico</b><span>Mancavano ${eur(r.unpaid)}, e non avevi niente da pignorare</span></div></div>` : ''}
      ${G.duel ? '<div class="vs" id="vs"></div>' : ''}${speak(v.t, v.mood)}${med}
      <h3>Le tue scelte</h3><p class="gain">${gain}</p>${fix}
      <div class="acts"><button class="big" id="b-next">${last ? 'Tira le somme' : `Vai al giorno ${G.day + 2}`}</button>${G.set.rewind && undo ? '<button class="alt" id="b-undo">Rigioca questo giorno</button>' : ''}</div>`;
    $('toast').classList.remove('on'); duelDay(); show('report'); if (!resume && !r.passed) Sound.fx('tap'); const h = $('report').querySelector('h2'); h.focus({ preventScroll: true });
    $('b-next').onclick = () => { Sound.fx('tap'); G.phase = null; E.nextDay(G); undo = null; if (G.over) return final(); dec = { cups: r.cups, price: r.price, signs: r.signs }; morning(); };
    if ($('b-undo')) $('b-undo').onclick = () => { const o = JSON.parse(undo); G = E.hydrate(o); G.phase = null; G.official = false; undo = null; dec = { cups: r.cups, price: r.price, signs: r.signs }; morning(); toast('<span>Giorno riavvolto<small>Conosci già la folla: questa partita non fa record.</small></span>', 3400); };
  }
  function bust() {
    show('report'); save(); Scene.clock(.8); Sound.fx('lose'); const can = !G.loan;
    $('report').innerHTML = `<div class="res"><h2 tabindex="-1">Sei al verde</h2></div>${speak(can ? 'In tasca non hai nemmeno un limone. Ti presto ' + eur(E.loanOf(G)) + ', ma ne rivoglio ' + eur(E.backOf(G)) + '. Sono tua nonna, mica una santa.' : 'Un prestito te l\u2019ho già fatto. Il secondo te lo fa la banca.', 'male') || `<p>${can ? 'Non hai abbastanza soldi nemmeno per un bicchiere.' : 'Il prestito l\u2019hai già usato.'}</p>`}<div class="acts" style="margin-top:14px">${can ? `<button class="big" id="b-loan">Prendi ${eur(E.loanOf(G))}, ne ridarai ${eur(E.backOf(G))}</button>` : ''}<button class="${can ? 'alt' : 'big'}" id="b-shut">Chiudi bottega</button></div>`;
    if (can) $('b-loan').onclick = () => { E.lend(G); act('L'); Sound.fx('coin'); dec = { cups: 6, price: 100, signs: 0 }; morning(); }; $('b-shut').onclick = () => { E.finish(G); G.moves = [...(G.moves || []), (G.buf || '') + 'X']; G.quit = true; final(); };
  }

  // ---------- finale ----------
  function final() {
    const s = E.summary(G), key = recKey(G.mode, G.set), old = store.records[key], valid = G.official && !G.set.rewind, full = G.hist.length >= G.set.days, isRec = valid && full && (!old || (G.mode === 'giorno' && old.code !== G.code) || G.cash > old.cash);
    if (G.duel) duelPush();
    if (isRec) store.records[key] = { cash: G.cash, code: G.code, eff: s.eff }; const loan = G.loan;
    const med = award([G.cash > 8860 && 'record', G.cash > 20000 && G.set.days <= 7 && 'duecento', valid && full && s.eff >= .78 && 'maestro', loan && G.cash > 3000 && 'prestito', full && G.set.story && G.set.days >= 14 && 'estate', full && G.set.story && G.up.filter(k => E.has(G, k)).length >= 6 && 'ordine', full && G.set.grow && G.lvl >= 4 && 'leggenda']);
    const top = Math.max(1, ...G.hist.map(h => Math.max(h.profit, h.best.profit))), say = (() => {
      const pr = s.top - s.got - s.waste - s.missed, m = Math.max(s.waste, s.missed, pr); if (s.eff >= .85) return [`Il ${pct(s.eff)} di quello che c\u2019era da prendere. Te lo dico una volta sola: bravo.`, 'wow']; if (!s.sold) return ['Non hai venduto niente. Almeno il mare era bello.', 'male'];
      if (m === s.waste) return [`Hai buttato ${n1(s.unsold, 'bicchiere', 'bicchieri')}, ${eur(s.waste)}. La prossima volta guarda quanti ne hai venduti in un giorno simile e preparane al massimo il 20% in più.`, 'male'];
      if (m === s.missed) return [`${n1(s.dry, 'cliente è rimasto', 'clienti sono rimasti')} a secco: ${eur(s.missed)} mancati. Quando finisci la limonata, il giorno dopo alza il prezzo o le dosi.`, 'male'];
      if (s.high > s.low) return [`Sei partito caro ${n1(s.high, 'giorno', 'giorni')} su ${G.hist.length}. Quando rinfresca il prezzo si abbassa, l\u2019orgoglio pure.`, 'male']; if (s.low) return [`Hai chiesto troppo poco ${n1(s.low, 'giorno', 'giorni')} su ${G.hist.length}. Col caldo la gente paga: chiedi.`, 'male']; return ['Nessun errore grosso, tanti piccoli. Il margine sta nei giorni di sole: lì osa di più.', 'ok'];
    })();
    const canDare = !G.duel && !G.set.rewind && !G.repeat && (G.moves || []).length === G.hist.length + (G.quit ? 1 : 0);
    $('final').innerHTML = `<h2 tabindex="-1">${G.quit ? 'Chiosco chiuso' : s.rank}</h2><div class="tot">${eur(G.cash)}</div><p>${G.guest ? `Partita di ${esc(G.guest)}. ` : ''}${G.quit ? `Hai resistito fino al giorno ${G.day + 1} di ${G.set.days}. ` : ''}${isRec ? `<b>Nuovo record in ${modeName(G.mode)}.</b> ` : old && valid ? `Il record in ${modeName(G.mode)} resta ${eur(old.cash)}. ` : !valid && !G.duel ? 'Partita di allenamento, senza record. ' : ''}${loan ? (G.repaid >= loan ? `La nonna si è ripresa i suoi ${eur(loan)}. ` : `La nonna rivoleva ${eur(loan)}, ha trovato ${eur(G.repaid)}. `) : ''}${G.shopSpent ? `Hai investito ${eur(G.shopSpent)} in bottega.` : ''}</p>
      <div class="eff" role="img" aria-label="${pct(s.eff)} del possibile"><i style="width:${pct(s.eff)}"></i></div><p>Hai preso il <b>${pct(s.eff)}</b> di quello che si poteva guadagnare giorno per giorno: ${eur(s.got)} su ${eur(s.top)}.</p>
      ${G.duel ? '<div class="vs" id="vsend" style="margin-bottom:4px"></div>' : ''}${speak(...say)}${med}<div class="days" role="img" aria-label="Utile di ogni giorno confrontato con il massimo possibile">${G.hist.map(h => `<div title="Giorno ${h.day + 1}: ${eur(h.profit)} su ${eur(h.best.profit)}"><i class="b" style="height:${(Math.max(0, h.best.profit) / top * 100).toFixed(1)}%"></i><i class="m k1" style="height:${(Math.max(0, h.profit) / top * 100).toFixed(1)}%"></i></div>`).join('')}</div>${G.hist.length <= 14 ? `<div class="ic">${G.hist.map(h => Art.svg(h.real)).join('')}</div>` : ''}<div class="key" style="margin-bottom:14px"><span><i class="k1"></i>il tuo utile</span><span><i class="b" style="background:light-dark(#ffe88a,#5f6aa8)"></i>il massimo possibile</span></div>
      <div class="acts">${G.duel ? '<button class="big" id="b-rank">Vedi la classifica</button>' : `<button class="big" id="b-again">Nuova partita</button><div class="two"><button class="alt" id="b-same">Rigioca la settimana</button>${canDare ? '<button class="alt" id="b-dare">Sfida gli amici</button>' : '<button class="alt" id="b-copy">Copia risultato</button>'}</div>`}<button class="alt" id="b-home">Torna alla copertina</button></div>`;
    const g = G, txt = `Limoniamo, ${modeName(g.mode)}: ${eur(g.cash)}, ${s.rank}, ${pct(s.eff)} del possibile. Codice settimana ${g.code}`; G.over = true; duelEnd(); show('final'); G = g; store.game = null; const keep = G; G = null; save(); G = keep; Scene.clock(1);
    if (s.eff >= .62) { Sound.fx('win'); Scene.set({ event: 'festa', idle: true }); }
    const on = (id, f) => { if ($(id)) $(id).onclick = f; };
    on('b-rank', () => openRoom(g.duel)); on('b-dare', () => { solo = { m: g.mode === 'giorno' ? 'classica' : g.mode === 'maratona' && !g.set.grow ? 'maratona1' : g.mode, c: g.code, set: g.set, g: !!g.set.gradi, k: g.moves.join('_'), cash: g.cash }; page = 'new'; sheet('duel'); });
    on('b-again', () => { if (store.mode === 'giorno') store.mode = 'classica'; begin(); }); on('b-same', () => { store.mode = g.mode === 'giorno' ? 'classica' : g.mode; if (g.mode === 'mia') store.custom = { ...g.set }; begin(g.code); }); $('b-home').onclick = () => { G = null; Net.close(); home(); };
    on('b-copy', async () => { try { await navigator.clipboard.writeText(txt); toast('<span>Risultato copiato</span>', 1600); } catch (e) { toast(`<span><small>${esc(txt)}</small></span>`, 7000); } });
  }

  // ---------- bottega e taccuino ----------
  function shop() {
    const left = G.set.days - G.day, all = Object.entries(E.SHOP).filter(([k]) => E.listed(G, k)), mine = G.hp ? all.filter(([k]) => G.up.includes(k) && G.hp[k] !== undefined) : [], sale = all.filter(([k]) => !mine.some(m => m[0] === k) && (E.unlocked(G, k) || G.up.includes(k))), later = all.filter(([k]) => !E.unlocked(G, k) && !G.up.includes(k));
    const say = i => G.set.gradi || !i.old ? i.text : i.old, worn = E.worn(G), all$ = E.repairSum(G);
    const item = ([k, i]) => { const own = G.up.includes(k); return `<div class="it">${Art.svg(k)}<div><b>${i.name}</b><small>${k === 'radio' && G.set.grow ? 'La fama sale il 40% più in fretta' : say(i)}</small></div><button class="big" data-buy="${k}" ${own || G.cash < E.priceOf(G, k) ? 'disabled' : ''}>${own ? 'Tuo' : eur(E.priceOf(G, k))}</button></div>`; };
    $('c-shop').innerHTML = `<p>In cassa hai <b>${eur(G.cash)}</b>. ${G.set.story ? 'Gli attrezzi si consumano ogni notte: sotto metà possono rompersi.' : 'Quello che compri resta fino a fine partita e si vede sul chiosco.'} ${n1(left, 'giorno', 'giorni')} per ripagarlo, oggi compreso.</p>`
      + (mine.length ? `<h3>I tuoi attrezzi</h3>${worn.length > 1 ? `<button class="big fixall" data-all ${G.cash < all$ ? 'disabled' : ''}>Ripara tutto, ${eur(all$)}</button>${G.cash < all$ ? `<p class="cap">Ti mancano ${eur(all$ - G.cash)}. Puoi riparare un attrezzo alla volta.</p>` : ''}` : ''}${mine.map(([k, i]) => { const h = G.hp[k], c = E.repairCost(G, k), q = E.breakRisk(G, k); return `<div class="it">${Art.svg(k)}<div><b>${i.name}</b><div class="hp ${h <= 0 ? 'x' : h <= 50 ? 'w' : ''}" role="img" aria-label="Stato ${h}%"><i style="width:${Math.max(3, h)}%"></i></div><small>${h === 0 ? '<b class="w">Rotto: non funziona</b>' : q ? `<b class="w">Rischio di rottura stanotte: ${pct(q)}</b>` : say(i)}</small></div>${c ? `<button class="${h <= 50 ? 'big' : 'alt'}" data-fix="${k}" ${G.cash < c ? 'disabled' : ''}>Ripara<br>${eur(c)}</button>` : '<span class="okk">A posto</span>'}</div>`; }).join('')}` : '')
      + (sale.some(([k]) => !G.up.includes(k)) ? `${mine.length || later.length || G.up.length ? '<h3>In vendita</h3>' : ''}${sale.filter(([k]) => !G.up.includes(k)).map(item).join('')}` : '') + (later.length ? `<h3>Più avanti</h3>${later.map(([k, i]) => `<div class="it lock">${Art.svg(k)}<div><b>${i.name}</b><small>${say(i)}</small></div><span class="okk">${G.set.story ? `Dal giorno ${Math.ceil(i.story * G.set.days / 30) + 1}` : E.LEVELS[i.lvl][1]}</span></div>`).join('')}` : '')
      + (sale.some(([k]) => G.up.includes(k)) ? `<h3>${mine.length ? 'Tuoi per sempre' : 'Già tuoi'}</h3>${sale.filter(([k]) => G.up.includes(k)).map(item).join('')}` : '');
  }
  $('c-shop').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const k = b.dataset.buy, f = b.dataset.fix, y = $('c-shop').scrollTop;
    if (k) { if (!E.buy(G, k)) return; act(Duel.TAG[k]); Sound.fx('buy'); } else if (f) { if (!E.repair(G, f)) return; act('P' + Duel.TAG[f]); Sound.fx('coin'); } else if ('all' in b.dataset) { const l = E.worn(G); if (!E.repairAll(G)) return; act(G.set.gradi ? 'Q' : l.map(x => 'P' + Duel.TAG[x]).join('')); Sound.fx('coin'); } else return;
    { const c0 = dec.cups; clampDec(); block = dec.cups < c0 ? `Con i soldi rimasti prepari ${n1(dec.cups, 'bicchiere', 'bicchieri')}.` : ''; } rescale(); save(); hud(); strip2(); paint(); shopBtn(); Scene.set(scenario(G)); shop(); $('c-shop').scrollTop = y;
    if (k && Object.keys(E.SHOP).filter(x => E.listed(G, x)).every(x => G.up.includes(x))) { const m = award(['bottega']); if (m) toast(m, 3400); }
  };
  function notes() {
    const h = G.hist; $('c-notes').innerHTML = `<button class="alt" data-situa style="width:100%;margin:2px 0 14px">${E.long(G.set) ? 'Scelte, bonus e imprevisti' : 'Bonus e imprevisti'}</button>` + (h.length ? `<p>Prima di decidere, cerca un giorno simile a oggi: ti dice quanta gente passa e a che prezzo compra.</p><table class="nt"><tr><th>Giorno</th><th>Prezzo</th><th>Fatti</th><th>Venduti</th><th>Ne volevano</th></tr>${[...h].reverse().map(r => `<tr><td>${Art.svg(r.real)}<span>${r.day + 1}, ${r.temp}°</span></td><td>${(r.price / 100).toFixed(2).replace('.', ',')}</td><td>${r.stock}</td><td>${r.sold}</td><td>${r.sold + r.dry}</td></tr>${r.event ? `<tr><td colspan="5" style="display:table-cell;border:0;padding:0 0 6px;font-size:14px;font-weight:500;color:var(--soft);text-align:left">${E.ev(r.event).name}</td></tr>` : ''}`).join('')}</table>` : '<p>Vuoto. Da stasera qui trovi, per ogni giorno, il meteo, il prezzo, quanti bicchieri hai fatto e quanti ne avrebbero voluti.</p>');
  }

  // ---------- impostazioni ----------
  const seg = (k, opts, v) => `<div class="seg" role="group">${opts.map(([x, t]) => `<button data-s="${k}" data-v="${x}" aria-pressed="${String(x) === String(v)}">${t}</button>`).join('')}</div>`, sw = (k, v, id) => `<input type="checkbox" class="sw" id="${id || 's-' + k}" data-t="${k}" ${v ? 'checked' : ''}>`;
  const stp = (k, v, d) => `<div class="st"><button class="pm" data-n="${k}" data-d="${-d}" aria-label="Meno">−</button><b>${eur(v)}</b><button class="pm" data-n="${k}" data-d="${d}" aria-label="Più">+</button></div>`;
  function settings() {
    const s = setFor(store.mode), p = store.prefs, y = $('c-set').scrollTop, live = G && !G.over && view !== 'home', on = Object.keys(E.EVENTS).filter(k => !s.off.includes(k)).length;
    $('c-set').innerHTML = `${live ? `<div class="three" style="grid-template-columns:1fr 1fr;margin-top:4px"><button class="alt" data-go="home">Torna alla copertina</button><button class="alt" data-go="help">Come si gioca</button></div>` : ''}
    <h3>Audio e ritmo</h3><div class="row"><label for="s-music"><b>Musica</b><small>Un mandolino che improvvisa</small></label>${sw('music', p.music)}</div><div class="row"><label for="s-fx"><b>Effetti sonori</b></label>${sw('fx', p.fx)}</div><div class="row"><label for="s-fast"><b>Giornata veloce</b></label>${sw('fast', p.fast)}</div>
    <div class="row"><div><b>Nonna Pina</b><small>Commenta ogni giornata</small></div><div class="full">${seg('nonna', [['schietta', 'Senza filtri'], ['numeri', 'Solo numeri'], ['muta', 'Muta']], p.nonna)}</div></div>
    <h3>Regole: ${modeName(store.mode)}</h3><p>${live ? 'Le regole nuove valgono dalla prossima partita. ' : ''}Se cambi qualcosa, passi alla modalità Su misura.</p>
    <div class="row"><b>Durata</b>${seg('days', [[7, '7 giorni'], [14, '14'], [30, '30']], s.days)}</div><div class="row"><b>Soldi in tasca</b>${seg('cash', [[100, '1 €'], [200, '2 €'], [500, '5 €'], [1000, '10 €']], s.cash)}</div>
    <div class="row"><b>Costo di un bicchiere</b>${stp('cost', s.cost, 5)}</div><div class="row"><b>Costo di un cartello</b>${stp('sign', s.sign, 10)}</div>
    <div class="row"><div><b>Previsioni del tempo</b><small>${{ esatte: 'Quello che leggi succede', affidabili: 'Sbagliano una volta su cinque circa', ballerine: 'Sbagliano una volta su tre circa' }[s.forecast]}</small></div><div class="full">${seg('forecast', [['esatte', 'Esatte'], ['affidabili', 'Affidabili'], ['ballerine', 'Ballerine']], s.forecast)}</div></div>
    <div class="row"><label for="s-fame"><b>Fama</b><small>Servire bene porta gente domani, lasciare a secco la allontana</small></label>${sw('fame', s.fame)}</div><div class="row"><label for="s-shop"><b>Bottega</b><small>Sei attrezzi per migliorare il chiosco</small></label>${sw('shop', s.shop)}</div><div class="row"><label for="s-grow"><b>Regole della Maratona</b><small>La fama cresce molto di più, con scelte e attrezzi nuovi</small></label>${sw('grow', s.grow)}</div><div class="row"><label for="s-story"><b>Regole dell\u2019Estate</b><small>Capitoli, suolo pubblico, rincari, guasti e scelte</small></label>${sw('story', s.story)}</div><div class="row"><label for="s-rewind"><b>Rigioca il giorno</b><small>Puoi tornare indietro ogni sera, ma senza record</small></label>${sw('rewind', s.rewind)}</div>
    <h3>Imprevisti</h3><div class="row"><div><b>${s.events ? n1(s.events, 'imprevisto', 'imprevisti') + ' a settimana' : 'Nessun imprevisto'}</b></div><div class="full"><input type="range" id="s-events" min="0" max="7" value="${s.events}" style="--p:${(s.events / 7 * 100).toFixed(0)}%" aria-label="Imprevisti a settimana"></div></div>
    ${s.events ? `<div class="row"><div><b>Quando li scopri</b><small>I prezzi del mercato li vedi sempre al mattino</small></div><div class="full">${seg('eventsWhen', [['mattina', 'Al mattino'], ['sorpresa', 'A chiosco aperto']], s.eventsWhen)}</div></div><div class="row"><label for="s-strong"><b>Effetti esagerati</b><small>Ogni imprevisto colpisce molto più forte</small></label>${sw('strong', s.strong)}</div>
    <h3>Quali possono capitare</h3><p>${on ? `${on} su ${Object.keys(E.EVENTS).length} nel mazzo.` : 'Mazzo vuoto: non capiterà niente.'}</p><div class="evs">${Object.keys(E.EVENTS).map(k => { const e = E.strong(E.EVENTS[k], s.strong); return `<label for="e-${k}">${Art.svg(k)}<span class="row" style="display:block;padding:0;border:0"><b>${e.name}</b><small>${e.text}</small></span>${sw('ev:' + k, !s.off.includes(k), 'e-' + k)}</label>`; }).join('')}</div>` : ''}
    <h3>Ricomincia da zero</h3><p>Cancella record, maioliche e partita in corso.</p><button class="alt" data-go="wipe">Cancella tutto</button><p style="margin-top:22px;text-align:center">Versione 9</p>`;
    $('c-set').scrollTop = y;
  }
  function tweak(k, v) { if (['nonna'].includes(k)) store.prefs[k] = v; else { store.custom = { ...setFor(store.mode), [k]: v, ...(v === true && k === 'grow' ? { story: false } : v === true && k === 'story' ? { grow: false } : {}) }; store.mode = 'mia'; } save(); settings(); if (view === 'home') home(); }
  $('c-set').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const { s, v, n, d, go } = b.dataset; if (s) { Sound.fx('tap'); tweak(s, /^\d+$/.test(v) ? +v : v); const f = $('c-set').querySelector(`[data-s="${s}"][data-v="${v}"]`); f && f.focus({ preventScroll: true }); }
    if (n) { const c = setFor(store.mode)[n], lim = n === 'cost' ? [10, 50] : [10, 100], x = Math.max(lim[0], Math.min(lim[1], c + +d)); if (x !== c) { Sound.fx('tick'); tweak(n, x); const f = $('c-set').querySelector(`[data-n="${n}"][data-d="${d}"]`); f && f.focus({ preventScroll: true }); } }
    if (go === 'home') { $('d-set').close(); leave(); } if (go === 'help') { $('d-set').close(); sheet('help'); }
    if (go === 'wipe') { if (b.dataset.sure) { store = blank(); G = null; try { localStorage.removeItem(KEY); } catch (x) { /* niente da cancellare */ } save(); $('d-set').close(); applyPrefs(); home(); toast('<span>Cancellato tutto</span>', 1800); } else { b.dataset.sure = 1; b.textContent = 'Sicuro? Tocca di nuovo per cancellare'; } }
  };
  $('c-set').onchange = e => { const t = e.target; if (t.dataset.t) { const k = t.dataset.t; if (k.startsWith('ev:')) { const x = k.slice(3), s = setFor(store.mode); tweak('off', t.checked ? s.off.filter(o => o !== x) : [...s.off, x]); } else if (['music', 'fx', 'fast'].includes(k)) { store.prefs[k] = t.checked; applyPrefs(); save(); } else tweak(k, t.checked); const f = $(t.id); f && f.focus({ preventScroll: true }); } if (t.id === 's-events') { tweak('events', +t.value); $('s-events').focus({ preventScroll: true }); } };
  function leave() { Net.close(); if (Scene.busy()) Scene.stop(); if (view === 'live') G.phase = 'sera'; if (G && G.over) G = null; home(); }

  // ---------- altri fogli ----------
  function medals() { const n = Object.keys(MEDALS).filter(k => store.medals[k]).length; $('c-medals').innerHTML = `<p>${n} su ${Object.keys(MEDALS).length} sulla parete. In tutto hai venduto ${n1(store.stats.sold, 'bicchiere', 'bicchieri')} in ${n1(store.stats.games, 'partita', 'partite')}.</p><div class="tls">${Object.entries(MEDALS).map(([k, m]) => `<div class="${store.medals[k] ? '' : 'off'}">${Art.tile(m[0], !!store.medals[k])}<b>${m[1]}</b>${m[2]}</div>`).join('')}</div>`; }
  function help() {
    $('c-help').innerHTML = `<div class="how">${[['cup', 'Ogni mattina decidi quanti bicchieri preparare, a che prezzo venderli e quanti cartelli mettere. Quello che avanza la sera si butta.'], ['gente', 'Ogni passante ha un suo prezzo massimo. Se chiedi di più tira dritto, se chiedi di meno compra. Contano i gradi: più fa caldo, più accetta di pagare. Il cielo decide quanta gente passa.'], ['cartello', 'I cartelli portano gente, ma ognuno rende meno del precedente.'], ['temporale', 'La previsione ha un rischio dichiarato: se dice 30%, tre volte su dieci va davvero così.'], ['corsa', 'Gli imprevisti possono aiutarti o rovinarti la giornata. Li accendi, li spegni e scegli quanti dalle impostazioni.'], ['limoni', 'I limoni accanto alla cassa sono la fama. Chi resta a secco o trova prezzi assurdi ne parla in giro, e domani passa meno gente.'], ['corona', 'Nella Maratona la fama cresce per 30 giorni: più sei famoso, più vendi e più puoi chiedere. Ogni livello porta attrezzi nuovi.'], ['ferragosto', 'Nell\u2019Estate intera paghi il suolo pubblico ogni sera, i limoni rincarano e gli attrezzi si rompono. Se non paghi, il Comune ti porta via qualcosa.'], ['sfida', 'In Sfida gli amici crei una partita e ottieni un codice. Chi lo inserisce gioca la tua stessa settimana, e la classifica è una sola per tutti.'], ['bottega', 'La bottega vende attrezzi che restano fino alla fine. Prima li compri, più rendono.'], ['occhio', 'La sera vedi la mossa migliore, calcolata sulla stessa folla e con gli stessi soldi in tasca. Il titolo finale dipende da quanta parte ne hai presa.']].map(x => `<div>${Art.svg(x[0])}<p>${x[1]}</p></div>`).join('')}</div>`;
  }
  const FILL = { situa, duel: duelSheet, modes, set: settings, shop, notes, medals, help };
  function sheet(n) { FILL[n](); Sound.fx('paper'); const d = $('d-' + n); d.showModal(); d.querySelector('.sc').scrollTop = 0; }
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }));

  // ---------- sfida alla limonata ----------
  let page = 'home', solo = null, pick2 = 'classica', roomTag = '', met = {}, late = {}, redraw = 0; // met: partite in cui abbiamo già trovato qualcuno in rete
  const SITE = 'https://lorenzopetruzziello-prog.github.io/due-euro/';
  const duels = () => Object.entries(store.duels).sort((a, b) => b[1].at - a[1].at), mineOf = d => d.e.find(x => x.i === store.me.id), days = d => Duel.rules(d).days;
  const doneBy = (d, x) => { const o = x && Duel.replay(d, x.k); return !!(o && o.done); }, who = (d, x) => x.i === store.me.id ? 'Tu' : esc(x.n);
  function watch(tag) { // ci si collega alla partita e si ascoltano gli altri
    const d = store.duels[tag]; if (!d) return;
    Net.open(tag, { state: netLine, got: (k, body) => heard(tag, d, k, body) });
    if (d.known) Net.put('info', Duel.info(d)); for (const x of d.e) Net.put(x.i, Duel.entry(x));
  }
  function heard(tag, d, k, body) {
    met[tag] = true;
    if (k === 'info') { const o = !d.known && Duel.readInfo(body); if (!o) return; d.known = true; d.by = o.by; if (d.m === 'mia') d.r = o.r; save(); Net.put('info', Duel.info(d)); for (const [a, b] of Object.entries(late[tag] || {})) heard(tag, d, a, b); delete late[tag]; refresh(); return; }
    if (d.m === 'mia' && !d.known) { (late[tag] = late[tag] || {})[k] = body; return; } // le regole non sono ancora arrivate
    const ev = Duel.accept(d, k, body); if (!ev) return; save(); Net.put(k, Duel.entry(d.e.find(x => x.i === k)));
    clearTimeout(redraw); redraw = setTimeout(refresh, 150); if (k === store.me.id || view === 'live') return;
    if (ev.done) { toast(Art.svg('corona') + `<span>${esc(ev.n)} ha finito<small>${eur(ev.cash)}</small></span>`, 3200); Sound.fx('win'); } else if (ev.joined && !ev.day) { toast(Art.svg('sfida') + `<span>${esc(ev.n)} è della partita</span>`, 2200); Sound.fx('tap'); }
  }
  function refresh() { if ($('d-duel').open && page === 'room' && !$('d-guest')) { const y = $('c-duel').scrollTop; duelSheet(); $('c-duel').scrollTop = y; } if (G && G.duel) { duelDay(); duelEnd(); } }
  function duelPush() { // dopo ogni giorno le mosse entrano in classifica
    const d = G && G.duel && store.duels[G.duel]; if (!d) return; const k = (G.moves || []).join('_'); let x = d.e.find(e => e.i === G.pid); if (!x) { x = { i: G.pid, n: G.guest || store.me.name, k: '' }; d.e.push(x); }
    if (k.length > x.k.length && Duel.replay(d, k)) x.k = k; d.at = Date.now(); if (G.over) d.game = null; save(); if (Net.tag() !== G.duel) watch(G.duel); else Net.put(x.i, Duel.entry(x));
  }
  const row = (pos, name, sub, val, me) => `<div class="rk${me ? ' me' : ''}"><b>${pos}</b><span>${name}${sub ? `<small>${sub}</small>` : ''}</span><b>${val}</b></div>`;
  function duelDay() { // la sera: a che punto erano gli altri dopo lo stesso giorno
    const el = $('vs'), d = G && store.duels[G.duel]; if (!el || !d) return; const i = G.hist.length - 1, l = Duel.evening(d, i), at = l.findIndex(x => x.i === G.pid), cut = l.length > 5 ? [...l.slice(0, 4), l[Math.max(4, at)]] : l;
    el.innerHTML = `<h3>La sfida dopo il giorno ${i + 1}</h3>` + (l.length < 2 ? `<p>${d.e.length > 1 ? 'Sei il primo ad arrivare fin qui. Gli altri devono ancora raggiungerti.' : 'Per ora giochi da solo: manda il codice agli amici.'}</p>` : cut.map(x => row(l.findIndex(y => y.cash === x.cash) + 1, who(d, x), '', eur(x.cash), x.i === G.pid)).join(''));
  }
  function duelEnd() {
    const el = $('vsend'), d = G && store.duels[G.duel]; if (!el || !d) return; const { done, live } = Duel.board(d), me = done.find(x => x.i === G.pid); if (!me) return;
    el.innerHTML = `<h3>${done.length > 1 ? `Sei ${me.pos}º su ${done.length} arrivati` : 'Sei il primo a finire'}</h3>` + (done.length > 1 ? done.slice(0, 4).map(x => row(x.pos, who(d, x), '', eur(x.cash), x.i === G.pid)).join('') : '') + (live.length ? `<p style="padding-top:8px">${live.length === 1 ? 'Manca ancora ' + who(d, live[0]) : `Mancano ancora in ${live.length}`}: la classifica si aggiorna da sola.</p>` : '');
  }
  function netLine() { const el = $('netl'), d = store.duels[roomTag]; if (!el || !d) return; const up = Net.up(); el.className = 'net' + (up ? ' ok' : ''); el.lastChild.textContent = up ? 'Classifica in diretta' : navigator.onLine === false ? 'Senza internet: la classifica si aggiorna quando torni in linea' : 'Mi collego alla classifica…'; }
  function openRoom(tag) { roomTag = tag; page = 'room'; if ($('d-duel').open) duelSheet(); else sheet('duel'); watch(tag); $('c-duel').scrollTop = 0; netLine(); }
  function keep(d) { // al massimo venti sfide: si tolgono le più vecchie, mai quelle da finire
    const tag = Duel.tag(d); store.duels[tag] = d; for (const [t] of duels().filter(([t, x]) => t !== tag && !x.game).slice(19)) delete store.duels[t]; save(); return tag;
  }
  const addMe = (d, k) => { if (!mineOf(d) && d.e.length < Duel.MAX) d.e.push({ i: store.me.id, n: store.me.name, k: k || '' }); };
  function nameOk() { const el = $('d-name'); if (!el) return !!store.me.name; const n = Duel.cleanName(el.value); el.classList.toggle('bad', !n); if (!n) { el.focus(); toast('<span>Scrivi il tuo nome</span>', 1800); return false; } store.me.name = n; save(); return true; }
  const nameField = () => `<label class="fld">Il tuo nome in classifica<input id="d-name" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(store.me.name)}" placeholder="Va bene un soprannome"><small>Passa da un servizio pubblico: meglio un soprannome.</small></label>`;
  const PICK = { classica: '7 giorni, 2 imprevisti', purista: '7 giorni, niente imprevisti', follia: '7 giorni, tutto esagerato', maratona: '30 giorni, più fama più vendi', estate: '30 giorni duri: affitto, guasti, scelte' };
  const modeList = () => `<div class="pick">${[...Object.keys(PICK), 'mia'].map(m => `<button data-p="${m}" aria-pressed="${m === pick2}">${Art.svg(MODEART[m])}<span><b>${modeName(m)}</b><small>${PICK[m] || modeText(m)}</small></span><i></i></button>`).join('')}</div>`;
  function race(d, rows) { // l'andamento dei soldi, giorno per giorno
    const top = rows.slice(0, 5), start = Duel.rules(d).cash, n = days(d), mx = Math.max(start, ...top.flatMap(x => x.trace)) * 1.06, W = 340, H = 176, X = i => 8 + i * (W - 108) / n, Y = v => H - 22 - v / mx * (H - 34), col = ['#2a6df0', '#e5432f', '#2f9a4e', '#e08600', '#9a55c8'];
    const lab = top.map((x, i) => ({ y: Y(x.trace[n - 1]), i })).sort((a, b) => a.y - b.y); for (let i = 1; i < lab.length; i++) lab[i].y = Math.max(lab[i].y, lab[i - 1].y + 15); const over = lab.length ? lab[lab.length - 1].y - (H - 14) : 0; if (over > 0) for (const l of lab) l.y -= over;
    return `<svg class="race" viewBox="0 0 ${W} ${H}" role="img" aria-label="Soldi in cassa giorno per giorno"><path d="M8 ${H - 22}H${X(n)}" stroke="var(--line)" stroke-width="2"/>${(n > 14 ? [10, 20, 30] : Array.from({ length: n }, (_, i) => i + 1)).map(i => `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" fill="var(--soft)" style="font-weight:500">${i}</text>`).join('')}${top.map((x, i) => `<path d="M${X(0)} ${Y(start).toFixed(1)}${x.trace.map((v, j) => `L${X(j + 1).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="${col[i]}" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(n)}" cy="${Y(x.trace[n - 1]).toFixed(1)}" r="4.500" fill="${col[i]}"/>`).reverse().join('')}${lab.map(l => `<text x="${X(n) + 10}" y="${(l.y + 4).toFixed(1)}" fill="${col[l.i]}">${who(d, top[l.i])}</text>`).join('')}</svg>`;
  }
  function duelHome() {
    const l = duels(); $('t-duel').textContent = 'Sfida alla limonata';
    return `<p>Stessa settimana, stesso meteo, stessi clienti per tutti. Vince chi chiude con più soldi. Ognuno gioca quando vuole.</p>${nameField()}<button class="big" data-q="new">Crea una partita</button><div class="enter"><h3>Unisciti a una partita</h3><form id="f-join"><input id="d-code" maxlength="60" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="CODICE" aria-label="Codice della partita"><button class="big">Unisciti</button></form><p class="err" id="d-err" role="alert"></p></div>
      ${l.length ? `<h3>Le tue partite</h3>${l.map(([t, d]) => { const b = Duel.board(d), me = b.done.find(x => x.i === store.me.id); return `<button class="dl" data-r="${t}"><span><b>${t}</b><small>${modeName(d.m)}, ${n1(d.e.length, 'giocatore', 'giocatori')}${b.done.length > 1 ? `, in testa ${who(d, b.done[0]).replace('Tu', 'tu')}` : ''}</small></span><em>${d.game && !me ? `Giorno ${Math.min(d.game.day + 1, days(d))}` : me ? `${me.pos}º su ${b.done.length}` : 'Da giocare'}</em></button>`; }).join('')}` : ''}`;
  }
  function verdictOf(d, b) { // la nonna sulla classifica
    const w = b.done[0], z = b.done[1]; if (!z) return ''; const gap = w.cash - z.cash, me = w.i === store.me.id;
    return gap === 0 ? 'Pari al centesimo. Non esiste: rivincita, subito.' : gap < 500 ? `${me ? 'Sei davanti' : esc(w.n) + ' è davanti'} per ${eur(gap)}. Una mancia. Io la rigiocherei.` : w.cash > z.cash * 2 ? `${me ? 'Hai fatto' : esc(w.n) + ' ha fatto'} più del doppio del secondo. Gli altri la limonata la vendevano o la regalavano?` : `${eur(gap)} tra il primo e il secondo. Stessa piazza, stessi clienti: niente scuse.`;
  }
  function duelRoom(d) {
    const b = Duel.board(d), many = b.done.length > 1, fin = doneBy(d, mineOf(d)), ready = d.m !== 'mia' || d.known, s = ready ? Duel.rules(d) : null, idle = fin && !d.game; $('t-duel').textContent = many && !b.live.length ? 'Classifica finale' : 'Partita';
    const intro = ready ? `${d.by && d.by !== store.me.name ? `Creata da ${esc(d.by)}. ` : ''}${modeName(d.m)}: ${n1(s.days, 'giorno', 'giorni')}, ${eur(s.cash)} in tasca.${d.e.length < 2 && !fin ? ' Dai il codice agli amici: lo scrivono in Sfida gli amici.' : ''}` : 'Aspetto le regole da chi ha creato la partita…';
    const play = !ready || idle ? '' : `<button class="big" data-q="play">${d.game ? `${d.game.guest ? `Riprende ${esc(d.game.guest)}` : 'Riprendi'}: giorno ${Math.min(d.game.day + 1, s.days)}` : 'Gioca la tua partita'}</button>`;
    const pod = many ? `<div class="pod">${[1, 0, 2].map(i => { const x = b.done[i]; return x ? `<div class="p${i + 1}">${i ? '' : Art.svg('corona')}<b>${who(d, x)}</b><span>${eur(x.cash)}</span><i>${x.pos}</i></div>` : '<div></div>'; }).join('')}</div>` : '';
    const rest = !ready ? '' : (many ? b.done.slice(3) : b.done).map(x => row(x.pos, who(d, x), pct(x.eff) + ' del possibile', eur(x.cash), x.i === store.me.id)).join('') + b.live.map(x => row('·', who(d, x), x.trace.length ? `giorno ${Math.min(x.trace.length + 1, s.days)} di ${s.days}` : x.i === store.me.id ? 'devi ancora iniziare' : 'deve ancora iniziare', x.trace.length ? eur(x.cash) : '', x.i === store.me.id)).join('');
    const say = { top: x => `${signed(x.top)} nel giorno ${x.day}`, eff: x => `${pct(x.eff)} di quello che si poteva guadagnare`, unsold: x => n1(x.unsold, 'bicchiere buttato', 'bicchieri buttati'), dry: x => `${n1(x.dry, 'cliente rimasto', 'clienti rimasti')} a secco` };
    const pz = Duel.prizes(b.done).map(([ic, t, x, f]) => `<div class="pz">${Art.svg(ic)}<div><b>${t}: ${who(d, x).replace(/^Tu$/, 'tu')}</b><span>${say[f](x)}</span></div></div>`).join(''), v = verdictOf(d, b);
    return `<div class="code" role="img" aria-label="Codice ${roomTag.split('').join(' ')}">${roomTag.split('').map(c => `<b>${c}</b>`).join('')}</div><p class="net" id="netl"><i></i><span></span></p><p style="text-align:center">${intro}</p>
      <div class="end2">${play}<button class="${idle ? 'big' : 'alt'}" data-q="send">${fin && many ? 'Manda la classifica' : 'Manda il codice'}</button>${idle ? '<div class="two"><button class="alt" data-q="guest">Passa il telefono</button><button class="alt" data-q="again">Rivincita</button></div>' : ''}</div>
      ${pod}${many ? '' : ready ? '<h3>Chi c\u2019è</h3>' : ''}${rest}${v ? speak(v, 'wow') : ''}${many ? `<h3>I soldi, giorno per giorno</h3>${race(d, b.done)}` : ''}${pz ? `<h3>Premi</h3>${pz}` : ''}<div class="end2"><button class="alt" data-q="home">Tutte le partite</button></div>`;
  }
  function duelSheet() {
    const d = store.duels[roomTag]; if (page === 'room' && !d) page = 'home';
    if (page === 'new') { $('t-duel').textContent = solo ? 'Sfida gli amici' : 'Crea una partita'; $('c-duel').innerHTML = solo ? `<p>I tuoi amici giocheranno la settimana che hai appena finito. Da battere: <b>${eur(solo.cash)}</b>.</p>${nameField()}<button class="big" data-q="make">Crea la partita</button>` : `<p>Con quali regole giocate?</p>${modeList()}<button class="big" data-q="make">Crea e ottieni il codice</button>`; }
    else $('c-duel').innerHTML = page === 'home' ? duelHome() : duelRoom(d); netLine();
  }
  function duelPlay(d, guest) {
    const tag = Duel.tag(d);
    if (d.game) G = E.hydrate(d.game);
    else {
      const seen = store.codes.includes(d.c); G = Duel.fresh(d); G.duel = tag; G.pid = guest ? Duel.newId() : store.me.id; if (guest) { G.guest = guest; d.e.push({ i: G.pid, n: guest, k: '' }); }
      G.official = !seen && !guest; G.repeat = seen; G.moves = []; G.buf = ''; store.codes = [...store.codes.filter(c => c !== d.c), d.c].slice(-80); store.stats.games++; dec = { cups: 6, price: 100, signs: 1 };
    }
    undo = null; view = 'plan'; $('d-duel').close(); resume();
  }
  async function send(t) { // foglio di condivisione del telefono, altrimenti appunti
    if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(t); toast('<span>Copiato<small>Incollalo nella chat degli amici.</small></span>', 2400); } catch (e) { toast('<span>Copia non riuscita<small>Detta il codice a voce: sono sei caratteri.</small></span>', 4000); }
  }
  $('c-duel').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const { q, p, r } = b.dataset, d = store.duels[roomTag], top = () => { $('c-duel').scrollTop = 0; };
    if (p) { Sound.fx('tap'); pick2 = p; duelSheet(); $('c-duel').querySelector(`[data-p=${p}]`).focus({ preventScroll: true }); return; } if (r) { Sound.fx('tap'); return openRoom(r); } if (!q) return; Sound.fx('tap');
    if (q === 'new' && nameOk()) { page = 'new'; duelSheet(); top(); }
    if (q === 'make' && nameOk()) { const n = solo ? Duel.create(solo.m, solo.c, solo.set, store.me.name, solo.g) : Duel.create(pick2, E.newCode(), pick2 === 'mia' ? setFor('mia') : null, store.me.name), old = store.duels[Duel.tag(n)]; if (!old) { n.known = true; addMe(n, solo ? solo.k : ''); keep(n); } solo = null; Sound.fx('open'); openRoom(Duel.tag(n)); }
    if (q === 'home') { page = 'home'; if (!(G && G.duel && view !== 'home')) Net.close(); duelSheet(); top(); }
    if (q === 'play') duelPlay(d);
    if (q === 'guest') { b.closest('.end2').innerHTML = '<label class="fld" style="margin:0">Chi gioca adesso?<input id="d-guest" maxlength="14" autocomplete="off" autocapitalize="words"></label><button class="big" data-q="gplay">Inizia la partita</button>'; $('d-guest').focus(); }
    if (q === 'gplay') { const n = Duel.cleanName($('d-guest').value); if (!n) { $('d-guest').classList.add('bad'); $('d-guest').focus(); return; } if (d.e.length >= Duel.MAX) { toast('<span>Partita al completo</span>'); return; } duelPlay(d, n); }
    if (q === 'again') { const n = Duel.create(d.m, E.newCode(), null, store.me.name); n.r = { ...d.r }; n.known = true; addMe(n); Sound.fx('open'); openRoom(keep(n)); toast('<span>Nuova partita, nuovo codice<small>Mandalo agli altri.</small></span>', 2600); }
    if (q === 'send') { const l = Duel.board(d).done, how = `Apri ${SITE} , tocca "Sfida gli amici" e inserisci il codice.\nCodice: ${roomTag}`; send(l.length > 1 && doneBy(d, mineOf(d)) ? `Limoniamo, la classifica\n${l.slice(0, 10).map(x => `${x.pos}. ${x.n}, ${eur(x.cash)}`).join('\n')}\n\nProva a batterci. ${how}` : `Limoniamo? 🍋 Ti sfido: stessa settimana e stessi clienti per tutti, vince chi chiude con più soldi.\n${how}`); }
  };
  $('c-duel').onsubmit = e => {
    e.preventDefault(); const p = Duel.parse($('d-code').value); $('d-err').textContent = p.why || ''; if (p.why || !nameOk()) return; const tag = Duel.tag(p), d = store.duels[tag] || Duel.create(p.m, p.c, null, '', p.g); if (d.e.length >= Duel.MAX && !mineOf(d)) { $('d-err').textContent = 'Partita al completo.'; return; }
    addMe(d); $('d-code').blur(); Sound.fx('open'); openRoom(keep(d)); if (!d.known) setTimeout(() => { if (roomTag === tag && page === 'room' && $('d-duel').open && Net.up() && !d.known && d.e.length < 2) toast('<span>Qui non c\u2019è ancora nessuno<small>Controlla il codice con chi ha creato la partita.</small></span>', 5000); }, 8000);
  };
  $('c-duel').addEventListener('change', e => { if (e.target.id === 'd-name') { const n = Duel.cleanName(e.target.value); if (n) { store.me.name = n; save(); } } });
  $('d-duel').addEventListener('close', () => { solo = null; page = 'home'; if (G && G.duel && view !== 'home') watch(G.duel); else Net.close(); });

  // ---------- comandi ----------
  function applyPrefs() { Sound.set({ music: store.prefs.music, fx: store.prefs.fx }); const on = store.prefs.music || store.prefs.fx; $('b-sound').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${on ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`; $('b-sound').setAttribute('aria-label', on ? 'Silenzia' : 'Attiva l\u2019audio'); }
  $('b-sound').onclick = () => { const on = store.prefs.music || store.prefs.fx; store.prefs.music = store.prefs.fx = !on; applyPrefs(); save(); };
  $('b-menu').onclick = () => sheet('set'); $('b-help').onclick = () => sheet('help'); $('b-medals').onclick = () => sheet('medals'); $('b-shop').onclick = () => sheet('shop'); $('b-notes').onclick = () => sheet('notes'); $('ev').onclick = () => sheet('situa'); $('c-notes').addEventListener('click', e => { if (e.target.closest('[data-situa]')) { $('d-notes').close(); sheet('situa'); } });
  $('b-mode').onclick = $('b-new').onclick = () => sheet('modes'); $('b-duel').onclick = () => { page = 'home'; sheet('duel'); };
  $('c-modes').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; Sound.fx('tap'); const { m, go } = b.dataset;
    if (m) { const y = $('c-modes').scrollTop; store.mode = m; save(); modes(); home(); $('c-modes').scrollTop = y; $('c-modes').querySelector(`[data-m=${m}]`).focus({ preventScroll: true }); }
    if (go) { $('d-modes').close(); go === 'play' ? begin() : sheet('set'); }
  };
  $('b-play').onclick = () => { Sound.fx('tap'); playing() ? resume() : begin(); };
  function resume() { if (G.duel) watch(G.duel); cashShown = G.cash; const l = G.hist[G.hist.length - 1]; if (l) dec = { cups: l.cups, price: l.price, signs: l.signs }; if (G.phase === 'sera' && l) { Scene.set({ weather: l.real, temp: l.temp, event: lookOf(l.event), ...scenario(G), price: l.price, stock: l.unsold, signs: l.signs }); evening(true); } else morning(); }
  $('b-open').onclick = open; $('b-skip').onclick = () => Scene.skip(); $('b-fast').onclick = () => { store.prefs.fast = !store.prefs.fast; $('b-fast').setAttribute('aria-pressed', store.prefs.fast); Scene.speed(store.prefs.fast ? 2.4 : 1); save(); };
  for (const k of ['cups', 'price', 'signs']) {
    const r = $('r-' + k), v = $('v-' + k);
    r.oninput = () => { // la barra va a scatti sensati e si ferma dove finiscono i soldi
      const x = +r.value, st = k === 'cups' ? scale.step : 1, want = k === 'price' ? x * 5 : x >= +r.max ? x : Math.round(x / st) * st, b = dec[k]; dec[k] = want; clampDec(k); block = why(k, want); if (dec[k] !== b) Sound.fx('tick'); paint();
    }; r.onchange = () => paint();
    v.onfocus = () => v.select(); v.onchange = () => { const x = parseFloat(v.value.replace(',', '.')); if (!isNaN(x)) dec[k] = k === 'price' ? Math.round(x * 100) : x; const w = dec[k]; clampDec(k); block = why(k, w); paint(); }; v.onkeydown = e => { if (e.key === 'Enter') v.blur(); if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); nudge(k, e.key === 'ArrowUp' ? 1 : -1); } };
  }
  // tieni premuto + o − per andare veloce. Un solo conteggio alla volta, e si spegne appena il dito si alza, ovunque sia
  let press = null; const release = () => { if (press) { clearTimeout(press.t); press = null; } };
  for (const ev of ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'blur', 'pagehide']) addEventListener(ev, release, true); document.addEventListener('visibilitychange', release);
  document.querySelectorAll('#plan .pm').forEach(b => {
    const k = b.dataset.k, d = +b.dataset.d; let used = false;
    b.addEventListener('pointerdown', e => { if (e.button) return; release(); used = true; if (!nudge(k, d)) return; const me = press = { n: 0, t: 0 }, go = () => { if (press !== me || view !== 'plan' || !nudge(k, d)) return release(); me.n++; me.t = setTimeout(go, Math.max(55, 150 - me.n * 6)); }; me.t = setTimeout(go, 450); });
    b.addEventListener('pointerleave', release); b.addEventListener('lostpointercapture', release); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', () => { if (!used) nudge(k, d); used = false; });
  });
  document.addEventListener('pointerdown', () => { Sound.start(); applyPrefs(); }, { once: true, capture: true }); document.addEventListener('keydown', () => { Sound.start(); applyPrefs(); }, { once: true, capture: true });
  $('scene').addEventListener('click', e => { const h = Scene.hit(e.clientX, e.clientY); if (h === 'gatto') { Sound.fx('meow'); store.stats.cat++; if (store.stats.cat >= 10) { const m = award(['gatto']); if (m) toast(m, 3400); } save(); } else if (h === 'gabbiano') Sound.fx('gull'); else if (h === 'banco') Sound.fx('coin'); });
  addEventListener('resize', frame); new ResizeObserver(frame).observe($('panel'));

  // ---------- avvio ----------
  const hot = window.claude && claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ store: { ...store, game: G && !G.over ? E.strip(G) : null }, dec, view }));
  function start(d) {
    store = adopt((d && d.store) || readLocal()); if (store.game && !store.game.over) { try { G = E.hydrate(store.game); } catch (e) { G = null; } } if (!MODEKEYS.includes(store.mode)) store.mode = 'classica';
    Scene.init($('scene'), { sale: () => Sound.fx('coin'), sour: () => Sound.fx('sour'), gull: () => Sound.fx('gull'), clink: () => Sound.fx('coin'), even: () => Sound.fx('tap'), close: ok => Sound.fx(ok ? 'win' : 'lose'), thunder: () => Sound.fx('thunder') });
    applyPrefs(); if (d && d.view && d.view !== 'home' && G) { resume(); if (d.dec && view === 'plan') { dec = d.dec; clampDec(); paint(); } } else home(); connect();
  }
  // apertura: si vede una volta per sessione, un tocco ovunque entra (e sblocca la musica)
  function enter() { const b = document.body; if (!b.classList.contains('intro')) return; b.classList.remove('intro'); try { sessionStorage.setItem('due-euro-intro', '1'); } catch (e) { /* va bene lo stesso */ } Scene.endIntro(); Scene.clock(.3); Sound.fx('open'); frame(); setTimeout(() => { const x = $('start'); x && x.remove(); frame(); }, 700); }
  function opening() { let seen = false; try { seen = !!sessionStorage.getItem('due-euro-intro'); } catch (e) { /* si mostra e basta */ } if (seen || view !== 'home') { document.body.classList.remove('intro'); $('start').remove(); frame(); return; } $('start').addEventListener('click', enter); frame(); Scene.intro(); }
  hot && hot.ready ? hot.ready(d => { start(d); opening(); }) : (start(hot && hot.data), opening());
}
