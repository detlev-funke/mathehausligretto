// Reine Spielregeln: Gegenstände, Wünsche, Vergleich, Sprache. Kein DOM, damit testbar.
const Rules = (() => {
  const SIZES = ['klein', 'mittelgroß', 'groß'];
  const COLORS = ['rot', 'gelb', 'gruen', 'blau'];
  const COLOR_WORD = { rot: 'rot', gelb: 'gelb', gruen: 'grün', blau: 'blau' };
  const TYPES = ['socken', 'schuhe', 'schal', 'muetze'];
  const NOUN = { socken: 'Socken', schuhe: 'Schuhe', schal: 'Schal', muetze: 'Mütze' };
  const ARTICLE = { socken: '', schuhe: '', schal: 'einen ', muetze: 'eine ' };

  const int = (n, r = Math.random) => Math.floor(r() * n);
  const pick = (a, r = Math.random) => a[int(a.length, r)];
  function shuffle(a, r = Math.random) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1, r); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Schuhgröße 1 bis 6: je zwei Nummern gehören zu klein, mittelgroß, groß.
  const numFor = (size, r = Math.random) => size * 2 + 1 + int(2, r);
  const sizeOf = num => Math.floor((num - 1) / 2);

  function item(type = 'schuhe', size = int(3), color = pick(COLORS), num = numFor(size)) {
    return { type, size, color, num };
  }

  // Passt der Gegenstand zum Wunsch? Kinder achten nur auf die Größe, Erwachsene auch auf die Farbe.
  function match(kid, it, req) {
    if (!it || !req || it.type !== req.type) return false;
    if (req.num) return it.num === req.num;
    if (it.size !== req.size) return false;
    if (kid) return true;
    return req.not ? it.color !== req.not : it.color === req.color;
  }

  function expression(n, easy, r = Math.random) {
    if (easy) {
      if (n > 1 && r() < 0.65) { const a = 1 + int(n - 1, r); return `${a} + ${n - a}`; }
      const b = 1 + int(4, r); return `${n + b} − ${b}`;
    }
    const kind = int(n > 1 ? 4 : 3, r);
    if (kind === 0) { const k = 3 + int(7, r); return `${n * k} : ${k}`; }
    if (kind === 1) { const a = 21 + int(50, r); return `${a} − ${a - n}`; }
    if (kind === 2) { const a = 3 + int(6, r), b = 3 + int(6, r); return `${a} · ${b} − ${a * b - n}`; }
    return `√${n * n}`;
  }

  function evaluate(expr) { // nur für Tests
    if (expr[0] === '√') return Math.sqrt(+expr.slice(1));
    const t = expr.split(' '); let v = +t[0];
    for (let i = 1; i < t.length; i += 2) {
      const b = +t[i + 1];
      v = { '+': v + b, '−': v - b, '·': v * b, ':': v / b }[t[i]];
    }
    return v;
  }

  // Aus einem vorhandenen Gegenstand einen Wunsch machen; so ist er immer erfüllbar.
  function request(it, o = {}, r = Math.random) {
    const q = { type: it.type, size: it.size, color: it.color };
    if (o.math) { q.num = it.num; q.expr = expression(it.num, o.anyKid, r); return q; }
    if (o.tricks && !o.anyKid) {
      if (r() < 0.2) q.not = pick(COLORS.filter(c => c !== it.color), r);
      else if (r() < 0.4) q.ink = pick(COLORS.filter(c => c !== it.color), r);
    }
    return q;
  }

  function want(q, withColor) {
    if (q.num) return `${ARTICLE[q.type]}${NOUN[q.type]} in Größe ${q.expr}`;
    const end = q.type === 'schal' ? 'en' : 'e';
    const color = withColor && !q.not ? `${COLOR_WORD[q.color]}${end} ` : '';
    const base = `${ARTICLE[q.type]}${SIZES[q.size]}${end} ${color}${NOUN[q.type]}`;
    return withColor && q.not ? `${base}, bloß keine ${COLOR_WORD[q.not]}en` : base;
  }

  function sentence(animal, q, withColor) {
    const text = want(q, withColor)
      .replace(/√(\d+)/, 'Wurzel aus $1').replace(/ \+ /g, ' plus ').replace(/ − /g, ' minus ')
      .replace(/ · /g, ' mal ').replace(/ : /g, ' geteilt durch ');
    const twist = !q.num && animal !== q.size;
    return `Ich bin ${SIZES[animal]}, ${twist ? 'aber ich will' : 'ich brauche'} ${text}!`;
  }

  // Auswahl für „Schnapp den Schuh“: genau ein Treffer, der Rest möglichst ähnlich.
  function options(kid, q, r = Math.random) {
    const pool = [];
    for (let s = 0; s < 3; s++) for (const c of COLORS) for (const d of [1, 2]) pool.push(item('schuhe', s, c, s * 2 + d));
    const hits = pool.filter(i => match(kid, i, q));
    const right = !kid && !q.num && !q.not ? pick(hits, r) : pick(hits.filter(i => q.num || i.color !== q.not), r);
    const out = [right];
    const key = q.num ? i => i.num : kid ? i => i.size : i => i.size + i.color;
    const count = q.num ? (kid ? 4 : 6) : kid ? 3 : 6;
    const near = i => (i.size === right.size ? 0 : 1) + (i.color === right.color ? 0 : 1) + r() * 0.9;
    const rest = pool.filter(i => !match(kid, i, q)).map(i => [near(i), i]).sort((a, b) => a[0] - b[0]);
    for (const [, i] of rest) if (out.length < count && !out.some(o => key(o) === key(i))) out.push(i);
    return shuffle(out, r);
  }

  return { SIZES, COLORS, COLOR_WORD, TYPES, NOUN, int, pick, shuffle, numFor, sizeOf, item, match, expression, evaluate, request, want, sentence, options };
})();
if (typeof module !== 'undefined') module.exports = Rules;
