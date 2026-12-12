// "What your cat's tail is really saying" — tail translator short.
// Units: centimetres, y up. Living-room floor in late-afternoon sun; an orange tabby shows 8 tail positions.
// Same look as the other episodes: toon ramp + ink outlines + PS2 post (ink.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createInk } from './ink.js';

const W = 1080, H = 1920, EP = './ep/cat';
const SEGS = await fetch(`${EP}/lines.json`).then(r => r.json());
export const DURATION = SEGS.at(-1).e + 1.8;

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const lin = (a, b, t) => clamp((t - a) / (b - a));
const outBack = x => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const col = c => new THREE.Color(c);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- renderer ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const overlay = document.createElement('canvas'); overlay.width = W; overlay.height = H; stage.appendChild(overlay);
const ctx = overlay.getContext('2d');
const scene = new THREE.Scene(); scene.background = col('#f6e3c4');
const camera = new THREE.PerspectiveCamera(38, W / H, 1, 3000);

// ---------- builders ----------
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...extra });
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function mesh(geo, m, x = 0, y = 0, z = 0, parent = scene) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
const box = (w, h, d, m, x, y, z, r = 0, p = scene) => mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
const ball = (r, m, x, y, z, p = scene, seg = 24) => mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * .75)), m, x, y, z, p);

// ---------- living room ----------
const floorTex = canvasTex(512, 512, (g, w, h) => {
  for (let r = 0; r < 8; r++) {
    g.fillStyle = ['#c9935f', '#c08a57', '#cf9b68', '#c58f5b'][r % 4]; g.fillRect(0, r * 64, w, 64);
    g.fillStyle = '#9d6c40'; g.fillRect(0, r * 64 + 62, w, 2); g.fillRect((r * 197) % w, r * 64, 2, 64); g.fillRect((r * 197 + 256) % w, r * 64, 2, 64);
  }
}, [4, 4]);
mesh(new THREE.PlaneGeometry(800, 800), std('#ffffff', { map: floorTex }), 0, 0, 0).rotation.x = -Math.PI / 2;
const wallTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#f6e3c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#efd8b3'; g.fillRect(0, 0, 6, h); }, [40, 1]);
mesh(new THREE.PlaneGeometry(800, 400), std('#ffffff', { map: wallTex }), 0, 200, -130);
box(800, 12, 3, std('#fff8ec'), 0, 6, -128.5);
// round rug
const rugTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#e9b949'; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
  for (const [r, c] of [[220, '#f3d27a'], [200, '#e9b949'], [120, '#d99a3a'], [100, '#e9b949']]) { g.strokeStyle = c; g.lineWidth = 12; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
});
const rug = mesh(new THREE.CircleGeometry(80, 64), std('#ffffff', { map: rugTex, transparent: true }), 0, .25, 0); rug.rotation.x = -Math.PI / 2;
// sofa
const sofaM = std('#4d78a8'), sofaD = std('#3f6590');
const sofa = new THREE.Group(); sofa.position.set(-20, 0, -100); scene.add(sofa);
box(180, 22, 80, sofaD, 0, 20, 0, 5, sofa); box(180, 60, 22, sofaM, 0, 52, -29, 8, sofa);
box(26, 46, 80, sofaM, -90, 34, 0, 8, sofa); box(26, 46, 80, sofaM, 90, 34, 0, 8, sofa);
for (const x of [-44, 44]) box(86, 14, 60, std('#5a86b8'), x, 37, 6, 6, sofa);
box(40, 30, 10, std('#f08a5d'), -55, 60, -14, 5, sofa).rotation.z = .15;
for (const x of [-82, 82]) for (const z of [-30, 30]) box(5, 9, 5, std('#6b4a2e'), x, 4.5, z, 1, sofa);
// window with sky + sun
const WIN = { x: 120, y: 150, w: 90, h: 110 };
const skyMat = new THREE.ShaderMaterial({
  uniforms: { top: { value: col('#8ccbea') }, bot: { value: col('#fbe1b0') } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 top, bot; varying vec2 vUv;
    void main(){ vec3 c = mix(bot, top, smoothstep(.1, 1., vUv.y));
      float sun = smoothstep(.13, .1, distance(vUv, vec2(.3, .32))); c = mix(c, vec3(1., .93, .7), sun);
      if (vUv.y < .16 + .05*sin(vUv.x*7.)) c = vec3(.45,.66,.4);
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }` });
mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), skyMat, WIN.x, WIN.y, -129.6);
const frameM = std('#fffaf0');
box(WIN.w + 10, 5, 6, frameM, WIN.x, WIN.y + WIN.h / 2 + 2.5, -127); box(WIN.w + 16, 4, 12, frameM, WIN.x, WIN.y - WIN.h / 2 - 2, -124);
box(5, WIN.h + 10, 6, frameM, WIN.x - WIN.w / 2 - 2.5, WIN.y, -127); box(5, WIN.h + 10, 6, frameM, WIN.x + WIN.w / 2 + 2.5, WIN.y, -127);
box(3, WIN.h, 3, frameM, WIN.x, WIN.y, -128);
// curtains
for (const s of [-1, 1]) box(18, WIN.h + 30, 3, std('#e9806b'), WIN.x + s * (WIN.w / 2 + 14), WIN.y - 5, -125, 1.5);
// side table + lamp, books
box(40, 4, 40, std('#8a5a36'), -150, 50, -60, 1); for (const x of [-166, -134]) for (const z of [-76, -44]) box(3, 48, 3, std('#8a5a36'), x, 24, z);
mesh(new THREE.CylinderGeometry(6, 7, 26, 20), std('#7fb7a5'), -150, 65, -60);
mesh(new THREE.CylinderGeometry(10, 16, 18, 24, 1, true), std('#fff2d8', { side: THREE.DoubleSide }), -150, 86, -60);
// cat toys on the rug: a ball of yarn and a feather wand (used in "swish")
const yarn = ball(4, std('#e2557a'), 38, 4, 20);
const feather = new THREE.Group(); scene.add(feather);
mesh(new THREE.CylinderGeometry(.4, .4, 60, 8), std('#a9764a'), 0, 30, 0, feather).rotation.z = .9;
const fth = mesh(new THREE.ConeGeometry(3, 12, 10), std('#5ab7e8'), 24, 13, 0, feather); fth.rotation.z = 2.4;
// human leg (for "wrap")
const leg = new THREE.Group(); scene.add(leg);
mesh(new THREE.CylinderGeometry(7, 6.2, 80, 24), std('#4a6fa5'), 0, 52, 0, leg);
const foot = box(11, 8, 26, std('#f2f2f2'), 0, 4, 6, 3.5, leg);
mesh(new THREE.CylinderGeometry(6.4, 6.4, 8, 24), std('#f2f2f2'), 0, 11, 0, leg);
// Poly Haven CC0 plant
try {
  const g = (await new GLTFLoader().loadAsync('./assets/models/potted_plant_04/potted_plant_04.gltf')).scene;
  const bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(V(0, 0, 0)), k = 110 / sz.y;
  g.scale.setScalar(k); g.position.set(70 - (bb.min.x + sz.x / 2) * k, -bb.min.y * k, -110 - (bb.min.z + sz.z / 2) * k);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(g);
} catch (e) { console.warn('plant missing', e); }

// ---------- the cat ----------
const furTex = canvasTex(256, 128, (g, w, h) => {      // orange tabby stripes
  g.fillStyle = '#f0a04b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e38a3a';
  for (let x = 6; x < w; x += 20) { g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 10, h * .35, x - 2, h * .7); g.lineTo(x + 8, h * .7); g.quadraticCurveTo(x + 18, h * .35, x + 10, 0); g.fill(); }
});
const tailTex = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#f0a04b'; g.fillRect(0, 0, w, h); g.fillStyle = '#d4752a'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h); }, [6, 1]);
const furM = std('#ffffff', { map: furTex }), plainFur = std('#f0a04b'), creamM = std('#fff3df'), pinkM = std('#f4a2a8'), darkM = std('#2a1a12');
const eyeM = new THREE.MeshPhysicalMaterial({ color: '#9ccf4a', roughness: .15, clearcoat: 1 }), pupilM = new THREE.MeshBasicMaterial({ color: '#0b0b0b' });
const cat = new THREE.Group(); scene.add(cat);
const torsoG = new THREE.Group(); cat.add(torsoG);
const torso = ball(1, furM, 0, 0, 0, torsoG, 36); torso.scale.set(17, 9.5, 9);
const chest = ball(1, creamM, 10, -2, 0, torsoG, 24); chest.scale.set(7, 7.5, 7);
const legs = [];
for (const [x, z] of [[10, 5], [10, -5], [-11, 5.5], [-11, -5.5]]) {
  const lg = new THREE.Group(); lg.position.set(x, -3, z); torsoG.add(lg);
  const upper = mesh(new THREE.CapsuleGeometry(3.2, 6, 6, 12), plainFur, 0, -5, 0, lg);
  const paw = ball(1, creamM, 1, -9.6, 0, lg, 14); paw.scale.set(3.6, 2.2, 3.2);
  legs.push(lg);
}
const headG = new THREE.Group(); headG.position.set(18, 8, 0); torsoG.add(headG);
const head = ball(1, furM, 0, 0, 0, headG, 32); head.scale.set(9, 8.2, 9.4);
const muzzle = ball(1, creamM, 6.2, -2.6, 0, headG, 20); muzzle.scale.set(3.4, 2.8, 4.4);
const nose = mesh(new THREE.ConeGeometry(1, 1.4, 3), pinkM, 9.3, -1.2, 0, headG); nose.rotation.set(0, 0, -Math.PI / 2);
const ears = [-1, 1].map(s => {
  const e = new THREE.Group(); e.position.set(-.5, 6.2, s * 4.6); headG.add(e);
  const outer = mesh(new THREE.ConeGeometry(3.2, 6.5, 4), plainFur, 0, 2.8, 0, e); outer.rotation.y = Math.PI / 4;
  const inner = mesh(new THREE.ConeGeometry(2, 4.2, 4), pinkM, .9, 2.2, 0, e); inner.rotation.y = Math.PI / 4;
  e.userData.side = s; return e;
});
const eyes = [-1, 1].map(s => {
  const eg = new THREE.Group(); eg.position.set(6.3, 1.7, s * 3.7); headG.add(eg);
  const white = ball(1, eyeM, 0, 0, 0, eg, 20); white.scale.set(1.2, 2, 2.1);
  const pupil = ball(1, pupilM, .9, 0, 0, eg, 14); pupil.scale.set(.5, 1.7, .55);
  const glint = ball(.35, new THREE.MeshBasicMaterial({ color: '#fff' }), 1.25, .8, s * -.4, eg, 8);
  return { eg, pupil };
});
const whiskers = [];
for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
  const w = mesh(new THREE.CylinderGeometry(.08, .08, 11, 4), darkM, 8, -2.6 + i * .7, s * 7.2, headG);
  w.rotation.set(s * (Math.PI / 2 - .15 + i * .12), 0, 0); whiskers.push(w);
}
// tail: a tapered tube rebuilt every frame from a parametric curve
const tailMesh = mesh(new THREE.BufferGeometry(), std('#ffffff', { map: tailTex }));
const TAIL_BASE = V(-16, 3, 0);   // in torso space
function buildTail(pts, radius) {
  const curve = new THREE.CatmullRomCurve3(pts), SEG = 80, RAD = 14;
  const g = new THREE.TubeGeometry(curve, SEG, radius, RAD, false), pos = g.attributes.position;
  for (let j = 0; j <= SEG; j++) {
    const u = j / SEG, c = curve.getPointAt(u), k = lerp(1, .55, u) * (u > .93 ? lerp(1, .25, (u - .93) / .07) : 1);
    for (let r = 0; r <= RAD; r++) { const i = j * (RAD + 1) + r; pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * k, c.y + (pos.getY(i) - c.y) * k, c.z + (pos.getZ(i) - c.z) * k); }
  }
  g.computeVertexNormals(); tailMesh.geometry.dispose(); tailMesh.geometry = g;
}
// tail shapes, all in torso space; t = time
const TAILS = {
  rest:   (u, t) => V(-16 - u * 26, 3 - u * 10 + Math.sin(u * 3) * 2, Math.sin(u * 2.5 + t) * 4 * u),
  up:     (u, t) => V(-16 - Math.sin(u * 1.4) * 6, 3 + u * 34, Math.sin(t * 1.5) * u * 1.5),
  hook:   (u, t) => { const a = u < .7 ? 0 : (u - .7) / .3; return V(-17 - u * 3 + Math.sin(a * 2.6) * 7, 3 + Math.min(u, .7) * 46 + Math.sin(a * 2.6) * 5 - a * a * 6, 0); },
  quiver: (u, t) => V(-16 - Math.sin(u * 1.4) * 5 + Math.sin(t * 70) * u * 1.1, 3 + u * 34, Math.cos(t * 63) * u * 1.1),
  swish:  (u, t) => V(-16 - u * 28, 3 - u * 12 + u * u * 6, Math.sin(t * 2.2 - u * 2.2) * u * 16),
  thump:  (u, t) => V(-16 - u * 28, 3 - u * 12 - Math.max(0, Math.sin(t * 11)) * u * 3, Math.sin(t * 11 - u * 1.4) * u * 20),
  puff:   (u, t) => V(-16 - Math.sin(u * 2) * 8, 4 + Math.sin(u * 1.5) * 30, Math.sin(t * 9) * u * 1.5),
  tuck:   (u, t) => { const a = u * Math.PI * .95; return V(-14 + Math.sin(a) * -4 + u * 26, -8 - u * 1.5, Math.sin(a) * 13); },
  wrap:   (u, t) => null,   // computed in world space around the leg (see stage)
};

// pose the whole cat. o: { x, z, yaw, crouch, arch, puff, earsBack, pupil, headTurn, tail, tailB, mix, step }
function poseCat(t, o) {
  const { x = 0, z = 0, yaw = 0, crouch = 0, arch = 0, puff = 0, earsBack = 0, pupil = 0, headTurn = .5, tail = 'rest', tailB = null, mix = 0, step = 0, blinkOff = 0 } = o;
  const legLen = 12 * (1 - crouch * .45) + arch * 4;
  cat.position.set(x, 0, z); cat.rotation.y = yaw - .55;
  torsoG.position.set(0, legLen + 3 + Math.sin(t * 3) * .15 + arch * 3, 0);
  torsoG.rotation.z = -crouch * .05;
  torso.scale.set(17 - arch * 2, 9.5 + arch * 3 + puff * 1.5, 9 + puff * 2);
  torso.position.y = arch * 4;
  legs.forEach((lg, i) => {
    const sw = Math.sin(t * 9 + (i === 0 || i === 3 ? 0 : Math.PI)) * step;
    lg.rotation.z = sw * .45; lg.scale.y = 1 - crouch * .45 + arch * .25;
  });
  headG.rotation.set(0, headTurn * .9, -crouch * .2 + Math.sin(t * 1.3) * .03);
  headG.position.y = 8 - crouch * 4;
  ears.forEach(e => { e.rotation.set(-e.userData.side * (.15 + earsBack * 1.0), 0, earsBack * .9); });
  const blink = ((t + blinkOff) % 3.7) > 3.58 ? .1 : 1;
  eyes.forEach(e => { e.pupil.scale.set(.5 + pupil * .5, 1.7 * blink, .55 + pupil * 1.5); e.eg.scale.y = blink; });
  // tail
  cat.updateMatrixWorld(true);
  const f = TAILS[tail], fb = tailB ? TAILS[tailB] : null, pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14; let p = f(u, t); if (fb) p.lerp(fb(u, t), mix);
    p = torsoG.localToWorld(p.clone()); pts.push(p);
  }
  return pts;
}
function setTail(pts, puff = 0) { buildTail(pts, 2.4 + puff * 3.4); }

// ---------- lights: low golden sun through the window ----------
const hemi = new THREE.HemisphereLight('#fff6e6', '#d9b48a', 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd9a0', 1.5);
sun.position.set(180, 160, -60); sun.target.position.set(0, 10, 0); scene.add(sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 6; sun.shadow.blurSamples = 16; sun.shadow.bias = -.0006; sun.shadow.normalBias = .3;
Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 700 }); scene.add(sun);
const patchTex = canvasTex(256, 256, (g, w, h) => {
  const grd = g.createRadialGradient(128, 128, 30, 128, 128, 128); grd.addColorStop(0, '#fff'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out'; g.fillRect(124, 0, 8, h);
});
const sunPatch = new THREE.Mesh(new THREE.PlaneGeometry(110, 150), new THREE.MeshBasicMaterial({ map: patchTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffcf8a', opacity: .3 }));
sunPatch.rotation.set(-Math.PI / 2, 0, -.6); sunPatch.position.set(40, .5, -10); sunPatch.renderOrder = 3; scene.add(sunPatch);

// ---------- toon + ink ----------
const ramp = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const cache = new Map();
function toonify(root) {
  root.traverse(o => {
    if (!o.isMesh || !o.material || o.material.isShaderMaterial || o.material.isMeshBasicMaterial) return;
    const m = o.material; if (m.isMeshToonMaterial) return;
    if (m.transparent && !(m.map && m.map.format === THREE.RGBAFormat) && !m.alphaTest) return;
    if (!cache.has(m)) cache.set(m, new THREE.MeshToonMaterial({ color: m.color, map: m.map || null, gradientMap: ramp, side: m.side, alphaTest: m.alphaTest || (m.transparent ? .5 : 0) }));
    o.material = cache.get(m);
  });
}
toonify(scene);
const noInk = [sunPatch];
const PS2 = !new URLSearchParams(location.search).has('clean');
const ink = createInk(renderer, W, H, { thickness: 1.6, ps2: PS2 ? 1 : 0 });

// ---------- overlay ----------
const META = {
  up: ['STRAIGHT UP', 'HAPPY', '#46c46a'], hook: ['QUESTION MARK', 'PLAYFUL', '#3fa7e0'], quiver: ['UP + QUIVERING', 'EXCITED', '#f2b134'],
  swish: ['SLOW SWISH', 'FOCUSED', '#8c6be0'], thump: ['FAST THUMP', 'ANNOYED', '#f07b3a'], puff: ['BOTTLE BRUSH', 'SCARED', '#e8484a'],
  tuck: ['TUCKED UNDER', 'NERVOUS', '#8a96a8'], wrap: ['WRAPPED AROUND YOU', 'LOVE', '#ef6aa6'],
};
const font = (w, px) => `${w} ${px}px "Poppins", sans-serif`;
const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const proj = p => { const v = p.clone().project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
function drawOverlay(t, seg, idx) {
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // header
  const hk = outBack(lin(.2, .6, t));
  ctx.save(); ctx.translate(W / 2, 120); ctx.scale(hk, hk);
  ctx.font = font(800, 46); const hw = ctx.measureText('TAIL TRANSLATOR').width + 90;
  ctx.fillStyle = '#2b1a12'; rr(-hw / 2 - 6, -42, hw + 12, 84, 42); ctx.fill();
  ctx.fillStyle = '#ffd23f'; rr(-hw / 2, -36, hw, 72, 36); ctx.fill();
  ctx.fillStyle = '#2b1a12'; ctx.fillText('TAIL TRANSLATOR', 0, 3); ctx.restore();
  if (seg.id === 'intro') {
    const a = outBack(lin(seg.s + .3, seg.s + .8, t));
    ctx.save(); ctx.translate(W / 2, 330); ctx.scale(a, a); ctx.rotate(-.04); ctx.lineJoin = 'round';
    ctx.font = font(800, 104); ctx.lineWidth = 22; ctx.strokeStyle = '#2b1a12';
    ctx.strokeText('WHAT IS MY', 0, -60); ctx.fillStyle = '#fff'; ctx.fillText('WHAT IS MY', 0, -60);
    ctx.strokeText('TAIL SAYING?', 0, 60); ctx.fillStyle = '#ff9a3c'; ctx.fillText('TAIL SAYING?', 0, 60);
    ctx.restore();
  }
  const meta = META[seg.id];
  if (meta) {
    // step counter + title + mood pill
    const k = outBack(lin(seg.s, seg.s + .35, t));
    ctx.save(); ctx.translate(W / 2, 270); ctx.scale(k, k);
    ctx.font = font(700, 38); ctx.fillStyle = 'rgba(43,26,18,.75)'; ctx.fillText(`${idx} / 8`, 0, -40);
    ctx.font = font(800, 92); const tw0 = ctx.measureText(meta[0]).width; if (tw0 > 960) ctx.font = font(800, Math.floor(92 * 960 / tw0));
    ctx.lineJoin = 'round'; ctx.lineWidth = 20; ctx.strokeStyle = '#2b1a12';
    ctx.strokeText(meta[0], 0, 40); ctx.fillStyle = '#fff'; ctx.fillText(meta[0], 0, 40);
    ctx.restore();
    const mk = outBack(lin(seg.s + .5, seg.s + .8, t));
    if (mk > 0) {
      ctx.save(); ctx.translate(W / 2, 395); ctx.scale(mk, mk);
      ctx.font = font(800, 46); const mw = ctx.measureText(meta[1]).width + 70;
      ctx.fillStyle = '#2b1a12'; rr(-mw / 2 - 5, -36, mw + 10, 72, 36); ctx.fill();
      ctx.fillStyle = meta[2]; rr(-mw / 2, -31, mw, 62, 31); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(meta[1], 0, 3); ctx.restore();
    }
    // speech bubble from the cat's head
    const bk = lin(seg.s + (seg.e - seg.s) * .35, seg.s + (seg.e - seg.s) * .35 + .3, t);
    if (bk > 0 && seg.bubble) {
      const hp = headG.localToWorld(V(2, 12, 0)); let [sx, sy] = proj(hp);
      sx = clamp(sx, 330, W - 330); sy = clamp(sy - 120, 560, 1250);
      ctx.save(); ctx.translate(sx, sy); const s = outBack(bk); ctx.scale(s, s); ctx.rotate(-.03);
      ctx.font = font(800, 62); const bw = Math.min(620, ctx.measureText(seg.bubble).width + 80);
      ctx.fillStyle = '#2b1a12'; rr(-bw / 2 - 6, -62, bw + 12, 124, 46); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-40, 50); ctx.lineTo(10, 50); ctx.lineTo(-30, 110); ctx.fill();
      ctx.fillStyle = '#fff'; rr(-bw / 2, -56, bw, 112, 40); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-34, 50); ctx.lineTo(2, 50); ctx.lineTo(-27, 96); ctx.fill();
      ctx.fillStyle = '#2b1a12'; ctx.fillText(seg.bubble, 0, 4); ctx.restore();
    }
  }
  // captions: the 2-word chunk that contains the word being spoken (real word timings)
  const ws = seg.words || [];
  let wi = ws.findIndex(w => t < w.e + .08); if (wi < 0) wi = ws.length - 1;
  if (ws.length && t >= ws[0].s - .1 && t < seg.e + .25) {
    const a = Math.floor(wi / 2) * 2, text = ws.slice(a, a + 2).map(w => w.w.toLowerCase().replace(/[.,!?]/g, '')).join(' ');
    ctx.font = font(600, 80); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#fff'; ctx.fillText(text, W / 2, 1520); ctx.shadowColor = 'transparent';
  }
  // outro call-to-action
  if (t > SEGS.at(-1).e - .6) {
    const k = outBack(lin(SEGS.at(-1).e - .6, SEGS.at(-1).e - .2, t));
    ctx.save(); ctx.translate(W / 2, 1700); ctx.scale(k, k);
    ctx.font = font(800, 52); const w = ctx.measureText('FOLLOW FOR MORE PET TRANSLATIONS').width + 70;
    ctx.fillStyle = '#2b1a12'; rr(-w / 2, -44, w, 88, 44); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.fillText('FOLLOW FOR MORE PET TRANSLATIONS', 0, 3); ctx.restore();
  }
}

// ---------- staging ----------
const cam = (p0, p1, q0, q1, k) => ({ p: V(...p0).lerp(V(...p1), k), q: V(...q0).lerp(V(...q1), k) });
const SIDE = (k, dx = 0, zoom = 1) => cam([dx + 10, 34, 150 * zoom], [dx + 4, 32, 135 * zoom], [dx - 4, 24, 0], [dx - 4, 24, 0], k);   // side-on: tail silhouette reads best
let prevTail = 'rest';
const STAGES = {
  intro(t, u, s) {
    // cat strolls onto the rug and stops, tail relaxed, then looks at camera
    const walk = ss(0, 2.6, u), x = lerp(-70, 0, walk);
    const pts = poseCat(t, { x, yaw: 0, step: walk < 1 ? 1 : 0, tail: 'rest', headTurn: ss(2.4, 3.2, u) * .6 });
    setTail(pts); yarn.visible = true; feather.visible = false; leg.visible = false;
    return cam([20, 60, 190], [10, 40, 150], [0, 22, 0], [0, 24, 0], ss(0, s.e - s.s, u));
  },
  up(t, u) { setTail(poseCat(t, { tail: 'rest', tailB: 'up', mix: ss(.2, 1, u), headTurn: .55 })); return SIDE(ss(0, 4.5, u)); },
  hook(t, u) { setTail(poseCat(t, { tail: 'up', tailB: 'hook', mix: ss(0, .8, u), headTurn: .6 + Math.sin(t * 2) * .15 })); return cam([-60, 40, 130], [-50, 38, 118], [-14, 34, 0], [-14, 34, 0], ss(0, 5, u)); },
  quiver(t, u) {
    // dinner bowl appears; tail quivers
    setTail(poseCat(t, { tail: 'hook', tailB: 'quiver', mix: ss(0, .6, u), headTurn: .2, pupil: .3 }));
    return cam([-64, 52, 118], [-58, 48, 108], [-8, 28, 0], [-8, 30, 0], ss(0, 5, u));
  },
  swish(t, u) {
    // low hunting crouch, eyes locked on the feather wand
    feather.visible = true; feather.position.set(52 + Math.sin(t * 1.7) * 6, 0, 14); feather.rotation.y = .3;
    const pts = poseCat(t, { tail: 'quiver', tailB: 'swish', mix: ss(0, .7, u), crouch: ss(0, 1, u) * .55, headTurn: .1, pupil: .8 });
    setTail(pts); yarn.visible = false;
    return cam([-110, 46, 120], [-100, 40, 108], [10, 16, 4], [12, 16, 4], ss(0, 6.5, u));
  },
  thump(t, u) {
    const pts = poseCat(t, { tail: 'swish', tailB: 'thump', mix: ss(0, .4, u), earsBack: ss(.2, .8, u) * .7, headTurn: .9, pupil: .4 });
    setTail(pts);
    return cam([-100, 40, 92], [-92, 36, 84], [-12, 18, 0], [-12, 18, 0], ss(0, 4.5, u));
  },
  puff(t, u) {
    const p = ss(0, .6, u);
    const pts = poseCat(t, { tail: 'thump', tailB: 'puff', mix: p, arch: p, puff: p, earsBack: p, pupil: 1, headTurn: .7 });
    setTail(pts, p);
    return SIDE(ss(0, 4.5, u), 0, .95);
  },
  tuck(t, u) {
    const p = ss(0, .8, u);
    const pts = poseCat(t, { tail: 'puff', tailB: 'tuck', mix: p, crouch: p * .9, earsBack: p * .6, pupil: .5, headTurn: .4 * (1 - p) + .2 });
    setTail(pts, (1 - p) * .2);
    return cam([60, 40, 110], [54, 36, 100], [-4, 12, 0], [-4, 12, 0], ss(0, 6, u));
  },
  wrap(t, u, s) {
    // the cat walks up to a leg and the tail curls around it
    leg.visible = true; leg.position.set(14, 0, -10);
    const walk = ss(0, 1.4, u), x = lerp(-30, 6, walk);
    poseCat(t, { x, z: 6, yaw: 0, step: walk < 1 ? 1 : 0, tail: 'up', headTurn: .7 * ss(1.4, 2, u) });
    torsoG.updateMatrixWorld(true);
    const base = torsoG.localToWorld(TAIL_BASE.clone()), w = ss(1.2, 2.6, u), pts = [];
    for (let i = 0; i <= 14; i++) {
      const v = i / 14, upP = torsoG.localToWorld(V(-16 - Math.sin(v * 1.4) * 6, 3 + v * 34, 0));
      const ang = -1.2 + v * Math.PI * 1.7, R = 9.5;                        // spiral around the leg
      const sp = V(14 + Math.cos(ang) * R, base.y + 2 + v * 14, -10 + Math.sin(ang) * R + 4);
      pts.push(upP.lerp(i === 0 ? base : sp, i === 0 ? 1 : w));
    }
    setTail(pts);
    return cam([60, 60, 140], [40, 50, 120], [6, 28, 0], [8, 32, 0], ss(0, s.e - s.s + 1.8, u));
  },
};

// ---------- timeline ----------
export function renderAt(t) {
  let idx = SEGS.findIndex((s, i) => t < (SEGS[i + 1] ? SEGS[i + 1].s - .12 : 1e9)); if (idx < 0) idx = SEGS.length - 1;
  const seg = SEGS[idx], u = t - seg.s + .12 * (idx > 0);
  yarn.visible = true; feather.visible = false; leg.visible = false;
  const v = STAGES[seg.id](t, Math.max(0, u), seg);
  const whip = 1 - lin(0, .2, u);
  camera.position.copy(v.q).addScaledVector(v.p.clone().sub(v.q), 1.55); camera.position.x += whip * 12; camera.lookAt(v.q);
  ink(scene, camera, noInk, Math.round(t * 30));
  drawOverlay(t, seg, idx);
  const flash = idx > 0 ? 1 - lin(0, .12, u) : 0;
  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * .6})`; ctx.fillRect(0, 0, W, H); }
  const fade = Math.min(lin(0, .3, t), 1 - lin(DURATION - .6, DURATION, t));
  if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H); }
}
const comp = document.createElement('canvas'); comp.width = W; comp.height = H; const cctx = comp.getContext('2d');
window.frameAt = t => { renderAt(t); cctx.drawImage(renderer.domElement, 0, 0); cctx.drawImage(overlay, 0, 0); return comp.toDataURL('image/jpeg', .95); };
window.DURATION = DURATION;
if (new URLSearchParams(location.search).has('render')) { document.body.classList.add('render'); window.ready = true; }
else {
  const fit = () => document.documentElement.style.setProperty('--s', Math.min(innerWidth / W, innerHeight / H)); fit(); addEventListener('resize', fit);
  let t0 = performance.now(), audio = null;
  addEventListener('click', () => { audio = audio || new Audio(`${EP}/mix.wav`); audio.currentTime = 0; audio.play(); t0 = performance.now(); });
  const loop = () => { renderAt(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(loop); }; loop();
}
