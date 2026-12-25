// Verbindung im Online-Raum. Grundweg sind öffentliche Nostr-Relays: Sie erreichen jedes Gerät mit Internet, auch
// zwei Handys, die sich im selben WLAN nicht direkt finden. Klappt zusätzlich eine direkte Verbindung (WebRTC),
// läuft dasselbe Paket darüber, weil es schneller ist. Fällt sie aus, geht es ohne Unterbrechung über Nostr weiter.
//
// Jedes Gerät nummeriert seine Pakete. Doppelte werden verworfen, falsch sortierte einsortiert, fehlende nachgefordert.
// Alles ist mit einem Schlüssel aus dem Raumcode verschlüsselt; Relays sehen nur Kauderwelsch.
const Link = (() => {
  const RELAYS = ['nos.lol', 'relay.primal.net', 'nostr.mom', 'relay.snort.social', 'offchain.pub', 'relay.ditto.pub', 'relay.damus.io', 'nostr.data.haus'].map(h => 'wss://' + h);
  const KIND = 21777;       // flüchtig: Relays reichen solche Nachrichten nur durch und speichern sie nicht
  const COPIES = 3;         // über so viele Relays geht ein Paket gleichzeitig
  const KEEP = 200;         // so viele eigene Pakete bleiben zum Nachliefern liegen
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const enc = new TextEncoder(), dec = new TextDecoder(), now = () => performance.now();
  const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
  const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  const pack = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const unpack = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  // take(Nachricht, Absender, persönlich) bekommt alles Eingehende, ready() meldet das erste erreichbare Relay
  async function open({ code, host, take, ready }) {
    const id = hex(crypto.getRandomValues(new Uint8Array(8))), sk = crypto.getRandomValues(new Uint8Array(32));
    const { schnorr } = await import('./vendor/secp256k1.js'), pub = hex(schnorr.getPublicKey(sk));
    const seed = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('schuhstopp-3'), iterations: 150000 }, await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), 512));
    const key = await crypto.subtle.importKey('raw', seed.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const topic = async who => hex(await sha(hex(seed.slice(32)) + who)), out = await topic(host ? 'gastgeber' : 'gast'), into = await topic(host ? 'gast' : 'gastgeber');
    let closed = false, heard = false, seq = 0, queue = [], flushing = 0, wideTill = 0, tick = now();
    const sent = new Map(), peers = new Map(), seen = new Set();

    // ---------- Relays ----------
    const relays = (self.SCHUHSTOPP_RELAYS || RELAYS).map(url => ({ url, ws: null, up: false, tries: 0, lag: 400, badTill: 0, asked: 0, last: 0, wait: new Map() }));
    function dial(r) {
      clearTimeout(r.timer); drop(r); if (closed) return;
      let ws; try { ws = r.ws = new WebSocket(r.url); } catch { return again(r); }
      r.last = now(); r.asked = 0;
      ws.onopen = () => {
        if (r.ws !== ws) return;
        r.up = true; r.last = now();
        ws.send(JSON.stringify(['REQ', 'raum', { kinds: [KIND], '#x': [into], since: Math.floor(Date.now() / 1000) - 300 }]));
        if (!heard) { heard = true; ready?.(); }
      };
      ws.onclose = ws.onerror = () => { if (r.ws === ws) { drop(r); again(r); } };
      ws.onmessage = e => { if (r.ws === ws) fromRelay(r, e.data); };
    }
    function drop(r) { const ws = r.ws; r.ws = null; r.up = false; r.wait.clear(); if (ws) { ws.onopen = ws.onclose = ws.onerror = ws.onmessage = null; try { ws.close(); } catch { /* schon zu */ } } }
    function again(r) { if (!closed) r.timer = setTimeout(dial, Math.min(20000, 700 * 2 ** r.tries++), r); }
    function fromRelay(r, data) {
      let m; try { m = JSON.parse(data); } catch { return; }
      r.last = now(); r.asked = 0;
      if (m[0] === 'EVENT') {
        const e = m[2]; if (!e || seen.has(e.id) || typeof e.content !== 'string') return;
        seen.add(e.id); if (seen.size > 3000) seen.delete(seen.values().next().value);
        unseal(e.content).then(t => t && !closed && receive(t, null), () => {});
      } else if (m[0] === 'OK') {
        const w = r.wait.get(m[1]); r.wait.delete(m[1]);
        if (m[2]) { r.tries = 0; if (w) r.lag = r.lag * 0.7 + (now() - w.at) * 0.3; }
        else if (!/^duplicate/.test(m[3])) { r.badTill = now() + (/rate|limit|slow|many/i.test(m[3]) ? 60000 : 600000); if (w) publish(w.event, 1, w.via); }
      } else if (m[0] === 'CLOSED' && m[1] === 'raum') { r.badTill = now() + 60000; drop(r); r.timer = setTimeout(dial, 30000, r); }
    }
    function publish(event, copies, via = new Set()) {
      const t = now(), up = relays.filter(r => r.up && !via.has(r)), good = up.filter(r => r.badTill < t);
      (good.length ? good : up).sort((a, b) => a.lag - b.lag).slice(0, copies).forEach(r => {
        via.add(r); r.wait.set(event.id, { at: t, event, via });
        try { r.ws.send(JSON.stringify(['EVENT', event])); } catch { /* onclose räumt auf */ }
      });
    }
    async function seal(text) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
      const all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return pack(all);
    }
    async function unseal(s) { const u = unpack(s); return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12))); }
    async function viaNostr(text, wide) {
      const e = { pubkey: pub, created_at: Math.floor(Date.now() / 1000), kind: KIND, tags: [['x', out]], content: await seal(text) };
      const d = await sha(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]));
      e.id = hex(d); e.sig = hex(await schnorr.signAsync(d, sk));
      if (!closed) publish(e, wide || now() < wideTill ? 99 : COPIES);
    }

    // ---------- Pakete ----------
    const direct = p => p.dc?.readyState === 'open' && now() - p.direct < 5000;
    const relayed = () => !peers.size || [...peers.values()].some(p => !direct(p));
    function send(m, to = 0) { // to: Kennung eines Geräts, 0 = an alle Gegenüber
      if (closed) return;
      queue.push([to, m]);
      if (!flushing) flushing = setTimeout(flush, host && relayed() ? 80 : 0); // bündeln schont die Relays
    }
    function flush() {
      clearTimeout(flushing); flushing = 0; if (!queue.length || closed) return;
      const text = JSON.stringify({ f: id, n: seq, m: queue }), to = queue.map(q => q[0]); queue = [];
      sent.set(seq++, { text, at: 0 }); sent.delete(seq - 1 - KEEP);
      peers.forEach(p => { if (p.dc?.readyState === 'open') try { p.dc.send(text); } catch { /* geht über Nostr */ } });
      if (relayed() || to.some(t => t && !peers.has(t))) viaNostr(text, [...peers.values()].some(p => now() - p.since < 8000));
    }
    function receive(text, viaPeer) {
      let k; try { k = JSON.parse(text); } catch { return; }
      if (!k || typeof k.f !== 'string' || k.f.length !== 16 || k.f === id || (viaPeer && viaPeer.id !== k.f)) return;
      let p = peers.get(k.f);
      if (Array.isArray(k.need)) { if (k.to === id) { wideTill = now() + 20000; k.need.slice(0, 40).forEach(n => { const s = sent.get(n); if (s && now() - s.at > 300) { s.at = now(); viaNostr(s.text, true); } }); } return; }
      if (!Number.isInteger(k.n) || !Array.isArray(k.m)) return;
      if (!p) { if (peers.size > 30) return; peers.set(k.f, p = { id: k.f, next: host && k.n < 40 ? 0 : k.n, buf: new Map(), since: now(), direct: 0, gap: 0, asked: 0 }); }
      p.at = now(); if (viaPeer) p.direct = now();
      if (k.n < p.next || p.buf.has(k.n) || p.buf.size > 400) return;
      p.buf.set(k.n, k.m); drain(p);
    }
    function drain(p) {
      while (p.buf.has(p.next)) {
        const list = p.buf.get(p.next); p.buf.delete(p.next++); p.gap = 0;
        for (const q of list) {
          const [to, m] = Array.isArray(q) ? q : []; if ((to && to !== id) || !m || typeof m !== 'object' || Array.isArray(m)) continue;
          if (m.t === 'rtc') signal(p, m); else take(m, p.id, to === id);
          if (closed) return;
        }
      }
      if (p.buf.size && !p.gap) p.gap = now();
    }
    function chase(p) { // Lücke: erst kurz warten, dann nachfordern, notfalls überspringen
      if (!p.gap) return;
      const age = now() - p.gap, first = Math.min(...p.buf.keys());
      if (age > 4000) { p.next = first; p.gap = 0; return drain(p); }
      if (age > 350 && now() - p.asked > 900) { p.asked = now(); viaNostr(JSON.stringify({ f: id, to: p.id, need: Array.from({ length: Math.min(40, first - p.next) }, (_, i) => p.next + i) }), true); }
    }

    // ---------- Direkte Verbindung ----------
    const gathered = pc => new Promise(ok => { const t = setTimeout(ok, 1500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; });
    function hangUp(p) { const { pc, dc } = p; p.pc = p.dc = null; p.direct = 0; if (dc) dc.onopen = dc.onclose = dc.onmessage = null; if (pc) { pc.ondatachannel = pc.onconnectionstatechange = null; try { pc.close(); } catch { /* schon zu */ } } }
    function wire(p, dc) {
      p.dc = dc;
      dc.onopen = () => { p.direct = now(); p.fails = 0; };
      dc.onmessage = e => receive(e.data, p);
      dc.onclose = () => { if (p.dc === dc) hangUp(p); };
    }
    function caller(p) {
      hangUp(p); const pc = p.pc = new RTCPeerConnection({ iceServers: ICE }); p.call = now();
      pc.onconnectionstatechange = () => { if (p.pc === pc && /failed|closed/.test(pc.connectionState)) hangUp(p); };
      return pc;
    }
    async function call(p) { // Gast ruft an
      p.fails = (p.fails || 0) + 1; p.callAt = now() + [0, 4000, 20000][p.fails] || now() + 60000;
      try {
        const pc = caller(p); wire(p, pc.createDataChannel('spiel'));
        await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
        if (p.pc === pc) send({ t: 'rtc', sdp: pc.localDescription.sdp }, p.id);
      } catch { hangUp(p); }
    }
    async function signal(p, m) {
      if (typeof m.sdp !== 'string') return;
      try {
        if (!host) return p.pc && await p.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
        const pc = caller(p); pc.ondatachannel = e => wire(p, e.channel);
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
        if (p.pc === pc) send({ t: 'rtc', sdp: pc.localDescription.sdp }, p.id);
      } catch { hangUp(p); }
    }

    // ---------- Aufsicht ----------
    const check = r => { // antwortet die Leitung noch? Handys trennen sie im Hintergrund, ohne es zu melden
      if (!r.up) { if (r.ws && now() - r.last > 8000) { drop(r); again(r); } return; }
      if ([...r.wait.values()].some(w => now() - w.at > 6000) || (r.asked && now() - r.asked > 5000)) { r.lag += 500; return dial(r); }
      if (!r.asked && now() - r.last > 8000) { r.asked = now(); r.ws.send(JSON.stringify(['REQ', 'puls', { kinds: [KIND], '#x': [pub], limit: 1 }])); r.ws.send(JSON.stringify(['CLOSE', 'puls'])); }
    };
    const wake = () => { if (closed) return; tick = now(); peers.forEach(p => { p.at = tick; }); relays.forEach(r => { r.tries = 0; r.badTill = 0; dial(r); }); };
    const watch = setInterval(() => {
      if (now() - tick > 4000) return wake(); // Gerät hat geschlafen
      tick = now();
      peers.forEach(p => {
        chase(p);
        if (p.pc && p.dc?.readyState !== 'open' && now() - p.call > 15000) hangUp(p);
        if (!host && p.use && !p.pc && now() > (p.callAt || 0)) call(p);
        if (now() - p.at > 60000) { hangUp(p); peers.delete(p.id); }
      });
      relays.forEach(check);
    }, 200);
    let hidden = 0;
    const seenAgain = () => { if (document.hidden) hidden = now(); else if (hidden && now() - hidden > 2000) { hidden = 0; wake(); } };
    document.addEventListener('visibilitychange', seenAgain); addEventListener('online', wake);
    relays.forEach(dial);

    return {
      id, send, flush,
      use(peer) { const p = peers.get(peer); if (p) p.use = true; },   // Gast: mit diesem Gastgeber direkt verbinden
      forget(peer) { const p = peers.get(peer); if (p) { hangUp(p); p.direct = 0; peers.delete(peer); } },
      relayed, get reach() { return relays.filter(r => r.up).length; },
      close() {
        flush(); // letzte Nachricht noch hinausschicken
        setTimeout(() => {
          closed = true; clearInterval(watch); peers.forEach(hangUp); relays.forEach(r => { clearTimeout(r.timer); drop(r); });
          document.removeEventListener('visibilitychange', seenAgain); removeEventListener('online', wake);
        }, 600);
      },
    };
  }
  return { open };
})();
