// Nova as a real 3D anime avatar (VRM) — test page.
// Model: VRM1_Constraint_Twist_Sample by pixiv Inc. (VRM Public License 1.0: commercial use, modification and
// redistribution allowed, credit not required). Libraries: three.js (MIT), @pixiv/three-vrm (MIT).
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from './vendor/three-vrm.module.min.js';
import { styleNova } from './style.js?v=1796279149';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.1, 20);
const key = new THREE.DirectionalLight(0xfff4ee, 1.35); key.position.set(-1, 1.5, 2); scene.add(key);
const rim = new THREE.DirectionalLight(0x5fd8ff, 1.6); rim.position.set(1.5, 1.2, -1.5); scene.add(rim);
scene.add(new THREE.AmbientLight(0xb0a8ff, 0.3));

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); frame();
});

/* ---------------- state ---------------- */
let vrm = null, headY = 1.4, look = null;
const lookTarget = new THREE.Object3D(); scene.add(lookTarget);
const S = { yaw: 0, pitch: 0, roll: 0, tYaw: 0, tPitch: 0, tRoll: 0, tiltX: 0, tiltY: 0, tTiltX: 0, tTiltY: 0, nod: 0 };
const expr = { happy: 0, surprised: 0, relaxed: 0 }, exprT = { happy: 0.25, surprised: 0, relaxed: 0 };
let blinkT = -1, nextBlink = 2000, talking = false, talkPulse = 0, sayUntil = 0, lookAwayUntil = 0, glanceX = 0, glanceY = 0;
const ease = (c, t, dt, tau) => c + (t - c) * (1 - Math.exp(-dt / tau));
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));

function frame() {
  // a video-call framing: head and shoulders, slightly above centre on a portrait phone
  const portrait = innerHeight > innerWidth;
  const dist = portrait ? 2.3 : 1.35;
  camera.position.set(S.tiltX * 0.4, headY - 0.02 - S.tiltY * 0.15, dist);
  camera.lookAt(0, headY - (portrait ? 0.2 : 0.1), 0);
}

/* ---------------- load ---------------- */
const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));
loader.load('nova.vrm?v=1', (gltf) => {
  vrm = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  VRMUtils.rotateVRM0(vrm); // no-op for VRM 1.0; VRM 0.x models face the other way
  vrm.scene.traverse((o) => { o.frustumCulled = false; });
  scene.add(vrm.scene);
  // arms down from the T-pose
  const h = vrm.humanoid;
  h.getNormalizedBoneNode('leftUpperArm').rotation.z = -1.2;
  h.getNormalizedBoneNode('rightUpperArm').rotation.z = 1.2;
  h.getNormalizedBoneNode('leftLowerArm').rotation.z = -0.15;
  h.getNormalizedBoneNode('rightLowerArm').rotation.z = 0.15;
  look = styleNova(vrm);
  vrm.update(0);
  const head = h.getRawBoneNode('head').getWorldPosition(new THREE.Vector3());
  headY = head.y + 0.06;
  vrm.lookAt.target = lookTarget;
  window.__nova = { vrm, scene, THREE };
  frame();
  document.getElementById('load').remove();
  greet();
}, undefined, (e) => { document.getElementById('load').textContent = 'LOAD FAILED'; console.error(e); });

/* ---------------- behaviour ---------------- */
function greet() {
  exprT.happy = 0.8; S.nod = -1;
  setTimeout(() => { exprT.happy = 0.3; }, 1800);
}

let behT = 0;
function idleBehaviour(dt, t) {
  behT -= dt;
  if (behT > 0) return;
  behT = 2500 + Math.random() * 4000;
  const r = Math.random();
  if (r < 0.35) { S.tYaw = (Math.random() - 0.5) * 0.25; S.tPitch = (Math.random() - 0.5) * 0.12; S.tRoll = (Math.random() - 0.5) * 0.12; }
  else if (r < 0.55) { S.tRoll = (Math.random() < 0.5 ? -1 : 1) * 0.16; exprT.happy = 0.5; setTimeout(() => { exprT.happy = 0.25; }, 1500); }
  else if (r < 0.7) { lookAwayUntil = t + 1200; glanceX = (Math.random() < 0.5 ? -1 : 1) * 0.6; glanceY = (Math.random() - 0.3) * 0.3; }
  else { S.tYaw = 0; S.tPitch = 0; S.tRoll = 0; }
}

// Pre-generated voice (Kokoro neural TTS, Apache-2.0) played through Web Audio; the mouth follows the real loudness.
const LINES = ['greeting', 'whisper-hey-are-you-there', 'trance-eyes', 'pred-love', 'whisper-i-can-see-your-future', 'pred-luck', 'whisper-come-closer', 'pred-golden'];
let lineIdx = 0, actx = null, analyser = null, level = 0, src = null;
const clips = new Map(), lvlBuf = new Uint8Array(512);
function audioCtx() {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = actx.createAnalyser(); analyser.fftSize = 512; analyser.connect(actx.destination);
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
async function clip(url) {
  if (!clips.has(url)) clips.set(url, fetch(url).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => audioCtx().decodeAudioData(b, ok, no))));
  return clips.get(url);
}
async function speak() {
  const ctx = audioCtx(); // created inside the tap, so iOS allows sound
  const buf = await clip(`../voice/${LINES[lineIdx]}.mp3?v=1`);
  if (src) try { src.stop(); } catch (e) {}
  src = ctx.createBufferSource(); src.buffer = buf; src.connect(analyser);
  src.onended = () => { talking = false; };
  talking = true; src.start();
}
function voiceLevel() {
  if (!analyser || !talking) return 0;
  analyser.getByteTimeDomainData(lvlBuf);
  let sum = 0; for (let i = 0; i < lvlBuf.length; i++) { const v = (lvlBuf[i] - 128) / 128; sum += v * v; }
  return Math.min(1, Math.sqrt(sum / lvlBuf.length) * 6);
}

document.querySelector('.bar').addEventListener('click', (e) => {
  const a = e.target.dataset.act; if (!a) return;
  requestTilt();
  if (a === 'talk') speak();
  if (a === 'voice') { lineIdx = (lineIdx + 1) % LINES.length; speak(); }
  if (a === 'happy' || a === 'surprised' || a === 'relaxed') {
    for (const k in exprT) exprT[k] = 0;
    exprT[a] = 1; S.nod = a === 'surprised' ? -0.8 : 0.4;
    setTimeout(() => { for (const k in exprT) exprT[k] = 0; exprT.happy = 0.25; }, 2200);
  }
  if (a === 'nod') S.nod = 1;
  if (a === 'look') { lookAwayUntil = performance.now() + 1500; glanceX = 0.8; glanceY = 0.1; S.tYaw = 0.3; setTimeout(() => { S.tYaw = 0; }, 1500); }
});

/* ---------------- tilt: the camera moves with the phone, she keeps eye contact ---------------- */
let base = null, tiltAsked = false;
function requestTilt() {
  if (tiltAsked) return; tiltAsked = true;
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === 'function') D.requestPermission().catch(() => {});
}
addEventListener('deviceorientation', (e) => {
  if (e.gamma == null) return;
  if (!base) base = { g: e.gamma, b: e.beta };
  base.g += (e.gamma - base.g) * 0.004; base.b += (e.beta - base.b) * 0.004; // slowly re-centre
  S.tTiltX = clamp((e.gamma - base.g) / 15); S.tTiltY = clamp((e.beta - base.b) / 15);
});
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { S.tTiltX = (e.clientX / innerWidth - 0.5) * 2; S.tTiltY = (e.clientY / innerHeight - 0.5) * 2; } });

/* ---------------- loop ---------------- */
const clock = new THREE.Clock();
let last = 0, frames = 0, fpsT = 0;
const stat = document.getElementById('stat');
function loop(now) {
  requestAnimationFrame(loop);
  if (now - last < 15) return; // cap ~60 fps
  last = now;
  const dts = Math.min(clock.getDelta(), 0.05), dt = dts * 1000;
  frames++; fpsT += dt; if (fpsT > 1000) { stat.textContent = `${frames} FPS`; frames = 0; fpsT = 0; }
  if (!vrm) return;

  idleBehaviour(dt, now);
  S.tiltX = ease(S.tiltX, S.tTiltX, dt, 160); S.tiltY = ease(S.tiltY, S.tTiltY, dt, 160);
  S.yaw = ease(S.yaw, S.tYaw, dt, 400); S.pitch = ease(S.pitch, S.tPitch, dt, 400); S.roll = ease(S.roll, S.tRoll, dt, 450);
  S.nod = ease(S.nod, 0, dt, 280);
  frame();

  // eyes: on the camera (= on you), unless glancing away
  const away = now < lookAwayUntil;
  lookTarget.position.copy(camera.position);
  if (away) lookTarget.position.add(new THREE.Vector3(glanceX, glanceY, 0));

  // head + body: breathing, micro motion, turn a little towards the viewer
  const h = vrm.humanoid, t = now;
  const breath = Math.sin(t * 0.0017);
  const microY = Math.sin(t * 0.00041) * 0.04 + Math.sin(t * 0.00113 + 2) * 0.02;
  const microX = Math.sin(t * 0.00057 + 1) * 0.03;
  const towardX = S.tiltX * 0.25, towardY = -S.tiltY * 0.1;
  const neck = h.getNormalizedBoneNode('neck'), head = h.getNormalizedBoneNode('head');
  neck.rotation.set((S.pitch + microX + S.nod * 0.12) * 0.5 + towardY * 0.5, (S.yaw + microY) * 0.5 + towardX * 0.5, S.roll * 0.5);
  head.rotation.set((S.pitch + microX + S.nod * 0.18) * 0.5 + towardY * 0.5, (S.yaw + microY) * 0.5 + towardX * 0.5, S.roll * 0.5);
  h.getNormalizedBoneNode('chest').rotation.x = breath * 0.015;
  h.getNormalizedBoneNode('spine').rotation.y = microY * 0.3;
  h.getNormalizedBoneNode('leftShoulder').rotation.z = breath * 0.02;
  h.getNormalizedBoneNode('rightShoulder').rotation.z = -breath * 0.02;

  // blink
  let blink = 0;
  if (blinkT >= 0) { blinkT += dt; blink = Math.sin(Math.PI * Math.min(1, blinkT / 180)); if (blinkT >= 180) { blinkT = -1; nextBlink = Math.random() < 0.2 ? 150 : 2000 + Math.random() * 3500; } }
  else if ((nextBlink -= dt) <= 0) blinkT = 0;

  // lip-sync: cycle through vowel shapes while speaking
  const em = vrm.expressionManager;
  talkPulse = Math.max(0, talkPulse - dt * 0.006);
  level = ease(level, voiceLevel(), dt, 40);
  const speaking = talking || now < sayUntil;
  const vow = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 };
  if (speaking) {
    const open = analyser && talking ? level * 1.1 : 0.25 + 0.5 * Math.abs(Math.sin(t * 0.019 + Math.sin(t * 0.0053) * 2)) + talkPulse * 0.3;
    const keys = Object.keys(vow), k = keys[Math.floor(t / 140) % keys.length];
    vow[k] = clamp(open, 0, 1); vow.aa = Math.max(vow.aa, open * 0.4);
  }
  for (const k in expr) expr[k] = ease(expr[k], exprT[k], dt, 200);
  if (em) {
    for (const k in vow) em.setValue(k, vow[k]);
    em.setValue('happy', expr.happy * (speaking ? 0.5 : 1));
    em.setValue('surprised', expr.surprised);
    em.setValue('relaxed', expr.relaxed);
    em.setValue('blink', Math.min(1, blink * (1 - expr.happy * 0.6)));
  }

  vrm.update(dts);
  if (look) look.tick(now);
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
