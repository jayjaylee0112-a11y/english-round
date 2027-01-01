// Muzzle flashes, tracers, impact dust, explosions, smoke — all pooled sprites/lines.
import * as THREE from 'three';

function radialTex(inner, outer, soft = 0.5) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, inner); gr.addColorStop(soft, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function starTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.translate(32, 32); g.fillStyle = 'rgba(255,220,140,1)';
  for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-3, 0); g.lineTo(0, 30 - (i % 2) * 12); g.lineTo(3, 0); g.fill(); }
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 16); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// All flying sparks, dust and smoke in one draw call. The five little pictures lie side by side in one, and the puffs are sorted from far to near here.
// Colour times opacity is worked out in the shader, so glowing puffs (which add light) and smoke (which covers) can share the same call in the right order.
class Puffs {
  constructor(scene, texs, max) {
    this.texs = texs; const n = texs.length, c = document.createElement('canvas'); c.width = 64 * n; c.height = 64; const x = c.getContext('2d'); texs.forEach((t, i) => x.drawImage(t.image, i * 64, 0)); const map = this.map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 8), 8); this.buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('pA', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); g.setAttribute('pB', new THREE.InterleavedBufferAttribute(this.buf, 4, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: map } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 pA; attribute vec4 pB; varying vec2 vU; varying vec2 vO;
#include <fog_pars_vertex>
void main() { vU = vec2( ( position.x + 0.5 + pB.z ) / ${n}.0, position.y + 0.5 ); vO = pB.yw; vec4 mvPosition = viewMatrix * vec4( pA.xyz, 1.0 ); float c = cos( pB.x ), s = sin( pB.x ); vec2 q = position.xy * pA.w; mvPosition.xy += vec2( c * q.x - s * q.y, s * q.x + c * q.y ); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec2 vO;
#include <common>
#include <fog_pars_fragment>
void main() { gl_FragColor = texture2D( map, vU ); gl_FragColor.a *= vO.x;
#include <tonemapping_fragment>
#include <colorspace_fragment>
vec4 pc = gl_FragColor;
#include <fog_fragment>
#ifdef USE_FOG
if ( fogColor.r > 2.0 && vO.y > 0.5 ) gl_FragColor = pc;
#endif
gl_FragColor.rgb *= gl_FragColor.a; gl_FragColor.a *= 1.0 - vO.y; }` });
    m.userData.outlineParameters = { visible: false }; const o = this.o = new THREE.Mesh(g, m); o.name = 'puffs'; o.frustumCulled = false; o.renderOrder = 5; o.visible = false; scene.add(o); this.order = [];
  }
  draw(items, cam) {
    const L = this.order, e = cam.matrixWorldInverse.elements, a = this.buf.array; L.length = 0; for (const it of items) { const p = it.o.position; it.z = e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]; if (it.o.visible && it.z < 0) L.push(it); }
    L.sort((p, q) => p.z - q.z); let t = 0; for (const it of L) { const p = it.o.position, m = it.o.material; a[t++] = p.x; a[t++] = p.y; a[t++] = p.z; a[t++] = it.o.scale.x; a[t++] = m.rotation; a[t++] = m.opacity; a[t++] = Math.max(0, this.texs.indexOf(m.map)); a[t++] = m.blending === THREE.AdditiveBlending ? 1 : 0; }
    this.o.visible = L.length > 0; this.g.instanceCount = L.length; if (L.length) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, t); this.buf.needsUpdate = true; }
  }
}

export class FX {
  constructor(scene) {
    this.scene = scene; this.items = [];
    this.flashTex = starTex(); this.glowTex = radialTex('rgba(255,230,170,1)', 'rgba(255,140,40,0.5)', 0.35);
    this.dustTex = radialTex('rgba(190,175,150,0.9)', 'rgba(150,140,120,0.4)', 0.5);
    this.smokeTex = radialTex('rgba(90,88,84,0.85)', 'rgba(70,70,70,0.35)', 0.55);
    this.fireTex = radialTex('rgba(255,240,180,1)', 'rgba(255,110,20,0.7)', 0.4);
    this.tracerMat = new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9 });
    this.light = new THREE.PointLight(0xffb060, 0, 8, 2); scene.add(this.light); this.lightT = 0;
    this.initPools(); this.puffs = new Puffs(scene, [this.flashTex, this.glowTex, this.dustTex, this.smokeTex, this.fireTex], 440); const was = scene.onBeforeRender; scene.onBeforeRender = (r, s, cam, t) => { was.call(scene, r, s, cam, t); this.puffs.draw(this.items, cam); };
  }
  // ---- pools: sprites and tracer lines are created once and recycled (no per-shot allocation / GPU buffer churn)
  initPools() {
    this.spPool = []; this.spFree = []; this.trPool = []; this.trNext = 0; this._v = new THREE.Vector3();
    for (let i = 0; i < 220; i++) {
      const m = new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, fog: true }); const s = new THREE.Sprite(m); s.visible = false;   /* never drawn itself: it only holds the numbers for Puffs */
      const it = { o: s, life: 1, t: 0, grow: 0, vel: new THREE.Vector3(), moving: false, fade: 1, size: 1, rise: 0, live: false }; this.spPool.push(it); this.spFree.push(it);
    }
    for (let i = 0; i < 48; i++) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9 })); l.visible = false; l.frustumCulled = false; this.scene.add(l); this.trPool.push({ o: l, t: 0, life: 0.06, live: false });
    }
    this.items = [];
  }
  sprite(tex, pos, size, life, opts = {}) {
    let it = this.spFree.pop();
    if (!it) { it = this.items.shift(); if (!it) return null; } // pool exhausted: recycle the oldest live sprite
    const s = it.o, m = s.material; m.map = tex; const add = opts.add ? THREE.AdditiveBlending : THREE.NormalBlending; m.blending = add;
    m.rotation = Math.random() * 6.28; m.opacity = 1; s.position.copy(pos); s.scale.setScalar(size); s.visible = true;
    it.life = life; it.t = 0; it.grow = opts.grow || 0; it.moving = !!opts.vel; if (opts.vel) it.vel.copy(opts.vel); it.fade = opts.fade ?? 1; it.size = size; it.rise = opts.rise || 0; it.live = true;
    this.items.push(it); return s;
  }
  muzzle(pos, big = 1) {
    this.sprite(this.flashTex, pos, 0.45 * big, 0.05, { add: true });
    this.light.position.copy(pos); this.light.intensity = 6 * big; this.lightT = 0.05;
  }
  tracer(a, b) {
    const tr = this.trPool[this.trNext]; this.trNext = (this.trNext + 1) % this.trPool.length;
    const P = tr.o.geometry.attributes.position; P.setXYZ(0, a.x, a.y, a.z); P.setXYZ(1, b.x, b.y, b.z); P.needsUpdate = true;
    tr.o.material.opacity = 0.9; tr.o.visible = true; tr.t = 0; tr.live = true;
  }
  impact(pos, normal) {
    for (let i = 0; i < 3; i++) {
      const v = this._v.copy(normal).multiplyScalar(1.5 + Math.random()); v.x += (Math.random() - 0.5) * 1.5; v.y += Math.random() * 1.2; v.z += (Math.random() - 0.5) * 1.5;
      this.sprite(this.dustTex, pos, 0.25 + Math.random() * 0.2, 0.5 + Math.random() * 0.3, { vel: v, grow: 1.2 });
    }
    this.sprite(this.glowTex, pos, 0.18, 0.06, { add: true });
  }
  explosion(pos) {
    const p = this._p || (this._p = new THREE.Vector3()), v = this._v;
    this.sprite(this.fireTex, p.copy(pos).setY(pos.y + 0.6), 5, 0.35, { add: true, grow: 3 });
    for (let i = 0; i < 10; i++) { v.set((Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5); this.sprite(this.smokeTex, p.copy(pos).setY(pos.y + 0.6), 1.6 + Math.random(), 1.6 + Math.random(), { vel: v, grow: 2.2, rise: 0.4 }); }
    for (let i = 0; i < 8; i++) { v.set((Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9); this.sprite(this.dustTex, p.copy(pos).setY(pos.y + 0.3), 0.6, 0.9, { vel: v, grow: 1 }); }
    this.light.position.copy(pos).setY(1.5); this.light.intensity = 40; this.light.distance = 25; this.lightT = 0.2;
  }
  // rising smoke columns from burning wrecks: one Points draw call for all of them
  addSmoke(sources) {
    sources = sources.concat([0, 1, 2, 3].map(() => new THREE.Vector3(0, -500, 0))); this.dynStart = sources.length - 4;
    const per = 14, n = sources.length * per;
    const pos = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { map: { value: this.smokeTex }, scale: { value: 600 } },
      vertexShader: 'attribute float size; attribute float alpha; varying float vA; uniform float scale; void main(){ vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = size*scale/-mv.z; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(c.rgb*0.55, c.a*vA); }',
    });
    mat.userData.outlineParameters = { visible: false };
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; this.scene.add(pts);
    this.smoke = { pts, g, sources, per, ages: Array.from({ length: n }, (_, i) => (i % per) / per * 7), life: 7, drift: new THREE.Vector3(1.1, 0, 0.5) };
    this.updateSmoke(0);
  }
  addDynamicSmoke(pos) { const s = this.smoke; if (!s) return; for (let i = this.dynStart; i < s.sources.length; i++) if (s.sources[i].y < -100) { s.sources[i].copy(pos); return; } }
  trail(pos) { this.sprite(this.smokeTex, pos, 0.5 + Math.random() * 0.3, 1.2, { grow: 2.5, vel: this._v.set((Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4) }); }
  updateSmoke(dt) {
    const s = this.smoke; if (!s) return;
    const P = s.g.attributes.position.array, S = s.g.attributes.size.array, A = s.g.attributes.alpha.array;
    for (let i = 0; i < s.ages.length; i++) {
      let a = s.ages[i] += dt; if (a > s.life) a = s.ages[i] -= s.life;
      const src = s.sources[Math.floor(i / s.per)], k = a / s.life;
      const wob = Math.sin(i * 12.9 + a * 0.8) * 0.6;
      P[i * 3] = src.x + s.drift.x * a * a * 0.35 + wob; P[i * 3 + 1] = src.y + a * 2.2; P[i * 3 + 2] = src.z + s.drift.z * a * a * 0.35;
      S[i] = 1.2 + k * 6; A[i] = Math.min(1, a * 2) * (1 - k) * 0.75;
    }
    s.g.attributes.position.needsUpdate = s.g.attributes.size.needsUpdate = s.g.attributes.alpha.needsUpdate = true;
  }
  update(dt) {
    this.updateSmoke(dt);
    if (this.lightT > 0) { this.lightT -= dt; if (this.lightT <= 0) { this.light.intensity = 0; this.light.distance = 8; } }
    for (const tr of this.trPool) { if (!tr.live) continue; tr.t += dt; const k = tr.t / tr.life; if (k >= 1) { tr.live = false; tr.o.visible = false; } else tr.o.material.opacity = 0.9 * (1 - k); }
    let w = 0; const items = this.items;
    for (let i = 0; i < items.length; i++) { // compact in place, no splice
      const it = items[i]; it.t += dt; const k = it.t / it.life;
      if (k >= 1) { it.live = false; it.o.visible = false; this.spFree.push(it); continue; }
      if (it.moving) { it.o.position.addScaledVector(it.vel, dt); it.vel.multiplyScalar(1 - 2.5 * dt); it.vel.y += it.rise * dt - (it.rise ? 0 : 2 * dt); }
      if (it.grow) it.o.scale.setScalar(it.size * (1 + it.grow * k));
      it.o.material.opacity = it.fade ? 1 - k * k : 1;
      items[w++] = it;
    }
    items.length = w;
  }
}
