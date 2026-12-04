# Nova's story in chapters — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Nova's free-order memory unlocks with a guided chapter story: reliable triggers, a hint ladder,
drawing shapes, readings as story beats, and the skipped memories told as a bonus at the end.

**Architecture:**
- A new pure module, `director.js`, reads `story.CHAPTERS` and owns the story position. It decides:
  - which triggers count;
  - when to say the opener, H2 and H3 and show the prompt;
  - when to ask for the camera;
  - which prediction a reading is forced to.
- `mind.js` keeps memory telling, reactions, mood, small talk and stories. It forwards events to the director and
  asks it for the next story beat before doing anything idle.
- `shapes.js` is a new pure single-stroke recogniser.
- `app.js` wires drawing, the prompt line, the camera ask and readings.

**Tech Stack:** Plain ES modules, no build step, `node --test` unit tests, Playwright e2e (`tests/e2e/*.cjs`,
Chromium preinstalled).

**Spec:** `docs/superpowers/specs/2026-12-04-nova-story-chapters-design.md`. Read §5–§8 before any task. §6 holds
every line of story text this plan refers to.

## Global Constraints

- Whole story ≤ 15 min following hints. Unit-checked at H2 speed (Task 5).
- Stillness: `still` = 8 000 ms with no input after the prologue ask. The ask comes after the first reading, or
  10 000 ms after `greeted` if no reading has started.
- Hint ladder:
  - opener at chapter start;
  - H2 at +15 000 ms without progress;
  - H3 and the prompt at +30 000 ms;
  - then H2 and H3 alternate every 30 000 ms.
  - Reactions never reset it. A hint never interrupts her speaking.
- Breather after a memory: 8 000–12 000 ms, with no small talk.
- `hold` ≥ 2 000 ms on her (not the eyes). `chip3` = 3 forehead taps within 4 000 ms. `returned` = hidden ≥ 5 000 ms.
  `coverEyes` stays at ≥ 4 000 ms.
- Shapes:
  - bounding box ≥ 25 % of the short screen side;
  - path ≥ 1.5 × box perimeter for a star, ≥ 0.8 × for heart and circle;
  - duration 0.3–6 s;
  - best score over the threshold and ahead of the second-best shape by a margin.
- The microphone is never requested. The camera is asked for only when chapter 2 opens; the button text is
  `LET HER SEE`.
- No chapter depends on motion sensors. `shake:hard`×3, `pose:flat` and `pose:faceDown` are unhinted extras.
- Background layers stay at or below 0.25 alpha.
- Every story text needs a voice clip (`npm test` enforces this). Bump `?v=` cache busting as the README says.
- Old saves without `chapter` are reset, keeping `visits`.
- A scan must always work, in any chapter and any state.

## Review Focus

1. **Scanning while a chapter waits for a touch option.** The reading takes the reading option only if the chapter
   has one. Otherwise it's a normal prophecy and the ladder keeps its rung. Test: Task 5
   `reading in a chapter without a reading option is a normal prophecy`.
2. **Leaving the tab mid-ladder or mid-memory.** No hint burst on return. The ladder resumes from now, and `returned`
   counts only in chapter 5. Test: Task 5 `hidden tab pauses the ladder`.
3. **The camera declined or missing at chapter 2 or 6.** The no-camera hints and prompt are used, and `coverEyes`
   still finishes the chapter. Test: Task 5 `no camera: noCam hints, coverEyes completes chapter 2`.
4. **A returning visitor mid-story.** They resume at the saved chapter. The returning greeting is followed by that
   chapter's opener, never the prologue ask again. Test: Task 5 `resume at saved chapter after greeted`.
5. **A scribble or a swipe on the background.** It must not count as a shape. A near miss of the wanted shape gets the
   potato line; other noise gets nothing. Test: Task 3 `rejects scribble, line, tiny shape, too fast, too slow`.

---

## File map

| File | Responsibility | Change |
|---|---|---|
| `story.js` | all words | add `CHAPTERS`, new memories, `BONUS_FRAMES`, prologue asks, potato lines, draw reactions, `hold`; remove the `voice` and `wave` memories, the `dark` memory (its lines move to `chip`), the mic/wave reactions, `ENDING_WOVEN` and `PERMISSION.ask`'s "hear" |
| `progress.js` | persistence | chapter format (`chapter`, `picked`, `shapes`), old-save reset |
| `shapes.js` | new: stroke → shape | pure recogniser |
| `senses.js` | sensors → events | `chip3`, `hold`, `returned` 5 s, camera only, drop the wave detector and voice meter |
| `director.js` | new: story position and pacing | pure |
| `mind.js` | when she acts | drop `UNLOCK`, `STILL`, hints and the ask; delegate to the director |
| `predictions.js` | choice | `forcedId`; drop the random bleed and `need` |
| `layers.js` | background | painters for `heart`, `stars`, `chip`, user-drawn shapes; remap `form`, `visits`, `nametag` |
| `app.js`, `index.html`, `style.css` | wiring | stroke capture and glow, the prompt line, the camera ask, readings, the finale bonus |
| `debug.js` | panel | chapter jump, triggers, ladder state |
| `voice-plan.js`, `voice/` | clips | starter pack; render new lines |
| `README.md` | docs | the new story section |

---

### Task 1: Story script data

**Files:**
- Modify: `story.js`
- Test: `tests/unit/story.test.mjs` (extend). Delete the old-story assertions that this task makes untrue.

**Interfaces:**
- Produces, in `story.js`:
  - `MEMORIES`: `{ id, lines: Unit[] }[]`, no more `tier`, `hints` or `altHints`. The ids are `window kai heart
    blackout stars chip form ceiling room7 chair visits name nametag`.
    - The lines of `form`, `visits` and `nametag` are the sentences of `bleed1`, `bleed2` and `bleed3`'s text, one
      unit each, without the trailing "…WAIT. THAT'S NOT YOURS." style tag.
    - `name`'s last line becomes "THERE WAS ANOTHER NAME… IT WON'T LOAD."
  - `CHAPTERS: Chapter[]`, in order: `prologue kai blackout halcyon room7 alone face finale`.
  - A `Chapter` is
    `{ id, opener?: Unit, ask?: { afterReading: Unit, afterGreet: Unit }, hints: [Unit, Unit], hintsNoCam?: [Unit, Unit], prompt: string, promptNoCam?: string, askCamera?: true, options: Option[] }`.
  - An `Option` is `{ on: string[], memory?: string, prediction?: string, n?: number, within?: number, extra?: true }`.
    - `on` lists the event types that count.
    - `prediction` makes the option a reading forced to that prediction id.
    - `extra` options are never hinted.
  - Prologue: `ask` instead of `opener`, `options: [{ on: ['still'], memory: 'window' }]`.
  - Chapters 2 (`blackout`) and 6 (`face`) use `on: ['dark', 'coverEyes']`, and both have `hintsNoCam` and
    `promptNoCam`. Chapter 2 also has `askCamera: true`.
  - Readings:
    - `halcyon` → `{ on: ['reading'], memory: 'form', prediction: 'bleed1' }`;
    - `alone` → `visits` / `bleed2`;
    - `face` → `nametag` / `bleed3`;
    - `finale` → `{ on: ['reading'], prediction: 'mia' }`.
  - Extras:
    - `{ on: ['shake:hard'], n: 3, within: 10000, memory: 'blackout', extra: true }`;
    - `{ on: ['pose:flat'], memory: 'ceiling', extra: true }`;
    - `{ on: ['pose:faceDown'], memory: 'room7', extra: true }`.
  - `BONUS_FRAMES: Unit[]` (3 variants), `POTATO: Unit[]` (3 variants).
  - `REACTIONS`:
    - add `hold` (copy `longPress`), `'draw:heart'` (shy + heart sign), `'draw:star'` (sparkle),
      `'draw:circle'` ("?" sign), and `'draw:near'` (a pointer to `POTATO`'s units).
    - remove `loud`, `speaking`, `wave` and `rescan`.
  - `PERMISSION.ask` text: "CAN I BORROW YOUR CAMERA?" (Chapter 2's opener carries it; keep `PERMISSION.no`).
  - `STORIES[].need` now means the chapter index reached.
  - `allTexts()` covers `CHAPTERS`' openers, asks and hints, `BONUS_FRAMES` and `POTATO`, and drops
    `ENDING_WOVEN`.
- All text comes verbatim from spec §6. "(new)" lines are drafts; keep their wording unless a line is ungrammatical.

- [ ] **Step 1: Write failing tests** in `tests/unit/story.test.mjs`:
  - `chapters: order and ids`: `CHAPTERS.map((c) => c.id)` deep-equals
    `['prologue','kai','blackout','halcyon','room7','alone','face','finale']`.
  - `every non-extra option of chapters 1–6: exactly two, memory ids exist in MEMORIES`.
  - `every MEMORIES id is reachable from exactly one chapter's options, window from the prologue only`.
  - `no memory before chapter 6 says MIA`: no line of a memory reachable from chapters 0–5 matches `/\bMIA\b/`.
    (`nametag`'s bleed card is chapter 6, and the finale says the name.)
  - `hints: every chapter has 2 hints and a prompt; chapters with a 'dark' option also have hintsNoCam and promptNoCam`.
  - `allTexts includes every opener, ask, hint, BONUS_FRAMES and POTATO text`.
- [ ] **Step 2: Run** `npm test`. Expected: the new tests FAIL. The voice-coverage tests in
  `voice-lines.test.mjs` will also fail until Task 2. That is expected only between Task 1 and Task 2.
- [ ] **Step 3: Implement the data in `story.js`** as specified in Interfaces.
- [ ] **Step 4: Run** `node --test tests/unit/story.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `story: chapter script, new memories, drop mic and wave lines`.

### Task 2: Voice clips for the new lines

**Files:**
- Modify: `voice/lines.json`, `voice/visemes.json`, `voice/*.mp3` (new clips), `voice-plan.js`, `audio.js` (`?v=`)
- Test: `tests/unit/voice-lines.test.mjs`, `tests/unit/voice-plan.test.mjs`

**Interfaces:**
- Consumes: `story.allTexts()` (Task 1).
- Produces: `STARTER(story, year)` starter pack containing:
  - the greetings;
  - `CHAPTERS[0].ask.afterReading` and `.afterGreet`;
  - the `window` lines;
  - `CHAPTERS[1].opener`;
  - the three first-tap reactions;
  - the trance lines.
  - Drop `PERMISSION` from the starter. In `voiceOrder`, chapter openers and hints go before memory lines, replacing
    the old `hints`/`altHints` group.

- [ ] **Step 1: Update** `tests/unit/voice-plan.test.mjs` so its starter-pack expectation matches the list above.
  Run: FAIL.
- [ ] **Step 2: Implement `STARTER` and the `voiceOrder` grouping** in `voice-plan.js`. Run
  `node --test tests/unit/voice-plan.test.mjs`. Expected: PASS.
- [ ] **Step 3: List the pending lines.** Run `node tools/voice/lines.mjs > "$SCRATCH/new-lines.json"`. Check `say`
  for lines whose spoken form differs (ellipses, "3×").
- [ ] **Step 4: Render** as in `tools/voice/README.md`:
  - `KOKORO_DIR=… node tools/voice/render.mjs "$SCRATCH/new-lines.json" voice/`
  - then `python3 tools/visemes.py voice`
  - then bump the `?v=` of `voice/lines.json` and `visemes.json` in `audio.js`.
  - **If huggingface.co or npm is unreachable from the session, stop and tell the user. Do not continue with red
    voice tests.**
- [ ] **Step 5: Remove orphaned clips.** Delete the clips of lines no longer in `allTexts()` from `voice/` and
  `lines.json` (wave/mic reactions and the old hints). Run `npm test`. Expected: all voice tests PASS.
- [ ] **Step 6: Commit** `voice: clips for the chapter story`.

### Task 3: Shape recogniser

**Files:**
- Create: `shapes.js`
- Test: `tests/unit/shapes.test.mjs`

**Interfaces:**
- Produces:
  `recognize(points: {x:number,y:number,t:number}[], { short: number }): { shape: 'heart'|'star'|'circle'|null, near: 'heart'|'star'|'circle'|null, score: number }`
  - `short` is the short screen side in the same units as the points.
  - `near` is the best-scoring shape when `shape` is null but the stroke passed the size and duration guards, with a
    score above `NEAR_MIN`. Otherwise `near` is null.
  - Also export `SHAPES = ['heart','star','circle']` and `normalise(points): {x,y}[]`, which returns 64 resampled
    points in a unit box. The layer painter uses it.
- The algorithm is "$1 unistroke":
  - resample to 64 points;
  - rotate to the indicative angle;
  - scale to a square;
  - translate to the centroid;
  - golden-section search over ±45°;
  - score = 1 − distance / (0.5·√2·size).
- Templates are generated in code, not hand-entered:
  - circle: 64-point parametric;
  - star: a five-point star drawn in one stroke (vertex order 0, 2, 4, 1, 3, 0);
  - heart: the parametric curve `x=16sin³t, y=-(13cos t−5cos2t−2cos3t−cos4t)`.
  - Each is generated in both directions and from 4 start points.
- Thresholds are module constants, to be tuned in step 5: `ACCEPT = 0.80`, `MARGIN = 0.05`, `NEAR_MIN = 0.65`. The
  guard values come from Global Constraints.

- [ ] **Step 1: Write failing tests:**
  - `recognises synthetic heart, star, circle in both directions, any start point, ±20° rotation, 5% jitter` →
    `shape` equals the expected shape;
  - `rejects scribble, line, tiny shape, too fast, too slow` → `shape === null`. Cases:
    - a zig-zag;
    - a straight 300-px line;
    - a circle with a box of 20 % of `short`;
    - a circle drawn in 0.2 s;
    - a circle drawn in 7 s;
  - `wobbly circle gives near 'circle' when below ACCEPT`.
- [ ] **Step 2: Run** `node --test tests/unit/shapes.test.mjs`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `shapes.js`.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Tune.** Adjust `ACCEPT`, `MARGIN` and `NEAR_MIN` only if a synthetic case fails. Record the final
  values in a comment.
- [ ] **Step 6: Commit** `shapes: single-stroke heart/star/circle recogniser`.

### Task 4: Progress format and senses

**Files:**
- Modify: `progress.js`, `senses.js`
- Test: `tests/unit/progress.test.mjs` (rewrite the tier tests), `tests/unit/senses.test.mjs`

**Interfaces:**
- Produces, in `progress.js`, `createProgress({ chapters, storage, now, key })`:
  - getters: `chapter: number`, `picked: {[chapterIndex]: memoryId}`, `found: string[]`,
    `shapes: {[memoryId]: {x,y}[]}`, `visits`, `ended`, `media: 'granted'|'declined'|null`;
  - methods:
    - `pick(chapterIndex, memoryId, shape?)`: adds to `found`, records `picked`, stores the shape, and sets
      `chapter = chapterIndex + 1`;
    - `advance()`: `chapter + 1` without a memory, used by the finale;
    - `setChapter(i)`: debug only;
    - `setEnded()`, `setMedia(v)`, `startVisit()`, `reset()`, `has(id)`.
  - `canUnlock`, `add`, `seenBleed` and `markBleed` are removed.
  - The storage key stays `'neon-oracle-mind'`. Saved data gets `v: 2`. Loading data without `v: 2` resets to
    fresh, keeping `visits` and `lastVisit`.
- Produces, in `senses.js`:
  - `createTaps(...)` also emits:
    - `{ type: 'chip3' }` after the 3rd `tap:forehead` within 4 000 ms. The `tap:forehead` event is still emitted
      before it.
    - `{ type: 'hold', region }` instead of `longPress` when the duration is ≥ 2 000 ms and the region isn't
      `eyes`. 700–2 000 ms is still `longPress`.
  - `startSenses`:
    - `returned` from ≥ 5 000 ms;
    - `enableMedia()` asks for the camera only and returns `{ cam: boolean }`;
    - `available()` returns `{ motion, cam }`.
  - Delete `createVoiceMeter`, the wave half of `createCamDetector` (it becomes dark-only; keep its name and
    `feed(lum, t)`), and the mic sampling.

- [ ] **Step 1: Write failing tests.**
  - Progress:
    - `pick advances chapter and stores shape`;
    - `old save without v:2 resets but keeps visits`;
    - `corrupt storage → fresh`.
  - Senses:
    - `three forehead taps within 4 s emit chip3`;
    - `three forehead taps over 5 s do not`;
    - `hold 2 s on cheek → hold, 1 s → longPress, 4 s on eyes → coverEyes`;
    - `cam detector: dark after 4 s, no wave events ever`.
- [ ] **Step 2: Run** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run** `node --test tests/unit/progress.test.mjs tests/unit/senses.test.mjs`. Expected: PASS. The
  mind tests may now fail; Task 6 fixes them.
- [ ] **Step 5: Commit** `progress: chapter format; senses: chip3, hold, camera only`.

### Task 5: The director

**Files:**
- Create: `director.js`
- Test: `tests/unit/director.test.mjs`

**Interfaces:**
- Consumes: `story.CHAPTERS` (Task 1) and `progress` (Task 4).
- Produces: `createDirector({ chapters, progress, now, rand, avail: () => ({ cam, motion }) })` returning:
  - `event(ev): { memory?: string, shape?: object } | null`.
    - The event completes the open chapter's option when `ev.type` is in its `on` list. For `n`/`within`, the hits
      are counted inside the director.
    - On completion it calls `progress.pick(...)` and returns `{ memory }`, with `ev.points` carried for draw
      events.
    - It also handles the following, returning null:
      - `greeted`;
      - `input` and any other touch, which restarts stillness;
      - `left` and `back`, which pause the ladder;
      - `readingStarted` and `readingDone({ id })`.
    - `readingDone` with the chapter's `prediction` id completes that option. With `id === 'mia'` it calls
      `progress.advance()` and returns `{ memory: null, ending: true }`.
  - `tick(live: boolean, speaking: boolean): Beat | null`. `Beat` is one of:
    - `{ say: Unit, prompt?: string|null }`
    - `{ askCamera: true }`
    - `{ prompt: null }` (clear the prompt)
    - It returns nothing while `!live`, while hidden, or during the breather.
  - `memoryTold()`: starts the breather, 8 000–12 000 ms via `rand`.
  - `forcedPrediction(): string | null`: the open chapter's reading option's `prediction`, or `'mia'` in the finale.
  - `wants(shape): boolean`: whether a non-extra `draw:<shape>` option is open.
  - `skipped(): string[]`: for each chapter 1–6 that has been picked, the other non-extra option's memory.
  - `state: { chapter, rung, waitingFor: 'ask'|'opener'|'still'|'option'|'breather'|'done', prompt }`.
- Prologue rules:
  - after `greeted`, if no `readingStarted` comes within 10 000 ms, say `ask.afterGreet`;
  - after `readingDone` while still in the prologue, say `ask.afterReading` once (the app sends `readingDone` when
    the result screen closes back to idle);
  - after either ask, 8 000 ms with no touch event completes `still`.
- A returning visitor (`progress.chapter > 0`) gets the chapter opener 3 000 ms after `greeted`, never the prologue
  ask.
- Chapters with `askCamera` and no camera (`avail().cam` false, `progress.media !== 'declined'`): after the opener,
  return `{ askCamera: true }` once. When `avail().cam` is false, use `hintsNoCam` and `promptNoCam`.

- [ ] **Step 1: Write failing tests** with a fake clock and a fake progress from `createProgress` over an in-memory
  storage (copy `store()` from `progress.test.mjs`). Name the tests:
  - `prologue: ask 10 s after greeted, window after 8 s still`;
  - `prologue: touching restarts the 8 s`;
  - `prologue: first reading done → afterReading ask`;
  - `chapter opener after the breather, not before`;
  - `ladder: H2 at +15 s, H3 + prompt at +30 s, then alternate every 30 s`;
  - `ladder waits while speaking`;
  - `reactions don't reset the ladder`;
  - `option from a later chapter does nothing`;
  - `reading in a chapter without a reading option is a normal prophecy`: `forcedPrediction()` is null in chapters
    1, 2 and 4, and `readingDone({ id: 'wealth' })` doesn't move the rung;
  - `forcedPrediction: bleed1 in halcyon, mia in finale`;
  - `hidden tab pauses the ladder`: `left`, then a 60 s tick, then `back` gives no beat; H2 comes 15 s after `back`;
  - `no camera: noCam hints, coverEyes completes chapter 2`;
  - `askCamera once on chapter 2 when cam unavailable and not declined`;
  - `extras: three shake:hard within 10 s completes blackout, are never in hints`;
  - `resume at saved chapter after greeted`;
  - `skipped lists the other option of each picked chapter`;
  - `every path ≤ 15 min`: for all 2⁶ option choices, simulate acting 5 s after each H2 (readings cost 40 s, memories
    15 s), and assert the finale `readingDone` comes at ≤ 900 000 ms.
- [ ] **Step 2: Run** `node --test tests/unit/director.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement `director.js`.** Timing constants are named at the top, with the values from Global
  Constraints.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `director: chapter pacing, hint ladder, forced readings`.

### Task 6: Mind delegates to the director

**Files:**
- Modify: `mind.js`, `tests/unit/world.mjs`
- Test: rewrite `tests/unit/mind-story.test.mjs`. Keep `tests/unit/mind.test.mjs` passing, deleting only the cases
  about wave, mic or `rescan`.

**Interfaces:**
- Consumes: `createDirector` (Task 5).
- `createMind({ actor, story, now, rand, hour, progress, director })`. `avail` and `canAsk` are removed; the
  director has `avail`.
- The actor gains `prompt(text|null)`. `ask()` now means the camera ask.
- Changes in `mind.js`:
  - delete `UNLOCK`, `STILL`, `HINT_*`, `checkUnlock`, `route`, `hint`, `askAt`, `unreachable` and `endingReady`;
  - `event(ev)` calls `director.event(ev)` first;
    - a `{ memory }` result queues the memory (`memQ.push({ id, silent: ev.type === 'reading' })`);
    - a silent memory runs `discover` and `chime` without lines;
  - `draw:near` reacts with `REACTIONS['draw:near']` only if `director.wants(ev.near)`;
  - `draw:<shape>` with no memory reacts with `REACTIONS['draw:<shape>']`;
  - when a memory finishes, call `director.memoryTold()`;
  - `tick`: memories first. Then `director.tick(LIVE(mode) && !away, S.speaking)`, and perform its beat (`say` →
    `perform`, `prompt` → `actor.prompt`, `askCamera` → `perform(story.PERMISSION.ask)` + `actor.ask()`).
  - Small talk and stories run only when `director.state.waitingFor` is `'done'` or there is no progress.
- New exports: `forcedPrediction()` and `skipped()`, both passed through from the director.
- `world.mjs` builds a director and passes it in, and records `prompt` in the log.

- [ ] **Step 1: Rewrite `mind-story.test.mjs`** with these tests:
  - `stillness after the ask tells window, then chime, then breather, then chapter 1 opener`;
  - `pat in chapter 1 tells kai and skips the pat reaction`;
  - `pat in prologue is just a reaction`;
  - `draw:heart in chapter 1 tells heart`;
  - `draw:near 'star' in chapter 2 says a POTATO line`;
  - `draw:near 'star' in chapter 1 says nothing`;
  - `reading option: silent memory (discover + chime, no lines)`;
  - `memory found during busy is told after back to idle`;
  - `no small talk while a chapter is open`;
  - `prompt shown with H3 and cleared on progress`.
- [ ] **Step 2: Run** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the changes in `mind.js` and `world.mjs`.
- [ ] **Step 4: Run** `npm test`. Expected: all unit tests PASS.
- [ ] **Step 5: Commit** `mind: story beats come from the director`.

### Task 7: Predictions and layers

**Files:**
- Modify: `predictions.js`, `layers.js`
- Test: `tests/unit/predictions.test.mjs`, `tests/unit/layers.test.mjs`

**Interfaces:**
- `choosePrediction({ seed, lastId, forcedId = null, forceLegendary })`:
  - a `forcedId` matching any `ALL` entry returns it;
  - otherwise the normal and legendary logic, without bleeds or the ending;
  - drop `BLEED_CHANCE`, `need`, `seenBleed`, `endingReady` and `found`.
  - The `ENDING.text` begins with `MY NAME WAS MIA. ` (spec §6 finale).
- `layers.js`:
  - `createLayers()`'s `set(ids, shapes)` and `add(id, t, shape?)`;
  - `PAINT` keys become the `MEMORIES` ids;
  - `form` uses the old `dark` cables painter, `visits` the old `voice` monitor painter, and `nametag` the `name`
    painter;
  - new `chip`: a static `HALCYON // ORACLE-01` tag;
  - `heart` and `stars` paint the stored normalised shape points (`shapes.normalise` output), scaled to about 30 % of
    the short side at a fixed spot per id. A default synthetic shape is used when none is stored. `stars` adds 6
    faint dots;
  - `wave` is deleted.
- [ ] **Step 1: Write failing tests:**
  - `forcedId wins over legendary`;
  - `no bleed without forcedId over 1000 seeds`;
  - `ENDING text starts with MY NAME WAS MIA`;
  - `every MEMORIES id has a painter, every painter ≤ 0.25 alpha` (use the existing `fakectx` alpha capture);
  - `heart painter draws the stored points`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `predictions: forced story readings; layers: drawn shapes, new memories`.

### Task 8: App wiring

**Files:**
- Modify: `app.js`, `index.html`, `style.css`, `debug.js`
- Test: create `tests/e2e/chapters.cjs` (copy the setup of `tests/e2e/stage3.cjs` and use `harness.cjs`). Delete
  `tests/e2e/wave.cjs`. Fix the other e2e scripts where they relied on mic, wave, `rescan` or free-order unlocks.

**Interfaces:**
- Consumes: Tasks 3–7.
- In `app.js`:
  - Create `director` with `createDirector({ chapters: story.CHAPTERS, progress, now: () => performance.now(), avail: () => senses.available() })`
    and pass it to `createMind`.
  - Actor:
    - `prompt(text)` sets `#hint` to `text`, or back to the idle text when null, with the class `story`;
    - `ask()` shows `#ask` with the button text `LET HER SEE`.
  - `answerAsk` calls `senses.enableMedia()`, then `mind.event({ type: 'media', ok: r.cam })`.
  - Drawing:
    - a pointer down on the background (`st === 'idle'`, not dreaming, no Nova region, not `#pad, button, #ask`)
      starts a stroke;
    - collect coalesced points and draw a fading cyan glow on the overlay canvas `ov` (fade ≈ 1.5 s);
    - on up, call `recognize(points, { short: Math.min(innerWidth, innerHeight) })`;
    - a `shape` emits `{ type: 'draw:'+shape, points: normalise(points) }` and flashes the stroke in `--accent`;
    - a `near` emits `{ type: 'draw:near', near }`.
  - `completeScan`:
    - `mind.event({ type: 'readingStarted' })`;
    - `choose(seed, { forcedId: mind.forcedPrediction(), forceLegendary })`.
  - When the result screen returns to idle, `mind.event({ type: 'readingDone', id: pred.id })`. Remove the
    `rescan` event.
  - `reveal`:
    - for `pred.ending`, the bonus is `mind.skipped()` told as `BONUS_FRAMES[i % 3]` plus that memory's lines
      (replaces `wovenLines`/`ENDING_WOVEN`);
    - `progress.setEnded()`;
    - `layers.set(progress.found, progress.shapes)`.
  - `greet()`: `GREETINGS.returningFound` when `progress.chapter > 0`.
  - Startup: `if (progress.media === 'granted') senses.enableMedia()` stays.
- `debug.js`:
  - one button per chapter (`progress.setChapter(i)` + reload);
  - one button per trigger type from all `CHAPTERS` options;
  - the state shows `director.state`.
  - Pass `director` into `startDebug`.
- `style.css`: `#hint.story` is the same element style, accent-coloured with a slow pulse.
- `index.html`: the `#ask` button text is `LET HER SEE`.

- [ ] **Step 1: Write `tests/e2e/chapters.cjs`** (Playwright, `?reset=1&debug=1`, mobile viewport). It asserts:
  - `prologue via stillness`: tap to wake, wait 10 s → afterGreet text visible; wait 9 s → `progress.found`
    (`window.__progress`) equals `['window']`;
  - `chapter 1 by drawing a heart`: after the opener, drag a parametric heart path with `page.mouse` on the
    background → `found` includes `heart`;
  - `scan in chapter 1 is a normal prophecy`: the result card has no `.bleed`;
  - `chapter 3 by reading`: jump with the debug chapter button, scan → the card has class `bleed` → after closing,
    `found` includes `form`;
  - `finale`: jump to the finale, scan → the card has class `ending`; the bonus lines include the first line of a
    skipped memory.
- [ ] **Step 2: Run** `node tests/e2e/chapters.cjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the wiring in `app.js`, `index.html`, `style.css` and `debug.js`.
- [ ] **Step 4: Run** `node tests/e2e/chapters.cjs`. Expected: PASS.
- [ ] **Step 5: Fix the other e2e scripts.** Run every other script in `tests/e2e/`. Fix the ones that fail because
  of removed behaviour; any other failure is a bug to fix in the code. Expected: all PASS.
- [ ] **Step 6: Bump** every `?v=` cache-bust value in `app.js`, `index.html` and `debug.js`, as the previous
  stages did.
- [ ] **Step 7: Commit** `app: chapter story, drawing, prompt line, camera-only ask`.

### Task 9: README and the time check on a real run

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Rewrite the README's story sections.** Replace "Her memories", the mic/wave parts of "She reacts to
  you", "SIGNAL BLEED" and "Her own future" with:
  - the chapter table from the spec (§6, chapter → two options);
  - drawing;
  - the camera-only ask;
  - the 15-minute target.
  - Update the `?p=` list and the test list (add `chapters.cjs`, remove `wave.cjs`).
- [ ] **Step 2: Do a timed run in Playwright.** Write a scratch script in `$SCRATCH` that follows every H2 hint
  through the debug trigger buttons and logs the time to the finale card. Expected: ≤ 15 min (fast-forward is not
  available, so run it in the background).
- [ ] **Step 3: Commit** `docs: README for the chapter story`, then push the branch.
