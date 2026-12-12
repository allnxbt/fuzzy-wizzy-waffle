// Scene 1 — "the locking lid". Flat 2D-looking cartoon built in three.js.
// World units = pixels of a 1080x1920 frame, origin bottom-left. Layering is by renderOrder (no depth test).
import * as THREE from 'three';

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

// ---------- renderer / camera ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);
const overlay = document.createElement('canvas');
overlay.width = W; overlay.height = H;
stage.appendChild(overlay);
const ctx = overlay.getContext('2d');

const scene = new THREE.Scene();
scene.background = col('#efe3c8');
const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -100, 100);
camera.position.set(W / 2, H / 2, 10);

function mat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: false, depthWrite: false });
}
function add(mesh, order, parent = scene) { mesh.renderOrder = order; parent.add(mesh); return mesh; }
// rectangle by corners (x0,y0)-(x1,y1)
function rect(x0, y0, x1, y1, color, order, opacity = 1, parent) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat(color, opacity));
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
  return add(m, order, parent);
}
function roundRect(x0, y0, x1, y1, r, color, order, parent) {
  const s = new THREE.Shape(), w = x1 - x0, h = y1 - y0;
  s.moveTo(r, 0); s.lineTo(w - r, 0); s.quadraticCurveTo(w, 0, w, r); s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h); s.lineTo(r, h); s.quadraticCurveTo(0, h, 0, h - r);
  s.lineTo(0, r); s.quadraticCurveTo(0, 0, r, 0);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat(color));
  m.position.set(x0, y0, 0);
  return add(m, order, parent);
}
function ellipse(x, y, rx, ry, color, order, parent) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), mat(color));
  m.position.set(x, y, 0); m.scale.set(rx, ry, 1);
  return add(m, order, parent);
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- room ----------
const OUT = '#3b2a20';                      // outline colour used everywhere
// wall with subtle stripes
const wallTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#efe3c8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e9dcbf'; g.fillRect(0, 0, w / 2, h);
});
wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(18, 1);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: wallTex, depthTest: false }));
wall.position.set(W / 2, H / 2, 0); add(wall, 0);
// floor (wood boards)
const floorTex = canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#c4935f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#b5844f';
  for (let i = 0; i < 4; i++) g.fillRect(0, i * 16 + 14, w, 2);
  g.fillRect(90, 0, 2, 16); g.fillRect(200, 16, 2, 16); g.fillRect(40, 32, 2, 16); g.fillRect(160, 48, 2, 16);
});
floorTex.wrapS = THREE.RepeatWrapping; floorTex.repeat.set(4, 1);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, 430), new THREE.MeshBasicMaterial({ map: floorTex, depthTest: false }));
floor.position.set(W / 2, 215, 0); add(floor, 1);
rect(0, 420, W, 446, '#f7efdc', 2); rect(0, 420, W, 424, '#a57a4d', 2);   // skirting board

// bookshelf (left)
rect(26, 424, 306, 1520, OUT, 3);
rect(34, 432, 298, 1512, '#9a6a44', 4);
const bookColors = ['#d9644a', '#4f86a6', '#e8b04a', '#6c9a5b', '#a35d8a', '#e4dccb', '#3f5d7a', '#c97b3c'];
for (let s = 0; s < 5; s++) {
  const y0 = 452 + s * 210;
  rect(34, y0 - 14, 298, y0, '#7c5233', 5);
  let x = 48, k = s * 3;
  while (x < 270) {
    const bw = 18 + ((k * 37) % 17), bh = 120 + ((k * 53) % 60);
    if (s === 2 && x > 170) { // a little plant on one shelf
      ellipse(232, y0 + 52, 46, 40, '#5d9150', 6); rect(206, y0, 258, y0 + 40, '#c56b45', 7); break;
    }
    rect(x - 2, y0, x + bw + 2, y0 + bh + 2, OUT, 6);
    rect(x, y0, x + bw, y0 + bh, bookColors[k % bookColors.length], 7);
    rect(x, y0 + bh - 26, x + bw, y0 + bh - 20, '#ffffff', 7, .35);
    x += bw + 4; k++;
  }
}

// picture frame on the wall
rect(452, 1418, 676, 1676, OUT, 3);
rect(462, 1428, 666, 1666, '#fbf6ea', 4);
const art = new THREE.Mesh(new THREE.PlaneGeometry(150, 180), new THREE.MeshBasicMaterial({
  map: canvasTex(150, 180, (g) => {
    g.fillStyle = '#7fb3c9'; g.beginPath(); g.arc(75, 100, 52, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8a35a'; g.fillRect(20, 140, 110, 22);
    g.strokeStyle = '#3b6e86'; g.lineWidth = 6; g.beginPath(); g.moveTo(30, 60); g.quadraticCurveTo(75, 10, 120, 60); g.stroke();
  }), depthTest: false, transparent: true
}));
art.position.set(564, 1547, 0); add(art, 5);

// window (right)
rect(752, 1236, 1040, 1720, OUT, 3);
rect(764, 1248, 1028, 1708, '#f7efdc', 4);
const skyMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { top: { value: col('#8fc6e6') }, bot: { value: col('#d6eef7') } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec2 vUv; void main(){ gl_FragColor=vec4(mix(bot,top,vUv.y),1.);\n#include <colorspace_fragment>\n}'
});
const sky = new THREE.Mesh(new THREE.PlaneGeometry(240, 436), skyMat);
sky.position.set(896, 1478, 0); add(sky, 5);
const sun = ellipse(950, 1440, 34, 34, '#ffd36b', 6);
// distant hills + fence
const hill1 = ellipse(842, 1250, 76, 38, '#8dbb6e', 7);
const hill2 = ellipse(960, 1250, 66, 30, '#78a85c', 7);
rect(752, 1212, 1040, 1248, OUT, 9);
for (let x = 776; x < 1020; x += 30) rect(x, 1260, x + 12, 1330, '#f2e6cf', 8);
rect(776, 1300, 1016, 1310, '#f2e6cf', 8);
rect(890, 1248, 902, 1708, '#f7efdc', 9); rect(764, 1474, 1028, 1486, '#f7efdc', 9);   // mullions
rect(736, 1212, 1056, 1240, OUT, 10); rect(740, 1216, 1052, 1236, '#fbf6ea', 11);     // sill
// potted plant on the sill
rect(960, 1236, 1014, 1290, OUT, 12); rect(964, 1240, 1010, 1286, '#d77a4f', 13);
for (const [dx, a] of [[-14, .5], [0, 0], [14, -.5]]) {
  const leaf = ellipse(987 + dx, 1318, 11, 32, '#4f8a45', 12); leaf.rotation.z = a;
}

// cabinet
roundRect(150, 420, 930, 780, 10, OUT, 20);
roundRect(158, 428, 922, 772, 8, '#a8754b', 21);
rect(158, 742, 922, 772, '#b88558', 22);
rect(170, 446, 532, 724, '#9b6a42', 22); rect(548, 446, 910, 724, '#9b6a42', 22);
rect(170, 446, 532, 452, OUT, 23, .25); rect(548, 446, 910, 452, OUT, 23, .25);
ellipse(512, 585, 8, 8, '#e7c27a', 23); ellipse(568, 585, 8, 8, '#e7c27a', 23);
rect(180, 400, 220, 428, OUT, 19); rect(860, 400, 900, 428, OUT, 19);              // feet

// ---------- tank ----------
const TK = { x0: 200, x1: 880, y0: 780, y1: 1190 };
rect(TK.x0, TK.y0, TK.x1, TK.y1, '#cfe8ec', 30, .55);                 // glass back
rect(TK.x0 + 8, TK.y0 + 8, TK.x1 - 8, TK.y0 + 60, '#c99a5d', 31);       // substrate
for (let i = 0; i < 40; i++) {                                           // substrate specks
  const x = TK.x0 + 20 + ((i * 97) % (TK.x1 - TK.x0 - 40)), y = TK.y0 + 16 + ((i * 31) % 38);
  ellipse(x, y, 4 + (i % 3), 3, '#b1824a', 32);
}
// glass front highlights (drawn over the snake when it is inside)
const glassFront = new THREE.Group(); scene.add(glassFront);
for (const [x, w] of [[300, 26], [340, 10], [690, 30]]) {
  const g = rect(x, TK.y0 + 80, x + w, TK.y1 - 40, '#ffffff', 60, .28, glassFront);
  g.rotation.z = -.22;
}
// frame bars
rect(TK.x0 - 10, TK.y0 - 6, TK.x1 + 10, TK.y0 + 12, '#2c2c30', 61);
rect(TK.x0 - 10, TK.y1 - 12, TK.x1 + 10, TK.y1 + 4, '#2c2c30', 61);
rect(TK.x0 - 10, TK.y0 - 6, TK.x0 + 6, TK.y1 + 4, '#2c2c30', 61);
rect(TK.x1 - 6, TK.y0 - 6, TK.x1 + 10, TK.y1 + 4, '#2c2c30', 61);

// ---------- lid ----------
const lid = new THREE.Group(); scene.add(lid);
const meshTex = canvasTex(256, 32, (g, w, h) => {
  g.fillStyle = '#4a4d55'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#a9afba'; g.lineWidth = 2;
  for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
});
meshTex.wrapS = THREE.RepeatWrapping; meshTex.repeat.set(3, 1);
const LID_H = 30, lidW = TK.x1 - TK.x0 + 28;
rect(-lidW / 2, 0, lidW / 2, LID_H, '#1e1f23', 0, 1, lid);
const meshPlane = new THREE.Mesh(new THREE.PlaneGeometry(lidW - 20, LID_H - 12), new THREE.MeshBasicMaterial({ map: meshTex, depthTest: false }));
meshPlane.position.set(0, LID_H / 2, 0); lid.add(meshPlane);
lid.children.forEach(c => { c.renderOrder = 70; }); meshPlane.renderOrder = 71;
const clips = [];
for (const side of [-1, 1]) {
  const clip = new THREE.Group();
  const body = rect(-14, -46, 14, 6, '#ef6aa0', 72, 1, clip);
  rect(-14, -46, 14, -36, '#c94d82', 73, 1, clip);
  rect(-14, -4, 14, 6, '#ff9cc4', 73, 1, clip);
  clip.userData.body = body;
  clip.position.set(side * (lidW / 2 - 4), LID_H - 2, 0);
  clip.userData.side = side;
  lid.add(clip); clips.push(clip);
}
const lidRestY = TK.y1;

// air particles (little wavy dashes that rise through the mesh)
const airGroup = new THREE.Group(); scene.add(airGroup);
const airs = [];
for (let i = 0; i < 14; i++) {
  const a = rect(-3, -14, 3, 14, '#ffffff', 80, .0, airGroup);
  a.userData = { x: TK.x0 + 50 + (i * 47) % (TK.x1 - TK.x0 - 100), phase: (i * 0.37) % 1 };
  airs.push(a);
}

// ---------- snake ----------
// The snake lives on a "track": a curve in world space. Its head sits at arc length h; its body trails behind.
function track(points) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  c.arcLengthDivisions = 600;
  return { curve: c, len: c.getLength() };
}
const FLOOR_Y = TK.y0 + 78, R = 17, SNAKE_L = 620;
// escape route: along the floor, up the right glass, over the rim, down the outside and off the cabinet
const escape = track([[120, FLOOR_Y], [300, FLOOR_Y], [560, FLOOR_Y], [790, FLOOR_Y + 6], [842, FLOOR_Y + 70],
  [846, 1000], [850, TK.y1 - 20], [880, TK.y1 + 26], [918, TK.y1 - 10], [930, 1000], [944, 820], [1010, 790], [1200, 790]]);
// inside route (with lid): floor, up the glass, bump under the lid
const inside = track([[100, FLOOR_Y], [300, FLOOR_Y], [560, FLOOR_Y], [790, FLOOR_Y + 6], [842, FLOOR_Y + 70],
  [846, 1000], [846, TK.y1 - 40], [820, TK.y1 - 30], [760, TK.y1 - 40]]);

const patternTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#e9772f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f4c27d'; g.fillRect(0, h * .7, w, h * .3);          // pale belly band
  for (let i = 0; i < 2; i++) {                                        // saddle blotches with dark border
    const x = i * w / 2 + 20;
    g.fillStyle = '#2e140c'; g.beginPath(); g.ellipse(x + 40, h * .32, 44, 34, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c0391f'; g.beginPath(); g.ellipse(x + 40, h * .32, 37, 27, 0, 0, Math.PI * 2); g.fill();
  }
});
patternTex.wrapS = THREE.RepeatWrapping; patternTex.repeat.set(SNAKE_L / 110, 1);
const bodyMat = new THREE.MeshBasicMaterial({ map: patternTex, depthTest: false, depthWrite: false });
const outlineMat = mat('#2a130b');
const SEG = 120, RAD = 12;
const bodyMesh = add(new THREE.Mesh(new THREE.BufferGeometry(), bodyMat), 41);
const outlineMesh = add(new THREE.Mesh(new THREE.BufferGeometry(), outlineMat), 40);
const head = new THREE.Group(); scene.add(head);
ellipse(0, 0, 33, 22, '#2a130b', 42, head);
ellipse(2, 0, 29, 18, '#e9772f', 43, head);
ellipse(-2, 4, 14, 8, '#c0391f', 44, head);
const eye = ellipse(14, 6, 6, 6, '#111', 45, head);
const eyeShine = ellipse(16, 8, 2, 2, '#fff', 46, head);
const tongue = new THREE.Group(); head.add(tongue);
rect(28, -2, 58, 2, '#d8344a', 41, 1, tongue);
rect(54, 0, 66, 3, '#d8344a', 41, 1, tongue).rotation.z = .5;
rect(54, -3, 66, 0, '#d8344a', 41, 1, tongue).rotation.z = -.5;

// every material goes through the transparent pass so renderOrder alone decides layering
const unifyLayers = () => scene.traverse(o => { if (o.material) { o.material.transparent = true; o.material.depthTest = false; } });
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function pointOn(tr, s) {
  if (s <= 0) { tr.curve.getPointAt(0, tmpA); return tmpA.clone().add(new THREE.Vector3(s, 0, 0)); }
  if (s >= tr.len) { tr.curve.getPointAt(1, tmpA); tr.curve.getTangentAt(1, tmpB); return tmpA.clone().addScaledVector(tmpB, s - tr.len); }
  return tr.curve.getPointAt(s / tr.len);
}
// thickness profile along body: u=0 tail, u=1 head
const taper = u => (u < .35 ? lerp(.15, 1, Math.sqrt(u / .35)) : u > .94 ? lerp(1, .75, (u - .94) / .06) : 1);

function buildTube(pts, radius, geomTarget) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, SEG, radius, RAD, false);
  const pos = g.attributes.position;
  for (let j = 0; j <= SEG; j++) {
    const c = curve.getPointAt(j / SEG), k = taper(j / SEG);
    for (let r = 0; r <= RAD; r++) {
      const i = j * (RAD + 1) + r;
      pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * k, c.y + (pos.getY(i) - c.y) * k, 0);
    }
  }
  geomTarget.geometry.dispose(); geomTarget.geometry = g;
}

function placeSnake(tr, h, t, opts = {}) {
  const { rear = 0, wiggle = 1 } = opts;
  const pts = [];
  const N = 60;
  for (let i = 0; i <= N; i++) {
    const s = h - SNAKE_L * (1 - i / N);
    const p = pointOn(tr, s).clone();
    if (p.y < FLOOR_Y + 30) p.y += Math.sin(s * 0.035 - t * 4) * 7 * wiggle;   // ripple while on the floor
    pts.push(p);
  }
  // rearing: lift the front of the body into an S-curve
  if (rear > 0) {
    for (let i = 0; i <= N; i++) {
      const u = i / N, f = ss(.62, 1, u) * rear;
      pts[i].y += f * 210 * Math.sin((u - .62) / .38 * Math.PI * .55);
      pts[i].x -= f * 70 * Math.sin((u - .62) / .38 * Math.PI);
    }
  }
  buildTube(pts, R, bodyMesh);
  buildTube(pts, R + 4, outlineMesh);
  const hp = pts[N], prev = pts[N - 2];
  head.position.set(hp.x, hp.y, 0);
  head.rotation.z = Math.atan2(hp.y - prev.y, hp.x - prev.x);
  const flick = (t * 1.3) % 1;
  tongue.visible = flick > .82 && flick < .95;
  tongue.scale.x = Math.sin(lin(.82, .95, flick) * Math.PI);
}

// ---------- dusk tint ----------
const tint = rect(0, 0, W, H, '#3a3f8f', 200, 0);
const warm = rect(0, 0, W, H, '#ff9a4a', 199, 0);

// ---------- captions + labels (2D overlay) ----------
const ACCENT = ['dusk', 'mesh', 'lid', 'clips', 'locking', 'glass', 'rim', 'shut', 'air'];
function drawCaption(t) {
  ctx.clearRect(0, 0, W, H);
  const line = LINES.find(l => t >= l.s - .05 && t < l.e + .22);
  if (line) {
    const pop = outBack(clamp((t - line.s + .05) / .18));
    const words = line.text.split(' ');
    ctx.save();
    ctx.translate(W / 2, 330);
    ctx.scale(pop, pop);
    ctx.font = '900 66px "Inter Display", "Inter", sans-serif';
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    // wrap into lines of max width
    const rows = []; let row = [];
    for (const w of words) {
      const test = [...row, w].join(' ');
      if (ctx.measureText(test).width > 900 && row.length) { rows.push(row); row = [w]; } else row.push(w);
    }
    rows.push(row);
    rows.forEach((r, ri) => {
      const total = r.reduce((a, w) => a + ctx.measureText(w).width, 0) + 20 * (r.length - 1);
      let x = -total / 2;
      const y = (ri - (rows.length - 1) / 2) * 82;
      for (const w of r) {
        const clean = w.toLowerCase().replace(/[^a-z']/g, '');
        ctx.lineWidth = 14; ctx.strokeStyle = '#141414'; ctx.strokeText(w, x, y);
        ctx.fillStyle = ACCENT.includes(clean) ? '#ffd23f' : '#ffffff'; ctx.fillText(w, x, y);
        x += ctx.measureText(w).width + 20;
      }
    });
    ctx.restore();
  }
  // "LOCKING LID" label with a pointer, at the end
  const lb = lin(19.25, 19.6, t);
  if (lb > 0) {
    const p = outBack(lb);
    const sx = W / 2, sy = H - worldToScreenY(TK.y1 + 120);
    ctx.save(); ctx.translate(sx, sy); ctx.scale(p, p);
    ctx.font = '900 54px "Inter Display", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText('LOCKING LID').width + 60;
    ctx.fillStyle = '#141414'; roundRect2D(-tw / 2 - 6, -46, tw + 12, 92, 26); ctx.fill();
    ctx.fillStyle = '#ef6aa0'; roundRect2D(-tw / 2, -40, tw, 80, 22); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('LOCKING LID', 0, 2);
    ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.moveTo(-18, 44); ctx.lineTo(18, 44); ctx.lineTo(0, 74); ctx.fill();
    ctx.restore();
  }
}
function roundRect2D(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function worldToScreenY(y) { // world y -> overlay pixel y measured from bottom, respecting camera zoom/pan
  return (y - camera.position.y) * camera.zoom + H / 2;
}

// ---------- timeline ----------
// beats follow the narration lines (s = start, e = end)
const L = i => LINES[i] || { s: i * 2.6, e: i * 2.6 + 2.3 };
export function renderAt(t) {
  const dusk = ss(L(1).s - .3, L(1).s + 1.6, t) * (1 - ss(L(3).s - .4, L(3).s + .1, t) * .35);
  // sky + light
  skyMat.uniforms.top.value.copy(col('#8fc6e6')).lerp(col('#4b4f9e'), dusk);
  skyMat.uniforms.bot.value.copy(col('#d6eef7')).lerp(col('#f6a46a'), dusk);
  sun.position.y = lerp(1440, 1300, dusk); sun.material.color.copy(col('#ffd36b')).lerp(col('#ff8a4a'), dusk);
  hill1.material.color.copy(col('#8dbb6e')).lerp(col('#4f6a55'), dusk);
  hill2.material.color.copy(col('#78a85c')).lerp(col('#435c49'), dusk);
  tint.material.opacity = .22 * dusk; warm.material.opacity = .06 * dusk;

  // --- snake ---
  // part 1: rest -> rear up -> escape over the rim -> gone
  // part 2 (after the cut): back inside; later it climbs and bonks the lid
  const cut = L(3).s - .15;
  if (t < cut) {
    const restH = 760;
    let h = restH + Math.sin(t * 1.1) * 8;
    let rear = 0;
    rear = ss(L(1).s + .2, L(1).s + 1.2, t) * (1 - ss(L(2).s - .1, L(2).s + .4, t));
    h += ss(L(2).s - .1, L(2).e + .2, t) * (escape.len - restH + SNAKE_L + 60);
    placeSnake(escape, h, t, { rear, wiggle: 1 - rear });
  } else {
    const restH = 700;
    const climb = ss(L(6).s - .2, L(6).s + 1.0, t);
    const bonk = lin(L(6).s + 1.0, L(6).s + 1.25, t);
    const back = ss(L(6).s + 1.25, L(7).s + .2, t);
    let h = restH + Math.sin(t * 1.1) * 8 + climb * (inside.len - restH - 40) - back * (inside.len - restH - 120);
    h -= Math.sin(bonk * Math.PI) * 18;
    placeSnake(inside, h, t, { wiggle: 1 - climb + back });
  }
  // glass reflections sit in front of the snake only while it is inside the tank
  glassFront.visible = true;

  // --- lid drop + clips ---
  const dropT = L(4).s + .55;
  const d = clamp((t - dropT) / .6);
  lid.visible = t > dropT - .02;
  lid.position.set((TK.x0 + TK.x1) / 2, lerp(lidRestY + 760, lidRestY, outBounce(d)), 0);
  clips.forEach((c, i) => {
    const ct = L(5).s - .35 + i * .3;       // each clip snaps shut
    const k = outBack(lin(ct, ct + .18, t));
    c.rotation.z = c.userData.side * lerp(1.1, 0, k);
    const glow = Math.max(lin(ct, ct + .05, t) * (1 - lin(ct + .2, ct + .6, t)), // snap flash
      Math.sin(lin(L(6).s + .4, L(6).e, t) * Math.PI * 3) ** 2 * (t > L(6).s + .4 && t < L(6).e ? 1 : 0));
    c.userData.body.material.color.copy(col('#ef6aa0')).lerp(col('#ffffff'), glow * .7);
    c.scale.setScalar(1 + glow * .25);
  });

  // --- air through the mesh ---
  const airOn = ss(L(5).s - .1, L(5).s + .3, t) * (1 - ss(L(6).s + .2, L(6).s + .6, t));
  airs.forEach(a => {
    const k = (t * .55 + a.userData.phase) % 1;
    a.position.set(a.userData.x + Math.sin(k * 9 + a.userData.phase * 6) * 10, lerp(TK.y1 - 140, TK.y1 + 160, k), 0);
    a.material.opacity = airOn * Math.sin(k * Math.PI) * .9;
  });

  // --- camera ---
  const zIn = ss(L(1).s, L(2).s, t) * (1 - ss(L(3).s - .2, L(3).s, t));
  const zLid = ss(L(4).s, L(4).s + .6, t) * (1 - ss(L(6).s - .3, L(6).s + .3, t));
  const zEnd = ss(L(7).s - .2, L(7).s + .5, t);
  camera.zoom = 1 + zIn * .12 + zLid * .16 + zEnd * .12;
  camera.position.x = W / 2 + zIn * 90;
  camera.position.y = H / 2 - 140 * (zIn + zLid + zEnd) / Math.max(1, zIn + zLid + zEnd) * Math.max(zIn, zLid, zEnd);
  const hz = H / 2 / camera.zoom, wz = W / 2 / camera.zoom;
  camera.position.y = clamp(camera.position.y, hz, H - hz);
  camera.position.x = clamp(camera.position.x, wz, W - wz);
  // a little impact shake when the lid lands
  const shake = Math.max(0, 1 - Math.abs(t - (dropT + .6)) * 8);
  camera.position.y += Math.sin(t * 90) * 6 * shake;
  camera.position.y = clamp(camera.position.y, hz, H - hz);
  camera.updateProjectionMatrix();

  // fade in / out
  const fade = Math.min(lin(0, .35, t), 1 - lin(DURATION - .5, DURATION, t));
  renderer.domElement.style.opacity = 1;
  tint.material.opacity = Math.max(tint.material.opacity, 0);
  renderer.render(scene, camera);
  drawCaption(t);
  if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H); }
}

unifyLayers();
// composite both canvases into one PNG data URL (used by the renderer script)
const comp = document.createElement('canvas'); comp.width = W; comp.height = H;
const cctx = comp.getContext('2d');
window.frameAt = (t) => {
  renderAt(t);
  cctx.drawImage(renderer.domElement, 0, 0); cctx.drawImage(overlay, 0, 0);
  return comp.toDataURL('image/jpeg', 0.95);
};
window.DURATION = DURATION;

// ---------- live preview ----------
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
  const loop = () => {
    const t = ((performance.now() - t0) / 1000) % DURATION;
    renderAt(t); requestAnimationFrame(loop);
  };
  loop();
}
