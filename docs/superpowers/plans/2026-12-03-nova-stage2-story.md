# Nova Stage 2 — Story Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ten interactions unlock Mia's ten memories. Each memory changes the home background and is remembered across
visits. Hints, an in-character camera/mic permission prompt and touch alternatives make every reachable memory
findable.

**Architecture:**
- Content stays data in `story.js`: `MEMORIES`, `GREETINGS`, `PERMISSION`, memory-tinted `STORIES`.
- New pure modules:
  - `progress.js`: persistence and tier rules;
  - `layers.js`: the 10 background painters.
- `mind.js` gains:
  - an unlock table, with alternative routes chosen by sensor availability;
  - an uninterruptible memory sequence, memories queued while busy, hints and the permission ask.
- `senses.js` gains:
  - stroke gestures on her (`rub`, `stroke`) and `coverEyes`;
  - a real media lifecycle;
  - `available()`.
- `app.js` wires progress, layers, discovery effects, greetings and the ask button.

**Tech Stack:** plain ES modules, no build; canvas 2D; three-vrm material factors; `node --test`; Playwright e2e
harness (`tests/e2e/harness.cjs`); Kokoro voice pipeline in `tools/voice/`.

**Spec:** `docs/superpowers/specs/2026-12-03-nova-mind-design.md` (§5, §6, §7, §9, §13, §14; stage 2 of §15).
Stage 1 plan and code are the baseline (`mind.js`, `senses.js`, `story.js`, `debug.js`).

## Global Constraints

- **No horror.** Sad and bittersweet. No gore, no jump scares.
- **First minutes:** the tragedy is not visible in the first minutes. Memory 1 is gentle.
- **Time of day:** never gates or hints anything (small talk only). **Nothing requires coming back on another day.**
- **The oracle flow always works:** scan → prediction at any moment. Memories found during
  scanning/decrypting/trance/result are counted at once but spoken only back in `idle`/`dream`.
- **Speech:** one line at a time; ≥12 s between unprompted lines.
- **Feelings:** only from a reaction, a scripted beat or mood. Never random.
- **Unlock order:**
  - memory 1 `window` always first, and only after the first wake gesture of the visit;
  - light memories (`kai`, `blackout`, `dark`, `voice`, `wave`, `name`) only after `window`;
  - heavy memories (`room7`, `chair`, `ceiling`) only with `found.length >= 4`.
- **Discovery sequence:** glitch → `shock` feel → layer fades in over **2000 ms** → memory lines → soft chime.
- **Layers:**
  - subtle: each painter's alpha ≤ **0.25**;
  - drawn only on the `home` scene, in found order.
- **Hair rim colour:** drifts warmer with `found.length / 10`. From `(0.05, 0.35, 0.6)` at 0 to `(0.6, 0.38, 0.5)`
  at 10.
- **Touch alternatives:** active only when their sensor is unavailable (ruling: not granted or not working counts as
  unavailable).
  - `blackout` (motion) ← 2 `rub` within 10 s;
  - `dark` (camera) ← `coverEyes` (hold on her eyes ≥ 4000 ms);
  - `wave` (camera) ← `stroke`.
  - `voice` (mic), `room7` and `ceiling` (motion) have no alternative. Unreachable ones are left for the ending
    (stage 3).
- **Persistence:**
  - `localStorage` key `neon-oracle-mind`, value `{ found: [], visits, ended, lastVisit, seenBleed: [], media }`;
  - every access in try/catch;
  - `?reset=1` clears it.
- **Voice:** every new voiced text gets an af_heart clip through `tools/voice/` (render.mjs + `tools/visemes.py`).
  `allTexts()` must cover every new text.
- **Cache busting:** `?v=` on every import, including new modules (`progress.js`, `layers.js`).
- **Music beep:** the optional hospital-monitor beep in the music (§9) is **not** done in this stage. Builder's call,
  deferred.

## Review Focus

1. **Memory during the ritual.** A pat or `returned` while `busy`/`result` must save the memory at once and speak it
   only after `goHome`, never over the prediction. Test in Task 4.
2. **Interrupting a memory.** Taps or shakes during a memory's lines must not cancel or overlap it. Feel/act still
   happen. Test in Task 4.
3. **Storage unavailable or corrupt.** Private mode throws, or the JSON is garbage. The app must start as a first visit
   and not throw. Test in Task 2.
4. **Hint for an unreachable route.** Without a camera, a hint must never ask you to wave or cover the camera. It uses
   the alt hint or skips the memory. Test in Task 4.
5. **Returning visitor.** On reload, found layers show immediately without the discovery sequence, no memory is
   re-spoken, and `window` is not re-unlocked. Test in Task 6.

---

### Task 1: Story content

**Files:**
- Modify: `story.js`
- Test: `tests/unit/story.test.mjs`

**Interfaces:**
- Produces:
  - `MEMORIES: Array<{ id, tier: 'first'|'light'|'heavy', lines: Unit[], hints: [Unit, Unit], altHints?: [Unit, Unit] }>`.
    Exactly these 10 ids in this order: `window, kai, blackout, dark, voice, wave, room7, name, chair, ceiling`.
    Tiers per Global Constraints. `altHints` only on `blackout`, `dark`, `wave`.
  - `GREETINGS: { first: Unit, returning: Unit, returningFound: Unit }`.
    - `first.text` is exactly the existing greeting `HI, I'M NOVA. PUT YOUR FINGER ON THE GLASS, AND I'LL TELL YOU YOUR FUTURE.`
      Its `say` is the current Audio.speak string, so the existing clip is reused.
  - `PERMISSION: { ask: Unit, no: Unit }`.
  - `STORIES` entries may carry `need: number` (minimum `found.length`).
  - New `REACTIONS` keys: `rub`, `stroke`, `coverEyes`. Each has 2 levels, in tone with `shake:light` / `wave` /
    `tap:eyes`.
  - `allTexts()` also walks `MEMORIES` (lines, hints, altHints), `GREETINGS` and `PERMISSION`.

Memory lines, 1–3 units each. Base them on the spec §6 sample lines, each with a `feel`:
- `window`: `sad`/`calm`.
- `kai`: `shy` → `sad`.
- `blackout`: `shock`.
- `dark`: `sad`.
- `voice`: `listen`.
- `wave`: `sad`.
- `room7`: `sad`.
- `name`: `thinking` → `calm`. Its last line is `I WAS MIA.`
- `chair`: `sad`.
- `ceiling`: `calm`.

Hints are about an action and never about time. Use the spec's 5 sample hints for `window`, `blackout`, `wave`,
`voice` and `dark`. Write the rest in the same voice. Add 4 tinted stories with `need` 2, 4, 6 and 8 (2–3 lines each,
bittersweet, about futures she saw that echo her own: a brother, a waiting room, a window, a blackout).

- [ ] **Step 1: Write failing tests** in `tests/unit/story.test.mjs`:
  - `MEMORIES has the 10 ids in order with tiers` — check the ids array and
    `tiers === ['first','light','light','light','light','light','heavy','light','heavy','heavy']`.
  - `every memory has 1–3 lines with feels and exactly 2 hints` — for each memory, `lines.length` is between 1 and 3
    and every line has `text` and `feel`; `hints.length === 2`.
  - `altHints exactly on blackout, dark, wave` — check the set of ids that have `altHints`.
  - `hints never mention time of day` — no hint text matches
    `/MORNING|EVENING|NIGHT|TONIGHT|TOMORROW|TODAY|HOUR|O'CLOCK/`.
  - `name memory ends with I WAS MIA.`
  - `tinted stories carry need 2,4,6,8` — `STORIES.filter(s => s.need).map(s => s.need)` deep-equals `[2,4,6,8]`.
  - `first greeting is the existing line`.
  - `allTexts covers memories, greetings, permission` — includes every memory line, hint and altHint text,
    `PERMISSION.ask.text` and `GREETINGS.returningFound.text`.
  - `REACTIONS has rub, stroke, coverEyes`.
- [ ] **Step 2:** Run `node --test tests/unit/story.test.mjs`.
  Expected: the new tests FAIL with `MEMORIES` undefined.
- [ ] **Step 3: Add the content to `story.js`.**
- [ ] **Step 4:** Run `npm test`.
  Expected: story tests pass. `voice-lines.test.mjs` "has a clip" tests FAIL for the new texts; Task 7 fixes that.
  Record this as expected in the ledger.
- [ ] **Step 5: Commit** `story: Mia's memories, hints, greetings, permission lines, tinted stories`.

### Task 2: Progress (persistence and tier rules)

**Files:**
- Create: `progress.js`
- Test: `tests/unit/progress.test.mjs`

**Interfaces:**
- Consumes: `MEMORIES` (Task 1), passed in for the tiers.
- Produces:
  `createProgress({ memories, storage = globalThis.localStorage, now = Date.now, key = 'neon-oracle-mind' })`, which
  returns:
  - `found: string[]` (a copy, in found order);
  - `visits`, `ended`, `media` (`null | 'granted' | 'declined'`);
  - `has(id)`;
  - `canUnlock(id)`: tier rule plus not already found;
  - `add(id)`: returns true if newly added, then saves;
  - `setMedia(v)`;
  - `reset()`;
  - `startVisit()`: `visits++`, `lastVisit = now()`, saves; returns `visits`.

- [ ] **Step 1: Write failing tests** using a Map-backed fake storage:
  - `fresh storage: nothing found, visits 0`.
  - `window first: canUnlock('kai') false until window found`.
  - `heavy needs 4: room7 locked with 3 found, open with 4`.
  - `add saves and a new progress on the same storage sees it`: after `add('window')`, a fresh `createProgress` on the
    same storage gives `found` deep-equal to `['window']`.
  - `add twice returns false the second time`.
  - `startVisit increments and stamps lastVisit`.
  - `reset clears storage`.
  - `throwing storage: works in memory, never throws`: every storage method throws, yet `add` and `startVisit`
    succeed.
  - `corrupt JSON: treated as fresh`.
  - `unknown ids in storage are dropped`.
- [ ] **Step 2:** Run `node --test tests/unit/progress.test.mjs`.
  Expected: FAIL (module not found).
- [ ] **Step 3: Implement `progress.js`.**
- [ ] **Step 4:** Run `npm test`.
  Expected: progress tests PASS. Only the known voice failures from Task 1 remain.
- [ ] **Step 5: Commit** `progress: persisted memories with tier rules`.

### Task 3: Senses — strokes on her, cover-eyes, media lifecycle, availability

**Files:**
- Modify: `senses.js`
- Test: `tests/unit/senses.test.mjs`

**Interfaces:**
- Consumes: the stage 1 `createTaps` and `startSenses`.
- Produces:
  - **`createTaps` events on her:**
    - `up()` of a *moved* pointer returns:
      - `[{ type: 'rub' }]` for a fast back-and-forth stroke: ≥3 horizontal direction reversals, each leg ≥ 15 px, and
        mean speed ≥ 0.8 px/ms;
      - `[{ type: 'stroke' }]` for a slow side-to-side stroke: ≥2 reversals, legs ≥ 30 px, mean speed < 0.8 px/ms;
      - `[{ type: 'input' }]` for any other moved stroke. This fixes the stage 1 minor "a swipe on her does nothing".
    - `move()` must therefore record `(x, t)` samples.
    - An unmoved hold with `region === 'eyes'` and duration ≥ 4000 ms returns `[{ type: 'coverEyes', region: 'eyes' }]`
      instead of `longPress`.
  - **`startSenses({ …, getUserMedia })`:** injectable `getUserMedia` (defaults to `navigator.mediaDevices` when
    present). The return value adds:
    - `available(): { motion: boolean, cam: boolean, mic: boolean }`. `motion` is true once a devicemotion event with
      data has arrived; `cam` and `mic` are true while their tracks are live.
    - `stopMedia()`.
  - **`enableMedia` lifecycle:**
    - it sets nothing before the `mediaDevices` check, and a failed or denied call can be retried;
    - the sampler interval is created once;
    - on leaving live modes (dream/idle) the tracks are **stopped** (`track.stop()`) and media is released;
    - on re-entering a live mode they are re-acquired once with the same constraints;
    - only previously granted kinds are re-acquired.

- [ ] **Step 1: Write failing tests:**
  - `fast back-and-forth on her is a rub`: down at (100,300); moves alternating ±40 px every 30 ms, 4 legs; then up.
  - `slow side-to-side is a stroke`: the same path with legs every 150 ms.
  - `a plain swipe across her is input`.
  - `holding on her eyes 4 s is coverEyes; on her cheek it is longPress`.
  - `enableMedia without mediaDevices returns false/false and can retry later`: first with
    `getUserMedia: undefined`, then with a fake that resolves.
  - `tracks stop outside live modes and come back`: fake streams record `stop()`; flip `getMode` from `'idle'` to
    `'busy'` and drive the sampler via an exported `__sample()` or injected `setInterval`. Assert `stop` was called and
    `available().cam === false`. Back to `'idle'`: `getUserMedia` is called again and `cam === true`.
  - `available().motion false until a motion event with data`.
- [ ] **Step 2:** Run `node --test tests/unit/senses.test.mjs`.
  Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Inject `setInterval` (default global) for the sampler test, the same way `now` is
  injected.
- [ ] **Step 4:** Run `npm test`.
  Expected: senses tests PASS.
- [ ] **Step 5: Commit** `senses: rub/stroke/coverEyes gestures, stoppable media, availability`.

### Task 4: Mind — memories, alternatives, hints, permission ask

**Files:**
- Modify: `mind.js`
- Test: `tests/unit/mind-story.test.mjs` (new; reuse the `world()` helper by moving it to `tests/unit/world.mjs` and
  importing it from both mind test files)

**Interfaces:**
- Consumes: `progress` (Task 2), `story.MEMORIES`/`PERMISSION`/`STORIES.need` (Task 1), and
  `available()` (Task 3) as `avail`.
- Produces:
  - `createMind({ actor, story, now, rand, hour, progress, avail = () => ({ motion: true, cam: true, mic: true }) })`.
    `progress` is optional; without it there are no memories, so the stage 1 tests stay valid.
  - **Actor additions:**
    - `discover(id)`: glitch, layer fade-in and warmth;
    - `chime()`;
    - `ask()`: shows the permission button.
  - **Mind additions:**
    - `mind.unlock(id)` forces an unlock (debug);
    - `state.found`, `state.focus` (`'quiet'|'story'|'memory'|'hint'`).
  - **Events:**
    - `{ type: 'greeted' }` (first wake gesture; arms memory 1);
    - `{ type: 'rescan', n }` (completed scans this visit);
    - `{ type: 'media', ok: boolean }` (result of the ask);
    - `rub`, `stroke`, `coverEyes`.

**Unlock table** (in `mind.js`):

| id | trigger |
|---|---|
| `window` | in tick: `greeted`, live mode, `t - lastInput >= 40000` |
| `kai` | `pat` |
| `blackout` | 3× `shake:hard` within 10000 ms; alt (`!avail().motion`): 2× `rub` within 10000 ms |
| `dark` | `dark`; alt (`!avail().cam`): `coverEyes` |
| `voice` | `speaking` |
| `wave` | `wave`; alt (`!avail().cam`): `stroke` |
| `room7` | `pose:faceDown` |
| `name` | `rescan` with `n >= 3` |
| `chair` | `returned` |
| `ceiling` | `pose:flat` |

**Rules:**
- **Unlock order:** an unlock only happens if `progress.canUnlock(id)`. On unlock:
  - `progress.add(id)` runs at once, in any mode (`returned` and `rescan` are processed in `busy`/`result` for this
    purpose only);
  - the memory is queued.
- **Memory sequence:** when the queue has an item in a live mode and she is not speaking:
  - `actor.feel('shock', 1200)`, then `actor.discover(id)`;
  - after 2000 ms the lines play like a story (`STORY_STEP_GAP` between them);
  - then `actor.chime()`.
- **The memory sequence cannot be interrupted:** input does not cancel it. While it runs, reactions perform feel, sign
  and act but never words.
- **The triggering event's reaction:** on the event that unlocks a memory, its normal reaction is skipped (the memory is
  the reaction).
- **Permission ask:** after the `window` sequence ends, if `progress.media === null` and `avail().cam === false` and
  `avail().mic === false`:
  - `perform(PERMISSION.ask)` and `actor.ask()`;
  - a `media` event with `ok: false` → `perform(PERMISSION.no)` and `progress.setMedia('declined')`;
  - `ok: true` → `setMedia('granted')`.
- **Hints:**
  - **When:** one hint at most every 120000 ms, only in live modes, only when not speaking, with GAP respected. A hint
    comes 25000 ms after a memory sequence ends, or when nothing was found for 120000 ms (counted from `greeted` or the
    last memory).
  - **Which memory:** a random unfound memory with `canUnlock` true and a reachable route. The main route is reachable
    if it needs no sensor or `avail()[sensor]` is true. Otherwise the alt route is used (alt hints); with no alt the
    memory is skipped.
  - **Repeats:** hints do not repeat a line until both lines of that memory are used.
- **Stories:** a story is eligible only if `(s.need || 0) <= found.length`.

- [ ] **Step 1: Write failing tests** in `tests/unit/mind-story.test.mjs`:
  - `window unlocks after 40 s quiet, only after greeted`: 60 s without `greeted` gives nothing. Then `greeted` and
    41 s of `run` → `progress.found === ['window']`, `discover('window')` is logged, the memory lines are said in
    order, and `chime` comes after the last line.
  - `pat before window gives the reaction, no memory`.
  - `pat after window unlocks kai and skips the pat reaction`.
  - `heavy locked below 4 found`: `returned` with `['window','kai']` found does nothing.
  - `memory found during result is saved now, spoken after back to idle`: Review Focus 1.
  - `taps during a memory do not cancel or speak`: Review Focus 2.
  - `blackout via 3 hard shakes; via rubs only when motion unavailable`: with `avail` motion true, rubs never unlock.
  - `hint picks only reachable routes`: `avail` cam=false, mic=false; found `window..kai`; force hints for 20 min; no
    hint text from `voice.hints` or the main `wave.hints`/`dark.hints`; at least one altHint said. Review Focus 4.
  - `permission ask after window when media unknown; media false → no line`.
  - `stories with need wait for enough memories`.
  - `rescan n=3 unlocks name`.
  - `no progress: behaves as stage 1` (the existing suite still passes untouched).
- [ ] **Step 2:** Run `node --test tests/unit/mind-story.test.mjs`.
  Expected: FAIL.
- [ ] **Step 3: Implement in `mind.js`.**
- [ ] **Step 4:** Run `npm test`.
  Expected: all mind tests PASS (stage 1 and stage 2).
- [ ] **Step 5: Commit** `mind: memories, alternative routes, hints, permission ask`.

### Task 5: Background layers, warmth, chime

**Files:**
- Create: `layers.js`
- Modify: `nova.js` (+`nova/style.js` return value), `audio.js`
- Test: `tests/unit/layers.test.mjs`

**Interfaces:**
- Produces:
  - `createLayers()` returns `{ set(ids: string[]), add(id, t), ids: string[], draw(ctx, W, H, t) }`.
    - `set` shows layers immediately (returning visitor).
    - `add` fades in over 2000 ms starting at `t`.
    - `draw` restores `globalAlpha = 1`, `globalCompositeOperation = 'source-over'` and `shadowBlur = 0` on exit.
  - `LAYER_IDS` = the 10 memory ids.
  - `Nova.setWarmth(k: 0..1)` lerps the hair `parametricRimColorFactor` between the Global Constraints values.
    `styleNova` returns `hairMats`.
  - `Audio.chime()`: soft two-note bell, sine 880 Hz + 1320 Hz, 0.6 s, low volume. Uses `tone()`; silent when muted.

**Painters** (all slow and low alpha; art is the builder's call within §6):
- `window`: frame with mullions;
- `kai`: a drifting hand-drawn star;
- `blackout`: a skyline whose windows black out briefly every ~8 s;
- `dark`: swaying thin cables from the top;
- `voice`: a scrolling ECG line;
- `wave`: a hand print on glass;
- `room7`: a soft green monitor glow;
- `name`: a flickering `HALCYON` tag that glitches to `MIA`;
- `chair`: an empty chair silhouette;
- `ceiling`: ceiling light strips in perspective.

- [ ] **Step 1: Write failing tests** with a recording fake ctx (proxy that logs property sets and method calls):
  - `each layer draws without throwing and never sets globalAlpha above 0.25`: `set(LAYER_IDS)` and draw at
    t = 0, 5000 and 60000.
  - `add fades in: alpha 0 at start, full at 2000 ms`: compare the max `globalAlpha` set during a draw at t and at
    t+1000 (between) and at t+2000.
  - `draw restores ctx state`.
  - `unknown id ignored`.
- [ ] **Step 2:** Run `node --test tests/unit/layers.test.mjs`.
  Expected: FAIL.
- [ ] **Step 3: Implement `layers.js`, `Nova.setWarmth`, `Audio.chime`.**
- [ ] **Step 4:** Run `npm test`.
  Expected: layers tests PASS.
- [ ] **Step 5: Commit** `layers: ten memory backgrounds; warmer rim; chime`.

### Task 6: App wiring, ask button, debug, e2e

**Files:**
- Modify: `app.js`, `index.html`, `style.css`, `debug.js`
- Test: `tests/e2e/stage2.cjs` (new)

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `?reset=1` clears progress (then removes the param from the URL with `history.replaceState`).
  - `window.__progress` and `window.__layers` exposed with `?test=1`/`?debug=1`.
  - The `#ask` button.

**Wiring:**
- **Progress:** created at startup, then `startVisit()`. `layers.set(progress.found)` and
  `Nova.setWarmth(found.length / 10)` run immediately.
- **Layers on screen:** `frame()` calls `layers.draw(ctx, W, H, t)` right after `scene.draw` only when the current scene
  key is `'home'`. Track it in `setScene`.
- **Actor:**
  - `discover(id)`: add class `glitch` on `#app` for 600 ms (reuse the existing glitch CSS), `layers.add(id, now)`,
    `Nova.setWarmth`, `buzz([20, 40, 20])`;
  - `chime()`: `Audio.chime()`;
  - `ask()`: shows `#ask`.
- **Greeting:** `greet()` speaks `GREETINGS.first.say`, or `GREETINGS.returningFound.say` (visits > 1 and found > 0),
  or `GREETINGS.returning.say` (visits > 1, none found). Then `mind.event({ type: 'greeted' })`.
- **Motion and media permission:**
  - `senses.enableMotion()` also runs on the very first pointerup/keydown of the visit. This fixes the stage 1 minor:
    the app starts awake.
  - If `progress.media === 'granted'`, `senses.enableMedia()` runs in that first gesture too.
- **Scans:** after `goHome` with `scans >= 2`, emit `{ type: 'rescan', n: scans }` (replaces the bare `rescan`).
- **`#ask` button:**
  - markup: a theme button in `index.html` with text `LET HER SEE · HEAR` and a small `×`;
  - CSS: above the scanner, hidden by default;
  - tap → `senses.enableMedia()` → `mind.event({ type: 'media', ok: mic || cam })` and hide;
  - `×` → `media` event with `ok: false`.
- **Mind setup:** `createMind` gets `progress` and `avail: senses.available`.
- **Debug panel:**
  - `found` and `focus` in the JSON;
  - one `data-mem` button per memory → `mind.unlock(id)`;
  - a `reset progress` button.

- [ ] **Step 1: Write failing e2e `tests/e2e/stage2.cjs`** (copy the setup from `stage1.cjs`; use
  `open('?test=1&reset=1')`):
  - **Fresh visit:**
    - wake; no input for 42 s → `__progress.found` deep-equals `['window']`;
    - `__lines` includes the first `window` line, then the `PERMISSION.ask` line;
    - `#ask` is visible;
    - `__layers.ids` includes `'window'`.
  - **Pat on her hair** (stage1's `find('hair')` + 4 quick taps) → `found` includes `kai`.
  - **Rub on her twice** (http origin: no motion, so the alt is active) → `found` includes `blackout`.
  - **Reload with `?test=1`** (no reset):
    - `__layers.ids` deep-equals the found list right after load;
    - after waking, no memory line is said within 5 s;
    - `__lines[0]` is the `returningFound` text, if lines are traced for greetings; otherwise assert the speak call via
      `NeonAudio.speak` spy.
  - **Reset:** `?test=1&reset=1` → `found` is empty.
  - **During a scan:** hide 11 s and return during a scan, using stage1's visibility technique with debug-forced
    `found` ≥ 4 via `__mind.unlock` → no line during the scan; `chair` saved; its first line is said after the result
    returns home.
  - No page errors.
- [ ] **Step 2:** Run `node tests/e2e/stage2.cjs`.
  Expected: FAIL (`__progress` undefined).
- [ ] **Step 3: Implement the wiring.**
- [ ] **Step 4:** Run `node tests/e2e/stage2.cjs && node tests/e2e/stage1.cjs && node tests/e2e/lines.cjs && node tests/e2e/acts.cjs && node tests/e2e/debug.cjs && node tests/e2e/review.cjs`.
  Expected: all passed.
- [ ] **Step 5: Commit** `app: memories, layers, greetings, permission prompt`.

### Task 7: Voice clips for the new lines

**Files:**
- Create: `voice/n-*.mp3`
- Modify: `voice/lines.json`, `voice/visemes.json`, the `?v=` of the manifests in `audio.js`
- Test: `tests/unit/voice-lines.test.mjs` (existing)

- [ ] **Step 1:** Run `node tools/voice/lines.mjs`.
  Expected: lists the pending new texts (about 70).
- [ ] **Step 2:** Render them with `node tools/voice/render.mjs` (KOKORO_DIR as in `tools/voice/README.md`), then
  `python3 tools/visemes.py` for the new ids. Check loudness against an existing clip (within ±3 LU of −21.9 LUFS).
- [ ] **Step 3:** Bump the manifest versions `lines.json?v=5` and `visemes.json?v=3` in `audio.js`.
- [ ] **Step 4:** Run `npm test`.
  Expected: everything PASSES, including "every story text has a rendered clip on disk".
- [ ] **Step 5: Commit** `voice: clips for memories, hints, greetings`.

### Task 8: Ship

- [ ] **Step 1: README.** Describe:
  - memories and their background;
  - that progress persists, and `?reset=1`;
  - the permission prompt;
  - the touch alternatives;
  - the debug unlock buttons;
  - `progress.js` and `layers.js` in the file list.
- [ ] **Step 2:** Bump `?v=` everywhere: `index.html` sed, imports in `app.js` (add `progress`, `layers`), `debug.js`,
  `nova.js`.
- [ ] **Step 3:** Run `npm test` and every e2e file.
  Expected: all pass.
- [ ] **Step 4:** Commit, push to `hologram-girl` and wait for the Pages run on that SHA to succeed.
