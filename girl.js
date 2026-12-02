/* NEON ORACLE — hologram girl.
 * A layered SVG head drawn in code: layers sit at different depths so device tilt reads as a 3D
 * head turn, while the pupils counter-move to keep eye contact with the viewer.
 * Expressions (blink, wink, smile, talk, sleepy, happy ^^) are driven from update(dt, t).
 * setLook(id) "transforms" her for a prediction: palette, pupils, accessories, expression.
 */
(() => {
  'use strict';

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const ease = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));
  // mirror a path made of absolute "x y" pairs around x = 150
  const mx = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (m, x, y) => `${(300 - parseFloat(x)).toFixed(1)} ${y}`);
  const heart = (cx, cy, s) => `M ${cx} ${cy + s * 0.9} C ${cx - s * 1.6} ${cy - s * 0.2} ${cx - s * 0.8} ${cy - s * 1.3} ${cx} ${cy - s * 0.45} C ${cx + s * 0.8} ${cy - s * 1.3} ${cx + s * 1.6} ${cy - s * 0.2} ${cx} ${cy + s * 0.9} Z`;
  const star = (cx, cy, r) => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
      d += `${i ? 'L' : 'M'} ${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)} `;
    }
    return d + 'Z';
  };

  /* ---------------- geometry (viewBox 300 × 360, left side; right side mirrored) ---------------- */
  const EYE = 'M 100 168 Q 110 151 142 161 Q 141 184 121 189 Q 104 187 100 168 Z';
  const LASH = 'M 97 167 Q 111 148 144 160';
  const FLICK = 'M 99 165 L 90 159';
  const LOWER = 'M 107 186 Q 121 192 136 184';
  const HAPPY = 'M 104 177 Q 121 160 138 177';
  const BROW = 'M 104 145 Q 120 137 138 143';
  const LOCK = 'M 92 136 C 84 180 88 226 104 266 L 113 258 C 104 222 100 182 105 146 Z';
  const HAIR_BACK = 'M 80 150 C 58 220 56 292 66 342 L 112 334 C 100 286 100 236 104 190 Z';
  const FACE = 'M 96 128 C 94 182 116 232 150 258 C 184 232 206 182 204 128';
  const CROWN = 'M 74 166 C 58 64 120 30 150 30 C 180 30 242 64 226 166 Z';
  // soft anime bangs: pointed strand tips, rounded notches between them
  const BANGS = 'M 84 156 C 76 84 116 46 150 46 C 184 46 224 84 216 156 Q 210 118 199 150 Q 190 104 177 156 Q 168 98 155 152 Q 150 104 144 152 Q 132 98 123 156 Q 110 104 101 150 Q 90 118 84 156 Z';
  const SHOULDERS = 'M 40 360 C 58 312 108 296 134 290 L 134 256 M 260 360 C 242 312 192 296 166 290 L 166 256';
  const SIL = `${CROWN} ${HAIR_BACK} ${mx(HAIR_BACK)} M 96 128 C 94 182 116 232 150 258 C 184 232 206 182 204 128 Z M 40 360 C 58 312 108 296 134 290 L 166 290 C 192 296 242 312 260 360 Z`;

  function eyeSvg(side) {
    const m = side === 'R' ? mx : (d) => d;
    const cx = side === 'R' ? 179 : 121, cy = 172;
    return `
      <g class="eye" id="eye${side}">
        <path d="${m(EYE)}" class="sclera"/>
        <g clip-path="url(#cEye${side})">
          <g class="irisG" id="iris${side}">
            <circle cx="${cx}" cy="${cy}" r="13.5" fill="url(#gIris)"/>
            <circle cx="${cx}" cy="${cy}" r="13.5" class="ln irisRing"/>
            <g class="pup" id="pup${side}">
              <ellipse class="pv pv-normal" cx="${cx}" cy="${cy}" rx="5.5" ry="8"/>
              <path class="pv pv-heart" d="${heart(cx, cy + 1, 6.5)}"/>
              <path class="pv pv-star" d="${star(cx, cy, 9)}"/>
              <text class="pv pv-dollar" x="${cx}" y="${cy + 6.5}" text-anchor="middle">$</text>
            </g>
            <circle cx="${cx - 5}" cy="${cy - 6}" r="3.8" class="hl"/>
            <circle cx="${cx + 5}" cy="${cy + 5}" r="1.7" class="hl"/>
          </g>
        </g>
        <path d="${m(LASH)}" class="lash"/>
        <path d="${m(FLICK)}" class="lash thin"/>
        <path d="${m(LOWER)}" class="ln faint"/>
      </g>
      <path d="${m(HAPPY)}" class="lash happy" id="happy${side}"/>`;
  }

  // accessories — one group per prediction look ("transformations")
  const ACC = {
    wealth: `
      ${[...Array(9)].map((_, i) => { const a = Math.PI * (1.08 + i * 0.105); const x = 150 + Math.cos(a) * 112, y = 150 + Math.sin(a) * 112; return `<g class="coin" style="animation-delay:${i * -0.25}s"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" class="ln acc2 fillA"/><text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" class="coinTxt">${i % 2 ? '¥' : '$'}</text></g>`; }).join('')}
      <circle cx="98" cy="240" r="6" class="ln acc2 fillA"/><circle cx="202" cy="240" r="6" class="ln acc2 fillA"/>`,
    love: `
      <path d="${heart(198, 94, 9)}" class="ln acc2 fillA"/>
      <path class="floaty f1" d="${heart(64, 150, 8)}"/><path class="floaty f2" d="${heart(240, 120, 6)}"/><path class="floaty f3" d="${heart(230, 220, 9)}"/><path class="floaty f4" d="${heart(70, 230, 6)}"/>`,
    travel: `
      <path d="M 90 156 L 210 156 L 203 187 Q 178 196 156 184 L 144 184 Q 122 196 97 187 Z" fill="url(#gSunset)" opacity=".62" class="ln acc2"/>
      <path d="M 96 166 L 204 166 M 98 175 L 202 175" class="ln faint"/>`,
    career: `
      <circle cx="179" cy="172" r="23" class="ln acc2"/><circle cx="179" cy="172" r="27" class="ln faint dash"/>
      <path d="M 179 145 L 179 151 M 179 193 L 179 199 M 152 172 L 158 172 M 200 172 L 206 172" class="ln acc2"/>
      <text x="212" y="152" class="tiny">LV.99</text>
      <path d="M 114 62 L 126 36 L 138 56 L 150 28 L 162 56 L 174 36 L 186 62 Z" class="ln acc2 fillA"/>`,
    health: `
      <path d="M 196 82 C 214 70 226 86 214 100 C 204 106 196 98 196 82 Z M 196 82 L 214 100" class="ln acc2 fillA"/>
      <path d="M 96 234 Q 92 242 98 248 Q 104 254 98 262 M 204 234 Q 208 242 202 248 Q 196 254 202 262" class="ln acc2"/>
      <path d="M 66 120 L 66 134 M 59 127 L 73 127" class="ln acc2"/>`,
    knowledge: `
      <circle cx="121" cy="172" r="21" class="ln acc2"/><circle cx="179" cy="172" r="21" class="ln acc2"/>
      <path d="M 142 170 Q 150 164 158 170 M 100 168 L 92 162 M 200 168 L 208 162" class="ln acc2"/>
      <path d="M 150 84 L 158 92 L 150 100 L 142 92 Z" class="ln acc2 fillA"/>
      <path d="M 100 206 L 110 206 L 116 212 L 126 212 M 200 206 L 190 206 L 184 212 L 174 212" class="ln acc2 faint"/>`,
    luck: `
      <path d="M 200 78 L 190 98 L 199 98 L 189 118 L 210 92 L 200 92 L 208 78 Z" class="ln acc2 fillA"/>
      <path class="zap z1" d="M 70 110 L 80 120 L 72 126 L 84 138"/><path class="zap z2" d="M 232 100 L 222 112 L 230 118 L 218 132"/><path class="zap z3" d="M 150 22 L 144 32 L 154 36 L 146 48"/>`,
    network: `
      <path d="M 92 92 L 122 70 L 152 60 L 186 72 L 210 96 M 122 70 L 140 96 L 152 60 M 186 72 L 168 98" class="ln acc2 faint"/>
      ${[[92, 92], [122, 70], [152, 60], [186, 72], [210, 96], [140, 96], [168, 98]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" class="node"/>`).join('')}`,
    change: `
      <path class="streak s1" d="M 20 120 L 110 120"/><path class="streak s2" d="M 190 150 L 290 150"/><path class="streak s3" d="M 10 210 L 90 210"/><path class="streak s4" d="M 210 240 L 295 240"/><path class="streak s5" d="M 30 80 L 120 80"/>`,
    creativity: `
      <path d="M 72 160 C 64 40 236 40 228 160" class="ln acc2"/>
      <rect x="60" y="148" width="22" height="46" rx="8" class="ln acc2 fillA"/><rect x="218" y="148" width="22" height="46" rx="8" class="ln acc2 fillA"/>
      ${[0, 1, 2].map((i) => `<rect class="eq" style="animation-delay:${i * -0.17}s" x="${65 + i * 5}" y="158" width="3" height="26"/><rect class="eq" style="animation-delay:${i * -0.23}s" x="${223 + i * 5}" y="158" width="3" height="26"/>`).join('')}
      <text class="floaty note f1" x="40" y="130">♪</text><text class="floaty note f2" x="246" y="110">♫</text><text class="floaty note f3" x="250" y="230">♪</text>`,
    legendary: `
      <ellipse cx="150" cy="22" rx="62" ry="10" class="ln acc2 halo"/>
      <path d="M 116 60 L 128 46 L 140 56 L 150 38 L 160 56 L 172 46 L 184 60" class="ln acc2"/>
      <path d="${star(150, 50, 6)}" class="fillA acc2"/>
      <path class="floaty sparkle f1" d="${star(60, 120, 7)}"/><path class="floaty sparkle f2" d="${star(240, 100, 5)}"/><path class="floaty sparkle f3" d="${star(236, 230, 8)}"/><path class="floaty sparkle f4" d="${star(66, 236, 5)}"/>`,
  };

  // per-look expression + pupil style
  const LOOKS = {
    wealth: { pupil: 'dollar', smile: 0.85, blush: 0.2 },
    love: { pupil: 'heart', smile: 0.9, blush: 1 },
    travel: { pupil: 'normal', smile: 0.75, wind: 1 },
    career: { pupil: 'normal', smile: 0.45, browL: 0.35, browR: -0.15 },
    health: { pupil: 'normal', smile: 0.65, happyPulse: true },
    knowledge: { pupil: 'normal', smile: 0.3, browL: 0.25, browR: 0.25 },
    luck: { pupil: 'star', smile: 0.85, winkPulse: true },
    network: { pupil: 'normal', smile: 0.6 },
    change: { pupil: 'star', smile: 0.25, open: 0.25, wind: 0.6 },
    creativity: { pupil: 'normal', smile: 0.4, sing: true },
    legendary: { pupil: 'star', smile: 0.8, blush: 0.4, wind: 0.4 },
  };

  const WHISPERS = ['HEY… ARE YOU THERE?', 'I CAN SEE YOUR FUTURE', 'SWIPE, IF YOU DARE', "I'VE BEEN WAITING FOR YOU", 'COME CLOSER', "DON'T BE SHY", 'I KNOW WHAT YOU WANT TO ASK'];

  /* ---------------- build ---------------- */
  let root, svg, els = {}, onWhisper = () => {};

  function build(container) {
    root = container;
    root.innerHTML = `
<svg class="holo-svg" viewBox="0 0 300 360" aria-hidden="true">
  <defs>
    <linearGradient id="gFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".26"/><stop offset="1" stop-color="currentColor" stop-opacity=".05"/></linearGradient>
    <linearGradient id="gHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity=".08"/></linearGradient>
    <radialGradient id="gIris" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#fff"/><stop offset=".38" stop-color="currentColor"/><stop offset="1" stop-color="#14052a"/></radialGradient>
    <linearGradient id="gBeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient>
    <linearGradient id="gSunset" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f9f002"/><stop offset=".5" stop-color="#ff6a3d"/><stop offset="1" stop-color="#ff2bd6"/></linearGradient>
    <pattern id="pScan" width="4" height="3.2" patternUnits="userSpaceOnUse"><rect width="4" height="1.2" fill="#05010d" opacity=".42"/></pattern>
    <clipPath id="cEyeL"><path d="${EYE}"/></clipPath>
    <clipPath id="cEyeR"><path d="${mx(EYE)}"/></clipPath>
    <clipPath id="cSil"><path d="${SIL}"/></clipPath>
  </defs>
  <g class="beam"><path d="M 104 356 L 34 120 L 266 120 L 196 356 Z" fill="url(#gBeam)"/><ellipse cx="150" cy="352" rx="64" ry="6" class="ln"/><ellipse cx="150" cy="352" rx="38" ry="3" class="ln faint"/></g>
  <g id="body">
    <path d="${SHOULDERS}" class="ln glowLine"/><path d="${SHOULDERS}" class="ln"/>
    <path d="M 118 296 Q 150 318 182 296 M 124 306 L 126 318 M 176 306 L 174 318" class="ln faint"/>
  </g>
  <g id="head">
    <g id="hairBack">
      <path d="${CROWN}" fill="url(#gHair)" class="ln glowLine"/>
      <path d="${HAIR_BACK}" fill="url(#gHair)" class="ln"/><path d="${mx(HAIR_BACK)}" fill="url(#gHair)" class="ln"/>
    </g>
    <g id="faceL">
      <path d="${FACE} Z" fill="#070214" opacity=".88"/><path d="${FACE} Z" fill="url(#gFill)"/>
      <path d="${FACE}" class="ln glowLine"/><path d="${FACE}" class="ln"/>
    </g>
    <g id="feat">
      <g id="blush"><ellipse cx="111" cy="202" rx="12" ry="4.5"/><ellipse cx="189" cy="202" rx="12" ry="4.5"/>
        <path d="M 104 200 L 101 205 M 110 200 L 107 205 M 116 200 L 113 205 M 196 200 L 199 205 M 190 200 L 193 205 M 184 200 L 187 205" class="ln blushLines"/></g>
      ${eyeSvg('L')}${eyeSvg('R')}
      <path d="${BROW}" class="brow" id="browL"/><path d="${mx(BROW)}" class="brow" id="browR"/>
      <path d="M 151 199 Q 147 207 152 210" class="ln faint"/>
      <path id="mouth" class="mouth"/>
    </g>
    <g id="hairFront">
      <path d="${BANGS}" fill="url(#gHair)" class="ln glowLine"/><path d="${BANGS}" class="ln"/>
      <path d="${LOCK}" fill="url(#gHair)" class="ln"/><path d="${mx(LOCK)}" fill="url(#gHair)" class="ln"/>
      <path d="M 120 64 Q 132 58 140 62 M 168 60 Q 178 62 186 70 M 108 86 L 112 74" class="ln faint"/>
    </g>
    <g id="gear">
      <rect x="78" y="168" width="12" height="28" rx="5" class="ln fillA"/><path d="M 84 168 L 74 132" class="ln"/><circle cx="74" cy="130" r="3" class="node blinkLed"/>
    </g>
    <g id="acc">${Object.entries(ACC).map(([k, v]) => `<g class="acc acc-${k}">${v}</g>`).join('')}
      <g class="hum"><text class="floaty note f1" x="216" y="120">♪</text><text class="floaty note f3" x="236" y="160">♫</text></g>
    </g>
  </g>
  <rect width="300" height="360" fill="url(#pScan)" clip-path="url(#cSil)"/>
</svg>
<div class="holo-band"></div>`;
    svg = root.querySelector('svg');
    ['head', 'body', 'hairBack', 'faceL', 'feat', 'hairFront', 'gear', 'acc', 'eyeL', 'eyeR', 'irisL', 'irisR', 'pupL', 'pupR',
      'happyL', 'happyR', 'browL', 'browR', 'mouth', 'blush'].forEach((id) => { els[id] = svg.querySelector('#' + id); });
    root.dataset.pupil = 'normal';
  }

  /* ---------------- state ---------------- */
  const BASE = { lx: 0, ly: 0, openL: 1, openR: 1, happy: 0, pup: 1, browL: 0, browR: 0, smile: 0.25, open: 0, blush: 0, tilt: 0, hx: 0, hy: 0, glow: 0, wind: 0 };
  const cur = { ...BASE }, tgt = { ...BASE };
  let mode = 'dream', look = null, talking = false, talkPulse = 0, sayUntil = 0;
  let blinkT = -1, nextBlink = 1800, tiltX = 0, tiltY = 0, tiltTX = 0, tiltTY = 0;
  let beh = null, behT = 0, behDur = 0, behSub = 0, nextWhisper = 3000, scanP = 0;
  let lastWrite = {};

  function setT(o) { Object.assign(tgt, o); }

  function resetExpr() {
    setT({ lx: 0, ly: 0, openL: 1, openR: 1, happy: 0, pup: 1, browL: 0, browR: 0, smile: 0.25, open: 0, blush: 0, tilt: 0, hx: 0, hy: 0, glow: 0, wind: 0 });
  }

  /* idle "dreaming" behaviours — she lives her own life */
  const BEHAVIOURS = {
    lookAround: { w: 3, dur: [3000, 5500], update(dt) {
      behSub -= dt;
      if (behSub <= 0) { behSub = rand(500, 1500); setT({ lx: rand(-1, 1), ly: rand(-0.7, 0.7), tilt: rand(-4, 4), pup: rand(0.9, 1.3) }); }
    } },
    sway: { w: 2, dur: [4000, 6000], start() { root.classList.add('humming'); setT({ openL: 0.55, openR: 0.55, smile: 0.7, lx: 0, ly: 0.2 }); }, end() { root.classList.remove('humming'); },
      update() { tgt.tilt = Math.sin(behT * 0.0022) * 7; tgt.hx = Math.sin(behT * 0.0022) * 3; } },
    wink: { w: 1.2, dur: [1600, 2000], start() { setT({ lx: 0, ly: 0, smile: 0.9, tilt: -5 }); onWhisper(pick(['I SEE YOU', 'HI THERE', 'PSST… OVER HERE'])); },
      update() { tgt.openR = behT > 250 && behT < 750 ? 0 : 1; } },
    giggle: { w: 1.2, dur: [1500, 2000], start() { setT({ happy: 1, smile: 1, open: 0.35, blush: 0.6, lx: 0, ly: 0 }); }, end() { setT({ happy: 0, open: 0, blush: 0 }); },
      update() { tgt.hy = Math.abs(Math.sin(behT * 0.018)) * -3; } },
    yawn: { w: 0.8, dur: [2400, 2800], start() { setT({ tilt: 6, ly: -0.4 }); },
      update() { const k = behT / behDur; const y = k < 0.75 ? Math.sin(Math.min(1, k / 0.6) * Math.PI / 2) : 0; setT({ open: y * 0.95, smile: -0.2 * y, openL: 1 - y * 0.95, openR: 1 - y * 0.95, browL: 0.4 * y, browR: 0.4 * y }); } },
    curious: { w: 1.2, dur: [2200, 3000], start() { setT({ tilt: rand(-1, 1) < 0 ? -10 : 10, browL: 0.6, browR: -0.1, pup: 1.7, lx: 0, ly: 0, smile: 0.2 }); onWhisper(pick(['COME CLOSER', 'WHO ARE YOU?', "DON'T BE SHY"])); } },
    peek: { w: 1, dur: [2400, 3200], start() { root.classList.add('peek'); setT({ lx: 0, ly: 0, smile: 0.6, pup: 1.4 }); onWhisper(pick(['HEY… ARE YOU THERE?', 'SWIPE, IF YOU DARE', "I'VE BEEN WAITING FOR YOU"])); }, end() { root.classList.remove('peek'); } },
    sleepy: { w: 0.8, dur: [3800, 4600], update() {
      const k = behT / behDur;
      if (k < 0.75) setT({ openL: 1 - 0.85 * Math.min(1, k / 0.5), openR: 1 - 0.85 * Math.min(1, k / 0.5), tilt: 8 * Math.min(1, k / 0.5), ly: 0.4, smile: 0.1 });
      else if (tgt.pup !== 2) { setT({ openL: 1.15, openR: 1.15, pup: 2, tilt: 0, browL: 0.7, browR: 0.7, open: 0.3, ly: 0, lx: 0 }); glitch(); onWhisper('OH! HELLO…'); }
    }, end() { setT({ openL: 1, openR: 1, browL: 0, browR: 0, open: 0, pup: 1 }); } },
    glitchy: { w: 0.6, dur: [700, 900], start() { glitch(); setT({ lx: rand(-1, 1), ly: rand(-1, 1) }); } },
  };
  const BKEYS = Object.keys(BEHAVIOURS);
  function nextBehaviour() {
    if (beh && BEHAVIOURS[beh].end) BEHAVIOURS[beh].end();
    resetExpr();
    let total = 0;
    BKEYS.forEach((k) => { if (k !== beh) total += BEHAVIOURS[k].w; });
    let r = Math.random() * total, key = BKEYS[0];
    for (const k of BKEYS) { if (k === beh) continue; r -= BEHAVIOURS[k].w; if (r <= 0) { key = k; break; } }
    beh = key; behT = 0; behSub = 0;
    const b = BEHAVIOURS[key];
    behDur = rand(b.dur[0], b.dur[1]);
    if (b.start) b.start();
  }

  /* ---------------- render ---------------- */
  function write(el, attr, val) {
    const k = el.id + attr;
    if (lastWrite[k] === val) return;
    lastWrite[k] = val;
    el.setAttribute(attr, val);
  }

  function mouthPath(s, o) {
    const w = 9 + s * 3.5;
    const yC = 226 - s * 3;
    const up = 226 + s * 4;
    const low = up + 1.5 + o * 17 + Math.max(0, s) * 2;
    return `M ${(150 - w).toFixed(1)} ${yC.toFixed(1)} Q 150 ${up.toFixed(1)} ${(150 + w).toFixed(1)} ${yC.toFixed(1)} Q 150 ${low.toFixed(1)} ${(150 - w).toFixed(1)} ${yC.toFixed(1)} Z`;
  }

  function update(dt, t) {
    if (!svg) return;

    // behaviours / mode-driven targets
    if (mode === 'dream') {
      behT += dt;
      if (!beh || behT > behDur) nextBehaviour();
      const b = BEHAVIOURS[beh];
      if (b.update) b.update(dt);
      nextWhisper -= dt;
      if (nextWhisper <= 0) { nextWhisper = rand(7000, 11000); onWhisper(pick(WHISPERS)); }
    } else if (mode === 'result' && look) {
      const L = LOOKS[look];
      if (L.happyPulse) tgt.happy = (t % 5000) < 1400 ? 1 : 0;
      if (L.winkPulse) tgt.openR = (t % 4200) > 3700 ? 0 : 1;
      if (L.sing && !talking) tgt.open = 0.25 + 0.2 * Math.sin(t * 0.004);
    } else if (mode === 'scan') {
      setT({ pup: 1 + scanP * 0.9 });
    }

    // talking: mouth flaps while speaking (word boundaries add a pop)
    const speakingNow = talking || t < sayUntil;
    talkPulse = Math.max(0, talkPulse - dt * 0.006);
    let talkOpen = 0;
    if (speakingNow) talkOpen = 0.12 + 0.45 * Math.abs(Math.sin(t * 0.021 + Math.sin(t * 0.0057) * 2)) + talkPulse * 0.4;

    // ease everything
    const fast = mode === 'dream' && beh === 'glitchy' ? 30 : 110;
    for (const k of ['lx', 'ly']) cur[k] = ease(cur[k], tgt[k], dt, fast);
    for (const k of ['openL', 'openR', 'happy', 'pup', 'browL', 'browR', 'smile', 'open', 'blush', 'tilt', 'hx', 'hy', 'glow', 'wind']) cur[k] = ease(cur[k], tgt[k], dt, k === 'openL' || k === 'openR' ? 70 : 180);
    tiltX = ease(tiltX, tiltTX, dt, 140); tiltY = ease(tiltY, tiltTY, dt, 140);

    // blinking (skipped while eyes are shut anyway)
    let blink = 0;
    if (blinkT >= 0) {
      blinkT += dt;
      blink = Math.sin(Math.PI * Math.min(1, blinkT / 190));
      if (blinkT >= 190) { blinkT = -1; nextBlink = Math.random() < 0.18 ? 170 : rand(2200, 6000); }
    } else if ((nextBlink -= dt) <= 0) blinkT = 0;

    // breathing
    const breath = Math.sin(t * 0.0016) * 1.6;

    // head turn from tilt (parallax depths) + pupils counter-move to hold eye contact
    const turnX = tiltX * 6, turnY = tiltY * 4;
    const P = (d) => `translate(${(turnX * d + cur.hx).toFixed(2)} ${(turnY * d + cur.hy + breath * (d > -3 ? 1 : 0.6)).toFixed(2)})`;
    write(els.head, 'transform', `rotate(${(cur.tilt + tiltX * 3).toFixed(2)} 150 270)`);
    write(els.body, 'transform', `translate(${(turnX * -0.15).toFixed(2)} ${(breath * 0.3).toFixed(2)})`);
    write(els.hairBack, 'transform', `${P(-0.6)} skewX(${(-cur.wind * 8 + Math.sin(t * 0.003) * cur.wind * 3).toFixed(2)})`);
    write(els.faceL, 'transform', P(0));
    write(els.feat, 'transform', P(0.45));
    write(els.hairFront, 'transform', `${P(0.8)} skewX(${(-cur.wind * 3).toFixed(2)})`);
    write(els.gear, 'transform', P(0.6));
    write(els.acc, 'transform', P(0.7));

    const gx = cur.lx * 6 - tiltX * 4.5, gy = cur.ly * 4 - tiltY * 3;
    const ps = cur.pup;
    for (const s of ['L', 'R']) {
      const cx = s === 'L' ? 121 : 179;
      const open = Math.max(0.05, Math.min(1.15, (s === 'L' ? cur.openL : cur.openR) * (1 - blink)) * (1 - cur.happy));
      write(els['eye' + s], 'transform', `translate(0 172) scale(1 ${open.toFixed(3)}) translate(0 -172)`);
      write(els['iris' + s], 'transform', `translate(${gx.toFixed(2)} ${gy.toFixed(2)})`);
      write(els['pup' + s], 'transform', `translate(${cx} 172) scale(${ps.toFixed(3)}) translate(${-cx} -172)`);
      write(els['happy' + s], 'opacity', cur.happy.toFixed(2));
    }
    write(els.browL, 'transform', `translate(0 ${(-cur.browL * 5).toFixed(2)})`);
    write(els.browR, 'transform', `translate(0 ${(-cur.browR * 5).toFixed(2)})`);
    write(els.blush, 'opacity', (cur.blush * 0.9).toFixed(2));
    write(els.mouth, 'd', mouthPath(cur.smile, Math.max(cur.open, talkOpen)));
    const g = cur.glow.toFixed(2);
    if (lastWrite.glow !== g) { lastWrite.glow = g; root.style.setProperty('--glow', g); }
  }

  /* ---------------- effects ---------------- */
  let glitchTimer = 0;
  function glitch() {
    if (!root) return;
    root.classList.remove('glitch');
    void root.offsetWidth;
    root.classList.add('glitch');
    clearTimeout(glitchTimer);
    glitchTimer = setTimeout(() => root.classList.remove('glitch'), 420);
  }

  /* ---------------- public API ---------------- */
  window.HoloGirl = {
    init(container, opts = {}) { build(container); onWhisper = opts.onWhisper || onWhisper; },
    update,
    glitch,
    setMode(m) {
      if (m === mode) return;
      if (mode === 'dream' && beh && BEHAVIOURS[beh].end) BEHAVIOURS[beh].end();
      beh = null;
      mode = m;
      root.dataset.mode = m;
      root.classList.remove('peek', 'humming');
      resetExpr();
      if (m === 'awake') setT({ smile: 0.45, pup: 1.1 });
      if (m === 'scan') setT({ ly: 0.95, lx: 0, browL: -0.35, browR: -0.35, openL: 0.8, openR: 0.8, smile: 0 });
      if (m === 'absorb') setT({ openL: 1.15, openR: 1.15, pup: 0.6, browL: 0.6, browR: 0.6, open: 0.25, smile: 0 });
      if (m === 'trance') setT({ openL: 0.05, openR: 0.05, smile: 0.35, wind: 0.35, tilt: 0 });
      if (m === 'dream') nextWhisper = 2500;
    },
    get mode() { return mode; },
    // startle when woken: eyes pop open, pupils pinch, small "oh!"
    startle() { cur.pup = 0.45; cur.openL = cur.openR = 1.2; setT({ browL: 0.6, browR: 0.6, open: 0.25 }); setTimeout(() => setT({ browL: 0, browR: 0, open: 0 }), 500); blinkT = -1; nextBlink = 1500; },
    // where she looks: screen point, or null to look at the viewer
    lookAtScreen(x, y) {
      if (x == null) { setT({ lx: 0, ly: 0 }); return; }
      const c = this.faceCenter();
      tgt.lx = Math.max(-1, Math.min(1, (x - c.x) / (window.innerWidth * 0.45)));
      tgt.ly = Math.max(-1, Math.min(1, (y - c.y) / (window.innerHeight * 0.35)));
    },
    setTilt(x, y) { tiltTX = x; tiltTY = y; },
    setScanProgress(p) { scanP = p; },
    setGlow(v) { tgt.glow = v; },
    talk(on) { talking = on; },
    wordPulse() { talkPulse = 1; },
    say(ms) { sayUntil = performance.now() + ms; }, // silent lip-sync for whispers
    // transformation for a prediction (null = back to her default self)
    setLook(id) {
      look = id && LOOKS[id] ? id : null;
      root.dataset.look = look || '';
      root.dataset.pupil = look ? LOOKS[look].pupil : 'normal';
      resetExpr();
      if (look) {
        const L = LOOKS[look];
        setT({ smile: L.smile ?? 0.4, blush: L.blush || 0, wind: L.wind || 0, open: L.open || 0, browL: L.browL || 0, browR: L.browR || 0, glow: 0.6 });
      }
      glitch();
    },
    faceCenter() {
      const r = root.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * (172 / 360) };
    },
  };
})();
