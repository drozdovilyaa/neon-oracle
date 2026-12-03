# Nova Stage 3 — Predictions and Ending Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ten new predictions with their own animations; three SIGNAL BLEED readings in which Nova reads her own past
by accident; and the ending "MIA // HER OWN FUTURE", after which she is Mia, the home is dawn, and play goes on.

**Architecture:**
- **Prediction data and the choice:** all prediction data (existing and new) moves out of `app.js` into a new pure
  module `predictions.js`. It also holds a pure `choosePrediction()` that knows about bleeds and the ending.
- **New canvas scenes:** the 13 new canvas scenes go in a new module `scenes.js`. `app.js` passes in its canvas
  environment.
- **Progress:** `progress.js` records the bleeds already seen and the ending.
- **Unreachable memories:** `mind.js` reports which memories this device cannot reach. These are woven into the
  ending.
- **App wiring:** `app.js` wires the bleed card, the ending sequence, the dawn home, and the "start over" button.

**Tech Stack:** plain ES modules, canvas 2D, `node --test`, the Playwright harness (`tests/e2e/harness.cjs`, with
`opts.https` and `opts.storage`), Kokoro voice pipeline (`tools/voice/`).

**Spec:** `docs/superpowers/specs/2026-12-03-nova-mind-design.md` §5 (ending), §6 (everyone can reach the ending), §10
(predictions), §13. This is stage 3 of §15. Stage 2 code is the baseline.

## Global Constraints

- **Readout voice:** every prediction's spoken readout is `` `${title}. ${text}` ``, as today. Each needs a clip. The
  13 existing readouts keep their texts byte for byte, so their clips stay valid.
- **Normal predictions:** the 10 new ids, titles and scenes are exactly:
  - `garden` CHROME BLOOM
  - `market` NIGHT MARKET
  - `tide` DATA TIDE
  - `ascent` SKYLINE ASCENT
  - `ghost` GHOST PROTOCOL
  - `orbit` LOW ORBIT
  - `arcade` INSERT COIN
  - `koi` KOI STREAM
  - `rain` ACID RAIN, CLEAR SKY
  - `key` MASTER KEY

  Each prophecy text is two short sentences in the existing tone.
- **SIGNAL BLEED:**
  - with `found.length >= 3`, a reading has a **25%** chance to be the next unseen bleed card;
  - the cards come in order: the 1st needs ≥3 found, the 2nd ≥6, the 3rd ≥9;
  - each is shown at most once, ever (`seenBleed`, persisted);
  - no bleed after the ending.
- **Ending:**
  - **Trigger:** the next scan after every *reachable* memory is found always gives `MIA // HER OWN FUTURE`. Once only
    (`ended`, persisted).
  - **Unreachable memories:** those this device can't reach (no mic → `voice`; no motion → `room7`, `ceiling`) are
    woven into the ending. Their lines are shown on the card and spoken, and they are marked found.
- **After the ending:**
  - the greeting is `GREETINGS.ended` and she calls herself Mia;
  - the home scene is dawn;
  - her hair warmth is 1;
  - normal predictions continue.
  - **Start over:** the result card shows a `START OVER` button after the ending reading. `?reset=1` still works.
- **No horror.** Bittersweet. "You were the first one who stayed."
- **Bleed look:** the existing glitch CSS on the card; Nova's `LOOKS.bleed` uses face `sad` and feel `shock`.
- **Cache busting:** `?v=` everywhere, including the new `predictions.js` and `scenes.js`.

## Review Focus

1. **Ending on a device with no sensors (desktop, everything denied).** `voice`, `room7` and `ceiling` are
   unreachable. The ending must still come once the rest is found, and their lines must appear in it. Test in Task 4
   (mind) and Task 6 (e2e).
2. **After the ending.** No second ending, no bleed, no hint, no stillness memory. A reload greets as Mia with the dawn
   home. Test in Task 1 (choose) and Task 6.
3. **A bleed never repeats,** across reloads too, and never comes before 3 memories are found. Test in Tasks 1 and 2.
4. **The ending card on a small phone (375×667).** The whole reading can be read (the card scrolls), and `START OVER`
   and `SCAN AGAIN` can be reached. Test in Task 6.
5. **Leaving the ending early.** Pressing SCAN AGAIN while the ending voice chain plays stops it. No woven line plays
   over the next reading. Muted: the chain completes silently and the card still shows everything. Test in Task 6.

---

### Task 1: predictions.js — data and the choice

**Files:**
- Create: `predictions.js`
- Modify:
  - `app.js`: remove `PREDICTIONS`, `LEGENDARY`, `ALL`, `choose`; import them from `predictions.js`;
  - `tools/voice/lines.mjs`: also collect readouts;
  - `tests/unit/voice-lines.test.mjs`: readouts covered.
- Test: `tests/unit/predictions.test.mjs`

**Interfaces:**
- **Produces:**
  - **Data arrays:** `PREDICTIONS` (the 10 existing plus the 10 new, normal), `LEGENDARY`, `BLEED` (3), `ENDING`.
  - **Each entry:** `{ id, title, scene, accent, accent2, text, look?, legendary?, bleed?, need?, ending? }`.
    - `look` is the Nova `LOOKS` key. It defaults to `legendary` for legendary entries and to `id` otherwise. Bleeds
      use `'bleed'` and the ending uses `'mia'`.
  - **`ALL`:** all of the above, for `?p=<id>`.
  - **`readout(p)`:** returns `` `${p.title}. ${p.text}` ``.
  - **`allReadouts()`:** `[{ text, say }]` for every entry.
  - **`choosePrediction({ seed, lastId, found = 0, seenBleed = [], ended = false, endingReady = false, forceLegendary = false })`:**
    1. if `!ended && endingReady`, returns `ENDING`;
    2. if `!ended`, the next unseen bleed `b` in order has `b.need <= found`, and `((seed >>> 20) % 100) < 25`,
       returns `b`;
    3. otherwise the existing legendary/normal logic, over the 20 normal predictions, never `lastId` twice.
- **Content in this task:** only the moved existing entries. `BLEED`, `ENDING` and the 10 new entries come in Task 3.
  Until then they are empty arrays / `null`, guarded in `choosePrediction`.

- [ ] **Step 1: Write failing tests:**
  - `readout is title. text`;
  - `existing 10 + 3 legendary keep ids and texts`: pin a few texts verbatim, e.g. wealth's;
  - `choose never repeats lastId over 1000 seeds`;
  - `legendary about 5%`;
  - `forceLegendary`;
  - `ending wins when endingReady and not ended`;
  - `no ending when ended`;
  - `bleeds: none below 3 found; in order; seen ones skipped; ~25% at found 3 over 2000 seeds (20–30%); none after ended`.

  Use stub arrays injected via an optional `{ pools }` argument so these tests run before Task 3's content exists:
  `choosePrediction(opts, pools = { PREDICTIONS, LEGENDARY, BLEED, ENDING })`.
- [ ] **Step 2:** `node --test tests/unit/predictions.test.mjs` → FAIL (module missing).
- [ ] **Step 3:** Implement. Rewire `app.js` to use `choosePrediction` with
  `found: progress.found.length, seenBleed: progress.seenBleed, ended: progress.ended, endingReady: false` (Task 6
  wires the real value). Use `readout(pred)` in `showResult`. `lines.mjs` collects `allReadouts()` too, and the voice
  test checks them.
- [ ] **Step 4:** `npm test` → PASS. All existing readouts already have clips. `node tests/e2e/acts.cjs` and
  `stage1.cjs` → all passed (a reading still works).
- [ ] **Step 5:** Commit `predictions: data and choice in their own module`.

### Task 2: progress — seen bleeds and the ending

**Files:**
- Modify: `progress.js`
- Test: `tests/unit/progress.test.mjs`

**Interfaces:**
- **Produces:**
  - `progress.seenBleed: string[]` (a copy);
  - `progress.markBleed(id)` saves;
  - `progress.setEnded()` saves `ended: true`;
  - `progress.reset()` clears both.

- [ ] **Step 1: Write failing tests:**
  - `markBleed persists and is idempotent`;
  - `setEnded persists`;
  - `reset clears ended and seenBleed`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `progress: seen bleeds and the ending`.

### Task 3: Content — ten predictions, three bleeds, the ending, looks

**Files:**
- Modify:
  - `predictions.js`: the 10 new entries, `BLEED`, `ENDING`;
  - `story.js`: `GREETINGS.ended`, `ENDING_WOVEN`;
  - `nova.js`: `LOOKS` for the 10 new ids plus `bleed` and `mia`.
- Test: `tests/unit/predictions.test.mjs`, `tests/unit/story.test.mjs`

**Interfaces:**
- **Produces:**
  - **`BLEED`:** 3 entries, ids `bleed1`, `bleed2`, `bleed3`, with `need` 3, 6 and 9, `bleed: true`,
    `scene: 'bleed'`, `look: 'bleed'`.
    - Titles: `SIGNAL BLEED // 01`, `// 02`, `// 03`.
    - Texts: her past glimpsed as if it were a stranger's future (the form she signed and Kai at her sleeve; Room 7
      and the visits stopping; the name tag MIA). Each ends with her catching herself, e.g. `…WAIT. THAT'S NOT YOURS.`
    - At most 3 sentences plus the catch.
  - **`ENDING`:** `{ id: 'mia', title: 'MIA // HER OWN FUTURE', scene: 'dawnfall', look: 'mia', ending: true }` plus
    `text`. The text is the spec §5 ending in her voice, 5–7 short sentences, ending with
    `YOU WERE THE FIRST ONE WHO STAYED.`
  - **`ENDING_WOVEN`** (in `story.js`): one short framing line per memory that can be unreachable (`voice`, `room7`,
    `ceiling`). Example: `YOU NEVER GOT TO HEAR THIS ONE:`. The memory's own lines (which already have clips) follow
    it. `allTexts()` covers these lines.
  - **`GREETINGS.ended`:** `HI. IT'S ME, MIA. PUT YOUR FINGER ON THE GLASS.`
  - **`LOOKS`:** entries for `garden market tide ascent ghost orbit arcade koi rain key bleed mia`. Each has a face, a
    feel and colours matching the prediction's accent. `bleed` = `{ face: 'sad', feel: 'shock', … }`;
    `mia` = a soft smile, warm colours.

- [ ] **Step 1: Write failing tests:**
  - `20 normal predictions with unique ids; the 10 new ids/titles/scenes exactly as Global Constraints`. The new
    scenes are `garden market tide ascent ghost orbit arcade koi rain key`; `scene` equals `id`.
  - `bleeds: 3, need 3/6/9, scene bleed, look bleed`.
  - `ending: id mia, title, scene dawnfall, last sentence`.
  - `every text ≤ 2 sentences for normal predictions`.
  - `ENDING_WOVEN has voice, room7, ceiling and allTexts covers them and GREETINGS.ended`.
  - `every look id used by predictions exists in nova.js LOOKS`. Read `nova.js` as text and check each `look` key
    appears as `<key>: {` inside the `LOOKS` block. nova.js imports three, so do not import it.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Write the content.
- [ ] **Step 4:** `npm test` → PASS, except voice coverage for the new texts (Task 7). Ledger it as expected.
- [ ] **Step 5:** Commit `predictions: ten new futures, three signal bleeds, her own future`.

### Task 4: Mind — what this device can't reach; the ended state

**Files:**
- Modify: `mind.js`
- Test: `tests/unit/mind-story.test.mjs`

**Interfaces:**
- **Produces:**
  - `mind.unreachable(): string[]`: ids of unfound memories whose `route()` is `null` (stage 2's `route`).
  - `mind.endingReady(): boolean`: `progress` is not ended and every memory is found or unreachable.
  - **When `progress.ended`:** no stillness memory, no hints. Everything is found anyway, so this is a guard.

- [ ] **Step 1: Write failing tests:**
  - `unreachable lists voice/room7/ceiling with no mic and no motion; empty with all senses`.
  - `endingReady false until every reachable memory is found`: avail with nothing, found = the 7 reachable →
    true; with 6 → false; with all senses and 7 found → false.
  - `endingReady false once ended`.
  - `ended: no hints over 20 minutes`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → mind tests PASS.
- [ ] **Step 5:** Commit `mind: unreachable memories and the ending`.

### Task 5: scenes.js — thirteen new scenes

**Files:**
- Create: `scenes.js`
- Modify: `app.js` (merge into `SCENES`)
- Test: `tests/unit/scenes.test.mjs` (move the layers test's fake ctx into `tests/unit/fakectx.mjs` and use it in both)

**Interfaces:**
- **Consumes:** an env from `app.js`:
  `{ ctx, W: () => W, H: () => H, FY: () => FY(), rand, clear, fade, TAU, layers: () => layers, found: () => progress.found }`.
- **Produces:** `makeScenes(env)` returns `{ garden, market, tide, ascent, ghost, orbit, arcade, koi, rain, key, bleed, dawnfall, dawn }`.
  - Each is a factory returning `{ init(), draw(dt, t) }`, as the existing `SCENES` entries do.
  - **Scene art** (builder's call within these concepts):
    - `garden`: neon flowers on circuit stems;
    - `market`: lanterns, stalls, drifting price glyphs;
    - `tide`: waves of bits under a moon;
    - `ascent`: an elevator rising past city floors;
    - `ghost`: a dissolving silhouette and fresh-start particles;
    - `orbit`: a planet rim, a satellite and the dawn terminator;
    - `arcade`: a pixel paddle and falling blocks;
    - `koi`: koi with ripples;
    - `rain`: rain on glass clearing to stars;
    - `key`: a rotating wireframe key unlocking rings.
  - **`bleed`:** a red-shifted glyph rain with horizontal tear bands. It draws the found memory layers at full
    strength (`env.layers().draw`) through the tears.
  - **`dawnfall`:** the room (window frame, ceiling strips, chair) fading out as a dawn gradient sky rises, over
    about 8 s.
  - **`dawn`:** the post-ending home. Warm glyph rain (pinks and golds) over a soft dawn gradient. It keeps the
    `intensity` property, so the ritual energy still works.

- [ ] **Step 1: Write failing tests:**
  - `all 13 scenes init and draw 300 frames (dt 16) at 390×844 and 1280×800 without throwing`;
  - `each scene draws something every frame`: the call count grows;
  - `dawn has intensity`;
  - `300 frames of each scene issue < 15 ms of JS per frame in node` (smoke only).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `scenes.js`. In `app.js`, run `Object.assign(SCENES, makeScenes(env))`.
  `SCENES.home` returns `dawn` when `progress.ended`.
- [ ] **Step 4:** `npm test` → PASS. Then `?p=garden` and the other new ids each render in a browser without page
  errors. Check this with a quick loop in the Task 6 e2e.
- [ ] **Step 5:** Commit `scenes: ten new futures, signal bleed, dawn`.

### Task 6: App — bleed card, the ending, dawn, start over

**Files:**
- Modify: `app.js`, `index.html`, `style.css`
- Test: `tests/e2e/stage3.cjs` (new)

**Wiring:**
- **Choosing:** `completeScan` passes `endingReady: mind.endingReady()` and the progress state to `choosePrediction`.
- **Bleed:**
  - the card gets class `bleed` (glitch CSS: reuse `.glitch` on the title and a red accent);
  - `progress.markBleed(id)` runs at reveal.
- **The ending:**
  - the card gets class `ending`: smaller type, `max-height` with scrolling inside the card;
  - **Woven memories** (`mind.unreachable()` at reveal time): a paragraph per memory below the text, with the
    `ENDING_WOVEN` line followed by that memory's lines;
  - **Voice:** the readout, then each woven line in order. Chain them through `Audio.line(text, next)`, guarded by
    the `run` token so `goHome` stops the chain. When muted or locked, `Audio.line` returns false and the chain moves
    on;
  - **Saving:** `progress.add(id, true)` for the woven ids, then `progress.setEnded()`;
  - **Background:** `layers.set(progress.found)`;
  - **Warmth:** `Nova.setWarmth(1)`;
  - **Start over:** show `#restart` (`START OVER`) next to `SCAN AGAIN` once the reading has typed out.
    `#restart` → `progress.reset()` then `location.replace` to the same URL with `reset=1` removed (a reload without
    params).
- **Home:** after the ending it is the `dawn` scene. That is already handled by `SCENES.home` in Task 5.
- **Greeting:** `greet()` uses `GREETINGS.ended` when `progress.ended`.
- **`?p=mia` and `?p=bleed1`:** they jump to those readings for testing (existing `?p` behaviour, via `ALL`). They
  don't change progress.

- [ ] **Step 1: Write failing e2e `tests/e2e/stage3.cjs`:**
  - **New scenes:** for each of the 10 new ids, `open('?p=<id>&test=1')` in one page via `goto`. The card title equals
    the title, and there are no page errors.
  - **Bleed:** seed storage `{ found: [window, kai, blackout], visits: 1, media: 'declined' }`. Set
    `window.__forceBleed = true` (honoured only with `?test=1`: the 25% roll passes), then do one real scan.
    - The card has class `bleed` and the title is `SIGNAL BLEED // 01`.
    - After reload, `__progress.seenBleed` deep-equals `['bleed1']`.
  - **Ending on a sensorless browser:** seed the 7 reachable memories (all but `voice`, `room7`, `ceiling`) on the
    http origin (no mic, no motion).
    - One scan → the title is `MIA // HER OWN FUTURE`.
    - The card contains the woven framing lines and the first line of `voice`, `room7` and `ceiling`.
    - `__progress.ended === true` and `found.length === 10`.
    - `#restart` is visible after the reading.
  - **After the ending:**
    - SCAN AGAIN → the home scene is `dawn` (expose `window.__sceneKey` with `?test=1`);
    - the next scan is not the ending;
    - reload → `__greeting` after waking equals `GREETINGS.ended` text/say.
  - **Small phone:** a 375×667 context on the ending card. The card's `scrollHeight > clientHeight` or everything
    fits. `#again` and `#restart` have bounding boxes inside the viewport after scrolling the card to its end.
  - **Leaving early:** during the ending's voice chain, click `#again`. Within 3 s no woven text line is playing
    (`NeonAudio.speaking` false after 1.5 s), and the state is idle.
  - **Start over:** `#restart` → after reload `__progress.found` is `[]`, `ended` is false, and the scene is `home`.
  - No page errors.
- [ ] **Step 2:** `node tests/e2e/stage3.cjs` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run every e2e file (`stage3 stage2 stage1 lines acts debug review review2`) → all passed.
- [ ] **Step 5:** Commit `app: signal bleed, her own future, dawn, start over`.

### Task 7: Voice

- [ ] **Step 1:** `node tools/voice/lines.mjs > <scratch>/new-lines.json`. Expected: the 10 new readouts, 3 bleeds,
  the ending, the 3 woven lines and the ended greeting, about 18 in all. Fix the spoken forms (`Mia`, `Kai`,
  `Room 7`, the ellipsis case, `//` read as a pause: say `Signal bleed. 01` → `Signal bleed, zero one`).
- [ ] **Step 2:** Render the clips, run `python3 tools/visemes.py voice`, and check loudness (±3 LU of −21.9 LUFS).
- [ ] **Step 3:** Bump the `lines.json` and `visemes.json` `?v=` in `audio.js`.
- [ ] **Step 4:** `npm test` → all PASS.
- [ ] **Step 5:** Commit `voice: readouts for new futures, bleeds and the ending`.

### Task 8: Ship

- [ ] **README:**
  - the 20 predictions;
  - SIGNAL BLEED;
  - the ending;
  - `START OVER`;
  - `predictions.js` and `scenes.js` in the file list;
  - `?p=` ids, including `mia` and `bleed1..3`.
- [ ] **Bump `?v=`:** index.html, all imports (`predictions`, `scenes` too), debug.js and nova.js.
- [ ] **Tests:** `npm test` and every e2e → all pass.
- [ ] **Deploy:** commit, push `hologram-girl`, and wait for the Pages run to succeed.
