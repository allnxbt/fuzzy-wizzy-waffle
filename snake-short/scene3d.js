// Scene 1 — "the locking lid", true 3D version.
// Units: centimetres. y up. Tank sits on a cabinet; camera is a 3/4 front view, slightly above eye level.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createInk } from './ink.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const W = 1080, H = 1920;
const LINES = await fetch('./build/lines.json').then(r => r.json()).catch(() => []);
export const DURATION = (LINES.length ? LINES[LINES.length - 1].e : 21) + 1.4;

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const lin = (a, b, t) => clamp((t - a) / (b - a));
const outBack = x => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const outBounce = x => {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375;
  return n * (x -= 2.625 / d) * x + .984375;
};
const col = c => new THREE.Color(c);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const overlay = document.createElement('canvas');
overlay.width = W; overlay.height = H;
stage.appendChild(overlay);
const ctx = overlay.getContext('2d');

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
scene.background = col('#cfe5d8');

const camera = new THREE.PerspectiveCamera(42, W / H, 1, 2000);
const camTarget = V(0, 104, 0);

// ---------- materials ----------
const std = (color, rough = .75, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function box(w, h, d, material, x, y, z, r = 0, parent = scene) {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, material);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  parent.add(m); return m;
}

const woodTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#b07a4c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(${90 + (i * 13) % 30},${55 + (i * 7) % 20},30,${.08 + (i % 5) * .03})`;
    g.lineWidth = 1 + (i % 3); g.beginPath();
    const y = (i * 37) % h; g.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .03 + i) * 3);
    g.stroke();
  }
});
const wood = std('#e6c18f', .62);
const darkWood = std('#c99a63', .7);

// ---------- room ----------
const floorTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#9fb3c2'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 8; r++) {
    g.fillStyle = r % 2 ? '#9cb0bf' : '#a2b5c4'; g.fillRect(0, r * 64, w, 64);
  }
}, [3, 3]);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), std('#ffffff', .55, { map: floorTex }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const wallTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#cfe5d8'; g.fillRect(0, 0, w, h);
}, [30, 1]);
const wallMat = std('#ffffff', .9, { map: wallTex });
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(600, 400), wallMat);
backWall.position.set(0, 200, -70); backWall.receiveShadow = true; scene.add(backWall);
box(600, 10, 2, std('#f8f0de', .6), 0, 5, -69);                                  // skirting

// window on the back wall (right)
const WIN = { x: 70, y: 175, w: 64, h: 92 };
const skyMat = new THREE.ShaderMaterial({
  uniforms: { top: { value: col('#86c3ea') }, bot: { value: col('#d8eff8') }, hill: { value: col('#7fb562') }, hill2: { value: col('#5f9a4c') } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 top, bot, hill, hill2; varying vec2 vUv;
    void main(){
      vec3 c = mix(bot, top, smoothstep(.2,1.,vUv.y));
      float h1 = .22 + .07*sin(vUv.x*5.+1.);  float h2 = .14 + .05*sin(vUv.x*8.+4.);
      if (vUv.y < h1) c = hill; if (vUv.y < h2) c = hill2;
      float fence = step(fract(vUv.x*9.),.35) * step(vUv.y,.2) * step(.08,vUv.y) + step(abs(vUv.y-.16),.008);
      c = mix(c, vec3(.95,.92,.86), clamp(fence,0.,1.));
      gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const sky = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), skyMat);
sky.position.set(WIN.x, WIN.y, -69.8); scene.add(sky);
const frameMat = std('#fbf5e8', .5);
box(WIN.w + 8, 4, 5, frameMat, WIN.x, WIN.y + WIN.h / 2 + 2, -68);
box(WIN.w + 8, 4, 5, frameMat, WIN.x, WIN.y - WIN.h / 2 - 2, -68);
box(4, WIN.h + 8, 5, frameMat, WIN.x - WIN.w / 2 - 2, WIN.y, -68);
box(4, WIN.h + 8, 5, frameMat, WIN.x + WIN.w / 2 + 2, WIN.y, -68);
box(2.5, WIN.h, 3, frameMat, WIN.x, WIN.y, -68.5); box(WIN.w, 2.5, 3, frameMat, WIN.x, WIN.y + 8, -68.5);
box(WIN.w + 18, 3, 14, frameMat, WIN.x, WIN.y - WIN.h / 2 - 5, -63, 1);          // sill
// succulent on the sill
const potY = WIN.y - WIN.h / 2 - 3.5;
const gltf = new GLTFLoader();
async function model(path, height, x, y, z, rotY = 0) {
  const g = (await gltf.loadAsync(path)).scene;
  const bb = new THREE.Box3().setFromObject(g), size = bb.getSize(V(0, 0, 0));
  const k = height / size.y; g.scale.setScalar(k);
  g.position.set(x - (bb.min.x + size.x / 2) * k, y - bb.min.y * k, z - (bb.min.z + size.z / 2) * k);
  g.rotation.y = rotY;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g); return g;
}
// Poly Haven CC0 models: succulent on the sill, a tall plant on the floor beside the cabinet
await model('./assets/models/potted_plant_02/potted_plant_02.gltf', 17, WIN.x + 20, potY, -62, .6);
await model('./assets/models/potted_plant_04/potted_plant_04.gltf', 95, 100, 0, -40, 1.2);

// framed picture on the wall
box(40, 50, 3, darkWood, -6, 182, -68, .8);
const artTex = canvasTex(256, 320, (g, w, h) => {
  g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7fb3c9'; g.beginPath(); g.arc(128, 150, 80, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e8a35a'; g.fillRect(40, 220, 176, 36);
  g.strokeStyle = '#3b6e86'; g.lineWidth = 12; g.beginPath(); g.moveTo(50, 90); g.quadraticCurveTo(128, 10, 206, 90); g.stroke();
});
const art = new THREE.Mesh(new THREE.PlaneGeometry(33, 43), std('#ffffff', .8, { map: artTex }));
art.position.set(-6, 182, -66.4); scene.add(art);

// bookshelf (left, against the back wall)
const shelf = new THREE.Group(); shelf.position.set(-82, 0, -50); scene.add(shelf);
box(3, 200, 34, darkWood, -26.5, 100, 0, .8, shelf); box(3, 200, 34, darkWood, 26.5, 100, 0, .8, shelf);
box(56, 3, 34, darkWood, 0, 198.5, 0, .8, shelf);
box(50, 194, 2, std('#6d4428', .8), 0, 100, -16, 0, shelf);
const bookCols = ['#d9644a', '#4f86a6', '#e8b04a', '#6c9a5b', '#a35d8a', '#efe6d2', '#3f5d7a', '#c97b3c'];
for (let s = 0; s < 5; s++) {
  const y0 = 8 + s * 38;
  box(50, 3, 30, darkWood, 0, y0, 1, 0, shelf);
  let x = -23, k = s * 3;
  while (x < 22) {
    const bw = 3 + (k * 7) % 3, bh = 22 + (k * 13) % 9;
    box(bw, bh, 22 - (k % 3) * 2, std(bookCols[k % 8], .7), x + bw / 2, y0 + 1.5 + bh / 2, 3, .4, shelf);
    x += bw + .4; k++;
  }
}

// ---------- cabinet ----------
const CAB = { w: 116, h: 76, d: 52 };
box(CAB.w, CAB.h - 6, CAB.d, wood, 0, 6 + (CAB.h - 6) / 2, 0, 1.5);
box(CAB.w + 4, 4, CAB.d + 4, wood, 0, CAB.h - 2, 0, 1.5);
for (const sx of [-1, 1]) {
  box(CAB.w / 2 - 6, CAB.h - 20, 1.6, std('#e6c18f', .6), sx * CAB.w / 4, 6 + (CAB.h - 6) / 2, CAB.d / 2 + .6, .6);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), std('#e7c27a', .3, { metalness: .6 }));
  knob.position.set(sx * 5, 42, CAB.d / 2 + 2); scene.add(knob);
  for (const sz of [-1, 1]) box(4, 6, 4, std('#3b2a20', .6), sx * (CAB.w / 2 - 6), 3, sz * (CAB.d / 2 - 6));
}

// ---------- tank ----------
const TK = { w: 92, h: 50, d: 44, y: CAB.h };
const TOP = TK.y + TK.h;
const glassMat = new THREE.MeshPhysicalMaterial({
  color: '#dff4f6', roughness: .04, metalness: 0, transparent: true, opacity: .07,
  envMapIntensity: 2.2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false
});
const panes = [
  [TK.w, TK.h, .6, 0, TK.y + TK.h / 2, TK.d / 2],
  [TK.w, TK.h, .6, 0, TK.y + TK.h / 2, -TK.d / 2],
  [.6, TK.h, TK.d, -TK.w / 2, TK.y + TK.h / 2, 0],
  [.6, TK.h, TK.d, TK.w / 2, TK.y + TK.h / 2, 0],
];
for (const [w, h, d, x, y, z] of panes) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat);
  m.position.set(x, y, z); m.renderOrder = 10; scene.add(m);
}
// glass streak highlights on the front pane
const streakMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .22, depthWrite: false });
for (const [x, w] of [[-26, 5], [-19, 2], [24, 6]]) {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, TK.h * .75), streakMat);
  s.position.set(x, TK.y + TK.h / 2 + 2, TK.d / 2 + .5); s.rotation.z = -.25; s.renderOrder = 11; scene.add(s);
}
const frameBlack = std('#26262b', .35, { metalness: .4 });
for (const y of [TK.y + 1, TOP - 1]) {
  box(TK.w + 2, 1.5, 1.5, frameBlack, 0, y, TK.d / 2); box(TK.w + 2, 1.5, 1.5, frameBlack, 0, y, -TK.d / 2);
  box(1.5, 1.5, TK.d + 2, frameBlack, -TK.w / 2, y, 0); box(1.5, 1.5, TK.d + 2, frameBlack, TK.w / 2, y, 0);
}
for (const x of [-TK.w / 2, TK.w / 2]) for (const z of [-TK.d / 2, TK.d / 2]) box(1.5, TK.h, 1.5, frameBlack, x, TK.y + TK.h / 2, z);
// substrate: a slightly lumpy slab
const subTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#c99a5d'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = ['#b98a4f', '#d8ab6c', '#a9773f'][i % 3]; g.fillRect((i * 97) % w, (i * 61) % h, 3 + i % 4, 2); }
}, [2, 1]);
const SUB_Y = TK.y + 4;
box(TK.w - 2, 4, TK.d - 2, std('#8d6e50', .95), 0, TK.y + 2, 0);

// ---------- lid ----------
const lid = new THREE.Group(); scene.add(lid);
const gridTex = canvasTex(256, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 2;
  for (let x = 0; x <= w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
}, [3, 3]);
gridTex.colorSpace = THREE.NoColorSpace;
const meshMat = new THREE.MeshStandardMaterial({ color: '#9aa1ad', metalness: .7, roughness: .35, alphaMap: gridTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
const meshPanel = new THREE.Mesh(new THREE.PlaneGeometry(TK.w - 2, TK.d - 2), meshMat);
meshPanel.rotation.x = -Math.PI / 2; meshPanel.position.y = 1.2; meshPanel.castShadow = true; lid.add(meshPanel);
const lidDivider = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, TK.d + 2), new THREE.MeshStandardMaterial({ color: '#2b2c31' }));
lidDivider.position.y = 1.2; lid.add(lidDivider);
const lidFrame = std('#2b2c31', .4, { metalness: .5 });
box(TK.w + 3, 2.5, 3, lidFrame, 0, 1.2, TK.d / 2, .5, lid); box(TK.w + 3, 2.5, 3, lidFrame, 0, 1.2, -TK.d / 2, .5, lid);
box(3, 2.5, TK.d + 3, lidFrame, -TK.w / 2, 1.2, 0, .5, lid); box(3, 2.5, TK.d + 3, lidFrame, TK.w / 2, 1.2, 0, .5, lid);
const clipMat = () => std('#f06ea3', .35, { emissive: '#000000' });
const clips = [];
for (const side of [-1, 1]) {
  const pivot = new THREE.Group(); pivot.position.set(side * (TK.w / 2 + 1.5), 2.6, TK.d / 2 - 6); lid.add(pivot);
  const m = clipMat();
  const top = box(5, 1.2, 4, m, side * -1.2, 0, 0, .45, pivot);
  const leg = box(1.2, 6, 4, m, side * 1.2, -3, 0, .45, pivot);
  pivot.userData = { side, mat: m }; clips.push(pivot);
}
lid.position.set(0, TOP, 0);
const labelTex = canvasTex(1024, 256, (g, w, h) => {
  g.font = '900 150px "Inter Display", "Inter", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#5a1030'; g.strokeText('locking lid', w / 2, h / 2 + 6);
  g.fillStyle = '#ff5fa8'; g.fillText('locking lid', w / 2, h / 2);
});
const label = new THREE.Mesh(new THREE.PlaneGeometry(52, 13), new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false }));
label.rotation.set(-Math.PI / 2, 0, .12); label.position.set(-8, 3, 4); label.renderOrder = 20; lid.add(label);

// air dashes rising through the mesh
const airMat = new THREE.MeshBasicMaterial({ color: '#4c8fe0', transparent: true, opacity: 0, depthWrite: false });
const airs = [];
for (let i = 0; i < 9; i++) {
  const a = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 5, 10), airMat.clone());
  const tip = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 12), a.material); tip.position.y = 4; a.add(tip);
  a.userData = { x: -36 + (i * 23) % 72, z: -12 + (i * 11) % 24, phase: (i * .37) % 1 };
  a.renderOrder = 12; scene.add(a); airs.push(a);
}

// ---------- snake ----------
function track(points) {
  const c = new THREE.CatmullRomCurve3(points.map(p => V(...p)), false, 'centripetal');
  c.arcLengthDivisions = 800;
  return { curve: c, len: c.getLength() };
}
const SY = SUB_Y + 1.9, SNAKE_L = 135, R = 1.9;
const bx = TK.w / 2 - 4, bz = -TK.d / 2 + 5;
// lying in loose S-curves on the substrate, then up the back-right corner, over the rim, down the outside, away
const FLOOR_PATH = [[-38, SY, 14], [-36, SY, -6], [-26, SY, -14], [-16, SY, 0], [-8, SY, 13], [4, SY, 8], [10, SY, -8], [20, SY, -14], [30, SY, 0], [34, SY, 12], [40, SY, 0], [42, SY, -10]];
const escape = track([...FLOOR_PATH,
  [bx, SY + 4, bz], [bx, TK.y + 30, bz], [bx, TOP - 3, bz], [TK.w / 2 + 1, TOP + 3.5, bz], [TK.w / 2 + 4.5, TOP - 6, bz],
  [TK.w / 2 + 5, TK.y + 14, bz + 4], [TK.w / 2 + 8, TK.y + 2.6, bz + 14], [CAB.w / 2 - 1, TK.y + 2.4, 12], [CAB.w / 2 + 4.2, TK.y - 5, 14], [CAB.w / 2 + 4.2, 40, 17], [CAB.w / 2 + 4.2, 8, 20], [CAB.w / 2 + 12, 2.6, 26], [CAB.w / 2 + 55, 2.6, 45], [160, 2.6, 60]]);
const inside = track([...FLOOR_PATH,
  [bx, SY + 4, bz], [bx, TK.y + 30, bz], [bx, TOP - 4, bz], [bx - 6, TOP - 3.2, bz + 4], [bx - 16, TOP - 4, bz + 8]]);

const snakeTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#e8661a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f3c48a'; g.fillRect(0, h * .8, w, h * .2);            // belly
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = '#5b2310'; g.fillRect(x, h * .08, 12, h * .62);          // dark bands
    g.fillStyle = '#c44a1c'; g.fillRect(x + 3, h * .2, 6, h * .38);
  }
}, [SNAKE_L / 9, 1]);
const snakeMat = new THREE.MeshPhysicalMaterial({ map: snakeTex, roughness: .38, clearcoat: .6, clearcoatRoughness: .3 });
const SEG = 160, RAD = 16;
const body = new THREE.Mesh(new THREE.BufferGeometry(), snakeMat);
body.castShadow = true; scene.add(body);
const head = new THREE.Group(); scene.add(head);
const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), snakeMat);
skull.scale.set(4.2, 1.35, 2.3); skull.position.x = 2.2; skull.castShadow = true; head.add(skull);
const eyeMat = new THREE.MeshPhysicalMaterial({ color: '#0b0b0d', roughness: .05, clearcoat: 1 });
for (const s of [-1, 1]) {
  const e = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), eyeMat);
  e.scale.setScalar(.6); e.position.set(2.8, .6, s * 1.5); head.add(e);
  const glint = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  glint.position.set(3.1, .95, s * 1.9); head.add(glint);
}
const tongue = new THREE.Group(); head.add(tongue);
const tMat = std('#d8344a', .4);
const t1 = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 4, 6), tMat); t1.rotation.z = Math.PI / 2; t1.position.x = 2; tongue.add(t1);
for (const s of [-1, 1]) {
  const f = new THREE.Mesh(new THREE.CylinderGeometry(.15, .1, 1.8, 6), tMat);
  f.rotation.set(0, s * .5, Math.PI / 2); f.position.set(4.6, 0, s * .4); tongue.add(f);
}
tongue.position.set(6, -.4, 0);

const taper = u => (u < .4 ? lerp(.12, 1, Math.sqrt(u / .4)) : u > .95 ? lerp(1, .8, (u - .95) / .05) : 1);
function pointOn(tr, s) {
  if (s <= 0) return tr.curve.getPointAt(0).add(V(s, 0, 0));
  if (s >= tr.len) return tr.curve.getPointAt(1).addScaledVector(tr.curve.getTangentAt(1), s - tr.len);
  return tr.curve.getPointAt(s / tr.len);
}
const groundAt = p => {   // what surface is below a point (for the slither ripple)
  if (Math.abs(p.x) < TK.w / 2 && Math.abs(p.z) < TK.d / 2 && p.y < SY + 2) return true;
  return p.y < 3.5 || Math.abs(p.y - TK.y - 2.6) < 1.5;
};
function placeSnake(tr, h, t, { rear = 0 } = {}) {
  const N = 90, pts = [];
  for (let i = 0; i <= N; i++) {
    const s = h - SNAKE_L * (1 - i / N);
    const p = pointOn(tr, s);
    if (groundAt(p)) {      // lateral slither: push sideways relative to the path
      const tan = tr.curve.getTangentAt(clamp(s / tr.len, 0, 1));
      const side = V(-tan.z, 0, tan.x).normalize();
      p.addScaledVector(side, Math.sin(s * .16 - t * 3.2) * 1.2);
    }
    pts.push(p);
  }
  if (rear > 0) {           // rear up: lift the front third into an S, pulled back slightly
    for (let i = 0; i <= N; i++) {
      const u = i / N, f = ss(.6, 1, u) * rear, k = (u - .6) / .4;
      pts[i].y += f * 26 * Math.sin(k * Math.PI * .5);
      pts[i].x -= f * 8 * Math.sin(k * Math.PI);
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, SEG, R, RAD, false);
  const pos = g.attributes.position;
  for (let j = 0; j <= SEG; j++) {
    const c = curve.getPointAt(j / SEG), k = taper(j / SEG);
    for (let r = 0; r <= RAD; r++) {
      const i = j * (RAD + 1) + r;
      pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * k, c.y + (pos.getY(i) - c.y) * k, c.z + (pos.getZ(i) - c.z) * k);
    }
  }
  g.computeVertexNormals();
  body.geometry.dispose(); body.geometry = g;
  const hp = pts[N], prev = pts[N - 3];
  head.position.copy(hp);
  const dir = hp.clone().sub(prev).normalize();
  head.quaternion.setFromUnitVectors(V(1, 0, 0), dir);
  // keep the head upright-ish
  const flick = (t * 1.3) % 1;
  tongue.visible = flick > .8 && flick < .95;
  tongue.scale.x = Math.sin(lin(.8, .95, flick) * Math.PI);
}

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#dfe6ea', 1.7); scene.add(hemi);
const sunL = new THREE.DirectionalLight('#fff1dc', 2.4);
sunL.position.set(90, 260, 160); sunL.target.position.set(0, 90, 0); scene.add(sunL.target);
sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.radius = 8; sunL.shadow.blurSamples = 16; sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = .4;
Object.assign(sunL.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 600 });
scene.add(sunL);
const winL = new THREE.PointLight('#cfe6ff', 0, 300, 1.2); winL.position.set(WIN.x, WIN.y, -40); scene.add(winL);
const lampL = new THREE.PointLight('#ffb36b', 0, 400, 1.3); lampL.position.set(-60, 180, 80); scene.add(lampL);

// ---------- captions (lower third, word-by-word) + label ----------
const ACCENT = ['dusk', 'mesh', 'lid', 'clips', 'locking', 'glass', 'rim', 'shut', 'air'];
function drawOverlay(t) {
  ctx.clearRect(0, 0, W, H);
  const line = LINES.find(l => t >= l.s - .05 && t < l.e + .15);
  if (line) {
    const words = line.text.toLowerCase().replace(/[.,!?]/g, '').split(' ');
    const chunks = []; for (let i = 0; i < words.length; i += 2) chunks.push(words.slice(i, i + 2).join(' '));
    const ci = Math.min(chunks.length - 1, Math.floor((t - line.s) / (line.e - line.s) * chunks.length));
    const text = chunks[Math.max(0, ci)];
    ctx.font = '600 80px "Poppins", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#ffffff'; ctx.fillText(text, W / 2, 1385);
    ctx.shadowColor = 'transparent'; ctx.textAlign = 'left';
  }
  // label pops onto the lid
  // VHS-style streaks while rewinding
  const vhs = lin(L(3).s - .15, L(3).s - .05, t) * (1 - lin(L(3).s + .6, L(3).s + .75, t));
  if (vhs > 0) {
    for (let i = 0; i < 9; i++) {
      const y = ((i * 211 + Math.floor(t * 24) * 97) % 1900);
      ctx.fillStyle = `rgba(255,255,255,${.35 * vhs})`; ctx.fillRect(0, y, W, 6 + (i % 3) * 8);
      ctx.fillStyle = `rgba(255,80,120,${.12 * vhs})`; ctx.fillRect(0, y + 14, W, 4);
    }
  }
  // "Rewind" badge after the escape cut
  const rw = lin(L(3).s - .15, L(3).s, t) * (1 - lin(L(3).s + 1.4, L(3).s + 1.6, t));
  if (rw > 0) {
    ctx.save(); ctx.globalAlpha = rw;
    ctx.font = '700 78px "Poppins", sans-serif'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#f6c63d';
    for (const dx of [0, 40]) { ctx.beginPath(); ctx.moveTo(50 + dx, 92); ctx.lineTo(92 + dx, 62); ctx.lineTo(92 + dx, 122); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.fillText('Rewind', 150, 96);
    ctx.restore();
  }
}

// warm light patch thrown by the window onto the floor (soft-edged, additive)
const patchTex = canvasTex(256, 256, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  g.fillRect(w / 2 - 4, 0, 8, h); g.fillRect(0, h * .42, w, 8);        // window mullion shadows
});
const winPatch = new THREE.Mesh(new THREE.PlaneGeometry(130, 150), new THREE.MeshBasicMaterial({ map: patchTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .22 }));
winPatch.rotation.set(-Math.PI / 2, 0, .5); winPatch.position.set(30, .3, 80); winPatch.renderOrder = 2; scene.add(winPatch);
// a soft rug under the cabinet, a wall socket with a cable
const rug = new THREE.Mesh(new RoundedBoxGeometry(170, .6, 90, 2, .3), std('#b9c7d2', .9)); rug.position.set(0, .3, 20); rug.receiveShadow = true; scene.add(rug);
box(7, 10, 1, std('#f4f1ea', .6), 46, 32, -69.4, .4); box(1.4, 3, .6, std('#555', .6), 44.8, 33, -68.8); box(1.4, 3, .6, std('#555', .6), 47.2, 33, -68.8);

// ---------- flat 'cel' look ----------
// swap lit PBR materials for Lambert (soft, nearly flat shading); the ink pass adds the outlines
const flatCache = new Map();
const ramp = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const snakeFlat = new THREE.MeshToonMaterial({ map: snakeTex, gradientMap: ramp, emissive: '#ffffff', emissiveMap: snakeTex, emissiveIntensity: .35 });
const glassish = new Set([glassMat, streakMat, meshMat, airMat]);
scene.traverse(o => {
  if (!o.isMesh || !o.material || glassish.has(o.material) || o.material.isShaderMaterial || o.material.isMeshBasicMaterial) return;
  const m = o.material;
  if (m.transparent && !m.alphaTest && !m.alphaMap && !(m.map && m.map.format === THREE.RGBAFormat)) return;
  if (!flatCache.has(m)) {
    const toon = new THREE.MeshToonMaterial({ color: m.color, map: m.map || null, gradientMap: ramp, emissive: m.emissive || 0x000000,
      alphaTest: m.alphaTest || (m.transparent ? .5 : 0), side: m.side });
    if (m.map) { toon.color.multiplyScalar(1.15); }                 // photo textures read darker in toon light
    flatCache.set(m, toon);
  }
  const flat = flatCache.get(m);
  if (m === snakeMat) { o.material = snakeFlat; return; }
  if (o.parent && o.parent.userData && o.parent.userData.mat === m) o.parent.userData.mat = flat;
  o.material = flat;
});
scene.environment = null;
const noInk = [];
scene.traverse(o => { if (o.isMesh && (o.material === glassMat || o.material === streakMat || o.material === meshMat || o === label || o === winPatch || airs.includes(o))) noInk.push(o); });
const PS2 = !new URLSearchParams(location.search).has('clean');   // ?clean disables the PS2 look
const ink = createInk(renderer, W, H, { thickness: 1.6, ps2: PS2 ? 1 : 0 });

// ---------- shots ----------
// p = camera position, q = look-at target (cm). Each shot runs t0..t1.
let SHOTS = [];
function buildShots() {
  const s = [
    // wide front, slow push in
    { e: L(1).s, p0: [6, 140, 270], p1: [10, 134, 235], q0: [0, 104, 0], q1: [2, 104, 0] },
    // "but at dusk, it rears up": from front-right, closer, drifting toward the corner
    { e: L(2).s, p0: [95, 132, 175], p1: [105, 136, 150], q0: [18, 104, 0], q1: [28, 108, -6] },
    // "slips out over the rim": low on the right side, following it down
    { e: L(3).s - .2, p0: [175, 150, 165], p1: [185, 118, 160], q0: [42, 112, -6], q1: [55, 96, 6], follow: .2 },
    // rewind: wide again from slightly left
    { e: L(4).s, p0: [-40, 138, 250], p1: [-30, 140, 230], q0: [0, 104, 0], q1: [0, 106, 0] },
    // "clip on a mesh lid": high three-quarter angle, lid drops in
    { e: L(5).s, p0: [-85, 205, 175], p1: [-75, 198, 160], q0: [0, 112, 0], q1: [0, 114, 0] },
    // "mesh lets air through": closer on the mesh from above-front
    { e: L(6).s, p0: [25, 185, 120], p1: [10, 180, 108], q0: [4, 124, 0], q1: [0, 125, 0] },
    // "clips hold it shut": close on the right clip
    { e: L(7).s, p0: [120, 165, 125], p1: [110, 160, 112], q0: [42, 122, 12], q1: [42, 121, 12] },
    // "that's the locking lid": high angle, label on the lid
    { e: DURATION + 1, p0: [-20, 260, 165], p1: [-14, 245, 140], q0: [0, 116, 4], q1: [0, 118, 4] },
  ];
  let t0 = 0;
  SHOTS = s.map(x => { const r = { ...x, t0, t1: x.e }; t0 = x.e; return r; });
}

// ---------- timeline ----------
const L = i => LINES[i] || { s: i * 2.6, e: i * 2.6 + 2.3 };
const C = (a, b, k) => col(a).lerp(col(b), k);
export function renderAt(t) {
  if (!SHOTS.length) buildShots();
  const dusk = ss(L(1).s - .3, L(1).s + 1.6, t) * (1 - ss(L(3).s - .4, L(3).s + .1, t) * .4);
  skyMat.uniforms.top.value.copy(C('#86c3ea', '#3d4596', dusk));
  skyMat.uniforms.bot.value.copy(C('#d8eff8', '#f39a62', dusk));
  skyMat.uniforms.hill.value.copy(C('#7fb562', '#45604f', dusk));
  skyMat.uniforms.hill2.value.copy(C('#5f9a4c', '#384f42', dusk));
  sunL.color.copy(C('#fff4e2', '#ff9f68', dusk)); sunL.intensity = lerp(1.25, .9, dusk);
  sunL.position.set(lerp(140, 230, dusk), lerp(260, 150, dusk), lerp(120, 60, dusk));
  winPatch.material.color.copy(C('#fff3d6', '#ff9a5c', dusk)); winPatch.material.opacity = lerp(.22, .3, dusk);
  winPatch.position.x = lerp(30, -10, dusk);
  hemi.color.copy(C('#ffffff', '#9aa8e0', dusk)); hemi.intensity = lerp(2.6, 1.9, dusk);
  lampL.intensity = 0;
  scene.environmentIntensity = lerp(.45, .2, dusk);
  renderer.toneMappingExposure = lerp(1.05, .9, dusk);
  winL.intensity = 0;
  scene.background.copy(C('#cfe5d8', '#a9b8cf', dusk));

  // snake
  const cut = L(3).s - .15, rewEnd = cut + .9;
  const escapeH = (p, tt) => 175 + Math.sin(tt * 1.1) * 1.5 + p * (escape.len - 175 - 45);
  const escP = tt => ss(L(2).s - .1, cut - .05, tt);
  if (t < cut) {
    const rear = ss(L(1).s + .2, L(1).s + 1.2, t) * (1 - ss(L(2).s - .1, L(2).s + .4, t));
    placeSnake(escape, escapeH(escP(t), t), t, { rear });
  } else if (t < rewEnd) {
    // rewind: the escape runs backwards at speed
    const p = escP(cut) * (1 - ss(cut, rewEnd, t));
    placeSnake(escape, escapeH(p, t), t * -3);
  } else {
    const restH = 175, top = inside.len - 2;
    const climb = ss(L(6).s - .2, L(6).s + 1.0, t);
    const bonk = lin(L(6).s + 1.0, L(6).s + 1.25, t);
    const back = ss(L(6).s + 1.25, L(7).s + .3, t);
    let h = restH + Math.sin(t * 1.1) * 1.5 + climb * (top - restH) - back * (top - restH - 10);
    h -= Math.sin(bonk * Math.PI) * 4;
    placeSnake(inside, h, t);
  }

  // lid drop + clips
  const dropT = L(4).s + .55;
  const d = clamp((t - dropT) / .65);
  lid.visible = t > dropT - .02;
  lid.position.y = lerp(TOP + 120, TOP, outBounce(d));
  lid.rotation.z = (1 - outBounce(d)) * .08;
  clips.forEach((c, i) => {
    const ct = L(5).s - .35 + i * .3;
    const k = outBack(lin(ct, ct + .18, t));
    c.rotation.z = -c.userData.side * lerp(1.3, 0, k);
    const blink = (t > L(6).s + .4 && t < L(6).e) ? Math.sin(lin(L(6).s + .4, L(6).e, t) * Math.PI * 3) ** 2 : 0;
    const glow = Math.max(lin(ct, ct + .05, t) * (1 - lin(ct + .2, ct + .6, t)), blink);
    c.userData.mat.emissive.copy(col('#ff7ab5')).multiplyScalar(glow * .8);
    c.scale.setScalar(1 + glow * .2);
  });

  // air
  const airOn = ss(L(5).s - .1, L(5).s + .3, t) * (1 - ss(L(6).s + .2, L(6).s + .6, t));
  airs.forEach(a => {
    const k = (t * .55 + a.userData.phase) % 1;
    a.position.set(a.userData.x + Math.sin(k * 9 + a.userData.phase * 6) * 2, lerp(TOP - 22, TOP + 26, k), a.userData.z);
    a.material.opacity = airOn * Math.sin(k * Math.PI) * .85;
  });

  // camera: a shot list with hard cuts, each shot a slow move (like the reference edit)
  const shot = SHOTS.find(sh => t < sh.t1) || SHOTS[SHOTS.length - 1];
  const k = ss(shot.t0, shot.t1, t) * .85 + lin(shot.t0, shot.t1, t) * .15;
  camera.position.lerpVectors(V(...shot.p0), V(...shot.p1), k);
  camTarget.lerpVectors(V(...shot.q0), V(...shot.q1), k);
  if (shot.follow) camTarget.lerp(head.position, shot.follow);
  camera.fov = lerp(shot.f0 || 42, shot.f1 || shot.f0 || 42, k); camera.updateProjectionMatrix();
  const shake = Math.max(0, 1 - Math.abs(t - (dropT + .65)) * 7);
  camera.position.y += Math.sin(t * 80) * 1.2 * shake;
  camera.lookAt(camTarget);

  const lb = lin(L(7).s + .05, L(7).s + .4, t);
  label.visible = lb > 0; label.scale.setScalar(Math.max(.001, outBack(lb)));
  ink(scene, camera, noInk, Math.round(t * 30));
  drawOverlay(t);
  const fade = Math.min(lin(0, .35, t), 1 - lin(DURATION - .5, DURATION, t));
  if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H); }
}

const comp = document.createElement('canvas'); comp.width = W; comp.height = H;
const cctx = comp.getContext('2d');
window.frameAt = (t) => {
  renderAt(t);
  cctx.drawImage(renderer.domElement, 0, 0); cctx.drawImage(overlay, 0, 0);
  return comp.toDataURL('image/jpeg', 0.95);
};
window.DURATION = DURATION;

if (new URLSearchParams(location.search).has('render')) {
  document.body.classList.add('render');
  window.ready = true;
} else {
  const fit = () => document.documentElement.style.setProperty('--s', Math.min(innerWidth / W, innerHeight / H));
  fit(); addEventListener('resize', fit);
  let t0 = performance.now(), audio = null;
  addEventListener('click', () => {
    audio = audio || new Audio('./build/mix.wav');
    audio.currentTime = 0; audio.play(); t0 = performance.now();
  });
  const loop = () => { renderAt(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(loop); };
  loop();
}
