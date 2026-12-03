// Restyles the stock VRM sample into Nova: black bob with blue sheen, light-blue eyes, dark top with neon,
// plus a cyber headset, a choker, a cheek trace, a forehead chip and a floating halo — all done at runtime.
import * as THREE from 'three';

// colourise a texture by luminance: dark → lo, bright → hi (keeps the original shading and line art)
function recolor(tex, lo, hi, { gamma = 1, keepBright = 1.1, alphaOnly = false } = {}) {
  if (!tex || !tex.image) return tex;
  const img = tex.image, w = img.width, h = img.height;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h), p = d.data;
  const L = new THREE.Color(lo), H = new THREE.Color(hi);
  for (let i = 0; i < p.length; i += 4) {
    if (alphaOnly && p[i + 3] === 0) continue;
    const l = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255;
    if (l > keepBright) continue; // leave highlights untouched
    const k = Math.pow(l, gamma);
    p[i] = (L.r + (H.r - L.r) * k) * 255; p[i + 1] = (L.g + (H.g - L.g) * k) * 255; p[i + 2] = (L.b + (H.b - L.b) * k) * 255;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
  t.magFilter = tex.magFilter; t.minFilter = tex.minFilter; t.anisotropy = tex.anisotropy;
  return t;
}

function eachMaterial(vrm, fn) {
  const seen = new Set();
  vrm.scene.traverse((o) => {
    if (!o.isMesh) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (!seen.has(m)) { seen.add(m); fn(m, o); } });
  });
}

// cache so the base and outline variants of a material share one recoloured texture
const cache = new Map();
function swap(m, key, lo, hi, opt) {
  for (const slot of ['map', 'shadeMultiplyTexture']) {
    const t = m[slot]; if (!t) continue;
    const id = key + slot + t.uuid;
    if (!cache.has(id)) cache.set(id, recolor(t, lo, hi, opt));
    m[slot] = cache.get(id);
  }
  m.needsUpdate = true;
}

let CUT2 = 0.6;
export function setCut(v) { CUT2 = v; }
const neon = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false });

export function styleNova(vrm) {
  // --- colours ---
  eachMaterial(vrm, (m) => {
    const n = m.name;
    if (/HAIR/.test(n)) {
      swap(m, 'hair', '#06050c', '#8fa2e0', { gamma: 2.4, keepBright: 2 });
      if (m.parametricRimColorFactor) { m.parametricRimColorFactor.set(0.05, 0.35, 0.6); m.parametricRimFresnelPowerFactor = 5; m.parametricRimLiftFactor = 0; }
      if (m.shadeColorFactor) m.shadeColorFactor.set(0.35, 0.4, 0.7);
      if (m.matcapFactor) m.matcapFactor.set(0.35, 0.5, 0.9); // the stock hair gloss is orange; make it a cool blue sheen
      if (m.emissive) m.emissive.set(0, 0, 0);
    } else if (/EyeIris/.test(n)) {
      swap(m, 'iris', '#0a2a78', '#a6f0ff', { gamma: 0.9, keepBright: 0.96, alphaOnly: true });
    } else if (/Tops/.test(n)) {
      swap(m, 'tops', '#141026', '#5a4a96', { gamma: 1.2 });
    } else if (/SKIN/.test(n)) {
      if (m.shadeColorFactor) m.shadeColorFactor.set(0.72, 0.76, 0.95); // cool, bluish cel shadow
      if (m.parametricRimColorFactor) { m.parametricRimColorFactor.set(0.1, 0.45, 0.8); m.parametricRimFresnelPowerFactor = 4; }
    }
    if (/Outline/.test(n) && m.outlineColorFactor) m.outlineColorFactor.set(0.04, 0.03, 0.09);
  });

  // --- bob haircut: collapse each long strand below the jaw ---
  const cut = [];
  vrm.scene.traverse((o) => {
    const mm = /^J_Sec_Hair(\d)_(\d+)$/.exec(o.name);
    if (mm && (mm[1] === '3' || mm[1] === '2')) cut.push(o);
  });
  const isLong = (b) => !!vrm.scene.getObjectByName(b.name.replace(/Hair\d_/, 'Hair4_'));
  const longCut = cut.filter(isLong);
  const applyCut = () => longCut.forEach((b) => b.scale.setScalar(/Hair3_/.test(b.name) ? 0.02 : CUT2));
  applyCut();

  // --- accessories attached to bones ---
  const h = vrm.humanoid;
  const head = h.getRawBoneNode('head'), neck = h.getRawBoneNode('neck');
  // accessories are laid out in character space (+Y up, +Z towards the viewer): undo the raw bones' rest rotation
  vrm.scene.updateMatrixWorld(true);
  const upright = (bone) => bone.getWorldQuaternion(new THREE.Quaternion()).invert();
  const acc = new THREE.Group(); acc.quaternion.copy(upright(head)); head.add(acc);
  const nAcc = new THREE.Group(); nAcc.quaternion.copy(upright(neck)); neck.add(nAcc);

  // headset earpieces + mic
  const ringMat = neon(0x00e5ff), dark = new THREE.MeshStandardMaterial({ color: 0x14122a, metalness: 0.6, roughness: 0.35 });
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 24), dark);
    pod.rotation.z = Math.PI / 2; pod.position.set(s * 0.088, 0.06, 0.0); acc.add(pod);
    const led = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 32), ringMat);
    led.rotation.y = Math.PI / 2; led.position.set(s * 0.099, 0.06, 0.0); acc.add(led);
  }
  const mic = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.08, 0.05, 0.0), new THREE.Vector3(0.075, 0.0, 0.06), new THREE.Vector3(0.03, -0.015, 0.085)), 16, 0.003, 6), ringMat);
  acc.add(mic);
  const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), neon(0xff2bd6)); micTip.position.set(0.03, -0.015, 0.085); acc.add(micTip);

  // forehead chip ("third eye") and a glowing trace under her left eye
  const chip = new THREE.Mesh(new THREE.OctahedronGeometry(0.008), neon(0xff2bd6)); chip.scale.set(0.8, 1.4, 0.4); chip.position.set(0, 0.105, 0.088); acc.add(chip);
  const trace = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.036, 0.045, 0.082), new THREE.Vector3(-0.042, 0.03, 0.078), new THREE.Vector3(-0.042, 0.017, 0.076)]), 12, 0.0016, 6), ringMat);
  acc.add(trace);

  // halo floating behind the head
  const halo = new THREE.Group(); halo.position.set(0, 0.11, -0.14); acc.add(halo);
  halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.004, 8, 96), neon(0xffd36b)));
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.0022, 6, 96, Math.PI * 1.6), neon(0x00e5ff, 0.9)); halo.add(inner);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, tick = new THREE.Mesh(new THREE.BoxGeometry(0.003, i % 6 ? 0.012 : 0.024, 0.003), neon(0xffd36b));
    tick.position.set(Math.cos(a) * 0.182, Math.sin(a) * 0.182, 0); tick.rotation.z = a - Math.PI / 2; halo.add(tick);
  }

  // choker
  const choker = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.006, 8, 48), new THREE.MeshStandardMaterial({ color: 0x0a0a12, roughness: 0.4 }));
  choker.rotation.x = Math.PI / 2; choker.scale.set(1, 0.85, 1); choker.position.set(0, 0.035, 0.004); nAcc.add(choker);
  const gem = new THREE.Mesh(new THREE.TorusGeometry(0.007, 0.002, 6, 20), neon(0xff3355)); gem.position.set(0, 0.026, 0.046); nAcc.add(gem);

  return {
    tick(t) { applyCut(); inner.rotation.z = t * 0.0004; halo.rotation.z = Math.sin(t * 0.0003) * 0.05; chip.material.opacity = 1; },
  };
}
