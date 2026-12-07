// © Computational Classnotes · CC BY-NC-SA 4.0
// Free Form Language · structure phrases: a growth grammar read from plain phrases.
// Dara O Shayda and Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory.
//
// After Dara's Mathematica notebook structure_synth.nb (5 December 2026): seed points in a
// sphere, a seeded coin flip for each seed, a memory stack for each seed, branches after
// t > 10, and chains of shrinking coloured spheres. Our own engine: no code is taken from
// Structure Synth.
//
//   FFStructure.read(text)            -> { program, report, lines }   (the phrases, read)
//   FFStructure.grow(program, fugue)  -> growth (JSON): what appears, where and when
//   FFStructure.grow(program)         -> the same with no fugue: a plain clock of steps
//   FFStructure.reportText(report)    -> the report as text, in the manner of MotionReport
//   growth.creatures                  -> Mochi and Onigiri's dance and mischief, when the phrases ask for them
//
// A fugue is the Fugue Composer's .json (design, plan, length, voices: [beat, midi, beats, role]).
// Everything is plain data in and plain data out, so the same calls can later run in the
// CCN Cloud for Pyon: the page sends text, JSON comes back.

const FFStructure = (() => {
  const VERSION = '1.1';

  // ---------------------------------------------------------------- seeded randomness
  function hash(str) {                       // a string to a 32-bit seed (FNV-1a, then mixed)
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
    return h >>> 0;
  }
  function rng(seed, key) {                  // mulberry32: one stream for each key
    let a = hash(String(seed) + '|' + key);
    return () => {
      a = (a + 0x6D2B79F5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const coin = (seed, key) => (rng(seed, 'coin|' + key)() < 0.5 ? -1 : 1);   // Dara's sing[i, j]

  // ---------------------------------------------------------------- small vector algebra
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const unit = a => { const l = len(a) || 1; return mul(a, 1 / l); };
  function rotate(v, axis, ang) {            // Rodrigues: v turned by ang about the unit axis
    const c = Math.cos(ang), s = Math.sin(ang), k = axis;
    return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
  }
  function frameFor(dir) {                   // two unit vectors at right angles to dir
    const ref = Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u = unit(cross(dir, ref)), w = cross(dir, u);
    return { u, w };
  }
  function pointInSphere(r, R) {             // uniform in the ball of radius R (Wolfram's RandomPoint[Sphere])
    let d; do { d = [2 * r() - 1, 2 * r() - 1, 2 * r() - 1]; } while (len(d) > 1 || len(d) < 1e-6);
    return mul(d, R);
  }
  const round = (x, k = 1000) => Math.round(x * k) / k;
  const rp = p => p.map(x => round(x));

  // ---------------------------------------------------------------- colours
  const PALETTES = {
    coloured: { trunks: ['#e8833a', '#3fa7d6', '#d64f7c', '#8a6fdf', '#e0b93b', '#4fbf8f'], branches: null },
    'orange and green': { trunks: ['#f08a24'], branches: ['#3cb44b'] },
    'red and white': { choose: ['#d62f2f', '#f4f1ea'] },
    'black and white': { choose: ['#16161a', '#f4f1ea'] },
    'random colours': { random: true },
  };
  function hsl(h, s, l) {
    const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    const x = v => Math.round(v * 255).toString(16).padStart(2, '0');
    return '#' + x(f(0)) + x(f(8)) + x(f(4));
  }
  function lighten(hex, k) {
    const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * k));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  }

  // ---------------------------------------------------------------- the program and its defaults
  function defaults() {
    return {
      organisms: 'voice',      // 'voice' (one organism for each voice) or a number (no fugue)
      sphere: 10,              // seeds lie inside a sphere of this radius
      step: 'note',            // 'note' or 'beat': what one growth step is
      coin: true,              // each organism turns left or right by a seeded coin flip
      stack: true,             // each organism keeps its own memory stack
      shape: 'sphere',         // 'sphere', 'cube' or 'torus'
      branchShape: null,       // null = the same as shape
      shrink: 0.03,            // the radius shrinks by this much for each unit of growth time
      radius: 1,               // the first radius
      minRadius: 0.25,         // and never less than this
      palette: 'coloured',
      branchAfter: 10,         // the branches split once an organism's time passes this
      splitEvery: 8,           // after that, a new branch every so many steps (0 = only at entries)
      entryBranches: true,     // each entry of the subject sprouts a branch
      strettoBranches: true,   // stretto entries overlap branches
      maxTips: 4,              // the trunk and at most three branches grow at once
      motif: true,             // the subject places a motif (a ring)
      rotation: 8,             // transposition becomes rotation: degrees for each semitone
      steer: 3,                // each melodic step bends the growth: degrees for each semitone
      curl: 2.5,               // and every step curls it a little, the way its coin fell (a tendril)
      scale: true,             // augmentation becomes scale: long notes, larger steps and spheres
      mirror: false,           // a mirror fugue grows a mirrored structure
      draw: true,              // the drawn-sword start (nukitsuke)
      stillness: true,         // stillness between cuts (ma, zanshin): the tip breathes in a rest
      noto: true,              // the slow resheathing on the final chord (nōtō)
      johakyu: true,           // jo-ha-kyū: slow opening, breaking open, rapid close
      seed: 'fugue',           // 'fugue': the same fugue always grows the same creature; or a number
      steps: 26,               // with no fugue: how many steps
      stepSeconds: 0.35,       // with no fugue: seconds for one step
      lifeform: true,          // the structure is a life-form: it breathes
      creatures: false,        // Mochi and Onigiri dance on the structure
      mischief: true,          // and make mischief on it (when they are there)
      cast: null,              // who rides which voice: { mochi: voice index, onigiri: voice index }
    };
  }

  // ---------------------------------------------------------------- reading the phrases
  const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, twenty: 20, thirty: 30, forty: 40, fifty: 50, dozen: 12, hundred: 100 };
  const NUM = '(\\d+(?:\\.\\d+)?|' + Object.keys(NUMBER_WORDS).join('|') + ')';
  const num = s => (s == null ? null : (isFinite(+s) ? +s : NUMBER_WORDS[s.toLowerCase()]));
  function normalise(s) {
    return s.toLowerCase()
      .replace(/colour?s?\b/g, m => m.replace('color', 'colour')).replace(/\bcolored\b/g, 'coloured')
      .replace(/[“”"‘’`]/g, "'").replace(/[ōŌ]/g, 'o').replace(/[ūŪ]/g, 'u')
      .replace(/\s+/g, ' ').trim();
  }

  // Each production: its name, the patterns that call it, what it does, and what is assumed.
  // A sentence may call several productions; a sentence that calls none is set aside.
  const PRODUCTIONS = [
    { name: 'the structure is a life-form', re: [/life[- ]?form|living structure/],
      act: (p) => { p.lifeform = true; return 'it breathes, and each voice is an organism'; } },
    { name: 'each voice is one organism', re: [/each voice(?: of the fugue)? (?:is|becomes|grows) (?:one|an|its own) organism/, /one organism (?:for|per) (?:each|every) voice/],
      act: (p) => { p.organisms = 'voice'; return 'one organism for each voice of the fugue'; } },
    { name: 'seed N organisms in a sphere', re: [new RegExp('seed(?:s|ed)? ' + NUM + ' (?:organisms?|seeds?|points?)')],
      act: (p, m) => { p.organisms = num(m[1]); return `${p.organisms} organisms (used when no fugue is playing)`; } },
    { name: 'inside a sphere of radius R', re: [new RegExp('(?:in|inside|within) a sphere(?: of radius ' + NUM + ')?')],
      act: (p, m, warn) => { if (m[1]) p.sphere = num(m[1]); else warn(`no radius: ${p.sphere} assumed`); return `seeds at seeded random points inside a sphere of radius ${p.sphere}`; } },
    { name: 'each musical event fires a rule', re: [/(?:each|every) (?:musical )?event fires a rule/],
      act: (p) => { p.step = 'note'; return 'every note of every voice fires the growth rule of its organism'; } },
    { name: 'each note becomes a growth step', re: [/each (note|beat) (?:becomes|is|makes) (?:a|one) growth step/, /one (?:growth )?step (?:per|for each) (note|beat)/],
      act: (p, m) => { p.step = m[1]; return `one growth step for each ${m[1]}`; } },
    { name: 'turns by a seeded coin flip', re: [/coin[- ]?flip|tosses a coin/],
      act: (p) => { p.coin = true; return 'each organism coils left or right by its own seeded coin flip'; } },
    { name: 'keeps its own memory stack', re: [/memory stack|its own stack|keeps? (?:a|its own) memory/],
      act: (p) => { p.stack = true; return 'each organism remembers where its branches start'; } },
    { name: 'lays down a trail of shrinking spheres', re: [/trail of (shrinking )?(?:coloured )?(spheres|balls|cubes|boxes|rings|tori|toruses)/, /chains? of (shrinking )?(?:coloured )?(spheres|balls|cubes|boxes|rings|tori)/],
      act: (p, m, warn) => {
        p.shape = /cube|box/.test(m[2]) ? 'cube' : /ring|tor/.test(m[2]) ? 'torus' : 'sphere';
        if (!m[1]) p.shrink = 0;
        return `a trail of ${p.shrink ? 'shrinking ' : ''}${p.shape === 'torus' ? 'rings' : p.shape + 's'}, from radius ${p.radius}${p.shrink ? `, ${p.shrink} smaller for each unit of time, never below ${p.minRadius}` : ''}`;
      } },
    { name: 'the branches are spheres', re: [/branch(?:es)? (?:are|of|in) (spheres|cubes|rings)/],
      act: (p, m) => { p.branchShape = m[1] === 'cubes' ? 'cube' : m[1] === 'rings' ? 'torus' : 'sphere'; return `branches in ${m[1]}`; } },
    { name: 'shrinking by S, never below M', re: [new RegExp('shrink(?:s|ing)? by ' + NUM), new RegExp('never (?:smaller|less) than ' + NUM)],
      act: (p, m, warn, s) => {
        const a = s.match(new RegExp('shrink(?:s|ing)? by ' + NUM)), b = s.match(new RegExp('never (?:smaller|less) than ' + NUM));
        if (a) p.shrink = num(a[1]); if (b) p.minRadius = num(b[1]);
        return `shrinking by ${p.shrink} for each unit of time, never below ${p.minRadius}`;
      } },
    { name: 'in colours', re: [/\b(orange and green|red and white|black and white|random colours?)\b/],
      act: (p, m) => { p.palette = m[1].replace(/colour$/, 'colours'); return `coloured ${p.palette === 'random colours' ? 'at random' : p.palette}`; } },
    { name: 'the branches split after t > 10', re: [new RegExp('(?:branch(?:es)? split|split into branches|branches? (?:out|sprout)|branching)(?:[^.]*?(?:after|once|when) (?:t|time)? ?(?:>|is over|passes|exceeds|of)? ?' + NUM + ')?'),
        new RegExp('after (?:a while|t ?> ?' + NUM + ')[^.]*branch')],
      act: (p, m, warn, s) => {
        const n = s.match(new RegExp('(?:t ?> ?|time (?:passes|exceeds|is over) )' + NUM));
        if (n) p.branchAfter = num(n[1]); else warn(`no time given: branches split after t > ${p.branchAfter}`);
        return `once an organism's time passes ${p.branchAfter}, it pushes its place on its stack and branches from there`;
      } },
    { name: 'stretto overlaps branches', re: [/stretto[^.]*branch/, /(?:each|every) (?:new )?(?:stretto )?entry sprouts/],
      act: (p) => { p.strettoBranches = true; p.entryBranches = true; return 'each new entry sprouts a branch; stretto entries overlap them'; } },
    { name: 'the subject places a motif', re: [/(?:subject|theme)[^.]*(?:places|lays|sets) (?:down )?a motif/, /\bmotif in space/],
      act: (p) => { p.motif = true; return 'each entry of the subject or answer places a ring at its organism\'s tip'; } },
    { name: 'transposition becomes rotation', re: [new RegExp('transpos\\w*[^.]*rotation(?:[^.]*?' + NUM + ' degrees?)?')],
      act: (p, m, warn) => { if (m[1]) p.rotation = num(m[1]); else warn(`no angle: ${p.rotation}° for each semitone assumed`); return `each entry turns its organism by ${p.rotation}° for each semitone of transposition; each melodic step bends it ${p.steer}° a semitone`; } },
    { name: 'augmentation becomes scale', re: [/augment\w*[^.]*scale/, /long notes? (?:become|make) (?:larger|bigger)/],
      act: (p) => { p.scale = true; return 'a longer note takes a longer step and lays a larger sphere'; } },
    { name: 'a mirror fugue grows a mirrored structure', re: [/mirror(?:ed)? (?:fugue|structure|image)|inversion[^.]*mirror|mirror[^.]*inversion/],
      act: (p) => { p.mirror = true; return 'the structure grows with its mirror image beside it'; } },
    { name: 'the drawn-sword start', re: [/drawn[- ]sword start|nukitsuke|抜き付け|saya[- ]?banare/],
      act: (p) => { p.draw = true; return 'nukitsuke: the first note sweeps out a swift arc from the seed, like the draw'; } },
    { name: 'stillness between cuts', re: [/stillness between cuts|zanshin|残心|\bma\b(?! ?\w*ing)|間/],
      act: (p) => { p.stillness = true; return 'ma, zanshin: in a rest the organism holds still, and its tip breathes'; } },
    { name: 'the slow resheathing on the final chord', re: [/resheath|re-sheath|noto\b|納刀|final chord/],
      act: (p) => { p.noto = true; return 'nōtō: on the final chord the growth slows, turns to rest and settles'; } },
    { name: 'jo-ha-kyu', re: [/jo[- ]?ha[- ]?kyu|序破急|slow opening[^.]*rapid close/],
      act: (p) => { p.johakyu = true; return 'jo-ha-kyū: slow steps in the exposition, broader in the development, rapid in the stretto'; } },
    { name: 'the same fugue always grows the same creature', re: [/same (?:fugue|piece|music) (?:always )?grows the same/, /fully reproducible/],
      act: (p) => { p.seed = 'fugue'; return 'the seed is taken from the fugue itself'; } },
    { name: 'seed number', re: [/\bwith (?:the )?seed (\d+)/, /\bseed (?:is|=) ?(\d+)/],
      act: (p, m) => { p.seed = +m[1]; return `the seed is ${p.seed}`; } },
    { name: 'a new creature each time', re: [/new creature each time|never the same twice|each performance builds a (?:slightly )?different/],
      act: (p) => { p.seed = Date.now() % 1e9; return `a fresh seed: ${p.seed}`; } },
    { name: 'grow for N steps', re: [new RegExp('(?:grows?|growing) (?:for )?' + NUM + ' steps')],
      act: (p, m) => { p.steps = num(m[1]); return `${p.steps} steps (used when no fugue is playing)`; } },
    { name: 'Mochi and Onigiri dance on it', re: [/^(?!.*\bwithout (?:the )?(?:mochi|creatures))(?=.*\b(?:mochi|onigiri)\b)/],
      act: (p, m, warn, s) => {
        p.creatures = true;
        const both = /mochi/.test(s) && /onigiri/.test(s);
        const out = [both ? 'Mochi and Onigiri hop from sphere to sphere on the beat, close behind the growing tips' : `${/mochi/.test(s) ? 'Mochi' : 'Onigiri'} is read as both: Mochi and Onigiri hop on the beat`];
        // "Mochi rides the soprano", "Onigiri on the bass": who rides which voice
        const VOICE = { soprano: 0, top: 0, alto: 1, tenor: 2, bass: -1, bottom: -1, first: 0, second: 1, third: 2, fourth: 3, last: -1 };
        for (const who of ['mochi', 'onigiri']) {
          const v = s.match(new RegExp(who + '\\b[^.;]*?\\b(?:rides?|on|follows?|with)\\s+(?:the\\s+)?(soprano|alto|tenor|bass|top|bottom|first|second|third|fourth|last)\\b'));
          if (v) { p.cast = Object.assign({}, p.cast, { [who]: VOICE[v[1]] }); out.push(`${who === 'mochi' ? 'Mochi' : 'Onigiri'} rides the ${v[1]} voice`); }
        }
        return out.join('; ');
      } },
    { name: 'make mischief', re: [/(?<!without (?:the |any )?)\bmischie(?:f|vous)|\bprank|\bplay(?:s)? tricks/],
      act: (p, m, warn) => {
        if (!p.creatures) warn('mischief needs the creatures: Mochi and Onigiri are switched on too');
        p.creatures = true; p.mischief = true;
        return 'they nap in the rests, steal the gold rings, kick and repaint spheres, and swap places in the stretto';
      } },
  ];

  function splitSentences(text) {
    return String(text)
      .replace(/^\s*structure\s*:/i, '')
      .split(/\n|;|(?<=[.!?])\s+/)
      .map(s => s.replace(/^\s*(?:\d+(?:\.\d+)*[.)]|[-*•])\s*/, '').trim())
      .filter(s => s && !/^#/.test(s));
  }

  function read(text, base) {
    const program = Object.assign(defaults(), base || {});
    const report = [];
    for (const original of splitSentences(text)) {
      const s = normalise(original);
      if (/\?\s*$/.test(original)) { report.push({ text: original, setAside: 'a question' }); continue; }
      if (/\b(?:don'?t|do not|never|no)\b[^.]*\b(?:branch|mirror|coin|motif|grow)\b/.test(s) && !/never (?:smaller|less) than|never repeats|never the same/.test(s)) {
        report.push({ text: original, setAside: 'a negated phrase (to switch a production off, leave it out or say "without")' });
        continue;
      }
      const hits = [];
      for (const pr of PRODUCTIONS) {
        for (const re of pr.re) {
          const m = s.match(re);
          if (!m) continue;
          const warnings = [];
          const effect = pr.act(program, m, w => warnings.push(w), s);
          hits.push({ production: pr.name, effect, warnings });
          break;
        }
      }
      const without = s.match(/\bwithout (?:the )?(motif|mirror|branches|branching|coin|stillness|resheathing|drawn[- ]sword start|jo[- ]?ha[- ]?kyu|mischief|creatures|mochi and onigiri)/);
      if (without) {
        const k = { motif: 'motif', mirror: 'mirror', branches: 'entryBranches', branching: 'entryBranches', coin: 'coin', stillness: 'stillness', resheathing: 'noto', mischief: 'mischief', creatures: 'creatures', 'mochi and onigiri': 'creatures' }[without[1]]
          || (/drawn/.test(without[1]) ? 'draw' : 'johakyu');
        program[k] = false; if (k === 'entryBranches') { program.strettoBranches = false; program.splitEvery = 0; program.branchAfter = Infinity; }
        hits.push({ production: 'without ' + without[1], effect: `${without[1]} switched off`, warnings: [] });
      }
      report.push(hits.length ? { text: original, hits } : { text: original, setAside: 'no structure phrase found' });
    }
    return { program, report, lines: report.length };
  }

  function reportText(report) {
    const out = [];
    report.forEach((r, i) => {
      out.push(`${i + 1}. "${r.text}"`);
      if (r.setAside) { out.push(`   ✗ set aside: ${r.setAside}`); return; }
      for (const h of r.hits) {
        out.push(`   ✓ ${h.production} → ${h.effect}`);
        for (const w of h.warnings) out.push(`      ⚠ ${w}`);
      }
    });
    return out.join('\n');
  }

  // ---------------------------------------------------------------- time: the Composer's tempo and ritardando
  const PRE = 1.6;   // seconds before the first note
  function tempoMap(end, bpm) {
    const segs = [[0, 1], [end - 8, 0.94], [end - 4, 0.86], [end - 2, 0.76], [end - 1, 0.66]].filter(s => s[0] >= 0).sort((a, b) => a[0] - b[0]);
    return b => { let t = 0; for (let i = 0; i < segs.length; i++) { const [s0, f] = segs[i], s1 = i + 1 < segs.length ? segs[i + 1][0] : Infinity; if (b <= s0) break; t += (Math.min(b, s1) - s0) * 60 / (bpm * f); } return PRE + t; };
  }
  function phaseOf(text) {   // jo-ha-kyū from the Composer's section names
    if (/exposition/i.test(text)) return 'jo';
    if (/stretto|final entry|cadence|coda/i.test(text)) return 'kyu';
    return 'ha';
  }
  const PHASE_SPEED = { jo: 0.7, ha: 1.0, kyu: 1.4 };

  // ---------------------------------------------------------------- growing
  function fugueSeed(f) {
    const s = JSON.stringify(f.design && f.design.subject || '') + '|' + Object.values(f.voices || {}).map(v => v.length).join(',');
    return hash(s) % 1e9;
  }

  function grow(program, fugue, opts = {}) {
    const P = Object.assign(defaults(), program || {});
    const bpm = opts.bpm || 96;
    const seed = P.seed === 'fugue' ? (fugue ? fugueSeed(fugue) : 2026) : P.seed;

    // 1. the clock of events: from the fugue, or a plain clock of steps
    let events, sections, total, end, T, finalChord;
    if (fugue) {
      end = fugue.length.beats; T = tempoMap(end, bpm);
      sections = (fugue.plan || []).map(s => ({ t: round(T((s.bar - 1) * 4)), beat: (s.bar - 1) * 4, text: s.section, phase: phaseOf(s.section) }));
      events = [];
      const voices = Object.keys(fugue.voices);
      for (const v of voices) {
        const list = fugue.voices[v].slice().sort((a, b) => a[0] - b[0]);
        let prev = null;
        for (const [b, m, d, role] of list) {
          const lead = role === 'subject' || role === 'answer';
          const entry = lead && !(prev && (prev[3] === role) && prev[0] + prev[2] >= b - 0.01);
          const rest = prev ? b - (prev[0] + prev[2]) : 0;
          events.push({ v, b, m, d, role, entry, rest, prevM: prev ? prev[1] : null, prevEnd: prev ? prev[0] + prev[2] : null });
          prev = [b, m, d, role];
        }
      }
      if (P.step === 'beat') {   // one step per beat in each voice: the note sounding on that beat
        const byBeat = [];
        for (const v of voices) {
          const ev = events.filter(e => e.v === v); let k = 0;
          for (let b = 0; b < end; b++) {
            while (k + 1 < ev.length && ev[k + 1].b <= b + 1e-6) k++;
            const e = ev[k]; if (!e || e.b > b + 1e-6 || e.b + e.d <= b) continue;
            byBeat.push(Object.assign({}, e, { b, d: 1, entry: e.entry && Math.abs(e.b - b) < 1e-6 }));
          }
        }
        events = byBeat;
      }
      events.forEach(e => { e.t = T(e.b); e.t1 = T(e.b + e.d); });
      events.sort((a, b) => a.t - b.t || a.v.localeCompare(b.v));
      finalChord = T(end - 4);
      total = T(end) + 3.2;
    } else {
      const n = typeof P.organisms === 'number' ? P.organisms : 5;
      events = []; sections = [];
      for (let k = 0; k < P.steps; k++) for (let o = 0; o < n; o++) {
        const t = PRE + k * P.stepSeconds;
        events.push({ v: 'seed ' + (o + 1), b: k, m: 60, d: 1, role: k < 3 ? 'subject' : 'free', entry: k === 0, rest: 0, prevM: 60, t, t1: t + P.stepSeconds });
      }
      end = P.steps; finalChord = PRE + Math.max(0, P.steps - 3) * P.stepSeconds; total = PRE + P.steps * P.stepSeconds + 3.2;
      T = b => PRE + b * P.stepSeconds;
    }
    const phaseAt = t => { let ph = 'ha'; for (const s of sections) if (s.t <= t + 1e-6) ph = s.phase; return ph; };
    const inStretto = t => { let st = false; for (const s of sections) if (s.t <= t + 1e-6) st = /stretto/i.test(s.text); return st; };

    // 2. the organisms: one for each voice, seeded inside the sphere
    const voices = [...new Set(events.map(e => e.v))];
    const pal = PALETTES[P.palette] || PALETTES.coloured;
    const subjectFirst = fugue && fugue.design && fugue.design.subject ? fugue.design.subject[0][0] : null;
    const organisms = voices.map((v, i) => {
      const r = rng(seed, 'seed|' + v);
      const p0 = pointInSphere(r, P.sphere);
      let dir = len(p0) > 0.5 ? unit(p0) : unit([r() - 0.5, r() - 0.5, r() - 0.5]);
      const { u, w } = frameFor(dir);
      const colour = pal.trunks ? pal.trunks[i % pal.trunks.length] : pal.choose ? null : hsl(360 * r(), 0.65, 0.55);
      const branchColour = pal.branches ? pal.branches[i % pal.branches.length] : colour ? lighten(colour, 0.35) : null;
      const sign = P.coin ? coin(seed, v) : 1;
      return {
        id: i, voice: v, seed: rp(p0), sign, colour, branchColour,
        rnd: rng(seed, 'grow|' + v),
        tips: [{ id: 0, depth: 0, c: p0.slice(), dir, u, w, phase: 0, t: 0, s: sign, born: 0 }],
        stack: [], nextBranch: 1, steps: 0, pushed: false, lastSplit: 0,
      };
    });
    const byVoice = Object.fromEntries(organisms.map(o => [o.voice, o]));

    const spheres = [], motifs = [], rests = [], branches = [];
    let draw = null;

    function colourFor(o, tip) {
      if (pal.choose) return pal.choose[(o.rnd() * pal.choose.length) | 0];
      if (pal.random) return hsl(360 * o.rnd(), 0.7, 0.55);
      return tip.depth ? o.branchColour : o.colour;
    }
    function advance(o, tip, e, dt, steerDeg) {
      if (steerDeg) {   // the melody bends the growth: up for a rising step, down for a falling one
        const ang = steerDeg * Math.PI / 180;
        tip.dir = unit(rotate(tip.dir, tip.u, ang)); tip.w = unit(rotate(tip.w, tip.u, ang));
      }
      if (P.curl) {     // the tendril curls the way its coin fell, and the curl itself slowly twists
        const c = tip.s * P.curl * Math.PI / 180, tw = 0.09 * tip.s;
        tip.dir = unit(rotate(tip.dir, tip.w, c)); tip.u = unit(rotate(tip.u, tip.w, c));
        tip.u = unit(rotate(tip.u, tip.dir, tw)); tip.w = unit(cross(tip.dir, tip.u));
      }
      const speed = 0.32;
      tip.c = add(tip.c, mul(tip.dir, dt * speed));
      tip.phase += tip.s * dt / 2;                                  // Dara's s·Sin[t/2], s·Cos[t/2]
      tip.t += dt;
      const amp = tip.depth ? 1.6 : 1.0;
      const p = add(tip.c, add(mul(tip.u, amp * Math.sin(tip.phase)), mul(tip.w, amp * Math.cos(tip.phase))));
      let r = Math.min(2, Math.max(P.minRadius, P.radius - P.shrink * tip.t));
      if (tip.depth) r *= 0.8;
      if (P.scale) r *= Math.min(1.5, 0.8 + 0.2 * Math.sqrt(e.d));
      if (e.role === 'subject' || e.role === 'answer') r *= 1.12;
      r = Math.max(P.minRadius * (tip.depth ? 0.8 : 1), r);       // Dara's myMin: never smaller than the floor
      const shape = tip.depth && P.branchShape ? P.branchShape : P.shape;
      spheres.push({ t: round(e.t), t1: round(e.t1), o: o.id, b: tip.id, p: rp(p), r: round(r), c: colourFor(o, tip), shape, role: e.role, depth: tip.depth });
      tip.last = p;
      return p;
    }
    function sprout(o, e, why) {
      if (!o.stack.length) return;
      const from = o.stack[o.stack.length - 1];
      const turn = (o.rnd() < 0.5 ? -1 : 1) * (35 + 30 * o.rnd()) * Math.PI / 180;
      const axis = o.rnd() < 0.5 ? from.u : from.w;
      const dir = unit(rotate(from.dir, axis, turn));
      const fr = frameFor(dir);
      const tip = { id: o.nextBranch++, depth: 1, c: from.c.slice(), dir, u: fr.u, w: fr.w, phase: from.phase, t: from.t, s: -from.s, born: e.t };
      o.tips.push(tip);
      if (o.tips.length > P.maxTips) o.tips.splice(1, 1);         // the oldest branch rests; the trunk always grows
      branches.push({ t: round(e.t), o: o.id, b: tip.id, from: rp(from.p), why });
      o.stack.push({ c: o.tips[0].c.slice(), dir: o.tips[0].dir.slice(), u: o.tips[0].u.slice(), w: o.tips[0].w.slice(), phase: o.tips[0].phase, t: o.tips[0].t, s: o.tips[0].s, p: o.tips[0].last || o.tips[0].c });
      if (o.stack.length > 8) o.stack.shift();
    }

    let first = true;
    for (const e of events) {
      const o = byVoice[e.v], trunk = o.tips[0];
      const phase = P.johakyu ? phaseAt(e.t) : 'ha';
      let dt = 0.9 * PHASE_SPEED[phase];
      if (P.scale) dt *= Math.min(2, Math.max(0.5, Math.sqrt(e.d)));

      // stillness between cuts: a rest in this voice
      if (P.stillness && fugue && e.prevEnd != null && e.rest >= 0.99) rests.push({ o: o.id, t0: round(T(e.prevEnd)), t1: round(e.t), p: rp(trunk.last || trunk.c) });

      // an entry: transposition becomes rotation; the subject places a motif; a branch may sprout
      if (e.entry) {
        if (subjectFirst != null && P.rotation) {
          const semis = e.m - subjectFirst, ang = semis * P.rotation * Math.PI / 180;
          for (const tip of o.tips) { tip.dir = unit(rotate(tip.dir, tip.w, ang)); tip.u = unit(rotate(tip.u, tip.w, ang)); }
        }
        if (o.pushed && P.entryBranches) sprout(o, e, inStretto(e.t) && P.strettoBranches ? 'stretto entry' : 'entry');
      }

      // each note becomes a growth step, for the trunk and every growing branch
      const steer = P.steer && e.prevM != null && fugue ? Math.max(-12, Math.min(12, e.m - e.prevM)) * P.steer : 0;
      let pTrunk = null;
      if (first && P.draw) {   // the drawn-sword start: one swift arc from the seed
        const arc = [];
        for (let k = 0; k < 7; k++) arc.push(rp(advance(o, trunk, Object.assign({}, e, { t: e.t + k * 0.03 }), dt * 0.55, 0)));
        draw = { t: round(e.t), o: o.id, arc };
        pTrunk = trunk.last; first = false;
      } else {
        pTrunk = advance(o, trunk, e, dt, steer);
        first = false;
      }
      for (const tip of o.tips.slice(1)) advance(o, tip, e, dt, -steer);
      o.steps++;

      if (e.entry && P.motif && (e.role === 'subject' || e.role === 'answer')) {
        motifs.push({ t: round(e.t), o: o.id, p: rp(pTrunk), n: rp(trunk.dir), r: round(1.8 * Math.max(P.minRadius, P.radius - P.shrink * trunk.t) + 0.6), role: e.role });
      }

      // the branches split after t > branchAfter: push the place on the stack, then sprout
      if (P.stack && !o.pushed && trunk.t > P.branchAfter) {
        o.pushed = true;
        o.stack.push({ c: trunk.c.slice(), dir: trunk.dir.slice(), u: trunk.u.slice(), w: trunk.w.slice(), phase: trunk.phase, t: trunk.t, s: trunk.s, p: pTrunk });
        sprout(o, e, 'the branches split'); o.lastSplit = o.steps;
      } else if (o.pushed && P.splitEvery && o.steps - o.lastSplit >= P.splitEvery) {
        sprout(o, e, 'the branches split'); o.lastSplit = o.steps;
      }
    }

    // 5. Mochi and Onigiri dance on the structure, and make mischief on it.
    //    Each rides one voice, a few spheres behind its growing tip, and hops on the beat. Every choice
    //    is seeded, so the same script and fugue always give the same dance. Plain data out: a path of
    //    hops for each creature, and its mischief as timed events the page (or Pyon) can play.
    function choreograph() {
      const n = organisms.length; if (!n || !spheres.length) return null;
      const beats = [];
      for (let b = 0; b < end; b++) beats.push(round(T(b)));
      // the cast counts voices in the fugue's own order (soprano first), not in the order they enter
      const order = fugue ? Object.keys(fugue.voices).map(v => organisms.findIndex(o => o.voice === v)).filter(i => i >= 0) : organisms.map(o => o.id);
      const castOf = (who, dflt) => { let c = P.cast && P.cast[who]; if (c == null) c = dflt; return order[Math.max(0, Math.min(order.length - 1, c < 0 ? order.length + c : c))]; };
      const CAST = [
        { id: 'mochi', name: 'Mochi', colour: '#ffb3c1', o: castOf('mochi', 0) },
        // Onigiri rides the voice that enters first, the oldest branch of the life-form, which was otherwise left alone (Dara, 7 December)
        { id: 'onigiri', name: 'Onigiri', colour: '#f39a3d', o: P.cast && P.cast.onigiri != null ? castOf('onigiri', -1) : 0 },
      ];
      if (CAST[0].o === CAST[1].o && n > 1 && !(P.cast && P.cast.mochi != null && P.cast.onigiri != null)) CAST[1].o = CAST[0].o === order[n - 1] ? order[0] : order[n - 1];
      const LAG = { mochi: 2, onigiri: 6 };            // how many spheres behind the tip each stands (so they never share one)
      const trunkOf = spheres.map((s, i) => i);
      const trunks = organisms.map(o => trunkOf.filter(i => spheres[i].o === o.id && spheres[i].depth === 0));
      const trunkIndex = {}; trunks.forEach(tr => tr.forEach((i, k) => { trunkIndex[i] = k; }));
      const grownBy = (o, t) => { const tr = trunks[o]; let k = 0; while (k < tr.length && spheres[tr[k]].t <= t) k++; return k; };
      const firstT = trunks.map(tr => tr.length ? spheres[tr[0]].t : Infinity);
      const earliest = firstT.indexOf(Math.min(...firstT));
      const perchAt = (o, t, lag = LAG.mochi) => {                     // the sphere a creature riding organism o stands on at time t
        const tr = trunks[o]; let lo = 0, hi = tr.length;
        while (lo < hi) { const m = (lo + hi) >> 1; if (spheres[tr[m]].t <= t) lo = m + 1; else hi = m; }
        return lo - 1 - lag >= 0 ? tr[lo - 1 - lag] : null;   // until enough has grown, it waits
      };
      const top = i => { const s = spheres[i]; return rp([s.p[0], s.p[1], s.p[2] + s.r]); };
      const notoT = P.noto ? finalChord : Infinity;
      const strettoT = (sections.find(s => /stretto/i.test(s.text)) || {}).t;
      const out = [];
      const mis = [];                                 // mischief, shared so that the two never clash
      const busy = (c, t0, t1) => mis.some(e => e.who === c && e.t0 < t1 + 0.5 && t0 < e.t1 + 0.5);
      const r = rng(seed, 'mochi and onigiri');

      // the mischief, planned first; the hops then go round it
      if (P.mischief) {
        // swap: on the stretto, the two leap across and ride each other's voice
        if (strettoT != null && n > 1 && strettoT < notoT - 2) mis.push({ kind: 'swap', who: 'both', t0: strettoT, t1: round(strettoT + 0.9) });
        for (const c of CAST) {
          const gap = c.id === 'mochi' ? 5.5 : 6.5;
          const ridingAt = t => (mis.some(e => e.kind === 'swap' && t >= e.t0) ? CAST.find(x => x !== c).o : c.o);
          // nap: in a long rest of the voice it rides, it curls up and sleeps
          const dozes = rests.map(rs => ({ o: rs.o, t0: rs.t0, t1: rs.t1 }));
          for (const e of events) if (e.t1 - e.t > 2.2 && byVoice[e.v]) dozes.push({ o: byVoice[e.v].id, t0: round(e.t + 0.3), t1: round(e.t1) });
          dozes.sort((x, y) => x.t0 - y.t0);
          for (const rs of dozes) {
            if (rs.t1 - rs.t0 < 1.2 || rs.t1 > notoT || rs.o !== ridingAt(rs.t0) || busy(c.id, rs.t0, rs.t1)) continue;
            mis.push({ kind: 'nap', who: c.id, t0: rs.t0, t1: rs.t1 });
          }
          // ring: it steals the gold ring the subject has just placed, and wears it as a hoop for a while
          motifs.forEach((mo, k) => {
            const t0 = round(mo.t + 0.7), t1 = round(t0 + 3.6);
            if (mo.o !== ridingAt(mo.t) || k === 0 || t1 > notoT || mis.some(e => e.who === c.id && e.kind === 'ring' && Math.abs(e.t0 - t0) < gap) || busy(c.id, t0, t1) || mis.some(e => e.kind === 'ring' && e.motif === k) || r() < 0.3) return;
            mis.push({ kind: 'ring', who: c.id, t0, t1, motif: k });
          });
          // kick: it leaps onto a sphere nearby (another voice's, or a branch of its own), kicks it (it wobbles), and repaints it in its own colour
          for (let t = (firstT[c.o] < Infinity ? firstT[c.o] : firstT[earliest]) + 3; t < notoT - 2; t += 1.5) {
            if (mis.some(e => e.who === c.id && e.kind !== 'nap' && Math.abs(e.t0 - t) < gap) || r() < 0.35) continue;
            const here = perchAt(ridingAt(t), t, LAG[c.id]); if (here == null) continue;
            const p = spheres[here].p;
            let best = null, bd = Infinity;
            for (let i = 0; i < spheres.length; i++) {
              const s = spheres[i]; if (s.t > t - 0.5 || (s.o === spheres[here].o && !s.depth)) continue;
              if (!s.depth && trunkIndex[i] >= grownBy(s.o, t + 1.7) - 12) continue;   // never the spheres near a tip, where the other may stand
              const d = len(sub(s.p, p)), score = d + 3 * r(); if (d > 2 && d < 14 && score < bd) { bd = score; best = i; }
            }
            if (best == null) continue;
            const t0 = round(t), t1 = round(t + 1.6);
            if (busy(c.id, t0, t1)) continue;
            mis.push({ kind: 'kick', who: c.id, t0, t1, sphere: best, hit: round(t0 + 0.55), colour: c.colour });
          }
        }
      }
      if (P.noto && notoT < total) mis.push({ kind: 'bow', who: 'both', t0: round(notoT), t1: round(total) });
      mis.sort((a, b) => a.t0 - b.t0);

      for (const c of CAST) {
        const mine = mis.filter(e => e.who === c.id || e.who === 'both');
        const path = [];                              // { t, p, dur, h, sphere }: a hop that lands at t + dur
        let o = c.o, cur = null;
        const swap = mine.find(e => e.kind === 'swap');
        const appear = Math.min(firstT[o] < Infinity ? firstT[o] : Infinity, firstT[earliest]);
        const hopTo = (t, i, dur, h) => { path.push({ t: round(t), p: top(i), dur: round(dur), h: round(h), sphere: i }); cur = i; };
        for (let k = 0; k < beats.length; k++) {
          const t = beats[k], dtb = k + 1 < beats.length ? beats[k + 1] - t : 0.6;
          if (t < appear - 1e-6) continue;
          if (t >= notoT) break;                      // nōtō: they stop and bow
          const ev = mine.find(e => t >= e.t0 - 1e-6 && t < e.t1);
          if (ev && ev.kind === 'nap') continue;      // asleep: no hopping
          if (ev && ev.kind === 'kick') { if (cur !== ev.sphere) hopTo(ev.t0, ev.sphere, 0.5, 2.2); continue; }
          if (swap && t >= swap.t0 && o === c.o) { o = CAST.find(x => x !== c).o; const i = perchAt(o, t, LAG[c.id]); if (i != null) { hopTo(swap.t0, i, 0.85, 4.5); continue; } }
          const rideO = firstT[o] <= t ? o : earliest; // before its own voice enters, it hitches a ride on the first
          const i = perchAt(rideO, t, LAG[c.id]);
          if (i == null || i === cur) continue;
          const d = cur == null ? 0 : len(sub(spheres[i].p, spheres[cur].p));
          hopTo(t, i, Math.min(0.42, Math.max(0.18, dtb * 0.8)), Math.min(2.4, 0.6 + 0.25 * d));
        }
        out.push({ id: c.id, name: c.name, colour: c.colour, voice: organisms[c.o].voice, appear: path.length ? path[0].t : null, path, events: mine });
      }
      return { beats, cast: out, events: mis, lag: LAG };
    }
    const dance = P.creatures ? choreograph() : null;

    const notes = fugue ? events.map(e => ({ v: e.v, m: e.m, t: round(e.t), t1: round(e.t1), role: e.role })) : [];
    // the extent, for the camera
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const s of spheres) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], s.p[k] - s.r); hi[k] = Math.max(hi[k], s.p[k] + s.r); }
    const centre = spheres.length ? mul(add(lo, hi), 0.5) : [0, 0, 0];
    let rad = 1; for (const s of spheres) rad = Math.max(rad, len(sub(s.p, centre)) + s.r);

    return {
      kind: 'ff-structure growth', version: VERSION, rights: '© Computational Classnotes · CC BY-NC-SA 4.0',
      program: P, seed, bpm, duration: round(total), finalChord: round(finalChord), extent: round(rad), centre: rp(centre),
      title: fugue ? (fugue.design && fugue.design.key ? `Fugue in ${fugue.design.key}` : 'Fugue') : 'Seeds without a fugue',
      sections, draw, noto: P.noto ? { t0: round(finalChord), t1: round(total - 0.4) } : null,
      organisms: organisms.map(o => ({ id: o.id, voice: o.voice, seed: o.seed, sign: o.sign, colour: o.colour || '#cccccc', branchColour: o.branchColour || '#cccccc' })),
      spheres, motifs, rests, branches, notes, creatures: dance,
      counts: { spheres: spheres.length, motifs: motifs.length, branches: branches.length, rests: rests.length, hops: dance ? dance.cast.reduce((k, c) => k + c.path.length, 0) : 0, mischief: dance ? dance.events.filter(e => e.kind !== 'bow').length : 0 },
    };
  }

  return { read, grow, reportText, defaults, PRODUCTIONS, PALETTES, hash, rng, VERSION };
})();
if (typeof module !== 'undefined') module.exports = FFStructure;
if (typeof window !== 'undefined') window.FFStructure = FFStructure;
