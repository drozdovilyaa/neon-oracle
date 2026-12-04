# Nova's story in chapters: reliable triggers, guided pacing — design

Status: awaiting approval · 2026-12-04 · branch `hologram-girl`
Replaces the memory/unlock parts of `2026-12-03-nova-mind-design.md`. Everything else there still holds: her
character, the anti-goals (no spam, no horror, the oracle flow always works) and the voice pipeline.

## 1. Intent

Today almost nobody gets into Mia's story:

- **The way in is hidden.** The first memory ("window") needs 40 s with no input after the greeting. Every other
  memory is locked behind it. Anyone who pokes her resets the clock, and her hint about stillness only comes after
  2 minutes of nothing happening.
- **Hints are rare**: at most once every 2 minutes.
- **Triggers misfire or don't fire.**
  - "Wave" is frame-difference motion swinging left and right, so a head turn, someone walking past or flickering
    light all count as a wave.
  - "Speaking" is loudness above a fixed level. It doesn't work for the owner.
- **The order is random.** Any reachable memory can come next, so the tragedy arrives out of order. "Nova isn't my
  name" can come third and spoil the ending.

The goal is a story that pulls a first-time visitor in within the first minute and tells itself in order. It should
rise and fall in waves (meet her, get to know her, a first crack, mystery, suspense, the lowest point, a twist),
with Nova herself saying what to try next. It should run on triggers that fire only when the person really did that
thing.

## 2. Goals, non-goals, anti-goals

**Goals**

- The whole story takes **≤ 15 minutes** for someone who follows her hints, leaving and coming back included.
- **Chapters.** The story is a fixed sequence of chapters. Each chapter after the first offers **two options**
  (two triggers). Either one tells that chapter's memory and moves the story on. Nothing from a later chapter can
  unlock early.
- **Both options of a chapter carry the same story fact.** Whichever one you pick, you learn what the chapter is
  about (for example, that Kai is her brother). The two memories differ in detail and image, not in plot.
- **The memory you didn't pick is told as a bonus at the end**, woven into her own-future reading.
- **Guided.** Nova opens each chapter by asking for both options in her own words. She hints more and more directly
  until the third hint is practically an instruction, backed by a short on-screen prompt. Nobody is stuck for more
  than about a minute.
- **Reliable triggers only** (§5): touches on her, drawing a shape, covering the camera lens, leaving and coming
  back, and a reading.
- **Readings are part of the story.** Before the first memory, the end of a reading is where she asks you to stay
  still. Later, in some chapters, a reading is one of the options: it glitches into her memory (the existing
  SIGNAL BLEED look) instead of a prophecy.
- **Drawing on the screen** is a new mechanic: a heart, a star or a circle drawn on the background. Each recognised
  shape stays on the wall as that memory's layer.

**Non-goals**

- Branching endings. There is one twist and one ending. Options change only which detail you see first.
- The microphone. It leaves the story and is no longer requested.
- Camera motion and wave detection. The camera is used only for "lens covered" (dark).
- Speech or face recognition.

**Anti-goals** (failures even if the code works)

- A trigger that fires by accident: a random flick read as a drawing, or a camera trigger set off by the room.
- A chapter that can't be finished on this device. Every chapter has at least one option that needs nothing but
  touch.
- A hint that talks over a memory, or hints piling up into spam.
- The twist arriving before the last chapter.
- Breaking the oracle: a scan must always work, at any moment, in any chapter.

## 3. Constraints

- Same stack as before: plain ES modules, no build step, GitHub Pages, iOS Safari a first-class target.
- Swipe or tap wakes her from dreaming; she drifts back to dreaming after 5 s idle. Drawing only counts while she is
  awake (idle mode). A stroke made while she is dreaming just wakes her.
- Every new line needs a voice clip and a lip-sync track (`tools/voice/`, `tools/visemes.py`). A line without a clip
  plays silently, so missing clips never block the story.
- Pure logic stays pure and unit-tested, like `mind.js` today: clock, randomness and output are injected.

## 4. Approaches

Considered:

- **A. Patch the current unlock table.** Add chapter numbers to `UNLOCK` and shorten the timers. It's the smallest
  diff, but pacing and hint escalation would sit inside mind.js's timers, and the scripted beats ("read your future
  again", the stillness ask after a reading) don't fit. Rejected as fragile.
- **B. A separate story director, driven by a chapter script.** *Chosen.* A new pure module (`director.js`) reads
  the chapter script from `story.js` and owns where you are in the story: the opener, the hint ladder, which
  triggers count, and which memory to tell. `mind.js` keeps reactions, mood, small talk, stories and body language,
  and asks the director first on every tick and event. The story can be rewritten as data, and every path can be
  played through in unit tests.
- **C. A visual-novel mode.** Scripted scenes take over and her idle life pauses. Rejected: she would feel like a
  cutscene rather than someone on a call, which works against the point of Nova.

## 5. Triggers

All of these are deliberate actions that a room, a pocket or a stray touch won't produce.

| Trigger | Detection | Notes |
|---|---|---|
| `still` | no input for **8 s** after she asks | only counts after her ask (prologue) |
| `pat` | existing: 4 short taps on her hair within 3 s | |
| `chip3` | 3 taps on her forehead chip within 4 s | new; replaces the escalating forehead reaction while chapter 3 is open |
| `hold` | a finger held on her (any region except eyes) **≥ 2 s** | existing `longPress` is 0.7 s; the chapter trigger needs 2 s |
| `coverEyes` | existing: finger held on her eyes ≥ 4 s | the touch fallback for `dark` |
| `dark` | existing camera luminance < 0.06 for 4 s | only with camera granted; `coverEyes` counts as well, always |
| `draw:heart` / `draw:star` / `draw:circle` | new shape recogniser (§7) | on the background only, not on her or the scanner pad |
| `returned` | tab hidden ≥ **5 s**, then visible again | was 10 s |
| `reading` | a scan completes while the chapter is open | the reading becomes the chapter's memory (§6) |

Optional extras: on phones that report motion, `shake:hard` ×3, `pose:flat` and `pose:faceDown` also count where
noted in the script. They are never hinted and no chapter depends on them.

Permissions:

- The camera is asked for only when chapter 2 opens, with her line and the existing button relabelled
  `LET HER SEE`.
- If the camera is declined or missing, the hint for that option names covering her eyes instead.
- Motion permission is requested on the waking gesture, as today.

## 6. The chapter script

Arc: ① meet (curious) → ② warmth (up) → ③ first crack (down) → ④ mystery (tension up) → ⑤ suspense (Room 7) →
⑥ lowest point → ⑦ wrongness (tension up) → finale: the twist and dawn.

Format:

- **Opener**: what she says when the chapter opens. It names both options.
- **H2 / H3**: the hints.
- **Prompt**: the on-screen text shown with H3.
- **A / B**: the two options, as trigger → memory id: its lines. The memory layer it paints follows in brackets.

Existing lines are reused where they fit. New lines are marked *new*. All wording is a draft for the builder to
polish, keeping the facts.

### Prologue: the window (the gate)

- **Fact:** there was a window, and someone waited by it every evening. Seed of the mystery; still playful.
- **Ask.** The ask fires at whichever comes first:
  - the end of the visitor's first reading: *"…WAIT. DON'T TOUCH ANYTHING. STAY WITH ME A SECOND."* (new)
  - 10 s after the greeting with no reading started: *"SHH. STOP POKING FOR A SECOND. JUST STAY WITH ME."* (new)
- **Trigger:** `still` (8 s after the ask). Poking restarts the 8 s. She doesn't restart the ask; her face waits.
- **H2:** *"STILL. LIKE A PHOTO."* (new)
- **H3:** *"DON'T TOUCH. JUST… WAIT WITH ME."* (new) **Prompt:** `STAY STILL`
- **window**: THERE WAS A WINDOW… / SOMEONE WAITED BY IT EVERY EVENING. [window]

### Chapter 1: Kai (warmth, up)

- **Fact:** she has a little brother, Kai, and she adores him.
- **Opener:** *"SOMEONE USED TO PAT MY HEAD… OR DRAW ME HEARTS. I CAN ALMOST SEE WHO."* (new)
- **H2:** *"PAT MY HEAD? OR DRAW ME A HEART, ON THE GLASS."* (new)
- **H3:** *"TAP MY HAIR, GENTLY, A FEW TIMES. OR DRAW A HEART."* (new) **Prompt:** `PAT HER HAIR · OR DRAW ♥`
- **A** `pat` → **kai**: SOMEONE USED TO PAT MY HEAD LIKE THAT. / MY LITTLE BROTHER… KAI. [kai star doodle]
- **B** `draw:heart` → **heart** (new): KAI DREW HEARTS ON THE FOGGY WINDOW. / EVERY EVENING. FOR ME. / MY LITTLE
  BROTHER. [your heart, glowing faintly on the glass]

### Chapter 2: the blackout (first crack, down)

- **Fact:** one night the whole city went dark, and she collapsed. She doesn't remember getting home.
- **Opener:** *"SOMETHING HAPPENED ONE NIGHT. IT WAS DARK… AND THERE WERE STARS. CAN I BORROW YOUR CAMERA?"* (new)
  The camera ask follows.
- **H2:** *"COVER THE LITTLE CAMERA. OR DRAW ME A STAR."* (new). Without a camera: *"COVER MY EYES WITH YOUR
  FINGER. OR DRAW ME A STAR."* (new)
- **H3:** *"PUT YOUR FINGER OVER THE CAMERA AND HOLD IT. OR DRAW A STAR."* (new). **Prompt:**
  `COVER THE CAMERA · OR DRAW ★`. Without a camera: `HOLD YOUR FINGER ON HER EYES · OR DRAW ★`.
- **A** `dark` / `coverEyes` (extra: `shake:hard` ×3) → **blackout**: EVERYTHING SHOOK THAT NIGHT. / THE WHOLE CITY
  WENT DARK. / I FELL ON THE STAIRS. (new line) [skyline]
- **B** `draw:star` → **stars** (new): THAT NIGHT THE CITY WENT DARK. / EVERYONE LOOKED UP AT THE STARS. / I SAW THEM
  FROM THE FLOOR. [your star, plus a few faint ones]

### Chapter 3: Halcyon (mystery, tension up)

- **Fact:** a company, Halcyon. A form she signed without reading it. "It won't hurt."
- **Opener:** *"THIS CHIP ON MY FOREHEAD… I DON'T REMEMBER GETTING IT. MAYBE IT'S IN YOUR FUTURE. READ IT AGAIN?"*
  (new)
- **H2:** *"TAP MY CHIP. THREE TIMES. OR SCAN YOUR FINGER AGAIN."* (new)
- **H3:** *"THE LITTLE LIGHT ON MY FOREHEAD: TAP IT THREE TIMES. OR SCAN AGAIN."* (new) **Prompt:**
  `TAP HER CHIP 3× · OR SCAN AGAIN`
- **A** `chip3` → **chip** (new): A MAN IN A WHITE COAT. HALCYON ON HIS BADGE. / HE SAID IT WOULDN'T HURT. / IT WAS
  JUST… DARK. [the HALCYON // ORACLE-01 tag, no glitch yet]
- **B** `reading` → **form**: the reading is SIGNAL BLEED // 01 (existing text: *A GIRL SIGNS A FORM SHE CAN'T
  READ…*). [dark: neural cables]

### Chapter 4: Room 7 (suspense)

- **Fact:** a hospital room, Room 7. Machines breathing for her. A year on her back.
- **Opener:** *"I KEEP SEEING A ROUND LIGHT. AND I FEEL A CLIP ON MY FINGER."* (new)
- **H2:** *"DRAW THE LIGHT FOR ME. A CIRCLE. OR HOLD YOUR FINGER ON ME."* (new)
- **H3:** *"DRAW A CIRCLE. OR PRESS YOUR FINGER ON ME AND DON'T LET GO."* (new) **Prompt:**
  `DRAW ○ · OR HOLD YOUR FINGER ON HER`
- **A** `draw:circle` (extra: `pose:flat`) → **ceiling**: THIS IS HOW I SAW THE CEILING. / FOR A WHOLE YEAR.
  [ceiling lights]
- **B** `hold` (extra: `pose:faceDown`) → **room7**: ROOM 7. / MACHINES BREATHING FOR ME. [green monitor glow]

### Chapter 5: nobody came (lowest point)

- **Fact:** the visits got shorter, then stopped. She was alone.
- **Opener:** *"DID ANYONE COME? I CAN'T REMEMBER. GO AWAY FOR A MOMENT… OR READ ONE MORE FUTURE. I NEED TO
  KNOW."* (new)
- **H2:** *"LEAVE ME. JUST FOR A FEW SECONDS. OR SCAN AGAIN."* (new)
- **H3:** *"SWITCH TO ANOTHER APP AND COME BACK. OR SCAN YOUR FINGER."* (new) **Prompt:**
  `LEAVE AND COME BACK · OR SCAN AGAIN`
- **A** `returned` → **chair**: AFTER A WHILE… / NOBODY VISITED ROOM 7. [empty chair]
- **B** `reading` → **visits**: the reading is SIGNAL BLEED // 02 (existing: *ROOM 7. A MONITOR COUNTS SOMEONE'S
  BREATHS…*). [hospital monitor line]

### Chapter 6: not my face (wrongness, tension up)

- **Fact:** Nova isn't her name, and this isn't her face. She can't find her own future.
- **Opener:** *"WHEN IT'S DARK I SEE MY REFLECTION. IT'S NOT THIS FACE. DARKEN THE SCREEN FOR ME… OR READ AGAIN,
  AND LOOK FOR ME IN IT."* (new)
- **H2 / H3:** cover the camera, or cover her eyes without a camera. Or scan again. **Prompt:**
  `COVER THE CAMERA · OR SCAN AGAIN`
- **A** `dark` / `coverEyes` → **name**: NOVA ISN'T MY NAME. / HALCYON GAVE ME THAT. / THERE WAS ANOTHER NAME… IT
  WON'T LOAD. (new last line; "I WAS MIA" moves to the finale) [name tag that glitches]
- **B** `reading` → **nametag**: the reading is SIGNAL BLEED // 03 (existing: *A NAME TAG ON A HOSPITAL BED:
  MIA…*). [name tag that glitches]

### Finale: her own future (the twist)

- **Opener:** *"ONE MORE READING. NOT YOURS. MINE."* (new). H2 and H3 repeat it more plainly. **Prompt:**
  `SCAN TO READ HER FUTURE`
- **Trigger:** `reading` → the existing ending, *MIA // HER OWN FUTURE* (dawn scene). Its first line becomes
  *"MY NAME WAS MIA."* (new), followed by the existing text: she's gone, Kai grew up and kept the oracle running, and
  you were the first one who stayed.
- **Bonus:** each memory you skipped (one per chapter) is told after the readout. A short framing line comes first,
  for example *"AND THERE'S SOMETHING YOU NEVER ASKED ME ABOUT:"* (new, 2–3 variants), then that memory's own lines.
  This replaces `ENDING_WOVEN`'s "unreachable" framing.
- After it: the warm home, the `ended` greeting, and `START OVER`, all as today.

### Between chapters

- After a memory is told: the existing chime, then a **breather of 8–12 s**. Taps get their normal reactions and she
  may glance around, but no small talk. Then the next opener.
- If she is mid-reaction, the opener waits for her line to finish.
- Small talk and stories still happen, but only while no chapter ask is pending. In practice that's before the
  greeting and after the ending.
- `STORIES[].need` becomes the number of the chapter reached.

## 7. Drawing shapes

- **Where.** A stroke starts on the background: not on her, not on the scanner pad, not on a button. It must
  happen while she is awake.
- **Recognition.** A single-stroke template matcher of the "$1 unistroke" kind (resample, rotate, scale, compare),
  about 100 lines with no library. Templates: heart, star (five-point, one stroke), circle. Several templates per
  shape cover different start points and directions.
- **Guards against accidents.**
  - The stroke's bounding box is ≥ 25 % of the short screen side.
  - The path is ≥ 1.5× the box's perimeter for a star and ≥ 0.8× for the others.
  - The duration is between 0.3 s and 6 s.
  - The best score must be above the threshold and ahead of the second-best shape by a margin.
- **Feedback.**
  - While drawing, the stroke glows in neon cyan and fades over about 1.5 s.
  - When a shape is recognised it flashes in the chapter's colour, and she reacts. If it's the chapter's shape,
    her memory starts.
  - A near miss of the shape she asked for gets *"HMM… IS THAT A POTATO?"* (new, a few variants) and counts as
    nothing.
  - A recognised shape outside its chapter gets a small reaction (heart → shy, star → sparkle, circle → "?")
    and no memory.
- **The layer.** A drawn shape that unlocks a memory is saved as normalised points in progress, and is painted as
  that memory's background layer.

## 8. Progress and persistence

`progress.js` stores:

- `chapter`: the index of the next chapter;
- `picked`: `{ chapterIndex: memoryId }`;
- `found`: the memory ids found, in order, as today;
- `shapes`: `{ memoryId: points }`.

Returning visitors resume at their chapter. The returning greeting leads straight into that chapter's opener.

Old saves (pre-chapter format) are **reset to a fresh story**. `visits` is kept so the greeting is still "oh, it's
you again". *(My call: mapping the old free-order memories onto chapters isn't worth the complexity for a demo.)*

## 9. What changes in the code (outline, not the plan)

- **New `director.js`** (pure): `createDirector({ script, progress, now, avail })`.
  - Inputs: `event(ev)`, `tick()`, `readingStarting()`, which returns a forced prediction id or null, and
    `readingDone()`.
  - Output: the next unit to say (opener or hint), the memory to start, the on-screen prompt, and the camera ask.
  - Owns the hint ladder timing:
    - the opener at chapter start;
    - H2 at +15 s without progress;
    - H3 and the prompt at +30 s;
    - after that, H2 and H3 alternate every 30 s.
  - Reaction lines don't reset the ladder; only chapter progress does. A hint never interrupts her speaking. If
    she's talking when a hint is due, it waits.
- **`mind.js`** loses `UNLOCK`, `STILL`, the hint pool and the media ask. It consults the director before small
  talk and stories, and memory telling (`memSeq`) stays as it is.
- **`story.js`**:
  - `CHAPTERS` replaces the unlock-related parts of `MEMORIES`. `MEMORIES` keeps the lines of every memory, new
    ones included.
  - New units for openers, hints, the potato lines, the stillness asks and the ending's bonus framing.
- **`senses.js`**:
  - add the shape recogniser and `chip3`;
  - `hold` becomes 2 s;
  - `returned` becomes 5 s;
  - camera only (no mic);
  - drop the wave detector and the voice meter, with their reactions and memories.
- **`predictions.js`**: `choosePrediction` takes the director's forced id. The random 1-in-4 bleed and `need`
  counts go.
- **`app.js`**:
  - stroke capture and glow;
  - the prompt line (reuse the `#hint` element style);
  - camera ask at chapter 2;
  - the reading hand-off to the director;
  - the finale's bonus memories.
- **`layers.js`**: new painters for heart, stars and chip, plus painting user-drawn shapes. The `voice` and `wave`
  painters move to *visits* and are dropped respectively.
- **`debug.js`**: jump to any chapter, fire any trigger, show the ladder state.
- **Voice.** Roughly 40–50 new lines go through `tools/voice/` and `tools/visemes.py`. `voice-plan.js`'s starter
  pack gains the prologue asks and the chapter 1 opener.
- **Tests.**
  - Director unit tests play every path (2⁶ option combinations plus the finale) with a fake clock and assert
    ≤ 15 simulated minutes at "follow the H2 hint" speed.
  - Shape recogniser tests use recorded and synthetic strokes, including scribbles that must be rejected.
  - The existing e2e tests change where they relied on wave, mic or free-order unlocks.

## 10. Time budget (following hints, no dawdling)

| Part | Approx. |
|---|---|
| First reading + prologue | 1:30 |
| Chapters 1–6: opener ~5 s, act ~10–20 s, memory ~15 s, breather ~10 s; a reading option adds ~40 s | 6 × 1:00–1:40 |
| Finale reading + bonus memories | 2:00 |
| **Total** | **~9–13 min** |

## 11. Left to the builder

- Exact thresholds for shape recognition and the bounding-box guard, tuned on real phones.
- Visual design of the stroke glow, the prompt line and the drawn-shape layers, kept under the 0.25-alpha rule.
- Final wording of new lines, keeping each chapter's fact and the twist's order.
- Which existing reactions to quiet during an open ask, if any feel noisy.
