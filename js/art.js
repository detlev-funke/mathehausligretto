// Alle Grafiken als SVG-Code. Jede Form läuft durch p(), das den jeweiligen Stil anwendet.
const Art = (() => {
  const STYLES = {
    buch: {
      name: 'Bilderbuch', shade: true, line: 0, ink: '#3c2a3a', eye: '#33222f', cream: '#fff4de', motif: '#ffffff',
      c: { rot: '#e4484f', gelb: '#f7b51d', gruen: '#3e9f58', blau: '#3a78d6', egal: '#d9c7b4' },
      d: { rot: '#b92f41', gelb: '#d98d10', gruen: '#2a7a49', blau: '#2757ab', egal: '#b9a28e' },
      txt: { rot: '#c52b38', gelb: '#a06a00', gruen: '#23783f', blau: '#235db8' },
      fur: [['#b8a3c9', '#8f79a6', '#f6cfd6'], ['#fff7ea', '#e2cdb9', '#6b5566'], ['#ad6d42', '#83492c', '#f0cfa2']],
      sky: ['#8fd3ee', '#ffe9c4'], sun: '#ffd257', cloud: '#ffffff', far: '#9fd0a8', hill: '#6fb56f', ground: '#4b9a5c', path: '#f3d9a4',
      boot: ['#d9534f', '#aa3445'], cuff: ['#ffe3b0', '#e5b878'], sole: ['#5c3a45', '#43272f'], roof: ['#4d6fb3', '#34508d'], glass: '#ffe58f', door: ['#8a5636', '#643820'],
    },
    pixel: {
      name: 'Pixel 1993', line: 5, ink: '#000000', eye: '#000000', cream: '#ffffff', motif: '#ffffff', px: true,
      c: { rot: '#dd2222', gelb: '#ffcc00', gruen: '#22aa33', blau: '#2255ee', egal: '#cccccc' },
      txt: { rot: '#cc0000', gelb: '#8a6200', gruen: '#0b7a1e', blau: '#1133cc' },
      fur: [['#bbbbbb', '#888888', '#ffbbbb'], ['#ffffff', '#cccccc', '#555555'], ['#aa6633', '#774411', '#ffcc99']],
      sky: ['#66ccff', '#66ccff'], sun: '#ffcc00', cloud: '#ffffff', far: '#99cc66', hill: '#55bb55', ground: '#22aa33', path: '#ffcc99',
      boot: ['#dd2222', '#991111'], cuff: ['#ffffff', '#cccccc'], sole: ['#555555', '#555555'], roof: ['#2255ee', '#2255ee'], glass: '#ffcc00', door: ['#774411', '#774411'],
    },
    bauhaus: {
      name: 'Bauhaus', line: 0, geo: true, ink: '#161514', eye: '#161514', cream: '#161514', motif: '#f4efe2',
      c: { rot: '#d8321f', gelb: '#f2b705', gruen: '#1f7a4d', blau: '#1d4e9e', egal: '#a9a294' },
      txt: { rot: '#b92413', gelb: '#8a6500', gruen: '#17633d', blau: '#1d4e9e' },
      fur: [['#eda48c', '#d57e65', '#161514'], ['#ffffff', '#cfc8b8', '#161514'], ['#161514', '#45403a', '#eadfc6']],
      sky: ['#ece4d0', '#ece4d0'], sun: '#f2b705', cloud: '#ffffff', far: '#d9cdb1', hill: '#1f7a4d', ground: '#1d4e9e', path: '#ece4d0',
      boot: ['#d8321f', '#d8321f'], cuff: ['#161514', '#161514'], sole: ['#f4efe2', '#f4efe2'], roof: ['#161514', '#161514'], glass: '#f2b705', door: ['#161514', '#161514'],
    },
    neon: {
      name: 'Neonnacht', line: 3.5, glow: true, ink: '#d9fff6', eye: '#eafffa', cream: '#d9fff6', motif: '#ffffff', dark: '#0a2429',
      c: { rot: '#ff4d5e', gelb: '#ffd23e', gruen: '#4df08a', blau: '#49a8ff', egal: '#9fc4c4' },
      txt: { rot: '#ff6f7c', gelb: '#ffd23e', gruen: '#5cf596', blau: '#6cb9ff' },
      fur: [['#ff9ad5', '#ff9ad5', '#ff9ad5'], ['#eafffa', '#eafffa', '#9fe0d8'], ['#ffa65c', '#ffa65c', '#ffa65c']],
      sky: ['#04161a', '#0b3036'], sun: '#ffe9a8', cloud: '#2b6f77', far: '#1a4c53', hill: '#23656c', ground: '#2f8f8c', path: '#2f8f8c',
      boot: ['#ff5fa2', '#ff5fa2'], cuff: ['#ffd23e', '#ffd23e'], sole: ['#49a8ff', '#49a8ff'], roof: ['#4dd8e8', '#4dd8e8'], glass: '#ffd23e', door: ['#ffa65c', '#ffa65c'],
    },
  };
  let cur = 'buch', uid = 0;

  // Formen als Pfade
  const E = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
  const R = (x, y, w, h, r = 0) => (r = Math.min(r, w / 2, h / 2), `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`);
  function puff(x, y, a, b, n) {
    const at = i => { const t = i / n * 2 * Math.PI - Math.PI / 2; return [(x + a * Math.cos(t)).toFixed(1), (y + b * Math.sin(t)).toFixed(1)]; };
    const [p0, p1] = [at(0), at(1)], r = (Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) * 0.56).toFixed(1);
    let d = `M${p0}`;
    for (let i = 1; i <= n; i++) d += `A${r} ${r} 0 0 1 ${at(i)}`;
    return d + 'Z';
  }

  // Eine Fläche im aktuellen Stil. dark: Schattenfarbe, sx/sy: Lichtversatz.
  function p(S, d, c, dark, sx = -6, sy = -5) {
    if (S.glow) return `<path d="${d}" fill="${S.dark}" stroke="${c}" stroke-width="11" stroke-opacity=".2" stroke-linejoin="round"/><path d="${d}" fill="${c}" fill-opacity=".13" stroke="${c}" stroke-width="${S.line}" stroke-linejoin="round"/>`;
    if (S.shade && dark) {
      const id = 'k' + uid++;
      return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${dark}"/><g clip-path="url(#${id})"><path d="${d}" fill="${c}" transform="translate(${sx} ${sy})"/></g>`;
    }
    return `<path d="${d}" fill="${c}"${S.line ? ` stroke="${S.ink}" stroke-width="${S.line}" stroke-linejoin="round"` : ''}/>`;
  }
  const flat = (d, c, o = 1) => `<path d="${d}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
  const line = (d, c, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  function limb(S, d, c, w) {
    if (S.glow) return line(d, c, w) + line(d, S.dark, w - 6);
    return (S.line ? line(d, S.ink, w + S.line * 2) : '') + line(d, c, w);
  }

  // Jede Farbe hat zusätzlich ein eigenes Zeichen, damit sie auch ohne Farbsehen erkennbar ist.
  function motif(S, color, x, y, s) {
    const d = {
      rot: 'M0 9C-14 -1 -8 -11 0 -4C8 -11 14 -1 0 9Z',
      gelb: 'M0 -10L3 -3.4L10 -3L4.6 1.6L6.4 9L0 5L-6.4 9L-4.6 1.6L-10 -3L-3 -3.4Z',
      gruen: 'M-8 8C-10 -6 0 -10 9 -9C10 2 4 10 -8 8Z',
      blau: 'M0 -11C6 -3 8 0 8 3A8 8 0 0 1 -8 3C-8 0 -6 -3 0 -11Z',
    }[color];
    return d ? `<path d="${d}" fill="${S.motif}" transform="translate(${x} ${y}) scale(${s})"/>` : '';
  }

  // ---- Kleidungsstücke zum Schieben, Feld 120×100 ----
  function itemShapes(S, it) {
    const c = S.c[it.color], d = S.d && S.d[it.color], w = S.cream;
    const pair = (one, x1, y1, x2, y2) => `<g transform="translate(${x2} ${y2})">${one(true)}</g><g transform="translate(${x1} ${y1})">${one(false)}</g>`;
    if (it.type === 'schuhe') return pair(back => {
      const col = back && S.shade ? d : c;
      if (S.geo) return back ? flat('M8 2H44V26A44 34 0 0 1 88 60V72H8Z', S.c.egal, 0.6)
        : flat('M8 2H44V26A44 34 0 0 1 88 60H8Z', c) + flat('M8 2H44V11H8ZM4 60H92V72H4Z', S.ink) + line('M36 22H52M36 32H60', '#f4efe2', 4.5) + motif(S, it.color, 21, 42, 1.05);
      return p(S, 'M9 28C9 18 14 14 22 14L41 14C42 27 50 35 64 39C80 43 86 49 86 62L9 62Z', col, d)
        + p(S, 'M66 40C80 43 86 49 86 61L63 61C58 53 60 45 66 40Z', w)
        + p(S, R(5, 58, 84, 14, 7), w, S.shade && '#d9c3a6', 0, -4)
        + line('M43 27L53 20M49 34L58 27', S.glow ? w : S.line ? S.ink : w, 4) + (back ? '' : motif(S, it.color, 27, 42, 1.1));
    }, 1, 25, 26, 8);
    if (it.type === 'socken') return pair(back => {
      const col = back && S.shade ? d : c;
      if (S.geo) return back ? flat('M20 8H48V46H78A13 13 0 0 1 78 72H20Z', S.c.egal, 0.6)
        : p(S, 'M20 8H48V46H78V72H20Z', col) + p(S, 'M20 8H48V18H20Z', S.ink) + flat('M78 46A13 13 0 0 1 78 72Z', S.ink) + motif(S, it.color, 34, 40, 1);
      return p(S, 'M20 10H50V42C50 48 54 50 62 52L74 56C86 61 84 76 70 76H40C26 76 20 66 20 54Z', col, d)
        + flat('M64 53L74 56C86 61 84 76 70 76H64C70 68 70 60 64 53Z', w, S.glow ? 0.5 : 1)
        + p(S, R(16, 5, 38, 14, 5), w, S.shade && '#d9c3a6', 0, -4) + (back ? '' : motif(S, it.color, 36, 42, 1.05));
    }, 4, 18, 32, 8);
    if (it.type === 'schal') {
      if (S.geo) return p(S, 'M14 18H106V42H14Z', c) + p(S, 'M30 42H56V94H30Z', c) + p(S, 'M64 42H90V80H64Z', c) + flat('M30 82H56V94H30ZM64 68H90V80H64Z', S.ink) + line('M14 42H106', '#f4efe2', 2.5) + motif(S, it.color, 60, 30, 1.1);
      return p(S, 'M68 40L94 36L100 80L76 84Z', c, d) + p(S, 'M30 40L58 40L54 92L26 90Z', c, d)
        + line('M31 80L52 81M79 74L96 71', w, 5) + p(S, R(12, 16, 96, 30, 15), c, d) + motif(S, it.color, 60, 31, 1.15);
    }
    if (S.geo) return p(S, 'M18 66A42 46 0 0 1 102 66Z', c) + p(S, 'M10 66H110V84H10Z', S.ink) + p(S, E(60, 16, 11), S.ink) + motif(S, it.color, 60, 48, 1.4);
    return p(S, 'M18 66C18 16 102 16 102 66Z', c, d) + p(S, E(60, 19, 13), w, S.shade && '#d9c3a6') + p(S, R(10, 60, 100, 24, 12), w, S.shade && '#d9c3a6', 0, -5) + motif(S, it.color, 60, 46, 1.4);
  }

  const SCALE = [0.46, 0.72, 1];
  function item(it, style = cur) {
    const S = STYLES[style], s = SCALE[it.size];
    return wrap(S, 120, 100, `<g transform="translate(${60 - 60 * s} ${97 - 97 * s}) scale(${s})">${itemShapes(S, it)}</g>`, 60, 50, 'item');
  }

  // ---- Figuren, Feld 200×262, Füße auf y=250. 0 Maus, 1 Schaf, 2 Bär ----
  const FIG = [0.52, 0.76, 1];
  function wearShoes(S, w, animal) {
    const k = Math.max(0.55, Math.min(1.7, FIG[w.size] / FIG[animal])), c = S.c[w.color], d = S.d && S.d[w.color];
    return [[74, -1], [126, 1]].map(([x, m]) => `<g transform="translate(${x} 250) scale(${m * k} ${k})">`
      + (S.geo ? p(S, 'M-14 -6V-28H2A24 24 0 0 1 26 -6Z', c) + p(S, 'M-16 -8H28V0H-16Z', S.ink)
        : p(S, 'M-15 -5C-16 -24 -12 -30 2 -30C16 -28 26 -20 26 -5Z', c, d) + p(S, R(-18, -9, 46, 10, 5), S.cream)) + motif(S, w.color, 3, -17, 0.75) + '</g>').join('');
  }
  function fig(animal, o = {}, style = cur) {
    const S = STYLES[style], [c, d, l] = S.fur[animal], w = o.wear || {}, happy = o.mood === 'froh', sad = o.mood === 'traurig';
    const W = n => S.c[w[n].color], D = n => S.d && S.d[w[n].color];
    let s = '';
    const arms = happy ? ['M58 134Q34 120 28 88', 'M142 134Q166 120 172 88'] : ['M58 134Q36 152 40 182', 'M142 134Q164 152 160 182'];
    if (S.geo) {
      s += line(happy ? 'M60 130L26 90M140 130L174 90' : 'M60 130L34 176M140 130L166 176', S.ink, 9);
      s += flat('M72 196H82V244H72ZM118 196H128V244H118Z', S.ink) + flat('M56 250A20 14 0 0 1 90 250ZM110 250A20 14 0 0 1 144 250Z', S.ink);
      s += [() => p(S, 'M100 96L152 208H48Z', c) + flat('M100 96L152 208H100Z', d),
        () => p(S, 'M54 110H146V206H54Z', c) + flat('M100 206A46 48 0 0 1 146 158V206Z', d) + line('M54 110H146V206H54Z', S.ink, 4),
        () => p(S, 'M46 206V152A54 54 0 0 1 154 152V206Z', c) + flat('M72 206A28 40 0 0 1 128 206Z', l)][animal]();
    } else {
      if (!animal) s += limb(S, 'M140 196Q186 206 178 168Q174 150 188 146', d, 7);
      s += p(S, R(64, 192, 22, 50, 9), animal === 1 ? l : c, d) + p(S, R(114, 192, 22, 50, 9), animal === 1 ? l : c, d);
      s += p(S, E(73, 242, 19, 10), animal === 1 ? l : c, d) + p(S, E(127, 242, 19, 10), animal === 1 ? l : c, d);
    }
    if (w.socken) s += [62, 112].map(x => S.geo ? p(S, R(x + 4, 206, 18, 40), W('socken')) : p(S, R(x, 208, 26, 38, 8), W('socken'), D('socken')) + line(`M${x + 5} 214h16`, S.cream, 5)).join('');
    if (w.schuhe) s += wearShoes(S, w.schuhe, animal);
    if (!S.geo) {
      s += arms.map(a => limb(S, a, animal === 1 ? l : c, 17)).join('');
      if (animal === 1) s += p(S, puff(100, 162, 50, 46, 11), c, d, -8, -7);
      else s += p(S, 'M100 100C140 100 152 146 150 178C148 206 126 214 100 214C74 214 52 206 50 178C48 146 60 100 100 100Z', c, d, -8, -6) + (S.glow ? line('M76 192Q100 206 124 192', l, 3) : flat(E(96, 170, 29, 32), l));
    }
    if (w.schal) s += S.geo ? p(S, 'M62 106H138V124H62Z', W('schal')) + p(S, 'M112 124H130V166H112Z', W('schal')) : p(S, 'M112 116L132 114L138 160L118 163Z', W('schal'), D('schal')) + p(S, R(58, 102, 84, 22, 11), W('schal'), D('schal'));
    // Kopf
    const eye = (x, y) => happy ? line(`M${x - 7} ${y + 2}Q${x} ${y - 8} ${x + 7} ${y + 2}`, S.eyeOn || S.eye, 4.5) : flat(E(x, y, 5.5, 6.5), S.eyeOn || S.eye) + (S.glow ? '' : flat(E(x + 2, y - 2.4, 1.9), S.geo ? c : '#fff'));
    let face = '';
    if (S.geo) {
      s += [() => flat(E(56, 48, 26), S.ink) + flat(E(144, 48, 26), S.ink) + flat(E(56, 48, 13), c) + flat(E(144, 48, 13), c) + p(S, E(100, 70, 40), c) + flat('M100 30A40 40 0 0 1 100 110Z', d),
        () => p(S, 'M62 32H138V108H62Z', c) + line('M62 32H138V108H62Z', S.ink, 4) + flat('M62 56A24 24 0 0 0 38 80H62ZM138 56A24 24 0 0 1 162 80H138Z', S.ink) + flat('M62 32H138V46H62Z', d),
        () => flat(E(62, 38, 17), S.ink) + flat(E(138, 38, 17), S.ink) + p(S, E(100, 70, 44), c) + flat('M66 66A34 34 0 0 0 134 66Z', l) + flat(E(84, 56, 9), l) + flat(E(116, 56, 9), l)][animal]();
      const y = animal === 2 ? 56 : 66;
      face += eye(84, y) + eye(116, y) + flat(animal === 1 ? 'M92 78H108L100 88Z' : E(100, 78, 6), S.ink) + line(sad ? 'M90 98Q100 90 110 98' : 'M88 90Q100 102 112 90', S.ink, 4);
    } else if (animal === 0) {
      s += [[52, 44], [148, 44]].map(([x, y]) => p(S, E(x, y, 29), c, d) + (S.glow ? line(E(x, y, 15), l, 3) : flat(E(x, y + 2, 17), l))).join('');
      s += p(S, E(100, 74, 44, 41), c, d, -7, -6);
      face += line('M52 84L30 80M52 92L32 98M148 84L170 80M148 92L168 98', S.glow ? c : d, 3) + eye(82, 70) + eye(118, 70) + flat(E(100, 84, 8, 6), S.glow ? c : '#e86c86');
    } else if (animal === 1) {
      s += p(S, 'M66 70C44 58 28 72 34 84C46 94 60 88 68 82Z', l) + p(S, 'M134 70C156 58 172 72 166 84C154 94 140 88 132 82Z', l);
      s += p(S, 'M66 60C66 34 134 34 134 60C134 92 124 112 100 112C76 112 66 92 66 60Z', l, S.shade && '#523e4f') + p(S, puff(100, 40, 34, 17, 9), c, d);
      face += [86, 114].map(x => (S.glow ? '' : flat(E(x, 74, 9, 10), '#fff')) + eye(x, 74)).join('') + flat(E(100, 92, 7, 4.5), S.glow ? l : '#f2b3b8');
    } else {
      s += [[60, 36], [140, 36]].map(([x, y]) => p(S, E(x, y, 19), c, d) + (S.glow ? '' : flat(E(x, y + 2, 10), l))).join('');
      s += p(S, E(100, 70, 50, 45), c, d, -8, -6) + (S.glow ? line(E(100, 88, 23, 17), l, 3) : flat(E(100, 88, 24, 18), l));
      face += eye(78, 66) + eye(122, 66) + flat(E(100, 81, 9, 6.5), S.eye);
    }
    if (!S.geo) {
      const y = animal === 1 ? 100 : 94, m = S.glow ? c : animal === 1 && !S.glow ? '#fff' : S.eye;
      face += sad ? line(`M92 ${y + 5}Q100 ${y - 3} 108 ${y + 5}`, m, 3.5) : happy && animal !== 1 ? flat(`M88 ${y - 2}Q100 ${y + 16} 112 ${y - 2}Z`, m) : line(`M90 ${y}Q100 ${y + 8} 110 ${y}`, m, 3.5);
      if (animal !== 1 && !S.glow) face += flat(E(66, 86, 8, 5), '#ef7f7f', 0.45) + flat(E(134, 86, 8, 5), '#ef7f7f', 0.45);
      if (sad) face += flat('M126 80q8 12 0 15q-8 -3 0 -15Z', '#6cc4f5');
    }
    s += face;
    if (w.muetze) s += S.geo ? p(S, 'M60 42A40 40 0 0 1 140 42Z', W('muetze')) + p(S, 'M54 42H146V52H54Z', S.ink) : p(S, 'M58 42C58 -2 142 -2 142 42Z', W('muetze'), D('muetze')) + p(S, E(100, 6, 11), S.cream) + p(S, R(50, 34, 100, 18, 9), S.cream, S.shade && '#d9c3a6', 0, -4);
    const k = FIG[animal];
    const shadow = S.glow ? line('M46 256H154', c, 4) : S.px ? flat(R(40, 246, 120, 12), S.ink, 1) : flat(E(100, 252, 60, 8), S.ink, 0.18);
    return wrap(S, 200, 262, `<g transform="translate(${100 - 100 * k} ${256 - 256 * k}) scale(${k})">${o.noShadow ? '' : shadow}${s}</g>`, 74, 97, 'figure');
  }

  // ---- Titelbild: das Stiefelhaus ----
  function scene(size = 0.8, style = cur) {
    const S = STYLES[style], id = 'g' + uid++;
    let s = `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${S.sky[0]}"/><stop offset=".8" stop-color="${S.sky[1]}"/></linearGradient><path d="M0 0H1200V900H0Z" fill="url(#${id})"/>`;
    if (S.geo) {
      s += flat(E(790, 330, 250), S.sun) + flat('M0 900L560 160H700L140 900Z', S.far) + flat('M330 560A150 150 0 0 0 330 260Z', S.hill) + line('M250 120H940M250 140H940M250 160H940', S.ink, 5) + flat('M0 748H1200V900H0Z', S.ground);
    } else {
      s += S.glow ? line(E(800, 190, 60), S.sun, 5) + line(E(800, 190, 60), S.sun, 16).replace('/>', ' opacity=".2"/>') + [[380, 110], [450, 300], [700, 90], [880, 330], [340, 420], [860, 80], [560, 60]].map(([x, y]) => flat(E(x, y, 3.5), S.ink)).join('')
        : (S.px ? '' : flat(E(800, 200, 92), S.sun, 0.35)) + flat(E(800, 200, 66), S.sun) + [[400, 230, 1], [880, 330, 0.8], [240, 330, 0.7]].map(([x, y, k]) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-70 20a26 26 0 0 1 8 -50a40 40 0 0 1 74 -14a30 30 0 0 1 48 30a18 18 0 0 1 4 34Z" fill="${S.cloud}"/>`).join('');
      s += p(S, 'M-20 620C160 480 330 520 480 600C680 470 920 470 1220 610V920H-20Z', S.far) + p(S, 'M-20 700C260 580 480 660 640 690C860 610 1040 620 1220 690V920H-20Z', S.hill);
      s += p(S, 'M-20 750C300 715 900 715 1220 750V920H-20Z', S.ground) + (S.glow ? '' : flat('M470 740C450 800 380 850 300 920H760C700 850 580 800 560 740Z', S.path));
    }
    const b = (d, k, sx = -16, sy = -8) => p(S, d, S[k][0], S[k][1], sx, sy);
    s += `<g transform="translate(${603 - 655 * size} ${736 - 732 * size}) scale(${size})">`;
    s += b(R(590, 80, 46, 110, 4), 'cuff') + (S.geo ? b('M330 236L515 50L700 236Z', 'roof') : b('M334 220C400 180 470 110 502 62Q515 44 528 62C560 110 630 180 696 220Q712 240 690 240H340Q318 240 334 220Z', 'roof'));
    s += S.geo ? b('M378 250H650V430A260 260 0 0 1 950 690H378Z', 'boot') : b('M380 240H650C648 380 664 440 730 484C810 530 946 536 954 660V700H370C360 560 388 420 380 240Z', 'boot');
    s += b(R(360, 226, 312, 56, S.geo ? 0 : 28), 'cuff', 0, -9);
    s += b(S.geo ? 'M360 690H964V736H360Z' : R(350, 684, 622, 48, 22), 'sole', 0, -10);
    s += [[612, 356], [634, 418], [676, 472]].map(([x, y]) => limb(S, `M${x - 46} ${y - 6}L${x + 26} ${y + 20}`, S.cuff[0], 13)).join('');
    const win = (x, y, r) => p(S, E(x, y, r + 9), S.cuff[0], S.cuff[1], 0, -4) + (S.glow ? line(E(x, y, r - 5), S.glass, 4) : flat(E(x, y, r), S.glass)) + line(`M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}`, S.glow ? S.glass : S.cuff[0] === S.ink ? S.ink : S.cuff[0], 7);
    s += win(462, 372, 38) + win(790, 604, 34) + win(882, 622, 24);
    s += p(S, S.geo ? 'M424 690V520H544V690Z' : 'M422 690V566A62 62 0 0 1 546 566V690Z', S.cuff[0], S.cuff[1], 0, -4) + b(S.geo ? 'M438 690V534H530V690Z' : 'M434 690V568A50 50 0 0 1 534 568V690Z', 'door') + flat(E(518, 620, 6), S.glass);
    s += motif({ motif: S.glow ? S.glass : S.cream === S.ink ? '#f4efe2' : S.cream }, 'rot', 484, 566, 1.9) + '</g>';
    return wrap(S, 1200, 900, s, 360, 270, 'scene', 'xMidYMax slice');
  }

  // ---- Pixelstil: SVG winzig rastern, Farben auf feste Palette ziehen, hart vergrößern ----
  const cache = new Map();
  let palette;
  function wrap(S, w, h, body, lw, lh, cls, par = 'xMidYMax meet') {
    const svg = (a = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="${par}" ${a}>${body}</svg>`;
    if (!S.px) return svg(`class="${cls}" aria-hidden="true"`);
    const code = svg(`width="${lw}" height="${lh}"`), url = cache.get(code);
    if (url) return `<img class="${cls} px" alt="" draggable="false" src="${url}">`;
    const src = 'data:image/svg+xml,' + encodeURIComponent(code), id = 'px' + uid++;
    const im = new Image();
    im.onload = () => {
      try {
        const cv = document.createElement('canvas'); cv.width = lw; cv.height = lh;
        const g = cv.getContext('2d', { willReadFrequently: true });
        g.drawImage(im, 0, 0, lw, lh);
        const px = g.getImageData(0, 0, lw, lh), a = px.data;
        palette ||= [...new Set(['#000000', '#ffffff', '#6cc4f5', '#e86c86', ...Object.values(STYLES.pixel).flat(2).filter(v => typeof v === 'string' && v[0] === '#'), ...Object.values(STYLES.pixel.c)])].map(v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)));
        for (let i = 0; i < a.length; i += 4) {
          if (a[i + 3] < 120) { a[i + 3] = 0; continue; }
          let best = 1e9, hit;
          for (const q of palette) { const e = (q[0] - a[i]) ** 2 + (q[1] - a[i + 1]) ** 2 + (q[2] - a[i + 2]) ** 2; if (e < best) best = e, hit = q; }
          [a[i], a[i + 1], a[i + 2]] = hit; a[i + 3] = 255;
        }
        g.putImageData(px, 0, 0);
        cache.set(code, cv.toDataURL());
        document.querySelectorAll('.' + id).forEach(e => { e.src = cache.get(code); });
      } catch { /* dann bleibt die glatte Fassung stehen */ }
    };
    im.src = src;
    return `<img class="${cls} px ${id}" alt="" draggable="false" src="${src}">`;
  }

  return { STYLES, get style() { return cur; }, set style(v) { cur = STYLES[v] ? v : 'buch'; }, item, fig, scene };
})();
