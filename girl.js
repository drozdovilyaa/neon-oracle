/* NEON ORACLE — Nova.
 * A cel-shaded anime girl drawn in code (SVG). She should feel like someone on a video call:
 *  - a pseudo-3D head: face contour, features, nose, hair and body sit at different depths, so a
 *    head turn (her own, or the phone's tilt) reads as 3D; pupils counter-move to keep eye contact
 *  - she breathes, makes small head movements, glances around (saccades), blinks with her lashes,
 *    her hair swings after head moves, she waves hello and lip-syncs while talking
 *  - setLook(id) transforms her for a prediction: hair/eye colours, pupils, accessories, expression
 * The public API (window.HoloGirl) is unchanged, so app.js drives her exactly as before.
 */
(() => {
  'use strict';

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));
  const f1 = (v) => v.toFixed(1);
  // the accessories were designed on a 300×360 grid; mx() mirrors a path of "x y" pairs around its x = 150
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

  /* ---------------- geometry (viewBox 600 × 760) ---------------- */
  const EYE_Y = 378, EYE_X = { L: 248, R: 352 }, MOUTH_Y = 470;
  // bangs: rounded strand clumps that sweep slightly to one side (tips at t, notches at v)
  const BANGS = (() => {
    const pts = [[204, 436], [226, 304], [246, 338], [266, 290], [288, 342], [304, 296], [326, 330], [344, 290], [364, 340], [382, 300], [398, 440]];
    let d = 'M172,262 C166,336 182,392 204,436';
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      d += by < ay
        ? ` C${ax + (bx - ax) * 0.15},${ay - 30} ${bx - 4},${by + 18} ${bx},${by}`   // tip up to notch
        : ` C${ax + 6},${ay + 14} ${bx - 10},${by - 24} ${bx},${by}`;              // notch down to a swept tip
    }
    return d + ' C418,392 432,334 428,262 C422,168 366,116 300,116 C234,116 178,168 172,262Z';
  })();
  const LOCK_L = 'M190,300 C176,404 182,496 198,584 Q206,560 212,566 Q216,512 222,450 C228,396 222,336 210,300Z';
  const LOCK_R = 'M410,300 C424,404 418,496 402,584 Q394,560 388,566 Q384,512 378,450 C372,396 378,336 390,300Z';
  const HAIR_BACK = 'M300,122 C222,122 170,180 168,258 C150,390 146,540 168,672 L206,630 L226,700 L254,600 L346,600 L374,700 L394,630 L432,672 C454,540 450,390 432,258 C430,180 378,122 300,122Z';

  // face outline; Y = head yaw (-1..1): the chin and jaw slide toward the turn, the far cheek flattens
  function facePath(Y) {
    const c = 300 + Y * 22, jl = 250 + Y * 16, jr = 350 + Y * 16, kl = 208 + Y * (Y > 0 ? 10 : 4), kr = 392 + Y * (Y < 0 ? 10 : 4);
    return `M196,286 C196,372 ${f1(kl)},430 ${f1(jl)},482 C${f1(jl + 24)},510 ${f1(c - 10)},526 ${f1(c)},530 C${f1(c + 10)},526 ${f1(jr - 24)},510 ${f1(jr)},482 C${f1(kr)},430 404,372 404,286 C404,198 356,160 300,160 C244,160 196,198 196,286Z`;
  }

  function eyeSvg(s) {
    const m = s === 'L' ? 1 : -1, cx = EYE_X[s], cy = EYE_Y;
    const X = (x) => f1(cx + m * x);
    const white = `M${X(-38)},${cy - 4} Q${X(-28)},${cy - 38} ${X(2)},${cy - 40} Q${X(30)},${cy - 38} ${X(38)},${cy - 18} L${X(36)},${cy + 24} Q${X(18)},${cy + 36} ${X(-4)},${cy + 34} Q${X(-28)},${cy + 30} ${X(-36)},${cy + 14}Z`;
    const ic = cx + m * 2;
    return `
    <clipPath id="cEye${s}"><path d="${white}"/></clipPath>
    <g id="eye${s}">
      <path d="${white}" class="sclera"/>
      <path d="${white}" fill="url(#gEyeShade)"/>
      <g clip-path="url(#cEye${s})">
        <g id="iris${s}">
          <ellipse cx="${ic}" cy="${cy + 2}" rx="25" ry="33" fill="url(#gIris)"/>
          <ellipse cx="${ic}" cy="${cy + 2}" rx="25" ry="33" class="irisRim"/>
          <g id="pup${s}">
            <ellipse class="pv pv-normal" cx="${ic}" cy="${cy + 4}" rx="11" ry="16"/>
            <path class="pv pv-heart" d="${heart(ic, cy + 5, 12)}"/>
            <path class="pv pv-star" d="${star(ic, cy + 3, 16)}"/>
            <text class="pv pv-dollar" x="${ic}" y="${cy + 14}" text-anchor="middle">$</text>
          </g>
          <path d="M${X(-24)},${cy + 18} Q${X(2)},${cy + 34} ${X(26)},${cy + 18}" class="irisGlow"/>
          <ellipse cx="${cx - 9}" cy="${cy - 12}" rx="9" ry="11" class="hl"/>
          <circle cx="${cx + 12}" cy="${cy + 14}" r="4" class="hl hl2"/>
          <circle cx="${cx - 2}" cy="${cy + 20}" r="2" class="hl" opacity=".8"/>
        </g>
        <rect x="${cx - 60}" y="${cy - 48}" width="120" height="24" class="lidShadow"/>
      </g>
      <path class="lashes" d="M${X(-46)},${cy + 2} L${X(-40)},${cy - 8} Q${X(-28)},${cy - 44} ${X(4)},${cy - 46} Q${X(34)},${cy - 44} ${X(44)},${cy - 20} L${X(40)},${cy - 14} Q${X(28)},${cy - 34} ${X(2)},${cy - 35} Q${X(-26)},${cy - 32} ${X(-36)},${cy - 2}Z"/>
      <path class="lashes" d="M${X(-40)},${cy - 6} L${X(-54)},${cy - 10} L${X(-42)},${cy + 2}Z"/>
      <path class="lowerLid" d="M${X(-22)},${cy + 30} Q${X(2)},${cy + 40} ${X(28)},${cy + 26}"/>
    </g>
    <path id="happy${s}" class="happyArc" d="M${X(-32)},${cy + 8} Q${X(0)},${cy - 24} ${X(32)},${cy + 8}"/>`;
  }

  // accessories per prediction (designed on the old 300×360 grid; ACC_T maps them onto this face)
  const ACC_T = 'translate(31.5 70.1) scale(1.79)';
  const ACC = {
    wealth: `
      ${[...Array(9)].map((_, i) => { const a = Math.PI * (1.08 + i * 0.105); const x = 150 + Math.cos(a) * 112, y = 150 + Math.sin(a) * 112; return `<g class="coin" style="animation-delay:${i * -0.25}s"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" class="ln acc2 fillA"/><text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" class="coinTxt">${i % 2 ? '¥' : '$'}</text></g>`; }).join('')}
      <circle cx="96" cy="196" r="5" class="ln acc2 fillA"/><circle cx="204" cy="196" r="5" class="ln acc2 fillA"/>`,
    love: `
      <path d="${heart(198, 94, 9)}" class="ln acc2 fillA solid"/>
      <path class="floaty f1" d="${heart(64, 150, 8)}"/><path class="floaty f2" d="${heart(240, 120, 6)}"/><path class="floaty f3" d="${heart(230, 220, 9)}"/><path class="floaty f4" d="${heart(70, 230, 6)}"/>`,
    travel: `
      <path d="M 92 154 L 208 154 L 202 186 Q 178 196 156 184 L 144 184 Q 122 196 98 186 Z" fill="url(#gSunset)" opacity=".78" class="ln acc2"/>
      <path d="M 100 162 L 130 162 M 104 170 L 118 170" class="ln" stroke="#fff" opacity=".7"/>`,
    career: `
      <circle cx="179" cy="172" r="23" class="ln acc2"/><circle cx="179" cy="172" r="27" class="ln faint dash"/>
      <path d="M 179 145 L 179 151 M 179 193 L 179 199 M 152 172 L 158 172 M 200 172 L 206 172" class="ln acc2"/>
      <text x="212" y="152" class="tiny">LV.99</text>
      <path d="M 120 48 L 130 26 L 140 42 L 150 20 L 160 42 L 170 26 L 180 48 Z" class="ln acc2 fillA solid"/>`,
    health: `
      <path d="M 196 82 C 214 70 226 86 214 100 C 204 106 196 98 196 82 Z M 196 82 L 214 100" class="ln acc2 fillA solid"/>
      <path class="floaty f1" d="M 60 150 C 70 140 80 146 74 158 C 68 164 60 160 60 150 Z"/><path class="floaty f3" d="M 236 200 C 246 190 256 196 250 208 C 244 214 236 210 236 200 Z"/>
      <path d="M 66 110 L 66 124 M 59 117 L 73 117" class="ln acc2"/>`,
    knowledge: `
      <circle cx="121" cy="172" r="22" class="ln acc2 glass"/><circle cx="179" cy="172" r="22" class="ln acc2 glass"/>
      <path d="M 143 170 Q 150 164 157 170 M 99 168 L 90 162 M 201 168 L 210 162" class="ln acc2"/>
      <path d="M 150 76 L 158 84 L 150 92 L 142 84 Z" class="ln acc2 fillA solid"/>`,
    luck: `
      <path d="M 200 70 L 190 90 L 199 90 L 189 110 L 210 84 L 200 84 L 208 70 Z" class="ln acc2 fillA solid"/>
      <path d="M 100 70 L 90 90 L 99 90 L 89 110 L 110 84 L 100 84 L 108 70 Z" class="ln acc2 fillA solid"/>
      <path class="zap z1" d="M 50 110 L 60 120 L 52 126 L 64 138"/><path class="zap z2" d="M 252 100 L 242 112 L 250 118 L 238 132"/><path class="zap z3" d="M 150 4 L 144 14 L 154 18 L 146 30"/>`,
    network: `
      <path d="M 92 74 L 122 52 L 152 42 L 186 54 L 210 78 M 122 52 L 140 78 L 152 42 M 186 54 L 168 80" class="ln acc2 faint"/>
      ${[[92, 74], [122, 52], [152, 42], [186, 54], [210, 78], [140, 78], [168, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" class="node"/>`).join('')}`,
    change: `
      <path class="streak s1" d="M 0 120 L 90 120"/><path class="streak s2" d="M 210 150 L 300 150"/><path class="streak s3" d="M 0 210 L 80 210"/><path class="streak s4" d="M 220 240 L 300 240"/><path class="streak s5" d="M 10 80 L 100 80"/>`,
    creativity: `
      <path d="M 70 164 C 62 30 238 30 230 164" class="ln acc2 band"/>
      <rect x="58" y="150" width="24" height="48" rx="9" class="ln acc2 fillA solid"/><rect x="218" y="150" width="24" height="48" rx="9" class="ln acc2 fillA solid"/>
      ${[0, 1, 2].map((i) => `<rect class="eq" style="animation-delay:${i * -0.17}s" x="${63 + i * 5}" y="160" width="3" height="28"/><rect class="eq" style="animation-delay:${i * -0.23}s" x="${223 + i * 5}" y="160" width="3" height="28"/>`).join('')}
      <text class="floaty note f1" x="30" y="130">♪</text><text class="floaty note f2" x="252" y="110">♫</text><text class="floaty note f3" x="256" y="230">♪</text>`,
    legendary: `
      <ellipse cx="150" cy="10" rx="58" ry="9" class="ln acc2 halo"/>
      <path d="M 118 46 L 128 30 L 140 40 L 150 20 L 160 40 L 172 30 L 182 46 Z" class="ln acc2 fillA solid"/>
      <path d="${star(150, 36, 5)}" fill="#fff"/>
      <path class="floaty sparkle f1" d="${star(50, 120, 7)}"/><path class="floaty sparkle f2" d="${star(250, 100, 5)}"/><path class="floaty sparkle f3" d="${star(246, 230, 8)}"/><path class="floaty sparkle f4" d="${star(56, 236, 5)}"/>`,
  };

  // per-look expression + pupil style (colours live in CSS, keyed on data-look)
  const LOOKS = {
    wealth: { pupil: 'dollar', smile: 0.85, blush: 0.4 },
    love: { pupil: 'heart', smile: 0.9, blush: 1, tilt: -6 },
    travel: { pupil: 'normal', smile: 0.75, wind: 1 },
    career: { pupil: 'normal', smile: 0.45, browL: 0.35, browR: -0.15, yaw: -0.25 },
    health: { pupil: 'normal', smile: 0.65, happyPulse: true },
    knowledge: { pupil: 'normal', smile: 0.3, browL: 0.25, browR: 0.25, pitch: 0.15 },
    luck: { pupil: 'star', smile: 0.85, winkPulse: true },
    network: { pupil: 'normal', smile: 0.6, tilt: 5 },
    change: { pupil: 'star', smile: 0.25, open: 0.25, wind: 0.6 },
    creativity: { pupil: 'normal', smile: 0.4, sing: true },
    legendary: { pupil: 'star', smile: 0.8, blush: 0.6, wind: 0.4 },
  };

  const WHISPERS = ['HEY… ARE YOU THERE?', 'I CAN SEE YOUR FUTURE', 'SWIPE, IF YOU DARE', "I'VE BEEN WAITING FOR YOU", 'COME CLOSER', "DON'T BE SHY", 'I KNOW WHAT YOU WANT TO ASK'];

  /* ---------------- build ---------------- */
  let root, svg, els = {}, onWhisper = () => {};

  function build(container) {
    root = container;
    root.innerHTML = `
<div class="call-tag"><i></i>LIVE · NOVA</div>
<svg class="holo-svg" viewBox="0 0 600 760" aria-hidden="true">
  <defs>
    <linearGradient id="gIris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="st-irisDk"/><stop offset=".55" class="st-iris"/><stop offset="1" class="st-irisLt"/></linearGradient>
    <linearGradient id="gEyeShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6ee" stop-opacity=".8"/><stop offset=".4" stop-color="#7cc6ee" stop-opacity="0"/></linearGradient>
    <linearGradient id="gHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="st-hairA"/><stop offset=".6" class="st-hairA"/><stop offset="1" class="st-hairB"/></linearGradient>
    <linearGradient id="gHairBack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="st-hairDk"/><stop offset="1" class="st-hairB" stop-opacity=".75"/></linearGradient>
    <linearGradient id="gSkin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff4ef"/><stop offset=".7" stop-color="#ffe9e2"/><stop offset="1" stop-color="#f7cfc8"/></linearGradient>
    <radialGradient id="gRim" cx="50%" cy="45%" r="50%"><stop offset=".55" class="st-rim" stop-opacity=".0"/><stop offset=".8" class="st-rim" stop-opacity=".16"/><stop offset="1" class="st-rim" stop-opacity="0"/></radialGradient>
    <linearGradient id="gSunset" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f9f002"/><stop offset=".5" stop-color="#ff6a3d"/><stop offset="1" stop-color="#ff2bd6"/></linearGradient>
    <clipPath id="cFace"><path id="faceClipPath" d="${facePath(0)}"/></clipPath>
    <clipPath id="cBangs"><path d="${BANGS}"/></clipPath>
    <clipPath id="cMouth"><path id="mouthClipPath"/></clipPath>
  </defs>
  <ellipse cx="300" cy="420" rx="280" ry="380" fill="url(#gRim)"/>

  <g id="hairBack">
    <path d="${HAIR_BACK}" fill="url(#gHairBack)"/>
    <path d="M190,330 C182,450 186,560 200,650 M410,330 C418,450 414,560 400,650 M220,520 L232,660 M380,520 L368,660" class="strand"/>
  </g>

  <g id="body">
    <path d="M270,470 L270,640 L330,640 L330,470Z" class="skinMid"/>
    <path id="neckShadow" class="skinShade"/>
    <path d="M150,800 C158,690 214,650 262,632 L338,632 C386,650 442,690 450,800Z" class="outfit"/>
    <path d="M150,800 C158,690 214,650 262,632 L300,632 L300,800Z" class="outfitLt"/>
    <path d="M262,632 L300,700 L338,632" class="trim"/>
    <path d="M190,700 L240,690 M410,700 L360,690" class="trim2"/>
    <rect x="262" y="600" width="76" height="18" rx="6" class="collar"/>
    <circle cx="300" cy="609" r="4" class="gem"/>
  </g>

  <g id="head">
    <g id="faceL">
      <path id="face" d="${facePath(0)}" fill="url(#gSkin)"/>
      <g clip-path="url(#cFace)">
        <path id="faceShade" class="skinShade" opacity=".5"/>
        <path id="bangShadow" d="${BANGS}" class="skinShade" opacity=".55"/>
      </g>
      <path id="faceLine" d="${facePath(0)}" class="outline"/>
    </g>
    <g id="feat">
      <g id="blush"><ellipse cx="236" cy="430" rx="24" ry="11"/><ellipse cx="364" cy="430" rx="24" ry="11"/>
        <path d="M222,428 l8,-8 M232,430 l8,-8 M242,432 l8,-8 M352,428 l8,-8 M362,430 l8,-8 M372,432 l8,-8" class="blushLines"/></g>
      ${eyeSvg('L')}${eyeSvg('R')}
      <g id="mouthG">
        <path id="mouth" class="mouth"/>
        <g clip-path="url(#cMouth)">
          <rect id="teeth" x="270" width="60" height="7" fill="#fff"/>
          <ellipse id="tongue" cx="300" rx="11" ry="7" fill="#ff7fb8"/>
        </g>
        <path id="lip" class="lipLine"/>
      </g>
    </g>
    <g id="nose"><path d="M303,428 L297,442 L306,443" class="noseLine"/><circle cx="305" cy="425" r="2" fill="#fff" opacity=".8"/></g>
    <g id="locks">
      <path id="lockL" d="${LOCK_L}" fill="url(#gHair)"/>
      <path id="lockR" d="${LOCK_R}" fill="url(#gHair)"/>
    </g>
    <g id="gear">
      <circle cx="190" cy="372" r="22" class="earpiece"/><circle cx="190" cy="372" r="9" class="led"/>
      <circle cx="410" cy="372" r="22" class="earpiece"/><circle cx="410" cy="372" r="9" class="led"/>
      <path d="M410,394 Q404,450 348,478" class="mic"/><circle cx="346" cy="479" r="5" class="gem"/>
    </g>
    <g id="hairFront">
      <path d="${BANGS}" fill="url(#gHair)"/>
      <g clip-path="url(#cBangs)">
        <path id="hairShade" d="M300,110 C380,130 430,200 432,300 L440,450 L360,450 C380,380 390,250 300,110Z" class="hairDk" opacity=".45"/>
        <path d="M206,232 Q236,196 268,204 L260,216 L282,200 Q300,194 318,198 L312,212 L336,198 Q368,200 394,232 Q300,208 206,232Z" class="shine"/>
        <path d="M250,160 C240,230 236,290 244,334 M300,150 C298,220 298,260 302,298 M350,160 C356,230 360,300 362,336 M210,240 C206,320 206,380 204,436 M390,240 C394,320 396,380 398,440" class="strand dk"/>
      </g>
      <path d="${BANGS}" class="hairLine"/>
      <g class="clip"><path d="M368,232 l26,-14 l6,12 l-26,14Z"/><path d="M372,246 l26,-14" stroke="#fff" stroke-width="2" opacity=".8"/></g>
    </g>
    <g id="brows"><path id="browL" d="M216,322 Q246,306 280,318" class="brow"/><path id="browR" d="M384,322 Q354,306 320,318" class="brow"/></g>
    <g id="acc"><g transform="${ACC_T}">${Object.entries(ACC).map(([k, v]) => `<g class="acc acc-${k}">${v}</g>`).join('')}
      <g class="hum"><text class="floaty note f1" x="220" y="120">♪</text><text class="floaty note f3" x="244" y="160">♫</text></g></g>
    </g>
  </g>

  <g id="hand" opacity="0">
    <path d="M-38,10 L-34,140 L34,140 L38,10Z" class="outfit"/><path d="M-38,10 L38,10" class="trim"/>
    <path d="M-28,4 C-34,-30 -32,-58 -24,-70 L24,-70 C32,-58 32,-30 26,4Z" class="skinBase"/>
    ${[[-19, 34], [-6, 42], [7, 40], [20, 32]].map(([x, l]) => `<rect x="${x - 6}" y="${-70 - l}" width="12" height="${l + 8}" rx="6" class="skinBase"/>`).join('')}
    <path d="M-26,-30 C-44,-40 -54,-58 -46,-64 C-38,-68 -30,-54 -22,-48Z" class="skinBase"/>
    <path d="M8,4 C22,-20 26,-50 24,-70 L28,-60 C32,-30 30,-10 24,4Z" class="skinShade" opacity=".5"/>
  </g>
</svg>
<div class="lag-band"></div>`;
    svg = root.querySelector('svg');
    ['head', 'body', 'hairBack', 'faceL', 'feat', 'nose', 'locks', 'lockL', 'lockR', 'hairFront', 'brows', 'gear', 'acc', 'hand',
      'face', 'faceLine', 'faceClipPath', 'faceShade', 'bangShadow', 'neckShadow', 'hairShade',
      'eyeL', 'eyeR', 'irisL', 'irisR', 'pupL', 'pupR', 'happyL', 'happyR', 'browL', 'browR',
      'mouth', 'mouthClipPath', 'lip', 'teeth', 'tongue', 'mouthG', 'blush'].forEach((id) => { els[id] = svg.querySelector('#' + id); });
    root.dataset.pupil = 'normal';
  }

  /* ---------------- state ---------------- */
  const BASE = { lx: 0, ly: 0, openL: 1, openR: 1, happy: 0, pup: 1, browL: 0, browR: 0, smile: 0.3, open: 0, wide: 0, blush: 0.25,
    tilt: 0, yaw: 0, pitch: 0, hx: 0, hy: 0, glow: 0, wind: 0 };
  const cur = { ...BASE }, tgt = { ...BASE };
  let mode = 'dream', look = null, talking = false, voiceLvl = -1, talkPulse = 0, sayUntil = 0, nod = 0;
  let blinkT = -1, nextBlink = 1800, tiltX = 0, tiltY = 0, tiltTX = 0, tiltTY = 0;
  let beh = null, behT = 0, behDur = 0, behSub = 0, nextWhisper = 3000, scanP = 0;
  let sacX = 0, sacY = 0, nextSac = 600, lagYaw = 0, lagTilt = 0, waveT = -1;
  let lastWrite = {};

  function setT(o) { Object.assign(tgt, o); }
  function resetExpr() { setT({ ...BASE }); }

  /* idle "dreaming" behaviours: she lives her own life, as if waiting on a call */
  const BEHAVIOURS = {
    lookAround: { w: 3, dur: [3000, 5500], update(dt) {
      behSub -= dt;
      if (behSub <= 0) { behSub = rand(700, 1600); const lx = rand(-1, 1), ly = rand(-0.6, 0.5); setT({ lx, ly, yaw: lx * 0.55, pitch: ly * 0.4, tilt: rand(-4, 4), pup: rand(0.9, 1.25) }); }
    } },
    sway: { w: 2, dur: [4000, 6000], start() { root.classList.add('humming'); setT({ openL: 0.5, openR: 0.5, smile: 0.75, lx: 0, ly: 0.2 }); }, end() { root.classList.remove('humming'); },
      update() { const s = Math.sin(behT * 0.0024); tgt.tilt = s * 8; tgt.yaw = s * 0.2; tgt.hx = s * 5; tgt.open = 0.12 + 0.1 * Math.max(0, Math.sin(behT * 0.006)); } },
    wink: { w: 1.2, dur: [1700, 2100], start() { setT({ lx: 0, ly: 0, yaw: 0, smile: 0.9, tilt: -6, blush: 0.5 }); onWhisper(pick(['I SEE YOU', 'HI THERE', 'PSST… OVER HERE'])); },
      update() { tgt.openR = behT > 250 && behT < 800 ? 0 : 1; } },
    giggle: { w: 1.2, dur: [1500, 2000], start() { setT({ happy: 1, smile: 1, open: 0.4, blush: 0.9, lx: 0, ly: 0, yaw: rand(-0.2, 0.2), tilt: rand(-5, 5) }); },
      update() { tgt.hy = Math.abs(Math.sin(behT * 0.018)) * -5; } },
    yawn: { w: 0.8, dur: [2400, 2800], start() { setT({ tilt: 7, pitch: -0.35, ly: -0.4 }); },
      update() { const k = behT / behDur; const y = k < 0.75 ? Math.sin(Math.min(1, k / 0.6) * Math.PI / 2) : 0; setT({ open: y, wide: -0.4 * y, smile: -0.2 * y, openL: 1 - y * 0.95, openR: 1 - y * 0.95, browL: 0.4 * y, browR: 0.4 * y }); } },
    curious: { w: 1.2, dur: [2200, 3000], start() { const side = Math.random() < 0.5 ? -1 : 1; setT({ tilt: side * 11, yaw: side * -0.2, browL: 0.6, browR: -0.1, pup: 1.6, lx: 0, ly: 0, smile: 0.2 }); onWhisper(pick(['COME CLOSER', 'WHO ARE YOU?', "DON'T BE SHY"])); } },
    peek: { w: 1, dur: [2400, 3200], start() { root.classList.add('peek'); setT({ lx: 0, ly: 0, yaw: 0, pitch: 0.1, smile: 0.6, pup: 1.35 }); onWhisper(pick(['HEY… ARE YOU THERE?', 'SWIPE, IF YOU DARE', "I'VE BEEN WAITING FOR YOU"])); }, end() { root.classList.remove('peek'); } },
    wave: { w: 0.9, dur: [2000, 2300], start() { waveT = 0; setT({ lx: 0, ly: 0, yaw: 0.1, smile: 0.95, happy: 0.6, tilt: -5 }); onWhisper(pick(['HELLO? CAN YOU HEAR ME?', 'HI! OVER HERE!'])); } },
    sleepy: { w: 0.8, dur: [3800, 4600], update() {
      const k = behT / behDur;
      if (k < 0.75) { const s = Math.min(1, k / 0.5); setT({ openL: 1 - 0.88 * s, openR: 1 - 0.88 * s, tilt: 9 * s, pitch: 0.35 * s, ly: 0.4, smile: 0.1 }); }
      else if (tgt.pup !== 2) { setT({ openL: 1.15, openR: 1.15, pup: 2, tilt: 0, pitch: -0.1, browL: 0.7, browR: 0.7, open: 0.3, ly: 0, lx: 0 }); nod = -1; onWhisper('OH! HELLO…'); }
    }, end() { setT({ openL: 1, openR: 1, browL: 0, browR: 0, open: 0, pup: 1 }); } },
    glance: { w: 1, dur: [1800, 2600], start() { const side = Math.random() < 0.5 ? -1 : 1; setT({ lx: side, ly: 0.1, yaw: side * 0.15, smile: 0.35 }); },
      update() { if (behT > behDur * 0.55) setT({ lx: 0, ly: 0, yaw: 0, smile: 0.6 }); } },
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

  // mouth: s = smile (-1..1), o = open (0..1), w = width bias (-1 "oo" .. 1 "ee")
  function mouthGeom(s, o, w) {
    const hw = 14 + s * 5 + w * 6 - o * 3;
    const yC = MOUTH_Y - s * 4;
    const up = MOUTH_Y + s * 5 - o * 2;
    const low = up + 2 + o * 26 + Math.max(0, s) * 3;
    const d = `M${f1(300 - hw)},${f1(yC)} Q300,${f1(up)} ${f1(300 + hw)},${f1(yC)} Q300,${f1(low)} ${f1(300 - hw)},${f1(yC)}Z`;
    const lip = `M${f1(300 - hw - 2)},${f1(yC - 1)} Q300,${f1(up)} ${f1(300 + hw + 2)},${f1(yC - 1)}`;
    return { d, lip, up, low, hw };
  }

  function update(dt, t) {
    if (!svg) return;
    dt = Math.min(dt, 60);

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
      if (L.sing && !talking) { tgt.open = 0.25 + 0.2 * Math.sin(t * 0.004); tgt.tilt = Math.sin(t * 0.0021) * 6; }
    } else if (mode === 'scan') {
      setT({ pup: 1 + scanP * 0.9 });
      tgt.pitch = 0.35 + Math.sin(t * 0.003) * 0.04; // reading your finger, little nods
    }

    // talking: visemes from a few out-of-phase oscillators; word boundaries add a pop and a small nod
    const speakingNow = talking || t < sayUntil;
    talkPulse = Math.max(0, talkPulse - dt * 0.006);
    let talkOpen = 0, talkWide = 0;
    if (speakingNow) {
      talkOpen = voiceLvl >= 0 // real audio level from a voice clip, else synthetic visemes
        ? Math.min(0.75, voiceLvl * 0.8)
        : 0.1 + 0.42 * Math.abs(Math.sin(t * 0.019 + Math.sin(t * 0.0053) * 2)) + talkPulse * 0.35;
      talkWide = Math.sin(t * 0.011 + 1.3) * 0.6;
    }
    nod = ease(nod, 0, dt, 260);

    // ease everything
    const gazeTau = 90;
    for (const k of ['lx', 'ly']) cur[k] = ease(cur[k], tgt[k], dt, gazeTau);
    for (const k of ['openL', 'openR']) cur[k] = ease(cur[k], tgt[k], dt, 60);
    for (const k of ['happy', 'pup', 'browL', 'browR', 'smile', 'open', 'wide', 'blush', 'glow', 'wind', 'hx', 'hy']) cur[k] = ease(cur[k], tgt[k], dt, 170);
    for (const k of ['tilt', 'yaw', 'pitch']) cur[k] = ease(cur[k], tgt[k], dt, 320);
    tiltX = ease(tiltX, tiltTX, dt, 160); tiltY = ease(tiltY, tiltTY, dt, 160);

    // saccades: tiny eye jumps so the gaze never looks frozen
    if ((nextSac -= dt) <= 0) { nextSac = rand(400, 1800); sacX = rand(-0.18, 0.18); sacY = rand(-0.12, 0.12); }

    // blinking (lashes sweep down; sometimes a double blink)
    let blink = 0;
    if (blinkT >= 0) {
      blinkT += dt;
      blink = Math.sin(Math.PI * Math.min(1, blinkT / 200));
      if (blinkT >= 200) { blinkT = -1; nextBlink = Math.random() < 0.2 ? 160 : rand(2200, 5500); }
    } else if ((nextBlink -= dt) <= 0) blinkT = 0;

    // breathing + idle micro motion
    const breath = Math.sin(t * 0.0017);
    const microYaw = Math.sin(t * 0.00041) * 0.05 + Math.sin(t * 0.00113 + 2) * 0.03;
    const microPitch = Math.sin(t * 0.00057 + 1) * 0.04;

    // final head pose: her own turn + the phone tilt (eye contact handled by the pupils)
    const Y = clamp(cur.yaw + microYaw + tiltX * 0.75);
    const Pt = clamp(cur.pitch + microPitch + tiltY * 0.55 + nod * 0.25);
    const roll = cur.tilt + tiltX * 2.5;

    // hair lags behind head moves, then swings back
    lagYaw = ease(lagYaw, Y, dt, 260); lagTilt = ease(lagTilt, roll, dt, 300);
    const swing = (Y - lagYaw) * 26 + (roll - lagTilt) * 0.9;
    const windSk = cur.wind * (6 + Math.sin(t * 0.004) * 3);

    const KX = 30, KY = 18;
    const off = (d) => `translate(${f1(Y * KX * d + cur.hx)} ${f1(Pt * KY * d + cur.hy + breath * 1.6)})`;
    write(els.head, 'transform', `rotate(${f1(roll)} 300 560)`);
    write(els.body, 'transform', `translate(${f1(Y * -6)} ${f1(breath * 2.2)}) scale(1 ${(1 + breath * 0.006).toFixed(4)})`);
    write(els.hairBack, 'transform', `${off(-0.6)} skewX(${f1(-windSk - swing * 0.3)})`);
    write(els.faceL, 'transform', off(0));
    write(els.feat, 'transform', off(0.5));
    write(els.nose, 'transform', off(0.85));
    write(els.gear, 'transform', off(0.25));
    write(els.locks, 'transform', off(0.55));
    write(els.lockL, 'transform', `rotate(${f1(swing - windSk * 0.6)} 205 300)`);
    write(els.lockR, 'transform', `rotate(${f1(swing - windSk * 0.6)} 395 300)`);
    write(els.hairFront, 'transform', `${off(0.7)} skewX(${f1(-windSk * 0.4)})`);
    write(els.brows, 'transform', off(0.55));
    write(els.acc, 'transform', off(0.75));

    // face contour + cel shading follow the turn
    const fp = facePath(Y);
    write(els.face, 'd', fp); write(els.faceLine, 'd', fp); write(els.faceClipPath, 'd', fp);
    const sx = Y * 22 + 8;
    write(els.faceShade, 'd', `M${f1(300 + Y * 22 + sx * 0.3)},530 C${f1(342 + sx)},508 ${f1(376 + sx)},456 ${f1(386 + sx)},404 C${f1(396 + sx)},344 ${f1(392 + sx)},262 ${f1(364 + sx)},196 L470,196 L470,540Z`);
    write(els.bangShadow, 'transform', `translate(${f1(Y * KX * 0.7 + Y * 10)} ${f1(14 + Pt * KY * 0.7)})`);
    write(els.hairShade, 'transform', `translate(${f1(Y * 26)} 0)`);
    const cx = 300 + Y * 22;
    write(els.neckShadow, 'd', `M270,${f1(486 + Pt * 6)} Q${f1(cx)},${f1(560 + Pt * 10)} 330,${f1(486 + Pt * 6)} L330,530 Q${f1(cx)},${f1(590 + Pt * 10)} 270,530Z`);

    // eyes: far eye narrows on a turn; gaze = where she looks + saccades − phone tilt (keeps eye contact)
    const gx = (cur.lx + sacX) * 11 - tiltX * 8, gy = (cur.ly + sacY) * 8 - tiltY * 5;
    for (const s of ['L', 'R']) {
      const ecx = EYE_X[s];
      const far = s === 'L' ? Math.max(0, -Y) : Math.max(0, Y);
      const near = s === 'L' ? Math.max(0, Y) : Math.max(0, -Y);
      const sxE = 1 - far * 0.28 + near * 0.06;
      const open = Math.max(0.06, Math.min(1.15, (s === 'L' ? cur.openL : cur.openR) * (1 - blink)) * (1 - cur.happy));
      write(els['eye' + s], 'transform', `translate(${ecx} ${EYE_Y + 26}) scale(${sxE.toFixed(3)} ${open.toFixed(3)}) translate(${-ecx} ${-(EYE_Y + 26)})`);
      write(els['iris' + s], 'transform', `translate(${f1(gx)} ${f1(gy)})`);
      const pcx = ecx + (s === 'L' ? 2 : -2);
      write(els['pup' + s], 'transform', `translate(${pcx} ${EYE_Y + 4}) scale(${cur.pup.toFixed(3)}) translate(${-pcx} ${-(EYE_Y + 4)})`);
      write(els['happy' + s], 'opacity', cur.happy.toFixed(2));
      write(els['happy' + s], 'transform', `translate(${ecx} ${EYE_Y}) scale(${sxE.toFixed(3)} 1) translate(${-ecx} ${-EYE_Y})`);
    }
    write(els.browL, 'transform', `translate(0 ${f1(-cur.browL * 9)})`);
    write(els.browR, 'transform', `translate(0 ${f1(-cur.browR * 9)})`);
    write(els.blush, 'opacity', Math.min(1, cur.blush).toFixed(2));

    // mouth with teeth + tongue
    const mo = mouthGeom(cur.smile, Math.max(cur.open, talkOpen), clamp(cur.wide + talkWide));
    write(els.mouth, 'd', mo.d); write(els.mouthClipPath, 'd', mo.d); write(els.lip, 'd', mo.lip);
    write(els.teeth, 'y', f1(mo.up - 4));
    write(els.tongue, 'cy', f1(mo.low - 2));
    write(els.mouthG, 'transform', `translate(${f1(Y * 6)} 0) scale(${(1 - Math.abs(Y) * 0.12).toFixed(3)} 1)`);

    // waving hand (greeting)
    if (waveT >= 0) {
      waveT += dt;
      const k = waveT / 1900;
      const inOut = k < 0.15 ? k / 0.15 : k > 0.85 ? Math.max(0, (1 - k) / 0.15) : 1;
      const e = 1 - Math.pow(1 - inOut, 3);
      const ang = Math.sin(waveT * 0.013) * 16 - 8;
      write(els.hand, 'transform', `translate(468 ${f1(830 - e * 170)}) rotate(${f1(ang)})`);
      write(els.hand, 'opacity', e.toFixed(2));
      if (k >= 1) { waveT = -1; write(els.hand, 'opacity', '0'); }
    }

    const g = cur.glow.toFixed(2);
    if (lastWrite.glow !== g) { lastWrite.glow = g; root.style.setProperty('--glow', g); }
  }

  /* ---------------- effects ---------------- */
  // a short "video call lag" glitch, used on transitions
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
      if (m === 'awake') setT({ smile: 0.55, pup: 1.1, tilt: -3 });
      if (m === 'scan') setT({ ly: 0.95, lx: 0, browL: -0.35, browR: -0.35, openL: 0.85, openR: 0.85, smile: 0.1, pitch: 0.35 });
      if (m === 'absorb') setT({ openL: 1.15, openR: 1.15, pup: 0.6, browL: 0.6, browR: 0.6, open: 0.3, wide: -0.6, smile: 0, pitch: -0.15 });
      if (m === 'trance') setT({ openL: 0.06, openR: 0.06, smile: 0.35, wind: 0.35, tilt: 0, pitch: -0.1 });
      if (m === 'dream') nextWhisper = 2500;
    },
    get mode() { return mode; },
    get look() { return look; },
    get whisperHook() { return onWhisper; },
    get root() { return root; },
    // woken up: eyes pop open, then a little wave hello
    startle() {
      cur.pup = 0.45; cur.openL = cur.openR = 1.2;
      setT({ browL: 0.6, browR: 0.6, open: 0.3, wide: -0.5 });
      setTimeout(() => setT({ browL: 0.15, browR: 0.15, open: 0, wide: 0, smile: 0.85, happy: 0.5 }), 450);
      setTimeout(() => setT({ happy: 0, smile: 0.55, browL: 0, browR: 0 }), 1900);
      nod = -1; waveT = 0;
      blinkT = -1; nextBlink = 1500;
    },
    // where she looks: screen point, or null to look at the viewer (the head follows a little)
    lookAtScreen(x, y) {
      if (x == null) { setT({ lx: 0, ly: 0, yaw: 0, pitch: mode === 'scan' ? tgt.pitch : 0 }); return; }
      const c = this.faceCenter();
      tgt.lx = clamp((x - c.x) / (window.innerWidth * 0.45));
      tgt.ly = clamp((y - c.y) / (window.innerHeight * 0.35));
      tgt.yaw = tgt.lx * 0.35; tgt.pitch = tgt.ly * 0.3;
    },
    setTilt(x, y) { tiltTX = x; tiltTY = y; },
    setScanProgress(p) { scanP = p; },
    setGlow(v) { tgt.glow = v; },
    talk(on) { talking = on; if (!on) voiceLvl = -1; },
    voiceLevel(v) { voiceLvl = talking ? v : -1; },
    wordPulse() { talkPulse = 1; if (Math.random() < 0.3) nod = 0.5; },
    say(ms) { sayUntil = performance.now() + ms; }, // silent lip-sync for whispers
    // transformation for a prediction (null = back to her default self)
    setLook(id) {
      look = id && LOOKS[id] ? id : null;
      root.dataset.look = look || '';
      root.dataset.pupil = look ? LOOKS[look].pupil : 'normal';
      resetExpr();
      if (look) {
        const L = LOOKS[look];
        setT({ smile: L.smile ?? 0.4, blush: L.blush ?? 0.25, wind: L.wind || 0, open: L.open || 0, browL: L.browL || 0, browR: L.browR || 0,
          tilt: L.tilt || 0, yaw: L.yaw || 0, pitch: L.pitch || 0, glow: 0.6 });
      }
      glitch();
    },
    faceCenter() {
      const r = root.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * (EYE_Y / 760) };
    },
  };
})();
