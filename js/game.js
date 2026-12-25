// Spielablauf für alle vier Spielarten. Ein Zustand G, eine Uhr, ein Satz Karten je Spieler.
// Online rechnet nur ein Gerät (Gastgeber) und schickt Zustand und Ereignisse; Gäste zeichnen mit und schicken ihre Züge.
const Game = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const { int, pick } = Rules;
  const SWAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h14l-4-4M20 15H6l4 4"/></svg>';
  const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21C2 13 3 4 9 4c2 0 3 2 3 2s1-2 3-2c6 0 7 9-3 17Z"/></svg>';

  const MODES = {
    stapel: { name: 'Stapelrennen', text: 'Werde deinen Schuhstapel als Erster los.', rule: 'Tippe oder schiebe einen passenden Schuh zu einer Figur. Wer seinen Stapel zuerst leer hat, gewinnt.' },
    parade: { name: 'Anziehparade', text: 'Socken, Schuhe, Schal, Mütze: der Reihe nach.', rule: 'Zieht die Figuren der Reihe nach an. Das letzte Teil bringt drei Extrapunkte.' },
    laden: { name: 'Schuhladen', text: 'Alle zusammen gegen die Warteschlange.', rule: 'Alle spielen zusammen. Bedient die Kunden, bevor sie barfuß aus dem Laden laufen.' },
    schnapp: { name: 'Schnapp den Schuh', text: 'Eine Figur, ein Wunsch: Wer ist schneller?', rule: 'Alle sehen dieselbe Figur. Wer zuerst den passenden Schuh antippt, bekommt den Punkt.' },
  };
  let G = null, raf = 0, last = 0, onExit = () => {};
  const drags = new Map();

  // ---------- Aufbau ----------
  function start(cfg, exit, net) {
    onExit = exit;
    const players = net ? net.players.map((s, i) => ({ name: s.name, kid: s.kid, bot: s.bot, top: i !== net.me, mini: i !== net.me, color: i, total: 0 })) : cfg.seats.map((s, i) => ({ ...s, seat: i })).filter(s => s.kind !== 'frei')
      .map(s => ({ name: s.name, kid: s.kid, bot: s.kind === 'computer', top: s.seat < cfg.seats.length / 2, color: s.seat, total: 0 }));
    const humans = players.filter(p => !p.bot);
    G = { net, guest: !!net?.guest, mode: cfg.mode, cfg, players, round: 1, rounds: cfg.mode === 'laden' ? 1 : cfg.rounds,
      flip: !net && humans.some(p => p.top), anyKid: players.some(p => p.kid), allKids: players.every(p => p.kid),
      speed: [0.72, 1, 1.4][cfg.tempo] };
    $('menu').hidden = true; $('game').hidden = false;
    $('game').className = 'mode-' + G.mode + (G.flip ? ' flip' : '');
    for (const [id, top] of [['seatsTop', true], ['seats', false]]) {
      const list = players.filter(p => p.top === top);
      $(id).innerHTML = list.map(p => `<section class="seat p${p.color}${p.mini ? ' mini' : p.bot ? ' bot' : ''}" data-p="${players.indexOf(p)}"><header><b></b><span class="info"></span></header><div class="hand"></div><div class="lock"></div></section>`).join('');
      $(id).hidden = !list.length;
      $(id).classList.toggle('bots', !net && list.every(p => p.bot));
      $(id).classList.toggle('minis', !!net && top);
      $(id).classList.toggle('crowd', !!net && top && list.length > 4);
      // Schmale Plätze: Stapel und Tauschen übereinander, damit die Karten breit bleiben
      $(id).classList.toggle('tight', !(net && top) && list.some(p => !p.bot) && innerWidth / list.length < 480);
    }
    players.forEach((p, i) => { p.el = document.querySelector(`.seat[data-p="${i}"]`); p.el.querySelector('b').textContent = p.name; });
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame);
    round();
  }

  function round() {
    const { mode, players } = G;
    Object.assign(G, { t: 0, timers: [], live: false, paused: false, figs: [], score: 0, served: 0, level: 1, hearts: 3, combo: 0, curtain: false, over: null, id: G.id || 0 });
    emit('round', { n: G.round });
    $('figs').innerHTML = ''; $('fx').innerHTML = ''; $('over').hidden = true; drags.clear();
    for (const p of players) Object.assign(p, { cards: [], stack: p.kid ? 8 : 12, points: 0, played: 0, bonus: 0, lock: 0, swapAt: 0, dry: 0, next: 0, wrong: 0, best: undefined });
    // Mehr Spieler, mehr Figuren; ab fünf in zwei Reihen (schmal) oder im Laden auf zwei Bändern.
    const n = players.length;
    G.slots = mode === 'schnapp' ? 1 : n > 4 ? 6 : !G.net && n > 2 && $('arena').clientWidth > 760 ? 4 : 3;
    G.lanes = mode === 'laden' && G.net && n > 4 ? 2 : 1;
    $('figs').className = G.slots > 4 && mode !== 'laden' ? 'many' : '';
    $('arena').classList.toggle('lanes', G.lanes > 1);
    if (G.guest) { players.forEach(drawSeat); return; }
    if (mode !== 'schnapp') for (const p of players) p.cards = [0, 1, 2].map(() => deal(p));
    players.forEach(drawSeat);
    countdown();
  }

  // Einblendung in der Mitte: rule, count, text oder leer. Online sehen alle dieselbe.
  function banner(kind, text = '') {
    emit('banner', { k: kind, v: text });
    let html = '';
    if (kind === 'rule') {
      html = (G.rounds > 1 ? `<small>Runde ${G.round} von ${G.rounds}</small>` : '') + `<h2>${MODES[G.mode].name}</h2><p>${MODES[G.mode].rule}</p>`;
      if (G.round === 1) Sound.say(MODES[G.mode].rule);
    } else if (kind) html = `<em>${esc(text)}</em>`;
    if (kind === 'count') { if (text === 'Los!') Sound.hush(); Sound.play(text === 'Los!' ? 'go' : 'tick'); }
    const one = cls => html && `<div class="call${cls}${kind === 'text' ? ' short' : ''}">${html}</div>`;
    $('banner').innerHTML = (G.flip ? one(' turned') : '') + one('');
  }
  function countdown() {
    const lead = G.round === 1 ? 5200 : 900;
    banner('rule'); G.ruleEnd = G.t + lead; // Antippen überspringt die Regel
    [3, 2, 1].forEach((n, i) => after(lead + i * 650, () => banner('count', String(n))));
    after(lead + 1950, () => {
      banner('count', 'Los!');
      after(500, () => banner(''));
      G.live = true; G.startAt = G.t;
      G.players.forEach(p => { p.next = G.t + react(p); });
      if (G.mode === 'schnapp') prompt();
      else if (G.mode !== 'laden') for (let i = 0; i < G.slots; i++) after(i * 260, () => addFig(i));
    });
  }

  // ---------- Uhr ----------
  const after = (ms, fn) => G.timers.push({ at: G.t + ms, fn });
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(now - last, 100); last = now;
    if (!G) return;
    if (!G.paused) step(dt);
    if (G?.net && !G.guest) sync();
  }
  function step(dt) {
    G.t += dt;
    const due = G.timers.filter(x => x.at <= G.t);
    if (due.length) { G.timers = G.timers.filter(x => x.at > G.t); due.forEach(x => x.fn()); }
    if (!G || !G.live) return;
    if (G.guest) {
      for (const f of G.figs) if (G.mode === 'laden') { f.x += dt * G.pace * (f.open ? 1 : 1.6); place(f); }
      return hints();
    }
    if (G.mode === 'laden') belt(dt);
    for (const p of G.players) {
      if (p.lock && p.lock <= G.t) { p.lock = 0; p.el.classList.remove('locked'); }
      if (p.bot && p.next <= G.t) botMove(p);
    }
    if (G.live && G.mode !== 'schnapp' && Math.floor(G.t / 400) !== Math.floor((G.t - dt) / 400)) tidy();
  }
  // Alte Wünsche austauschen und Kindern zeigen, wann Tauschen hilft.
  function tidy() {
    for (const f of G.figs) if (f.open && G.mode === 'stapel' && G.t - f.since > 11000) {
      const stale = !G.players.some(p => p.cards.some(c => Rules.match(p.kid, c, f.req)));
      if (stale || G.t - f.since > 20000) ask(f, wish());
    }
    hints();
  }
  function hints() {
    for (const p of G.players) {
      if (p.mini) continue;
      const has = G.figs.some(f => f.open && p.cards.some(c => Rules.match(p.kid, c, f.req)));
      if (has || !G.figs.some(f => f.open)) p.dry = G.t;
      p.el.querySelector('.swap')?.classList.toggle('hint', G.t - p.dry > (p.kid ? 1200 : 4000));
    }
  }

  // ---------- Karten ----------
  const opts = () => ({ math: G.cfg.math, tricks: G.cfg.tricks, anyKid: G.anyKid });
  const canServe = f => G.players.some(p => p.cards.some(c => Rules.match(p.kid, c, f.req)));
  const STEPS = () => G.allKids ? ['socken', 'schuhe', 'muetze'] : Rules.TYPES;

  function deal(p, sure) {
    const open = G.figs.filter(f => f.open);
    if (G.mode === 'parade') {
      const fs = G.figs.filter(f => f.step < STEPS().length);
      if (fs.length && (sure || Math.random() < 0.62)) {
        const f = pick(sure && open.length ? open : fs), ahead = !sure && Math.random() < 0.3 ? 1 : 0;
        const step = Math.min(f.step + ahead, STEPS().length - 1);
        return Rules.item(STEPS()[step], f.animal, f.color, step === f.step && f.req?.num || Rules.numFor(f.animal));
      }
      return Rules.item(pick(STEPS()));
    }
    const lost = open.filter(f => !canServe(f)), f = sure && open.length ? pick(open) : lost.length && Math.random() < 0.7 ? pick(lost) : null;
    if (f) for (let i = 0; i < 200; i++) { const it = Rules.item(); if (Rules.match(p.kid, it, f.req)) return it; }
    return Rules.item();
  }

  function cardHtml(p, c, i) {
    if (!c) return '<div class="card empty"></div>';
    const label = G.cfg.math ? `<i class="num">${c.num}</i>` : `<i class="pips s${c.size}"><s></s><s></s><s></s></i>`;
    const say = `${Rules.SIZES[c.size]}, ${Rules.COLOR_WORD[c.color]}, ${Rules.NOUN[c.type]}${G.cfg.math ? ', Größe ' + c.num : ''}`;
    return `<button class="card" data-i="${i}" aria-label="${say}"${p.bot ? ' tabindex="-1"' : ''}>${Art.item(c)}${label}</button>`;
  }
  function drawSeat(p) {
    const swap = G.mode === 'schnapp' ? '' : `<button class="swap" aria-label="Drei neue Karten"${p.bot ? ' tabindex="-1"' : ''}>${SWAP}<span>Tauschen</span></button>`;
    const pile = G.mode === 'stapel' || G.mode === 'parade' ? `<div class="pile"><b>${p.stack}</b><span>übrig</span></div>` : '';
    if (p.mini) return drawInfo(p);
    const n = Math.max(1, p.cards.length);
    const hand = p.el.querySelector('.hand');
    hand.className = `hand n${n}${pile ? ' piled' : ''}${swap ? '' : ' choose'}`;
    hand.style.gridTemplateColumns = `${pile ? 'minmax(0,.72fr) ' : ''}repeat(${n},minmax(0,1fr))${swap ? ' minmax(0,.72fr)' : ''}`;
    hand.innerHTML = pile + p.cards.map((c, i) => cardHtml(p, c, i)).join('') + swap;
    drawInfo(p);
  }
  function drawCard(p, i) {
    if (p.mini) return drawInfo(p);
    const old = p.el.querySelectorAll('.card')[i];
    if (!old) return;
    old.outerHTML = cardHtml(p, p.cards[i], i);
    const pile = p.el.querySelector('.pile b'); if (pile) pile.textContent = p.stack;
    drawInfo(p);
  }
  function drawInfo(p) {
    const info = p.el.querySelector('.info');
    if (p.mini) {
      p.el.querySelector('b').textContent = p.name; p.el.classList.toggle('away', !!p.away);
      info.textContent = p.away ? 'getrennt' : G.mode === 'schnapp' ? `${p.points} von ${goal()}` : G.mode === 'laden' ? `${p.played} bedient` : `${p.stack} übrig`;
      return;
    }
    if (G.mode === 'laden') info.innerHTML = `<span class="hearts" aria-label="${G.hearts} Herzen">${[0, 1, 2].map(i => `<i class="${i < G.hearts ? '' : 'gone'}">${HEART}</i>`).join('')}</span><b>${G.score}</b><span class="lv">Stufe ${G.level}</span>`;
    else info.textContent = G.mode === 'schnapp' ? `${p.points} von ${goal()}` : G.rounds > 1 ? `${p.total} Punkte` : '';
  }
  const goal = () => G.anyKid ? 5 : 7;

  // ---------- Figuren und Wünsche ----------
  // Der Wunsch entsteht aus einer echten Karte, bevorzugt von jemandem, der gerade nichts legen kann.
  function wish() {
    const open = G.figs.filter(f => f.open);
    const stuck = G.players.filter(p => p.cards.some(Boolean) && !open.some(f => p.cards.some(c => Rules.match(p.kid, c, f.req))));
    const pool = stuck.length && Math.random() < 0.75 ? stuck : G.players.filter(p => p.cards.some(Boolean));
    const cards = pick(pool).cards.filter(Boolean);
    const fresh = cards.filter(c => !open.some(f => f.req.size === c.size && (G.allKids || f.req.color === c.color)));
    return Rules.request(pick(fresh.length ? fresh : cards), opts());
  }
  function animalFor(q) {
    if (G.anyKid || (!G.cfg.tricks && !q.num)) return q.size;
    return Math.random() < 0.4 || q.num ? int(3) : q.size;
  }

  function mount(f) {
    const el = f.el = document.createElement('div'), solo = G.mode === 'schnapp';
    el.className = 'fig enter' + (solo ? ' solo' : G.lanes > 1 ? ' lane' + f.slot % 2 : ''); el.style.order = f.slot;
    el.innerHTML = `${G.flip ? '<div class="plate turned"></div>' : ''}<div class="body${G.flip && (solo ? f.id : f.slot) % 2 ? ' turned' : ''}"></div><div class="plate"></div>`;
    if (solo) { $('figs').innerHTML = ''; G.figs = []; G.curtain = false; }
    G.figs = G.figs.filter(o => o.slot !== f.slot || G.mode === 'laden'); G.figs.push(f);
    const old = G.mode !== 'laden' && [...$('figs').children].find(e => +e.style.order === f.slot);
    old ? old.replaceWith(el) : $('figs').append(el);
    return f;
  }
  function addFig(slot) {
    if (!G.live) return;
    const f = mount({ id: G.id++, slot, open: false, step: 0, wear: {}, animal: 0, x: 0 });
    if (G.mode === 'parade') {
      const used = G.figs.map(o => o !== f && o.animal);
      f.animal = pick([0, 1, 2].filter(a => !used.includes(a)).concat(int(3))); f.color = pick(Rules.COLORS);
      ask(f, dressReq(f));
    } else ask(f, wish(), true);
    return f;
  }
  function dressReq(f) {
    const o = opts(); o.tricks = false;
    return Rules.request(Rules.item(STEPS()[f.step], f.animal, f.color), o);
  }
  function ask(f, q, fresh) {
    f.req = q; f.open = true; f.since = G.t; f.ready = G.players.map(p => G.t + (p.bot ? read(p) : 0));
    if (G.mode !== 'parade') f.animal = animalFor(q);
    if (!fresh && G.mode === 'stapel') reenter(f);
    drawFig(f); announce(f);
  }
  function reenter(f) { f.el.classList.remove('enter'); void f.el.offsetWidth; f.el.classList.add('enter'); }
  function announce(f) {
    const q = f.req, text = Rules.sentence(f.animal, q, !G.allKids);
    Sound.say(G.mode === 'parade' || (G.mode !== 'schnapp' && G.speed > 1) ? Rules.want(q, !G.allKids).replace('√', 'Wurzel ') : text, f.animal);
  }
  function drawFig(f, mood = '') {
    f.mood = mood;
    f.el.querySelector('.body').innerHTML = Art.fig(f.animal, { wear: f.wear, mood });
    const q = f.req;
    let html = '';
    if (f.open) {
      const S = Art.STYLES[Art.style], withColor = !G.allKids;
      const twist = !q.num && f.animal !== q.size;
      const intro = G.mode === 'parade' ? 'Jetzt' : G.mode === 'laden' ? (twist ? 'Ich will' : 'Ich brauche') : `Ich bin ${Rules.SIZES[f.animal]}, ${twist ? 'will aber' : 'brauche'}`;
      const pic = G.anyKid && !q.num ? Art.item({ ...q, color: G.allKids ? 'egal' : q.color }) : '';
      const ink = q.ink ? ` style="color:${S.txt[q.ink]}"` : '';
      html = q.num
        ? `<small>${q.type === 'schuhe' ? 'Ich brauche Größe' : Rules.NOUN[q.type] + ' in Größe'}</small><strong class="sum">${q.expr}</strong>`
        : `${pic}<div><small>${intro}</small><strong${ink}>${Rules.want(q, withColor)}</strong></div>`;
    }
    f.el.querySelectorAll('.plate').forEach(e => { e.innerHTML = html; e.classList.toggle('off', !f.open); });
  }

  // ---------- Schuhladen ----------
  function place(f) { f.el.style.transform = `translateX(${(f.x * ($('arena').clientWidth + 150) - 150).toFixed(1)}px)`; }
  function belt(dt) {
    const w = $('arena').clientWidth, n = G.players.length;
    const cross = (G.anyKid ? 17000 : 11500) * (n > 4 ? Math.max(0.6, 4 / n) : 1) / G.speed / (1 + 0.13 * (G.level - 1));
    G.pace = 1 / cross;
    const gap = Math.max(n > 4 && G.lanes === 1 ? 0.15 : n > 2 ? 0.21 : n > 1 ? 0.26 : 0.34, 130 / Math.min(w, G.net?.minW || w));
    for (let lane = 0; lane < G.lanes; lane++) {
      const newest = G.figs.filter(f => G.lanes === 1 || f.slot % 2 === lane).pop();
      if (!newest ? !lane || G.t - G.startAt > cross * gap / 2 : newest.x > gap || (!G.figs.some(f => f.open) && newest.x > 0.1)) {
        G.ticket = (G.ticket || 0) + 1; addFig((G.ticket * 2 + lane) % 100);
      }
    }
    for (const f of [...G.figs]) {
      f.x += dt / cross * (f.open ? 1 : 1.6);
      place(f);
      if (f.x < 1) continue;
      f.el.remove(); G.figs = G.figs.filter(o => o !== f);
      if (!f.open) continue;
      f.open = false; G.hearts--; G.combo = 0; miss(); G.players.forEach(drawInfo);
      shout('Barfuß entwischt!');
      if (G.hearts <= 0) return finish();
    }
  }

  function miss() { emit('miss'); Sound.play('miss'); }

  // ---------- Schnapp ----------
  function curtain() { G.curtain = true; G.figs = []; $('figs').innerHTML = '<div class="curtain"><span>Gleich…</span></div>'; }
  function prompt() {
    if (!G.live) return;
    curtain();
    G.players.forEach(p => { p.cards = [null, null, null]; if (!p.kid || G.cfg.math) p.cards = Array(p.kid ? 4 : 6).fill(null); p.lock = 0; p.el.classList.remove('locked'); drawSeat(p); });
    after(700 + Math.random() * 1300, () => {
      if (!G.live) return;
      const q = Rules.request(Rules.item(), opts());
      const f = mount({ id: G.id++, slot: 0, wear: {}, step: 0, x: 0 });
      // Vorsprung: Spielen Kinder mit, sehen Erwachsene ihre Schuhe erst später.
      G.players.forEach(p => {
        const late = G.anyKid && !p.kid ? 900 : 0;
        p.next = G.t + late + read(p);
        after(late, () => { if (G.figs[0] === f && f.open) { p.cards = Rules.options(p.kid, q); drawSeat(p); } });
      });
      ask(f, q, true);
      after(14000, () => { if (G.figs[0] === f && f.open) { f.open = false; drawFig(f, 'traurig'); after(800, prompt); } });
    });
  }

  // ---------- Legen ----------
  function play(p, i, target) {
    const it = p.cards[i];
    if (!G.live || G.paused || p.lock || !it) return false;
    const fits = f => Rules.match(p.kid, it, f.req);
    const f = target ? (target.open && fits(target) ? target : null) : G.figs.filter(o => o.open && fits(o)).sort((a, b) => b.x - a.x || a.since - b.since)[0];
    if (f) { serve(p, i, f); return true; }
    const justGone = G.figs.some(o => (!target || o === target) && !o.open && G.t - (o.servedAt ?? -1e9) < (G.net ? 1500 : 900) && o.lastReq && Rules.match(p.kid, it, o.lastReq));
    if (justGone) { late(p, i); return false; }
    wrong(p, i); return false;
  }

  function wrong(p, i) {
    p.wrong++; p.lock = G.t + (p.kid ? 1100 : 2000); G.combo = 0;
    showWrong(p, i);
  }
  const num = p => G.players.indexOf(p), cardEl = (p, i) => p.el.querySelectorAll('.card')[i];
  function showWrong(p, i) {
    emit('wrong', { p: num(p), i });
    p.el.classList.add('locked');
    if (p.mini) return;
    Sound.play('wrong'); note(p, 'Falsch!');
    const c = cardEl(p, i); if (!c) return;
    if (G.net) back({ el: c });
    c.classList.add('no'); after(500, () => c.classList.remove('no'));
  }
  function late(p, i) {
    emit('late', { p: num(p), i });
    if (p.mini) return;
    Sound.play('late'); note(p, 'Zu spät!');
    const c = cardEl(p, i); if (c && G.net) back({ el: c });
  }

  function serve(p, i, f) {
    const it = p.cards[i];
    f.open = false; f.servedAt = G.t; f.lastReq = f.req; p.played++; p.dry = G.t;
    const { mode } = G, took = (G.t - f.since) / 1000;
    let gain = 1, done = false;
    p.cards[i] = null;
    if (mode === 'stapel' || mode === 'parade') { p.stack--; p.points++; done = p.stack <= 0; }
    if (mode === 'parade' && f.step === STEPS().length - 1) { p.bonus += 3; p.points += 3; gain = 4; }
    if (mode === 'laden') { G.combo++; G.served++; gain = 10 + Math.min(G.combo - 1, 10) * 2; G.score += gain; p.points += gain; }
    if (mode === 'schnapp') { p.points++; p.best = Math.min(p.best ?? 99, took); done = p.points >= goal(); }
    f.el.querySelectorAll('.plate').forEach(e => e.classList.add('off'));
    showServe(p, i, it, f, mode === 'schnapp' ? `${took.toFixed(2).replace('.', ',')} s` : '+' + gain, gain === 4 || mode === 'schnapp', () => {
      f.wear[it.type] = it; drawFig(f, 'froh'); f.el.classList.add('joy');
    });
    if (done) { drawCard(p, i); G.live = false; Sound.hush(); after(420, () => finish(p)); return; }
    if (mode === 'schnapp') { drawSeat(p); after(1500, prompt); return; }
    drawCard(p, i);
    after(90, () => { if (!p.cards[i]) { p.cards[i] = deal(p); drawCard(p, i); } });
    if (mode === 'laden') {
      if (G.served % 8 === 0) { G.level++; shout('Schneller!'); }
      G.players.forEach(drawInfo);
    } else if (mode === 'parade' && ++f.step < STEPS().length) {
      after(480, () => { if (G.live) { f.el.classList.remove('joy'); ask(f, dressReq(f)); } });
    } else {
      after(760, () => { if (G.live) f.el.classList.add('leave'); });
      after(980, () => addFig(f.slot));
    }
  }

  function showServe(p, i, it, f, label, big, wear) {
    emit('fly', { p: num(p), i, it, f: f.id, label, big });
    fly(it, cardEl(p, i) || p.el, f, p, () => {
      if (!G.figs.includes(f)) return;
      wear?.(); Sound.play(big ? 'bonus' : 'right'); pop(f, p, label);
    });
  }

  function swap(p) {
    if (!G.live || G.paused || p.lock || G.t < p.swapAt || G.mode === 'schnapp') return;
    p.swapAt = G.t + 1300; p.dry = G.t;
    if (!p.mini) Sound.play('swap');
    if (G.guest) G.net.send({ t: 'swap' });
    else {
      const lucky = Math.random() < (p.kid ? 1 : 0.7) ? int(3) : -1;
      p.cards = p.cards.map((_, i) => deal(p, i === lucky));
      drawSeat(p);
    }
    const b = p.el.querySelector('.swap'); b?.classList.add('wait'); after(1300, () => b?.classList.remove('wait'));
  }

  // ---------- Computergegner ----------
  // Abstand zwischen zwei Zügen
  function react(p) { return (p.kid ? 4200 + Math.random() * 2600 : 2800 + Math.random() * 1800) / G.speed; }
  // Lesezeit: So lange lässt der Computer jeden neuen Wunsch liegen, damit Menschen ihn zuerst lesen können.
  function read(p) { return ((p.kid ? 3800 + Math.random() * 1800 : 2800 + Math.random() * 1200) + (G.cfg.math ? 1500 : 0)) / G.speed; }
  function botMove(p) {
    const me = G.players.indexOf(p), open = G.figs.filter(f => f.open), known = open.filter(f => f.ready[me] <= G.t);
    if (p.lock || !known.length) { p.next = G.t + 200; return; }
    const good = [], bad = [];
    p.cards.forEach((c, i) => {
      if (!c) return;
      const f = known.find(o => Rules.match(p.kid, c, o.req));
      if (f) good.push([i, f]); else if (!open.some(o => Rules.match(p.kid, c, o.req))) bad.push(i);
    });
    if (!good.length && known.length < open.length) { p.next = G.t + 200; return; }
    p.next = G.t + react(p);
    if (bad.length && Math.random() < 0.06) play(p, pick(bad));
    else if (good.length) play(p, ...pick(good));
    else swap(p);
  }

  // ---------- Effekte ----------
  function mid(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }
  function fly(it, from, f, p, done) {
    const [x, y, w] = mid(from), [tx, ty0, , th] = mid(f.el.querySelector('.body'));
    const down = f.el.querySelector('.body').classList.contains('turned') ? -1 : 1;
    const ty = ty0 + down * th * { schuhe: 0.36, socken: 0.3, schal: 0, muetze: -0.3 }[it.type];
    const el = document.createElement('div');
    el.className = 'fly'; el.style.width = w * 0.9 + 'px'; el.innerHTML = Art.item(it);
    $('fx').append(el);
    const a = turnOf(p), at = (X, Y, s, r) => `translate(${X}px,${Y}px) translate(-50%,-50%) rotate(${r}deg) scale(${s})`;
    if (!calm.matches) el.animate([{ transform: at(x, y, 1, a) }, { transform: at((x + tx) / 2, (y + ty) / 2, 1.15, a + 160 * down), offset: 0.55 }, { transform: at(tx, ty, 0.6, down > 0 ? 360 : 180) }], { duration: 230, easing: 'ease-in', fill: 'forwards' });
    after(calm.matches ? 0 : 220, () => { el.remove(); done(); });
  }
  const turnOf = p => p.top && G.flip ? 180 : 0;
  function pop(f, p, text) {
    const [x, y] = mid(f.el.querySelector('.body'));
    floating(text, x, y, turnOf(p), 'pop p' + p.color);
  }
  function note(p, text) { if (p.mini || p.bot && G.players.length > 1) return; const [x, y, , h] = mid(p.el); floating(text, x, y + (turnOf(p) ? h / 2 + 24 : -h / 2 - 24), turnOf(p), 'pop bad'); }
  function floating(text, x, y, turn, cls) {
    const el = document.createElement('div');
    el.className = cls; el.textContent = text; $('fx').append(el);
    const dy = turn ? 46 : -46, base = `translate(-50%,-50%) rotate(${turn}deg)`;
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.transform = base;
    if (!calm.matches) el.animate([{ transform: base + ' scale(.4)', opacity: 0 }, { transform: base + ' scale(1.15)', opacity: 1, offset: 0.2 }, { transform: `translate(0,${dy}px) ` + base, opacity: 0 }], { duration: 950, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => el.remove(), 950);
  }
  function shout(text) {
    banner('text', text);
    after(800, () => { if (G.live) banner(''); });
  }

  // ---------- Ende ----------
  function finish(winner) {
    G.live = false; drags.clear();
    const shop = G.mode === 'laden';
    for (const p of G.players) {
      p.left = G.mode === 'stapel' || G.mode === 'parade' ? p.stack : 0;
      p.gain = p.points - p.left * (p.kid ? 1 : 2);
      if (p.kid) p.gain = Math.max(0, p.gain);
      p.total += p.gain;
    }
    shout(shop ? 'Ladenschluss!' : 'Schuh-Stopp!');
    fanfare(winner);
    const time = (G.t - G.startAt) / 1000;
    after(1700, () => { banner(''); result(winner, time); });
  }
  function fanfare(winner) {
    emit('end', { w: winner ? num(winner) : -1 });
    Sound.play('end'); Sound.say(winner ? `Schuh-Stopp! ${winner.name} ist fertig.` : 'Ladenschluss!');
  }

  function record(key, value, better) {
    try {
      const old = JSON.parse(localStorage.getItem(key));
      if (!value || (typeof old === 'number' && !better(value, old))) return [old || 0, false];
      localStorage.setItem(key, JSON.stringify(value)); return [value, true];
    } catch { return [value, false]; }
  }

  function result(winner, time) {
    if (G.net && !G.guest) { sync(); G.over = { t: 'result', w: winner ? num(winner) : -1, time }; G.net.send(G.over); }
    const { players: ps, mode } = G, final = G.round >= G.rounds, solo = ps.length === 1;
    let title, body = '';
    const level = G.allKids ? 'kinder' : G.anyKid ? 'gemischt' : 'erwachsene';
    if (mode === 'laden') {
      const [best, isNew] = record(`schuhstopp.laden.${level}.${ps.length}`, G.score, (a, b) => a > b);
      title = isNew ? 'Neuer Rekord!' : 'Ladenschluss!';
      body = `<p class="huge">${G.score}<small>Punkte</small></p><p>${G.served} Kunden bedient, Stufe ${G.level} erreicht. Euer Rekord: ${best} Punkte.</p>`
        + (solo ? '' : `<p>${ps.map(p => `<b class="p${p.color}">${esc(p.name)}</b> ${p.played}`).join(', ')}</p>`);
    } else if (solo) {
      const [best, isNew] = record(`schuhstopp.${mode}.${level}.zeit`, Math.round(time * 10) / 10, (a, b) => a < b);
      title = isNew ? 'Neue Bestzeit!' : 'Geschafft!';
      body = `<p class="huge">${time.toFixed(1).replace('.', ',')}<small>Sekunden</small></p><p>Bestzeit: ${best.toFixed(1).replace('.', ',')} Sekunden, falsche Schuhe: ${ps[0].wrong}.</p>`;
    } else {
      const top = Math.max(...ps.map(p => p.total)), wins = ps.filter(p => p.total === top);
      const names = wins.map(p => esc(p.name)).join(' und ');
      title = final ? (wins.length > 1 ? `Gleichstand: ${names}` : `${names} gewinnt!`) : `${esc(winner.name)} war am schnellsten`;
      body = `<ol class="ranks${ps.length > 4 ? ' lots' : ''}">` + [...ps].sort((a, b) => b.total - a.total).map(p => {
        const why = mode === 'schnapp' ? (p.best ? `schnellster Griff ${p.best.toFixed(2).replace('.', ',')} s` : 'kein Treffer')
          : `${p.played} gelegt${p.bonus ? `, ${p.bonus} extra` : ''}${p.left ? `, ${p.left} übrig` : ''}`;
        return `<li class="p${p.color}"><div><b>${esc(p.name)}</b><span>${why}</span></div><i style="width:${Math.max(2, 100 * Math.max(0, p.total) / Math.max(1, top))}%"></i><strong>${p.total}</strong></li>`;
      }).join('') + '</ol>';
      if (mode !== 'schnapp') body += `<p>Übrige Karten kosten ${G.anyKid ? (G.allKids ? 'je einen Punkt' : 'Kinder je einen, Erwachsene je zwei Punkte') : 'je zwei Punkte'}.</p>`;
    }
    const cast = [0, 2, 1].map(a => Art.fig(a, { mood: 'froh', wear: { schuhe: Rules.item('schuhe', a), muetze: Rules.item('muetze', a) } })).join('');
    const home = G.net ? 'Zurück zum Raum' : 'Zum Menü';
    if (G.guest) body += `<p>${esc(G.players[0].name)} startet die nächste Runde.</p>`;
    dialog(`<div class="cheer${ps.length > 4 ? ' small' : ''}">${cast}</div><h2>${title}</h2>${body}`, G.guest ? [['Spiel verlassen', leave]] : final
      ? [['Nochmal', () => { ps.forEach(p => { p.total = 0; }); G.round = 1; round(); }], [home, quit]]
      : [[`Weiter zu Runde ${G.round + 1}`, () => { G.round++; round(); }], [home, quit]]);
    if (final && (mode !== 'laden' || G.score)) confetti();
  }
  function confetti() {
    if (calm.matches) return;
    for (let i = 0; i < 26; i++) {
      const el = document.createElement('div'); el.className = 'fly rain'; el.innerHTML = Art.item(Rules.item());
      $('over').prepend(el);
      const x = Math.random() * innerWidth;
      el.animate([{ transform: `translate(${x}px,-120px) rotate(0)` }, { transform: `translate(${x + Math.random() * 160 - 80}px,${innerHeight + 60}px) rotate(${Math.random() * 720 - 360}deg)` }], { duration: 2200 + Math.random() * 1800, delay: Math.random() * 900, fill: 'both', easing: 'ease-in' }).onfinish = () => el.remove();
    }
  }

  function dialog(html, buttons) {
    const o = $('over');
    o.innerHTML = `<div class="sheet">${html}<div class="acts">${buttons.map(([t], i) => `<button class="${i ? 'plain' : 'big'}" data-b="${i}">${t}</button>`).join('')}</div></div>`;
    o.hidden = false;
    const since = performance.now(); // Wildes Tippen am Rundenende soll nichts auslösen
    o.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => { if (performance.now() - since < 450) return; const act = buttons[b.dataset.b]; if (!act[2]) o.hidden = true; act[1](); }; });
    o.querySelector('.big')?.focus({ preventScroll: true });
  }
  function pause() {
    if (!G || G.paused || !$('over').hidden) return;
    if (G.guest) return G.net.send({ t: 'pause' });
    hold(G.net ? G.net.players[G.net.me].name : '');
  }
  function hold(by) { // Dritter Wert bei den Knöpfen: Fenster bleibt offen, bis der Gastgeber antwortet
    if (G.paused || !$('over').hidden) return;
    emit('pause', { by });
    G.paused = true; drags.forEach(back); drags.clear(); Sound.hush();
    const text = `<h2>Pause</h2>${by ? `<p>${esc(by)} hat angehalten.</p>` : ''}<p>${MODES[G.mode].rule}</p>`;
    dialog(text, G.guest ? [['Weiterspielen', () => G.net.send({ t: 'resume' }), true], ['Spiel verlassen', leave]]
      : [['Weiterspielen', resume], ['Runde neu starten', () => round()], [G.net ? 'Zurück zum Raum' : 'Zum Menü', quit]]);
  }
  function resume() {
    if (!G?.paused || (G.net && !G.guest && document.hidden)) return;
    emit('resume'); G.paused = false; $('over').hidden = true;
  }
  function leave() { const { net } = G; quit(); net.leave(); }
  function quit() {
    if (!G) return;
    emit('lobby');
    cancelAnimationFrame(raf); G = null; Sound.hush(); drags.clear();
    $('game').hidden = true; $('over').hidden = true; $('menu').hidden = false; onExit();
  }

  // ---------- Online ----------
  function emit(t, data) { if (G.net && !G.guest) G.net.send({ t, ...data }); }
  const keyOf = c => c.type + c.size + c.color + c.num;

  // Eigener Zug. Online bleibt die Karte liegen, bis der Gastgeber entschieden hat. Auch dessen eigene
  // Züge warten so lange, wie eine Nachricht zu den Gästen und zurück braucht: sonst wäre er im Vorteil.
  function act(p, i, target) {
    if (!G.net) return play(p, i, target);
    if (!G.live || G.paused || p.lock || !p.cards[i]) return false;
    const el = cardEl(p, i), f = target ? target.id : null, k = keyOf(p.cards[i]);
    el.classList.add('pend');
    after(1500, () => { if (el.classList.contains('pend')) back({ el }); });
    if (G.guest) G.net.send({ t: 'play', i, f, k }); else after(G.net.lag(), () => order(p, i, f, k));
    return true;
  }
  function order(p, i, id, k) {
    if (!G.live || !p.cards[i] || keyOf(p.cards[i]) !== k) return;
    const f = id == null ? null : G.figs.find(o => o.id === id);
    if (id != null && !f) late(p, i); else play(p, i, f);
  }

  function snapshot() {
    return {
      t: 's', live: G.live, cur: G.curtain, sc: G.score, lv: G.level, h: G.hearts, sv: G.served, pace: G.pace || 0,
      f: G.figs.map(f => ({ id: f.id, slot: f.slot, animal: f.animal, step: f.step, wear: f.wear, req: f.req, open: f.open, mood: f.mood, joy: f.el.classList.contains('joy'), gone: f.el.classList.contains('leave') })),
      p: G.players.map(p => ({ c: p.cards, st: p.stack, pt: p.points, pl: p.played, bo: p.bonus, to: p.total, wr: p.wrong, be: p.best ?? null, le: p.left || 0, lk: p.lock > 0, aw: !!p.away })),
    };
  }
  function sync() {
    const s = snapshot(), key = JSON.stringify(s), now = performance.now();
    if (key === G.sent && !(G.mode === 'laden' && G.live && !G.paused && now - G.sentAt > (G.net.relayed() ? 900 : 400))) return;
    G.sent = key; G.sentAt = now;
    G.net.send({ ...s, x: G.figs.map(f => +f.x.toFixed(4)) });
  }

  // Nachrichten anderer Geräte sind fremde Daten: nur bekannte Werte und Zahlen übernehmen.
  const int0 = (v, max) => Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
  const nr = v => Number.isFinite(v) ? v : 0;
  const one = (v, list) => list.includes(v) ? v : list[0];
  const list = (v, max) => Array.isArray(v) ? v.slice(0, max) : [];
  const cleanItem = c => c && typeof c === 'object' ? { type: one(c.type, Rules.TYPES), size: int0(c.size, 2), color: one(c.color, Rules.COLORS), num: int0(c.num, 6) } : null;
  function cleanReq(q) {
    const r = cleanItem(q); if (!r) return null;
    if (r.num && typeof q.expr === 'string' && /^[\d +−·:√]{1,24}$/.test(q.expr)) r.expr = q.expr; else delete r.num;
    if (Rules.COLORS.includes(q.not)) r.not = q.not;
    if (Rules.COLORS.includes(q.ink)) r.ink = q.ink;
    return r;
  }

  function applyState(s) {
    Object.assign(G, { live: !!s.live, score: nr(s.sc), level: int0(s.lv, 999), hearts: int0(s.h, 3), served: int0(s.sv, 9999), pace: Math.min(nr(s.pace), 0.001) });
    list(s.p, 8).forEach((q, n) => {
      const p = G.players[n]; if (!p || !q) return;
      const old = p.cards, cards = list(q.c, 6).map(cleanItem);
      Object.assign(p, { cards, stack: int0(q.st, 99), points: nr(q.pt), played: int0(q.pl, 9999), bonus: int0(q.bo, 999), total: nr(q.to), wrong: int0(q.wr, 9999), best: Number.isFinite(q.be) ? q.be : undefined, left: int0(q.le, 99), lock: q.lk ? 1 : 0, away: !!q.aw });
      p.gain = 0; p.el.classList.toggle('locked', !!q.lk);
      if (p.mini) return drawInfo(p);
      if (old.length !== cards.length) return drawSeat(p);
      cards.forEach((c, i) => { if (JSON.stringify(c) !== JSON.stringify(old[i])) drawCard(p, i); });
      const pile = p.el.querySelector('.pile b'); if (pile) pile.textContent = p.stack;
      drawInfo(p);
    });
    const figs = list(s.f, 24).filter(f => f && Number.isInteger(f.id) && f.req), ids = figs.map(f => f.id);
    if (s.cur && !G.curtain) curtain();
    for (const f of G.figs) if (!ids.includes(f.id)) f.el.remove();
    G.figs = G.figs.filter(f => ids.includes(f.id));
    figs.forEach((n, i) => {
      let f = G.figs.find(o => o.id === n.id);
      const fresh = !f, x = nr(s.x?.[i]);
      f ||= mount({ id: n.id, slot: int0(n.slot, 99), x });
      const wear = {}; for (const t of Rules.TYPES) if (n.wear?.[t]) wear[t] = cleanItem(n.wear[t]);
      const next = { animal: int0(n.animal, 2), step: int0(n.step, 4), wear, req: cleanReq(n.req), open: !!n.open }, mood = one(n.mood, ['', 'froh', 'traurig']);
      const ask = JSON.stringify([next.req, next.open]), key = JSON.stringify([next, mood]);
      if (key !== f.key) {
        const asks = next.open && ask !== f.asked;
        Object.assign(f, next, { key, asked: ask });
        if (asks) f.since = G.t;
        if (asks && !fresh && G.mode === 'stapel') reenter(f);
        drawFig(f, mood); if (asks) announce(f);
      }
      f.el.classList.toggle('joy', !!n.joy); f.el.classList.toggle('leave', !!n.gone);
      if (G.mode === 'laden') { f.x = Math.abs(x - f.x) < 0.08 ? f.x + (x - f.x) * 0.4 : x; place(f); }
    });
  }

  // Gast: Nachricht vom Gastgeber
  function receive(m) {
    if (!G?.guest) return;
    const p = G.players[m.p], i = int0(m.i, 5);
    switch (m.t) {
      case 's': return applyState(m);
      case 'round': G.round = int0(m.n, 99) || 1; return round();
      case 'banner': return banner(one(m.k, ['', 'rule', 'count', 'text']), String(m.v ?? '').slice(0, 40));
      case 'fly': { const f = G.figs.find(o => o.id === m.f), it = cleanItem(m.it); if (p && f && it) showServe(p, i, it, f, String(m.label).slice(0, 12), !!m.big); return; }
      case 'wrong': return p && showWrong(p, i);
      case 'late': return p && late(p, i);
      case 'miss': return miss();
      case 'end': return fanfare(G.players[m.w]);
      case 'result': if ($('over').hidden || G.paused) { G.paused = false; result(G.players[m.w] || G.players[0], nr(m.time)); } return;
      case 'pause': return hold(String(m.by ?? '').slice(0, 12));
      case 'resume': return resume();
    }
  }
  // Gastgeber: Nachricht eines Gastes
  function fromGuest(n, m) {
    const p = G && !G.guest && G.players[n]; if (!p) return;
    if (m.t === 'play' && Number.isInteger(m.i)) { if (!G.paused) order(p, m.i, Number.isInteger(m.f) ? m.f : null, String(m.k)); }
    else if (m.t === 'swap') swap(p);
    else if (m.t === 'pause') hold(p.name);
    else if (m.t === 'resume') resume();
  }
  // Wer die Verbindung verliert, wird bis zur Rückkehr vom Computer vertreten.
  function setAway(n, away) {
    const p = G?.players[n]; if (!p || !!p.away === away) return;
    p.away = p.bot = away; p.next = G.t + 1500; drawInfo(p);
  }
  // Zurückgekehrtem Gast alles Nötige noch einmal schicken
  function catchUp(send) {
    send({ t: 'round', n: G.round }); send({ ...snapshot(), x: G.figs.map(f => f.x) });
    if (G.over) send(G.over); else if (G.paused) send({ t: 'pause', by: '' });
  }
  function offline(on) {
    if (!G?.guest) return;
    if (on) { $('over').hidden = true; G.lost = true; dialog('<h2>Verbindung unterbrochen</h2><p>Ich versuche, wieder in den Raum zu kommen.</p>', [['Spiel verlassen', leave]]); }
    else if (G.lost) { G.lost = false; $('over').hidden = true; }
  }

  // ---------- Eingabe: mehrere Finger gleichzeitig, jeder Finger hat seinen eigenen Zug ----------
  function hit(e) {
    const seat = e.target.closest?.('.seat'); if (!G || !seat) return;
    const p = G.players[seat.dataset.p]; if (p.bot || p.mini) return;
    return { p, card: e.target.closest('.card[data-i]'), swap: e.target.closest('.swap') };
  }
  function back(d) { d.el.classList.remove('drag', 'far', 'pend'); d.el.style.transform = ''; }
  const board = $('game');
  board.addEventListener('pointerdown', e => {
    if (G && !G.guest && !G.paused && G.ruleEnd > G.t && !e.target.closest('#pause')) { const d = G.ruleEnd - G.t; G.timers.forEach(x => { x.at -= d; }); G.ruleEnd = 0; return; }
    const h = hit(e); if (!h) return;
    if (h.swap) { e.preventDefault(); swap(h.p); return; }
    if (!h.card || !G.live || h.p.lock || h.card.classList.contains('pend') || [...drags.values()].some(d => d.el === h.card)) return;
    e.preventDefault();
    try { h.card.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ }
    drags.set(e.pointerId, { p: h.p, i: +h.card.dataset.i, el: h.card, x: e.clientX, y: e.clientY, far: false });
    h.card.classList.add('drag'); Sound.play('pick');
  });
  addEventListener('pointermove', e => {
    const d = drags.get(e.pointerId); if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y, k = turnOf(d.p) ? -1 : 1;
    if (Math.hypot(dx, dy) > 14 && !d.far) { d.far = true; d.el.classList.add('far'); }
    if (d.far) d.el.style.transform = `translate(${dx * k}px,${dy * k}px) scale(1.12)`;
  });
  addEventListener('pointerup', e => {
    const d = drags.get(e.pointerId); if (!d) return;
    drags.delete(e.pointerId);
    if (!G || !d.el.isConnected) return;
    if (!d.far) { back(d); act(d.p, d.i); return; }
    let best = null, near = 1e9;
    for (const f of G.figs) {
      const [x, y, w, h] = mid(f.el), q = Math.hypot((e.clientX - x) / (w / 2 + 30), (e.clientY - y) / (h / 2 + 20));
      if (q < near) near = q, best = f;
    }
    if (!best || near > 1.15 || !act(d.p, d.i, best)) back(d);
  });
  addEventListener('pointercancel', e => { const d = drags.get(e.pointerId); if (d) { back(d); drags.delete(e.pointerId); } });
  board.addEventListener('click', e => { // nur Tastatur, Finger laufen über pointerup
    if (e.detail) return;
    const h = hit(e); if (!h) return;
    if (h.swap) swap(h.p); else if (h.card) act(h.p, +h.card.dataset.i);
  });
  board.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (!G) return;
    if (e.key === 'Escape') return pause();
    const p = G.players.find(q => !q.bot && !q.top) || G.players.find(q => !q.bot && !q.mini);
    if (!p || e.repeat || !$('over').hidden) return;
    if (/^[1-6]$/.test(e.key)) act(p, e.key - 1); else if (e.key.toLowerCase() === 't') swap(p);
  });
  // Kein Verlass auf click: Liegt noch ein anderer Finger auf dem Tablet, bleibt er aus.
  $('pause').addEventListener('pointerup', pause);
  $('pause').addEventListener('click', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden && !G?.guest) pause(); });

  return { MODES, start, receive, fromGuest, setAway, catchUp, offline, quit, get state() { return G; } };
})();
