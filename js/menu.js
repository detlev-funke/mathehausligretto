// Startbildschirm: Spielart, Plätze, Stil und Feinheiten. Alles wird auf dem Gerät gemerkt.
{
  const $ = id => document.getElementById(id);
  const KEY = 'schuhstopp.v1';
  const cfg = {
    mode: 'stapel', look: 'buch', rounds: 3, tempo: 1, math: false, tricks: true, sound: true, voice: true,
    // Plätze wie auf dem Tisch: 0 und 1 oben, 2 und 3 unten
    seats: [
      { name: 'Computer', kind: 'computer', kid: true }, { name: 'Spieler 4', kind: 'frei', kid: true },
      { name: 'Spieler 1', kind: 'mensch', kid: true }, { name: 'Spieler 2', kind: 'frei', kid: true },
    ],
  };
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old && Game.MODES[old.mode] && old.seats?.length === 4) Object.assign(cfg, old);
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

  function draw() {
    $('modes').innerHTML = Object.entries(Game.MODES).map(([k, m]) => radio('mode', k, cfg.mode === k, `<span class="pic ${k}">${MODE_ART[k]()}</span><span><b>${m.name}</b><small>${m.text}</small></span>`)).join('');
    $('looks').innerHTML = Object.entries(Art.STYLES).map(([k, s]) => radio('look', k, cfg.look === k, `<span class="swatch ${k}">${Art.fig(2, { wear: { schuhe: { size: 2, color: 'rot' }, muetze: { size: 2, color: 'blau' } } }, k)}</span><b>${s.name}</b>`)).join('');
    const lv = levelNow();
    $('level').innerHTML = Object.entries(LEVELS).map(([k, [n]]) => radio('level', k, lv === k, n)).join('');
    const seat = i => { const s = cfg.seats[i], off = s.kind === 'frei', pos = `${i < 2 ? 'oben' : 'unten'} ${i % 2 ? 'rechts' : 'links'}`;
      return `<div class="place p${i}${off ? ' off' : ''}"><input id="name${i}" maxlength="12" autocomplete="off" aria-label="Name ${pos}"${off ? ' disabled' : ''}><button data-kind="${i}" aria-label="Platz ${pos}: ${KINDS[s.kind]}, ändern">${KINDS[s.kind]}</button><button data-kid="${i}"${off ? ' disabled' : ''} aria-label="Stufe ${pos} ändern">${s.kid ? 'Kind' : 'Erwachsen'}</button></div>`; };
    $('table').innerHTML = `<div class="tablet">${[0, 1].map(seat).join('')}<p>${LEVELS[lv][1]} Oben sitzt gegenüber, unten sitzt vorn.</p>${[2, 3].map(seat).join('')}</div>`;
    cfg.seats.forEach((s, i) => { $('name' + i).value = s.kind === 'frei' ? 'Platz frei' : s.name; });
    const sw = (k, n) => `<button role="switch" aria-checked="${cfg[k]}" data-flip="${k}">${n}</button>`;
    const steps = (k, vals) => `<div class="seg" role="radiogroup" aria-label="${k === 'rounds' ? 'Runden' : 'Tempo'}">${vals.map(([v, n]) => radio(k, v, cfg[k] === v, n)).join('')}</div>`;
    $('extras').innerHTML = `<div class="row">${steps('tempo', [[0, 'Gemütlich'], [1, 'Normal'], [2, 'Turbo']])}${steps('rounds', [[1, '1 Runde'], [3, '3 Runden'], [5, '5 Runden']])}</div>
      <div class="row">${sw('math', 'Rechnen')}${sw('tricks', 'Fiese Wünsche')}${sw('sound', 'Töne')}${sw('voice', 'Stimme')}${document.fullscreenEnabled ? '<button id="full">Vollbild</button>' : ''}</div>
      <p>${cfg.math ? 'Figuren rufen Rechenaufgaben, das Ergebnis ist die Schuhgröße.' : cfg.tricks ? 'Fiese Wünsche gibt es nur, wenn alle Erwachsene sind: Große wollen kleine Schuhe, und die Schriftfarbe lügt.' : ''}</p>`;
    $('start').disabled = !cfg.seats.some(s => s.kind === 'mensch');
    $('start').textContent = $('start').disabled ? 'Mindestens ein Mensch muss mitspielen' : 'Los geht’s';
  }

  $('setup').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, focus = d.set ? `[data-set="${d.set}"][data-v="${d.v}"]` : d.flip ? `[data-flip="${d.flip}"]` : d.kind ? `[data-kind="${d.kind}"]` : d.kid ? `[data-kid="${d.kid}"]` : null;
    Sound.unlock();
    if (b.id === 'start') { save(); Sound.hush(); return Game.start(structuredClone(cfg), draw); }
    if (b.id === 'full') { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}); return; }
    if (d.set === 'level') {
      cfg.seats.forEach(s => { s.kid = d.v === 'kinder'; });
      if (d.v === 'gemischt') { // vorn ein Erwachsener, alle anderen Kinder
        cfg.seats.forEach(s => { s.kid = true; });
        (cfg.seats.slice(2).concat(cfg.seats.slice(0, 2)).find(s => s.kind === 'mensch') || cfg.seats[2]).kid = false;
        if (active().length < 2) { cfg.seats[0].kind = 'computer'; cfg.seats[0].name = 'Computer'; }
      }
    } else if (d.set) { cfg[d.set] = typeof cfg[d.set] === 'number' ? +d.v : d.v; if (d.set === 'look') look(); }
    else if (d.flip) { cfg[d.flip] = !cfg[d.flip]; Sound.set(cfg); if (cfg.voice && d.flip === 'voice') Sound.say('Ich bin klein, ich brauche kleine Schuhe!', 0); }
    else if (d.kind) {
      const s = cfg.seats[d.kind], order = Object.keys(KINDS), human = `Spieler ${[3, 4, 1, 2][d.kind]}`;
      s.kind = order[(order.indexOf(s.kind) + 1) % 3];
      if (s.kind === 'computer' && /^Spieler \d$/.test(s.name)) s.name = 'Computer';
      if (s.kind === 'mensch' && s.name === 'Computer') s.name = human;
    } else if (d.kid) cfg.seats[d.kid].kid = !cfg.seats[d.kid].kid;
    save(); draw(); if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
    if (d.set === 'look') Sound.play('right'); else Sound.play('pick');
  });
  $('setup').addEventListener('input', e => {
    const i = e.target.id?.match(/^name(\d)$/)?.[1]; if (i == null) return;
    cfg.seats[i].name = e.target.value.trim() || `Spieler ${[3, 4, 1, 2][i]}`; save();
  });

  Sound.set(cfg); look(); draw();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
