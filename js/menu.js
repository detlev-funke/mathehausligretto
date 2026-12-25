// Startbildschirm: Spielart, Plätze, Stil und Feinheiten. Alles wird auf dem Gerät gemerkt.
{
  const $ = id => document.getElementById(id);
  const KEY = 'schuhstopp.v1';
  const human = i => `Spieler ${(+i + 3) % 6 + 1}`;
  const cfg = {
    mode: 'stapel', look: 'buch', place: 'tablet', me: { name: '', kid: true }, rounds: 3, tempo: 1, math: false, tricks: true, sound: true, voice: true,
    // Plätze wie auf dem Tisch: 0 bis 2 oben, 3 bis 5 unten
    seats: [0, 1, 2, 3, 4, 5].map(i => ({ name: i ? human(i) : 'Computer', kind: ['computer', 'frei', 'frei', 'mensch', 'frei', 'frei'][i], kid: true })),
  };
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old?.seats?.length === 4) { // früher vier Plätze: außen je einen freien ergänzen
      const free = i => ({ name: human(i), kind: 'frei', kid: old.seats.every(s => s.kid) }), [a, b, c, d] = old.seats;
      old.seats = [a, b, free(2), c, d, free(5)];
      old.seats.forEach((s, i) => { if (/^Spieler \d$/.test(s.name)) s.name = human(i); });
    }
    if (old && Game.MODES[old.mode] && old.seats?.length === 6) Object.assign(cfg, old);
  } catch { /* Standardwerte */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* ohne Merken */ } };

  const KINDS = { mensch: 'Mensch', computer: 'Computer', frei: 'Frei' };
  const LEVELS = { kinder: ['Kinder', 'Nur die Größe zählt.'], gemischt: ['Gemischt', 'Kinder achten auf die Größe, Erwachsene auch auf die Farbe.'], erwachsene: ['Erwachsene', 'Größe und Farbe müssen stimmen.'] };
  const MODE_ART = {
    stapel: () => ['rot', 'gelb', 'blau'].map((c, i) => Art.item({ type: 'schuhe', size: i, color: c })).join(''),
    parade: () => Art.fig(1, { mood: 'froh', wear: { schuhe: { size: 1, color: 'blau' }, schal: { size: 1, color: 'rot' }, muetze: { size: 1, color: 'gelb' } } }),
    laden: () => [0, 2, 1].map(a => Art.fig(a, {})).join(''),
    schnapp: () => Art.fig(2, {}) + Art.item({ type: 'schuhe', size: 2, color: 'gruen' }),
  };
  const active = () => cfg.seats.filter(s => s.kind !== 'frei');
  const levelNow = () => { const k = active().map(s => s.kid); return k.every(Boolean) ? 'kinder' : k.some(Boolean) ? 'gemischt' : 'erwachsene'; };

  let house = 0;
  function scene() { // breites Titelbild: kleineres Haus, damit der Titel frei steht
    const r = $('hero').clientWidth / ($('hero').clientHeight || 1), size = r > 1.5 ? 0.46 : r > 1 ? 0.66 : 0.8;
    if (size !== house) $('scene').innerHTML = Art.scene(house = size);
  }
  addEventListener('resize', () => { if (!$('menu').hidden) scene(); });
  function look() {
    Art.style = cfg.look; document.documentElement.dataset.look = cfg.look;
    house = 0; scene();
    $('cast').innerHTML = [0, 2, 1].map((a, i) => `<div style="animation-delay:${i * -0.7}s">${Art.fig(a, { wear: a === 1 ? { schal: { size: 1, color: 'rot' } } : {} })}</div>`).join('');
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor;
  }
  const radio = (k, v, on, html, cls = '') => `<button role="radio" aria-checked="${on}" class="${cls}" data-set="${k}" data-v="${v}">${html}</button>`;

  // ---------- Online-Raum ----------
  const linkOf = code => `${location.origin}${location.pathname}#raum-${code}`;
  let typed = Room.code(location.hash.match(/^#raum-(\w+)$/)?.[1] || '');
  if (typed) cfg.place = 'online';
  addEventListener('hashchange', () => {
    const c = Room.code(location.hash.match(/^#raum-(\w+)$/)?.[1] || '');
    if (c && !Room.info) { typed = c; cfg.place = 'online'; draw(); }
  });
  let qr;
  async function qrCode(code) {
    if (!qr) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/vendor/qrcode.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    qr = window.qrcode; const q = qr(0, 'M'); q.addData(linkOf(code)); q.make();
    return q.createSvgTag({ scalable: true, margin: 2 });
  }
  function drawOnline() {
    const R = Room.info, box = $('online'), warn = Room.note ? `<p class="warn" role="alert">${Room.note}</p>` : '';
    if (!R) {
      box.innerHTML = `${warn}<div class="who"><label for="myname">Dein Name</label><input id="myname" maxlength="12" autocomplete="off" placeholder="Name"><div class="seg" role="radiogroup" aria-label="Deine Stufe">${radio('mykid', 'kind', cfg.me.kid, 'Kind')}${radio('mykid', 'gross', !cfg.me.kid, 'Erwachsen')}</div></div>
        <div class="doors"><div${typed ? ' class="hot"' : ''}><h3>Mitspielen</h3><p>${typed ? 'Du wurdest in diesen Raum eingeladen.' : 'Gib den Code von deinen Mitspielern ein.'}</p><input id="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Raumcode" placeholder="Code"><button data-room="join" class="big">Beitreten</button></div>
        <div><h3>Einladen</h3><p>Öffne einen Raum für bis zu acht Geräte und schick den Link weiter.</p><button data-room="open" class="${typed ? 'plain' : 'big'}">Raum öffnen</button></div></div>
        <p class="fine">Jeder spielt am eigenen Gerät, im selben WLAN oder weit weg. Verbunden seid ihr verschlüsselt über öffentliche Nostr-Relays.</p>`;
      $('myname').value = cfg.me.name; $('code').value = typed;
      return;
    }
    const host = R.role === 'host', open = R.state === 'offen';
    const list = R.players.map((p, i) => `<li class="p${i}"><b></b><span>${i ? '' : 'Gastgeber, '}${p.kid ? 'Kind' : 'Erwachsen'}</span>${host && i ? `<button data-kick="${i}" aria-label="Aus dem Raum entfernen">✕</button>` : ''}</li>`).join('');
    const free = Room.MAX - R.players.length;
    box.innerHTML = open ? `<div class="room"><div><p>Raumcode</p><strong class="code">${R.code}</strong>${host ? `<div class="acts2"><button data-room="share" class="plain">${navigator.share ? 'Link teilen' : 'Link kopieren'}</button></div>` : ''}</div>${host ? '<div id="qr" aria-label="QR-Code zum Beitreten"></div>' : ''}</div>
      <ul class="crew">${list}</ul>
      ${host ? `<div class="acts2">${free ? '<button data-room="botkid" class="plain">+ Computer (Kind)</button><button data-room="bot" class="plain">+ Computer (Erwachsen)</button>' : ''}<button data-room="leave" class="plain">Raum schließen</button></div>` : `<p>Alles bereit. ${R.running ? 'Das Spiel läuft.' : 'Das Spiel beginnt, sobald der Gastgeber startet.'}</p><div class="acts2"><button data-room="leave" class="plain">Raum verlassen</button></div>`}`
      : `<p class="wait">${host ? 'Raum wird geöffnet…' : `Suche Raum ${R.code}…`}</p>${R.slow && !host ? '<p>Der Gastgeber muss Schuh-Stopp! geöffnet haben, und sein Bildschirm muss an sein.</p>' : ''}<div class="acts2"><button data-room="leave" class="plain">Abbrechen</button></div>`;
    box.querySelectorAll('.crew b').forEach((b, i) => { b.textContent = R.players[i].name; });
    if (host && open) qrCode(R.code).then(svg => { if ($('qr')) $('qr').innerHTML = svg; }).catch(() => $('qr')?.remove());
  }
  async function roomClick(what, b) {
    const me = () => { save(); return { name: cfg.me.name || (what === 'open' ? 'Gastgeber' : 'Gast'), kid: cfg.me.kid }; };
    if (what === 'open') return Room.open(me());
    if (what === 'join') {
      if (typed.length < 5) { Room.note = 'Der Raumcode hat fünf Zeichen.'; draw(); return $('code').focus(); }
      return Room.join(typed, me());
    }
    if (what === 'leave') { typed = ''; if (location.hash) history.replaceState(null, '', location.pathname); return Room.leave(); }
    if (what === 'bot' || what === 'botkid') return Room.addBot(what === 'botkid');
    const url = linkOf(Room.info.code);
    try {
      if (navigator.share) await navigator.share({ title: 'Schuh-Stopp!', text: `Spiel mit! Raumcode ${Room.info.code}`, url });
      else { await navigator.clipboard.writeText(url); b.textContent = 'Link kopiert'; }
    } catch (e) { if (e.name !== 'AbortError') b.textContent = url; }
  }
  Room.onchange = () => { if (!$('menu').hidden) draw(); };
  Room.onstart = (shared, net, done) => { Sound.hush(); Game.start(shared, () => { done(); draw(); }, net); };

  function draw() {
    const online = cfg.place === 'online', R = Room.info, guest = online && R?.role !== 'host';
    $('place').innerHTML = radio('place', 'tablet', !online, 'An einem Tablet') + radio('place', 'online', online, 'Online, jeder am eigenen Gerät');
    $('online').hidden = !online; if (online) drawOnline();
    document.querySelectorAll('.local').forEach(e => { e.hidden = online; });
    document.querySelectorAll('.host').forEach(e => { e.hidden = guest; });
    $('go').hidden = guest;
    $('modes').innerHTML = Object.entries(Game.MODES).map(([k, m]) => radio('mode', k, cfg.mode === k, `<span class="pic ${k}">${MODE_ART[k]()}</span><span><b>${m.name}</b><small>${m.text}</small></span>`)).join('');
    $('looks').innerHTML = Object.entries(Art.STYLES).map(([k, s]) => radio('look', k, cfg.look === k, `<span class="swatch ${k}">${Art.fig(2, { wear: { schuhe: { size: 2, color: 'rot' }, muetze: { size: 2, color: 'blau' } } }, k)}</span><b>${s.name}</b>`)).join('');
    const lv = levelNow();
    $('level').innerHTML = Object.entries(LEVELS).map(([k, [n]]) => radio('level', k, lv === k, n)).join('');
    const seat = i => { const s = cfg.seats[i], off = s.kind === 'frei', pos = `${i < 3 ? 'oben' : 'unten'} ${['links', 'Mitte', 'rechts'][i % 3]}`;
      return `<div class="place p${i}${off ? ' off' : ''}"><input id="name${i}" maxlength="12" autocomplete="off" aria-label="Name ${pos}"${off ? ' disabled' : ''}><button data-kind="${i}" aria-label="Platz ${pos}: ${KINDS[s.kind]}, ändern">${KINDS[s.kind]}</button><button data-kid="${i}"${off ? ' disabled' : ''} aria-label="Stufe ${pos} ändern">${s.kid ? 'Kind' : 'Erwachsen'}</button></div>`; };
    $('table').innerHTML = `<div class="tablet">${[0, 1, 2].map(seat).join('')}<p>${LEVELS[lv][1]} Oben sitzt gegenüber, unten sitzt vorn.</p>${[3, 4, 5].map(seat).join('')}</div>`;
    cfg.seats.forEach((s, i) => { $('name' + i).value = s.kind === 'frei' ? 'Platz frei' : s.name; });
    const sw = (k, n) => `<button role="switch" aria-checked="${cfg[k]}" data-flip="${k}">${n}</button>`;
    const steps = (k, vals) => `<div class="seg" role="radiogroup" aria-label="${k === 'rounds' ? 'Runden' : 'Tempo'}">${vals.map(([v, n]) => radio(k, v, cfg[k] === v, n)).join('')}</div>`;
    $('extras').innerHTML = `<div class="row"${guest ? ' hidden' : ''}>${steps('tempo', [[0, 'Gemütlich'], [1, 'Normal'], [2, 'Turbo']])}${steps('rounds', [[1, '1 Runde'], [3, '3 Runden'], [5, '5 Runden']])}</div>
      <div class="row">${guest ? '' : sw('math', 'Rechnen') + sw('tricks', 'Fiese Wünsche')}${sw('sound', 'Töne')}${sw('voice', 'Stimme')}${document.fullscreenEnabled ? '<button id="full">Vollbild</button>' : ''}</div>
      <p>${guest ? '' : cfg.math ? 'Figuren rufen Rechenaufgaben, das Ergebnis ist die Schuhgröße.' : cfg.tricks ? 'Fiese Wünsche gibt es nur, wenn alle Erwachsene sind: Große wollen kleine Schuhe, und die Schriftfarbe lügt.' : ''}</p>`;
    $('start').disabled = online ? !(R?.players.length > 1) : !cfg.seats.some(s => s.kind === 'mensch');
    $('start').textContent = !$('start').disabled ? 'Los geht’s' : online ? 'Warte auf Mitspieler' : 'Mindestens ein Mensch muss mitspielen';
  }

  $('setup').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, focus = d.set ? `[data-set="${d.set}"][data-v="${d.v}"]` : d.flip ? `[data-flip="${d.flip}"]` : d.kind ? `[data-kind="${d.kind}"]` : d.kid ? `[data-kid="${d.kid}"]` : null;
    Sound.unlock();
    if (d.room) return roomClick(d.room, b);
    if (d.kick) return Room.kick(+d.kick);
    if (b.id === 'start') { save(); Sound.hush(); if (cfg.place === 'online') return Room.launch(cfg); return Game.start(structuredClone(cfg), draw); }
    if (b.id === 'full') { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}); return; }
    if (d.set === 'mykid') cfg.me.kid = d.v === 'kind';
    else if (d.set === 'place') { cfg.place = d.v; if (d.v === 'tablet') Room.leave(); }
    else if (d.set === 'level') {
      cfg.seats.forEach(s => { s.kid = d.v === 'kinder'; });
      if (d.v === 'gemischt') { // vorn ein Erwachsener, alle anderen Kinder
        cfg.seats.forEach(s => { s.kid = true; });
        (cfg.seats.slice(3).concat(cfg.seats.slice(0, 3)).find(s => s.kind === 'mensch') || cfg.seats[3]).kid = false;
        if (active().length < 2) { cfg.seats[0].kind = 'computer'; cfg.seats[0].name = 'Computer'; }
      }
    } else if (d.set) { cfg[d.set] = typeof cfg[d.set] === 'number' ? +d.v : d.v; if (d.set === 'look') look(); }
    else if (d.flip) { cfg[d.flip] = !cfg[d.flip]; Sound.set(cfg); if (cfg.voice && d.flip === 'voice') Sound.say('Ich bin klein, ich brauche kleine Schuhe!', 0); }
    else if (d.kind) {
      const s = cfg.seats[d.kind], order = Object.keys(KINDS);
      s.kind = order[(order.indexOf(s.kind) + 1) % 3];
      if (s.kind === 'computer' && /^Spieler \d$/.test(s.name)) s.name = 'Computer';
      if (s.kind === 'mensch' && s.name === 'Computer') s.name = human(d.kind);
    } else if (d.kid) cfg.seats[d.kid].kid = !cfg.seats[d.kid].kid;
    save(); draw(); if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
    if (d.set === 'look') Sound.play('right'); else Sound.play('pick');
  });
  $('setup').addEventListener('input', e => {
    if (e.target.id === 'myname') { cfg.me.name = e.target.value.trim(); return save(); }
    if (e.target.id === 'code') { typed = e.target.value = Room.code(e.target.value); return; }
    const i = e.target.id?.match(/^name(\d)$/)?.[1]; if (i == null) return;
    cfg.seats[i].name = e.target.value.trim() || human(i); save();
  });

  $('setup').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'code') { Sound.unlock(); roomClick('join'); } });

  Sound.set(cfg); look(); draw();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
