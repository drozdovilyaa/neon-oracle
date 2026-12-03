# Nova's mind: character, interactions, hidden story — design

Status: awaiting approval · 2026-12-03 · branch `hologram-girl`

## 1. Intent

Today Nova feels like a loop. While idle she switches behaviour every 3–6 s, and most behaviours fire a random
emotion and often a phrase. The result reads as spam.

The goal is to make her feel like a person:

- a stable character who is mostly calm and sometimes says nothing for a long while;
- reactions that follow from what *you* do to her: taps, shakes, your voice, the camera, how you hold the phone;
- a hidden mystery with a tragedy that you uncover over about **30 minutes** of curious play.

The player should be rewarded for observing her and trying things. Page weight does not matter; involvement does.

## 2. Goals, non-goals, anti-goals

**Goals**

- One "mind" decides what Nova does. **Silence is the default.** Emotions only follow a cause: an event, a story
  beat or her mood. They are never picked at random on a timer.
- **10 interactions.** Each has a repeatable reaction and unlocks one **memory**.
- **10 memories.** Together they tell the tragedy. Each one visibly changes the home background.
- The first memory comes almost for free within the first minute or two. After that the mechanic is obvious: poking at
  her changes her world.
- She gives in-character **hints** that point at actions (never at times of day), aimed at undiscovered interactions.
- Idle life: rare small talk, short **stories** ("futures I've seen"), long stretches of quiet.
- **Predictions:** 10 new normal predictions, each with a new canvas animation (23 in total). Story-tied "glitched"
  readings appear as memories are found. A final reading of *her own future* is the ending.
- About 150–250 new voice clips in af_heart, all with lip-sync.
- A **preloader** loads a starter pack. Everything else streams in the background.
- She **remembers** returning visitors: found memories persist, and she greets you differently.

**Non-goals**

- Speech recognition. The microphone gives loudness only.
- Showing the camera image, or face recognition.
- Branching dialogue choices.

**Anti-goals** (failures even if the code works)

- Spam: lines or emotions with no cause, or one event piling onto another.
- The tragedy visible at the start. The first minutes must feel like the playful oracle.
- Anything gated on time of day or on coming back days later. Time of day is small talk only ("late evening, huh?").
- Horror. It is sad and bittersweet, not scary. No gore and no jump scares.
- Breaking the oracle flow. Scanning a finger and getting a prediction must always work, at any moment.

## 3. Constraints (from the existing project)

- Plain HTML/CSS/JS ES modules, no build step, GitHub Pages. three.js r180 and three-vrm 3.6.1 are vendored.
  Cache busting is done with `?v=` (see README).
- The phone is the main target, iOS Safari included:
  - motion and orientation need `DeviceMotionEvent.requestPermission()` from a gesture;
  - audio is unlocked on a gesture;
  - `getUserMedia` needs HTTPS (Pages is HTTPS).
- Nova renders at ~30 fps and the page caps at 60 fps. New work must not drop that on a mid-range phone.
- Voice:
  - generated offline with the existing Kokoro af_heart pipeline (fp32, render at speed/1.12, then
    `asetrate=26880,aresample=24000` and the "C softer" EQ chain);
  - lip-sync from `tools/visemes.py`;
  - `voice/lines.json` maps normalised text to a clip id.
- Existing app states: `dreaming` (attract mode, entered after `?idle` seconds, 5 by default) → `idle` (awake, scanner
  shown) → `scanning` → `decrypting` → `trance` → `result`.

## 4. Approaches considered

- **A — a separate mind with the writing kept as data (chosen).** New modules: `story.js` (all content as data),
  `mind.js` (the director), `senses.js` (sensors to events). `nova.js` only acts. Easy to edit, pacing tuned in one
  place, extensible.
- B — extend the `BEH` table in `nova.js`. Fastest, but it is the source of today's spam and would become a tangle.
- C — an interactive-fiction engine (Ink/Yarn). Built for dialogue choices, not sensor-driven play. Adds a dependency
  and a compile step.

The user picked **A**.

## 5. The character and the story

**Surface:**

- Nova is the oracle in the network.
- She is playful, a bit sassy, curious about the person "on the call", and easily bored.
- She is quietly delighted when someone stays.
- She talks in short lines. She teases, but is never mean.

**The truth, revealed through memories:**

- Nova was a 17-year-old girl named **Mia**.
- In 2049 the corporation **Halcyon** ran *Project ORACLE*: a human mind uploaded into the network, because only a human
  mind can read futures.
- Mia volunteered because Halcyon promised to treat her little brother **Kai**.
- On the night of the upload a citywide blackout hit. The upload half-failed:
  - her mind ended up in the network;
  - her body stayed in hospital **Room 7**, breathing on machines.
- She can see everyone's future except her own. She reads strangers' futures looking for the one timeline where she
  wakes up.
- The last time she saw Kai, he waved through the glass and she didn't wave back. She thought she'd see him tomorrow.

**Ending** (final reading, "her own future"):

- There is no timeline where she wakes up. Her body was switched off long ago.
- Kai grew up, and kept this oracle running so she would never be alone. That is why the app exists.
- Her future, she finally sees, is the people who visit and stay. "You were the first one who stayed."
- The background resolves from rain to a dawn sky. Her colours come back. After this she calls herself Mia when you
  return.

Each memory must make sense on its own and in any order within its tier. Counting `found.length` drives the
background, not the memory id.

**Unlock order** (decided):

- Memory 1 (stillness) always comes first. It counts only after the first wake, so audio is unlocked by then.
- Light memories (2, 3, 4, 5, 6, 8) unlock after memory 1.
- Heavy memories (7 Room 7, 9 empty chair, 10 ceiling) need at least 4 memories found.
- Before an interaction's memory is available, the interaction still gives its repeatable reaction.

## 6. The 10 interactions → memories

Every interaction has a **reaction** that works every time (fun on its own) and an **unlock condition** that is harder.

| # | Interaction | Repeatable reaction | Unlock condition (builder may tune) | Memory (spoken, 1–3 lines) | Background layer |
|---|---|---|---|---|---|
| 1 | **Stillness** | none (silence is the point) | no input for ~40 s while dreaming or idle | "There was a window… someone waited by it every evening." | faint window frame behind the rain |
| 2 | **Pat her hair** (gentle taps on the hair region) | shy smile, blush | 4+ gentle taps on her hair within 3 s | "Someone used to pat my head like that. My little brother… Kai." | a child's star doodle drifting in the rain |
| 3 | **Shake the phone** | light shake → dizzy (spinning eyes or sway, "whoa…"); hard shake → angry | 3 hard shakes within ~10 s | "Everything shook that night. The whole city went dark." | city skyline that flickers to a blackout |
| 4 | **Cover the camera** | "Hey! Where did you go?" | camera dark for ~4 s | "They said it wouldn't hurt. It was just… dark. Like this." | thin neural cables in the background |
| 5 | **Talk to her** (mic) | loud → startled, covers ears; soft speech → leans in, listens | ~3 s of speech-level sound | "Say something again… you sound like him when he was scared." | faint ECG line, plus a hospital-monitor beep in the music |
| 6 | **Wave at the camera** | waves back (arm animation) or nods | side-to-side motion in the camera for ~1.5 s | "He waved at me through the glass. I didn't wave back. I thought I'd see him tomorrow." | a hand print on glass |
| 7 | **Phone face down** | voice only, from the dark: "…it's dark in here." | face down for ~5 s | "Room 7. Machines breathing for me." | soft green monitor glow |
| 8 | **Scan several times** | each new scan: "you again?", teasing | 3 completed scans in one visit | "Nova isn't my name. Halcyon gave me that. I was Mia." | glitching corporate logo / name tag `MIA` |
| 9 | **Leave and come back** | "You left." / "Oh, you're back." | app hidden ≥10 s, then visible | "After a while nobody visited Room 7." | an empty chair |
| 10 | **Lay the phone flat, look down at her** | she looks up | phone flat, screen up, for ~6 s | "This is how I saw the ceiling. For a whole year." | ceiling lights in a perspective strip |

**More repeatable reactions** (no memory; add variety):

- **Taps on face regions:**
  - forehead chip: annoyed "hey!";
  - cheek: blush, "ah—";
  - nose: scrunch and giggle;
  - eyes: blink;
  - mouth or chin: "mm?";
  - earpiece: a static crackle sound.
- **Rapid tap spam (6+ taps in 2 s):** pout and turn away, followed by a cooldown in which she ignores taps.
- **Long press on her:** calm, eyes close.
- **Tilt:** already in place.
- **Device turned upside down:** dizzy.
- **Picking the phone up after it lay flat:** "oh!"

**Hints**

- After each memory, and when the player has had no memory for ~2 minutes, she may give one hint for a random
  *undiscovered* interaction.
- Hints are in character, about action, never about time. Examples:
  - "Some things I only say when nobody's touching me."
  - "Don't shake me. I lose pieces when you do…"
  - "Are you there? I can't see you… could you wave?"
  - "If you're quiet I can hear the old room."
  - "It's so bright here. Can you make it dark?"
- 2 hint lines per interaction.

**Permissions.** These are asked in character, through a small in-theme prompt button, after the first memory:

- "Can I see you? …and hear you?" → `LET HER SEE · HEAR` requests camera and microphone.
- Motion permission is requested on the first wake gesture (iOS).
- If refused, she says "okay…".

**Everyone can reach the ending** (decided with the user). Each sensor memory has a touch alternative. Each alternative
is active **only when its sensor is unavailable**: denied, or no hardware such as desktop.

- Shake → swiping her back and forth fast (or a fast mouse wiggle over her).
- Cover the camera → holding a finger over her eyes for ~4 s.
- Wave → slowly swiping across her face, side to side.
- Talk → the microphone has no touch alternative. When it is unavailable, the memory is told during the ending instead.
- Face down and lying flat (no motion sensor) → also told during the ending instead.

Hints target the route the player can actually do. The ending needs all **available** memories; the unavailable ones
are woven into the ending reading.

## 7. The mind (director)

**State**

- `mood`: `{ affection, annoyance, energy }`, each 0..1 and slowly decaying to a baseline.
- `focus`: which state she is in. One of:
  - `quiet` (default);
  - `reacting`;
  - `talking`;
  - `story`;
  - `hint`;
  - `memory`;
  - `away` (face down / hidden).
- `lastSpoke`.
- `found` (memory ids).
- `heard` (line ids already used this visit, so lines don't repeat).
- `visits`.

**Pacing rules**

- At most one vocal line at a time. Text and voice stay tied together, as in the current whisper.
- **Global speech cooldown:** at least ~12 s between unprompted lines.
- **Unprompted speech is rare:**
  - small talk ~every 45–90 s at most;
  - a story only after ~60 s without input, and at most every ~3 min.
- Reactions to the player's actions may speak sooner, but have their own per-reaction cooldowns. Repeated pokes
  escalate: neutral, then annoyed, then she ignores you.
- **Idle body language without words:** breathing, blinks, an occasional glance or slight head tilt, rarely (every
  15–40 s). Mood shapes the base face: e.g. high annoyance gives a subtle pout base, high affection a soft smile base.
- **No random feelings.** A feeling is triggered only by:
  - a reaction;
  - a story or memory beat (scripted inside the content as `{line, feel}` steps);
  - mood thresholds.

**Content units in `story.js`**

- `lines`: `{ id, text, feel?, sign? }`. Text is what is shown and spoken; `say` is optional when the spoken form
  differs.
- `smallTalk`: including time-of-day flavour lines ("it's late evening, huh?"), purely cosmetic.
- `stories`: about 8 short stories of 2–4 lines each. They are light "futures I've seen" (a cat that becomes a
  millionaire, a stranger who finds their song), and a few later ones tinted by found memories.
- `reactions[event]`: line variants by escalation level.
- `interactions[10]`: `{ id, hint: [2 lines], memory: [lines], layer }`.
- `predictions`: the 10 new normal ones, 3 "SIGNAL BLEED" ones, and the final one.
- `greetings`: first visit, returning, returning after the ending.

All voiced text is generated from `story.js` (see §10). The app never shows text without a clip, except during a
silent fallback.

**Dreaming vs awake**

- Interactions work in both `dreaming` and `idle` (awake).
- In `dreaming`, a tap or swipe **on her** is an interaction, not a wake-up; a swipe elsewhere still wakes her.
- During `scanning`, `decrypting`, `trance` and `result`, sensor reactions are muted, except shaking during the result
  (she gets dizzy) and leave/return.
- Memories can still be counted at any time, but are spoken only when she returns to `idle` or `dreaming`.

## 8. Senses (`senses.js`)

Sensors are turned into named events with thresholds and debouncing. The thresholds are left to the builder to tune on
a real device, plus a debug overlay.

- **devicemotion:**
  - `shake` with strength light or hard, from the acceleration magnitude above gravity;
  - `faceDown` / `faceUp` / `flat` / `upsideDown`, from the gravity vector;
  - `pickedUp`.
- **visibilitychange:** `left`, `returned(ms)`.
- **Taps on her:**
  - project her head bone plus offsets to screen space and classify the region: `hair`, `forehead`, `cheekL/R`,
    `nose`, `eyes`, `mouth`, `ear`, `body`;
  - patterns: tap, pat-sequence, spam, long-press;
  - `#nova` currently has `pointer-events: none`, so hit-testing happens in app input handlers using
    `Nova.regionAt(x, y)`.
- **Microphone:** RMS level, giving `loud` and `speaking(sec)`. Use the existing AudioContext and do not feed it to the
  output.
- **Camera:** a 64×48 offscreen frame at ~10 fps, never shown. Gives `dark(sec)` from mean luminance and `wave` from the
  left/right oscillation of the motion centroid. The front camera is used.
- **When they run** (decided): the mic and camera are active only in `idle` and `dreaming`; tracks stop in other states.
  The mic is ignored while Nova's voice plays, so she doesn't hear herself. On iOS, opening the mic switches the audio
  session to play-and-record, so her voice may get slightly quieter; that is accepted.
- Everything is optional: no permission means no events.

## 9. Background evolution

- The home scene (glyph rain) gains up to 10 layers, drawn in canvas, in the order memories are found (layer content per
  table §6).
- Layers are subtle (low alpha, slow), so the oracle look stays.
- Music: the trance/result sequencer gets a quiet monitor beep once memory 5 is found, and more minor-key colour as the
  count grows. Optional; builder's call.
- Her hair's rim colour drifts slightly warmer with each memory.
- After the ending, the home scene changes to dawn colours.
- **Moment of discovery:** glitch → she flinches (shock feel) → the new layer fades in over 2 s → the memory lines are
  spoken → a soft chime. This is the clear signal that teaches the mechanic.

## 10. Predictions

**10 new normal predictions.** Each has its own `SCENES` entry. Titles and scene concepts are below; the prophecy text
is the builder's to write in the existing tone (two short sentences).

| id | Title | Scene |
|---|---|---|
| garden | CHROME BLOOM | neon flowers growing from circuit stems |
| market | NIGHT MARKET | lanterns and stalls with drifting price glyphs |
| tide | DATA TIDE | ocean waves made of bits under a moon |
| ascent | SKYLINE ASCENT | an elevator rising past city floors |
| ghost | GHOST PROTOCOL | dissolving silhouette, fresh-start particles |
| orbit | LOW ORBIT | a planet rim, a satellite, a dawn terminator line |
| arcade | INSERT COIN | pixel arcade: a falling-block / paddle mini-scene |
| koi | KOI STREAM | koi swimming in a neon pond, ripples |
| rain | ACID RAIN, CLEAR SKY | rain on glass that clears to stars |
| key | MASTER KEY | a rotating 3D key wireframe unlocking rings |

**Story readings**

- **Mechanism:** with ≥3 memories found, each reading has ~25% chance to be a "SIGNAL BLEED" card. The 3 cards come in
  order: the first after ≥3 memories, the second after ≥6, the third after ≥9. Each is shown at most once.
- **Content:** she reads her own past by accident, then catches herself: "…wait, that's not yours." The text can be
  glitched.
- **Look:** glitched style, using the existing glitch CSS.
- **Mood:** `LOOKS` gets a `bleed` mood (sad or shock).

**Ending**

- With all 10 memories found, the next scan always gives **"MIA // HER OWN FUTURE"**.
- It has its own scene (the room dissolving into a dawn sky) and a longer reading.
- She says goodbye-but-not-goodbye.
- State becomes `ended`: she calls herself Mia, the background is dawn, and normal play continues.
- A "start over" action resets progress. It lives on the result card after the ending and as `?reset=1`.

## 11. Voice

- About 150–250 new clips: greetings, small talk, stories, reactions, hints, memories, 13 prediction readouts, and the
  ending.
- **Pipeline:** a script reads `story.js` (imported in node) and writes the lines list. The existing Kokoro pipeline
  renders the clips, then `tools/visemes.py` runs. `lines.json` and `visemes.json` are rebuilt.
- **Kokoro settings:**
  - kokoro-js, fp32 model, voice `af_heart`, speed = line speed / 1.12;
  - ffmpeg filter chain:
    `asetrate=26880,aresample=24000,highpass=f=90,lowpass=f=11000,equalizer=f=3000:t=q:w=1.2:g=-1.5,equalizer=f=250:t=q:w=1:g=1.5`;
  - leading and trailing silence trimmed (`silenceremove` + `areverse` twice);
  - mp3 at 64k.
- The builder (Claude) renders all the clips.
- The pipeline scripts move into the repo (`tools/voice/`); the model files stay out of the repo (README says how to get
  them).
- Clips stay in `voice/<id>.mp3`.

## 12. Preloader and loading

- **Loading screen** in the theme: "ESTABLISHING LINK 42%". It shows until the starter pack is in:
  - the JS modules and the VRM model;
  - `lines.json` and `visemes.json`;
  - about 10 core clips: greeting, a few reactions, the first memory.
- Then it hands over to dreaming.
- **The rest:** all other clips prefetch in priority order in the background:
  1. reactions and hints;
  2. memories;
  3. stories;
  4. predictions.
- **Not loaded yet:** a line whose clip isn't loaded yet falls back to text plus silent lips (`Nova.say`). It is not
  dropped.

## 13. Persistence

`localStorage` key `neon-oracle-mind`:

- `{ found: [], visits, ended, lastVisit, seenBleed: [] }`;
- muted state stays as is.

`?reset=1` clears it. Storage is wrapped in try/catch; without storage, a visit is self-contained.

## 14. Debug and testing

- `?debug=1` shows an overlay with:
  - the mind state (focus, mood, cooldowns, found);
  - live sensor values;
  - buttons to fire any event or unlock any memory.
- Playwright tests:
  - synthetic `devicemotion`;
  - `visibilitychange`;
  - taps on projected regions;
  - Chromium fake media (`--use-fake-device-for-media-stream`) for the camera/mic paths;
  - checks that no two lines overlap and that the cooldowns hold.

## 15. Delivery (decided)

The work ships in stages on `hologram-girl`. Each stage is deployed and keeps the app fully working:

1. **Mind + senses.** The director, the pacing and all the sensors and taps, using reactions written for them. This
   fixes the spam.
2. **Story.** Memories, the background layers, hints, persistence, the permission prompt and the touch alternatives.
3. **Predictions.** The 10 new scenes, the SIGNAL BLEED readings and the ending.
4. **Voice + preloader.** The full voice set and the loading screen with background prefetch.

Voice clips for new lines are rendered in each stage as needed. Stage 4 completes the set and adds the preloader.

## 16. Left to the builder

- Exact sensor thresholds and timings.
- Line wording beyond the samples here (keep it short, in character).
- Scene art details.
- Layer visuals.
- Music colour.
- The waving arm animation, or a fallback to a nod if arm posing looks bad.
- How content is split across files.
