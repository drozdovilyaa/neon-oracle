// Nova's face rig: drives the VRoid face blendshapes directly (brows, eyes and mouth mix independently),
// plus anime extras: cheek blush and little "emote" signs that pop up by her head (! ? ♥ ✦ ♪ anger mark, dizzy swirl, z).
// Everything is drawn in code — no extra image files.
import * as THREE from 'three';

/* ---------------- emotions: blendshape recipes (0..1) ---------------- */
// channel names are the VRoid "Fcl_" blendshapes without the prefix
export const FACES = {
  smile: { BRW_Fun: 0.45, EYE_Fun: 0.2, MTH_Fun: 0.65 },
  joy: { BRW_Joy: 0.8, EYE_Joy: 1, MTH_Joy: 0.75, blush: 0.35 }, // ^^ laughing eyes
  giggle: { BRW_Joy: 0.6, EYE_Joy: 0.85, MTH_Fun: 1, HA_Fung1: 0.6, blush: 0.45 },
  excited: { BRW_Surprised: 0.55, EYE_Spread: 0.35, MTH_Joy: 0.8, blush: 0.2 },
  surprised: { BRW_Surprised: 1, EYE_Surprised: 0.9, MTH_Surprised: 0.7 },
  shock: { BRW_Surprised: 1, EYE_Spread: 0.75, EYE_HighlightHide: 0.7, MTH_Small: 0.6, MTH_O: 0.35 },
  sad: { BRW_Sorrow: 1, EYE_Sorrow: 0.7, MTH_Sorrow: 0.7 },
  angry: { BRW_Angry: 1, EYE_Angry: 0.6, MTH_Angry: 0.75 },
  dizzy: { BRW_Sorrow: 0.5, EYE_Spread: 0.3, MTH_Small: 0.5, MTH_O: 0.2 },
  listen: { BRW_Surprised: 0.25, EYE_Fun: 0.15, MTH_Small: 0.25 },
  calm: { EYE_Close: 0.85, BRW_Fun: 0.2, MTH_Fun: 0.4 },
  pout: { BRW_Angry: 0.6, EYE_Angry: 0.25, MTH_Small: 0.85, MTH_Down: 0.45, blush: 0.4 },
  smug: { BRW_Fun: 0.35, EYE_Joy_R: 0.55, EYE_Fun: 0.2, MTH_Fun: 0.55, MTH_SkinFung_L: 0.8 },
  shy: { BRW_Sorrow: 0.5, EYE_Fun: 0.35, MTH_Small: 0.7, MTH_Fun: 0.3, blush: 1 },
  love: { BRW_Fun: 0.4, EYE_Joy: 0.55, MTH_Fun: 0.8, blush: 0.9 },
  thinking: { BRW_Angry: 0.25, EYE_Fun: 0.15, MTH_Small: 0.6, MTH_Down: 0.3 },
  focused: { BRW_Angry: 0.35, EYE_Angry: 0.15, MTH_Small: 0.35 },
  sleepy: { EYE_Close: 0.6, BRW_Sorrow: 0.4, MTH_Small: 0.3 },
  yawn: { EYE_Close: 0.9, BRW_Sorrow: 0.5, MTH_O: 1, MTH_A: 0.4 },
  hum: { EYE_Close: 0.5, BRW_Fun: 0.3, MTH_Fun: 0.45 },
  fang: { BRW_Fun: 0.4, EYE_Fun: 0.3, MTH_Fun: 0.9, HA_Fung1: 1 }, // kawaii fang grin
  hypno: { EYE_Spread: 0.3, EYE_HighlightHide: 1, BRW_Fun: 0.2, MTH_Fun: 0.25 }, // glassy, unblinking
};

/* ---------------- emote sign textures ---------------- */
function signTexture(kind) {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); g.lineJoin = g.lineCap = 'round';
  const ink = (fill, path, lw = 10) => { g.lineWidth = lw; g.strokeStyle = '#12081f'; g.stroke(path); g.fillStyle = fill; g.fill(path); };
  const p = new Path2D();
  if (kind === '!') {
    p.moveTo(52, 14); p.lineTo(76, 14); p.lineTo(70, 82); p.lineTo(58, 82); p.closePath(); p.arc(64, 104, 11, 0, Math.PI * 2);
    ink('#ffe14a', p);
  } else if (kind === '?') {
    g.font = '900 112px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = '#12081f'; g.strokeText('?', 64, 70); g.fillStyle = '#5ff0ff'; g.fillText('?', 64, 70);
  } else if (kind === 'heart') {
    p.moveTo(64, 108); p.bezierCurveTo(8, 70, 18, 18, 64, 40); p.bezierCurveTo(110, 18, 120, 70, 64, 108);
    ink('#ff4f8b', p, 8);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(44, 46, 9, 6, -0.6, 0, Math.PI * 2); g.fill();
  } else if (kind === 'sparkle') {
    p.moveTo(64, 6); p.quadraticCurveTo(70, 58, 122, 64); p.quadraticCurveTo(70, 70, 64, 122); p.quadraticCurveTo(58, 70, 6, 64); p.quadraticCurveTo(58, 58, 64, 6);
    ink('#fff6b0', p, 6);
  } else if (kind === 'note') {
    p.ellipse(42, 96, 20, 14, -0.4, 0, Math.PI * 2); p.rect(56, 24, 9, 74);
    p.moveTo(62, 24); p.quadraticCurveTo(100, 34, 98, 66); p.quadraticCurveTo(92, 46, 64, 44); p.closePath();
    ink('#ff7ae6', p, 8);
  } else if (kind === 'vein') { // the anime "anger mark"
    const arcs = (w, c) => { g.lineWidth = w; g.strokeStyle = c; for (const [x, y, a] of [[36, 36, 0], [92, 36, 0.5], [92, 92, 1], [36, 92, 1.5]]) { g.beginPath(); g.arc(x, y, 26, (a + 0.1) * Math.PI, (a + 0.4) * Math.PI); g.stroke(); } };
    arcs(18, '#12081f'); arcs(10, '#ff3355');
  } else if (kind === 'swirl') { // dizzy spiral
    p.moveTo(64, 64);
    for (let a = 0; a < Math.PI * 6; a += 0.15) { const r = 3 + a * 5.2; p.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    g.lineWidth = 16; g.strokeStyle = '#12081f'; g.stroke(p); g.lineWidth = 8; g.strokeStyle = '#b9f0ff'; g.stroke(p);
  } else if (kind === 'z') {
    g.font = '900 100px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = '#12081f'; g.strokeText('z', 64, 64); g.fillStyle = '#b9c8ff'; g.fillText('z', 64, 64);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// how each sign appears (head space: x right, y up, z towards you; metres)
const SIGNS = {
  '!': { n: 1, size: 0.055, at: () => [0.11, 0.17, 0.03], life: 1300, pop: true, shake: true },
  '?': { n: 1, size: 0.055, at: () => [0.11, 0.16, 0.03], life: 2000, pop: true, wobble: true },
  heart: { n: 3, gap: 280, size: 0.032, at: () => [side(0.1, 0.15), rnd(0.0, 0.08), 0.06], rise: 0.12, life: 1700 }, // beside her face, not over it
  sparkle: { n: 4, gap: 160, size: 0.03, at: () => [side(0.09, 0.15), rnd(0.02, 0.18), 0.05], life: 1000, twinkle: true },
  note: { n: 3, gap: 420, size: 0.034, at: () => [rnd(0.08, 0.13), rnd(0.04, 0.09), 0.03], rise: 0.11, sway: true, life: 1900 },
  vein: { n: 1, size: 0.06, at: () => [0.085, 0.15, 0.06], life: 1700, pulse: true, pop: true },
  swirl: { n: 1, size: 0.05, at: () => [0, 0.2, 0.02], life: 1800, wobble: true, pop: true },
  z: { n: 3, gap: 550, size: 0.03, at: () => [0.09, 0.13, 0.03], rise: 0.1, drift: 0.05, life: 2100 },
};
const rnd = (a, b) => a + Math.random() * (b - a);
const side = (a, b) => (Math.random() < 0.5 ? -1 : 1) * rnd(a, b); // left or right of her face

export function createFace(vrm, head) {
  // blendshape channels → [mesh, index] pairs
  const ch = {};
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.morphTargetDictionary) return;
    for (const [name, i] of Object.entries(o.morphTargetDictionary)) {
      const m = /Fcl_(.+)$/.exec(name); if (!m) continue;
      (ch[m[1]] = ch[m[1]] || []).push([o, i]);
    }
  });

  // cheek blush (soft pink + three little hatch lines)
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(64, 32, 4, 64, 32, 60); grd.addColorStop(0, 'rgba(255,110,150,.85)'); grd.addColorStop(1, 'rgba(255,110,150,0)');
  g.fillStyle = grd; g.beginPath(); g.ellipse(64, 32, 62, 30, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,70,120,.9)'; g.lineWidth = 5; g.lineCap = 'round';
  for (const x of [44, 62, 80]) { g.beginPath(); g.moveTo(x + 8, 20); g.lineTo(x - 4, 44); g.stroke(); }
  const bTex = new THREE.CanvasTexture(cv); bTex.colorSpace = THREE.SRGBColorSpace;
  const bMat = new THREE.MeshBasicMaterial({ map: bTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  // place them on the skin: cast a ray from in front of each cheek back onto the face mesh
  head.updateWorldMatrix(true, true);
  const faceMeshes = []; vrm.scene.traverse((o) => { if (o.isMesh && o.morphTargetDictionary) faceMeshes.push(o); });
  const ray = new THREE.Raycaster();
  for (const s of [-1, 1]) {
    const local = new THREE.Vector3(s * 0.04, 0.02, 0.3), from = head.localToWorld(local.clone());
    const dir = head.localToWorld(new THREE.Vector3(s * 0.04, 0.02, 0)).sub(from).normalize();
    ray.set(from, dir);
    const hit = ray.intersectObjects(faceMeshes, false)[0];
    const z = hit ? head.worldToLocal(hit.point.clone()).z + 0.004 : 0.09;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.017), bMat);
    b.position.set(s * 0.04, 0.02, z); b.rotation.y = s * 0.45; b.renderOrder = 5; head.add(b);
  }

  // emote signs
  const tex = {}, live = [];
  const spriteFor = (kind) => {
    tex[kind] = tex[kind] || signTexture(kind);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[kind], transparent: true, depthTest: false, toneMapped: false }));
    sp.renderOrder = 10; return sp;
  };
  function emote(kind) {
    const cfg = SIGNS[kind]; if (!cfg) return;
    for (let i = 0; i < cfg.n; i++) {
      const sp = spriteFor(kind), [x, y, z] = cfg.at();
      sp.position.set(x, y, z); sp.scale.setScalar(0.0001); head.add(sp);
      live.push({ sp, cfg, x, y, z, t: -(i * (cfg.gap || 0)), seed: Math.random() * 6 });
    }
  }

  let blush = 0; // every channel is written every frame: vrm.update() resets the ones its expressions use
  return {
    emote,
    // weights: { channel: 0..1 }, applied after vrm.update(); blushV 0..1
    apply(weights, blushV, dt) {
      for (const c in ch) {
        const w = Math.max(0, Math.min(1, weights[c] || 0));
        for (const [mesh, i] of ch[c]) mesh.morphTargetInfluences[i] = w;
      }
      blush += (blushV - blush) * (1 - Math.exp(-dt / 350)); bMat.opacity = blush;
      // animate signs
      for (let k = live.length - 1; k >= 0; k--) {
        const e = live[k]; e.t += dt;
        if (e.t < 0) continue;
        const c = e.cfg, u = e.t / c.life;
        if (u >= 1) { head.remove(e.sp); e.sp.material.dispose(); live.splice(k, 1); continue; }
        let s = c.size;
        if (c.pop) s *= u < 0.12 ? (u / 0.12) * 1.25 : u < 0.2 ? 1.25 - (u - 0.12) / 0.08 * 0.25 : 1;
        else s *= Math.min(1, u * 6);
        if (c.twinkle) s *= Math.sin(Math.PI * u) * 1.2;
        if (c.pulse) s *= 1 + 0.15 * Math.sin(e.t * 0.025);
        e.sp.scale.setScalar(Math.max(0.0001, s));
        e.sp.position.set(
          e.x + (c.shake ? Math.sin(e.t * 0.09) * 0.004 * (1 - u) : 0) + (c.sway ? Math.sin(e.t * 0.006 + e.seed) * 0.015 : 0) + (c.drift || 0) * u,
          e.y + (c.rise || 0) * u,
          e.z);
        e.sp.material.rotation = c.wobble ? Math.sin(e.t * 0.012) * 0.25 : c.sway ? Math.sin(e.t * 0.006 + e.seed) * 0.3 : 0;
        e.sp.material.opacity = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
      }
    },
  };
}
