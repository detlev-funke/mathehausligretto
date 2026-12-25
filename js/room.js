// Online-Raum: Geräte finden sich über öffentliche Nostr-Relays (Trystero), danach laufen alle Nachrichten
// direkt zwischen den Geräten (WebRTC). Gäste sind passiv: Sie verbinden sich nur mit dem Gastgeber.
// Der Raumcode ist zugleich das Passwort für den Verbindungsaufbau.
const Room = (() => {
  const V = 2, MAX = 8, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const RELAYS = ['nos.lol', 'relay.damus.io', 'relay.primal.net', 'nostr.mom', 'relay.snort.social', 'relay.nostr.net', 'offchain.pub', 'relay.ditto.pub'].map(h => 'wss://' + h);
  const SILENT = 7000;
  const RETRY = 12000;
  let S = null, visits = 0, note = '', changed = () => {}, begin = () => {};

  const name = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) : '') || 'Gast';
  const code = v => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % ABC.length]).join('');
  function token() { // erkennt dasselbe Gerät nach einem Abbruch oder Neuladen wieder
    try { let t = sessionStorage.getItem('schuhstopp.gast'); if (!t) sessionStorage.setItem('schuhstopp.gast', t = rand(20)); return t; } catch { return S?.token || rand(20); }
  }

  async function connect(role, roomCode, me) {
    leave(true); note = '';
    const s = S = { role, code: roomCode, me, state: 'suche', guests: [], bots: [], players: [], running: false, host: null, token: token(), ticks: 0, last: performance.now() };
    changed();
    if (!await enter(s)) {
      if (S === s) { S = null; note = 'Online-Spiel konnte nicht geladen werden. Besteht eine Internetverbindung?'; changed(); }
      return;
    }
    s.beat = setInterval(beat, 1500);
    if (role === 'host') { s.state = 'offen'; lobby(); }
    else s.giveUp = setTimeout(() => { if (S === s && s.state === 'suche') { leave(true); note = `Raum ${roomCode} antwortet nicht. Stimmt der Code, und ist der Raum noch offen?`; changed(); } }, 25000);
    changed();
  }

  // Trystero vergibt seine Gerätekennung einmal je geladenem Modul, und mit derselben Kennung gelingt kein zweiter
  // Beitritt. Darum lädt jeder Versuch das Modul unter neuer Adresse. Wiedererkannt wird ein Gast an seinem Token.
  async function enter(s) {
    const turn = s.turn = (s.turn || 0) + 1, old = s.room;
    s.room = null; s.host = null; s.triedAt = performance.now();
    try { old?.leave(); } catch { /* schon zu */ }
    let room;
    try {
      const lib = await import(`./vendor/trystero-nostr.js?${Date.now().toString(36)}${++visits}`);
      if (S !== s || s.turn !== turn) return true;
      room = s.room = lib.joinRoom({ appId: 'schuhstopp-spiel', password: 'schuhstopp-' + s.code, identity: 'none', passive: s.role === 'guest', relayConfig: { urls: self.SCHUHSTOPP_RELAYS || RELAYS } }, 'raum-' + s.code);
    } catch { return false; }
    const wire = room.makeAction('m'), now = () => S === s && s.room === room;
    s.send = (m, to) => { try { Promise.resolve(wire.send(m, { target: to })).catch(() => {}); } catch { /* Gegenstelle gerade weg */ } };
    wire.onMessage((m, { peerId }) => { if (now() && m && typeof m === 'object' && !Array.isArray(m)) (s.role === 'host' ? asHost : asGuest)(m, peerId); });
    room.onPeerJoin(({ peerId }) => { if (now() && s.role === 'guest') hello(peerId); });
    room.onPeerLeave(({ peerId }) => {
      if (!now()) return;
      if (s.role === 'host') { const g = s.guests.find(o => o.peer === peerId); if (g) lost(g); } else if (peerId === s.host) gone();
    });
    return true;
  }

  // ---------- Gastgeber ----------
  const seats = () => [{ name: S.me.name, kid: S.me.kid, bot: false }, ...S.guests.map(g => ({ name: g.name, kid: g.kid, bot: false })), ...S.bots.map(b => ({ name: 'Computer', kid: b.kid, bot: true }))];
  function lobby() {
    S.players = seats();
    S.guests.forEach(g => { if (g.peer) S.send({ t: 'lobby', players: S.players, running: S.running }, g.peer); });
    changed();
  }
  function asHost(m, peer) {
    let g = S.guests.find(o => o.peer === peer);
    if (m.t === 'hello') {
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
      lobby();
      if (S.running) { S.send(S.start(g), peer); Game.catchUp(x => S.send(x, peer)); Game.setAway(g.seat, false); }
      return;
    }
    if (!g) return;
    g.seen = performance.now();
    if (g.quiet) { g.quiet = false; Game.setAway(g.seat, false); }
    if (m.t === 'pong') { const d = performance.now() - m.at; if (d >= 0 && d < 5000) g.rtt = g.rtt ? g.rtt * 0.7 + d * 0.3 : d; }
    else if (m.t === 'bye') { g.token = null; lost(g); }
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
    s.guests.forEach(g => s.send(s.start(g), g.peer));
    begin(shared, {
      players, me: 0, minW,
      send: m => { s.guests.forEach(g => { if (g.peer) s.send(m, g.peer); }); },
      lag: () => Math.min(200, Math.max(0, ...s.guests.filter(g => g.peer && !g.quiet).map(g => g.rtt))),
    }, () => { s.running = false; s.guests = s.guests.filter(g => g.peer); if (S === s) lobby(); });
    awake();
  }

  // ---------- Gast ----------
  const hello = peer => S.send({ t: 'hello', v: V, token: S.token, name: S.me.name, kid: S.me.kid, w: innerWidth }, peer);
  const WHY = { full: 'Der Raum ist schon voll.', running: 'Dort läuft gerade ein Spiel. Versuche es nach der Partie noch einmal.', kick: 'Du bist nicht mehr in diesem Raum.', version: 'Eure Spielversionen passen nicht zusammen. Bitte ladet auf allen Geräten die Seite neu.', closed: 'Der Raum wurde geschlossen.' };
  function asGuest(m, peer) {
    if (!S.host && ['lobby', 'start', 'no'].includes(m.t)) S.host = peer;
    if (peer !== S.host) return;
    S.last = performance.now();
    if (m.t === 'ping') return S.send({ t: 'pong', at: m.at }, peer);
    if (m.t === 'no') { const why = WHY[m.why] || WHY.closed; if (Game.state) Game.quit(); leave(true); note = why; return changed(); }
    if (m.t === 'lobby') {
      clearTimeout(S.giveUp); S.state = 'offen'; S.running = !!m.running;
      if (Array.isArray(m.players)) S.players = roster(m.players);
      if (!S.running && Game.state) Game.quit();
      return changed();
    }
    if (m.t === 'start') {
      const c = m.cfg || {}, players = roster(m.players || []), pickOf = (v, l) => l.includes(v) ? v : l[1], s = S;
      if (!(m.you > 0 && m.you < players.length) || !Game.MODES[c.mode]) return;
      begin({ mode: c.mode, math: !!c.math, tricks: !!c.tricks, tempo: pickOf(c.tempo, [0, 1, 2]), rounds: pickOf(c.rounds, [1, 3, 5]) },
        { guest: true, players, me: m.you, send: x => s.send(x, s.host), leave }, changed);
      return awake();
    }
    Game.receive(m);
  }
  const roster = l => l.slice(0, MAX).map(p => ({ name: name(p?.name), kid: !!p?.kid, bot: !!p?.bot }));
  function gone() { // Gastgeber weg: so lange neu beitreten, bis er antwortet oder man selbst geht
    if (Game.state) Game.offline(true); else { S.state = 'suche'; changed(); }
    enter(S);
  }

  // ---------- Herzschlag ----------
  function beat() {
    const now = performance.now(), slept = now - S.tick > 5000; S.tick = now;
    if (S.role === 'host') {
      S.guests.forEach(g => {
        if (!g.peer) return;
        if (slept) g.seen = now;
        S.send({ t: 'ping', at: now }, g.peer);
        if (!g.quiet && now - g.seen > SILENT) { if (S.running) { g.quiet = true; Game.setAway(g.seat, true); } else lost(g); }
      });
    } else if (S.host) {
      if (slept) S.last = now;
      if (now - S.last > SILENT) gone();
    } else if (now - S.triedAt > RETRY) enter(S);
  }

  let lock;
  async function awake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* Bildschirm darf ausgehen */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S?.running && Game.state) awake(); });

  function leave(silent) {
    const s = S; if (!s) return;
    S = null; clearInterval(s.beat); clearTimeout(s.giveUp);
    if (s.send) {
      if (s.role === 'host') s.guests.forEach(g => g.peer && s.send({ t: 'no', why: 'closed' }, g.peer)); else if (s.host) s.send({ t: 'bye' }, s.host);
      setTimeout(() => { try { s.room?.leave(); } catch { /* schon zu */ } }, 300);
    }
    try { lock?.release(); } catch { /* egal */ }
    if (!silent) { note = ''; changed(); }
  }
  addEventListener('pagehide', e => { if (S?.role === 'host' && S.send && !e.persisted) S.guests.forEach(g => g.peer && S.send({ t: 'no', why: 'closed' }, g.peer)); });

  return {
    get info() { return S; }, get note() { return note; }, set note(v) { note = v; }, code, MAX,
    set onchange(f) { changed = f; }, set onstart(f) { begin = f; },
    open: me => connect('host', rand(5), me), join: (c, me) => connect('guest', code(c), me),
    addBot(kid) { if (seats().length < MAX) { S.bots.push({ kid }); lobby(); } }, kick, launch, leave: () => leave(),
  };
})();
