# Nova Stage 4: Voice + Preloader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the voice set and add the "ESTABLISHING LINK" loading screen. It loads a starter pack, then streams
every other clip in priority order, and a line whose clip isn't loaded yet falls back to text with silent lips.

**Architecture:**
- **`voice-plan.js`** is a new pure module, unit-tested. It lists every voiced text the app can say (story,
  readouts, the app's own lines) grouped by priority. It also names the starter pack.
- **`audio.js`** fetches clips in that order and reports whether a clip is already in memory. `line`/`speak` play
  only clips that are already in; otherwise they fetch the clip for next time and return false.
- **`nova.js`** reports the model's download progress.
- **`app.js`** runs the boot: the loading screen until the model, the manifests and the starter clips are in (capped),
  then dreaming.

**Tech Stack:**
- Plain ES modules, no build step;
- `node --test` for units;
- Playwright e2e via `tests/e2e/harness.cjs`;
- the existing Kokoro pipeline in `tools/voice/`.

**Spec:** `docs/superpowers/specs/2026-12-03-nova-mind-design.md` §11 (voice), §12 (preloader and loading), §15
stage 4.

## Global Constraints

- Plain HTML/CSS/JS ES modules, no build step, GitHub Pages. Cache busting is done with `?v=` (README command, module
  list including `predictions`, `scenes` and the new `voice-plan`).
- **Loading screen:**
  - it is in the theme and reads `ESTABLISHING LINK 42%`;
  - it shows until the JS modules, the VRM model, `lines.json`, `visemes.json` and about 10 core clips are in;
  - then it hands over to dreaming.
- **Prefetch order** for the remaining clips:
  1. reactions and hints;
  2. memories;
  3. stories;
  4. predictions.
- A line whose clip isn't loaded yet falls back to text plus silent lips (`Nova.say`). It is not dropped.
- The app never shows text without a clip, except during that silent fallback.
- **Voice rendering:** Kokoro af_heart, fp32, the existing `render.mjs` chain; lip-sync from `tools/visemes.py`;
  loudness ±3 LU of −21.9 LUFS.
- Phones: Nova at about 30 fps and the page capped at 60 fps. Prefetching is one clip at a time and never competes with
  the starter pack.

## Review Focus

1. **The model never arrives** (404, or a stalled connection). The loading screen must still hand over: at a 25 s cap,
   or at once on failure. Nova then shows `NO SIGNAL` and the scanner still works. Test in Task 3.
2. **Slow clips.** She speaks a line while its clip is still downloading. The text shows with silent lips, and the
   voice does not start late over the next line. Test in Task 2.
3. **A muted or audio-locked visitor** (iOS before the first tap). The starter pack still loads: fetching needs no
   AudioContext. Only decoding waits for the gesture. Test in Task 2 (unit) and Task 3 (e2e on load).
4. **A returning visitor with everything cached.** The loading screen must not flash for more than a moment and must
   not block. It holds for at least 400 ms so it doesn't flicker, and hands over as soon as the pack is in. Test in
   Task 3.
5. **`?p=<id>` debug links and the harness.** They must not wait for the starter clips. The e2e suite stays green
   without longer timeouts. Test in Task 3.

---

### Task 1: Voice plan — every voiced text, in priority order

**Files:**
- Create: `voice-plan.js`
- Modify: `app.js` (use `APP_LINES` instead of its literals), `tools/voice/lines.mjs` (collect `allVoiced()`),
  `voice/*` (missing clips)
- Test: `tests/unit/voice-plan.test.mjs` (new), `tests/unit/voice-lines.test.mjs` (coverage over `allVoiced()`)

**Interfaces:**
- Consumes: `story.js` (`GREETINGS`, `PERMISSION`, `REACTIONS`, `MEMORIES` with `hints`/`altHints`/`lines`,
  `SMALL_TALK`, `STORIES`, `ENDING_WOVEN`, `allTexts`); `predictions.js` (`allReadouts`).
- Produces:
  - `APP_LINES(year: number) → string[]`: the trance lines (`LOOK INTO MY EYES`, `LET YOUR TIMELINE UNFOLD`,
    `I SEE <year>`) and `Voice online.`;
  - `TRANCE_LINES(year) → string[]`: the first three;
  - `STARTER(story) → string[]`: 8–12 texts. All four greetings, `PERMISSION.ask` and `PERMISSION.no`, the `window`
    memory lines, and the first variant of the `tap` reaction (or the first reaction key, if there is no `tap`);
  - `voiceOrder({ story, readouts, year }) → string[]`: unique texts, starter first, then reactions + hints +
    altHints, memories (+ `ENDING_WOVEN`), small talk + stories, then app lines + readouts;
  - `allVoiced(year) → [{ text, say }]`, for the voice tools and the coverage test. It covers `year` and `year + 1`,
    because `YEAR` rolls over in September.

- [ ] **Step 1: Write failing tests** in `tests/unit/voice-plan.test.mjs`:
  - `STARTER has 8–12 texts, including GREETINGS.first.text and the first window memory line`;
  - `voiceOrder starts with STARTER, has no duplicates (by norm), and puts every reaction before every memory line,
    every memory line before every story line, and every story line before every readout`;
  - `voiceOrder covers allTexts() + allReadouts() + APP_LINES(year)`;
  - `TRANCE_LINES(2031) ends with "I SEE 2031"`.

  In `voice-lines.test.mjs`, the "rendered clip on disk" test iterates `allVoiced(2026..2030)`. It runs from the
  current year to 2030, so the trance year keeps a clip for a few years.
- [ ] **Step 2:** `npm test` → FAIL: `voice-plan.js` is missing, and there are no clips for `I SEE 2029/2030`.
- [ ] **Step 3: Implement** `voice-plan.js`. `app.js` imports `TRANCE_LINES` and `APP_LINES` (the `Voice online.`
  literal goes). `lines.mjs` lists `allVoiced` for the current year through 2030.
- [ ] **Step 4: Render the missing clips** with `lines.mjs`, `render.mjs` and `visemes.py`. Check loudness and bump
  the manifest `?v=` in `audio.js`.
- [ ] **Step 5:** `npm test` → PASS. Run `node tests/e2e/lines.cjs` → all passed.
- [ ] **Step 6: Commit** `voice: one plan for every voiced line, in loading order`.

### Task 2: Audio — load in order, play only what's in, fall back silently

**Files:**
- Modify: `audio.js`, `app.js` (the `speak` callers fall back to `Nova.say`)
- Test: `tests/e2e/stage4.cjs` (new; slow-clip section)

**Interfaces:**
- Consumes: `voiceOrder`, `STARTER` (Task 1).
- Produces on `window.NeonAudio`:
  - `hasClip(text) → boolean`: the clip's bytes are in memory. It needs no AudioContext;
  - `preload(texts: string[], onProgress?: (done, total) => void) → Promise<void>`: fetches those clips (up to 3 at
    once) after the manifest. It resolves when all have settled. Failures count as done;
  - `prefetch(texts: string[])`: once `preload` has settled, fetches the rest one at a time, in the given order,
    skipping what is already in. It replaces `prefetchClips`' arbitrary order. A second call replaces the queue;
  - `line()` and `speak()` return `false` when the clip isn't in memory yet, and queue it next in the prefetch. A
    line voiced later never starts late;
  - `manifestReady → Promise<void>`: `lines.json` and `visemes.json` have both settled.

- [ ] **Step 1: Write the failing e2e `tests/e2e/stage4.cjs`, section "slow clips":**
  - Route `voice/*.mp3` with a 6 s delay. Exempt the `GREETINGS.first` clip.
  - Wake her and tap her hair, which gives a reaction line.
  - Within 1 s the line text shows, `NeonAudio.speaking` stays false for 6 s, and `Nova` lips moved (`__lipsSilent`
    is set by the `Nova.say` fallback when `tracing`).
  - Within 8 s no voice starts after that line's text has gone.
  - `hasClip(GREETINGS.first.text) === true` after the boot, before any gesture.
- [ ] **Step 2:** `node tests/e2e/stage4.cjs` → FAIL.
- [ ] **Step 3: Implement.**
  - `playClip` checks the bytes are present (`clipData` holds resolved ArrayBuffers; add a `clipHave` Set filled on
    resolve).
  - `speak()` returns a boolean.
  - In `app.js`, `trance` lines, the readout and the greeting call `Nova.say(ms)` when `speak` returns false.
    `ms = min(2400, 500 + len*70)`, the same as `showLine`.
  - The ending chain moves on when a line is not in.
- [ ] **Step 4:** Run `stage4.cjs` (slow clips) and `lines.cjs`, `stage1.cjs`, `stage3.cjs` → all passed.
- [ ] **Step 5: Commit** `audio: clips load in story order; a line not loaded yet is spoken silently`.

### Task 3: Preloader — ESTABLISHING LINK

**Files:**
- Modify: `index.html` (inline `#boot` overlay, visible before any script runs), `style.css`, `nova.js`, `app.js`
- Test: `tests/e2e/stage4.cjs` (boot sections)

**Interfaces:**
- Consumes: `NeonAudio.preload`, `NeonAudio.prefetch`, `NeonAudio.manifestReady` (Task 2); `STARTER`, `voiceOrder`
  (Task 1).
- Produces:
  - `Nova.loadProgress → number` (0..1, from `loadAsync`'s onProgress `loaded/total`, or 0.5 when total is unknown);
  - `Nova.whenLoaded → Promise<boolean>` (false on failure);
  - `window.__boot` (`tracing` only): `{ shownAt, doneAt, pct }`.
- **Boot rules:**
  - percent = 70 % model + 10 % manifests + 20 % starter clips, rounded, never going backwards;
  - the screen shows at least 400 ms and at most 25 s. A model failure counts as done;
  - then it fades out (600 ms), `startDreaming` runs, and `prefetch(voiceOrder(...))` starts;
  - with `?p=` the boot waits only for the model (or the cap), not the clips.

- [ ] **Step 1: Write the failing e2e sections in `stage4.cjs`:**
  - **Boot:** `#boot` is visible on load and its text matches `/^ESTABLISHING LINK \d{1,3}%$/`. The percent never
    decreases (sample it every 100 ms). The screen is hidden before `#app.dreaming`. Every STARTER clip passes
    `hasClip` by then.
  - **Model 404:** route `nova/nova.vrm*` → 404. The screen is gone within 3 s, the call tag reads `NO SIGNAL`, a
    scan still gives a result, and there are no page errors except the logged load failure.
  - **Stalled model:** route `nova/nova.vrm*` that never responds. The screen is gone by 26 s and dreaming starts.
  - **Cached revisit:** reload the same context. `__boot.doneAt - __boot.shownAt < 1500`.
  - **`?p=koi`:** the card shows within the usual time even with clips delayed by 6 s.
- [ ] **Step 2:** `node tests/e2e/stage4.cjs` → FAIL.
- [ ] **Step 3: Implement.**
  - The overlay is inline in `index.html`: `<div id="boot"><p>ESTABLISHING LINK <b>0</b>%</p><i class="bar"></i></div>`,
    with theme CSS (scanline bar, glitch text).
  - `nova.js` passes onProgress to `loadAsync` and exports the progress and the promise.
  - `app.js` runs a `boot()` that drives the percent on rAF and resolves per the boot rules.
  - Replace the boot-time `requestAnimationFrame(startDreaming)` with `boot().then(startDreaming)`.
- [ ] **Step 4:** Run every e2e file (`stage4 stage3 stage2 stage1 lines acts debug review review2`) → all passed.
- [ ] **Step 5: Commit** `boot: ESTABLISHING LINK preloader, starter pack, then everything in story order`.

### Task 4: Ship

- [ ] **README:**
  - the loading screen;
  - the loading order;
  - the silent fallback;
  - `voice-plan.js` in the file list;
  - `stage4.cjs` among the tests.
- [ ] **Bump `?v=`:** index.html, all imports (`voice-plan` too), debug.js and nova.js.
- [ ] **Tests:** `npm test` and every e2e → all pass.
- [ ] **Deploy:** commit, push `hologram-girl`, and wait for the Pages run to succeed.
