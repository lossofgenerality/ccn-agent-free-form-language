// © Computational Classnotes · CC BY-NC-SA 4.0
// The page: reads the phrases, grows the structure from a fugue, and plays both together.
// Dara O Shayda and Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadCast, Cast } from './structure-creatures.js';

const APP_BUILD = '2026.12.05-1900';
const FF = window.FFStructure;
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
if (CAPTURE) document.body.classList.add('capture');
$('build').textContent = APP_BUILD;
// The Fugue Composer gives the instruments, and composes a fugue from your own subject.
const COMPOSER = (params.get('composer') || 'https://lossofgenerality.github.io/ccn-fugue-composer/').replace(/\/?$/, '/');

// ------------------------------------------------------------------ example scripts
const PRESETS = {
  'The life-form (5 December)': `Each voice of the fugue is one organism, seeded at its own point inside a sphere of radius 10.
Each organism keeps its own memory stack and turns left or right by a seeded coin flip.
It lays down a trail of shrinking coloured spheres; each note becomes a growth step.
After a while (t > 10), the branches split; each new stretto entry sprouts a new branch.
The subject places a motif.
Transposition becomes rotation, by 8 degrees per semitone.
Augmentation becomes scale.
Mochi and Onigiri dance on it and make mischief.
The same fugue always grows the same creature.`,
  'Mochi and Onigiri at play': `Each voice is one organism, inside a sphere of radius 9.
It lays down a trail of shrinking spheres; each note becomes a growth step.
It turns by a seeded coin flip; after t > 10 the branches split; stretto overlaps branches.
The subject places a motif.
Mochi rides the soprano and Onigiri rides the bass.
They make mischief.
Stillness between cuts.
The slow resheathing on the final chord.`,
  'A sword kata: jo-ha-kyū': `The structure is a life-form.
Each voice is one organism, inside a sphere of radius 8.
Each note becomes a growth step, and it lays down a trail of shrinking spheres in red and white.
It turns by a seeded coin flip; after t > 12 the branches split.
The drawn-sword start.
Stillness between cuts.
The slow resheathing on the final chord.
Jo-ha-kyū.`,
  'Fugue as a rule grammar': `Each musical event fires a rule.
The subject places a motif in space.
Transposition becomes rotation, by 15 degrees per semitone.
Augmentation becomes scale.
Stretto overlaps branches.
A mirror fugue grows a mirrored structure.`,
  "Dara's notebook: five seeds": `Seed five organisms inside a sphere of radius 10.
Each keeps its own memory stack and turns by a seeded coin flip.
It lays down a trail of shrinking cubes; the branches are spheres; in orange and green.
After t > 10 the branches split.
Grow for 26 steps, with seed 5.`,
};
for (const k of Object.keys(PRESETS)) $('preset').add(new Option(k, k));
$('phrases').value = PRESETS['The life-form (5 December)'];

// ------------------------------------------------------------------ the scene
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, preserveDrawingBuffer: CAPTURE });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f17);
scene.fog = new THREE.FogExp2(0x0b0f17, 0.006);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2000);
camera.position.set(0, 18, 60);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x1a1420, 1.1); scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff1dc, 2.2); key.position.set(30, 50, 40); scene.add(key);
const rim = new THREE.DirectionalLight(0x5fd8ff, 0.9); rim.position.set(-40, 10, -30); scene.add(rim);
// the faint sphere the seeds lie in (Dara's sp = Sphere[{0,0,0}, 10])
const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: 0x2ff0de, wireframe: true, transparent: true, opacity: 0.05 }));

const world = new THREE.Group(); world.rotation.x = -Math.PI / 2; scene.add(world);   // the engine is z-up
let creature = null, mirror = null, G = null, F = null;
const GEO = { sphere: new THREE.SphereGeometry(1, 18, 12), cube: new THREE.BoxGeometry(1, 1, 1), torus: new THREE.TorusGeometry(0.9, 0.32, 10, 24) };
let cast = null;   // Mochi and Onigiri, loaded once when a script first asks for them
let parts = [];        // { mesh, list } for each shape: instances ordered by time
let tipMarks = [], motifMeshes = [], restHalos = [], drawLine = null;

function disposeCreature() {
  if (cast) cast.release();
  for (const g of [creature, mirror]) if (g) { world.remove(g); g.traverse(o => { if (o.material) o.material.dispose?.(); if (o.geometry && !Object.values(GEO).includes(o.geometry)) o.geometry.dispose?.(); }); }
  creature = mirror = null; parts = []; tipMarks = []; motifMeshes = []; restHalos = []; drawLine = null;
}

function build(g) {
  disposeCreature();
  creature = new THREE.Group(); world.add(creature);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  for (const shape of ['sphere', 'cube', 'torus']) {
    const list = g.spheres.filter(s => s.shape === shape);
    if (!list.length) continue;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.12, emissive: 0x000000 });
    const mesh = new THREE.InstancedMesh(GEO[shape], mat, list.length);
    list.forEach((s, i) => {
      dummy.position.set(...s.p); dummy.scale.setScalar(s.r); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(s.c));
    });
    mesh.count = 0; mesh.frustumCulled = false;
    creature.add(mesh); parts.push({ mesh, list, shown: 0 });
  }
  // the head of each organism: a small light at its growing tip
  for (const o of g.organisms) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    m.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10), new THREE.MeshBasicMaterial({ color: o.colour, transparent: true, opacity: 0.25, depthWrite: false })));
    m.visible = false; creature.add(m);
    tipMarks.push({ m, trunk: g.spheres.filter(s => s.o === o.id && s.depth === 0) });
  }
  // the subject places a motif: a ring at the tip, facing the way the organism grows
  for (const mo of g.motifs) {
    const o = g.organisms[mo.o];
    const ring = new THREE.Mesh(new THREE.TorusGeometry(mo.r, 0.09, 8, 48), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0x6a4a10, metalness: 0.6, roughness: 0.3 }));
    ring.position.set(...mo.p); ring.lookAt(new THREE.Vector3(...mo.p).add(new THREE.Vector3(...mo.n)));
    ring.visible = false; creature.add(ring); motifMeshes.push({ ring, mo, o });
  }
  // stillness between cuts: a halo that breathes while the voice rests
  for (const r of g.rests) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0, depthWrite: false }));
    h.position.set(...r.p); h.visible = false; creature.add(h); restHalos.push({ h, r });
  }
  // the drawn-sword start: one bright arc from the seed
  if (g.draw) {
    const pts = g.draw.arc.map(p => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(pts);
    drawLine = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.12, 8, false), new THREE.MeshBasicMaterial({ color: 0xf8fbff, transparent: true, opacity: 0 }));
    creature.add(drawLine);
  }
  creature.add(shell); shell.scale.setScalar(g.program.sphere);
  creature.position.set(...g.centre.map(x => -x));   // the creature turns about its own centre
  // a mirror fugue grows a mirrored structure: the same growth, reflected, beside it
  flatten(g);
  if (g.program.mirror) {
    const off = g.extent * 0.75;
    creature.position.x += off;
    mirror = new THREE.Group(); mirror.scale.x = -1; mirror.position.set(-off + g.centre[0], -g.centre[1], -g.centre[2]); world.add(mirror);
    for (const p of parts) {
      const mm = new THREE.InstancedMesh(p.mesh.geometry, new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1, transparent: true, opacity: 0.55 }), p.list.length);
      mm.instanceMatrix = p.mesh.instanceMatrix; mm.instanceColor = p.mesh.instanceColor; mm.count = 0; mm.frustumCulled = false;
      mirror.add(mm); p.mirror = mm;
    }
  }
  sections = g.sections;
  // Mochi and Onigiri: they stand on the spheres, so they need to find each sphere's instance
  const where = new Map(); for (const p of parts) p.list.forEach((s, i) => where.set(s, { mesh: p.mesh, idx: i }));
  if (cast) cast.attach(g, creature.position, { instanceOf: i => where.get(g.spheres[i]) || null, rings: motifMeshes });
  // how far the growth reaches from the centre, second by second, so the camera keeps it in view
  reach = []; const all = g.spheres.slice().sort((a, b) => a.t - b.t); let k = 0, m = 8;
  for (let sec = 0; sec <= Math.ceil(g.duration) + 1; sec++) {
    while (k < all.length && all[k].t <= sec + 1.5) { const s = all[k++]; m = Math.max(m, Math.hypot(s.p[0] - g.centre[0], s.p[1] - g.centre[1], s.p[2] - g.centre[2]) + s.r); }
    reach.push(m);
  }
}
let reach = [];
// For the close view on the sphere: a tilt that lays the creature's thinnest direction upright, so that
// its long reach lies across the wide screen, and the camera then frames everything grown so far.
const flatQ = new THREE.Quaternion(), baseQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), spinQ = new THREE.Quaternion();
function flatten(g) {
  const pts = g.spheres.map(s => [s.p[0] - g.centre[0], s.p[1] - g.centre[1], s.p[2] - g.centre[2]]);
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += p[i] * p[j];
  const mulv = v => C.map(row => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  let e1 = [0.6, 0.5, 0.62]; for (let k = 0; k < 60; k++) e1 = norm(mulv(e1));
  let e2 = norm([e1[1], -e1[0], 0.3]);
  for (let k = 0; k < 60; k++) { e2 = mulv(e2); const d = e2[0] * e1[0] + e2[1] * e1[1] + e2[2] * e1[2]; e2 = norm(e2.map((x, i) => x - d * e1[i])); }
  const e3 = new THREE.Vector3(...e1).cross(new THREE.Vector3(...e2)).normalize();   // the thinnest direction
  flatQ.setFromUnitVectors(e3, new THREE.Vector3(0, 0, 1));
}
const camDist = { d: null };
function reachAt(t) { const i = Math.max(0, Math.min(reach.length - 2, Math.floor(t))), f = Math.min(1, Math.max(0, t - i)); return reach.length ? reach[i] + (reach[i + 1] - reach[i]) * f : 20; }

// ------------------------------------------------------------------ time
let sections = [], tNow = 0;
const GROW = 0.22;   // seconds for a new sphere to swell to its size
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3);
const dummy = new THREE.Object3D();
function countUpTo(list, t) { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t <= t) lo = m + 1; else hi = m; } return lo; }

function setTime(t) {
  tNow = t; if (!G) return;
  for (const p of parts) {
    const n = countUpTo(p.list, t);
    // re-scale the spheres that are still swelling, and any that were swelling last frame
    const from = Math.max(0, Math.min(n, p.shown) - 40);
    for (let i = from; i < n; i++) {
      const s = p.list[i], k = ease((t - s.t) / GROW);
      dummy.position.set(...s.p); dummy.scale.setScalar(s.r * Math.max(0.001, k)); dummy.updateMatrix(); p.mesh.setMatrixAt(i, dummy.matrix);
    }
    if (n < p.shown) for (let i = n; i < p.shown; i++) { const s = p.list[i]; dummy.position.set(...s.p); dummy.scale.setScalar(s.r); dummy.updateMatrix(); p.mesh.setMatrixAt(i, dummy.matrix); }
    p.mesh.count = n; p.shown = n; p.mesh.instanceMatrix.needsUpdate = true;
    if (p.mirror) p.mirror.count = n;
  }
  for (const tm of tipMarks) {
    const n = countUpTo(tm.trunk, t);
    tm.m.visible = n > 0 && t < G.duration - 0.5;
    if (n > 0) { tm.m.position.set(...tm.trunk[n - 1].p); tm.m.scale.setScalar(0.85 + 0.25 * Math.sin(t * 6 + n)); }
  }
  for (const { ring, mo } of motifMeshes) { const k = ease((t - mo.t) / 0.6); ring.visible = k > 0; ring.scale.setScalar(Math.max(0.001, k)); }
  for (const { h, r } of restHalos) {
    const on = t >= r.t0 && t <= r.t1 + 0.3;
    h.visible = on;
    if (on) { const k = Math.min(1, (t - r.t0) / 0.3) * Math.min(1, (r.t1 + 0.3 - t) / 0.3); h.material.opacity = 0.22 * k; h.scale.setScalar(1.1 + 0.35 * Math.sin((t - r.t0) * 3.2)); }
  }
  if (cast) cast.update(t);
  if (drawLine) { const d = t - G.draw.t; drawLine.material.opacity = d < 0 ? 0 : d < 0.12 ? d / 0.12 : Math.max(0, 1 - (d - 0.12) / 1.4); }
  // the life-form breathes; the whole creature turns slowly, and on the final chord it settles (nōtō)
  const P = G.program;
  let spin = 0.05 * t;
  if (G.noto && t > G.noto.t0) {   // the turning slows to rest, and the growth light dims to calm
    const d = Math.min(1, (t - G.noto.t0) / (G.noto.t1 - G.noto.t0));
    spin = 0.05 * G.noto.t0 + 0.05 * (G.noto.t1 - G.noto.t0) * (d - d * d / 2);
  }
  const breath = P.lifeform ? 1 + 0.012 * Math.sin(t * 1.4) : 1;
  if ($('follow').value === 'sphere') { spinQ.setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin); world.quaternion.copy(baseQ).multiply(spinQ).multiply(flatQ); }
  else world.rotation.set(-Math.PI / 2, 0, spin);
  world.scale.setScalar(breath);
  key.intensity = G.noto && t > G.noto.t0 ? 2.2 - 0.7 * Math.min(1, (t - G.noto.t0) / (G.noto.t1 - G.noto.t0)) : 2.2;
  // captions: the section, and where we are in jo-ha-kyū
  let sec = null; for (const s of sections) if (s.t <= t + 0.01) sec = s;
  const JHK = { jo: '序 jo', ha: '破 ha', kyu: '急 kyū' };
  const noto = G.noto && t > G.noto.t0 ? '<span class="jhk">納刀 nōtō</span>' : '';
  $('section').innerHTML = sec ? `<b>${sec.text.split(':')[0]}</b>${sec.text.split(':').slice(1).join(':')}${noto || (P.johakyu ? `<span class="jhk">${JHK[sec.phase]}</span>` : '')}` : (G.draw && t >= G.draw.t ? '<span class="jhk">抜き付け nukitsuke</span>' : '');
  $('clock').textContent = `${fmt(t)} / ${fmt(G.duration)}`;
  const follow = $('follow').value, fp = follow === 'sphere' ? shell.getWorldPosition(new THREE.Vector3()) : follow !== 'all' && cast ? cast.worldPosition(follow, new THREE.Vector3()) : null;
  if (follow === 'sphere' && (CAPTURE || $('autocam').checked)) {   // close on the seed sphere and all that has grown, nothing cut off
    world.updateMatrixWorld(true);
    const a = 0.6 + 0.12 * t * 0.25, dir = new THREE.Vector3(Math.sin(a), 0.36, Math.cos(a)).normalize();
    const f = dir.clone().negate(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
    const tanV = Math.tan(camera.fov * Math.PI / 360) * 0.86, tanH = tanV * camera.aspect;   // a margin for the captions
    const pts = [], v = new THREE.Vector3();
    const ps = G.program.sphere;
    for (const d of [[ps, 0, 0], [-ps, 0, 0], [0, ps, 0], [0, -ps, 0], [0, 0, ps], [0, 0, -ps]]) pts.push([v.set(...d).applyMatrix4(creature.matrixWorld).clone(), 0]);
    const grown = G.spheres, n = countUpTo(grown, t), step = Math.max(1, Math.ceil(n / 500)), sc = world.scale.x;
    for (let i = 0; i < n; i += step) pts.push([v.set(...grown[i].p).applyMatrix4(creature.matrixWorld).clone(), grown[i].r * sc]);
    if (cast) for (const id of ['mochi', 'onigiri']) { const w = cast.worldPosition(id, new THREE.Vector3()); if (w) { pts.push([w, cast.height * 0.6]); pts.push([w.clone().add(new THREE.Vector3(0, cast.height * 1.1, 0)), cast.height * 0.4]); } }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [p, rr] of pts) { const x = p.dot(r), y = p.dot(u), z = p.dot(f); x0 = Math.min(x0, x - rr); x1 = Math.max(x1, x + rr); y0 = Math.min(y0, y - rr); y1 = Math.max(y1, y + rr); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const T = r.clone().multiplyScalar((x0 + x1) / 2).add(u.clone().multiplyScalar((y0 + y1) / 2)).add(f.clone().multiplyScalar((z0 + z1) / 2));
    let D = 10;
    for (const [p, rr] of pts) { const q = p.clone().sub(T), x = Math.abs(q.dot(r)) + rr, y = Math.abs(q.dot(u)) + rr, z = q.dot(f) - rr; D = Math.max(D, x / tanH - z, y / tanV - z); }
    D *= 1.04;
    const first = camDist.d == null || CAPTURE && Math.abs(t - (camDist.t ?? -9)) > 0.5;
    camDist.d = first ? D : (D > camDist.d ? D : camDist.d + (D - camDist.d) * 0.04); camDist.t = t;
    camTarget.copy(first ? T : camTarget.lerp(T, 0.12));
    scene.fog.density = 0.3 / (camDist.d * 1.6);
    camera.position.copy(camTarget).addScaledVector(dir, camDist.d); controls.target.copy(camTarget); camera.lookAt(camTarget);
  } else if (fp && (CAPTURE || $('autocam').checked)) {   // close on one of them: the camera circles slowly round it
    const R = cast.height * 5, a = 0.6 + 0.12 * t * 0.25;
    fp.y += cast.height * 0.6;   // the middle of the body, with room for a hop above
    camTarget.lerp(fp, camTarget.distanceTo(fp) > R * 3 ? 1 : 0.12);
    scene.fog.density = 0.3 / (R * 6);
    camera.position.set(camTarget.x + R * Math.sin(a), camTarget.y + R * 0.55, camTarget.z + R * Math.cos(a)); controls.target.copy(camTarget); camera.lookAt(camTarget);
  } else if (CAPTURE || $('autocam').checked) {
    const half = Math.min(camera.fov / 2, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) * 180 / Math.PI) * Math.PI / 180;
    const R = Math.max(18, reachAt(t) * (G.program.mirror ? 1.9 : 1) / Math.sin(half)) * 1.05, a = 0.6 + 0.12 * t * 0.25;
    scene.fog.density = 0.3 / R;
    camera.position.set(R * Math.sin(a), R * 0.42 + 4 * Math.sin(t * 0.13), R * Math.cos(a)); controls.target.set(0, 0, 0); camera.lookAt(0, 0, 0);
  }
}
const camTarget = new THREE.Vector3();
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ------------------------------------------------------------------ reading and growing
function showReport(report) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  $('report').innerHTML = report.map((r, i) => {
    const head = `${i + 1}. ${esc(r.text)}`;
    if (r.setAside) return `${head}\n  <span class="no">✗ set aside: ${esc(r.setAside)}</span>`;
    return head + r.hits.map(h => `\n  <span class="ok">✓ ${esc(h.production)}</span> → ${esc(h.effect)}` + h.warnings.map(w => `\n    <span class="warn">⚠ ${esc(w)}</span>`).join('')).join('');
  }).join('\n');
}
async function loadFugue() {
  const v = $('fugue').value;
  if (v === 'none') return null;
  if (v === 'own') {
    if (!window.FugueEngine) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = COMPOSER + 'ui/fugue-engine_v003.js'; s.onload = ok; s.onerror = () => no(new Error('the Fugue Composer could not be reached')); document.head.appendChild(s); });
    const E = window.FugueEngine, subj = $('subject').value.trim() || 'D4 A4 F4 D4 C#4 D4 E4 F4:2';
    return E.buildReport(E.compose(subj, { voices: 4, length: 'medium' }));
  }
  return (await fetch(v)).json();
}
async function regrow() {
  stop();
  $('msg').textContent = '';
  const r = FF.read($('phrases').value);
  showReport(r.report);
  try { F = await loadFugue(); } catch (e) { $('msg').textContent = 'Could not make the fugue: ' + e.message; return; }
  G = FF.grow(r.program, F, { bpm: +$('tempo').value });
  if (G.creatures && !cast) await ensureCast();
  build(G);
  setTime(0);
  window.FFS.growth = G;
}
let castLoading = null;
function ensureCast() {
  if (!castLoading) castLoading = loadCast().then(v => { cast = new Cast(world, v); }).catch(e => { $('msg').textContent = 'Mochi and Onigiri could not be loaded: ' + e.message; });
  return castLoading;
}
$('readBtn').onclick = regrow;
$('preset').onchange = () => { $('phrases').value = PRESETS[$('preset').value]; if (/five seeds/.test($('preset').value)) $('fugue').value = 'none'; else if ($('fugue').value === 'none') $('fugue').value = 'fugues/fugue-D-minor-4v.json'; regrow(); };
$('fugue').onchange = () => { $('subject').style.display = $('fugue').value === 'own' ? '' : 'none'; regrow(); };
$('subject').onchange = regrow;
$('tempo').oninput = () => { $('tempoLbl').textContent = $('tempo').value; };
$('tempo').onchange = regrow;
$('scriptHead').onclick = () => { $('script').classList.toggle('closed'); $('fold').textContent = $('script').classList.contains('closed') ? '+' : '−'; resize(); };

// ------------------------------------------------------------------ sound (the Fugue Composer's recorded instruments)
const SMP = { base: COMPOSER + 'ui/samples/', man: null, buf: {} };
const ENS = { organ: () => 'organ', piano: () => 'piano', harpsichord: () => 'harpsichord', strings: v => ({ Soprano: 'violin', Alto: 'violin', Tenor: 'viola', Bass: 'cello' })[v] || 'viola', rock: v => v === 'Bass' ? 'bass' : 'eguitar' };
const LEVEL = { piano: 0.55, harpsichord: 0.42, organ: 0.3, violin: 0.4, viola: 0.42, cello: 0.45, bass: 0.62, eguitar: 0.36 };
const REL = { piano: 0.35, harpsichord: 0.12, organ: 0.09, bass: 0.08, eguitar: 0.12 };
const DRUM_LEVEL = { kick: 0.7, snare: 0.55, hat: 0.26, ohat: 0.24, crash: 0.3 };
async function loadSound(ens, drums, ctx) {
  if (!SMP.man) SMP.man = await (await fetch(SMP.base + 'manifest_v002.json')).json();
  const names = [...new Set(['Soprano', 'Alto', 'Tenor', 'Bass'].map(v => ENS[ens](v)))];
  const jobs = [];
  const want = (id, file) => { if (!SMP.buf[id]) jobs.push(fetch(SMP.base + file).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(x => { SMP.buf[id] = x; })); };
  for (const nm of names) for (const [layer, notes] of Object.entries(SMP.man.instruments[nm].layers)) for (const [m, info] of Object.entries(notes)) want(`${nm}/${layer}/${m}`, info.file);
  if (drums) for (const [pc, layers] of Object.entries(SMP.man.drums)) for (const [layer, files] of Object.entries(layers)) files.forEach((file, i) => want(`drums/${pc}/${layer}/${i}`, file));
  await Promise.all(jobs);
}
function nearest(nm, midi, vel) {
  const layers = SMP.man.instruments[nm].layers, keys = Object.keys(layers), layer = keys.length > 1 ? (vel >= 1 ? 'f' : 'p') : keys[0];
  let best = null, bd = 1e9;
  for (const m of Object.keys(layers[layer])) { const d = Math.abs(+m - midi) + (+m < midi ? 0.01 : 0); if (d < bd) { bd = d; best = +m; } }
  return { buf: SMP.buf[`${nm}/${layer}/${best}`], root: best };
}
function tone(ctx, dest, nm, midi, when, dur, vel) {
  const sus = SMP.man.instruments[nm].sustain, hit = nearest(nm, midi, vel); if (!hit.buf) return;
  const rate = Math.pow(2, (midi - hit.root) / 12), len = hit.buf.duration / rate;
  const out = ctx.createGain(); out.gain.value = 0; out.connect(dest);
  const level = LEVEL[nm] * (sus ? Math.min(1.15, 0.75 + 0.3 * vel) : vel), rel = REL[nm] || 0.16, att = sus ? 0.012 : 0.002;
  const relStart = Math.max(when + dur, when + att + 0.001);
  out.gain.setValueAtTime(0, when); out.gain.linearRampToValueAtTime(level, when + att); out.gain.setTargetAtTime(0, relStart, rel / 3);
  const stopAt = relStart + rel * 3;
  const seg = (offset, a, b, fi, fo) => {
    const src = ctx.createBufferSource(); src.buffer = hit.buf; src.playbackRate.value = rate;
    const gg = ctx.createGain(); src.connect(gg); gg.connect(out);
    if (fi) { gg.gain.setValueAtTime(0, a); gg.gain.linearRampToValueAtTime(1, a + fi); }
    if (fo) { gg.gain.setValueAtTime(1, b - fo); gg.gain.linearRampToValueAtTime(0, b); }
    src.start(a, offset * rate); src.stop(b + 0.01);
  };
  const tailOK = len - 0.45;
  if (!sus || stopAt <= when + tailOK) { seg(0, when, Math.min(stopAt, when + len), 0, 0); return; }
  const X = 0.25, segA = Math.min(1.0, len * 0.3), segB = tailOK; let t = when, first = true;
  for (let k = 0; k < 400; k++) { const t1 = Math.min(stopAt, t + (first ? segB : segB - segA)), fin = t1 >= stopAt; seg(first ? 0 : segA, t, t1, first ? 0 : X, fin ? 0 : X); if (fin) break; t = t1 - X; first = false; }
}
function drumEvents() {   // a backbeat on the fugue's bars, in seconds through the same tempo map
  if (!F) return [];
  const BAR = 4, end = F.length.beats, ev = [], last = Math.max(0, Math.floor((end - 1e-6) / BAR));
  for (let k = 0; k < last; k++) {
    const b0 = k * BAR, fill = k % 4 === 3 || k === last - 1;
    if (k % 4 === 0) ev.push([b0, 'crash', 1]);
    for (const [x, pc, v] of [[0, 'kick', 1], [2, 'kick', 0.9], [2.5, 'kick', 0.7], [1, 'snare', 1], [3, 'snare', 1]]) if (!(fill && x === 3 && pc === 'snare')) ev.push([b0 + x, pc, v]);
    for (let e = 0; e < 8; e++) { const x = e / 2; if (fill && x >= 3) continue; ev.push([b0 + x, k % 2 === 1 && x === 3.5 ? 'ohat' : 'hat', e % 2 === 0 ? 0.95 : 0.6]); }
    if (fill) for (const [x, v] of [[3, 0.75], [3.25, 0.6], [3.5, 0.85], [3.75, 1]]) ev.push([b0 + x, 'snare', v]);
  }
  ev.push([last * BAR, 'crash', 1], [last * BAR, 'kick', 1]);
  return ev;
}
function beatTime(b) {   // the same tempo map as the engine: the start, then the ritardando
  const end = F.length.beats, bpm = G.bpm, PRE = 1.6;
  const segs = [[0, 1], [end - 8, 0.94], [end - 4, 0.86], [end - 2, 0.76], [end - 1, 0.66]].filter(s => s[0] >= 0).sort((a, b) => a[0] - b[0]);
  let t = 0; for (let i = 0; i < segs.length; i++) { const [s0, f] = segs[i], s1 = i + 1 < segs.length ? segs[i + 1][0] : Infinity; if (b <= s0) break; t += (Math.min(b, s1) - s0) * 60 / (bpm * f); }
  return PRE + t;
}
function schedule(ctx, dest, startAt, fromT, ens, drums) {
  let rr = 0;
  const notes = G.notes.length ? G.notes : G.spheres.filter(s => s.depth === 0).map(s => ({ v: 'Soprano', m: 72 + [0, 2, 4, 7, 9][s.o % 5], t: s.t, t1: s.t + 0.25, role: 'free' }));
  for (const n of notes) {
    if (n.t1 < fromT) continue;
    const vel = n.role === 'subject' || n.role === 'answer' ? 1 : 0.8;
    const w = startAt + n.t - fromT; if (w < startAt - 0.01) continue;
    tone(ctx, dest, ENS[ens](n.v), n.m, w, n.t1 - n.t, vel);
  }
  if (drums && F) for (const [b, pc, v] of drumEvents()) {
    const tt = beatTime(b); if (tt < fromT) continue;
    const buf = SMP.buf[`drums/${pc}/${v >= 0.8 ? 'f' : 'p'}/${(rr++) % 2}`]; if (!buf) continue;
    const src = ctx.createBufferSource(); src.buffer = buf; const gg = ctx.createGain(); gg.gain.value = DRUM_LEVEL[pc] * (0.55 + 0.45 * v);
    src.connect(gg); gg.connect(dest); src.start(startAt + tt - fromT);
  }
}
let actx = null, master = null, playing = false, t0 = 0;
async function play() {
  if (!actx) { actx = new AudioContext(); master = actx.createGain(); master.gain.value = 0.9; master.connect(actx.destination); }
  await actx.resume();
  $('msg').textContent = 'loading the instruments…';
  try { await loadSound($('sound').value, $('drums').checked, actx); $('msg').textContent = ''; }
  catch (e) { $('msg').textContent = 'The instruments could not be loaded; the structure grows in silence.'; }
  const bus = actx.createGain(); bus.connect(master); play.bus = bus;
  const from = tNow >= G.duration - 0.1 ? 0 : tNow;
  t0 = actx.currentTime + 0.12 - from;
  if (SMP.man) schedule(actx, bus, actx.currentTime + 0.12, from, $('sound').value, $('drums').checked);
  playing = true; $('play').textContent = 'Stop';
}
function stop() { playing = false; $('play').textContent = 'Play'; if (play.bus) { play.bus.gain.setTargetAtTime(0, actx.currentTime, 0.05); const b = play.bus; setTimeout(() => b.disconnect(), 600); play.bus = null; } }
async function renderWav(ens = 'organ', drums = false) {
  const sr = 44100, len = Math.ceil((G.duration + 1) * sr), off = new OfflineAudioContext(2, len, sr);
  await loadSound(ens, drums, off);
  const g = off.createGain(); g.gain.value = 0.9; g.connect(off.destination);
  schedule(off, g, 0, 0, ens, drums);
  const buf = await off.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length, out = new DataView(new ArrayBuffer(44 + n * 4));
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  const cl = x => Math.max(-1, Math.min(1, x));
  ws(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); ws(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); ws(36, 'data'); out.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { out.setInt16(44 + 4 * i, cl(L[i]) * 32767, true); out.setInt16(46 + 4 * i, cl(R[i]) * 32767, true); }
  const bytes = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
$('play').onclick = () => playing ? stop() : play();
$('scrub').oninput = () => { if (playing) stop(); setTime(+$('scrub').value / 1000 * G.duration); };
$('sound').onchange = () => { stop(); credit(); };
function credit() { $('credit').textContent = { piano: 'Piano: Salamander Grand Piano V3, Alexander Holm (CC BY 3.0)', organ: 'Organ and drums: VCSL, Karoryfer (CC0)', harpsichord: 'Harpsichord: VCSL (CC0)', strings: 'Strings: VSCO 2 CE (CC0)', rock: 'Guitar, bass guitar and drums: Karoryfer Samples (CC0)' }[$('sound').value]; }
credit();

// ------------------------------------------------------------------ the loop
function resize() {   // with the phrases open on a wide screen, the creature moves to the right of them
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const s = !CAPTURE && w > 720 && !$('script').classList.contains('closed') ? $('script').offsetWidth + 16 : 0;
  if (s) camera.setViewOffset(w + s, h, 0, 0, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
function loop() {
  requestAnimationFrame(loop);
  if (CAPTURE) return;
  if (playing && G) { const t = actx.currentTime - t0; if (t >= G.duration) stop(); else { setTime(t); $('scrub').value = Math.round(t / G.duration * 1000); } }
  else if (G) setTime(tNow);
  controls.enabled = !$('autocam').checked;
  if (!$('autocam').checked) controls.update();
  renderer.render(scene, camera);
}
window.FFS = { FF, growth: null };
if (params.get('preset') && PRESETS[params.get('preset')]) { $('preset').value = params.get('preset'); $('phrases').value = PRESETS[params.get('preset')]; }
if (params.get('fugue')) $('fugue').value = params.get('fugue');
if (params.get('view')) $('follow').value = params.get('view');
if (params.get('sound')) { $('sound').value = params.get('sound'); credit(); }
if (params.has('drums')) $('drums').checked = true;
if (params.get('tempo')) { $('tempo').value = params.get('tempo'); $('tempoLbl').textContent = $('tempo').value; }
if (params.get('phrases')) $('phrases').value = params.get('phrases');
const ready = regrow();
loop();
// for recording a video frame by frame, as on the sword-dance page
Object.assign(window.FFS, {
  ready, duration: () => G.duration,
  frame(t) { setTime(t); renderer.render(scene, camera); },
  renderWav, scene, camera, renderer,
  size(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
});
