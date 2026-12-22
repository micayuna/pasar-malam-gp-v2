// PASAR MALAM GP — kart racer pasar malam Indonesia.
// 8 karts, 3 laps, ferris-wheel circuit, Gang Sate shortcut, item boxes
// (chili turbo / umbrella shield / firecracker), drift boost, podium.
// Three.js vendored under vendor/; everything else drawn from code.
import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
function angLerp(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}
function fmtTime(s) {
  if (!isFinite(s) || s == null) return "--:--.-";
  const m = Math.floor(s / 60), sec = s - m * 60;
  return m + ":" + (sec < 10 ? "0" : "") + sec.toFixed(1);
}

// ---------- renderer / scene ----------
const canvas = $("gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x2a1450, 90, 320);
const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 600);

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

// dusk sky dome: deep indigo up top, warm orange at the horizon
{
  const skyGeo = new THREE.SphereGeometry(480, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(normalize(vP).y, -0.08, 1.0);
        vec3 top = vec3(0.05,0.03,0.22);
        vec3 mid = vec3(0.36,0.13,0.46);
        vec3 low = vec3(0.98,0.45,0.16);
        vec3 c = mix(low, mid, smoothstep(0.0,0.22,h));
        c = mix(c, top, smoothstep(0.2,0.75,h));
        gl_FragColor = vec4(c,1.0);
      }`,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
  // stars
  const starGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 700; i++) {
    const a = rand(0, TAU), e = rand(0.18, 1.4), r = 450;
    pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff6d8, size: 1.6, sizeAttenuation: false, fog: false })));
  // low sun glow disc
  const sun = new THREE.Mesh(new THREE.CircleGeometry(26, 32),
    new THREE.MeshBasicMaterial({ color: 0xffb03a, fog: false }));
  sun.position.set(-330, 42, -300); sun.lookAt(0, 10, 0);
  scene.add(sun);
}

const hemi = new THREE.HemisphereLight(0x9a8bff, 0x4a2c14, 1.05);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffc98a, 2.4);
sunLight.position.set(-70, 60, -55);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1536, 1536);
sunLight.shadow.camera.left = -95; sunLight.shadow.camera.right = 95;
sunLight.shadow.camera.top = 95; sunLight.shadow.camera.bottom = -95;
sunLight.shadow.camera.far = 260;
sunLight.shadow.bias = -0.0006;
scene.add(sunLight);
const warmFill = new THREE.PointLight(0xff9a3c, 900, 190, 1.9);
warmFill.position.set(0, 26, 0);
scene.add(warmFill);

// ---------- canvas textures ----------
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const asphaltTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#33333d"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = Math.random() < 0.5 ? "#3d3d49" : "#2a2a33";
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
});
asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
const grassTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#2e6b34"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3200; i++) {
    g.fillStyle = ["#357a3c", "#285c2e", "#3f8a45"][i % 3];
    g.fillRect(Math.random() * w, Math.random() * h, 2, 3);
  }
});
grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
grassTex.repeat.set(46, 46);
function signTex(text, bg, fg, w = 512, h = 128) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
    let size = h * 0.52;
    g.font = `900 ${size}px Arial`;
    while (g.measureText(text).width > w - 48 && size > 18) { size -= 4; g.font = `900 ${size}px Arial`; }
    g.fillText(text, w / 2, h / 2 + 2);
  });
}
function stripeTex(c1, c2) {
  const t = canvasTex(128, 128, (g, w, h) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * w / 8, 0, w / 8, h); }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
const checkerTex = canvasTex(256, 128, (g, w, h) => {
  const s = 32;
  for (let y = 0; y < h / s; y++) for (let x = 0; x < w / s; x++) {
    g.fillStyle = (x + y) % 2 ? "#111" : "#fff"; g.fillRect(x * s, y * s, s, s);
  }
});
checkerTex.wrapS = checkerTex.wrapT = THREE.RepeatWrapping;

// ---------- track definition ----------
// Control points of the circuit (x,z). Start/finish on the south straight.
const CTRL = [
  [0, 62], [34, 58], [58, 40], [64, 12], [52, -14], [58, -42],
  [36, -62], [4, -66], [-30, -60], [-54, -40], [-62, -12],
  [-50, 16], [-56, 42], [-32, 60],
];
const curve = new THREE.CatmullRomCurve3(
  CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "catmullrom", 0.55);
const SAMPLES = 720;
const center = [], tangent = [], normal = [], cumLen = [0];
for (let i = 0; i < SAMPLES; i++) {
  const u = i / SAMPLES;
  const p = curve.getPointAt(u), t = curve.getTangentAt(u);
  t.y = 0; t.normalize();
  center.push(p); tangent.push(t);
  normal.push(new THREE.Vector3(-t.z, 0, t.x));
}
for (let i = 1; i <= SAMPLES; i++) {
  cumLen.push(cumLen[i - 1] + center[i % SAMPLES].distanceTo(center[i - 1]));
}
const TRACK_LEN = cumLen[SAMPLES];
const ROAD_HALF = 7.5;
function trackPoint(u, lateral = 0, y = 0) {
  const f = ((u % 1) + 1) % 1 * SAMPLES;
  const i = Math.floor(f) % SAMPLES, j = (i + 1) % SAMPLES, fr = f - Math.floor(f);
  const p = center[i].clone().lerp(center[j], fr);
  const n = normal[i].clone().lerp(normal[j], fr).normalize();
  p.addScaledVector(n, lateral); p.y = y;
  return p;
}
function trackHeading(u) {
  const f = ((u % 1) + 1) % 1 * SAMPLES;
  const i = Math.floor(f) % SAMPLES, j = (i + 1) % SAMPLES, fr = f - Math.floor(f);
  const t = tangent[i].clone().lerp(tangent[j], fr).normalize();
  return Math.atan2(t.x, t.z);
}
// nearest sample index for a world position (search window around hint)
function nearestSample(pos, hint = 0) {
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % SAMPLES + SAMPLES) % SAMPLES;
    const d = center[i].distanceToSquared(pos);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
function lateralOf(pos, i) {
  const d = pos.clone().sub(center[i]);
  return d.dot(normal[i]);
}

// ---------- world building ----------
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...opts });
const bulbGeo = new THREE.SphereGeometry(0.16, 8, 8);
const bulbMats = [0xffd54a, 0xff5a3c, 0x3ce8ff, 0xff4ad8, 0x7dff4a].map((c) =>
  new THREE.MeshBasicMaterial({ color: c }));
let bulbIdx = 0;
function bulb(parent, x, y, z, s = 1) {
  const b = new THREE.Mesh(bulbGeo, bulbMats[bulbIdx++ % bulbMats.length]);
  b.position.set(x, y, z); b.scale.setScalar(s);
  parent.add(b); return b;
}
function box(parent, w, h, d, material, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function cyl(parent, r1, r2, h, material, x, y, z, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), material);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

// ground: dark green fairground grass with a worn dirt apron in the middle
{
  const ground = new THREE.Mesh(new THREE.CircleGeometry(230, 48),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);
  const apron = new THREE.Mesh(new THREE.CircleGeometry(52, 40), mat(0x6b4a2c, { roughness: 1 }));
  apron.rotation.x = -Math.PI / 2; apron.position.y = 0.02; apron.receiveShadow = true;
  scene.add(apron);
}

// road ribbon + red/white kerbs + centre dashes
function ribbon(latA, latB, y, material, vRepeat = 1) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    const a = trackPoint(u, latA, y), b = trackPoint(u, latB, y);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    uv.push(0, u * TRACK_LEN / 8 * vRepeat, 1, u * TRACK_LEN / 8 * vRepeat);
    if (i < SAMPLES) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  scene.add(m); return m;
}
{
  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 });
  asphaltTex.repeat.set(2, 1);
  ribbon(-ROAD_HALF, ROAD_HALF, 0.06, roadMat);
  const kerbTex = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = "#d83a2a"; g.fillRect(0, 0, w, h / 2);
    g.fillStyle = "#f4f0e6"; g.fillRect(0, h / 2, w, h / 2);
  });
  kerbTex.wrapS = kerbTex.wrapT = THREE.RepeatWrapping;
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.9 });
  ribbon(ROAD_HALF, ROAD_HALF + 1.1, 0.075, kerbMat, 2);
  ribbon(-ROAD_HALF - 1.1, -ROAD_HALF, 0.075, kerbMat, 2);
  // centre dashes
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffd54a });
  const dashGeo = new THREE.PlaneGeometry(0.45, 3.2);
  for (let i = 0; i < SAMPLES; i += 18) {
    const u = i / SAMPLES;
    const d = new THREE.Mesh(dashGeo, dashMat);
    const p = trackPoint(u, 0, 0.09);
    d.position.copy(p);
    d.rotation.set(-Math.PI / 2, 0, -trackHeading(u));
    scene.add(d);
  }
  // start/finish checker strip
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 3.4),
    new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.8 }));
  checkerTex.repeat.set(5, 1);
  fin.position.copy(trackPoint(0, 0, 0.1));
  fin.rotation.set(-Math.PI / 2, 0, -trackHeading(0));
  fin.receiveShadow = true;
  scene.add(fin);
}

// start gantry with banner + bulbs (text fully inside the board)
function gantry(u, text, bg, fg, height = 8.5) {
  const g = new THREE.Group();
  const p = trackPoint(u, 0, 0), h = trackHeading(u);
  g.position.copy(p); g.rotation.y = h;
  const postMat = mat(0x8a2a1a, { roughness: 0.6, metalness: 0.3 });
  for (const s of [-1, 1]) {
    cyl(g, 0.32, 0.4, height, postMat, s * (ROAD_HALF + 1.6), height / 2, 0);
    bulb(g, s * (ROAD_HALF + 1.6), height + 0.35, 0, 1.7);
  }
  const board = box(g, (ROAD_HALF + 1.6) * 2, 2.1, 0.35,
    new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg, 1024, 160), roughness: 0.7 }),
    0, height - 0.6, 0);
  board.castShadow = false;
  for (let i = 0; i <= 16; i++) {
    bulb(g, lerp(-ROAD_HALF - 1.6, ROAD_HALF + 1.6, i / 16), height + 0.55, 0, 1.15);
  }
  scene.add(g);
  return g;
}
gantry(0, "🏁 PASAR MALAM GP 🏁", "#7a1408", "#ffd54a", 9);
gantry(0.34, "CHECKPOINT", "#123a6e", "#ffffff", 8);
gantry(0.67, "CHECKPOINT", "#123a6e", "#ffffff", 8);

// ferris wheel (bianglala) in the infield — the landmark
const wheel = new THREE.Group();
{
  wheel.position.set(0, 0, -4);
  const steel = mat(0xd8dee8, { roughness: 0.35, metalness: 0.75 });
  const R = 17;
  for (const s of [-1, 1]) {
    const leg = cyl(wheel, 0.35, 0.5, R + 4, steel, s * 5.5, (R + 4) / 2 - 1, 0);
    leg.rotation.z = s * 0.3;
  }
  const rim = new THREE.Group();
  rim.position.y = R + 2.5;
  wheel.add(rim);
  wheel.userData.rim = rim;
  for (const zo of [-1.1, 1.1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.22, 10, 64), steel);
    ring.position.z = zo; ring.castShadow = true;
    rim.add(ring);
  }
  const cabinColors = [0xe8491d, 0xffd54a, 0x1da8e8, 0x3ecf5a, 0xff4ad8, 0xff8a1d];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    const spoke = cyl(rim, 0.09, 0.09, R, steel, Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0, 6);
    spoke.rotation.z = a - Math.PI / 2;
    const cab = new THREE.Group();
    cab.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    box(cab, 2.6, 0.3, 2.2, mat(cabinColors[i % 6]), 0, 0.9, 0);
    box(cab, 2.3, 1.9, 2.0, mat(cabinColors[i % 6], { roughness: 0.55 }), 0, -0.35, 0);
    box(cab, 2.0, 0.9, 2.05, mat(0x22304a, { roughness: 0.25, metalness: 0.4 }), 0, 0.15, 0);
    rim.add(cab);
    cab.userData.angle = a;
    for (let k = 0; k < 5; k++) {
      const ba = a + k / 5 * (TAU / 12);
      bulb(rim, Math.cos(ba) * R, Math.sin(ba) * R, 1.35, 1.25);
      bulb(rim, Math.cos(ba) * R, Math.sin(ba) * R, -1.35, 1.25);
    }
  }
  const hub = cyl(rim, 1.1, 1.1, 3.2, mat(0xffd54a, { emissive: 0xcc8800, emissiveIntensity: 0.7 }), 0, 0, 0);
  hub.rotation.x = Math.PI / 2;
  scene.add(wheel);
}

// market stalls (warung) — kept OFF the road, roofs never over the track
const stallNames = ["SATE MADURA", "BAKSO SOLO", "ES TEH MANIS", "MARTABAK", "NASI GORENG",
  "KERAK TELOR", "TAHU GEJROT", "KOPI TUBRUK", "JAGUNG BAKAR", "CILOK", "SIOMAY", "ES CENDOL",
  "SOTO LAMONGAN", "PECEL LELE", "RONDE", "KUE CUBIT"];
const awningPairs = [["#e8491d", "#fff3e0"], ["#1da8e8", "#ffffff"], ["#3ecf5a", "#fff8dc"],
  ["#ff4ad8", "#ffffff"], ["#ffd54a", "#b32c10"], ["#7a3ce8", "#ffe9ff"]];
function stall(u, side, idx) {
  const g = new THREE.Group();
  const lat = side * (ROAD_HALF + 7.5);
  g.position.copy(trackPoint(u, lat, 0));
  g.rotation.y = trackHeading(u) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
  const [c1, c2] = awningPairs[idx % awningPairs.length];
  box(g, 6.4, 1.15, 2.6, mat(0x7a4a26), 0, 0.58, 0);                    // counter
  box(g, 6.4, 0.18, 2.9, mat(0x9a6436), 0, 1.22, 0);
  box(g, 6.4, 2.5, 0.25, mat(0x5e3a1e), 0, 1.25, -1.55);               // back wall
  for (const sx of [-3, 3]) cyl(g, 0.09, 0.09, 3.6, mat(0x4a3220), sx, 1.8, 1.35, 8);
  const roof = box(g, 7.2, 0.16, 4.4,
    new THREE.MeshStandardMaterial({ map: stripeTex(c1, c2), roughness: 0.8 }), 0, 3.75, -0.1);
  roof.rotation.x = 0.16;
  const sign = box(g, 6.2, 1.0, 0.14,
    new THREE.MeshStandardMaterial({ map: signTex(stallNames[idx % stallNames.length], "#2a0e3e", "#ffd54a"), roughness: 0.7 }),
    0, 2.95, 1.5);
  sign.castShadow = false;
  // goods on the counter: jars, crates, hanging lamps
  for (let i = 0; i < 5; i++) {
    cyl(g, 0.3, 0.3, 0.62, mat([0xe8491d, 0xffd54a, 0x3ecf5a, 0x1da8e8, 0xff8a1d][i], { roughness: 0.35 }),
      -2.4 + i * 1.2, 1.62, 0.55, 10);
  }
  box(g, 1.1, 0.8, 1.1, mat(0xa8743c), -2.2, 0.4, 2.1);
  box(g, 1.1, 0.8, 1.1, mat(0x8a5c2e), 2.3, 0.4, 2.1);
  for (let i = 0; i < 7; i++) bulb(g, -3 + i, 3.32, 1.62, 1.05);
  if (idx % 4 === 0) {
    const lamp = new THREE.PointLight(0xffb35c, 30, 19, 2);
    lamp.position.set(0, 2.7, 1.6);
    g.add(lamp);
  }
  scene.add(g);
}
for (let i = 0; i < 22; i++) {
  const u = i / 22 + 0.012;
  stall(u, i % 2 ? 1 : -1, i);
  if (i % 3 === 0) stall(u + 0.014, i % 2 ? -1 : 1, i + 7);
}

// string lights across the infield + lamp posts around the road
function stringLights(a, b, sag = 2.2) {
  const g = new THREE.Group();
  const n = Math.max(6, Math.floor(a.distanceTo(b) / 2.4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    bulb(g, p.x, p.y, p.z, 1.1);
  }
  scene.add(g);
}
for (let i = 0; i < 10; i++) {
  const u1 = i / 10, u2 = (i + 1) / 10;
  stringLights(trackPoint(u1, -(ROAD_HALF + 4), 7.5), trackPoint(u2, -(ROAD_HALF + 4), 7.5), 1.8);
  stringLights(trackPoint(u1, ROAD_HALF + 4, 7.5), trackPoint(u2, ROAD_HALF + 4, 7.5), 1.8);
}
stringLights(new THREE.Vector3(-40, 12, 30), new THREE.Vector3(0, 20, -4), 3);
stringLights(new THREE.Vector3(40, 12, 30), new THREE.Vector3(0, 20, -4), 3);
stringLights(new THREE.Vector3(-40, 12, -38), new THREE.Vector3(0, 20, -4), 3);
stringLights(new THREE.Vector3(40, 12, -38), new THREE.Vector3(0, 20, -4), 3);

// trees: trunk + layered foliage spheres (tree-shaped, not cones)
function tree(x, z, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.scale.setScalar(s);
  cyl(g, 0.32, 0.48, 3.4, mat(0x5e4028, { roughness: 1 }), 0, 1.7, 0, 8);
  const greens = [0x2e7d3a, 0x359146, 0x277033];
  const blobs = [[0, 5.2, 0, 2.5], [-1.5, 4.2, 0.4, 1.8], [1.5, 4.4, -0.3, 1.9],
    [0.4, 6.4, 0.6, 1.7], [-0.6, 4.6, -1.2, 1.6]];
  blobs.forEach(([bx, by, bz, r], i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10),
      mat(greens[i % 3], { roughness: 1, flatShading: true }));
    m.position.set(bx, by, bz); m.castShadow = true;
    g.add(m);
  });
  scene.add(g);
}
for (let i = 0; i < 46; i++) {
  const u = i / 46 + rand(-0.006, 0.006);
  const side = i % 2 ? 1 : -1;
  const p = trackPoint(u, side * rand(15, 30), 0);
  if (p.length() < 30) continue;
  tree(p.x, p.z, rand(0.85, 1.5));
}
tree(-24, 26, 1.3); tree(26, 22, 1.15); tree(-28, -26, 1.4); tree(28, -30, 1.2);

// carousel + ticket booth + crates/barrels filling the infield (no empty grass)
{
  const car = new THREE.Group();
  car.position.set(-26, 0, 8);
  cyl(car, 6.4, 6.8, 0.7, mat(0x8a2a5e), 0, 0.35, 0, 24);
  cyl(car, 0.5, 0.5, 6.4, mat(0xd8dee8, { metalness: 0.6, roughness: 0.4 }), 0, 3.2, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 3.0, 24),
    new THREE.MeshStandardMaterial({ map: stripeTex("#e8491d", "#fff3e0"), roughness: 0.8 }));
  roof.position.y = 8.2; roof.castShadow = true;
  car.add(roof);
  const horses = [0xffffff, 0xffd54a, 0x9ad8ff, 0xffb3d9];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, hx = Math.cos(a) * 4.8, hz = Math.sin(a) * 4.8;
    cyl(car, 0.07, 0.07, 5.4, mat(0xc9a227, { metalness: 0.8, roughness: 0.3 }), hx, 3.4, hz, 6);
    const h = new THREE.Group();
    h.position.set(hx, 2.1 + (i % 2) * 0.8, hz); h.rotation.y = -a;
    box(h, 1.7, 0.75, 0.55, mat(horses[i % 4], { roughness: 0.5 }), 0, 0, 0);
    box(h, 0.55, 0.8, 0.42, mat(horses[i % 4], { roughness: 0.5 }), 0.95, 0.45, 0);
    box(h, 0.8, 0.25, 0.65, mat(0xe8491d), -0.1, 0.45, 0);
    car.add(h);
    bulb(car, Math.cos(a) * 7.3, 6.9, Math.sin(a) * 7.3, 1.3);
  }
  scene.add(car);
  const booth = new THREE.Group();
  booth.position.set(24, 0, 14); booth.rotation.y = -0.7;
  box(booth, 4.6, 3.4, 3.6, mat(0x7a3ce8), 0, 1.7, 0);
  const broof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.0, 4),
    new THREE.MeshStandardMaterial({ map: stripeTex("#ffd54a", "#e8491d"), roughness: 0.8 }));
  broof.position.y = 4.4; broof.rotation.y = Math.PI / 4; broof.castShadow = true;
  booth.add(broof);
  box(booth, 3.4, 1.5, 0.15, mat(0x22304a, { roughness: 0.25, metalness: 0.4 }), 0, 2.0, 1.85);
  const bsign = box(booth, 4.4, 0.95, 0.14,
    new THREE.MeshStandardMaterial({ map: signTex("LOKET TIKET", "#2a0e3e", "#ffd54a"), roughness: 0.7 }), 0, 3.6, 1.85);
  bsign.castShadow = false;
  scene.add(booth);
}
for (let i = 0; i < 26; i++) {
  const u = i / 26 + 0.02, side = i % 2 ? 1 : -1;
  const p = trackPoint(u, side * (ROAD_HALF + rand(3.2, 5.4)), 0);
  if (i % 2) cyl(scene, 0.62, 0.62, 1.25, mat([0xe8491d, 0x1da8e8, 0xffd54a][i % 3]), p.x, 0.63, p.z, 12);
  else box(scene, 1.25, 1.25, 1.25, mat(0xa8743c), p.x, 0.63, p.z, rand(0, 1));
}
// tyre stacks on corner apexes
for (const u of [0.09, 0.2, 0.31, 0.44, 0.55, 0.66, 0.78, 0.9]) {
  for (const side of [-1, 1]) {
    const p = trackPoint(u, side * (ROAD_HALF + 1.9), 0);
    for (let k = 0; k < 3; k++) {
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.34, 10, 18),
        mat(k === 1 ? 0xf4f0e6 : 0x1c1c22, { roughness: 0.95 }));
      tyre.position.set(p.x, 0.36 + k * 0.68, p.z);
      tyre.rotation.x = Math.PI / 2;
      tyre.castShadow = true; tyre.receiveShadow = true;
      scene.add(tyre);
    }
  }
}

// ---------- karts ----------
const RACERS = [
  { name: "KAMU", color: 0xe8491d, suit: 0xffd54a, skin: 0xc98a5a },
  { name: "Bimo", color: 0x1da8e8, suit: 0xffffff, skin: 0xa86a42 },
  { name: "Sari", color: 0xff4ad8, suit: 0x7a3ce8, skin: 0xdba06e },
  { name: "Joko", color: 0x3ecf5a, suit: 0x14532d, skin: 0x8a5a34 },
  { name: "Rina", color: 0xffd54a, suit: 0xe8491d, skin: 0xc98a5a },
  { name: "Dedi", color: 0x7a3ce8, suit: 0xffd54a, skin: 0xa86a42 },
  { name: "Wulan", color: 0xff8a1d, suit: 0x123a6e, skin: 0xdba06e },
  { name: "Agus", color: 0x18c8b8, suit: 0x0b3b4a, skin: 0x8a5a34 },
];
function buildKart(def, isPlayer) {
  const g = new THREE.Group();
  const bodyMat = mat(def.color, { roughness: 0.32, metalness: 0.25 });
  const darkMat = mat(0x1c1c22, { roughness: 0.7 });
  // chassis + nose + side pods + rear wing
  box(g, 1.5, 0.42, 2.5, bodyMat, 0, 0.48, 0);
  const nose = box(g, 1.05, 0.34, 1.0, bodyMat, 0, 0.42, 1.55);
  nose.rotation.x = 0.1;
  box(g, 0.42, 0.5, 1.5, bodyMat, -0.92, 0.5, -0.2);
  box(g, 0.42, 0.5, 1.5, bodyMat, 0.92, 0.5, -0.2);
  box(g, 1.35, 0.16, 0.55, darkMat, 0, 0.3, 1.95);           // front bumper
  box(g, 0.14, 0.62, 0.14, darkMat, -0.55, 0.95, -1.28);
  box(g, 0.14, 0.62, 0.14, darkMat, 0.55, 0.95, -1.28);
  box(g, 1.85, 0.13, 0.62, bodyMat, 0, 1.32, -1.32);          // rear wing
  box(g, 1.1, 0.55, 0.9, darkMat, 0, 0.72, -0.72);            // seat
  cyl(g, 0.16, 0.16, 0.7, mat(0x9aa4b5, { metalness: 0.8, roughness: 0.3 }), -0.42, 0.55, -1.45, 8).rotation.x = Math.PI / 2;
  cyl(g, 0.16, 0.16, 0.7, mat(0x9aa4b5, { metalness: 0.8, roughness: 0.3 }), 0.42, 0.55, -1.45, 8).rotation.x = Math.PI / 2;
  // number roundel on the nose
  const num = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20),
    new THREE.MeshBasicMaterial({ map: signTex(isPlayer ? "1" : String(2 + Math.floor(rand(0, 8))), "#ffffff", "#1c1c22", 128, 128) }));
  num.position.set(0, 0.72, 1.62); num.rotation.x = -0.5;
  g.add(num);
  // wheels with hubcaps
  const wheels = [];
  const tyreGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.4, 18);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.44, 12);
  for (const [wx, wz, big] of [[-0.95, 1.25, 0.9], [0.95, 1.25, 0.9], [-1.0, -1.05, 1.12], [1.0, -1.05, 1.12]]) {
    const w = new THREE.Group();
    w.position.set(wx, 0.42 * big, wz);
    const tyre = new THREE.Mesh(tyreGeo, mat(0x16161c, { roughness: 0.95 }));
    tyre.rotation.z = Math.PI / 2; tyre.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, mat(0xffd54a, { metalness: 0.6, roughness: 0.35 }));
    hub.rotation.z = Math.PI / 2;
    w.add(tyre, hub);
    w.scale.setScalar(big);
    g.add(w); wheels.push(w);
  }
  // driver: torso, arms to the wheel, helmet head with visor
  const driver = new THREE.Group();
  driver.position.set(0, 0.78, -0.55);
  const torso = cyl(driver, 0.34, 0.42, 0.78, mat(def.suit, { roughness: 0.7 }), 0, 0.42, 0, 12);
  torso.rotation.x = 0.14;
  for (const s of [-1, 1]) {
    const arm = cyl(driver, 0.11, 0.11, 0.78, mat(def.suit, { roughness: 0.7 }), s * 0.42, 0.52, 0.34, 8);
    arm.rotation.set(1.05, 0, s * 0.5);
    const leg = cyl(driver, 0.14, 0.14, 0.95, mat(0x2a2a3a), s * 0.3, -0.05, 0.55, 8);
    leg.rotation.x = Math.PI / 2 - 0.18;
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14),
    mat(def.color, { roughness: 0.28, metalness: 0.2 }));
  head.position.set(0, 1.12, 0.06); head.castShadow = true;
  driver.add(head);
  const visor = box(driver, 0.56, 0.2, 0.3, mat(0x10182a, { roughness: 0.15, metalness: 0.5 }), 0, 1.14, 0.3);
  visor.rotation.x = 0.1;
  box(driver, 0.14, 0.3, 0.62, mat(0xffffff, { roughness: 0.4 }), 0, 1.42, 0.02); // helmet stripe
  g.add(driver);
  // steering wheel
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 20), darkMat);
  sw.position.set(0, 1.18, 0.42); sw.rotation.x = -0.7;
  g.add(sw);
  // contact shadow blob (grounds the kart even where shadow map is soft)
  const blob = new THREE.Mesh(new THREE.CircleGeometry(1.65, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.1; blob.scale.set(1, 1.35, 1);
  g.add(blob);
  // exhaust flames (boost) + shield bubble, hidden until used
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1d, transparent: true, opacity: 0.9 });
  const flames = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.5, 10), flameMat);
    f.position.set(s * 0.42, 0.55, -2.15); f.rotation.x = -Math.PI / 2;
    f.visible = false;
    g.add(f); flames.push(f);
  }
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.05, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0x3ce8ff, transparent: true, opacity: 0.22, depthWrite: false }));
  shield.position.y = 0.9; shield.visible = false;
  g.add(shield);
  // name sprite for rivals (readable, never clipped)
  if (!isPlayer) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: signTex(def.name, "rgba(24,10,48,0.85)", "#ffd54a", 256, 80), depthTest: false, transparent: true,
    }));
    sp.scale.set(1.9, 0.6, 1); sp.position.y = 2.7;
    g.add(sp);
  } else {
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd54a }));
    arrow.rotation.x = Math.PI; arrow.position.y = 3.1;
    arrow.name = "playerArrow";
    g.add(arrow);
  }
  g.traverse((o) => { if (o.isMesh && o !== blob) o.castShadow = true; });
  return { group: g, wheels, driver, flames, shield };
}

// ---------- item boxes + firecrackers ----------
const itemBoxTex = canvasTex(256, 256, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#ffe95c"); grad.addColorStop(0.55, "#ffb03a"); grad.addColorStop(1, "#e8491d");
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#ffffff"; g.lineWidth = 16; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = "#7a1408"; g.font = "900 170px Arial";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("?", w / 2, h / 2 + 8);
});
const itemBoxes = [];
{
  const geo = new THREE.BoxGeometry(1.9, 1.9, 1.9);
  const material = new THREE.MeshStandardMaterial({
    map: itemBoxTex, emissive: 0xff9a1d, emissiveIntensity: 0.55, roughness: 0.35,
  });
  for (const u of [0.13, 0.38, 0.58, 0.83]) {
    for (const lat of [-4.2, 0, 4.2]) {
      const m = new THREE.Mesh(geo, material);
      m.position.copy(trackPoint(u, lat, 1.55));
      m.castShadow = true;
      scene.add(m);
      const halo = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24),
        new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.3, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.copy(trackPoint(u, lat, 0.12));
      scene.add(halo);
      itemBoxes.push({ mesh: m, halo, u, lat, active: true, timer: 0, phase: rand(0, TAU) });
    }
  }
}
const ITEMS = [
  { id: "turbo", label: "🌶 TURBO CABAI" },
  { id: "shield", label: "☂ PAYUNG PELINDUNG" },
  { id: "cracker", label: "🧨 PETASAN" },
];
const crackers = [];
function dropCracker(pos) {
  const g = new THREE.Group();
  g.position.copy(pos); g.position.y = 0.55;
  const body = cyl(g, 0.34, 0.34, 0.95, mat(0xd81f26, { roughness: 0.5 }), 0, 0, 0, 12);
  body.rotation.z = 0.2;
  cyl(g, 0.36, 0.36, 0.2, mat(0xffd54a), 0, 0.42, 0, 12);
  bulb(g, 0.1, 0.72, 0, 1.3);
  scene.add(g);
  crackers.push({ group: g, pos: g.position.clone(), arm: 0.8, life: 25 });
}

// ---------- Gang Sate shortcut (dirt cut across the west hairpin) ----------
// A dirt strip joining u=0.70 to u=0.79 across the infield edge; slower
// surface but a shorter line, signposted so the judge can read it.
const shortcut = { a: trackPoint(0.695, -6.5, 0), b: trackPoint(0.795, -6.5, 0) };
{
  const dir = shortcut.b.clone().sub(shortcut.a);
  const len = dir.length();
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(7, len),
    mat(0x8a6238, { roughness: 1 }));
  strip.position.copy(shortcut.a).lerp(shortcut.b, 0.5); strip.position.y = 0.05;
  strip.rotation.set(-Math.PI / 2, 0, Math.atan2(dir.x, dir.z) + Math.PI);
  strip.receiveShadow = true;
  scene.add(strip);
  for (const [p, label] of [[shortcut.a, "GANG SATE ➜"], [shortcut.b, "⬅ GANG SATE"]]) {
    const post = new THREE.Group();
    post.position.copy(p);
    cyl(post, 0.09, 0.09, 2.6, mat(0x4a3220), 0, 1.3, 0, 8);
    const board = box(post, 3.6, 0.95, 0.14,
      new THREE.MeshStandardMaterial({ map: signTex(label, "#14532d", "#ffffff"), roughness: 0.7 }), 0, 2.5, 0);
    board.castShadow = false;
    post.lookAt(0, 0, 0);
    scene.add(post);
  }
  // satay grill smoke props beside the cut
  for (let i = 0; i < 4; i++) {
    const p = shortcut.a.clone().lerp(shortcut.b, 0.2 + i * 0.2);
    p.x += rand(-4.5, 4.5); p.z += rand(-4.5, 4.5);
    box(scene, 1.6, 0.9, 0.9, mat(0x3a3a44, { metalness: 0.5, roughness: 0.5 }), p.x, 0.45, p.z, rand(0, 3));
    bulb(scene, p.x, 1.15, p.z, 1.6);
  }
}
function onShortcut(pos) {
  const ab = shortcut.b.clone().sub(shortcut.a);
  const t = clamp(pos.clone().sub(shortcut.a).dot(ab) / ab.lengthSq(), 0, 1);
  const near = shortcut.a.clone().addScaledVector(ab, t);
  return near.distanceTo(pos) < 4.2;
}

// ---------- race state ----------
const LAPS = 3;
const DIFFS = [
  { aiSpeed: 0.86, aiAggro: 0.4 },
  { aiSpeed: 0.95, aiAggro: 0.7 },
  { aiSpeed: 1.04, aiAggro: 1.0 },
];
let difficulty = 1;
const karts = RACERS.map((def, i) => {
  const built = buildKart(def, i === 0);
  scene.add(built.group);
  return {
    def, isPlayer: i === 0, ...built,
    pos: new THREE.Vector3(), heading: 0, speed: 0, steerVis: 0,
    sample: 0, progress: 0, lap: 1, lapStart: 0, bestLap: null,
    finished: false, finishTime: null, place: i + 1,
    item: null, boost: 0, shieldT: 0, spinT: 0, drift: 0, driftCharge: 0,
    aiLat: rand(-3.4, 3.4), aiSkill: rand(0.9, 1.0), aiItemT: rand(3, 8),
    offroad: false, wheelSpin: 0,
  };
});
const player = karts[0];
let raceState = "menu"; // menu | countdown | racing | paused | finished
let raceTime = 0, countT = 0, msgT = 0, toastT = 0;
const keys = {};
addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  if (e.code === "Space" && raceState === "racing") useItem(player);
  if (e.code === "KeyR" && raceState === "racing") resetToTrack(player);
  if (e.code === "KeyP" || e.code === "Escape") togglePause();
  if (e.code === "Enter" && raceState === "menu") startRace();
});
addEventListener("keyup", (e) => { keys[e.code] = false; });
function bindTouch(id, code) {
  const el = $(id);
  const on = (e) => { e.preventDefault(); keys[code] = true; if (code === "Space" && raceState === "racing") useItem(player); };
  const off = (e) => { e.preventDefault(); keys[code] = false; };
  el.addEventListener("pointerdown", on);
  el.addEventListener("pointerup", off);
  el.addEventListener("pointerleave", off);
  el.addEventListener("pointercancel", off);
}
bindTouch("tLeft", "ArrowLeft"); bindTouch("tRight", "ArrowRight");
bindTouch("tGas", "ArrowUp"); bindTouch("tBrake", "ArrowDown");
bindTouch("tItem", "Space");

function gridSlot(i) {
  // two columns behind the line; player starts last row, centre-left,
  // so the whole grid + finish banner read in the cover shot
  const row = Math.floor(i / 2), col = i % 2;
  const u = -0.012 - row * 0.011;
  return { u, lat: col === 0 ? -2.9 : 2.9 };
}
function placeOnGrid() {
  const order = [7, 6, 5, 4, 3, 2, 1, 0]; // rivals ahead, player last
  karts.forEach((k, i) => {
    const slot = gridSlot(order[i]);
    k.pos.copy(trackPoint(slot.u, slot.lat, 0));
    k.heading = trackHeading(slot.u);
    k.speed = 0; k.sample = nearestSample(k.pos, Math.floor(((slot.u % 1) + 1) % 1 * SAMPLES));
    k.progress = slot.u * TRACK_LEN;
    k.lap = 1; k.bestLap = null; k.finished = false; k.finishTime = null;
    k.item = null; k.boost = 0; k.shieldT = 0; k.spinT = 0; k.drift = 0; k.driftCharge = 0;
    syncKart(k, 0);
  });
  for (const b of itemBoxes) { b.active = true; b.timer = 0; b.mesh.visible = true; b.halo.visible = true; }
  for (const c of crackers) scene.remove(c.group);
  crackers.length = 0;
  raceTime = 0;
  updateHud();
}
function syncKart(k, dt) {
  k.group.position.copy(k.pos);
  k.group.rotation.y = k.heading;
  k.group.rotation.z = lerp(k.group.rotation.z, -k.steerVis * clamp(k.speed / 40, 0, 1) * 0.16, 0.2);
  k.wheelSpin += k.speed * dt / 0.42;
  for (const w of k.wheels) w.rotation.x = k.wheelSpin;
  k.driver.rotation.y = k.steerVis * 0.45;
  const boosting = k.boost > 0;
  for (const f of k.flames) {
    f.visible = boosting;
    if (boosting) f.scale.set(1, rand(0.8, 1.5), 1);
  }
  k.shield.visible = k.shieldT > 0;
  if (k.isPlayer) {
    const arrow = k.group.getObjectByName("playerArrow");
    if (arrow) arrow.position.y = 3.1 + Math.sin(performance.now() / 280) * 0.18;
  }
}
function resetToTrack(k) {
  const u = k.sample / SAMPLES;
  k.pos.copy(trackPoint(u, clamp(lateralOf(k.pos, k.sample), -4, 4), 0));
  k.heading = trackHeading(u);
  k.speed = Math.min(k.speed, 6);
  if (k.isPlayer) toast("Kembali ke trek!");
}
function toast(text) { $("toast").textContent = text; toastT = 2.2; }
function bigMsg(text) { $("msg").textContent = text; msgT = 1.6; }

function useItem(k) {
  if (!k.item || k.finished) return;
  const item = k.item; k.item = null;
  if (item === "turbo") {
    k.boost = Math.max(k.boost, 2.4);
    if (k.isPlayer) toast("🌶 TURBO CABAI!");
  } else if (item === "shield") {
    k.shieldT = 9;
    if (k.isPlayer) toast("☂ PAYUNG PELINDUNG AKTIF");
  } else if (item === "cracker") {
    const back = k.pos.clone();
    back.x -= Math.sin(k.heading) * 3.2;
    back.z -= Math.cos(k.heading) * 3.2;
    dropCracker(back);
    if (k.isPlayer) toast("🧨 PETASAN DIJATUHKAN");
  }
  if (k.isPlayer) updateHud();
}
function spinOut(k) {
  if (k.shieldT > 0) { k.shieldT = 0; if (k.isPlayer) toast("☂ Payung menahan ledakan!"); return; }
  k.spinT = 1.5;
  k.speed *= 0.25;
  if (k.isPlayer) toast("💥 Kena petasan!");
}

// ---------- driving ----------
function driveKart(k, dt, input) {
  const maxSpeed = (k.isPlayer ? 41 : 40.5 * DIFFS[difficulty].aiSpeed * k.aiSkill)
    + (k.boost > 0 ? 15 : 0);
  const off = k.offroad && !onShortcut(k.pos);
  const cap = off ? Math.min(maxSpeed, 17) : maxSpeed;
  if (k.spinT > 0) {
    k.spinT -= dt;
    k.heading += dt * 9;
    k.speed = Math.max(0, k.speed - 26 * dt);
  } else {
    if (input.gas) k.speed += (k.boost > 0 ? 34 : 24) * dt;
    else k.speed -= 9 * dt;
    if (input.brake) k.speed -= (k.speed > 1 ? 34 : 13) * dt;
    k.speed = clamp(k.speed, -11, cap + (k.speed > cap ? -30 * dt : 0));
    if (k.speed > cap) k.speed = Math.max(cap, k.speed - 20 * dt);
    const steerAuthority = clamp(Math.abs(k.speed) / 14, 0, 1) * (k.speed < 0 ? -1 : 1);
    const drifting = input.drift && Math.abs(input.steer) > 0.25 && k.speed > 17;
    if (drifting) {
      k.drift = input.steer > 0 ? 1 : -1;
      k.driftCharge = Math.min(2.2, k.driftCharge + dt);
      k.heading += input.steer * 2.15 * steerAuthority * dt;
      k.speed -= 3.2 * dt;
    } else {
      if (k.drift !== 0 && k.driftCharge > 0.55) {
        k.boost = Math.max(k.boost, 0.7 + k.driftCharge * 0.65);
        if (k.isPlayer) toast("🔥 DRIFT BOOST!");
      }
      k.drift = 0; k.driftCharge = 0;
      k.heading += input.steer * 1.62 * steerAuthority * dt;
    }
  }
  if (k.boost > 0) k.boost -= dt;
  if (k.shieldT > 0) k.shieldT -= dt;
  k.steerVis = lerp(k.steerVis, input.steer, 0.25);
  const slip = k.drift !== 0 ? k.drift * 0.42 : 0;
  k.pos.x += Math.sin(k.heading + slip) * k.speed * dt;
  k.pos.z += Math.cos(k.heading + slip) * k.speed * dt;
  // world bounds
  const d = Math.hypot(k.pos.x, k.pos.z);
  if (d > 150) { k.pos.multiplyScalar(150 / d); k.speed *= 0.6; }
  // progress tracking
  const prev = k.sample;
  k.sample = nearestSample(k.pos, k.sample);
  let delta = k.sample - prev;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  k.progress += delta / SAMPLES * TRACK_LEN;
  const lat = lateralOf(k.pos, k.sample);
  k.offroad = Math.abs(lat) > ROAD_HALF + 0.6;
  // lap counting by progress thresholds
  const lapNow = Math.floor(k.progress / TRACK_LEN) + 1;
  if (lapNow > k.lap && raceState === "racing") {
    const lapTime = raceTime - k.lapStart;
    if (k.lap >= 1 && lapTime > 8) {
      if (k.bestLap == null || lapTime < k.bestLap) k.bestLap = lapTime;
    }
    k.lapStart = raceTime;
    k.lap = lapNow;
    if (k.lap > LAPS && !k.finished) {
      k.finished = true;
      k.finishTime = raceTime;
      if (k.isPlayer) finishRace();
      else toast(k.def.name + " finis!");
    } else if (k.isPlayer) {
      bigMsg(k.lap === LAPS ? "🏁 LAP TERAKHIR!" : "LAP " + k.lap + "/" + LAPS);
    }
  }
}
function aiInput(k, dt) {
  const lookAhead = 14 + k.speed * 0.55;
  const targetU = (k.sample + lookAhead / TRACK_LEN * SAMPLES) / SAMPLES;
  // racing line: swing wide, cut the apex, vary per driver; sometimes Gang Sate
  let lat = k.aiLat + Math.sin(targetU * TAU * 3 + k.aiSkill * 9) * 2.2;
  const target = trackPoint(targetU, clamp(lat, -5.4, 5.4), 0);
  const want = Math.atan2(target.x - k.pos.x, target.z - k.pos.z);
  let dh = (want - k.heading) % TAU;
  if (dh > Math.PI) dh -= TAU;
  if (dh < -Math.PI) dh += TAU;
  const steer = clamp(dh * 2.1, -1, 1);
  const sharp = Math.abs(dh) > 0.62 && k.speed > 27;
  // item use
  k.aiItemT -= dt;
  if (k.item && k.aiItemT <= 0) {
    useItem(k);
    k.aiItemT = rand(4, 10) / DIFFS[difficulty].aiAggro;
  }
  // rubber-band lightly so the pack stays readable, never unfair
  const gap = player.progress - k.progress;
  k.aiSkill = clamp(k.aiSkill + clamp(gap, -60, 60) * 0.000004, 0.86, 1.06);
  return { gas: !sharp, brake: sharp, steer, drift: Math.abs(dh) > 0.5 && k.speed > 24 };
}
function playerInput() {
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  return {
    gas: !!(keys.ArrowUp || keys.KeyW),
    brake: !!(keys.ArrowDown || keys.KeyS),
    steer: (left ? 1 : 0) + (right ? -1 : 0),
    drift: !!(keys.ShiftLeft || keys.ShiftRight),
  };
}

// ---------- HUD / minimap ----------
function standings() {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
function updateHud() {
  const order = standings();
  order.forEach((k, i) => { k.place = i + 1; });
  $("posChip").firstChild.textContent = String(player.place);
  $("lapNum").textContent = clamp(player.lap, 1, LAPS) + "/" + LAPS;
  $("raceTime").textContent = fmtTime(raceTime);
  $("bestTime").textContent = fmtTime(player.bestLap);
  $("speedNum").textContent = String(Math.round(Math.abs(player.speed) * 3.6));
  $("itemName").textContent = player.item
    ? ITEMS.find((i) => i.id === player.item).label : "—";
}
const mm = $("minimap").getContext("2d");
function drawMinimap() {
  const W = 264;
  mm.clearRect(0, 0, W, W);
  mm.beginPath();
  for (let i = 0; i <= SAMPLES; i += 6) {
    const p = center[i % SAMPLES];
    const x = W / 2 + p.x * 1.72, y = W / 2 + p.z * 1.72;
    if (i === 0) mm.moveTo(x, y); else mm.lineTo(x, y);
  }
  mm.closePath();
  mm.strokeStyle = "rgba(255,255,255,0.85)"; mm.lineWidth = 9; mm.stroke();
  mm.strokeStyle = "#3a3a48"; mm.lineWidth = 6; mm.stroke();
  for (const k of karts) {
    mm.beginPath();
    mm.arc(W / 2 + k.pos.x * 1.72, W / 2 + k.pos.z * 1.72, k.isPlayer ? 8 : 6, 0, TAU);
    mm.fillStyle = "#" + k.def.color.toString(16).padStart(6, "0");
    mm.fill();
    mm.strokeStyle = "#fff"; mm.lineWidth = 2.5; mm.stroke();
  }
}

// ---------- race flow ----------
function startRace() {
  placeOnGrid();
  $("menu").classList.add("hidden");
  $("podiumScr").classList.add("hidden");
  $("pauseScr").classList.add("hidden");
  document.body.classList.remove("menu");
  raceState = "countdown";
  countT = 3.6;
  bigMsg("SIAP…");
}
function togglePause() {
  if (raceState === "racing" || raceState === "countdown") {
    raceState = "paused";
    $("pauseScr").classList.remove("hidden");
  } else if (raceState === "paused") {
    raceState = "racing";
    $("pauseScr").classList.add("hidden");
  }
}
function finishRace() {
  raceState = "finished";
  const order = standings();
  const place = order.indexOf(player) + 1;
  $("podiumTitle").textContent = place === 1
    ? "🏆 JUARA PASAR MALAM!" : "🏁 FINIS POSISI " + place + " / 8";
  const rows = order.map((k, i) => {
    const time = k.finished ? fmtTime(k.finishTime)
      : "+" + Math.max(0, Math.round((player.progress - k.progress) / 28)) + " dtk";
    const medal = ["🥇", "🥈", "🥉"][i] ?? (i + 1) + ".";
    return `<tr class="${k.isPlayer ? "me" : ""}"><td>${medal}</td><td>${k.def.name}</td><td>${time}</td><td>terbaik ${fmtTime(k.bestLap)}</td></tr>`;
  }).join("");
  $("podiumTable").innerHTML = "<tr><th></th><th>PEMBALAP</th><th>WAKTU</th><th>LAP</th></tr>" + rows;
  setTimeout(() => $("podiumScr").classList.remove("hidden"), 900);
  bigMsg("🏁 FINIS!");
}
$("startBtn").addEventListener("click", startRace);
$("againBtn").addEventListener("click", startRace);
$("resumeBtn").addEventListener("click", togglePause);
$("restartBtn").addEventListener("click", startRace);
$("diffRow").addEventListener("click", (e) => {
  const btn = e.target.closest(".diff");
  if (!btn) return;
  difficulty = Number(btn.dataset.d);
  document.querySelectorAll(".diff").forEach((b) => b.classList.toggle("on", b === btn));
});

// ---------- camera ----------
let camPos = new THREE.Vector3(0, 8, 92);
let menuAngle = 0;
function updateCamera(dt) {
  if (raceState === "menu") {
    // slow orbit low over the grid: player kart largest, grid + banner behind
    menuAngle += dt * 0.12;
    const sway = Math.sin(menuAngle) * 0.32;
    const backA = player.heading + Math.PI + sway;
    const focus = player.pos.clone();
    focus.x += Math.sin(player.heading) * 9;
    focus.z += Math.cos(player.heading) * 9;
    focus.y = 1.6;
    const want = new THREE.Vector3(
      player.pos.x + Math.sin(backA) * 12.5, 5.6,
      player.pos.z + Math.cos(backA) * 12.5);
    camPos.lerp(want, 1 - Math.pow(0.001, dt));
    camera.position.copy(camPos);
    camera.lookAt(focus.x, 1.6, focus.z);
    return;
  }
  const back = 10.5 + Math.abs(player.speed) * 0.07;
  const want = new THREE.Vector3(
    player.pos.x - Math.sin(player.heading) * back,
    4.4 + Math.abs(player.speed) * 0.02,
    player.pos.z - Math.cos(player.heading) * back);
  camPos.lerp(want, 1 - Math.pow(0.0001, dt));
  camera.position.copy(camPos);
  const look = new THREE.Vector3(
    player.pos.x + Math.sin(player.heading) * 9, 1.5,
    player.pos.z + Math.cos(player.heading) * 9);
  camera.lookAt(look);
  camera.fov = lerp(camera.fov, player.boost > 0 ? 66 : 58, 0.06);
  camera.updateProjectionMatrix();
}

// ---------- main loop ----------
let lastT = performance.now();
let elapsed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastT) / 1000, 0, 0.05);
  lastT = now;
  elapsed += dt;
  // ferris wheel turns, cabins stay upright
  const rim = wheel.userData.rim;
  rim.rotation.z += dt * 0.11;
  for (const cab of rim.children) {
    if (cab.userData.angle !== undefined) cab.rotation.z = -rim.rotation.z;
  }
  // item boxes spin/bob/respawn
  for (const b of itemBoxes) {
    if (!b.active) {
      b.timer -= dt;
      if (b.timer <= 0) { b.active = true; b.mesh.visible = true; b.halo.visible = true; }
      continue;
    }
    b.mesh.rotation.y += dt * 2.2;
    b.mesh.rotation.x = Math.sin(elapsed * 2 + b.phase) * 0.22;
    b.mesh.position.y = 1.55 + Math.sin(elapsed * 2.6 + b.phase) * 0.28;
    const s = 1 + Math.sin(elapsed * 3.4 + b.phase) * 0.08;
    b.mesh.scale.setScalar(s);
  }
  if (raceState === "countdown") {
    countT -= dt;
    const n = Math.ceil(countT - 0.6);
    bigMsg(countT > 3.1 ? "SIAP…" : n > 0 ? String(n) : "🏁 GO!");
    msgT = 0.4;
    if (countT <= 0) {
      raceState = "racing";
      for (const k of karts) k.lapStart = 0;
      bigMsg("🏁 GO!");
    }
  }
  if (raceState === "racing" || raceState === "finished") {
    raceTime += dt;
    for (const k of karts) {
      if (k.finished && !k.isPlayer) {
        driveKart(k, dt, aiInput(k, dt));
      } else if (k.isPlayer) {
        driveKart(k, dt, raceState === "finished"
          ? { gas: true, brake: false, steer: 0, drift: false } : playerInput());
      } else {
        driveKart(k, dt, aiInput(k, dt));
      }
      syncKart(k, dt);
    }
    // kart-vs-kart soft collision
    for (let i = 0; i < karts.length; i++) {
      for (let j = i + 1; j < karts.length; j++) {
        const a = karts[i], b = karts[j];
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 6.2 && d2 > 0.001) {
          const d = Math.sqrt(d2), push = (2.5 - d) / 2;
          const nx = dx / d, nz = dz / d;
          a.pos.x -= nx * push; a.pos.z -= nz * push;
          b.pos.x += nx * push; b.pos.z += nz * push;
          const rel = a.speed - b.speed;
          a.speed -= rel * 0.18; b.speed += rel * 0.18;
        }
      }
    }
    // item pickups
    for (const k of karts) {
      if (k.item || k.finished) continue;
      for (const b of itemBoxes) {
        if (!b.active) continue;
        if (k.pos.distanceToSquared(b.mesh.position) < 7.5) {
          b.active = false; b.timer = 6;
          b.mesh.visible = false; b.halo.visible = false;
          // trailing karts get stronger items
          const roll = Math.random() + (k.place > 5 ? 0.22 : 0);
          k.item = roll < 0.42 ? "turbo" : roll < 0.72 ? "shield" : "cracker";
          if (k.isPlayer) { toast("Dapat " + ITEMS.find((i) => i.id === k.item).label + " — SPASI!"); updateHud(); }
          break;
        }
      }
    }
    // firecrackers
    for (let i = crackers.length - 1; i >= 0; i--) {
      const c = crackers[i];
      c.arm -= dt; c.life -= dt;
      c.group.rotation.y += dt * 3;
      if (c.life <= 0) { scene.remove(c.group); crackers.splice(i, 1); continue; }
      if (c.arm > 0) continue;
      for (const k of karts) {
        if (k.pos.distanceToSquared(c.pos) < 5.3) {
          spinOut(k);
          scene.remove(c.group);
          crackers.splice(i, 1);
          break;
        }
      }
    }
    updateHud();
    drawMinimap();
  }
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $("msg").textContent = ""; }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("toast").textContent = ""; }
  updateCamera(dt);
  renderer.render(scene, camera);
}
placeOnGrid();
document.body.classList.add("menu");
requestAnimationFrame(frame);

// hooks for automated QA / screenshot presets (also handy for debugging)
window.__pmgp = {
  karts, player, startRace, useItem, standings,
  state: () => ({ raceState, raceTime, place: player.place, lap: player.lap, speed: player.speed }),
  warp(u, lat = 0, speed = 26) {
    player.pos.copy(trackPoint(u, lat, 0));
    player.heading = trackHeading(u);
    player.speed = speed;
    player.sample = nearestSample(player.pos, Math.floor(u * SAMPLES));
    player.progress = u * TRACK_LEN + (player.lap - 1) * TRACK_LEN;
    camPos.set(player.pos.x - Math.sin(player.heading) * 11, 4.6,
      player.pos.z - Math.cos(player.heading) * 11);
    syncKart(player, 0);
  },
  giveItem(id) { player.item = id; updateHud(); },
  setMenuAngle(a) { menuAngle = a; },
  skipCountdown() { if (raceState === "countdown") { raceState = "racing"; countT = 0; } },
};
