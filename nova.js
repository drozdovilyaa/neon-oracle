// Nova — the oracle, a 3D anime girl "on a video call" (VRM avatar rendered with three.js + three-vrm).
// app.js drives her through the exported Nova API. Calls made before the model has loaded only set state;
// she appears (fading in) once it is ready.
// Model: VRM1_Constraint_Twist_Sample by pixiv Inc. (VRM Public License 1.0), restyled at runtime by nova/style.js.
// Libraries: three.js (MIT), @pixiv/three-vrm (MIT). See nova/CREDITS.md.
import * as THREE from 'three';
import { GLTFLoader } from './nova/vendor/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from './nova/vendor/three-vrm.module.min.js';
import { styleNova } from './nova/style.js?v=3';

/* ---------------- moods ---------------- */
// per-prediction mood + glow colour (hair rim/sheen and iris tint)
const LOOKS = {
  wealth: { happy: 0.8, c: '#ffd84a', i: '#ffb300' },
  love: { happy: 0.9, roll: 0.12, c: '#ff4f8b', i: '#ff6aa8' },
  travel: { happy: 0.7, yaw: 0.12, c: '#ff9a4d', i: '#ff7a4d' },
  career: { happy: 0.35, yaw: -0.18, c: '#5ab0ff', i: '#5a9bff' },
  health: { happy: 0.6, happyPulse: true, c: '#3df0a0', i: '#3dd890' },
  knowledge: { relaxed: 0.4, pitch: 0.1, c: '#6ad8ff', i: '#6ac8ff' },
  luck: { happy: 0.85, wink: true, c: '#c2ff4a', i: '#9ae03a' },
  network: { happy: 0.6, roll: -0.1, c: '#4af2ff', i: '#4ad8ff' },
  change: { surprised: 0.5, c: '#d8c8ff', i: '#c94bff' },
  creativity: { relaxed: 0.5, sing: true, c: '#ff4fd8', i: '#ff6ae0' },
  legendary: { happy: 0.85, c: '#ffe066', i: '#ffc400' },
};
const WHISPERS = ['HEY… ARE YOU THERE?', 'I CAN SEE YOUR FUTURE', 'SWIPE, IF YOU DARE', "I'VE BEEN WAITING FOR YOU", 'COME CLOSER', "DON'T BE SHY", 'I KNOW WHAT YOU WANT TO ASK'];

const pick = (a) => a[Math.floor(Math.random() * a.length)], rand = (a, b) => a + Math.random() * (b - a);
const ease = (c, t, dt, tau) => c + (t - c) * (1 - Math.exp(-dt / tau));
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const now = () => performance.now();

/* ---------------- state (valid before the model has loaded) ---------------- */
let root = null, onWhisper = () => {};
let mode = 'dream', look = null;
const S = { yaw: 0, pitch: 0, roll: 0, nod: 0, tiltX: 0, tiltY: 0, zoom: 0, eyeClose: 0, lean: 0 };
const T = { yaw: 0, pitch: 0, roll: 0, tiltX: 0, tiltY: 0, zoom: 0, eyeClose: 0, lean: 0 };
const ex = { happy: 0, surprised: 0, relaxed: 0 }, exT = { happy: 0.3, surprised: 0, relaxed: 0 };
let gaze = null, glance = null, glanceUntil = 0, scanP = 0, glow = 0, glowT = 0;
let talking = false, voiceLvl = -1, level = 0, talkPulse = 0, sayUntil = 0;
let shapes = null; const mouth = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 }, syl = { t: 0, open: false, k: 'aa', v: 0 };
let blinkT = -1, nextBlink = 1800, winkUntil = 0, beh = null, behT = 0, behDur = 0;
// whispers: one gate for everything, well spaced, never the same line twice in a row
let whisperOK = now() + 4000, lastWhisper = '';
function tryWhisper(lines) {
  if (mode !== 'dream' || now() < whisperOK) return false;
  const line = pick(lines.filter((l) => l !== lastWhisper));
  if (!onWhisper(line)) return false; // the app is still showing one
  lastWhisper = line; whisperOK = now() + rand(12000, 18000);
  return true;
}
const timers = [];
const later = (ms, fn) => timers.push(setTimeout(fn, ms));
const clearLater = () => { timers.forEach(clearTimeout); timers.length = 0; };
const setEx = (o) => { for (const k in exT) exT[k] = 0; Object.assign(exT, o); };

// glow colours (three.js colours; the defaults match nova/style.js)
const BASE = { rim: new THREE.Color(0.05, 0.35, 0.6), matcap: new THREE.Color(0.35, 0.5, 0.9), glow: new THREE.Color(0, 0, 0), iris: new THREE.Color(1, 1, 1) };
const col = {}, colT = {};
for (const k in BASE) { col[k] = BASE[k].clone(); colT[k] = BASE[k].clone(); }

function moodFor(m) {
  clearLater(); T.yaw = T.pitch = T.roll = T.zoom = T.eyeClose = T.lean = 0; gaze = null;
  if (m === 'dream') { setEx({ happy: 0.3 }); whisperOK = now() + 4000; beh = null; }
  if (m === 'awake') setEx({ happy: 0.45 });
  if (m === 'scan') { setEx({ relaxed: 0.2 }); T.pitch = 0.22; }
  if (m === 'absorb') { setEx({ surprised: 0.85 }); T.pitch = -0.1; T.zoom = 0.15; }
  // "look into my eyes": wide-open, unblinking stare, leaning in, irises glowing with the spiral
  if (m === 'trance') { setEx({ surprised: 0.12, happy: 0.1 }); T.pitch = -0.03; T.zoom = 0.3; colT.iris.set('#7ff6ff'); colT.rim.set('#ff4fd8'); glowT = 0.6; }
  else if (m !== 'result') { colT.iris.copy(BASE.iris); colT.rim.copy(BASE.rim); }
  if (m === 'result') applyLook();
}
function applyLook() {
  const L = look && LOOKS[look];
  if (!L) { setEx({ happy: 0.45 }); for (const k in BASE) colT[k].copy(BASE[k]); return; }
  setEx({ happy: L.happy || 0, relaxed: L.relaxed || 0, surprised: L.surprised || 0 });
  T.yaw = L.yaw || 0; T.roll = L.roll || 0; T.pitch = L.pitch || 0;
  const c = new THREE.Color(L.c), white = new THREE.Color(1, 1, 1);
  colT.rim.copy(c); colT.matcap.copy(c).lerp(white, 0.25); colT.glow.copy(c).multiplyScalar(0.22); colT.iris.set(L.i).lerp(white, 0.35);
}

// idle behaviours while she waits on the "call"
const BEH = {
  glance: { w: 2, dur: [2600, 4000], start() { glance = new THREE.Vector3(pick([-1, 1]) * rand(0.4, 0.7), rand(-0.1, 0.25), 0); glanceUntil = now() + 1300; T.yaw = glance.x * 0.25; } },
  tilt: { w: 1.5, dur: [3200, 4800], start() { T.roll = pick([-1, 1]) * rand(0.08, 0.16); setEx({ happy: 0.45 }); } },
  wink: { w: 0.8, dur: [2600, 3400], start() { winkUntil = now() + 380; setEx({ happy: 0.9 }); T.roll = -0.08; tryWhisper(['I SEE YOU', 'HI THERE', 'PSST… OVER HERE']); } },
  curious: { w: 1, dur: [3200, 4400], start() { const s = pick([-1, 1]); T.roll = s * 0.18; T.yaw = -s * 0.1; setEx({ surprised: 0.25, happy: 0.2 }); tryWhisper(['COME CLOSER', 'WHO ARE YOU?', "DON'T BE SHY"]); } },
  peek: { w: 0.8, dur: [3400, 4600], start() { T.zoom = 0.28; T.lean = 1; T.pitch = 0.06; setEx({ happy: 0.6 }); tryWhisper(['HEY… ARE YOU THERE?', 'SWIPE, IF YOU DARE', "I'VE BEEN WAITING FOR YOU"]); }, end() { T.zoom = 0; T.lean = 0; T.pitch = 0; } },
  hello: { w: 0.7, dur: [3000, 3800], start() { setEx({ happy: 0.95 }); S.nod = -0.8; tryWhisper(['HELLO? CAN YOU HEAR ME?', 'HI! OVER HERE!']); } },
  hum: { w: 1, dur: [4500, 6500], start() { setEx({ relaxed: 0.7 }); T.eyeClose = 0.5; }, end() { T.eyeClose = 0; } },
  rest: { w: 2.5, dur: [3000, 5000], start() { setEx({ happy: 0.3 }); } },
};
function nextBehaviour() {
  if (beh && BEH[beh].end) BEH[beh].end();
  T.yaw = T.roll = 0;
  const keys = Object.keys(BEH).filter((k) => k !== beh), tot = keys.reduce((s, k) => s + BEH[k].w, 0);
  let r = Math.random() * tot; beh = keys.find((k) => (r -= BEH[k].w) < 0) || 'rest';
  behT = 0; behDur = rand(...BEH[beh].dur); BEH[beh].start();
}

/* ---------------- 3D scene ---------------- */
let renderer = null, canvas = null, scene = null, camera = null, vrm = null, styled = null;
let headY = 1.4, hairTop = 1.6, lookTarget = null, hairMats = [], irisMats = [], W = 0, H = 0;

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
  const gltf = await loader.loadAsync('nova/nova.vrm?v=2');
  const v = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.combineSkeletons(gltf.scene); VRMUtils.rotateVRM0(v);
  v.scene.traverse((o) => { o.frustumCulled = false; });
  scene.add(v.scene);
  const bone = (n) => v.humanoid.getNormalizedBoneNode(n);
  bone('leftUpperArm').rotation.z = -1.2; bone('rightUpperArm').rotation.z = 1.2; // arms down from the T-pose
  bone('leftLowerArm').rotation.z = -0.15; bone('rightLowerArm').rotation.z = 0.15;
  styled = styleNova(v);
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
  // behaviour runs every frame so timings stay right even before the model is ready
  if (mode === 'dream') {
    behT += dt; if (!beh || behT > behDur) nextBehaviour();
    if (now() > whisperOK && Math.random() < dt / 4000) tryWhisper(WHISPERS); // now and then, on her own
  }
  if (!vrm || !canvas.parentNode) return;
  acc += dt;
  if (acc < 31) return; // ~30 fps keeps phones cool; all motion is eased so it still reads smooth
  render(Math.min(acc, 80), t);
}

function render(dt, t) {
  acc = 0;
  resize();
  if (mode === 'dream' && beh === 'hum') T.roll = Math.sin(t * 0.0021) * 0.08;
  else if (mode === 'scan') { exT.surprised = scanP * 0.45; T.pitch = 0.22 + Math.sin(t * 0.003) * 0.03; }
  else if (mode === 'trance') { T.roll = Math.sin(t * 0.0009) * 0.05; glowT = 0.45 + 0.35 * Math.sin(t * 0.004); }
  else if (mode === 'result' && look) {
    const L = LOOKS[look];
    if (L.happyPulse) exT.happy = (t % 5000) < 1400 ? 1 : 0.5;
    if (L.wink && (t % 4200) > 3800) winkUntil = now() + 200;
    if (L.sing && !talking) { sayUntil = now() + 100; T.roll = Math.sin(t * 0.0021) * 0.1; }
  }

  // ease towards targets
  for (const k of ['yaw', 'pitch', 'roll']) S[k] = ease(S[k], T[k], dt, 380);
  for (const k of ['tiltX', 'tiltY']) S[k] = ease(S[k], T[k], dt, 160);
  for (const k of ['zoom', 'lean']) S[k] = ease(S[k], T[k], dt, 500);
  S.eyeClose = ease(S.eyeClose, T.eyeClose, dt, 250);
  S.nod = ease(S.nod, 0, dt, 280);
  for (const k in ex) ex[k] = ease(ex[k], exT[k], dt, 170);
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
  else if (now() < glanceUntil && glance) lookTarget.position.add(glance);
  else if (gaze) lookTarget.position.add(gaze);

  // head, neck, breathing
  const h = vrm.humanoid, bone = (n) => h.getNormalizedBoneNode(n);
  const breath = Math.sin(t * 0.0017);
  const microY = Math.sin(t * 0.00041) * 0.04 + Math.sin(t * 0.00113 + 2) * 0.02, microX = Math.sin(t * 0.00057 + 1) * 0.03;
  const tx = S.pitch + microX + S.nod * 0.15 - S.tiltY * 0.05, ty = S.yaw + microY + S.tiltX * 0.12;
  bone('neck').rotation.set(tx * 0.5, ty * 0.5, S.roll * 0.5);
  bone('head').rotation.set(tx * 0.5, ty * 0.5, S.roll * 0.5);
  bone('spine').rotation.set(S.lean * 0.08, microY * 0.3, 0);
  bone('chest').rotation.x = breath * 0.015;
  bone('leftShoulder').rotation.z = breath * 0.02; bone('rightShoulder').rotation.z = -breath * 0.02;

  // blink (sometimes double), wink, half-closed eyes while humming
  let blink = 0;
  if (blinkT >= 0) { blinkT += dt; blink = Math.sin(Math.PI * Math.min(1, blinkT / 180)); if (blinkT >= 180) { blinkT = -1; nextBlink = Math.random() < 0.2 ? 150 : rand(2000, 5500); } }
  else if (mode !== 'trance' && (nextBlink -= dt) <= 0) blinkT = 0; // no blinking while she hypnotises you
  const wink = now() < winkUntil ? 1 : 0;

  // mouth: shapes from the clip's lip-sync track; loudness only if there is no track;
  // otherwise (phone voice / silent whisper) a syllable generator
  talkPulse = Math.max(0, talkPulse - dt * 0.006);
  level = ease(level, Math.max(0, voiceLvl), dt, 40);
  const tgt = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 };
  if (talking || now() < sayUntil) {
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
  const vow = mouth;
  const em = vrm.expressionManager;
  for (const k in vow) em.setValue(k, vow[k]);
  const smileDamp = Math.max(...Object.values(vow)) * 0.6; // a big smile fights with open vowels
  em.setValue('happy', ex.happy * (1 - smileDamp));
  em.setValue('surprised', ex.surprised); em.setValue('relaxed', ex.relaxed);
  em.setValue('blink', clamp(Math.max(blink, S.eyeClose) * (1 - ex.surprised * 0.6), 0, 1));
  em.setValue('blinkRight', wink);

  // glow colours
  for (const m of hairMats) {
    if (m.parametricRimColorFactor) m.parametricRimColorFactor.copy(col.rim).multiplyScalar(1 + glow * 1.5);
    if (m.matcapFactor) m.matcapFactor.copy(col.matcap);
    if (m.emissive) m.emissive.copy(col.glow);
  }
  for (const m of irisMats) if (m.color) m.color.copy(col.iris);

  styled.tick();
  vrm.update(dt / 1000);
  renderer.render(scene, camera);
}

/* ---------------- API (used by app.js) ---------------- */
export const Nova = {
  init(container, opts = {}) {
    root = container;
    root.innerHTML = '<div class="call-tag"><i></i>CONNECTING…</div><div class="lag-band"></div>';
    onWhisper = opts.onWhisper || onWhisper;
    ready.then((v) => { if (v === null) root.querySelector('.call-tag').textContent = 'NO SIGNAL'; else mount(); });
  },
  update,
  get mode() { return mode; },
  get look() { return look; },
  setMode(m) {
    if (m === mode) return;
    if (mode === 'dream' && beh && BEH[beh].end) BEH[beh].end();
    beh = null; mode = m; moodFor(m);
  },
  // woken up: surprised, then a big smile and a nod
  startle() {
    clearLater(); setEx({ surprised: 1 }); S.nod = -1; blinkT = -1; nextBlink = 1500;
    later(450, () => setEx({ happy: 0.95 }));
    later(1900, () => setEx({ happy: 0.45 }));
  },
  // where she looks: a screen point, or null for eye contact (the head follows a little)
  lookAtScreen(x, y) {
    if (x == null) { gaze = null; T.yaw = 0; if (mode !== 'scan') T.pitch = 0; return; }
    const c = Nova.faceCenter();
    const gx = clamp((x - c.x) / (innerWidth * 0.45)), gy = clamp((y - c.y) / (innerHeight * 0.35));
    gaze = new THREE.Vector3(gx * 0.9, -gy * 0.7, 0); T.yaw = gx * 0.3; T.pitch = gy * 0.25;
  },
  setTilt(x, y) { T.tiltX = clamp(x); T.tiltY = clamp(y); },
  setScanProgress(p) { scanP = p; },
  setGlow(v) { glowT = v; },
  talk(on) { talking = on; if (!on) { voiceLvl = -1; shapes = null; } },
  voiceLevel(v, sh) { voiceLvl = talking ? v : -1; shapes = talking ? sh : null; }, // sh: {aa, ih, ou, ee, oh} from the clip's lip-sync track
  wordPulse() { talkPulse = 1; if (Math.random() < 0.3) S.nod = 0.4; },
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
