// Nova in 3D for the main app. Loads in the background while the 2D Nova (girl.js) is on screen,
// then takes over the same window.HoloGirl API that app.js drives, so nothing else changes.
// Falls back to 2D silently if WebGL or the model fails. Add ?2d to the URL to force the 2D version.
// Model: VRM1_Constraint_Twist_Sample by pixiv Inc. (VRM Public License 1.0). three.js + @pixiv/three-vrm (MIT).
import * as THREE from 'three';
import { GLTFLoader } from './vrm/vendor/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from './vrm/vendor/three-vrm.module.min.js';
import { styleNova } from './vrm/style.js?v=2';

const G = window.HoloGirl;
const root = G && G.root;
if (G && root && !/[?&]2d\b/.test(location.search)) start().catch((e) => console.warn('Nova 3D unavailable, staying 2D', e));

async function start() {
  /* ---------------- renderer (sized to #holo's layout box; CSS transforms scale it) ---------------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  const canvas = renderer.domElement; canvas.className = 'nova3d';
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 600 / 760, 0.1, 20);
  const key = new THREE.DirectionalLight(0xfff4ee, 1.35); key.position.set(-1, 1.5, 2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x5fd8ff, 1.6); rim.position.set(1.5, 1.2, -1.5); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xb0a8ff, 0.3));
  let W = 0, H = 0;
  function resize() {
    const w = root.offsetWidth, h = root.offsetHeight; if (!w || !h || (w === W && h === H)) return;
    W = w; H = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  /* ---------------- load ---------------- */
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync('vrm/nova.vrm?v=2');
  const vrm = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.combineSkeletons(gltf.scene); VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse((o) => { o.frustumCulled = false; });
  scene.add(vrm.scene);
  const h = vrm.humanoid, em = vrm.expressionManager, bone = (n) => h.getNormalizedBoneNode(n);
  bone('leftUpperArm').rotation.z = -1.2; bone('rightUpperArm').rotation.z = 1.2;
  bone('leftLowerArm').rotation.z = -0.15; bone('rightLowerArm').rotation.z = 0.15;
  const styled = styleNova(vrm);
  vrm.update(0);
  const headY = h.getRawBoneNode('head').getWorldPosition(new THREE.Vector3()).y + 0.06;
  const lookTarget = new THREE.Object3D(); scene.add(lookTarget); vrm.lookAt.target = lookTarget;

  // materials whose colours follow the prediction "look"
  const hairMats = [], irisMats = [];
  vrm.scene.traverse((o) => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
    if (/HAIR/.test(m.name) && !hairMats.includes(m)) hairMats.push(m);
    if (/EyeIris/.test(m.name) && !irisMats.includes(m)) irisMats.push(m);
  }); });
  const BASE = { rim: new THREE.Color(0.05, 0.35, 0.6), matcap: new THREE.Color(0.35, 0.5, 0.9), glow: new THREE.Color(0, 0, 0), iris: new THREE.Color(1, 1, 1) };
  const col = { rim: BASE.rim.clone(), matcap: BASE.matcap.clone(), glow: BASE.glow.clone(), iris: BASE.iris.clone() };
  const colT = { rim: BASE.rim.clone(), matcap: BASE.matcap.clone(), glow: BASE.glow.clone(), iris: BASE.iris.clone() };

  /* ---------------- personality ---------------- */
  // per-prediction moods (mirrors girl.js LOOKS) + colours (mirrors the CSS palettes)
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
  const onWhisper = (t) => G.whisperHook(t);

  let mode = G.mode || 'dream', look = G.look || null;
  const S = { yaw: 0, pitch: 0, roll: 0, nod: 0, tiltX: 0, tiltY: 0, zoom: 0, eyeClose: 0, lean: 0 };
  const T = { yaw: 0, pitch: 0, roll: 0, tiltX: 0, tiltY: 0, zoom: 0, eyeClose: 0, lean: 0 };
  const ex = { happy: 0, surprised: 0, relaxed: 0, sad: 0 }, exT = { happy: 0.3, surprised: 0, relaxed: 0, sad: 0 };
  let gaze = null, glance = null, glanceUntil = 0, scanP = 0, glow = 0, glowT = 0;
  let talking = false, voiceLvl = -1, level = 0, talkPulse = 0, sayUntil = 0;
  let blinkT = -1, nextBlink = 1800, winkUntil = 0, nextWhisper = 2500, beh = null, behT = 0, behDur = 0;
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const clearLater = () => { timers.forEach(clearTimeout); timers.length = 0; };
  const setEx = (o) => { for (const k in exT) exT[k] = 0; Object.assign(exT, o); };

  function moodFor(m) {
    clearLater(); T.yaw = T.pitch = T.roll = T.zoom = T.eyeClose = T.lean = 0; gaze = null;
    if (m === 'dream') { setEx({ happy: 0.3 }); nextWhisper = 2500; beh = null; }
    if (m === 'awake') setEx({ happy: 0.45 });
    if (m === 'scan') { setEx({ relaxed: 0.2 }); T.pitch = 0.22; }
    if (m === 'absorb') { setEx({ surprised: 0.85 }); T.pitch = -0.1; T.zoom = 0.15; }
    if (m === 'trance') { setEx({ relaxed: 0.7 }); T.eyeClose = 0.82; T.pitch = -0.05; T.zoom = 0.1; }
    if (m === 'result') applyLook();
  }
  function applyLook() {
    const L = look && LOOKS[look];
    if (!L) { setEx({ happy: 0.45 }); colT.rim.copy(BASE.rim); colT.matcap.copy(BASE.matcap); colT.glow.copy(BASE.glow); colT.iris.copy(BASE.iris); return; }
    setEx({ happy: L.happy || 0, relaxed: L.relaxed || 0, surprised: L.surprised || 0 });
    T.yaw = L.yaw || 0; T.roll = L.roll || 0; T.pitch = L.pitch || 0;
    const c = new THREE.Color(L.c);
    colT.rim.copy(c); colT.matcap.copy(c).lerp(new THREE.Color(1, 1, 1), 0.25); colT.glow.copy(c).multiplyScalar(0.22); colT.iris.set(L.i).lerp(new THREE.Color(1, 1, 1), 0.35);
  }

  // idle behaviours while she waits on the "call" (mirrors girl.js: wink, curious, peek, hello, glance, hum)
  const BEH = {
    glance: { w: 2, dur: [1600, 2600], start() { glance = new THREE.Vector3(pick([-1, 1]) * rand(0.4, 0.7), rand(-0.1, 0.25), 0); glanceUntil = performance.now() + 1300; T.yaw = glance.x * 0.25; } },
    tilt: { w: 1.5, dur: [2000, 3200], start() { T.roll = pick([-1, 1]) * rand(0.08, 0.16); setEx({ happy: 0.45 }); } },
    wink: { w: 1, dur: [1700, 2100], start() { winkUntil = performance.now() + 380; setEx({ happy: 0.9 }); T.roll = -0.08; onWhisper(pick(['I SEE YOU', 'HI THERE', 'PSST… OVER HERE'])); } },
    curious: { w: 1.1, dur: [2200, 3000], start() { const s = pick([-1, 1]); T.roll = s * 0.18; T.yaw = -s * 0.1; setEx({ surprised: 0.25, happy: 0.2 }); onWhisper(pick(['COME CLOSER', 'WHO ARE YOU?', "DON'T BE SHY"])); } },
    peek: { w: 1, dur: [2400, 3200], start() { T.zoom = 0.28; T.lean = 1; T.pitch = 0.06; setEx({ happy: 0.6 }); onWhisper(pick(['HEY… ARE YOU THERE?', 'SWIPE, IF YOU DARE', "I'VE BEEN WAITING FOR YOU"])); }, end() { T.zoom = 0; T.lean = 0; T.pitch = 0; } },
    hello: { w: 0.9, dur: [2000, 2400], start() { setEx({ happy: 0.95 }); S.nod = -0.8; onWhisper(pick(['HELLO? CAN YOU HEAR ME?', 'HI! OVER HERE!'])); } },
    hum: { w: 1, dur: [3000, 4200], start() { setEx({ relaxed: 0.7 }); T.eyeClose = 0.5; }, end() { T.eyeClose = 0; } },
    rest: { w: 1.4, dur: [1800, 3000], start() { setEx({ happy: 0.3 }); } },
  };
  function nextBehaviour() {
    if (beh && BEH[beh].end) BEH[beh].end();
    T.yaw = T.roll = 0;
    const keys = Object.keys(BEH).filter((k) => k !== beh), tot = keys.reduce((s, k) => s + BEH[k].w, 0);
    let r = Math.random() * tot; beh = keys.find((k) => (r -= BEH[k].w) < 0) || 'rest';
    behT = 0; behDur = rand(...BEH[beh].dur); BEH[beh].start();
  }

  /* ---------------- take over the HoloGirl API ---------------- */
  const api = {
    update,
    setMode(m) { if (m === mode) return; if (mode === 'dream' && beh && BEH[beh].end) BEH[beh].end(); beh = null; mode = m; root.dataset.mode = m; moodFor(m); },
    startle() {
      clearLater(); setEx({ surprised: 1 }); S.nod = -1; blinkT = -1; nextBlink = 1500;
      later(450, () => setEx({ happy: 0.95 }));
      later(1900, () => setEx({ happy: 0.45 }));
    },
    lookAtScreen(x, y) {
      if (x == null) { gaze = null; T.yaw = 0; if (mode !== 'scan') T.pitch = 0; return; }
      const c = api.faceCenter();
      const gx = clamp((x - c.x) / (innerWidth * 0.45)), gy = clamp((y - c.y) / (innerHeight * 0.35));
      gaze = new THREE.Vector3(gx * 0.9, -gy * 0.7, 0); T.yaw = gx * 0.3; T.pitch = gy * 0.25;
    },
    setTilt(x, y) { T.tiltX = clamp(x); T.tiltY = clamp(y); },
    setScanProgress(p) { scanP = p; },
    setGlow(v) { glowT = v; },
    talk(on) { talking = on; if (!on) voiceLvl = -1; },
    voiceLevel(v) { voiceLvl = talking ? v : -1; },
    wordPulse() { talkPulse = 1; if (Math.random() < 0.3) S.nod = 0.4; },
    say(ms) { sayUntil = performance.now() + ms; },
    setLook(id) {
      look = id && LOOKS[id] ? id : null;
      root.dataset.look = look || '';
      if (mode === 'result' || look) applyLook();
      api.glitch();
    },
    glitch() { root.classList.remove('glitch'); void root.offsetWidth; root.classList.add('glitch'); setTimeout(() => root.classList.remove('glitch'), 450); },
    faceCenter() {
      const r = canvas.getBoundingClientRect();
      const p = h.getRawBoneNode('head').getWorldPosition(new THREE.Vector3()); p.y += 0.06; p.project(camera);
      return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
    },
  };

  /* ---------------- per-frame ---------------- */
  let acc = 0;
  function update(dt, t) {
    acc += dt;
    if (acc < 31) return; // 3D at ~30 fps keeps the phone cool; motion is eased so it still reads smooth
    dt = Math.min(acc, 80); acc = 0;
    resize();

    if (mode === 'dream') {
      behT += dt; if (!beh || behT > behDur) nextBehaviour();
      if ((nextWhisper -= dt) <= 0) { nextWhisper = rand(7000, 11000); onWhisper(pick(WHISPERS)); }
      if (beh === 'hum') T.roll = Math.sin(t * 0.0021) * 0.08;
    } else if (mode === 'scan') {
      exT.surprised = scanP * 0.45; T.pitch = 0.22 + Math.sin(t * 0.003) * 0.03;
    } else if (mode === 'trance') {
      T.roll = Math.sin(t * 0.0009) * 0.06;
    } else if (mode === 'result' && look) {
      const L = LOOKS[look];
      if (L.happyPulse) exT.happy = (t % 5000) < 1400 ? 1 : 0.5;
      if (L.wink && (t % 4200) > 3800) winkUntil = performance.now() + 200;
      if (L.sing && !talking) { sayUntil = performance.now() + 100; T.roll = Math.sin(t * 0.0021) * 0.1; }
    }

    // ease
    for (const k of ['yaw', 'pitch', 'roll']) S[k] = ease(S[k], T[k], dt, 380);
    for (const k of ['tiltX', 'tiltY']) S[k] = ease(S[k], T[k], dt, 160);
    for (const k of ['zoom', 'lean']) S[k] = ease(S[k], T[k], dt, 500);
    S.eyeClose = ease(S.eyeClose, T.eyeClose, dt, 250);
    S.nod = ease(S.nod, 0, dt, 280);
    for (const k in ex) ex[k] = ease(ex[k], exT[k], dt, 170);
    glow = ease(glow, glowT, dt, 300); if (glowT > 0) glowT = Math.max(0, glowT - dt * 0.0006);
    for (const k in col) col[k].lerp(colT[k], 1 - Math.exp(-dt / 400));

    // camera: a video-call framing; the phone's tilt moves it a little (she keeps eye contact)
    // framed like girl.js: eyes a little above the middle of the box, head and shoulders in view
    const dist = 1.4 - S.zoom * 0.45;
    camera.position.set(S.tiltX * 0.12, headY - 0.04 - S.tiltY * 0.06, dist);
    camera.lookAt(0, headY - 0.1 + S.zoom * 0.04, 0);

    // eyes: on you, on a point of the screen, or glancing away
    lookTarget.position.copy(camera.position);
    if (performance.now() < glanceUntil && glance) lookTarget.position.add(glance);
    else if (gaze) lookTarget.position.add(gaze);
    if (mode === 'scan') lookTarget.position.set(camera.position.x * 0.3, headY - 0.9, 0.9); // down at your finger

    // head, neck, breathing
    const breath = Math.sin(t * 0.0017);
    const microY = Math.sin(t * 0.00041) * 0.04 + Math.sin(t * 0.00113 + 2) * 0.02, microX = Math.sin(t * 0.00057 + 1) * 0.03;
    const tx = S.pitch + microX + S.nod * 0.15 - S.tiltY * 0.05, ty = S.yaw + microY + S.tiltX * 0.12;
    bone('neck').rotation.set(tx * 0.5, ty * 0.5, S.roll * 0.5);
    bone('head').rotation.set(tx * 0.5, ty * 0.5, S.roll * 0.5);
    bone('spine').rotation.set(S.lean * 0.08, microY * 0.3, 0);
    bone('chest').rotation.x = breath * 0.015;
    bone('leftShoulder').rotation.z = breath * 0.02; bone('rightShoulder').rotation.z = -breath * 0.02;

    // blink (a lazy double blink sometimes), wink, trance eyes
    let blink = 0;
    if (blinkT >= 0) { blinkT += dt; blink = Math.sin(Math.PI * Math.min(1, blinkT / 180)); if (blinkT >= 180) { blinkT = -1; nextBlink = Math.random() < 0.2 ? 150 : rand(2000, 5500); } }
    else if ((nextBlink -= dt) <= 0) blinkT = 0;
    const wink = performance.now() < winkUntil ? 1 : 0;

    // mouth: real voice loudness when a clip plays, else synthetic visemes
    talkPulse = Math.max(0, talkPulse - dt * 0.006);
    level = ease(level, Math.max(0, voiceLvl), dt, 40);
    const vow = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 };
    if (talking || performance.now() < sayUntil) {
      const open = voiceLvl >= 0 ? level * 1.1 : 0.25 + 0.5 * Math.abs(Math.sin(t * 0.019 + Math.sin(t * 0.0053) * 2)) + talkPulse * 0.3;
      const ks = Object.keys(vow), k = ks[Math.floor(t / 140) % ks.length];
      vow[k] = clamp(open, 0, 1); vow.aa = Math.max(vow.aa, open * 0.4);
    }
    for (const k in vow) em.setValue(k, vow[k]);
    const smileDamp = Math.max(...Object.values(vow)) * 0.6; // big smiles fight with open vowels
    em.setValue('happy', ex.happy * (1 - smileDamp));
    em.setValue('surprised', ex.surprised); em.setValue('relaxed', ex.relaxed);
    em.setValue('blink', clamp(Math.max(blink, S.eyeClose) * (1 - ex.surprised * 0.6), 0, 1));
    em.setValue('blinkRight', wink);

    // colours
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

  /* ---------------- hand over from 2D ---------------- */
  resize();
  moodFor(mode); if (look) applyLook();
  for (let i = 0; i < 3; i++) update(40, performance.now()); // settle springs before showing
  root.prepend(canvas);
  Object.defineProperty(G, 'mode', { get: () => mode, configurable: true });
  Object.defineProperty(G, 'look', { get: () => look, configurable: true });
  Object.assign(G, api);
  requestAnimationFrame(() => root.classList.add('is3d'));
  setTimeout(() => root.classList.add('svg-off'), 1200); // after the cross-fade the SVG is gone for good (no flashes, no layout cost)
  window.__nova3d = { vrm, scene, camera, renderer };
}
