// Online-Raum: Lobby, Plätze, Wiederverbinden. Den Transport über Nostr und WebRTC erledigt js/link.js.
// Der Raumcode ist zugleich das Passwort. Gäste sprechen nur mit dem Gastgeber.
const Room = (() => {
  const V = 3, MAX = 8, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const SILENT = 9000, GIVE_UP = 60000;
  let S = null, note = '', changed = () => {}, begin = () => {};

  const name = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) : '') || 'Gast';
  const code = v => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % ABC.length]).join('');
  function token() { // erkennt dasselbe Gerät nach einem Abbruch oder Neuladen wieder
    try { let t = sessionStorage.getItem('schuhstopp.gast'); if (!t) sessionStorage.setItem('schuhstopp.gast', t = rand(20)); return t; } catch { return S?.token || rand(20); }
  }

  async function connect(role, roomCode, me) {
    leave(true); note = '';
    const s = S = { role, code: roomCode, me, state: 'suche', guests: [], bots: [], players: [], running: false, host: null, replied: new Map(), token: token(), last: performance.now(), since: performance.now() };
    changed(); awake(); // ginge der Bildschirm aus, wäre der Raum nicht mehr erreichbar
    let link;
    try {
      link = await Link.open({ code: roomCode, host: role === 'host',
        take: (m, from, personal) => { if (S === s) (role === 'host' ? asHost : asGuest)(m, from, personal); },
        ready: () => { if (S !== s) return; if (role === 'host') { s.state = 'offen'; lobby(); } else hello(); } });
    } catch { if (S === s) { S = null; note = 'Online-Spiel konnte nicht geladen werden. Besteht eine Internetverbindung?'; changed(); } return; }
    if (S !== s) return link.close();
    s.link = link; s.send = link.send;
    s.beat = setInterval(beat, 1000);
  }

  // ---------- Gastgeber ----------
  const seats = () => [{ name: S.me.name, kid: S.me.kid, bot: false }, ...S.guests.map(g => ({ name: g.name, kid: g.kid, bot: false })), ...S.bots.map(b => ({ name: 'Computer', kid: b.kid, bot: true }))];
  function lobby() {
    S.players = seats();
    if (S.link && S.guests.length) S.send({ t: 'lobby', players: S.players, running: S.running });
    changed();
  }
  function asHost(m, peer) {
    let g = S.guests.find(o => o.peer === peer);
    if (m.t === 'hello') {
      // Gäste fragen im Sekundentakt, bis eine Antwort da ist: nicht jede Frage einzeln beantworten
      const now = performance.now(); if (now - (S.replied.get(peer) || -9999) < 2500) return;
      S.replied.set(peer, now);
      if (m.v !== V) return S.send({ t: 'no', why: 'version' }, peer);
      const key = String(m.token).slice(0, 40);
      g = S.guests.find(o => o.token === key);
      if (!g) {
        if (S.running) return S.send({ t: 'no', why: 'running' }, peer);
        if (seats().length >= MAX) { if (!S.bots.length) return S.send({ t: 'no', why: 'full' }, peer); S.bots.pop(); }
        S.guests.push(g = { token: key, rtt: 0 });
      }
      Object.assign(g, { peer, seen: performance.now(), quiet: false });
      if (!S.running) Object.assign(g, { name: name(m.name), kid: !!m.kid, w: Math.max(320, +m.w || 1000) });
      lobby(); S.send({ t: 'lobby', players: S.players, running: S.running }, peer);
      if (S.running) { S.send(S.start(g), peer); Game.catchUp(x => S.send(x, peer)); Game.setAway(g.seat, false); }
      return;
    }
    if (!g) { // hält sich für einen Gast, ist hier aber schon ausgetragen: neu anmelden lassen
      if (m.t === 'pong' && performance.now() - (S.replied.get(peer) || -9999) > 2500) { S.replied.delete(peer); S.send({ t: 'again' }, peer); }
      return;
    }
    g.seen = performance.now();
    if (g.quiet) { g.quiet = false; Game.setAway(g.seat, false); }
    if (m.t === 'pong') { const d = performance.now() - m.at; if (d >= 0 && d < 5000) g.rtt = g.rtt ? g.rtt * 0.7 + d * 0.3 : d; }
    else if (m.t === 'bye') { g.token = null; lost(g); S.link.forget(peer); }
    else if (S.running) Game.fromGuest(g.seat, m);
  }
  function lost(g) {
    g.peer = null;
    if (S.running) Game.setAway(g.seat, true);
    else { S.guests = S.guests.filter(o => o !== g); lobby(); }
  }
  function kick(i) { // Index in der Spielerliste
    const g = S.guests[i - 1];
    if (g) { S.send({ t: 'no', why: 'kick' }, g.peer); S.guests.splice(i - 1, 1); } else S.bots.splice(i - 1 - S.guests.length, 1);
    lobby();
  }
  function launch(cfg) {
    const s = S, players = seats(), minW = Math.min(innerWidth, ...s.guests.map(g => g.w));
    const shared = { mode: cfg.mode, math: cfg.math, tricks: cfg.tricks, tempo: cfg.tempo, rounds: cfg.rounds };
    s.running = true;
    s.guests.forEach((g, i) => { g.seat = i + 1; });
    s.start = g => ({ t: 'start', cfg: shared, players, you: g.seat, minW });
    s.guests.forEach(g => { if (g.peer) s.send(s.start(g), g.peer); });
    begin(shared, {
      players, me: 0, minW,
      send: m => { if (s.guests.some(g => g.peer)) s.send(m); }, relayed: () => s.link.relayed(),
      lag: () => Math.min(400, Math.max(0, ...s.guests.filter(g => g.peer && !g.quiet).map(g => g.rtt))),
    }, () => { s.running = false; s.guests = s.guests.filter(g => g.peer); if (S === s) lobby(); });
    awake();
  }

  // ---------- Gast ----------
  const hello = () => S.send?.({ t: 'hello', v: V, token: S.token, name: S.me.name, kid: S.me.kid, w: innerWidth });
  const WHY = { full: 'Der Raum ist schon voll.', running: 'Dort läuft gerade ein Spiel. Versuche es nach der Partie noch einmal.', kick: 'Du bist nicht mehr in diesem Raum.', version: 'Eure Spielversionen passen nicht zusammen. Bitte ladet auf allen Geräten die Seite neu.', closed: 'Der Raum wurde geschlossen.' };
  function asGuest(m, peer, personal) {
    if (!S.host && personal && (m.t === 'lobby' || m.t === 'no')) { S.host = peer; S.fresh = true; S.link.use(peer); Game.offline(false); }
    if (peer !== S.host) return;
    S.last = performance.now();
    if (m.t === 'ping') return S.send({ t: 'pong', at: m.at });
    if (m.t === 'again') return gone();
    if (m.t === 'no') { const why = WHY[m.why] || WHY.closed; if (Game.state) Game.quit(); leave(true); note = why; return changed(); }
    if (m.t === 'lobby') {
      S.state = 'offen'; S.running = !!m.running;
      if (Array.isArray(m.players)) S.players = roster(m.players);
      if (!S.running && Game.state) Game.quit();
      return changed();
    }
    if (m.t === 'start') {
      const c = m.cfg || {}, players = roster(m.players || []), pickOf = (v, l) => l.includes(v) ? v : l[1], s = S;
      if (!(m.you > 0 && m.you < players.length) || !Game.MODES[c.mode]) return;
      if (S.running && Game.state && !S.fresh) return; // doppelte Antwort auf eine Anfrage
      S.running = true; S.fresh = false;
      begin({ mode: c.mode, math: !!c.math, tricks: !!c.tricks, tempo: pickOf(c.tempo, [0, 1, 2]), rounds: pickOf(c.rounds, [1, 3, 5]) },
        { guest: true, players, me: m.you, send: x => s.send(x), leave }, changed);
      return awake();
    }
    Game.receive(m);
  }
  const roster = l => l.slice(0, MAX).map(p => ({ name: name(p?.name), kid: !!p?.kid, bot: !!p?.bot }));
  function gone() { // Gastgeber weg: weiter anfragen, bis er antwortet oder man selbst geht
    S.host = null; S.lost = true;
    if (Game.state) Game.offline(true); else { S.state = 'suche'; changed(); }
  }

  // ---------- Herzschlag ----------
  function beat() {
    const now = performance.now(), slept = now - S.tick > 4000; S.tick = now;
    if (S.role === 'host') {
      if (S.guests.some(g => g.peer) && (S.odd = !S.odd)) S.send({ t: 'ping', at: now });
      S.guests.forEach(g => {
        if (!g.peer) return;
        if (slept) g.seen = now;
        if (!g.quiet && now - g.seen > SILENT) { if (S.running) { g.quiet = true; Game.setAway(g.seat, true); } else lost(g); }
      });
    } else if (S.host) {
      if (slept) S.last = now;
      if (now - S.last > SILENT) gone();
    } else {
      if (slept) S.since = now;
      if (!S.lost && now - S.since > GIVE_UP) { const c = S.code, net = S.link.reach; leave(true); note = net ? `Raum ${c} antwortet nicht. Stimmt der Code, und ist Schuh-Stopp! beim Gastgeber noch geöffnet?` : 'Keine Verbindung ins Internet, oder das WLAN sperrt Nostr.'; return changed(); }
      if (S.link.reach) hello();
      const slow = now - S.since > 10000; if (slow !== !!S.slow && S.state === 'suche') { S.slow = slow; changed(); }
    }
  }

  let lock;
  async function awake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* Bildschirm darf ausgehen */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S) awake(); });

  function leave(silent) {
    const s = S; if (!s) return;
    S = null; clearInterval(s.beat);
    if (s.send) {
      if (s.role === 'host') s.send({ t: 'no', why: 'closed' }); else if (s.host) s.send({ t: 'bye' });
      s.link.close();
    }
    try { lock?.release(); } catch { /* egal */ }
    if (!silent) { note = ''; changed(); }
  }
  addEventListener('pagehide', e => { if (S?.role === 'host' && S.send && !e.persisted) { S.send({ t: 'no', why: 'closed' }); S.link.flush(); } });

  return {
    get info() { return S; }, get note() { return note; }, set note(v) { note = v; }, code, MAX,
    set onchange(f) { changed = f; }, set onstart(f) { begin = f; },
    open: me => connect('host', rand(5), me), join: (c, me) => connect('guest', code(c), me),
    addBot(kid) { if (seats().length < MAX) { S.bots.push({ kid }); lobby(); } }, kick, launch, leave: () => leave(),
  };
})();
