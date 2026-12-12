// "6 hamster myths (and 1 truth)" — myth vs fact short.
// Units: centimetres, y up. A big bin enclosure on a desk; camera mostly at hamster height.
// Same look as the snake short: toon ramp + ink outlines + PS2 post (see ink.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createInk } from './ink.js';

const W = 1080, H = 1920;
const EP = './ep/hamster';
const SEGS = await fetch(`${EP}/lines.json`).then(r => r.json());
export const DURATION = SEGS[SEGS.length - 1].e + 1.6;
const SEG = id => SEGS.find(s => s.id === id);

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
const scene = new THREE.Scene();
scene.background = col('#f2d3b8');
const camera = new THREE.PerspectiveCamera(40, W / H, 1, 2000);
const camTarget = V(0, 92, 0);

// ---------- materials / builders ----------
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...extra });
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function mesh(geo, material, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const box = (w, h, d, m, x, y, z, r = 0, parent = scene) => mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
const ball = (r, m, x, y, z, parent = scene, seg = 24) => mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * .75)), m, x, y, z, parent);

// ---------- room ----------
const DESK_Y = 75;
const wallTex = canvasTex(128, 128, (g, w, h) => {           // soft polka wallpaper
  g.fillStyle = '#f2d3b8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ecc6a6';
  for (const [x, y] of [[32, 32], [96, 96], [96, 32], [32, 96]]) { g.beginPath(); g.arc(x + ((x + y) % 64 ? 0 : 0), y, 6, 0, 7); g.fill(); }
}, [24, 8]);
const wall = mesh(new THREE.PlaneGeometry(500, 400), std('#ffffff', { map: wallTex }), 0, 150, -65);
mesh(new THREE.PlaneGeometry(500, 500), std('#8f9fb2'), 0, 0, 0).rotation.x = -Math.PI / 2;
// window (day/dusk sky) on the back wall
const WIN = { x: -58, y: 150, w: 56, h: 70 };
const skyMat = new THREE.ShaderMaterial({
  uniforms: { top: { value: col('#7fc1ea') }, bot: { value: col('#d6eef8') }, hill: { value: col('#86b96a') }, stars: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 top, bot, hill; uniform float stars; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec3 c = mix(bot, top, smoothstep(.15, 1., vUv.y));
      vec2 g = floor(vUv*vec2(40., 50.)); float s = step(.985, h(g)) * stars * step(.35, vUv.y);
      c += s;
      if (vUv.y < .2 + .06*sin(vUv.x*6.)) c = hill;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }` });
mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), skyMat, WIN.x, WIN.y, -64.8);
const frameMat = std('#fbf6ec');
box(WIN.w + 8, 4, 5, frameMat, WIN.x, WIN.y + WIN.h / 2 + 2, -63); box(WIN.w + 8, 4, 8, frameMat, WIN.x, WIN.y - WIN.h / 2 - 2, -61);
box(4, WIN.h + 8, 5, frameMat, WIN.x - WIN.w / 2 - 2, WIN.y, -63); box(4, WIN.h + 8, 5, frameMat, WIN.x + WIN.w / 2 + 2, WIN.y, -63);
box(2.4, WIN.h, 3, frameMat, WIN.x, WIN.y, -63.5); box(WIN.w, 2.4, 3, frameMat, WIN.x, WIN.y + 6, -63.5);
// poster with a sunflower (hamster food!) on the wall
const poster = canvasTex(256, 320, (g, w, h) => {
  g.fillStyle = '#fff7e6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f2b632';
  for (let i = 0; i < 14; i++) { g.save(); g.translate(128, 140); g.rotate(i / 14 * Math.PI * 2); g.beginPath(); g.ellipse(0, -62, 16, 38, 0, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = '#6b4325'; g.beginPath(); g.arc(128, 140, 40, 0, 7); g.fill();
  g.fillStyle = '#5c8e45'; g.fillRect(122, 200, 12, 100);
});
box(36, 46, 2, std('#7c5a3c'), 40, 165, -64);
mesh(new THREE.PlaneGeometry(31, 41), std('#ffffff', { map: poster }), 40, 165, -62.9);

// desk + lamp
const deskTex = canvasTex(512, 128, (g, w, h) => {
  g.fillStyle = '#d9a671'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(120,70,30,${.05 + (i % 4) * .03})`; g.lineWidth = 2; g.beginPath(); g.moveTo(0, (i * 29) % h); g.bezierCurveTo(w * .3, (i * 29) % h + 6, w * .6, (i * 29) % h - 6, w, (i * 29) % h); g.stroke(); }
}, [2, 2]);
const deskMat = std('#ffffff', { map: deskTex });
box(200, 4, 90, deskMat, 0, DESK_Y - 2, -18, 1);
box(4, DESK_Y - 4, 4, deskMat, -95, (DESK_Y - 4) / 2, 22); box(4, DESK_Y - 4, 4, deskMat, 95, (DESK_Y - 4) / 2, 22);
const lamp = new THREE.Group(); lamp.position.set(76, DESK_Y, -40); scene.add(lamp);
const lampMat = std('#4f7fb0');
mesh(new THREE.CylinderGeometry(7, 8, 2, 24), lampMat, 0, 1, 0, lamp);
const arm = mesh(new THREE.CylinderGeometry(.9, .9, 40, 10), lampMat, 0, 21, 0, lamp); arm.rotation.z = .25;
const shade = mesh(new THREE.ConeGeometry(9, 12, 24, 1, true), std('#4f7fb0', { side: THREE.DoubleSide }), -6, 42, 0, lamp); shade.rotation.z = -.9;
const bulb = ball(3, new THREE.MeshBasicMaterial({ color: '#fff2c8' }), -9, 40, 0, lamp);

// ---------- enclosure (big clear bin) ----------
const EN = { w: 100, d: 50, h: 42 }, BED_Y = DESK_Y + 15;
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#e6f6ff', roughness: .05, transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false });
const panes = [];
for (const [w, h, d, x, y, z] of [[EN.w, EN.h, .5, 0, DESK_Y + EN.h / 2, EN.d / 2], [EN.w, EN.h, .5, 0, DESK_Y + EN.h / 2, -EN.d / 2],
  [.5, EN.h, EN.d, -EN.w / 2, DESK_Y + EN.h / 2, 0], [.5, EN.h, EN.d, EN.w / 2, DESK_Y + EN.h / 2, 0]]) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat); p.position.set(x, y, z); p.renderOrder = 10; scene.add(p); panes.push(p);
}
const rimMat = std('#f7f7f4');
box(EN.w + 3, 2.5, 3, rimMat, 0, DESK_Y + EN.h, EN.d / 2, .8); box(EN.w + 3, 2.5, 3, rimMat, 0, DESK_Y + EN.h, -EN.d / 2, .8);
box(3, 2.5, EN.d + 3, rimMat, -EN.w / 2, DESK_Y + EN.h, 0, .8); box(3, 2.5, EN.d + 3, rimMat, EN.w / 2, DESK_Y + EN.h, 0, .8);
const streakMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .22, depthWrite: false });
for (const [x, w] of [[-30, 4], [-25, 1.6], [28, 5]]) {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, EN.h * .7), streakMat); s.position.set(x, DESK_Y + EN.h / 2 + 3, EN.d / 2 + .4); s.rotation.z = -.3; s.renderOrder = 11; scene.add(s); panes.push(s);
}
// paper bedding: a slab plus scattered flakes on top
const bedTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#efe4cf'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { g.fillStyle = ['#e2d3b6', '#f8f1e2', '#d8c7a6'][i % 3]; g.fillRect(rand(i) * w, rand(i, 2) * h, 4 + rand(i, 3) * 8, 3 + rand(i, 4) * 4); }
}, [3, 2]);
box(EN.w - 1, 15, EN.d - 1, std('#ffffff', { map: bedTex }), 0, DESK_Y + 7.5, 0);
const flakes = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, .2, .8), std('#f4ead8'), 700);
{ const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 700; i++) {
    e.set(rand(i, 5) * .6, rand(i, 6) * 6, rand(i, 7) * .6); q.setFromEuler(e);
    m.compose(V(-48 + rand(i, 8) * 96, BED_Y + .1 + rand(i, 9) * .5, -23 + rand(i, 10) * 46), q, V(1 + rand(i, 11) * 1.5, 1, 1 + rand(i, 12)));
    flakes.setMatrixAt(i, m);
    flakes.setColorAt(i, col(['#f4ead8', '#fffaf0', '#e5d5b8'][i % 3]));
  } }
flakes.castShadow = flakes.receiveShadow = true; scene.add(flakes);
// wooden hide house
const hide = new THREE.Group(); hide.position.set(-34, BED_Y, -8); scene.add(hide);
const hideWood = std('#c58b55');
box(20, 12, 16, hideWood, 0, 6, 0, .6, hide);
const roofL = box(12, 1.6, 19, std('#9c6538'), -5, 14.6, 0, .4, hide); roofL.rotation.z = .55;
const roofR = box(12, 1.6, 19, std('#9c6538'), 5, 14.6, 0, .4, hide); roofR.rotation.z = -.55;
const door = mesh(new THREE.CircleGeometry(4, 24), new THREE.MeshBasicMaterial({ color: '#3a2416' }), 0, 5, 8.05, hide);
box(10, 3, .8, hideWood, 0, -0.2, 8.2, .3, hide).visible = false;

// Poly Haven CC0 plant on the desk
const gltf = new GLTFLoader();
try {
  const g = (await gltf.loadAsync('./assets/models/potted_plant_02/potted_plant_02.gltf')).scene;
  const bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(V(0, 0, 0)), k = 26 / sz.y;
  g.scale.setScalar(k); g.position.set(-80 - (bb.min.x + sz.x / 2) * k, DESK_Y - bb.min.y * k, -45 - (bb.min.z + sz.z / 2) * k);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(g);
} catch (e) { console.warn('plant model missing', e); }

// ---------- hamster ----------
function makeHamster(fur = '#e7a04f', cream = '#fbeedd') {
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); root.add(body);
  const furM = std(fur), creamM = std(cream), pink = std('#f2a7a7'), black = new THREE.MeshPhysicalMaterial({ color: '#0d0b0b', roughness: .1, clearcoat: 1 });
  const torso = ball(1, furM, 0, 4.6, 0, body, 32); torso.scale.set(7.2, 5, 5.4);
  const belly = ball(1, creamM, .6, 3.4, 0, body, 28); belly.scale.set(6.2, 3.8, 4.7);
  const headG = new THREE.Group(); headG.position.set(5.6, 6.2, 0); body.add(headG);
  const head = ball(1, furM, 0, 0, 0, headG, 32); head.scale.set(4.4, 4, 4.3);
  const face = ball(1, creamM, 1.9, -1.2, 0, headG, 24); face.scale.set(2.8, 2.5, 3.2);
  const cheeks = [-1, 1].map(s => { const c = ball(1, creamM, 1.4, -1.4, s * 2.6, headG, 20); c.scale.set(2, 1.9, 1.7); return c; });
  const ears = [-1, 1].map(s => {
    const e = ball(1, furM, -1, 3.6, s * 2.5, headG, 16); e.scale.set(.6, 1.6, 1.5);
    const inner = ball(1, pink, .35, 3.6, s * 2.5, headG, 12); inner.scale.set(.3, 1.1, 1); return [e, inner];
  });
  const eyes = [-1, 1].map(s => { const e = ball(.95, black, 3.1, .9, s * 2.1, headG, 16); return e; });
  const glints = [-1, 1].map(s => ball(.28, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 3.85, 1.35, s * 2.35, headG, 8));
  const nose = ball(.6, pink, 4.6, -.4, 0, headG, 12);
  const teeth = [-1, 1].map(s => box(.5, 1, .45, std('#fffdf5'), 4.3, -2.2, s * .28, 0, headG));
  const paws = [[4, -1.8], [4, 1.8], [-3.6, -2.2], [-3.6, 2.2]].map(([x, z]) => { const p = ball(1, pink, x, .7, z, body, 12); p.scale.set(1.3, .7, 1); return p; });
  const tail = ball(.8, pink, -7, 3.4, 0, body, 10);
  return { root, body, headG, cheeks, eyes, glints, teeth, paws, nose, torso };
}
// pose: x,z on bedding, yaw (radians; 0 faces +x), plus behaviour amounts
function pose(h, t, o) {
  const { x, z, y = BED_Y, yaw = 0, run = 0, curl = 0, sleep = 0, puff = 0, flinch = 0, sniff = 1, roll = 0, chew = 0, tooth = 1, scale = 1 } = o;
  h.root.position.set(x, y, z); h.root.rotation.set(0, yaw, 0);
  const breathe = Math.sin(t * (sleep ? 2.2 : 5)) * (sleep ? .03 : .015);
  const hop = run * Math.abs(Math.sin(t * 16)) * 1.4;
  h.body.position.y = hop;
  h.body.rotation.set(roll, 0, -curl * .45 + run * Math.sin(t * 16) * .05);
  const sq = 1 - flinch * .2;
  h.body.scale.set((1 + flinch * .12 - curl * .15 + puff * .22) * scale, (sq + breathe + sleep * -.12 + puff * .25 + curl * .1) * scale, (1 + puff * .22 + flinch * .1) * scale);
  h.headG.rotation.set(0, 0, -curl * .5 - sleep * .35 + chew * Math.sin(t * 22) * .08 + sniff * Math.sin(t * 3.1) * .04);
  h.headG.position.x = 5.6 - curl * 1.5 - sleep * 1.2;
  const blink = (t % 3.3) > 3.18 ? 1 : 0;
  h.eyes.forEach(e => e.scale.y = Math.max(.12, 1 - sleep - blink * .9));
  h.glints.forEach(g => g.visible = sleep < .5 && !blink);
  h.nose.position.y = -.4 + sniff * Math.sin(t * 24) * .12;
  h.teeth.forEach(tt => { tt.scale.y = tooth; tt.position.y = -2.2 - (tooth - 1) * .5; });
  h.paws.forEach((p, i) => { p.position.y = .7 + run * Math.max(0, Math.sin(t * 16 + i * Math.PI / 2)) * 1.2; });
}
const ham = makeHamster();
const ham2 = makeHamster('#a7a2a0', '#f4f1ee');

// ---------- props for each myth ----------
const skin = std('#f0c09c');
function makeHand() {
  const g = new THREE.Group(); scene.add(g);
  box(11, 3, 12, skin, 0, 0, 0, 1.4, g);
  [-3.9, -1.3, 1.3, 3.9].forEach((zz, i) => { const f = mesh(new THREE.CapsuleGeometry(1.25, 6 - Math.abs(i - 1.5) * .8, 6, 12), skin, 9, 0, zz, g); f.rotation.z = Math.PI / 2; });
  const th = mesh(new THREE.CapsuleGeometry(1.3, 4.5, 6, 12), skin, 1, 0, 7.5, g); th.rotation.set(Math.PI / 2, .5, 0);
  const sleeve = mesh(new THREE.CylinderGeometry(6.5, 6.5, 14, 20), std('#6f8fc9'), -12, 0, 0, g); sleeve.rotation.z = Math.PI / 2;
  return g;
}
const hand = makeHand();
const seed = ball(.9, std('#4a4a4a'), 0, 0, 0); seed.scale.set(1, .6, 1.6);
// hawk shadow sweeping over the bedding
const hawkTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.translate(128, 128); g.beginPath();
  g.moveTo(0, -30); g.quadraticCurveTo(60, -40, 125, -5); g.quadraticCurveTo(60, 0, 18, 14); g.lineTo(26, 70); g.lineTo(0, 55);
  g.lineTo(-26, 70); g.lineTo(-18, 14); g.quadraticCurveTo(-60, 0, -125, -5); g.quadraticCurveTo(-60, -40, 0, -30); g.fill();
});
const hawk = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: hawkTex, transparent: true, opacity: 0, depthWrite: false, color: '#3a2a3a' }));
hawk.rotation.x = -Math.PI / 2; hawk.renderOrder = 9; scene.add(hawk);

function makeWheel(r) {
  const g = new THREE.Group(); scene.add(g);
  const m = std('#55b3d9');
  const rim = mesh(new THREE.TorusGeometry(r, .9, 10, 48), m, 0, 0, 0, g);
  const back = mesh(new THREE.CircleGeometry(r, 48), std('#8fd0ea', { side: THREE.DoubleSide }), 0, 0, -r * .45, g);
  const track = mesh(new THREE.CylinderGeometry(r, r, r * .9, 48, 1, true), std('#cdeefa', { side: THREE.DoubleSide }), 0, 0, 0, g); track.rotation.x = Math.PI / 2;
  const spin = new THREE.Group(); g.add(spin);
  for (let i = 0; i < 8; i++) { const sp = box(r * 2 - 1, .6, .6, std('#3e95bd'), 0, 0, -r * .45 + .5, 0, spin); sp.rotation.z = i / 8 * Math.PI; }
  const stand = box(3, r + 2, 3, m, 0, -(r + 2) / 2, -r * .45 - 1, .5, g);
  g.userData = { spin, r };
  return g;
}
const wheelS = makeWheel(7.5), wheelB = makeWheel(15);
const bowl = new THREE.Group(); scene.add(bowl);
mesh(new THREE.CylinderGeometry(9, 7.5, 4.5, 32, 1, true), std('#e66f6f', { side: THREE.DoubleSide }), 0, 2.2, 0, bowl);
mesh(new THREE.CylinderGeometry(7.5, 7.5, .6, 32), std('#e66f6f'), 0, .3, 0, bowl);
const fill = mesh(new THREE.CylinderGeometry(8.4, 8.4, .6, 32), std('#bdbdbd'), 0, 3.4, 0, bowl);
const puffs = [];
for (let i = 0; i < 10; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: '#cfcac4', transparent: true, opacity: 0, depthWrite: false })); p.renderOrder = 12; scene.add(p); puffs.push(p); }
const hballMat = new THREE.MeshPhysicalMaterial({ color: '#bfe8ff', roughness: .05, transparent: true, opacity: .25, depthWrite: false });
const hball = new THREE.Group(); scene.add(hball);
const shell = new THREE.Mesh(new THREE.SphereGeometry(12, 40, 30), hballMat); shell.renderOrder = 10; hball.add(shell);
const seam = mesh(new THREE.TorusGeometry(12, .5, 8, 48), std('#4fa3e0'), 0, 0, 0, hball);
const stick = new THREE.Group(); scene.add(stick);
mesh(new THREE.CylinderGeometry(1.4, 1.6, 16, 14), std('#a8784a'), 0, 0, 0, stick).rotation.z = Math.PI / 2;
const chips = [];
for (let i = 0; i < 12; i++) { const c = box(.7, .3, .5, std('#c99a6a'), 0, 0, 0, 0); chips.push(c); }
const sparks = [];   // fight cloud
for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: '#f4efe6', transparent: true, opacity: 0, depthWrite: false })); p.renderOrder = 12; scene.add(p); sparks.push(p); }

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#e2d6cc', 1.7); scene.add(hemi);
const key = new THREE.DirectionalLight('#fff3e0', 1.3);
key.position.set(-120, 240, 140); key.target.position.set(0, 85, 0); scene.add(key.target);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.blurSamples = 16; key.shadow.bias = -.0006; key.shadow.normalBias = .3;
Object.assign(key.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 600 });
scene.add(key);
const lampLight = new THREE.PointLight('#ffcf8a', 0, 160, 1.4); lampLight.position.set(64, DESK_Y + 40, -40); scene.add(lampLight);

// ---------- toon conversion + ink ----------
const ramp = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 208, 208, 208, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const skip = new Set([glassMat, streakMat, hballMat]);
const cache = new Map();
scene.traverse(o => {
  if (!o.isMesh || !o.material || skip.has(o.material) || o.material.isShaderMaterial || o.material.isMeshBasicMaterial) return;
  const m = o.material;
  if (m.transparent && !(m.map && m.map.format === THREE.RGBAFormat) && !m.alphaTest) return;
  if (!cache.has(m)) cache.set(m, new THREE.MeshToonMaterial({ color: m.color, map: m.map || null, gradientMap: ramp, side: m.side,
    alphaTest: m.alphaTest || (m.transparent ? .5 : 0), vertexColors: !!o.isInstancedMesh && false }));
  o.material = cache.get(m);
});
const noInk = [...panes, shell, hawk, ...puffs, ...sparks];
const PS2 = !new URLSearchParams(location.search).has('clean');
const ink = createInk(renderer, W, H, { thickness: 1.6, ps2: PS2 ? 1 : 0 });

// ---------- overlay: myth card, stamp, captions ----------
const ACCENT = ['false', 'true', 'hawk', 'flat', 'palm', 'eleven', '11', 'inches', 'dust', 'sand', 'alone', 'fight', 'overheats', 'dusk', 'teeth', 'wood', 'chew', 'myths', 'true'];
const proj = p => { const v = p.clone().project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function wrap(text, maxW) {
  const words = text.split(' '), rows = [[]];
  for (const w of words) { const test = [...rows.at(-1), w].join(' '); if (ctx.measureText(test).width > maxW && rows.at(-1).length) rows.push([w]); else rows.at(-1).push(w); }
  return rows.map(r => r.join(' '));
}
function drawOverlay(t, seg) {
  ctx.clearRect(0, 0, W, H);
  const font = (wgt, px) => `${wgt} ${px}px "Poppins", sans-serif`;
  // intro title
  if (seg.id === 'intro') {
    const a = outBack(lin(seg.s + .1, seg.s + .5, t)), b = outBack(lin(seg.s + 2.6, seg.s + 3.0, t));
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.translate(W / 2, 360); ctx.scale(a, a); ctx.rotate(-.04);
    ctx.font = font(800, 150); ctx.lineJoin = 'round'; ctx.lineWidth = 26; ctx.strokeStyle = '#2b1a12';
    ctx.strokeText('6 MYTHS', 0, 0); ctx.fillStyle = '#ffd23f'; ctx.fillText('6 MYTHS', 0, 0);
    ctx.restore();
    if (b > 0) {
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.translate(W / 2, 510); ctx.scale(b, b); ctx.rotate(.03);
      ctx.font = font(800, 84); ctx.lineWidth = 20; ctx.strokeStyle = '#2b1a12'; ctx.strokeText('+ 1 TRUTH', 0, 0);
      ctx.fillStyle = '#5fd17a'; ctx.fillText('+ 1 TRUTH', 0, 0); ctx.restore();
    }
  }
  // myth card
  const idx = SEGS.indexOf(seg);
  if (seg.claimEnd) {
    const isTrue = seg.id === 'teeth';
    const claim = seg.text.slice(0, seg.text.indexOf(':') >= 0 ? undefined : 0);
    const label = isTrue ? 'TRUE OR MYTH?' : `MYTH #${idx}`;
    const statement = { held: 'Hamsters love being held', wheel: 'Any wheel will do', dust: 'Hamsters need a dust bath', pair: 'Two hamsters keep each other company', ball: 'Hamster balls are great exercise', sleep: 'Hamsters sleep at night', teeth: 'Their teeth never stop growing' }[seg.id];
    const k = outBack(lin(seg.s, seg.s + .35, t));
    ctx.save(); ctx.translate(W / 2, 250); ctx.scale(k, k);
    ctx.font = font(800, 76);
    const rows = wrap(`“${statement}”`, 860);
    const ch = 120 + rows.length * 88;
    ctx.fillStyle = 'rgba(30,20,16,.88)'; roundRect(-470, -60, 940, ch, 44); ctx.fill();
    ctx.fillStyle = isTrue ? '#3fbf63' : '#ff6b6b'; roundRect(-200, -92, 400, 66, 33); ctx.fill();
    ctx.font = font(800, 40); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, -58);
    ctx.font = font(800, 76); ctx.fillStyle = '#fff';
    rows.forEach((r, i) => ctx.fillText(r, 0, 40 + i * 88));
    ctx.restore();
    // stamp
    const st = lin(seg.claimEnd + .15, seg.claimEnd + .35, t);
    if (st > 0) {
      const sc = lerp(2.4, 1, Math.min(1, st)) * (1 + Math.max(0, .12 - (t - seg.claimEnd - .35)) * 1.5);
      ctx.save(); ctx.translate(W / 2 + 230, 250 + ch + 40); ctx.rotate(-.14); ctx.scale(sc, sc); ctx.globalAlpha = Math.min(1, st * 1.5);
      const word = isTrue ? 'TRUE' : 'FALSE', c2 = isTrue ? '#29a84a' : '#e23b3b';
      ctx.font = font(800, 120); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(word).width + 70;
      ctx.lineWidth = 14; ctx.strokeStyle = c2; roundRect(-tw / 2, -78, tw, 150, 22); ctx.stroke();
      ctx.fillStyle = c2; ctx.fillText(word, 0, 4);
      ctx.restore();
    }
  }
  // captions (1–2 words at a time)
  const words = seg.text.toLowerCase().replace(/[.,!?:]/g, '').split(' ');
  const span = seg.e - seg.s, ci = Math.floor(clamp((t - seg.s) / span, 0, .999) * Math.ceil(words.length / 2));
  if (t < seg.e + .2) {
    const text = words.slice(ci * 2, ci * 2 + 2).join(' ');
    ctx.font = font(600, 80); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    const parts = text.split(' '); let x = W / 2 - ctx.measureText(text).width / 2;
    ctx.textAlign = 'left';
    for (const p of parts) { ctx.fillStyle = ACCENT.includes(p) ? '#ffd23f' : '#fff'; ctx.fillText(p, x, 1500); x += ctx.measureText(p + ' ').width; }
    ctx.shadowColor = 'transparent';
  }
  // world-anchored markers (Zzz, red X)
  for (const m of markers) {
    let [sx, sy, z] = proj(m.p); if (z > 1) continue;
    if (m.kind === 'label' || m.kind === 'x' || m.kind === 'ok') sy = clamp(sy, 760, 1380);   // keep labels clear of the myth card and captions
    sx = clamp(sx, 200, W - 200);
    ctx.save(); ctx.translate(sx, sy); ctx.globalAlpha = m.a;
    if (m.kind === 'z') {
      ctx.font = font(800, 64); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#3a4a8a'; ctx.lineWidth = 10; ctx.lineJoin = 'round';
      [0, 1, 2].forEach(i => { const k = (m.t + i * .33) % 1; ctx.globalAlpha = m.a * Math.sin(k * Math.PI); ctx.strokeText('z', 30 + k * 60, -k * 120); ctx.fillText('z', 30 + k * 60, -k * 120); });
    } else if (m.kind === 'x') {
      const s = outBack(m.k) * 90; ctx.lineCap = 'round'; ctx.lineWidth = 30; ctx.strokeStyle = '#2b1a12';
      ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, s); ctx.moveTo(s, -s); ctx.lineTo(-s, s); ctx.stroke();
      ctx.lineWidth = 18; ctx.strokeStyle = '#ff4d4d'; ctx.stroke();
    } else if (m.kind === 'ok') {
      const s = outBack(m.k) * 70; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 30; ctx.strokeStyle = '#2b1a12';
      ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(-s * .25, s * .7); ctx.lineTo(s, -s * .8); ctx.stroke();
      ctx.lineWidth = 18; ctx.strokeStyle = '#5fd17a'; ctx.stroke();
    } else if (m.kind === 'heat') {
      ctx.font = font(800, 70); ctx.fillStyle = '#ff7043'; ctx.strokeStyle = '#2b1a12'; ctx.lineWidth = 12;
      ctx.strokeText('🔥', 0, 0); ctx.fillText('HOT!', -60, -50);
    } else if (m.kind === 'label') {
      ctx.font = font(800, 54); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(m.text).width + 50;
      ctx.scale(outBack(m.k), outBack(m.k));
      ctx.fillStyle = '#2b1a12'; roundRect(-tw / 2 - 5, -42, tw + 10, 84, 30); ctx.fill();
      ctx.fillStyle = m.color; roundRect(-tw / 2, -37, tw, 74, 26); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(m.text, 0, 2);
    }
    ctx.restore();
  }
}
let markers = [];

// ---------- per-segment staging ----------
// Each stage returns a camera {p, q} and poses everything. u = seconds since segment start, c = claim end (relative).
const hide0 = () => { [hand, seed, wheelS, wheelB, bowl, hball, stick, ham2.root].forEach(o => o.visible = false); hawk.material.opacity = 0; puffs.forEach(p => p.material.opacity = 0); sparks.forEach(p => p.material.opacity = 0); chips.forEach(c => c.visible = false); };
function cam(p0, p1, q0, q1, k) { return { p: V(...p0).lerp(V(...p1), k), q: V(...q0).lerp(V(...q1), k) }; }
const mid = (a, b) => (a + b) / 2;

const STAGES = {
  intro(t, u, s) {
    // hamster pops up out of the bedding and looks at camera
    const up = outBack(lin(.4, 1.1, u));
    pose(ham, t, { x: 2, z: 6, y: BED_Y - 9 + up * 9, yaw: -Math.PI / 2 + .35, sniff: 1 });
    return cam([10, 135, 150], [6, 118, 105], [0, 92, 0], [2, 94, 4], ss(0, s.e - s.s, u));
  },
  held(t, u, s, c) {
    // 1) a hand swoops down from above; the hamster flinches and bolts into the hide
    // 2) a hawk shadow sweeps over (why it's scary); 3) flat palm on the bedding, it climbs on
    const len = s.e - s.s, p3 = c + (len - c) * .55;
    hand.visible = true;
    let hx, hy, hz, hrx = 0, flinch = 0, hamX = 10, hamZ = 6, yaw = Math.PI * .9, run = 0, y = BED_Y;
    if (u < p3) {
      const down = ss(.2, c, u);
      hx = 12; hy = lerp(BED_Y + 70, BED_Y + 14, down); hz = 6; hrx = Math.PI;      // palm facing down
      hand.rotation.set(Math.PI, 0, -.3);
      flinch = lin(c - .6, c - .3, u) * (1 - lin(c + .1, c + .3, u));
      const flee = ss(c + .1, c + 1.1, u);
      hamX = lerp(10, -34, flee); hamZ = lerp(6, -2, flee); yaw = Math.PI; run = flee > 0 && flee < 1 ? 1 : 0;
      if (flee >= 1) { hamX = -34; hamZ = 3; yaw = 0; }
      const into = ss(c + 1.0, c + 1.4, u); y = BED_Y; if (flee >= 1) hamX = lerp(-34, -34, into);
      const peek = flee >= 1 ? 1 : 0;
      if (peek) { hamX = -34; hamZ = 6; yaw = Math.PI / 2 * 0 + .1; }
      const lift = ss(c + .3, c + 1.0, u); hy += lift * 60;
      // hawk shadow
      const hk = lin(c + 1.2, p3, u);
      hawk.material.opacity = Math.sin(hk * Math.PI) * .45;
      hawk.position.set(lerp(-70, 70, hk), BED_Y + .4, lerp(-10, 10, hk));
      hawk.rotation.z = -.3;
    } else {
      // flat palm resting on the bedding with a seed; hamster walks onto it
      hand.rotation.set(0, Math.PI, 0);
      hx = 22; hy = BED_Y + 1.6; hz = 6;
      seed.visible = true; seed.position.set(16, BED_Y + 3.4, 6);
      const walk = ss(p3 + .2, len - .3, u);
      hamX = lerp(-26, 10, walk); hamZ = lerp(4, 6, walk); yaw = 0; run = walk > 0 && walk < 1 ? .7 : 0;
      y = BED_Y + ss(.8, 1, walk) * 3;
      markers.push({ kind: 'ok', p: V(20, BED_Y + 26, 6), a: 1, k: lin(len - 1.6, len - 1.2, u) });
    }
    hand.position.set(hx, hy, hz);
    pose(ham, t, { x: hamX, z: hamZ, y, yaw, run, flinch, sniff: run ? 0 : 1 });
    if (u < c) markers.push({ kind: 'label', text: 'grab from above', color: '#ff6b6b', p: V(12, BED_Y + 48, 6), a: 1, k: lin(.6, .9, u) });
    if (u < p3) return cam([40, 120, 120], [30, 112, 100], [0, 98, 0], [-8, 96, 0], ss(0, p3, u));
    return cam([-10, 108, 70], [0, 104, 62], [0, 92, 4], [8, 92, 4], ss(p3, len, u));
  },
  wheel(t, u, s, c) {
    const len = s.e - s.s, sw = c + (len - c) * .5;
    const small = u < sw;
    wheelS.visible = small; wheelB.visible = !small;
    const wh = small ? wheelS : wheelB, r = wh.userData.r;
    wh.position.set(18, BED_Y + r + 1.5, 0);
    wh.userData.spin.rotation.z = -t * (small ? 9 : 6);
    // hamster runs at the bottom of the wheel; in the small one its back bends
    const curl = small ? ss(c - .2, c + .4, u) * .9 + .35 : 0;
    pose(ham, t, { x: 18, z: 0, y: BED_Y + 2 + (small ? 0 : 0), yaw: 0, run: 1, curl, sniff: 0, scale: 1 });
    if (small) {
      markers.push({ kind: 'x', p: V(18, BED_Y + 26, 0), a: 1, k: lin(c + .4, c + .7, u) });
      markers.push({ kind: 'label', text: 'bent spine', color: '#ff6b6b', p: V(18, BED_Y + 2, 14), a: 1, k: lin(c + .8, c + 1.1, u) });
      return cam([34, 104, 44], [30, 100, 40], [18, 96, 0], [18, 96, 0], ss(0, sw, u));
    }
    markers.push({ kind: 'label', text: '28 cm / 11 in+', color: '#3aa4d8', p: V(18, BED_Y + 36, 0), a: 1, k: lin(sw + .5, sw + .8, u) });
    markers.push({ kind: 'ok', p: V(40, BED_Y + 22, 0), a: 1, k: lin(len - 1.2, len - .9, u) });
    return cam([20, 120, 90], [24, 114, 80], [18, 104, 0], [18, 104, 0], ss(sw, len, u));
  },
  dust(t, u, s, c) {
    const len = s.e - s.s, sw = c + (len - c) * .5, sand = u >= sw;
    bowl.visible = true; bowl.position.set(-10, BED_Y, 4);
    fill.material.color.set(sand ? '#e9cf94' : '#bdbdbd');
    // dust puffs that keep rising from the dust bowl
    puffs.forEach((p, i) => {
      const k = (t * .7 + i / puffs.length) % 1;
      p.position.set(-10 + Math.sin(i * 2.1 + k * 3) * (4 + k * 6), BED_Y + 4 + k * 18, 4 + Math.cos(i * 1.7) * (3 + k * 5));
      p.scale.setScalar(1.5 + k * 3.5); p.material.opacity = sand ? 0 : Math.sin(k * Math.PI) * .7;
    });
    const sneeze = !sand && u > c + .3 ? Math.max(0, Math.sin((u - c - .3) * 7)) ** 8 : 0;
    if (!sand) {
      pose(ham, t, { x: -10, z: 4, y: BED_Y + 3.6, yaw: -Math.PI / 2 + .5, flinch: sneeze, sniff: 1 });
      markers.push({ kind: 'label', text: 'achoo!', color: '#8b8b8b', p: V(-4, BED_Y + 20, 8), a: 1, k: sneeze > .2 ? 1 : lin(c + .2, c + .4, u) * 0 });
      markers.push({ kind: 'x', p: V(-10, BED_Y + 30, 4), a: 1, k: lin(c + 1.2, c + 1.5, u) });
      return cam([8, 108, 52], [4, 104, 46], [-10, 96, 4], [-10, 96, 4], ss(0, sw, u));
    }
    // sand: it rolls happily
    const rollT = ss(sw + .3, len - .2, u);
    pose(ham, t, { x: -10, z: 4, y: BED_Y + 3.6, yaw: -Math.PI / 2 + .5, roll: Math.sin(rollT * Math.PI * 4) * .9, sniff: 0 });
    markers.push({ kind: 'label', text: 'clean sand', color: '#d9a441', p: V(-10, BED_Y + 22, 4), a: 1, k: lin(sw + .3, sw + .6, u) });
    return cam([10, 112, 58], [6, 108, 52], [-10, 95, 4], [-10, 95, 4], ss(sw, len, u));
  },
  pair(t, u, s, c) {
    const len = s.e - s.s, sw = c + (len - c) * .62;
    ham2.root.visible = u < sw;
    if (u < sw) {
      const meet = ss(0, c, u), fight = lin(c + .1, c + .3, u);
      const j = fight * 1.6;
      pose(ham, t, { x: lerp(-30, -6, meet) + Math.sin(t * 41) * j, z: Math.cos(t * 37) * j, yaw: 0, puff: fight, run: meet < 1 ? 1 : 0 });
      pose(ham2, t + 1, { x: lerp(30, 6, meet) + Math.sin(t * 43) * j, z: Math.cos(t * 39) * j, yaw: Math.PI, puff: fight, run: meet < 1 ? 1 : 0 });
      sparks.forEach((p, i) => {
        const a = i / sparks.length * Math.PI * 2 + t * 6;
        p.position.set(Math.cos(a) * 7, BED_Y + 6 + Math.sin(a * 1.7) * 4, Math.sin(a) * 5);
        p.scale.setScalar(3 + Math.sin(t * 20 + i) * 1); p.material.opacity = fight * .85 * (u < sw - .2 ? 1 : 0);
      });
      if (fight > 0) markers.push({ kind: 'label', text: 'territorial!', color: '#ff6b6b', p: V(0, BED_Y + 26, 0), a: 1, k: lin(c + .4, c + .7, u) });
      return cam([0, 112, 78], [0, 106, 66], [0, 96, 0], [0, 96, 0], ss(0, sw, u));
    }
    // one hamster, one home: calm, alone, in its big enclosure
    pose(ham, t, { x: -10, z: 4, yaw: -Math.PI / 2 + .4, sniff: 1 });
    markers.push({ kind: 'label', text: 'one hamster, one home', color: '#5fd17a', p: V(-10, BED_Y + 26, 4), a: 1, k: lin(sw + .2, sw + .5, u) });
    return cam([10, 140, 160], [6, 130, 140], [0, 94, 0], [0, 94, 0], ss(sw, len, u));
  },
  ball(t, u, s, c) {
    const len = s.e - s.s, sw = c + (len - c) * .7;
    if (u < sw) {
      hball.visible = true;
      // the ball rolls fast and bonks into the enclosure walls
      const px = Math.sin(u * 1.6) * 34, pz = Math.sin(u * 2.3) * 10;
      hball.position.set(px, BED_Y + 12, pz);
      shell.rotation.z = -px / 12; seam.rotation.set(Math.PI / 2, 0, -px / 12);
      pose(ham, t, { x: px, z: pz, y: BED_Y + 1.5, yaw: Math.cos(u * 1.6) > 0 ? 0 : Math.PI, run: 1, sniff: 0 });
      ham.body.children.forEach(() => {});
      const heat = ss(c + 1, sw, u);
      ham.torso.material.color?.lerpColors?.(col('#e7a04f'), col('#ff6a3d'), heat);
      if (heat > .1) markers.push({ kind: 'label', text: 'overheating', color: '#ff7043', p: V(px, BED_Y + 32, pz), a: 1, k: lin(c + 1, c + 1.3, u) });
      markers.push({ kind: 'x', p: V(px, BED_Y + 12, pz), a: 1, k: lin(sw - .7, sw - .4, u) });
      return cam([0, 118, 110], [0, 112, 96], [0, 98, 0], [0, 98, 0], ss(0, sw, u));
    }
    ham.torso.material.color?.set?.('#e7a04f');
    const k = ss(sw, len, u);
    pose(ham, t, { x: lerp(-30, 30, k), z: Math.sin(k * 6) * 10, yaw: Math.atan2(-Math.cos(k * 6) * 10 * 6 / 60, 1), run: 1, sniff: 0 });
    return cam([0, 150, 150], [0, 142, 140], [0, 92, 0], [0, 92, 0], k);
  },
  sleep(t, u, s, c) {
    const len = s.e - s.s, wake = c + (len - c) * .45;
    const asleep = u < wake + .6;
    // hamster curled up asleep at the door of its hide during the day; at dusk it pops out
    const out = ss(wake + .5, wake + 1.6, u);
    pose(ham, t, { x: lerp(-34, -14, out), z: lerp(5, 10, out), yaw: out > 0 ? -.4 : -Math.PI / 2 + .3, sleep: asleep ? 1 : 0, sniff: asleep ? 0 : 1, curl: asleep ? .3 : 0, run: out > 0 && out < 1 ? 1 : 0 });
    if (asleep) markers.push({ kind: 'z', p: V(-34, BED_Y + 12, 5), a: 1, t: t * .6 });
    if (u > len - 1.9) {   // a finger poking a sleeping hamster = no
      markers.push({ kind: 'x', p: V(-14, BED_Y + 24, 10), a: 1, k: lin(len - 1.6, len - 1.3, u) });
    }
    if (u < wake) return cam([-20, 104, 56], [-24, 102, 50], [-34, 94, 4], [-34, 94, 4], ss(0, wake, u));
    return cam([0, 112, 80], [-4, 108, 72], [-20, 95, 4], [-16, 95, 6], ss(wake, len, u));
  },
  teeth(t, u, s, c) {
    const len = s.e - s.s, chew = c + .9;
    const grow = ss(.3, c, u) * (1 - ss(chew + .5, len - 1.6, u));
    stick.visible = u > chew - .3;
    stick.position.set(lerp(34, 15.5, ss(chew - .3, chew + .2, u)), BED_Y + 2.6, 4); stick.rotation.y = 1.2;
    const chewing = u > chew + .2 && u < len - 1.6 ? 1 : 0;
    pose(ham, t, { x: 0, z: 4, yaw: 0, tooth: 1 + grow * 2.2, chew: chewing, sniff: chewing ? 0 : 1 });
    chips.forEach((ch, i) => {
      const k = (t * 1.4 + i / chips.length) % 1;
      ch.visible = !!chewing; ch.position.set(8 + k * 6 * Math.cos(i), BED_Y + 5 + Math.sin(k * Math.PI) * 6 - k * 4, 4 + Math.sin(i * 2.3) * k * 7);
      ch.rotation.set(k * 9 + i, k * 5, i);
    });
    if (u > len - 1.6) markers.push({ kind: 'label', text: 'save this ★', color: '#ffb020', p: V(4, BED_Y + 24, 4), a: 1, k: lin(len - 1.5, len - 1.2, u) });
    if (u < chew) return cam([22, 100, 28], [20, 98, 22], [4, 96, 4], [5, 96, 4], ss(0, chew, u));
    return cam([20, 104, 44], [16, 102, 38], [6, 95, 4], [6, 95, 4], ss(chew, len, u));
  },
};

// ---------- timeline ----------
const C = (a, b, k) => col(a).lerp(col(b), k);
export function renderAt(t) {
  const seg = SEGS.find(s => t < s.e + (SEGS[SEGS.indexOf(s) + 1] ? (SEGS[SEGS.indexOf(s) + 1].s - s.e) : 99)) || SEGS.at(-1);
  const u = t - seg.s, c = seg.claimEnd ? seg.claimEnd - seg.s : 0;
  hide0(); markers = [];
  ham.torso.material.color.set('#e7a04f');
  // day / dusk (the "sleep" myth turns the window to dusk, the lamp comes on)
  let dusk = 0;
  if (seg.id === 'sleep') { const len = seg.e - seg.s; dusk = ss(c + (len - c) * .45 - .6, c + (len - c) * .45 + .4, u); }
  skyMat.uniforms.top.value.copy(C('#7fc1ea', '#30336e', dusk)); skyMat.uniforms.bot.value.copy(C('#d6eef8', '#f08a64', dusk));
  skyMat.uniforms.hill.value.copy(C('#86b96a', '#3b4f46', dusk)); skyMat.uniforms.stars.value = dusk;
  key.intensity = lerp(1.3, .45, dusk); key.color.copy(C('#fff3e0', '#ff9e6e', dusk));
  hemi.intensity = lerp(1.7, 1.1, dusk); hemi.color.copy(C('#ffffff', '#8e98d8', dusk));
  lampLight.intensity = dusk * 3500; bulb.material.color.copy(C('#e8e2d0', '#fff2c8', dusk));
  scene.background.copy(C('#f2d3b8', '#8c84a8', dusk));

  const v = STAGES[seg.id](t, u, seg, c);
  // hard cut between segments + a small whip-pan feel at the start of each one
  const whip = 1 - lin(0, .18, u);
  camera.position.copy(v.q).addScaledVector(v.p.clone().sub(v.q), 1.4); camTarget.copy(v.q);
  camera.position.x += whip * 14; camera.lookAt(camTarget);
  camera.updateProjectionMatrix();

  ink(scene, camera, noInk, Math.round(t * 30));
  drawOverlay(t, seg);
  // white flash on cuts
  const flash = 1 - lin(0, .12, u);
  if (flash > 0 && seg !== SEGS[0]) { ctx.fillStyle = `rgba(255,255,255,${flash * .7})`; ctx.fillRect(0, 0, W, H); }
  const fade = Math.min(lin(0, .3, t), 1 - lin(DURATION - .5, DURATION, t));
  if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H); }
}

const comp = document.createElement('canvas'); comp.width = W; comp.height = H;
const cctx = comp.getContext('2d');
window.frameAt = t => { renderAt(t); cctx.drawImage(renderer.domElement, 0, 0); cctx.drawImage(overlay, 0, 0); return comp.toDataURL('image/jpeg', .95); };
window.DURATION = DURATION;
if (new URLSearchParams(location.search).has('render')) { document.body.classList.add('render'); window.ready = true; }
else {
  const fit = () => document.documentElement.style.setProperty('--s', Math.min(innerWidth / W, innerHeight / H));
  fit(); addEventListener('resize', fit);
  let t0 = performance.now(), audio = null;
  addEventListener('click', () => { audio = audio || new Audio(`${EP}/mix.wav`); audio.currentTime = 0; audio.play(); t0 = performance.now(); });
  const loop = () => { renderAt(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(loop); }; loop();
}
