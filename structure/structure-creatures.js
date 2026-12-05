// © Computational Classnotes · CC BY-NC-SA 4.0
// Mochi and Onigiri on the growing structure: they hop on the beat, nap in the rests, steal the
// gold rings, kick and repaint spheres, swap voices in the stretto, and bow on the final chord.
// The engine (ff-structure.js, choreograph) decides what happens and when; this file only plays it.
// Every pose is worked out from the time alone, so scrubbing and frame-by-frame capture show the
// same dance as playing. Dara O Shayda and Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory.
//
// The models are GitHub ccn-pyon art/vrm/mochi.vrm and onigiri.vrm (VRM 1.0, 0.64 m tall, 19 bones,
// stub feet, ears and tail on spring bones), copied into creatures/. Loaded with three-vrm (MIT).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from './vendor/three-vrm/three-vrm.module.min.js';

const MODEL_HEIGHT = 0.64;
const FILES = { mochi: 'creatures/mochi.vrm', onigiri: 'creatures/onigiri.vrm' };

export async function loadCast() {
  const loader = new GLTFLoader();
  loader.register(parser => new VRMLoaderPlugin(parser));
  const out = {};
  for (const [id, url] of Object.entries(FILES)) {
    const gltf = await loader.loadAsync(url);
    const vrm = gltf.userData.vrm;
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    vrm.scene.traverse(o => { o.frustumCulled = false; });
    out[id] = vrm;
  }
  return out;
}

const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
function lastAtOrBefore(list, t, key = 't') {      // binary search: the last item whose time is ≤ t
  let lo = 0, hi = list.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (list[m][key] <= t) lo = m + 1; else hi = m; }
  return lo - 1;
}

export class Cast {
  constructor(world, vrms) {
    this.vrms = vrms;
    this.group = new THREE.Group(); world.add(this.group);   // the engine's z-up frame, like the creature
    this.actors = {};
    for (const [id, vrm] of Object.entries(vrms)) {
      const yaw = new THREE.Group(), up = new THREE.Group(), squash = new THREE.Group();
      up.rotation.x = Math.PI / 2;                 // the model is y-up; the structure is z-up
      squash.add(vrm.scene); up.add(squash); yaw.add(up); this.group.add(yaw);
      yaw.visible = false;
      this.actors[id] = { id, vrm, yaw, up, squash, plan: null, bones: {} };
      for (const b of ['hips', 'spine', 'chest', 'neck', 'head', 'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg'])
        this.actors[id].bones[b] = vrm.humanoid.getNormalizedBoneNode(b);
    }
    this.lastT = null;
  }

  // G: the growth; at: the creature group's position; hooks: { instanceOf(i) -> {mesh, idx} | null, rings: [{ring, mo}] }
  attach(G, at, hooks) {
    this.release();
    this.G = G; this.hooks = hooks;
    const D = G && G.creatures;
    this.group.visible = !!D;
    if (!D) return;
    this.group.position.copy(at);
    const H = Math.max(1.8, Math.min(3.2, G.extent * 0.075));      // big enough to see, small beside the creature
    this.height = H;
    for (const c of D.cast) {
      const a = this.actors[c.id]; if (!a) continue;
      a.plan = c; a.up.scale.setScalar(H / MODEL_HEIGHT);
    }
    this.beats = D.beats.map(t => ({ t }));
    this.kicks = D.events.filter(e => e.kind === 'kick').map(e => ({ e, hit: hooks.instanceOf(e.sphere), s: G.spheres[e.sphere], orig: new THREE.Color(G.spheres[e.sphere].c), mine: new THREE.Color(e.colour) }));
    this.rings = D.events.filter(e => e.kind === 'ring').map(e => {
      const r = hooks.rings[e.motif]; if (!r) return null;
      return { e, ring: r.ring, mo: r.mo, pos: r.ring.position.clone(), quat: r.ring.quaternion.clone() };
    }).filter(Boolean);
    this.lastT = null;
  }

  release() {   // hand back anything borrowed from the creature before it is rebuilt
    for (const r of this.rings || []) { r.ring.position.copy(r.pos); r.ring.quaternion.copy(r.quat); }
    this.rings = []; this.kicks = [];
    for (const a of Object.values(this.actors)) { a.plan = null; a.yaw.visible = false; }
  }

  worldPosition(id, v = new THREE.Vector3()) { const a = this.actors[id]; return a && a.yaw.visible ? a.yaw.getWorldPosition(v) : null; }

  update(t) {
    const G = this.G; if (!G || !G.creatures) return;
    const dt = this.lastT == null ? 1 / 60 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    // the beat: which beat, and how far through it
    const k = Math.max(0, lastAtOrBefore(this.beats, t));
    const b0 = this.beats[k] ? this.beats[k].t : 0, b1 = this.beats[k + 1] ? this.beats[k + 1].t : b0 + 0.6;
    const ph = clamp01((t - b0) / Math.max(0.05, b1 - b0));
    for (const a of Object.values(this.actors)) if (a.plan) this.pose(a, t, dt, k, ph);
    this.mischief(t);
  }

  pose(a, t, dt, beat, ph) {
    const c = a.plan, path = c.path, H = this.height;
    const j = lastAtOrBefore(path, t);
    if (j < 0) { a.yaw.visible = false; return; }
    a.yaw.visible = true;
    const ev = c.events.find(e => t >= e.t0 && t < e.t1) || null;
    const bow = c.events.find(e => e.kind === 'bow' && t >= e.t0);
    // where: on the perch, or in the air between two perches
    const h = path[j], from = j > 0 ? path[j - 1].p : h.p;
    const u = clamp01((t - h.t) / h.dur);
    const p = [lerp(from[0], h.p[0], smooth(u)), lerp(from[1], h.p[1], smooth(u)), lerp(from[2], h.p[2], u) + h.h * 4 * u * (1 - u)];
    if (j === 0 && u < 1) p[2] = h.p[2] + H * 1.2 * (1 - u) * (1 - u);   // they drop in from above
    a.yaw.position.set(p[0], p[1], p[2]);
    // which way: the way of the last hop that went somewhere; on the bow, towards the centre
    let yaw = null;
    for (let i = j; i > 0 && i > j - 8; i--) { const dx = path[i].p[0] - path[i - 1].p[0], dy = path[i].p[1] - path[i - 1].p[1]; if (Math.hypot(dx, dy) > 0.05) { yaw = Math.atan2(dy, dx) + Math.PI / 2; break; } }
    if (bow) { const ctr = this.G.centre; yaw = Math.atan2(ctr[1] - p[1], ctr[0] - p[0]) + Math.PI / 2; }
    if (yaw != null) a.yaw.rotation.z = yaw;
    // squash and stretch: long in the air, squashed on landing
    const land = t - (h.t + h.dur);
    let q = u < 1 ? -0.12 * Math.sin(Math.PI * u) : land < 0.16 ? 0.16 * (1 - land / 0.16) : 0;
    // the dance: a sway from side to side on each beat, the stub feet stepping in turn
    const side = beat % 2 ? 1 : -1, B = a.bones;
    let sway = side * 0.16 * Math.sin(Math.PI * ph), lean = 0, legL = 0.35 * Math.max(0, Math.sin(Math.PI * ph)) * (side > 0 ? 1 : 0), legR = 0.35 * Math.max(0, Math.sin(Math.PI * ph)) * (side < 0 ? 1 : 0);
    const ex = { happy: 0.25 + 0.2 * Math.max(0, Math.sin(Math.PI * ph)), relaxed: 0, surprised: 0, blink: 0, aa: 0 };
    if (u < 1 && h.h > 2) { ex.surprised = 0.7; ex.happy = 0.3; ex.aa = 0.6; }      // a big leap
    if (ev) {
      const e = ev, into = t - e.t0, left = e.t1 - t;
      if (e.kind === 'nap') {   // curled up asleep: eyes shut, slow breathing, no dancing
        const k = smooth(Math.min(into, left) / 0.4);
        sway *= 1 - k; legL *= 1 - k; legR *= 1 - k;
        q = lerp(q, 0.12 + 0.03 * Math.sin(t * 2.4), k); lean = 0.35 * k;
        ex.blink = k; ex.relaxed = k; ex.happy *= 1 - k;
      } else if (e.kind === 'kick') {   // land, wind up, kick: the sphere wobbles and takes its colour
        const w = t - e.hit;
        if (w > -0.25 && w < 0.35) { const s = w < 0 ? (w + 0.25) / 0.25 : 1 - w / 0.35; (c.id === 'mochi' ? (legR = 1.1 * s - 0.4 * (w < 0 ? s : 0)) : (legL = 1.1 * s)); lean = -0.25 * s; }
        if (w > -0.1 && w < 0.5) { ex.surprised = 0.6; ex.aa = 0.7; ex.happy = 0.5; }
        else if (w >= 0.5) ex.happy = 1;
      } else if (e.kind === 'ring') {
        ex.happy = 0.9; sway *= 1.6;                // it wears the ring as a hoop and wiggles
      } else if (e.kind === 'swap') {
        ex.surprised = Math.max(ex.surprised, 0.5); ex.happy = 0.8;
      }
    }
    if (bow) {   // nōtō: they stop, face the centre and bow slowly, content
      const k = smooth((t - bow.t0) / 1.5), k2 = smooth((t - bow.t0 - 1.5) / 1.2);
      sway *= 1 - k; legL *= 1 - k; legR *= 1 - k; lean = 0.55 * k * (1 - 0.6 * k2); q *= 1 - k;
      ex.happy = 0.6 + 0.4 * k; ex.relaxed = 0.6 * k2; ex.blink = 0.7 * k2;
    }
    // a blink now and then, at its own moments
    const bt = (t + (c.id === 'mochi' ? 0 : 1.7)) % 3.9;
    if (bt < 0.14) ex.blink = Math.max(ex.blink, 1 - Math.abs(bt - 0.07) / 0.07);
    a.squash.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
    if (B.hips) B.hips.rotation.set(0, 0, sway);
    if (B.spine) B.spine.rotation.set(lean * 0.5, 0, -sway * 0.4);
    if (B.chest) B.chest.rotation.set(lean * 0.5, 0, 0);
    if (B.head) B.head.rotation.set(0, 0, -sway * 0.5);
    if (B.leftUpperLeg) B.leftUpperLeg.rotation.set(-legL, 0, 0);
    if (B.rightUpperLeg) B.rightUpperLeg.rotation.set(-legR, 0, 0);
    const em = a.vrm.expressionManager;
    if (em) for (const [name, v] of Object.entries(ex)) if (em.getExpression(name)) em.setValue(name, Math.max(0, Math.min(1, v)));
    a.vrm.update(dt);
  }

  mischief(t) {
    // kicks: a wobble at the hit, and the sphere keeps the kicker's colour afterwards
    const touched = new Set(), dummy = this._d || (this._d = new THREE.Object3D());
    for (const k of this.kicks) {
      if (!k.hit) continue;
      const { mesh, idx } = k.hit; if (idx >= mesh.count) continue;
      const w = t - k.e.hit, s = k.s;
      const f = w > 0 && w < 0.8 ? 1 + 0.45 * Math.sin(w * 22) * (1 - w / 0.8) : 1;
      dummy.position.set(...s.p); dummy.scale.setScalar(s.r * f); dummy.updateMatrix(); mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, w >= 0 ? k.mine : k.orig);
      touched.add(mesh);
    }
    for (const m of touched) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // rings: stolen and worn as a spinning hoop round the waist, then put back
    for (const r of this.rings) {
      const a = this.actors[r.e.who];
      const on = t >= r.e.t0 && t < r.e.t1 && a && a.yaw.visible;
      if (!on) { r.ring.position.copy(r.pos); r.ring.quaternion.copy(r.quat); continue; }
      const into = t - r.e.t0, left = r.e.t1 - t, k = smooth(Math.min(into, left) / 0.35);
      const waist = a.yaw.position.clone(); waist.z += this.height * 0.42;
      r.ring.position.lerpVectors(r.pos, waist, k);
      r.ring.rotation.set(0.22 * Math.sin(t * 9) * k, 0.22 * Math.cos(t * 9) * k, t * 6);
      r.ring.scale.setScalar(lerp(1, this.height * 0.55 / Math.max(0.3, r.mo.r), k));
    }
  }
}
