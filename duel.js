/* Limoniamo — Sfida alla limonata: stessa settimana per tutti, una classifica sola.
   Una partita è: lettera della modalità + codice settimana (sei caratteri). Di ogni giocatore viaggiano
   solo il nome e le mosse: soldi, premi e classifica si ricalcolano rigiocandole con lo stesso motore,
   quindi un punteggio non si può inventare. */
const Duel = (() => {
  const E = typeof Engine !== 'undefined' ? Engine : require('./engine.js');
  const V = 1, MAX = 24; // V cambia se cambiano le regole del motore
  const MODE = { C: 'classica', P: 'purista', F: 'follia', A: 'maratona', E: 'estate', M: 'maratona1', S: 'mia' }, LETTER = Object.fromEntries(Object.entries(MODE).map(([a, b]) => [b, a]));
  // dalla Versione 9 il prezzo segue i gradi: lettere nuove, così le sfide già create finiscono con le regole di allora
  const MODE9 = { K: 'classica', R: 'purista', X: 'follia', T: 'maratona', Z: 'estate', J: 'mia' }, LETTER9 = Object.fromEntries(Object.entries(MODE9).map(([a, b]) => [b, a]));
  const SHOP = { O: 'ombrellone', S: 'spremitore', G: 'ghiaccio', R: 'radio', F: 'frigo', I: 'insegna', T: 'tenda', M: 'menta', V: 'cassaforte', A: 'cassetta', C: 'contratto', K: 'carretto', B: 'marchio', W: 'pressa', Z: 'terrazza' }, TAG = Object.fromEntries(Object.entries(SHOP).map(([a, b]) => [b, a]));
  const CODE = /^[A-HJ-NP-Z2-9]{5}$/;

  // ---------- regole su misura: si accettano solo valori che le impostazioni permettono ----------
  const num = (v, lo, hi, st) => Number.isInteger(v) && v >= lo && v <= hi && v % st === 0, one = (...a) => v => a.includes(v), bool = v => typeof v === 'boolean';
  const OK = { days: one(7, 14, 30), cash: one(100, 200, 500, 1000), cost: v => num(v, 10, 50, 5), sign: v => num(v, 10, 100, 10), events: v => num(v, 0, 7, 1), eventsWhen: one('mattina', 'sorpresa'), strong: bool, off: v => Array.isArray(v) && v.length <= 16 && v.every(x => typeof x === 'string' && Object.hasOwn(E.EVENTS, x)), forecast: one('esatte', 'affidabili', 'ballerine'), fame: bool, shop: bool, story: bool, grow: bool };
  const diff = s => { const r = {}; for (const k in OK) if (JSON.stringify(s[k]) !== JSON.stringify(E.BASE[k]) && OK[k](s[k])) r[k] = s[k]; return r; };
  const clean = r => { const o = {}; if (r && typeof r === 'object') for (const k in OK) if (Object.hasOwn(r, k) && OK[k](r[k])) o[k] = r[k]; return o; };
  const rules = d => ({ ...E.settingsFor(d.m), ...(d.m === 'mia' ? d.r : {}), rewind: false, gradi: !!d.g });

  const make = (m, code, set, g = true) => ({ m: m === 'giorno' ? 'classica' : m, g: g && m !== 'maratona1' ? 1 : 0, c: code, r: m === 'mia' ? diff(set || {}) : {}, e: [], mine: null, game: null, at: Date.now() });
  const tag = d => (d.g ? LETTER9 : LETTER)[d.m] + d.c;
  const fresh = d => E.newGame({ mode: d.m, set: rules(d), code: d.c });
  const move = (buf, x) => buf + [x.cups, x.price / 5, x.signs].map(n => n.toString(36)).join('.');
  const newId = () => Array.from({ length: 6 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
  const cleanName = n => String(n || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();

  // ---------- rigioca una partita dalle mosse ----------
  const memo = new Map();
  function replay(d, moves) {
    const id = tag(d) + JSON.stringify(d.r) + '|' + moves; if (memo.has(id)) return memo.get(id); let out = null;
    try { out = run(d, moves); } catch (e) { out = null; } if (memo.size > 400) memo.clear(); memo.set(id, out); return out;
  }
  function run(d, moves) {
    const g = fresh(d), trace = []; if (moves === '') return { cash: g.cash, eff: 0, trace, done: false }; if (typeof moves !== 'string' || !/^[A-Za-z0-9._]{1,900}$/.test(moves)) return null;
    for (const mv of moves.split('_')) {
      if (g.over || (E.broke(g) && !/^[LX]/.test(mv))) return null; const m = /^([A-Z]*)(?:([0-9a-z]+)\.([0-9a-z]+)\.([0-9a-z]+))?$/.exec(mv); if (!m) return null; let quit = false;
      for (let q = 0; q < m[1].length; q++) {
        const ch = m[1][q]; if (quit) return null;
        if (ch === 'Y' || ch === 'N') { if (!E.choose(g, ch === 'Y')) return null; continue; } // un bivio dell'estate
        if (ch === 'Q') { if (!E.repairAll(g)) return null; continue; } // tutte le riparazioni insieme
        if (ch === 'P') { const k = SHOP[m[1][++q]]; if (!k || !E.repair(g, k)) return null; continue; } // una riparazione
        if (ch === 'L') { if (!E.broke(g) || g.loan) return null; E.lend(g); }
        else if (ch === 'X') { if (!E.broke(g)) return null; quit = true; }
        else if (!g.set.shop || !SHOP[ch] || (E.SHOP[SHOP[ch]].needs && !g.set[E.SHOP[SHOP[ch]].needs]) || !E.buy(g, SHOP[ch])) return null;
      }
      if (quit) { if (m[2]) return null; E.finish(g); break; }
      if (!m[2]) return null; const x = { cups: parseInt(m[2], 36), price: parseInt(m[3], 36) * 5, signs: parseInt(m[4], 36) };
      if (x.cups > 9999 || !E.valid(g, x)) return null; E.play(g, x); trace.push(g.cash); E.nextDay(g);
    }
    const done = g.over, s = E.summary(g), b = s.bestDay;
    if (done) { if (trace.length) trace[trace.length - 1] = g.cash; while (trace.length < g.set.days) trace.push(g.cash); }
    return { done, cash: g.cash, eff: s.eff, rank: s.rank, trace, unsold: s.unsold, dry: s.dry, sold: s.sold, day: b ? b.day + 1 : 0, top: b ? b.profit : 0, loan: g.loan > 0 };
  }
  // il racconto della partita: scelte, imprevisti e notti, ricostruiti dalle mosse. sera: l'ultimo giorno è giocato ma non è ancora passata la notte
  function diary(G, sera) {
    const g = E.newGame({ mode: G.mode, set: G.set, code: G.code }), list = [], mv = [...(G.moves || []), G.buf || '']; const add = (t, o) => list.push({ d: g.day, t, ...o });
    try {
      mv.forEach((x, n) => {
        const m = /^([A-Z]*)(?:([0-9a-z]+)\.([0-9a-z]+)\.([0-9a-z]+))?$/.exec(x); if (!m || g.over) return;
        for (let q = 0; q < m[1].length; q++) {
          const ch = m[1][q], c0 = g.cash;
          if (ch === 'Y' || ch === 'N') { const c = E.card(g); if (!c || !E.choose(g, ch === 'Y')) throw 0; const w = ch === 'Y' ? c.a : c.b; add('scelta', { ic: c.ic, head: c.head, pick: w.t, sub: w.s, cash: g.cash - c0 }); }
          else if (ch === 'Q') E.repairAll(g); else if (ch === 'P') E.repair(g, SHOP[m[1][++q]]); else if (ch === 'L') { E.lend(g); add('notte', { ic: 'moneta', good: true, text: `Nonna Pina ti ha prestato ${((g.cash - c0) / 100).toFixed(2).replace('.', ',')} €.` }); } else if (SHOP[ch]) E.buy(g, SHOP[ch]);
        }
        if (!m[2]) return; const k = g.week[g.day].event; if (k) { const e = E.strong(E.ev(k), g.set.strong); add('evento', { ic: k, good: e.good, head: e.name, text: e.text, big: !!E.BIG[k] }); }
        const { rec } = E.play(g, { cups: parseInt(m[2], 36), price: parseInt(m[3], 36) * 5, signs: parseInt(m[4], 36) });
        if (rec.bet) add('notte', { ic: 'corsa', good: rec.bet.x > 0, text: `Scommessa ${rec.bet.x > 0 ? 'vinta' : 'persa'}: ${rec.sold} venduti su ${rec.bet.n}.` }); if (rec.seized) add('notte', { ic: rec.seized, good: false, text: `Il Comune si è preso: ${E.SHOP[rec.seized].name}.` });
        if (sera && n === mv.length - 2) return; E.nextDay(g); for (const w of g.news || []) add('notte', { ic: w.ic, good: w.good, text: w.t });
      });
    } catch (e) { /* mosse di una versione vecchia: si racconta fin dove si riesce */ }
    return list;
  }
  // chi ha finito è in classifica; gli altri seguono, dal più avanti al più indietro
  function board(d) {
    const all = d.e.map(x => ({ ...x, ...(replay(d, x.k) || { bad: true }) })).filter(x => !x.bad), done = all.filter(x => x.done).sort((a, b) => b.cash - a.cash || b.eff - a.eff || (a.i < b.i ? -1 : 1));
    done.forEach((x, i) => { x.pos = i && done[i - 1].cash === x.cash ? done[i - 1].pos : i + 1; });
    return { done, live: all.filter(x => !x.done).sort((a, b) => b.trace.length - a.trace.length || b.cash - a.cash) };
  }
  // la situazione alla sera di un certo giorno, per chi ci è già arrivato
  const evening = (d, day) => d.e.map(x => ({ ...x, t: (replay(d, x.k) || { trace: [] }).trace })).filter(x => x.t.length > day).map(x => ({ i: x.i, n: x.n, cash: x.t[day] })).sort((a, b) => b.cash - a.cash);
  function prizes(rows) {
    if (rows.length < 2) return []; const best = f => rows.reduce((a, b) => f(b) > f(a) ? b : a), o = [];
    const day = best(x => x.top), eye = best(x => x.eff), sink = best(x => x.unsold), dry = best(x => x.dry);
    if (day.top > 0) o.push(['corona', 'Giornata d\u2019oro', day, 'top']); if (eye.eff > 0) o.push(['occhio', 'Occhio clinico', eye, 'eff']); if (sink.unsold > 0) o.push(['goccia', 'Amico del lavandino', sink, 'unsold']); if (dry.dry > 0) o.push(['secco', 'Boccione vuoto', dry, 'dry']); return o;
  }

  // ---------- codice e messaggi in arrivo dalla rete: tutto controllato prima di entrare ----------
  function parse(s) {
    s = String(s || '').trim(); const t = (/codice:?\s*([A-Za-z0-9]{6})\b/i.exec(s) || [0, s])[1].toUpperCase().replace(/[\s-]/g, '');
    if (t.length === 6 && CODE.test(t.slice(1))) { if (MODE9[t[0]]) return { m: MODE9[t[0]], c: t.slice(1), g: 1 }; if (MODE[t[0]]) return { m: MODE[t[0]], c: t.slice(1), g: 0 }; }
    return { why: t.length === 6 ? 'Questo codice non esiste. Controlla le lettere.' : 'Il codice ha sei caratteri.' };
  }
  const parseJson = s => { try { const o = JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
  const info = d => JSON.stringify({ v: V, r: d.r, by: d.by || '' }), entry = x => JSON.stringify({ v: V, n: x.n, k: x.k });
  function readInfo(s) { const o = s.length < 2000 && parseJson(s); return o && o.v === V ? { r: clean(o.r), by: cleanName(o.by) } : null; }
  // una partita può solo andare avanti: le mosse già viste non si cambiano. Restituisce ciò che è successo
  function accept(d, id, s) {
    if (!/^[a-z0-9]{6}$/.test(id) || s.length > 2000) return null; const o = parseJson(s), n = o && cleanName(o.n); if (!o || o.v !== V || !n || typeof o.k !== 'string') return null;
    const old = d.e.find(x => x.i === id); if (old && (o.k === old.k || !(old.k === '' || o.k.startsWith(old.k + '_')))) return null; const res = replay(d, o.k); if (!res) return null;
    if (old) old.k = o.k; else if (d.e.length < MAX) d.e.push({ i: id, n, k: o.k }); else return null; d.at = Date.now(); return { id, n: old ? old.n : n, joined: !old, done: res.done, day: res.trace.length, cash: res.cash };
  }
  const create = (m, code, set, by, g) => ({ ...make(m, code, set, g === undefined ? true : !!g), by: by || '' });
  return { V, MAX, MODE, TAG, create, tag, rules, fresh, move, newId, cleanName, replay, board, diary, evening, prizes, parse, info, entry, readInfo, accept };
})();
if (typeof module !== 'undefined') module.exports = Duel;
