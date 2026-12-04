// Nova — the oracle, a 3D anime girl "on a video call" (VRM avatar rendered with three.js + three-vrm).
// app.js drives her through the exported Nova API. Calls made before the model has loaded only set state;
// she appears (fading in) once it is ready.
// Emotions: every moment has a base face (from the stage of the ritual, the prediction, or her mood) and short
// "feelings" on top (Nova.feel), each with a face recipe (nova/face.js), body language and anime signs.
// She does nothing on her own beyond breathing, blinking and eye contact: mind.js decides when she feels, speaks
// or acts (Nova.act), so every expression has a cause.
// Model: VRM1_Constraint_Twist_Sample by pixiv Inc. (VRM Public License 1.0), restyled at runtime by nova/style.js.
// Libraries: three.js (MIT), @pixiv/three-vrm (MIT). See nova/CREDITS.md.
import * as THREE from 'three';
import { GLTFLoader } from './nova/vendor/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from './nova/vendor/three-vrm.module.min.js';
import { styleNova } from './nova/style.js?v=1796402080';
import { createFace, FACES } from './nova/face.js?v=1796402080';

const pick = (a) => a[Math.floor(Math.random() * a.length)], rand = (a, b) => a + Math.random() * (b - a);
const ease = (c, t, dt, tau) => c + (t - c) * (1 - Math.exp(-dt / tau));
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const now = () => performance.now();

/* ---------------- feelings: face + body language + signs ---------------- */
// body: roll/yaw/pitch (head pose), look [x, y] (eyes off-camera), nod, bounce, lean, sway
const FEEL = {
  smile: { face: 'smile' },
  joy: { face: 'joy', body: { nod: -0.6, bounce: 1 }, sign: 'sparkle' },
  giggle: { face: 'giggle', body: { roll: 0.1, bounce: 1.4 }, sign: 'note' },
  excited: { face: 'excited', body: { lean: 0.6, bounce: 1 }, sign: 'sparkle' },
  surprised: { face: 'surprised', body: { nod: -1, pitch: -0.06 }, sign: '!' },
  shock: { face: 'shock', body: { nod: -1.2, pitch: -0.1 }, sign: '!' },
  pout: { face: 'pout', body: { yaw: 0.3, roll: 0.1, look: [0.6, 0.05] }, sign: 'vein' },
  angry: { face: 'angry', body: { pitch: 0.05 }, sign: 'vein' },
  sad: { face: 'sad', body: { pitch: 0.12, roll: -0.06 } },
  dizzy: { face: 'dizzy', body: { sway: 1, roll: 0.1 }, sign: 'swirl' },
  listen: { face: 'listen', body: { lean: 0.5, roll: 0.08 } },
  calm: { face: 'calm' },
  smug: { face: 'smug', body: { roll: -0.1, pitch: -0.05 } },
  shy: { face: 'shy', body: { pitch: 0.16, roll: 0.12, yaw: -0.12, look: [-0.35, -0.4] }, sign: 'heart' },
  love: { face: 'love', body: { roll: 0.12, bounce: 0.6 }, sign: 'heart' },
  thinking: { face: 'thinking', body: { roll: 0.14, yaw: 0.1, look: [0.45, 0.5] }, sign: '?' },
  realize: { face: 'surprised', body: { nod: -0.8 }, sign: '!' },
  sleepy: { face: 'sleepy', body: { pitch: 0.12, roll: 0.15 }, sign: 'z' },
  yawn: { face: 'yawn', body: { pitch: -0.12, roll: -0.06 }, sign: 'z' },
  hum: { face: 'hum', body: { sway: 1 }, sign: 'note' },
  fang: { face: 'fang', body: { roll: -0.08, bounce: 0.6 } },
};

// per-prediction mood: base face, a feeling that recurs, glow colour (hair rim/sheen) and iris tint
const LOOKS = {
  wealth: { face: 'smug', feel: 'fang', sign: 'sparkle', c: '#ffd84a', i: '#ffb300' },
  love: { face: 'love', feel: 'shy', sign: 'heart', c: '#ff4f8b', i: '#ff6aa8' },
  travel: { face: 'excited', feel: 'joy', sign: 'sparkle', c: '#ff9a4d', i: '#ff7a4d' },
  career: { face: 'smug', feel: 'smug', wink: true, c: '#5ab0ff', i: '#5a9bff' },
  health: { face: 'smile', feel: 'giggle', sign: 'note', c: '#3df0a0', i: '#3dd890' },
  knowledge: { face: 'thinking', feel: 'realize', first: 'thinking', c: '#6ad8ff', i: '#6ac8ff' },
  luck: { face: 'excited', feel: 'fang', wink: true, sign: 'sparkle', c: '#c2ff4a', i: '#9ae03a' },
  network: { face: 'smile', feel: 'love', sign: 'heart', c: '#4af2ff', i: '#4ad8ff' },
  change: { face: 'surprised', feel: 'excited', first: 'shock', c: '#d8c8ff', i: '#c94bff' },
  creativity: { face: 'hum', feel: 'hum', sign: 'note', c: '#ff4fd8', i: '#ff6ae0' },
  legendary: { face: 'joy', feel: 'love', sign: 'sparkle', c: '#ffe066', i: '#ffc400' },
  garden: { face: 'smile', feel: 'hum', sign: 'note', c: '#ff7ad8', i: '#39ff88' },
  market: { face: 'smug', feel: 'fang', sign: 'sparkle', c: '#ffb347', i: '#ff8a3d' },
  tide: { face: 'calm', feel: 'smile', c: '#4ad8ff', i: '#2bb4ff' },
  ascent: { face: 'excited', feel: 'joy', sign: 'sparkle', c: '#7ad7ff', i: '#ffd84a' },
  ghost: { face: 'calm', feel: 'thinking', first: 'thinking', c: '#d8e4ff', i: '#a89bff' },
  orbit: { face: 'surprised', feel: 'excited', first: 'surprised', c: '#ff9a4d', i: '#4ad8ff' },
  arcade: { face: 'fang', feel: 'giggle', wink: true, sign: 'note', c: '#ff2b6a', i: '#f9f002' },
  koi: { face: 'smile', feel: 'love', sign: 'heart', c: '#ff7a3d', i: '#ffa04d' },
  rain: { face: 'calm', feel: 'smile', first: 'sad', c: '#7affc1', i: '#b388ff' },
  key: { face: 'smug', feel: 'realize', first: 'thinking', sign: 'sparkle', c: '#ffd700', i: '#ffc400' },
  // her own past bleeding through; and her own future
  bleed: { face: 'sad', feel: 'shock', first: 'shock', c: '#ff2b4a', i: '#ff3355' },
  mia: { face: 'smile', feel: 'love', first: 'sad', sign: 'heart', c: '#ffb38a', i: '#ff9ac8' },
};

/* ---------------- state (valid before the model has loaded) ---------------- */
let root = null;
let mode = 'dream', look = null;
const S = { yaw: 0, pitch: 0, roll: 0, nod: 0, tiltX: 0, tiltY: 0, zoom: 0, lean: 0, bounce: 0, sway: 0, brow: 0 };
const T = { yaw: 0, pitch: 0, roll: 0, tiltX: 0, tiltY: 0, zoom: 0, lean: 0 };
let baseFace = 'smile', baseAmt = 0.6, feeling = null, feelUntil = 0, feelBody = null;
const faceW = {}; let blushW = 0;
let gaze = null, glance = null, glanceUntil = 0, scanP = 0, glow = 0, glowT = 0;
let talking = false, voiceLvl = -1, level = 0, talkPulse = 0, sayUntil = 0;
let shapes = null; const mouth = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 }, syl = { t: 0, open: false, k: 'aa', v: 0 };
let blinkT = -1, nextBlink = 1800, winkUntil = 0, nextLookFeel = 0, face = null;
// acts (Nova.act): short timed poses on top of everything else
const act = { turnAway: 0, side: 1, closeEyes: 0, leanIn: 0, coverEars: 0, waveAt: -1e9, lookUp: false, shut: 0 };
const pendingSigns = [];
const sign = (k) => { if (!k) return; if (face) face.emote(k); else pendingSigns.push(k); };

const timers = [];
const later = (ms, fn) => timers.push(setTimeout(fn, ms));
const clearLater = () => { timers.forEach(clearTimeout); timers.length = 0; };

// a feeling for a while: face + body language + its sign
function feel(name, ms = 2200, withSign = true) {
  const F = FEEL[name]; if (!F) return;
  feeling = F.face; feelUntil = now() + ms; feelBody = F.body || {};
  const b = feelBody;
  if (b.nod) S.nod = b.nod;
  if (b.bounce) S.bounce = b.bounce;
  if (b.look) { glance = new THREE.Vector3(b.look[0], b.look[1], 0); glanceUntil = now() + ms * 0.8; }
  if (withSign) sign(F.sign);
}
const setBase = (f, amt = 1) => { baseFace = f; baseAmt = amt; };

// glow colours (three.js colours; the defaults match nova/style.js)
const BASE = { rim: new THREE.Color(0.05, 0.35, 0.6), matcap: new THREE.Color(0.35, 0.5, 0.9), glow: new THREE.Color(0, 0, 0), iris: new THREE.Color(1, 1, 1) };
const col = {}, colT = {};
for (const k in BASE) { col[k] = BASE[k].clone(); colT[k] = BASE[k].clone(); }

function moodFor(m) {
  clearLater(); T.yaw = T.pitch = T.roll = T.zoom = T.lean = 0; gaze = null; feeling = null; feelBody = null;
  if (m === 'dream') setBase('smile', 0.55);
  if (m === 'awake') setBase('smile', 0.85);
  if (m === 'scan') { setBase('focused'); T.pitch = 0.22; }
  if (m === 'absorb') { setBase('shock'); feel('shock', 1200); T.pitch = -0.1; T.zoom = 0.15; }
  // "look into my eyes": glassy, unblinking stare, leaning in, irises glowing with the spiral
  if (m === 'trance') { setBase('hypno'); T.pitch = -0.03; T.zoom = 0.3; colT.iris.set('#7ff6ff'); colT.rim.set('#ff4fd8'); glowT = 0.6; }
  else if (m !== 'result') { colT.iris.copy(BASE.iris); colT.rim.copy(BASE.rim); }
  if (m === 'result') applyLook();
}
function applyLook() {
  const L = look && LOOKS[look];
  if (!L) { setBase('smile', 0.85); for (const k in BASE) colT[k].copy(BASE[k]); return; }
  setBase(L.face);
  feel(L.first || L.feel, 2600);
  if (L.first) later(2800, () => feel(L.feel, 2400)); // e.g. knowledge: thinking… then "!"
  nextLookFeel = now() + rand(5000, 7000);
  const c = new THREE.Color(L.c), white = new THREE.Color(1, 1, 1);
  colT.rim.copy(c); colT.matcap.copy(c).lerp(white, 0.25); colT.glow.copy(c).multiplyScalar(0.22); colT.iris.set(L.i).lerp(white, 0.35);
}

// one-off acts, asked for by mind.js
function doAct(name, data = {}) {
  const t = now();
  if (name === 'glance') { glance = new THREE.Vector3(pick([-1, 1]) * rand(0.4, 0.7), rand(-0.1, 0.25), 0); glanceUntil = t + 1300; }
  else if (name === 'tilt') { T.roll = pick([-1, 1]) * rand(0.08, 0.16); later(3000, () => { T.roll = 0; }); }
  else if (name === 'wave') act.waveAt = t;
  else if (name === 'turnAway') { act.turnAway = t + (data.ms || 3000); act.side = pick([-1, 1]); }
  else if (name === 'blink') { blinkT = 0; }
  else if (name === 'lookUp') act.lookUp = !data.off;
  else if (name === 'closeEyes') act.closeEyes = t + (data.ms || 2500);
  else if (name === 'leanIn') act.leanIn = t + 2500;
  else if (name === 'coverEars') { act.coverEars = t + 1200; feel('shock', 1200, false); }
  else if (name === 'crackle') Nova.glitch();
  else if (name === 'sign') sign(data);
}

// tap regions in head space (x right, y up, z towards you; metres), the same frame as the face signs
const REGIONS = [
  ['hair', [[0, 0.16, 0.02], [-0.07, 0.13, 0.02], [0.07, 0.13, 0.02]]],
  ['forehead', [[0, 0.105, 0.088]]],
  ['eyes', [[-0.033, 0.06, 0.08], [0.033, 0.06, 0.08]]],
  ['nose', [[0, 0.035, 0.09]]],
  ['cheek', [[-0.045, 0.02, 0.07], [0.045, 0.02, 0.07]]],
  ['mouth', [[0, 0, 0.085]]],
  ['ear', [[-0.09, 0.06, 0], [0.09, 0.06, 0]]],
];

/* ---------------- 3D scene ---------------- */
let renderer = null, canvas = null, scene = null, camera = null, vrm = null, styled = null;
// hair rim colour: cool blue → warm as memories come back (0..1)
const RIM_COOL = [0.05, 0.35, 0.6], RIM_WARM = [0.6, 0.38, 0.5];
let warmth = 0;
function applyWarmth() {
  if (!styled) return;
  const c = RIM_COOL.map((v, i) => v + (RIM_WARM[i] - v) * warmth);
  for (const m of styled.hairMats) if (m.parametricRimColorFactor) m.parametricRimColorFactor.setRGB(c[0], c[1], c[2]);
}
let headY = 1.4, hairTop = 1.6, hipsY = 0, lookTarget = null, hairMats = [], irisMats = [], W = 0, H = 0;

function resize() {
  const w = root.offsetWidth, h = root.offsetHeight; if (!w || !h || (w === W && h === H)) return;
  W = w; H = h;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

async function load() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvas = renderer.domElement; canvas.className = 'nova3d';
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(20, 600 / 760, 0.1, 20);
  const key = new THREE.DirectionalLight(0xfff4ee, 1.35); key.position.set(-1, 1.5, 2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x5fd8ff, 1.6); rim.position.set(1.5, 1.2, -1.5); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xb0a8ff, 0.3));

  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync('nova/nova.vrm?v=2', (e) => { loadProgress = e.total ? e.loaded / e.total : 0.5; });
  const v = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.combineSkeletons(gltf.scene); VRMUtils.rotateVRM0(v);
  v.scene.traverse((o) => { o.frustumCulled = false; });
  scene.add(v.scene);
  const bone = (n) => v.humanoid.getNormalizedBoneNode(n);
  bone('leftUpperArm').rotation.z = -1.2; bone('rightUpperArm').rotation.z = 1.2; // arms down from the T-pose
  bone('leftLowerArm').rotation.z = -0.15; bone('rightLowerArm').rotation.z = 0.15;
  styled = styleNova(v);
  applyWarmth();
  hipsY = bone('hips').position.y;
  face = createFace(v, styled.head);
  pendingSigns.splice(0).forEach((k) => face.emote(k));
  v.update(0);
  headY = v.humanoid.getRawBoneNode('head').getWorldPosition(new THREE.Vector3()).y + 0.06;
  lookTarget = new THREE.Object3D(); scene.add(lookTarget); v.lookAt.target = lookTarget;
  // top of her hair (skinned bounds), so the camera can always keep it in frame
  const box = new THREE.Box3();
  v.scene.traverse((o) => { if (o.isMesh && [].concat(o.material).some((m) => /HAIR/.test(m.name))) { o.updateMatrixWorld(true); box.expandByObject(o, true); } });
  if (!box.isEmpty()) hairTop = box.max.y;
  v.scene.traverse((o) => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
    if (/HAIR/.test(m.name) && !hairMats.includes(m)) hairMats.push(m);
    if (/EyeIris/.test(m.name) && !irisMats.includes(m)) irisMats.push(m);
  }); });
  vrm = v;
}
// starts downloading as soon as the module is imported; shown once init() has given it a place
let loadProgress = 0; // 0..1, for the loading screen
const ready = load().catch((e) => { console.error('Nova failed to load', e); return null; });
function mount() {
  if (!vrm || !root || canvas.parentNode) return;
  root.prepend(canvas);
  for (let i = 0; i < 3; i++) { acc = 99; render(40, now()); } // settle hair springs before she is seen
  requestAnimationFrame(() => root.classList.add('ready'));
  root.querySelector('.call-tag').innerHTML = '<i></i>LIVE · NOVA';
}

/* ---------------- per frame ---------------- */
let acc = 0;
function update(dt, t) {
  // the prediction's mood recurs now and then while she waits for you
  if (mode === 'result' && look && now() > nextLookFeel && !talking) {
    const L = LOOKS[look]; nextLookFeel = now() + rand(5500, 8000);
    if (Math.random() < 0.6) feel(L.feel, 2200); else sign(L.sign);
  }
  if (!vrm || !canvas.parentNode) return;
  acc += dt;
  if (acc < 31) return; // ~30 fps keeps phones cool; all motion is eased so it still reads smooth
  render(Math.min(acc, 80), t);
}

function render(dt, t) {
  acc = 0;
  resize();
  const nowT = now(), feelOn = feeling && nowT < feelUntil, body = feelOn ? feelBody : null;
  if (feeling && !feelOn) { feeling = null; feelBody = null; }
  if (mode === 'scan') T.pitch = 0.22 + Math.sin(t * 0.003) * 0.03;
  else if (mode === 'trance') { T.roll = Math.sin(t * 0.0009) * 0.05; glowT = 0.45 + 0.35 * Math.sin(t * 0.004); }
  if (mode === 'result' && look && LOOKS[look].wink && (t % 4200) > 3800) winkUntil = nowT + 200;

  // ease towards targets (feelings and acts add their pose on top)
  const turned = nowT < act.turnAway, leaning = nowT < act.leanIn, covering = nowT < act.coverEars;
  const X = { yaw: turned ? 0.45 * act.side : 0, pitch: (covering ? 0.15 : 0) + (act.lookUp ? -0.22 : 0), lean: leaning ? 1 : 0 };
  const bt = (k) => T[k] + ((body && body[k]) || 0) + (X[k] || 0);
  for (const k of ['yaw', 'pitch', 'roll']) S[k] = ease(S[k], bt(k), dt, 300);
  for (const k of ['tiltX', 'tiltY']) S[k] = ease(S[k], T[k], dt, 160);
  S.zoom = ease(S.zoom, T.zoom + (leaning ? 0.2 : 0), dt, 500);
  act.shut = ease(act.shut, nowT < act.closeEyes ? 1 : 0, dt, 120);
  S.lean = ease(S.lean, bt('lean'), dt, 400);
  S.sway = ease(S.sway, body && body.sway ? 1 : 0, dt, 600);
  S.nod = ease(S.nod, 0, dt, 260);
  S.bounce = Math.max(0, S.bounce - dt / 1100);
  S.brow = Math.max(0, S.brow - dt / 500);
  glow = ease(glow, glowT, dt, 300); if (glowT > 0) glowT = Math.max(0, glowT - dt * 0.0006);
  for (const k in col) col[k].lerp(colT[k], 1 - Math.exp(-dt / 400));

  // camera: video-call framing. The top edge always sits a margin above her hair (never cropped);
  // leaning in only shows less of her shoulders. The phone's tilt slides the camera; she keeps eye contact.
  const dist = 1.5 - S.zoom * 0.45, half = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const cy = hairTop + 0.09 - half; // view centre so that the frame's top = hair top + margin
  camera.position.set(S.tiltX * 0.12, cy + S.tiltY * 0.02, dist);
  camera.lookAt(S.tiltX * 0.03, cy + S.tiltY * 0.02, 0);

  // eyes: on you, on a point of the screen, glancing away, or down at your finger
  lookTarget.position.copy(camera.position);
  if (mode === 'scan') lookTarget.position.set(camera.position.x * 0.3, headY - 0.9, 0.9);
  else if (turned) lookTarget.position.add(new THREE.Vector3(0.9 * act.side, -0.1, 0));
  else if (act.lookUp) lookTarget.position.add(new THREE.Vector3(0, 0.9, 0));
  else if (nowT < glanceUntil && glance) lookTarget.position.add(glance);
  else if (gaze) lookTarget.position.add(gaze);

  // head, neck, body: breathing, micro motion, plus nods, happy bounces and swaying
  const h = vrm.humanoid, bone = (n) => h.getNormalizedBoneNode(n);
  const breath = Math.sin(t * 0.0017);
  const microY = Math.sin(t * 0.00041) * 0.04 + Math.sin(t * 0.00113 + 2) * 0.02, microX = Math.sin(t * 0.00057 + 1) * 0.03;
  const bounce = Math.abs(Math.sin(t * 0.016)) * S.bounce;
  const sway = Math.sin(t * 0.0032) * S.sway;
  const tx = S.pitch + microX + S.nod * 0.15 - S.tiltY * 0.05 - bounce * 0.05, ty = S.yaw + microY + S.tiltX * 0.12;
  const tz = S.roll + sway * 0.12;
  bone('neck').rotation.set(tx * 0.5, ty * 0.5, tz * 0.5);
  bone('head').rotation.set(tx * 0.5, ty * 0.5, tz * 0.5);
  bone('spine').rotation.set(S.lean * 0.08, microY * 0.3, sway * 0.04);
  bone('hips').position.y = hipsY + bounce * 0.012;
  bone('chest').rotation.x = breath * 0.015;
  bone('leftShoulder').rotation.z = breath * 0.02 + bounce * 0.05; bone('rightShoulder').rotation.z = -breath * 0.02 - bounce * 0.05;
  // waving: the forearm comes up in front of her, the hand beside her cheek and in front of her hair, palm to you
  // (thumb toward her face); it rocks outward and back, never over her eye (tests/e2e/wave.cjs)
  const we = (nowT - act.waveAt) / 2200, w = we >= 0 && we < 1 ? Math.min(1, we * 5, (1 - we) * 5) : 0;
  bone('rightUpperArm').rotation.set(0.26 * w, 1.46 * w, 1.2 - 1.1 * w);
  bone('rightLowerArm').rotation.set(0.19 * w, (0.33 + 0.15 * Math.sin(nowT * 0.02)) * w, 0.15 - 2.34 * w);
  bone('rightHand').rotation.set(-0.39 * w, -0.03 * w, -0.12 * w);

  // blink (sometimes double); none while she hypnotises you
  let blink = 0;
  if (blinkT >= 0) { blinkT += dt; blink = Math.sin(Math.PI * Math.min(1, blinkT / 170)); if (blinkT >= 170) { blinkT = -1; nextBlink = Math.random() < 0.2 ? 150 : rand(2000, 5500); } }
  else if (mode !== 'trance' && (nextBlink -= dt) <= 0) blinkT = 0;
  const wink = nowT < winkUntil ? 1 : 0;

  // mouth: shapes from the clip's lip-sync track; loudness only if there is no track;
  // otherwise (a silent whisper) a syllable generator
  talkPulse = Math.max(0, talkPulse - dt * 0.006);
  level = ease(level, Math.max(0, voiceLvl), dt, 40);
  const tgt = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 };
  if (talking || nowT < sayUntil) {
    if (voiceLvl >= 0 && shapes) { for (const k in tgt) tgt[k] = Math.min(1, shapes[k] * 1.15); }
    else if (voiceLvl >= 0) { tgt.aa = level * 0.8; tgt.oh = level * 0.3; }
    else {
      if ((syl.t -= dt) <= 0) { // open on a vowel, then a short close between syllables
        syl.open = !syl.open || Math.random() < 0.15;
        syl.t = syl.open ? rand(90, 170) : rand(40, 80);
        if (syl.open) { syl.k = pick(['aa', 'aa', 'oh', 'ee', 'ih', 'ou']); syl.v = rand(0.35, 0.85) + talkPulse * 0.2; }
      }
      if (syl.open) tgt[syl.k] = Math.min(1, syl.v);
    }
  }
  for (const k in mouth) mouth[k] = ease(mouth[k], tgt[k], dt, tgt[k] > mouth[k] ? 30 : 55); // open fast, close a bit slower
  const talkOpen = Math.max(...Object.values(mouth));

  // face: the feeling (or the base face) eased per channel; brows lift on stressed words
  const recipe = FACES[feelOn ? feeling : baseFace] || {}, amt = feelOn ? 1 : baseAmt;
  const want = {};
  for (const c in recipe) if (c !== 'blush') want[c] = recipe[c] * amt;
  for (const c of new Set([...Object.keys(want), ...Object.keys(faceW)])) faceW[c] = ease(faceW[c] || 0, want[c] || 0, dt, 110);
  blushW = (recipe.blush || 0) * amt;
  const out = {};
  for (const c in faceW) {
    let w = faceW[c];
    if (c.startsWith('MTH_') || c.startsWith('HA_')) w *= 1 - talkOpen * 0.75; // speaking wins over the mouth's mood
    if (c.startsWith('EYE_') && c !== 'EYE_HighlightHide') w *= 1 - blink;
    out[c] = w;
  }
  out.BRW_Surprised = Math.min(1, (out.BRW_Surprised || 0) + S.brow * 0.35);
  out.EYE_Close = Math.max(out.EYE_Close || 0, blink, act.shut);
  out.EYE_Close_R = Math.max(out.EYE_Close_R || 0, wink);
  out.MTH_A = mouth.aa; out.MTH_I = mouth.ih; out.MTH_U = mouth.ou; out.MTH_E = mouth.ee; out.MTH_O = Math.max(mouth.oh, out.MTH_O || 0);

  // glow colours
  for (const m of hairMats) {
    if (m.parametricRimColorFactor) m.parametricRimColorFactor.copy(col.rim).multiplyScalar(1 + glow * 1.5);
    if (m.matcapFactor) m.matcapFactor.copy(col.matcap);
    if (m.emissive) m.emissive.copy(col.glow);
  }
  for (const m of irisMats) if (m.color) m.color.copy(col.iris);

  styled.tick();
  vrm.update(dt / 1000);
  face.apply(out, blushW, dt); // after vrm.update, which resets expression-bound shapes
  renderer.render(scene, camera);
}

/* ---------------- API (used by app.js) ---------------- */
export const Nova = {
  init(container) {
    root = container;
    root.innerHTML = '<div class="call-tag"><i></i>CONNECTING…</div><div class="lag-band"></div>';
    ready.then((v) => { if (v === null) root.querySelector('.call-tag').textContent = 'NO SIGNAL'; else mount(); });
  },
  update,
  setMode(m) {
    if (m === mode) return;
    mode = m; moodFor(m);
  },
  // a feeling for a while (see FEEL): smile, joy, giggle, excited, surprised, shock, pout, angry, sad, dizzy,
  // listen, calm, smug, shy, love, thinking, realize, sleepy, yawn, hum, fang
  feel,
  // resting face (mind.js sets it from her mood)
  setWarmth(k) { warmth = Math.max(0, Math.min(1, k)); applyWarmth(); },
  get warmth() { return warmth; },
  get loadProgress() { return loadProgress; },
  whenLoaded: ready.then((v) => v !== null), // false: the model failed (NO SIGNAL)
  setBase(f, amt = 1) { if (mode === 'dream' || mode === 'awake') setBase(f, amt); },
  // glance, tilt, wave, turnAway {ms}, blink, lookUp {off}, closeEyes {ms}, leanIn, coverEars, crackle, sign <kind>
  act: doAct,
  // which part of her is at this screen point: hair, forehead, eyes, nose, cheek, mouth, ear, body — or null
  regionAt(x, y) {
    if (!vrm || !canvas.parentNode) return null;
    const r = canvas.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    const head = styled.head, P = (v) => { const p = head.localToWorld(new THREE.Vector3(...v)).project(camera); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; };
    const l = P([-0.09, 0.06, 0]), rr = P([0.09, 0.06, 0]), headW = Math.hypot(rr.x - l.x, rr.y - l.y);
    let best = null, bestD = headW * 0.45;
    for (const [k, pts] of REGIONS) for (const v of pts) { const q = P(v), d = Math.hypot(q.x - x, q.y - y); if (d < bestD) { bestD = d; best = k; } }
    if (best) return best;
    const chin = P([0, -0.03, 0.08]);
    if (y > chin.y && y < chin.y + headW * 2.5 && Math.abs(x - chin.x) < headW * 1.6) return 'body';
    return null;
  },
  // where her right hand is (tests/e2e/wave.cjs): palm toward the camera (-1..1), thumb toward her face,
  // cm in front of her head, sideways / up from her head in head widths (- = her right), elbow inside the picture
  handPose() {
    if (!vrm) return null;
    vrm.scene.updateMatrixWorld(true);
    const H = vrm.humanoid, P = (n) => H.getRawBoneNode(n).getWorldPosition(new THREE.Vector3());
    const head = P('head'), wrist = P('rightHand'), mid = P('rightMiddleProximal'), thumb = P('rightThumbProximal'), elbow = P('rightLowerArm');
    const fing = mid.clone().sub(wrist).normalize(), th = thumb.clone().sub(wrist);
    th.sub(fing.clone().multiplyScalar(th.dot(fing))).normalize();
    const palm = th.clone().cross(fing).normalize(); // a right hand: thumb × fingers points out of the palm
    const dir = camera.getWorldDirection(new THREE.Vector3()), dist = (p) => p.clone().sub(camera.position).dot(dir);
    const scr = (p) => p.clone().project(camera), hs = scr(head), ms = scr(mid), ts = scr(thumb), ws = scr(wrist), es = scr(elbow);
    const hw = Math.abs(scr(styled.head.localToWorld(new THREE.Vector3(0.09, 0.06, 0))).x - scr(styled.head.localToWorld(new THREE.Vector3(-0.09, 0.06, 0))).x);
    return {
      palm: +palm.dot(camera.position.clone().sub(mid).normalize()).toFixed(2),
      thumbToFace: Math.sign(ts.x - ws.x) === Math.sign(hs.x - ws.x),
      frontCm: Math.round((dist(head) - dist(mid)) * 100),
      side: +((ms.x - hs.x) / hw).toFixed(2), up: +((ms.y - hs.y) / hw).toFixed(2),
      elbowIn: Math.abs(es.x) <= 1 && Math.abs(es.y) <= 1.2,
    };
  },
  // woken up: "!" startle, then a giggle
  startle() {
    clearLater(); blinkT = -1; nextBlink = 1500;
    feel('surprised', 600);
    later(600, () => feel(pick(['joy', 'giggle', 'excited']), 1700));
  },
  // where she looks: a screen point, or null for eye contact (the head follows a little)
  lookAtScreen(x, y) {
    if (x == null) { gaze = null; T.yaw = 0; if (mode !== 'scan') T.pitch = 0; return; }
    const c = Nova.faceCenter();
    const gx = clamp((x - c.x) / (innerWidth * 0.45)), gy = clamp((y - c.y) / (innerHeight * 0.35));
    gaze = new THREE.Vector3(gx * 0.9, -gy * 0.7, 0); T.yaw = gx * 0.3; T.pitch = gy * 0.25;
  },
  setTilt(x, y) { T.tiltX = clamp(x); T.tiltY = clamp(y); },
  setScanProgress(p) {
    if (mode === 'scan' && scanP < 0.55 && p >= 0.55) feel('excited', 1400, false); // she likes what she reads
    if (mode === 'scan' && scanP < 0.98 && p >= 0.98) sign('sparkle');
    scanP = p;
  },
  setGlow(v) { glowT = v; },
  talk(on) { talking = on; if (!on) { voiceLvl = -1; shapes = null; } },
  voiceLevel(v, sh) { voiceLvl = talking ? v : -1; shapes = talking ? sh : null; }, // sh: {aa, ih, ou, ee, oh} from the clip's lip-sync track
  wordPulse() { talkPulse = 1; if (Math.random() < 0.45) S.brow = 1; if (Math.random() < 0.3) S.nod = 0.4; },
  say(ms) { sayUntil = now() + ms; }, // lips move without sound (whispers when audio is off)
  // mood + colours for a prediction (null = back to her default self)
  setLook(id) {
    look = id && LOOKS[id] ? id : null;
    applyLook();
    Nova.glitch();
  },
  // "video call lag"
  glitch() {
    if (!root) return;
    root.classList.remove('glitch'); void root.offsetWidth; root.classList.add('glitch');
    setTimeout(() => root.classList.remove('glitch'), 450);
  },
  // her face on screen (particles stream here)
  faceCenter() {
    if (!vrm) { const r = root.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.45 }; }
    const r = canvas.getBoundingClientRect();
    const p = vrm.humanoid.getRawBoneNode('head').getWorldPosition(new THREE.Vector3()); p.y += 0.06; p.project(camera);
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  },
};
