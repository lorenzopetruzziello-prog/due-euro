/* Limoniamo — la rete della Sfida. Un piccolo client MQTT 3.1.1 su WebSocket, collegato insieme a più
   ritrovi pubblici: ogni messaggio è "conservato" (retained), quindi chi arriva dopo trova la classifica.
   Ogni telefono ripubblica ciò che a un ritrovo manca: se uno si svuota, si riempie da solo. */
const Net = (() => {
  const HOSTS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const enc = new TextEncoder(), dec = new TextDecoder();
  let room = null;
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (head, body) => { let n = body.length; const len = []; do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; len.push(x); } while (n); return new Uint8Array([head, ...len, ...body]); };

  function link(url, R) {
    let ws = null, buf = new Uint8Array(0), ping = 0, retry = 0, wait = 1000, pid = 1, dead = false, guard = 0; const me = { ready: false, seen: {}, publish, stop, kick };
    const send = b => { if (ws && ws.readyState === 1) ws.send(b); };
    function open() {
      if (dead || ws) return; clearTimeout(retry); me.ready = false; me.seen = {}; buf = new Uint8Array(0);
      try { ws = new WebSocket(url, 'mqtt'); } catch (e) { ws = null; return again(); } const mine = ws; ws.binaryType = 'arraybuffer';
      guard = setTimeout(() => mine.close(), 12000);
      ws.onopen = () => send(packet(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('due' + Math.random().toString(36).slice(2, 14))]));
      ws.onmessage = e => { if (mine !== ws) return; const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b; if (buf.length > 4e5) return mine.close(); read(); };
      ws.onclose = () => { if (mine !== ws) return; ws = null; clearTimeout(guard); clearInterval(ping); if (me.ready) { me.ready = false; R.state(); } again(); }; ws.onerror = () => { try { mine.close(); } catch (e) { /* già chiuso */ } };
    }
    function again() { if (dead) return; clearTimeout(retry); retry = setTimeout(open, wait + Math.random() * 600); wait = Math.min(30000, wait * 1.8); }
    function kick() { if (!ws && !dead) { wait = 1000; open(); } }
    function read() {
      for (;;) {
        if (buf.length < 2) return; let n = 0, m = 1, i = 1; for (;; i++) { if (i >= buf.length) return; n += (buf[i] & 127) * m; m *= 128; if (!(buf[i] & 128)) { i++; break; } if (i > 4) { ws.close(); return; } }
        if (buf.length < i + n) return; const head = buf[0], p = buf.slice(i, i + n); buf = buf.slice(i + n); const type = head >> 4;
        if (type === 2) { if (p[1] !== 0) { ws.close(); return; } send(packet(0x82, [0, 1, ...str(R.topic + '+'), 0])); ping = setInterval(() => send(new Uint8Array([0xc0, 0])), 25000); }
        else if (type === 9) { clearTimeout(guard); wait = 1000; setTimeout(() => { if (!ws || dead) return; me.ready = true; R.state(); for (const k in R.want) publish(k, R.want[k]); }, 1200); } // prima si ascolta, poi si riempiono i buchi
        else if (type === 3) { const tl = p[0] << 8 | p[1], topic = dec.decode(p.slice(2, 2 + tl)), at = 2 + tl + ((head >> 1) & 3 ? 2 : 0), body = dec.decode(p.slice(at)); if (topic.startsWith(R.topic)) { const k = topic.slice(R.topic.length); me.seen[k] = body; if (body) R.got(k, body); } }
      }
    }
    function publish(k, body) { if (!me.ready || me.seen[k] === body) return; me.seen[k] = body; pid = pid % 65000 + 1; send(packet(0x33, [...str(R.topic + k), pid >> 8, pid & 255, ...enc.encode(body)])); }
    function stop() { dead = true; clearTimeout(retry); clearTimeout(guard); clearInterval(ping); const w = ws; ws = null; if (w) { try { if (w.readyState === 1) w.send(new Uint8Array([0xe0, 0])); w.close(); } catch (e) { /* già chiuso */ } } }
    open(); return me;
  }

  function open(tag, on) {
    if (room && room.tag === tag) { room.on = on; return; } close();
    const R = { tag, topic: `due-euro-gioco/1/${tag}/`, want: {}, on, state: () => R.on.state(R.links.filter(l => l.ready).length), got: (k, b) => R.on.got(k, b) }; R.links = [];
    room = R; R.links = (window.DUE_EURO_HOSTS || HOSTS).map(u => link(u, R));
  }
  function put(k, body) { if (!room) return; room.want[k] = body; for (const l of room.links) l.publish(k, body); }
  function close() { if (room) for (const l of room.links) l.stop(); room = null; }
  addEventListener('online', () => room && room.links.forEach(l => l.kick())); document.addEventListener('visibilitychange', () => { if (!document.hidden && room) room.links.forEach(l => l.kick()); });
  return { open, put, close, tag: () => room && room.tag, up: () => room ? room.links.filter(l => l.ready).length : 0 };
})();
