# Nova Stage 1 — Mind + Senses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Nova's random 3–6 s idle loop with a mind that is quiet by default and reacts to what the player does:
taps on her face, shakes, phone poses, leaving the app, voice and camera. Every reaction is voiced.

**Architecture:**

- **`story.js`** — all words and reactions, as data.
- **`mind.js`** — the director. Pure logic, with the clock, randomness and output injected so node can test it. It
  decides what she does and tells an *actor*.
- **`senses.js`** — pure detectors plus DOM wiring that turns sensors and taps into events.
- **`nova.js`** — only acts. Its `BEH` random behaviours and whispers are removed. It gains acting methods and
  `regionAt`.
- **`app.js`** — connects senses → mind → actor (Nova + the line display + Audio).

**Tech Stack:**

- Plain ES modules, no build step. Node 22 `node:test` for unit tests. Global Playwright + Chromium for e2e.
- Voice: kokoro-js (fp32) + ffmpeg + `tools/visemes.py`.

**Spec:** `docs/superpowers/specs/2026-12-03-nova-mind-design.md`. This plan covers §15 stage 1. Stages 2–4 get their
own plans.

## Global Constraints

- No build step, no new runtime dependencies. Cache-bust with `?v=` on every changed module (README).
- Pure modules (`story.js`, `mind.js`, the detector half of `senses.js`) must not import `three` or touch
  `window`/`document` at import time, so `node --test` can import them.
- **Pacing (spec §7):**
  - one vocal line at a time;
  - ≥ 12 000 ms between *unprompted* lines;
  - small talk at most every 45 000–90 000 ms;
  - a story only after ≥ 60 000 ms without input, and ≥ 180 000 ms since the last story;
  - wordless body language every 15 000–40 000 ms;
  - **no feeling without a cause.**
- **Tap spam:** 6+ taps in 2 000 ms → pout, turn away, and taps ignored for 8 000 ms.
- **Hair pat:** 4+ taps on hair, each < 250 ms, within 3 000 ms.
- **States:**
  - sensor reactions run only in `dream` and `idle`;
  - in the busy states (`scanning`, `decrypting`, `trance`, `result`) there is no speech; the only reaction is a
    `dizzy` feel on a shake during `result`.
- **Media:** mic and camera are active only in `dream`/`idle`. Mic input is ignored while her voice plays.
- **Voice:**
  - kokoro-js `dtype: 'fp32'`, voice `af_heart`, speed = line speed (default 0.95) / 1.12;
  - ffmpeg `asetrate=26880,aresample=24000,highpass=f=90,lowpass=f=11000,equalizer=f=3000:t=q:w=1.2:g=-1.5,equalizer=f=250:t=q:w=1:g=1.5`,
    then leading/trailing silence trimmed (`silenceremove=start_periods=1:start_threshold=-50dB,areverse` twice);
  - mp3 at 64k.
- Lines with no clip (or muted / locked audio) still show their text with silent lips (`Nova.say`), and must always
  report done.
- Commit trailer:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`,
  `Claude-Session: https://claude.ai/code/session_01EK6JLYsiSEHJ3NjhnP4ahq`.

## Review Focus

1. **Callbacks that never fire.** The actor's `say` done-callback may never fire (clip fails, tab hidden, iOS
   suspends). The mind must release the speech lock after a 15 000 ms safety timeout. Test in Task 2.
2. **Missing motion permission.** On iOS without the permission, or on desktop with no `DeviceMotionEvent`, senses must
   start without throwing and emit nothing. Test in Task 3.
3. **Tapping her while dreaming.** This must not wake the app or start a scan, while the scanner pad still scans and a
   swipe elsewhere still wakes. Test in Task 6.
4. **Events while she speaks.** A reaction during a line must not overlap speech, but its feel/act still happens. Test
   in Task 2.
5. **Sensor noise during the ritual.** Shake, taps and media during scan/trance must not speak or break the flow. The
   full flow still reaches the result. Test in Task 6.

---

## File map

| File | Responsibility |
|---|---|
| `story.js` (new) | Stage-1 content: small talk, stories, reactions per event with escalation levels |
| `mind.js` (new) | `createMind` director: pacing, cooldowns, escalation, mood → base face, speech lock |
| `senses.js` (new) | Pure detectors (`createShake`, `poseOf`, `createPose`, `createTaps`, `createVoiceMeter`, `createCamDetector`) + `startSenses` DOM wiring + `enableMedia` |
| `debug.js` (new) | `?debug=1` overlay: mind state, sensor values, buttons that emit events |
| `nova.js` | Remove `BEH`/`WHISPERS`/`tryWhisper`/`onWhisper`; add feels and acting methods, `regionAt` |
| `nova/face.js` | Faces `dizzy`, `listen`, `calm`; sign `swirl` |
| `audio.js` | `whisper` → `line(text, onEnd, {soft})`; `crackle()`; `context()` |
| `app.js` | Line display (generalised whisper), mind/senses wiring, tap-on-Nova routing, scan counting |
| `style.css` | Line visible in awake idle too (hint hides while she speaks) |
| `tools/voice/` (new) | `lines.mjs` (texts → lines list), `render.mjs` (kokoro → mp3), `README.md` |
| `tests/unit/*.test.mjs`, `tests/e2e/*.cjs` (new) | node:test units; Playwright e2e (route-from-disk harness) |

---

### Task 1: Test harness + content model (`story.js`)

**Files:**
- Create: `story.js`
- Create: `tests/unit/story.test.mjs`
- Create: `tests/e2e/harness.cjs`
- Create: `package.json` (only `{"private":true,"type":"commonjs","scripts":{"test":"node --test tests/unit/","e2e":"node tests/e2e/run.cjs"}}`; no dependencies)

**Interfaces:**
- Produces, in `story.js`:
  - `export const SMALL_TALK: Array<{ text, say?, feel?, sign?, when?: 'dream'|'idle'|'evening'|'night'|'morning'|'day' }>`
  - `export const STORIES: Array<{ id, steps: Array<{ text, say?, feel?, sign? }> }>`
  - `export const REACTIONS: Record<EventKey, Array<Array<Reaction>>>`: escalation level → variants.
  - `Reaction = { text?, say?, feel?, ms?, sign?, act?: ActName, actData? }`.
  - `EventKey` is one of: `tap:hair|forehead|cheek|nose|eyes|mouth|ear|body`, `pat`, `spam`, `longPress`,
    `shake:light`, `shake:hard`, `pose:faceDown`, `pose:flat`, `pose:upsideDown`, `pickedUp`, `returned`, `loud`,
    `speaking`, `dark`, `wave`, `rescan`.
  - `export function allTexts(): Array<{ text, say }>`: every voiced text, de-duplicated.
- Produces, in `tests/e2e/harness.cjs`:
  - `open(query = '', opts = {}) → { page, context, browser, lines: Array<{text, on, off}>, errors }`.
  - It routes `http://nova.test/**` to the repo on disk, uses the iPhone 13 device, swiftshader GL flags and
    `--autoplay-policy=no-user-gesture-required`, and records line show/hide via a `window.__lines` hook (see Task 5).

- [ ] **Step 1: Write `tests/unit/story.test.mjs`.**
  - `every reaction key has ≥1 level and every level ≥1 variant`.
  - `every text is ≤ 90 chars and has no time-of-day gating except SMALL_TALK.when`.
  - `allTexts() has no duplicates by normalised text` (`norm = t.toLowerCase().replace(/[^a-z0-9]/g,'')`, same as
    `audio.js`).
  - `every act is in ACTS`, where `ACTS = ['glance','tilt','wave','turnAway','blink','lookUp','closeEyes','crackle','leanIn','coverEars']`.
- [ ] **Step 2: Run `node --test tests/unit/`.** Expected: FAIL (module not found).
- [ ] **Step 3: Write `story.js`.**
  - Write all `EventKey`s with the reactions from spec §6, using these feels: `smile`, `shy`, `pout`, `dizzy`, `angry`
    (re-added to FEEL), `surprised`, `giggle`, `listen`, `calm`, `excited`.
  - Escalation:
    - level 0 is playful;
    - level 1 is mildly annoyed;
    - level 2 for `tap:*` / `shake:hard` / `spam` is annoyed, a short line or none.
  - Content:
    - ~12 small talk lines, including the 7 existing whisper texts reused verbatim (their clips exist) and 3–4
      cosmetic time-of-day lines;
    - 4 light stories of 2–4 steps ("futures I've seen"; no tragedy in stage 1).
  - `pose:faceDown` text: "…it's dark in here."
  - `returned`: "You left." / "Oh, you're back."
  - `rescan`: "You again?" (teasing).
  - `tap:ear`: `{ act:'crackle' }` with no text.
- [ ] **Step 4: Write `tests/e2e/harness.cjs`.** Base it on the existing scratchpad `t3d.js` route/launch code.
- [ ] **Step 5: Run `node --test tests/unit/`.** Expected: PASS.
- [ ] **Step 6: Commit.** Message: "Stage 1: story content model + test harness".

### Task 2: The mind (`mind.js`)

**Files:**
- Create: `mind.js`
- Create: `tests/unit/mind.test.mjs`

**Interfaces:**
- Consumes: `story.js` exports.
- Produces: `createMind({ actor, story, now, rand }) → Mind`.
  - `actor`:
    - `say(text, say, onDone) → void`;
    - `feel(name, ms)`;
    - `sign(kind)`;
    - `base(face, amt)`;
    - `act(name, data)`.
  - `Mind`:
    - `event(ev)`, where `ev = { type: EventKey | 'input' | 'left', ... }`. `'input'` marks player activity without a
      reaction (resets stillness).
    - `setMode('dream'|'idle'|'busy'|'result')`.
    - `tick(dt)`.
    - `state` (read-only snapshot: `{ mode, speaking, mood:{affection,annoyance,energy}, lastSpoke, lastInput, nextTalk, nextStory, nextBody, tapsIgnoredUntil, cooldowns }`).

**Behaviour to pin, with values from Global Constraints:**

- **Speech lock.**
  - `say` is called only when not `speaking`.
  - The lock is released on `onDone`, or after 15 000 ms.
  - An unprompted line needs `now - lastSpoke ≥ 12000`.
- **Reactions.**
  - `level = min(countSameKeyInLast20s, levels.length - 1)`.
  - Pick a variant with `rand`, never the same variant twice in a row for a key.
  - Per-key cooldown 1 500 ms; a repeat within it is ignored entirely.
  - If speaking, perform `feel`/`sign`/`act` but drop the `text`.
- **Taps.** `tap:*` / `pat` / `longPress` are ignored while `now < tapsIgnoredUntil`. `spam` sets
  `tapsIgnoredUntil = now + 8000`.
- **Mood.**
  - Deltas:
    - `pat` and `wave`: +0.15 affection;
    - `spam`: +0.4 annoyance;
    - `shake:hard`: +0.3 annoyance;
    - `tap:forehead`: +0.1 annoyance;
    - `speaking`: +0.05 affection.
  - Each value decays to its baseline (affection 0.3, annoyance 0, energy 0.5) exponentially with τ = 60 000 ms.
  - Base face on change: annoyance > 0.5 → `('pout', 0.35)`; affection > 0.6 → `('smile', 0.9)`; else
    `('smile', mode==='dream' ? 0.55 : 0.85)`.
  - Call `actor.base` only when the result changes.
- **Idle timers** (only in `dream`/`idle`, and only when not speaking):
  - body: `act(pick(['glance','tilt']))` every `rand(15000, 40000)`;
  - small talk: when due (`rand(45000, 90000)` after the last line) and the 12 s gap holds, filtered by `when`
    (`dream`/`idle` mode; time-of-day from an injected `hour()` defaulting to `new Date().getHours()`);
  - story: when `now - lastInput ≥ 60000` and `now - lastStory ≥ 180000` (lastStory starts at -∞). Steps play
    sequentially via `onDone`, and any `input` aborts the remaining steps.
- **Busy states.** In `busy`/`result` every sensor event is ignored, except `shake:*` in `result` →
  `actor.feel('dizzy', 1800)` only.

- [ ] **Step 1: Write `tests/unit/mind.test.mjs`.**
  - Use a fake clock (`let t=0; now=()=>t`), a seeded `rand`, and a recording actor that calls `onDone` after a set
    delay or never.
  - Tests:
    - `silent for 40 s of idle ticks except body acts` (no `say`, no `feel`);
    - `small talk never closer than 45 s and never two lines overlap` (simulate 10 min);
    - `story only after 60 s without input; input aborts it`;
    - `speech lock released after 15 s if onDone never fires`;
    - `reaction while speaking performs feel but not say`;
    - `escalation: three tap:forehead within 20 s use levels 0,1,2`;
    - `spam ignores taps for 8 s`;
    - `busy mode ignores tap and speaking; result + shake → dizzy feel only`;
    - `mood: three spams → base pout; decays back to smile after ~3 min`.
- [ ] **Step 2: Run `node --test tests/unit/mind.test.mjs`.** Expected: FAIL.
- [ ] **Step 3: Implement `mind.js` as specified.**
- [ ] **Step 4: Run `node --test tests/unit/`.** Expected: all PASS.
- [ ] **Step 5: Commit.** Message: "Stage 1: mind director with pacing, escalation and mood".

### Task 3: Senses (`senses.js`)

**Files:**
- Create: `senses.js`
- Create: `tests/unit/senses.test.mjs`

**Interfaces:**
- Produces, pure (no DOM at import):
  - `createShake({ light = 12, hard = 25, gap = 600 }).feed(ax, ay, az, t) → null|'light'|'hard'`. Input is
    acceleration without gravity in m/s²; the result is debounced by `gap` ms; returns the strongest level within the
    debounce window once.
  - `poseOf(beta, gamma) → 'flat'|'faceDown'|'upsideDown'|'upright'`:
    - flat: `|beta|<20 && |gamma|<20`;
    - faceDown: `|beta|>160 && |gamma|<25`;
    - upsideDown: `beta < -60 && beta > -120`.
  - `createPose({ hold: { flat: 6000, faceDown: 5000, upsideDown: 1500 } }).feed(beta, gamma, t) → Array<EventKey>`.
    It emits `pose:<name>` once a pose has been held for its time, and `pickedUp` when going from a held
    `flat`/`faceDown` to `upright`.
  - `createTaps()`:
    - `.down(id, x, y, t, region) → []`;
    - `.up(id, t) → Array<{type, region?}>`: `tap:<region>`, `pat`, `spam`, `longPress` (≥ 700 ms, moved < 12 px);
    - `.move(id, x, y)`.
    - A `pat` replaces its 4th tap event; `spam` replaces its 6th.
  - `createVoiceMeter({ loud = 0.3, voice = 0.04, need = 3000, window = 5000 }).feed(rms, t, herVoiceOn) → null|'loud'|'speaking'`.
    Ignores frames while `herVoiceOn`. Each event has a 4 000 ms cooldown.
  - `createCamDetector({ dark = 0.06, darkMs = 4000, waveMs = 1500 }).feed(lumMean, motionCx|null, motionEnergy, t) → null|'dark'|'wave'`.
    `wave` = the motion centroid crosses 0.5 at least 3 times within `waveMs` with energy > 0.02.
  - `frameStats(prevGray, gray, w, h) → { lum, cx, energy }`.
- Produces, DOM:
  - `startSenses({ emit, regionAt, getMode }) → { enableMotion(): Promise<bool>, enableMedia(): Promise<{mic:bool,cam:bool}>, setHerVoice(on), values }`.
  - `emit(ev)` takes the mind's event shape. `values` holds live numbers for the debug overlay.
  - **Motion:** `devicemotion` uses `e.acceleration` if non-null; otherwise `accelerationIncludingGravity` minus a
    low-pass gravity estimate (α = 0.8). `deviceorientation` drives poses.
  - **Visibility:** `visibilitychange` emits `left`, and `returned` `{ ms }` when hidden for ≥ 10 000 ms.
  - **Media:** a 64×48 canvas sampled every 100 ms from a hidden `<video playsinline muted>` (front camera); mic RMS
    through an `AnalyserNode` on `Audio.context()`, not connected to the destination. Mic and camera are paused
    (`track.enabled=false`, sampling stopped) when `getMode()` is not `dream`/`idle`.
  - **Taps** are not attached here. `app.js` feeds `createTaps` from its pointer handlers (Task 6).

- [ ] **Step 1: Write `tests/unit/senses.test.mjs`.**
  - `shake: 8 m/s² → null, 15 → light, 30 → hard, two peaks 200 ms apart → one event`.
  - `poseOf table` (0,0 → flat; 175,5 → faceDown; -90,0 → upsideDown; 60,10 → upright).
  - `pose: flat held 5.9 s → nothing, 6 s → pose:flat once; then upright → pickedUp`.
  - `taps: 4 quick hair taps → tap,tap,tap,pat; 6 taps in 2 s → … spam; 800 ms hold → longPress; 300 ms hair tap
    doesn't count toward pat`.
  - `voice meter: 3 s at 0.06 → speaking; herVoiceOn frames ignored; 0.5 → loud; cooldown 4 s`.
  - `cam: lum 0.03 for 4 s → dark; centroid 0.3/0.7 alternating over 1.2 s → wave`.
  - `frameStats on synthetic frames` (black frame → lum 0; a bright block that moved → cx on its side).
  - `startSenses exists and importing senses.js touches no DOM` (dynamic import in node).
- [ ] **Step 2: Run `node --test tests/unit/senses.test.mjs`.** Expected: FAIL.
- [ ] **Step 3: Implement the detectors and `startSenses`.** In `enableMotion`, call
  `DeviceMotionEvent.requestPermission` when it exists; any rejection or missing API → `false`, no throw.
- [ ] **Step 4: Run `node --test tests/unit/`.** Expected: PASS.
- [ ] **Step 5: Commit.** Message: "Stage 1: senses — motion, pose, taps, voice and camera detectors".

### Task 4: Nova acts (nova.js, face.js)

**Files:**
- Modify: `nova.js`. Remove `BEH`, `nextBehaviour`, `WHISPERS`, `tryWhisper`, `whisperOK`, `lastWhisper`,
  `onWhisper`, `dreamSince`, the dream branch in `update`, and `init`'s `opts.onWhisper`.
- Modify: `nova/face.js`.

**Interfaces:**
- Produces, `Nova` additions (consumed by Task 5's actor):
  - `setBase(face, amt)`.
  - `act(name, data)` for the `ACTS` list:
    - `glance`: random side look 1.3 s, as the old `BEH.glance`;
    - `tilt`: head roll ±0.08–0.16 for 3 s;
    - `wave`: raise the right arm and wave 3× over 1.6 s. **Fallback:** if arm posing looks wrong, two nods (builder's
      call, spec §15);
    - `turnAway`: yaw 0.45 + look aside for `data.ms` (default 3000);
    - `blink`;
    - `lookUp`: eyes and pitch up while the phone is flat, until `act('lookUp', {off:true})`;
    - `closeEyes`: eyes closed for `data.ms`;
    - `leanIn`: zoom 0.2 + lean for 2.5 s;
    - `coverEars`: shock face + pitch down, 1.2 s;
    - `crackle`: a `glitch()` call.
  - `regionAt(x, y) → 'hair'|'forehead'|'cheek'|'nose'|'eyes'|'mouth'|'ear'|'body'|null`. Project these head-space
    points (x right, y up, z forward, metres; same frame as `styled.head`) and pick the nearest within 0.45× the
    projected head width:
    - hair: (0, .16, .02), (±.07, .13, .02);
    - forehead: (0, .105, .088);
    - eyes: (±.033, .06, .08);
    - nose: (0, .035, .09);
    - cheek: (±.045, .02, .07);
    - mouth: (0, 0, .085);
    - ear: (±.09, .06, 0).

    Below the chin, inside the canvas, is `body`. Return `null` before the model loads or outside the canvas.
  - FEEL additions:
    - `dizzy`: face `dizzy`, body `{ sway: 1, roll: 0.1 }`, sign `swirl`;
    - `angry`: face `angry`, body `{ pitch: 0.05 }`, sign `vein`;
    - `listen`: face `listen`, body `{ lean: 0.5, roll: 0.08 }`;
    - `calm`: face `calm`.
  - FACES additions:
    - `dizzy: { BRW_Sorrow: .5, EYE_Spread: .3, MTH_Small: .5, MTH_O: .2 }`;
    - `angry: { BRW_Angry: 1, EYE_Angry: .6, MTH_Angry: .75 }`;
    - `listen: { BRW_Surprised: .25, EYE_Fun: .15, MTH_Small: .25 }`;
    - `calm: { EYE_Close: .85, BRW_Fun: .2, MTH_Fun: .4 }`.
  - SIGNS addition: `swirl`, a spiral texture drawn in code; `n:1`, size .05, above her head, `wobble: true`,
    life 1800.
- `Nova.init(container)` takes no options now.

- [ ] **Step 1: Write a probe `tests/e2e/acts.cjs` using the harness.**
  - Dynamic-import the same `nova.js?v=` URL, then call each `act`, the new feels and `regionAt` on the projected face
    centre.
  - Assert:
    - no page errors;
    - `regionAt(faceCenter()) ∈ {nose, eyes, mouth}`;
    - `regionAt(0,0) === null`.
  - Save screenshots to `tests/e2e/out/acts-*.png`.
- [ ] **Step 2: Run `node tests/e2e/acts.cjs`.** Expected: FAIL (`act` is not a function).
- [ ] **Step 3: Implement.** Remove the BEH system and add the methods above.
- [ ] **Step 4: Run `node tests/e2e/acts.cjs`.** Expected: PASS. Then look at the `wave` and `dizzy` screenshots; if
  the arm looks broken, switch `wave` to the nod fallback.
- [ ] **Step 5: Commit.** Message: "Stage 1: Nova acts on command; random idle behaviours removed".

### Task 5: Audio + line display + actor

**Files:**
- Modify: `audio.js`. `whisper(text,onEnd)` → `line(text, onEnd, { soft = false } = {}) → bool`; it plays only when the
  context is running and nothing else is speaking. Add:
  - `crackle()`: 0.25 s band-passed noise burst at 0.06 on `sfxBus`;
  - `context()` → `ensure()`;
  - a `speaking` getter.
- Modify: `app.js`. Rename the whisper system to a line system:
  - `showLine(text, say, onDone)`: shown in both dream and idle;
  - reading-time and `Nova.say` fallback as now;
  - the `onDone` guarantee: always call it once.
  - Record `window.__lines.push({text, on, off})` for e2e.
- Modify: `style.css`. Rename `.whisper` → `.line` and `whispering` → `speaking-line`; the line is visible whenever
  `#app.speaking-line`, and the hint hides then (in idle too).
- Modify: `index.html`. Rename `id="whisper"` → `id="line"` and `class="line"`.

**Interfaces:**
- Produces, in `app.js`: `const actor = { say: showLine, feel: Nova.feel, sign: (k) => Nova.act('sign', k), base: Nova.setBase, act: (n, d) => n === 'crackle' ? (Audio.crackle(), Nova.glitch()) : Nova.act(n, d) }`.
  - `Nova.act('sign', k)` forwards to the face rig's `emote` (add this case in Task 4's `act` if missing).

- [ ] **Step 1: Extend the harness-based test `tests/e2e/lines.cjs`.**
  - Wake.
  - Call `window.__actor.say('I see you', null, cb)` twice in a row.
  - Assert:
    - the second call is refused by the mind lock (tested via `__mind`) or queued, never overlapping;
    - `__lines` intervals don't overlap;
    - muted (`Audio.setMuted(true)`) → the text still shows and `onDone` fires within 2 400 ms.
- [ ] **Step 2: Run `node tests/e2e/lines.cjs`.** Expected: FAIL.
- [ ] **Step 3: Implement.** Expose `window.__actor` and `window.__mind` only when `?debug=1` or `?test=1`.
- [ ] **Step 4: Run `node tests/e2e/lines.cjs`.** Expected: PASS.
- [ ] **Step 5: Commit.** Message: "Stage 1: one line system for all of Nova's speech".

### Task 6: Wiring — senses → mind → actor, taps on Nova, scan count

**Files:**
- Modify: `app.js`.
- Create: `tests/e2e/stage1.cjs`.

**Interfaces:**
- Consumes:
  - `createMind` (Task 2);
  - `startSenses`, `createTaps` (Task 3);
  - `Nova.regionAt`/`act`/`setBase` (Task 4);
  - `actor` (Task 5).

**Wiring:**

- **Boot:** `const mind = createMind({ actor, story, now: () => performance.now(), rand: Math.random })`;
  `mind.tick(dt)` runs in `frame()`.
- **App state → `mind.setMode`:**
  - `dreaming` → `'dream'`;
  - `idle` (awake) → `'idle'`;
  - `scanning`, `decrypting`, `trance` → `'busy'`;
  - `result` → `'result'`.
- **Senses:**
  - `startSenses({ emit: mind.event, regionAt: Nova.regionAt, getMode: () => mind.state.mode })`;
  - `enableMotion()` is called inside the first wake gesture (with `requestTilt`).
  - `enableMedia()` is **not** called in stage 1, except from the debug overlay.
- **Pointers:**
  - Capture-phase `pointerdown` on window: if `Nova.regionAt(x, y)` is non-null and the target is not `#pad`/a button,
    it's a tap on her. Feed `createTaps`; do **not** start a swipe-wake; do **not** wake. Emit the results on `up`.
  - Any other pointer/key input → `mind.event({type:'input'})`.
- **Scans:** `completeScan` counts scans per visit; from the 2nd on, emit `rescan` after `goHome` returns to idle.
- **Old code removed:**
  - `Nova.init(novaEl, { onWhisper })` → `Nova.init(novaEl)`;
  - `wake()` keeps `endLine()` + `Audio.stopVoice()`.

- [ ] **Step 1: Write `tests/e2e/stage1.cjs`.**
  - Tap on her hair 4× quickly while dreaming → a `pat` line appears, and `#app` is still `.dreaming`.
  - Swipe on empty space → wakes.
  - `window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 30, y: 0, z: 0 }, interval: 16 }))`
    → a shake reaction line or a dizzy/angry feel (assert `__mind.state.lastEvent === 'shake:hard'`).
  - Stub `document.hidden` and dispatch `visibilitychange` (hidden, real `waitForTimeout(10500)`, then visible) →
    a "back" line.
  - Idle 70 s untouched → at most 1 line in `__lines`, no overlaps.
  - Full ritual (pad hold 3.2 s) with taps on Nova and a shake during the trance → reaches `result`; no line during
    `trance`; no page errors.
- [ ] **Step 2: Run `node tests/e2e/stage1.cjs`.** Expected: FAIL.
- [ ] **Step 3: Implement the wiring.**
- [ ] **Step 4: Run `node tests/e2e/stage1.cjs && node --test tests/unit/`.** Expected: PASS.
- [ ] **Step 5: Commit.** Message: "Stage 1: senses drive Nova's mind; tap her face, shake, poses, leaving".

### Task 7: Debug overlay

**Files:**
- Create: `debug.js`.
- Modify: `app.js` (`if (params.get('debug') === '1') import('./debug.js?v=…').then((m) => m.startDebug({ mind, senses }))`).

**Interfaces:**
- Produces: `startDebug({ mind, senses }) → void`.
  - A fixed, semi-transparent panel, top-left, 11 px mono, pointer-events on, collapsible.
  - It shows `mind.state` and `senses.values`, refreshed every 250 ms.
  - Buttons:
    - one per `EventKey` (calls `mind.event`);
    - "enable motion";
    - "enable mic+cam".

- [ ] **Step 1: In `tests/e2e/debug.cjs`, open `?debug=1`.**
  - Click the `shake:hard` button.
  - Assert the panel text shows `annoyance` > 0.
  - Assert `?debug` is absent → no panel element.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement `debug.js`.**
- [ ] **Step 4: Run it.** Expected: PASS.
- [ ] **Step 5: Commit.** Message: "Stage 1: ?debug=1 overlay".

### Task 8: Voice for stage-1 lines

**Files:**
- Create: `tools/voice/lines.mjs`.
- Create: `tools/voice/render.mjs`.
- Create: `tools/voice/README.md`.
- Modify: `voice/lines.json`, `voice/visemes.json`, plus new `voice/*.mp3`.
- Modify: `audio.js` (bump the `lines.json`/`visemes.json` `?v=`).

**Interfaces:**
- `node tools/voice/lines.mjs > /tmp/new-lines.json`:
  - imports `story.js`;
  - merges `allTexts()` with the fixed texts (greeting, "Voice online.", trance lines, prediction readouts from
    `app.js` `PREDICTIONS`/`LEGENDARY` as `${title}. ${text}`);
  - outputs `{ id: { say, key, speed } }` for texts **not yet in `voice/lines.json`**;
  - `id = 'n-' + slug(text).slice(0, 48)`.
- `KOKORO_DIR=<dir with node_modules/kokoro-js and models/> node tools/voice/render.mjs <lines.json> voice/`:
  - renders the wav (fp32, `af_heart`, speed/1.12);
  - runs ffmpeg with the exact Global Constraints chain to `voice/<id>.mp3` at 64k;
  - merges the keys into `voice/lines.json`.
  - Then run `python3 tools/visemes.py voice`.
- README: where to get the model (`onnx-community/Kokoro-82M-v1.0-ONNX`, the `model.onnx` fp32), and the commands.
- The model directory for this session is `/tmp/claude-0/-home-user/32888b0c-292c-531f-ad8f-8acb58b465df/scratchpad/tts`.

- [ ] **Step 1: Unit test `tests/unit/voice-lines.test.mjs`.**
  - `every allTexts() text is either in voice/lines.json or in lines.mjs output`;
  - `ids are unique and match /^[a-z0-9-]+$/`.
- [ ] **Step 2: Run it.** Expected: FAIL (`lines.mjs` is missing).
- [ ] **Step 3: Implement the scripts.** Render all the new lines and regenerate visemes.
- [ ] **Step 4: Run `node --test tests/unit/`.**
  - Also add a check to the test: `every text in story.js has a clip in voice/lines.json and voice/<id>.mp3 exists`.
  - Expected: PASS.
  - Listen-check 3 random new clips with `ffprobe` (duration > 0.4 s) and compare their loudness to an existing clip
    (`ffmpeg -af ebur128`, within ±3 LU).
- [ ] **Step 5: Commit.** Message: "Stage 1: voice clips for Nova's reactions, small talk and stories".

### Task 9: Ship stage 1

**Files:**
- Modify: `README.md`. Describe the new behaviour, the `?debug=1` switch, `npm test` / `npm run e2e`, and
  `tools/voice`.
- Modify: cache-bust `?v=` in `index.html`, `app.js` (nova/mind/senses/story/debug imports), and `nova.js`
  (face/style).

- [ ] **Step 1: Run `node --test tests/unit/ && node tests/e2e/stage1.cjs && node tests/e2e/lines.cjs && node tests/e2e/acts.cjs`.**
  Expected: all PASS, with no page errors beyond the SwiftShader GL performance warnings.
- [ ] **Step 2: Bump versions** (sed commands as in the README, with the new imports added).
- [ ] **Step 3: Commit and push** to `hologram-girl`. Wait for the Pages run on that SHA to finish with `success`.
- [ ] **Step 4: Report to the user.** Say what changed and how to try it: the reactions list and `?debug=1`.
