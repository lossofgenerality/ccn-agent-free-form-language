// © Computational Classnotes · CC BY-NC-SA 4.0
// Checks for the structure phrases and the growth engine.  Run:  node structure/tests/structure.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const FF = require('../ff-structure.js');

const dir = path.join(__dirname, '..');
const fugue = name => JSON.parse(fs.readFileSync(path.join(dir, 'fugues', name + '.json'), 'utf8'));
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('✓', name); };

const LIFE = `Each voice of the fugue is one organism, seeded at its own point inside a sphere of radius 10.
Each organism keeps its own memory stack and turns left or right by a seeded coin flip.
It lays down a trail of shrinking coloured spheres; each note becomes a growth step.
After a while (t > 10), the branches split; each new stretto entry sprouts a new branch.
The subject places a motif.
Transposition becomes rotation, by 8 degrees per semitone.
Augmentation becomes scale.`;

check('every line of the life-form script is read, none set aside', () => {
  const r = FF.read(LIFE);
  assert.strictEqual(r.report.filter(x => x.setAside).length, 0, FF.reportText(r.report));
  assert.strictEqual(r.program.organisms, 'voice');
  assert.strictEqual(r.program.sphere, 10);
  assert.strictEqual(r.program.branchAfter, 10);
  assert.strictEqual(r.program.rotation, 8);
  assert.strictEqual(r.program.shape, 'sphere');
});

check("Dara's standing phrases and their Japanese names are read", () => {
  for (const s of ['the drawn-sword start', 'nukitsuke', '抜き付け', 'stillness between cuts', 'zanshin', 'the slow resheathing on the final chord', 'nōtō', '納刀', 'jo-ha-kyū', '序破急']) {
    const r = FF.read(s);
    assert.ok(!r.report[0].setAside, s + ' was set aside');
  }
});

check('numbers in words and figures, and a seed', () => {
  const r = FF.read('Seed five organisms inside a sphere of radius 12. Grow for 30 steps, with seed 7. It lays down a trail of shrinking cubes, shrinking by 0.05, never smaller than 0.2.');
  assert.strictEqual(r.program.organisms, 5);
  assert.strictEqual(r.program.sphere, 12);
  assert.strictEqual(r.program.steps, 30);
  assert.strictEqual(r.program.seed, 7);
  assert.strictEqual(r.program.shape, 'cube');
  assert.strictEqual(r.program.shrink, 0.05);
  assert.strictEqual(r.program.minRadius, 0.2);
});

check('questions and unrelated sentences are set aside; "without" switches a production off', () => {
  const r = FF.read('Shall we grow a tree? The weather is fine. Without the motif.');
  assert.strictEqual(r.report[0].setAside, 'a question');
  assert.ok(r.report[1].setAside);
  assert.strictEqual(r.program.motif, false);
});

check('the same fugue always grows the same creature', () => {
  const p = FF.read(LIFE).program, f = fugue('fugue-D-minor-4v');
  assert.strictEqual(JSON.stringify(FF.grow(p, f)), JSON.stringify(FF.grow(p, f)));
  const other = FF.grow(p, fugue('fugue-C-major'));
  assert.notStrictEqual(FF.grow(p, f).seed, other.seed);
});

check('each note becomes a growth step: one trunk sphere for every note', () => {
  const f = fugue('fugue-D-minor-4v'), g = FF.grow(FF.read(LIFE).program, f);
  const notes = Object.values(f.voices).reduce((n, v) => n + v.length, 0);
  assert.strictEqual(g.notes.length, notes);
  assert.strictEqual(g.spheres.filter(s => s.depth === 0).length, notes + 6);   // the drawn-sword arc adds 6
  assert.strictEqual(g.organisms.length, 4);
});

check('branches split only after t > 10, and the spheres never shrink below the floor', () => {
  const g = FF.grow(FF.read(LIFE).program, fugue('fugue-D-minor-4v'));
  assert.ok(g.branches.length > 0);
  for (const s of g.spheres) assert.ok(s.r >= 0.25 * 0.8 - 1e-9, 'radius ' + s.r);
  const firstBranch = Math.min(...g.branches.map(b => b.t));
  const firstSphere = Math.min(...g.spheres.map(s => s.t));
  assert.ok(firstBranch > firstSphere + 3);
});

check('the subject places a motif at each entry of the subject or answer', () => {
  const f = fugue('fugue-D-minor-4v'), g = FF.grow(FF.read(LIFE).program, f);
  assert.ok(g.motifs.length >= 8, 'motifs ' + g.motifs.length);
  assert.ok(g.motifs.every(m => m.role === 'subject' || m.role === 'answer'));
});

check('growth is in time order, and the final chord is marked for nōtō', () => {
  const g = FF.grow(FF.read(LIFE + '\nThe slow resheathing on the final chord.').program, fugue('fugue-C-major'));
  for (let i = 1; i < g.spheres.length; i++) assert.ok(g.spheres[i].t >= g.spheres[i - 1].t - 1e-9);
  assert.ok(g.noto && g.noto.t0 < g.noto.t1 && g.noto.t1 <= g.duration);
});

check("with no fugue: Dara's five seeds on a plain clock of steps", () => {
  const g = FF.grow(FF.read('Seed five organisms inside a sphere of radius 10. Grow for 26 steps. In orange and green.').program);
  assert.strictEqual(g.organisms.length, 5);
  assert.strictEqual(g.spheres.filter(s => s.depth === 0).length, 5 * 26 + 6);
  assert.ok(g.spheres.some(s => s.depth === 1 && s.c === '#3cb44b'));
  for (const o of g.organisms) assert.ok(Math.hypot(...o.seed) <= 10);
});

check('every example script in the page reads cleanly', () => {
  const src = fs.readFileSync(path.join(dir, 'structure-page.js'), 'utf8');
  const block = src.slice(src.indexOf('const PRESETS'), src.indexOf('for (const k of Object.keys(PRESETS))'));
  const scripts = [...block.matchAll(/`([^`]*)`/g)].map(m => m[1]);
  assert.ok(scripts.length >= 4);
  for (const s of scripts) { const r = FF.read(s); assert.strictEqual(r.report.filter(x => x.setAside).length, 0, FF.reportText(r.report)); }
});

const PLAY = LIFE + '\nMochi and Onigiri dance on it and make mischief.';

check('Mochi and Onigiri: the phrases switch them on, cast them and switch them off', () => {
  assert.strictEqual(FF.read(LIFE).program.creatures, false);
  const r = FF.read(PLAY);
  assert.ok(r.program.creatures && r.program.mischief);
  assert.ok(!r.report.some(x => x.hits && x.hits.some(h => h.warnings.length)), FF.reportText(r.report));
  const c = FF.read('Mochi rides the alto and Onigiri rides the tenor.').program;
  assert.deepStrictEqual(c.cast, { mochi: 1, onigiri: 2 });
  assert.strictEqual(FF.read(PLAY + '\nWithout mischief.').program.mischief, false);
  assert.strictEqual(FF.read(PLAY + '\nWithout Mochi and Onigiri.').program.creatures, false);
  assert.strictEqual(FF.grow(FF.read(LIFE).program, fugue('fugue-C-major')).creatures, null);
});

check('the dance: the same fugue always gives the same dance; Mochi on the soprano, Onigiri on the voice that enters first', () => {
  const p = FF.read(PLAY).program, f = fugue('fugue-D-minor-4v');
  const a = FF.grow(p, f), b = FF.grow(p, f);
  assert.strictEqual(JSON.stringify(a.creatures), JSON.stringify(b.creatures));
  const [m, o] = a.creatures.cast;
  assert.strictEqual(m.name + m.voice, 'MochiSoprano');
  assert.strictEqual(o.name + o.voice, 'OnigiriAlto');   // the D minor fugue's subject enters in the alto
});

check('the dance: hops land on spheres already grown, in time order, never both on one sphere at once', () => {
  for (const name of ['fugue-D-minor-4v', 'fugue-C-major', 'fugue-from-3-notes']) {
    const g = FF.grow(FF.read(PLAY).program, fugue(name)), D = g.creatures;
    for (const c of D.cast) {
      assert.ok(c.path.length > 20, name + ' ' + c.name + ' hardly dances');
      c.path.forEach((h, i) => {
        const s = g.spheres[h.sphere];
        assert.ok(s.t <= h.t + 1e-9, `${name}: ${c.name} lands on a sphere before it grows`);
        assert.deepStrictEqual(h.p, [s.p[0], s.p[1], +(s.p[2] + s.r).toFixed(3)].map(x => Math.round(x * 1000) / 1000));
        if (i) assert.ok(h.t >= c.path[i - 1].t - 1e-9, `${name}: ${c.name}'s hops out of order`);
        assert.ok(h.t + h.dur <= g.duration);
      });
    }
    const at = (c, t) => { let k = -1; for (let i = 0; i < c.path.length; i++) if (c.path[i].t <= t) k = i; return k < 0 ? null : c.path[k].sphere; };
    for (let t = 2; t < g.duration; t += 0.25) { const x = at(D.cast[0], t), y = at(D.cast[1], t); assert.ok(x == null || x !== y, `${name}: both on sphere ${x} at ${t}`); }
  }
});

check('the mischief: kicks, rings, naps, the stretto swap and the bow, all inside the piece', () => {
  const g = FF.grow(FF.read(PLAY).program, fugue('fugue-D-minor-4v')), E = g.creatures.events;
  const kinds = new Set(E.map(e => e.kind));
  for (const k of ['kick', 'nap', 'swap', 'bow']) assert.ok(kinds.has(k), 'no ' + k);
  for (const e of E) {
    assert.ok(e.t0 < e.t1 && e.t1 <= g.duration + 1e-9, JSON.stringify(e));
    if (e.kind === 'kick') assert.ok(g.spheres[e.sphere].t <= e.t0, 'a kick at a sphere not yet grown');
    if (e.kind === 'ring') assert.ok(g.motifs[e.motif].t <= e.t0);
  }
  const swap = E.find(e => e.kind === 'swap');
  assert.ok(/stretto/i.test(g.sections.find(s => Math.abs(s.t - swap.t0) < 1e-6).text));
  assert.ok(FF.grow(FF.read(PLAY + '\nWithout mischief.').program, fugue('fugue-D-minor-4v')).creatures.events.every(e => e.kind === 'bow'));
  const g3 = FF.grow(FF.read(PLAY).program, fugue('fugue-C-major'));
  assert.ok(g3.creatures.events.some(e => e.kind === 'ring'));
});

check('the dance with no fugue: they hop on the plain clock of steps', () => {
  const g = FF.grow(FF.read("Seed five organisms inside a sphere of radius 10. Grow for 26 steps. Mochi and Onigiri dance on it.").program);
  assert.ok(g.creatures.cast.every(c => c.path.length > 10));
});

console.log(`\n${passed} checks passed`);
