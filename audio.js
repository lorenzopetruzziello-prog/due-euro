/* Limoniamo — suono. Tutto sintetizzato: nessun file audio.
   La musica è un mandolino a corda pizzicata (Karplus-Strong) in 6/8, improvvisato sugli accordi. */
const Sound = (() => {
  let ac = null, master, musicBus, fxBus, timer = 0, beat = 0, nextT = 0, last = 4;
  const on = { music: true, fx: true };
  const strings = {};
  const f = m => 440 * Math.pow(2, (m - 69) / 12);

  function start() { // va chiamato da un tocco
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      try { ac = new A(); } catch (e) { return; }
      master = ac.createGain(); master.gain.value = .8; master.connect(ac.destination);
      musicBus = ac.createGain(); musicBus.gain.value = .3; musicBus.connect(master);
      fxBus = ac.createGain(); fxBus.gain.value = .6; fxBus.connect(master);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    if (on.music) play();
  }
  const period = m => Math.round(ac.sampleRate / f(m) - .5); // il filtro aggiunge mezzo campione: si compensa in lettura
  function string(m, long) {
    const k = m + (long ? 'l' : ''); if (strings[k]) return strings[k];
    const sr = ac.sampleRate, n = Math.floor(sr * (long ? 1.6 : .9)), p = period(m), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < p; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 1; i < p; i++) d[i] = d[i] * .55 + d[i - 1] * .45;
    const damp = long ? .4985 : .4955;
    for (let i = p; i < n; i++) d[i] = (d[i - p] + d[i - p + 1 > 0 ? i - p + 1 : 0]) * damp;
    for (let i = 0; i < 900; i++) d[n - 1 - i] *= i / 900;
    return strings[k] = b;
  }
  function pluck(m, t, v, long) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = string(m, long); s.playbackRate.value = f(m) * (period(m) + .5) / ac.sampleRate; g.gain.value = v; s.connect(g); g.connect(musicBus); s.start(t); }

  // accordi: giro di otto battute, melodia che cammina per gradi vicini
  const CH = [[48, 0, 4, 7], [45, 9, 0, 4], [50, 2, 5, 9], [43, 7, 11, 2], [48, 0, 4, 7], [41, 5, 9, 0], [43, 7, 11, 5], [48, 0, 4, 7]];
  const SC = [0, 2, 4, 5, 7, 9, 11];
  const note = i => 72 + 12 * Math.floor(i / 7) + SC[((i % 7) + 7) % 7];
  function step(t) {
    const bar = Math.floor(beat / 6) % 8, b = beat % 6, c = CH[bar];
    if (b === 0) pluck(c[0], t, .75, true);
    if (b === 3) pluck(c[0] + 7, t, .45, true);
    if (b === 2 || b === 5) for (const x of c.slice(1)) pluck(60 + x - (x > 7 ? 12 : 0), t, .2);
    const sing = Math.floor(beat / 48) % 3 !== 2;
    if (sing && (b === 0 || b === 3 || Math.random() < .48)) {
      let i = last + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)];
      if (b === 0) { // sul battere la melodia si posa su una nota dell'accordo
        const tones = c.slice(1).map(x => SC.indexOf(x)).filter(x => x >= 0);
        let bestI = i, dd = 9; for (const o of [-7, 0, 7]) for (const x of tones) if (Math.abs(x + o - i) < dd) { dd = Math.abs(x + o - i); bestI = x + o; } i = bestI;
      }
      last = Math.max(-3, Math.min(9, i));
      pluck(note(last), t, .5);
      if (b === 0 && bar % 4 === 3) for (let k = 1; k < 6; k++) pluck(note(last), t + k * .075, .28); // tremolo
    }
    beat++;
  }
  function play() { if (timer || !ac) return; nextT = ac.currentTime + .08; timer = setInterval(() => { if (document.hidden) { nextT = ac.currentTime + .1; return; } while (nextT < ac.currentTime + .25) { step(nextT); nextT += .178; } }, 60); }
  function stop() { clearInterval(timer); timer = 0; }

  // ---------- effetti ----------
  function tone(fr, t, d, v, type = 'sine', to) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(fr, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(fxBus); o.start(t); o.stop(t + d + .03); }
  function noise(t, d, v, freq, q = 1, to) { const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.setValueAtTime(freq, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d); fl.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(fl); fl.connect(g); g.connect(fxBus); s.start(t); }
  let lastCoin = 0, coinN = 0;
  const FX = {
    coin(t) { if (t - lastCoin < .05) return; coinN = t - lastCoin < .6 ? Math.min(coinN + 1, 9) : 0; lastCoin = t; const b = 1180 * Math.pow(1.035, coinN); tone(b, t, .09, .16, 'triangle'); tone(b * 1.5, t + .055, .22, .16, 'triangle'); },
    tick(t) { tone(900, t, .035, .1, 'triangle'); },
    tap(t) { tone(420, t, .07, .2, 'triangle', 620); },
    open(t) { [0, 4, 7, 12].forEach((s, i) => tone(f(72 + s), t + i * .07, .35, .16, 'triangle')); noise(t, .25, .15, 900, .7, 2600); },
    win(t) { [0, 4, 7, 12, 16].forEach((s, i) => tone(f(67 + s), t + i * .09, .5, .17, 'triangle')); },
    lose(t) { [7, 5, 3, 0].forEach((s, i) => tone(f(58 + s), t + i * .16, .32, .16, 'triangle')); },
    medal(t) { [0, 7, 12, 19].forEach((s, i) => { tone(f(74 + s), t + i * .08, .7, .12, 'sine'); }); },
    sour(t) { tone(230, t, .16, .1, 'sawtooth', 160); },
    meow(t) { tone(560, t, .16, .16, 'sawtooth', 860); tone(860, t + .15, .3, .14, 'sawtooth', 430); },
    gull(t) { for (let i = 0; i < 3; i++) tone(1500, t + i * .2, .17, .09, 'sawtooth', 950); },
    thunder(t) { noise(t, 1.8, .9, 140, .6, 50); },
    buy(t) { tone(1320, t, .08, .16, 'square', 1500); tone(1760, t + .08, .3, .14, 'triangle'); },
    paper(t) { noise(t, .16, .22, 3200, .8, 1600); },
  };
  const fx = n => { if (!on.fx || !ac || ac.state !== 'running') return; try { FX[n](ac.currentTime + .005); } catch (e) { /* il suono non deve mai fermare il gioco */ } };
  function set(o) { Object.assign(on, o); if (!ac) return; on.music ? play() : stop(); }
  return { start, set, fx };
})();
