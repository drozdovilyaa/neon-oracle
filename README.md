# Neon Oracle: Nova (anime girl version)

> **Branch `hologram-girl`.** An alternative to the eye version on `main`. The oracle is **Nova**, a 3D anime girl presented like a live video call (`● LIVE · NOVA`). The scanner, predictions and scenes are the same as on `main`.
>
> - **3D avatar**: a VRM model rendered with three.js + three-vrm and restyled at runtime: black bob with a blue sheen, light-blue eyes, cyber earpieces, a forehead chip and a choker. She fades in once the model has loaded (`CONNECTING…` until then). She renders at ~30 fps to keep phones cool.
> - **Emotions** (`nova/face.js`): a face rig mixes the model's brow, eye and mouth shapes into 16 expressions (smile, joy ^^, giggle, excited, surprised, shock, pout, smug, shy, love, thinking, sleepy, yawn, humming, fang grin, glassy hypnotic stare), each with body language (nods, bounces, shy looks down, sulky looks away) and anime signs drawn in code: ! ? ♥ ✦ ♪ anger mark, z, plus cheek blush.
> - **Feels like a call**: she breathes, makes small head movements, blinks (sometimes twice) and keeps eye contact while you tilt the phone; her hair swings with physics.
> - **A mind of her own** (`mind.js`): she is quiet by default. Now and then she glances around or tilts her head; rarely she says something, and after a long quiet spell she may tell a short story about a future she saw. Her mood (affection, annoyance) shapes her resting face and fades back over a few minutes. Swipe to wake her: she startles, then smiles. After 5 s without action she goes back to dreaming.
> - **She reacts to you** (`senses.js`, words in `story.js`): tap her hair, forehead chip, cheek, nose, eyes, mouth or earpiece; pat her head; hold a finger on her; spam taps (she sulks and ignores you for a while); shake the phone (dizzy, then angry); turn it upside down, lay it flat (she looks up at you), put it face down, pick it up again; leave the app and come back; draw a heart, a star or a circle with your finger. Repeating something escalates her reaction. With the camera she notices when you cover the lens (the microphone is not used).
> - **Her story** (`director.js`, words in `story.js`, background in `layers.js`): she is Mia, and her memories come back chapter by chapter (see *Her story* below). Each chapter offers two things to try; either one brings back a memory, adds a faint layer to the home background and opens the next chapter. She hints at what to try, and after a while the hint also shows on screen in magenta. What you found is kept in this browser (`localStorage`); `?reset=1` starts over.
> - **Scan**: she looks down at your finger and gets more surprised as the scan fills, gasps as your print streams into her, then leans in for the trance: "look into my eyes", wide-open unblinking stare, irises glowing with the spiral.
> - **Prediction**: her hair and eyes glow in the prediction's colour and she takes its mood (a wink for luck, a pulsing smile for health, humming for creativity…), then reads the prophecy aloud.
> - **Voice**: every line is a pre-generated neural-voice clip (`voice/`); her mouth follows a lip-sync track made from each clip (a/i/u/e/o mouth shapes, 30 per second).

A cyberpunk fortune-telling demo. The oracle asks for your fingerprint; hold your finger on the scanner, watch the scan, and get a prediction for the year ahead. Each prediction has its own animation.

**Live demo:** https://drozdovilyaa.github.io/neon-oracle/

## Flow

1. **Home**: Nova on a video call, glyph rain, a neon floor grid, and a pulsing scanner pad.
   - **Idle first**: the app opens in *dreaming* mode. Nova sits big in the centre and lives her own life (see above) and whispers. **Swipe** (or tap) to wake her and show the scanner. After **5 s** without any action she drifts back into dreaming. The first wake also unlocks sound, and Nova greets you.
2. **Scan**: hold a finger on the pad for 3 seconds. Nova looks down at your finger as she reads you. The scan log shows **real readings from your touch**: contact size, pressure, tremor, local time. Let go early and you get `SIGNAL LOST`.
3. **Absorption**: your fingerprint dissolves into particles that stream to Nova.
4. **Trance**: Nova stares into your eyes inside a hypnotic spiral with synthwave music and fading mantra lines. You can lift your finger once the scan is done.
5. **Reveal**: a white flash, a shockwave, a glitch, and a bass hit. The prediction's own animation plays alone, then the card appears. Nova **reads the prophecy aloud** while it types.

The prediction is derived from your reading (touch data + time).

**Legendary prophecies**: about 1 reading in 20 is a golden *Legendary Prophecy*, with its own scene, a fanfare and a shimmering card.

| Prediction | Animation |
|---|---|
| CREDIT SURGE | gold currency-glyph rain |
| HEART.EXE | ECG heartbeat line + pulsing pixel hearts |
| OUTRUN PROTOCOL | synthwave sunset with an endless grid |
| SYSTEM UPGRADE | rotating wireframe icosahedrons + install bar |
| BIO-SYNC | DNA double helix + vitals readout |
| NEURAL ROUTING | circuit traces growing out of a chip |
| VOLTAGE OF FORTUNE | lightning strikes + a 7-7-7 slot readout |
| SIGNAL MESH | node network with travelling pulses, "YOU" at the centre |
| HYPERJUMP | hyperspace warp starfield |
| FREQUENCY SHIFT | audio spectrum "voice print" + waveform |
| CHROME BLOOM | neon flowers on circuit-trace stems |
| NIGHT MARKET | swaying lanterns, striped stalls, drifting prices |
| DATA TIDE | waves of 0/1 glyphs under a moon |
| SKYLINE ASCENT | an elevator rising past city floors, a floor counter |
| GHOST PROTOCOL | a silhouette dissolving into particles |
| LOW ORBIT | a planet rim at dawn, a satellite on its orbit |
| INSERT COIN | falling blocks, a paddle and ball, blinking INSERT COIN |
| KOI STREAM | koi circling a neon pond, ripples |
| ACID RAIN, CLEAR SKY | rain on glass that clears to stars |
| MASTER KEY | a rotating wireframe key, rings opening |
| ★ LEGENDARY (3 variants) | golden god-rays, sacred geometry, rising motes |

The same prediction never comes up twice in a row.

## Her story

The whole story takes about 6–10 minutes (about 7 min for a player who acts after her second hint each time) and is meant to stay under 15. Each memory is a few lines, then a short breather, then the next chapter opens with a line from her. If you do nothing she hints, gently: a second hint after 25 s, a third with the on-screen prompt after 55 s, then two more 90 s apart, and then she lets you be (the prompt stays on screen). Leaving and coming back (or a reading) never sets off a burst of hints.

| Chapter | She wants | Option A → memory | Option B → memory |
|---|---|---|---|
| Prologue | you, still | stay still 8 s after she asks → *window* | — (a reading first makes her ask) |
| 1. Kai | someone she remembers | pat her hair → *kai* | draw a heart → *heart* |
| 2. Blackout | that night | cover the camera (or hold a finger on her eyes 4 s) → *blackout* | draw a star → *stars* |
| 3. Halcyon | the chip | tap her forehead chip 3× → *chip* | a reading: SIGNAL BLEED // 01 → *form* |
| 4. Room 7 | the round light | draw a circle → *ceiling* | hold a finger on her 2 s → *room7* |
| 5. Alone | did anyone come? | leave the app 5 s and come back → *chair* | a reading: SIGNAL BLEED // 02 → *visits* |
| 6. Face | her real face | cover the camera (or her eyes) → *name* | a reading: SIGNAL BLEED // 03 → *nametag* |
| Finale | her own future | a reading: *MIA // HER OWN FUTURE* | |

Phone motion also counts where there is a sensor (never hinted): shaking it hard 3× in chapter 2, laying it flat or face down in chapter 4.

**The camera** is asked for once, when chapter 2 opens (`LET HER SEE`); it is only used to tell when the lens is covered: about 1.5 s of a flat picture much darker than the room (a finger glows red and the exposure climbs, so it never has to be black). `?debug=1` shows the live `lum` and `std`. While you cover the lens or hold her eyes, the screen darkens with how sure she is, and lightens again when you let go. Declined, her eyes stand in for the lens.

**Drawing**: once she is awake (or dreaming after the first greeting), draw one stroke anywhere except the scanner and buttons. A recognised heart, star or circle flashes magenta; the shape you drew is kept and painted into its memory's background layer. A near miss gets a nudge from her, only when that shape is what the chapter wants.

**SIGNAL BLEED**: in chapters 3, 5 and 6 a reading glitches into one of her own memories: red glyph rain torn open on the layers she remembers. The memory is told when you come home.

**Her own future**: the finale's reading is hers: *MIA // HER OWN FUTURE*. The room dissolves into a dawn sky and the card tells what happened, then every memory you didn't pick, as a bonus. After it the home rain turns warm, and she greets you by her real name. `START OVER` on that card forgets everything.

## Tech

Plain HTML, CSS, Canvas 2D and native ES modules, with no build step. three.js and three-vrm are vendored in `nova/vendor/`; the only external request is Google Fonts. Rendering is capped at about 60 fps (Nova at ~30 fps), and canvas resolution at 1.5×, to keep phones cool.

- `index.html`: markup
- `manifest.webmanifest`, `icons/`, `sw.js`: the installable, offline app (see *Install as an app*); `tools/pwa-icons.cjs` redraws the icons
- `style.css`: neon styling, glitch text, scanner pad, card
- `app.js` (ES module): state machine, touch reading, fingerprint, overlay effects, and the original canvas scenes
- `predictions.js`: every prediction, legendary, bleed and the ending as data, and how the next one is chosen
- `scenes.js`: the ten newer scenes, SIGNAL BLEED, the ending's dawn and the warm home after it
- `nova.js`: Nova, the 3D oracle (behaviour, expressions, lip-sync, moods); exports the `Nova` API that `app.js` drives
- `nova/`: the model (`nova.vrm`), its runtime restyle (`style.js`), the face rig and emotions (`face.js`), vendored three.js + three-vrm, and `CREDITS.md`
- `tools/visemes.py`: regenerates `voice/visemes.json` from the clips (`python3 tools/visemes.py voice`; needs ffmpeg and numpy)
- `mind.js`: when Nova speaks, feels and acts (pacing, escalation, mood); pure logic, unit-tested
- `director.js`: the story director — which chapter is open, what completes it, and the hint ladder; pure logic, unit-tested
- `shapes.js`: recognises a drawn heart, star or circle (a $1-unistroke matcher); pure logic, unit-tested
- `senses.js`: motion, phone pose, leaving the app, taps on her (chip ×3, hold), a covered camera → events for the mind
- `story.js`: everything she says and how she reacts, as data
- `progress.js`: where a visitor is in the story (chapter, picked memories, drawn shapes), kept across visits
- `layers.js`: the background layers her memories paint over the glyph rain (drawn shapes included)
- `voice-plan.js`: every line she can say, in the order the clips load (a starter pack, then reactions and hints, memories, stories, predictions)
- `debug.js`: the `?debug=1` panel
- `tools/voice/`: renders voice clips for new lines (see its README)
- `audio.js`: WebAudio synthwave sequencer, sound effects, mute (remembered), and Nova's voice: pre-generated clips in `voice/` (Kokoro-82M, Apache-2.0, voice af_heart; `voice/lines.json` maps text → clip, `voice/visemes.json` holds the lip-sync tracks)

Run it locally with `python3 -m http.server`, then open http://localhost:8000.

Tests: `npm test` (unit tests: mind, director, pwa (manifest, icons, service worker), shapes, memories, progress, layers, scenes, predictions, senses, story, voice plan, voice coverage) and the browser tests in
`tests/e2e/` (`node tests/e2e/chapters.cjs`, `pwa.cjs`, `stage2.cjs`, `stage1.cjs`, `hidden.cjs`, `lines.cjs`, `acts.cjs`, `debug.cjs`, `review.cjs`, `review2.cjs`, `stage3.cjs`, `stage4.cjs`; Playwright + Chromium).

### Install as an app

Nova is a PWA. Open the live site on a phone or desktop and use the round **download button** at the top right (next to the sound toggle): on Android and desktop Chrome/Edge it opens the browser's install prompt; on iPhone Safari it shows how (**Share → Add to Home Screen**). Installed, she opens from the home screen with her own icon and works **offline**. On Android she opens in true fullscreen (no status bar, no navigation buttons; swipe from the edge to reveal them) because the manifest asks for `display_override: ["fullscreen", "standalone"]`; where fullscreen is refused she falls back to standalone. An app installed before that change keeps its old window mode: remove it and install it again.

- `manifest.webmanifest` names the app and its icons (`icons/`, redrawn by `node tools/pwa-icons.cjs`); `index.html` links it and the iOS meta tags.
- `sw.js` is the service worker (registered by `app.js`, not on `?test=1` / `?debug=1` so test runs never see stale files). On install it crawls `index.html` and every module, stylesheet and file they name into a cache (`nova-shell-<V>`) and the model into `nova-media`, so the first launch works with no network. Pages are network-first (a deploy shows straight away; offline falls back to the cached page); files with `?v=` are cache-first; voice clips and the model are stale-while-revalidate; Google Fonts are cached after first use. Voice clips are cached as the app prefetches them in the first minutes, so a clip she hasn't downloaded yet stays silent offline.
- **When you deploy**, bump the `?v=` number everywhere as before (`sed` over `*.js` and `*.html`): `sw.js` carries the same number as `V`, so a bump also makes browsers install the new worker and drop the old shell cache (`tests/unit/pwa.test.mjs` fails if they drift apart).
- **Hints in the installed app:** when the app runs installed (standalone or fullscreen window) her spoken hints and the on-screen prompt are off; the story itself (openers, the stillness ask, the camera ask) goes on. **Draw a cross** (two straight strokes that cross each other, a plus or an X, the second within 2.5 s of the first) anywhere on the screen to turn hints on, and again to turn them off; the choice is remembered (`localStorage` key `neon-oracle-hints`), and a toast says `HINTS ON` / `HINTS OFF`. In the browser tab hints stay on unless you switch them off the same way. To make the installed app hint by default again, change `hintsOn` in `app.js`.
- Needs HTTPS (GitHub Pages is) or `localhost`.

### URL switches

| Parameter | Effect |
|---|---|
| `?p=<id>` | jump straight to a prediction: `wealth`, `love`, `travel`, `career`, `health`, `knowledge`, `luck`, `network`, `change`, `creativity`, `golden`, `zeroday`, `overclock`, `garden`, `market`, `tide`, `ascent`, `ghost`, `orbit`, `arcade`, `koi`, `rain`, `key`, `bleed1`…`bleed3`, `mia` (the ending; does not change progress) |
| `?legendary=1` | force the next reading to be legendary |
| `?idle=<seconds>` | how long without action before Nova goes back to dreaming (default 5) |
| `?debug=1` | panel with her mind state and live sensor values, the story state, buttons to jump to any chapter or fire any trigger, a progress reset, and switches for motion and the camera |
| `?reset=1` | forget the memories this browser has found and start over |

### Device notes

- **Sound on iPhone** is unlocked when you lift your finger at the end of the waking swipe or tap (iOS won't start audio from a long press). Audio plays even with the silent switch on (iOS 16.4+; older iOS uses a fallback).
- **Voice** is pre-generated (Kokoro-82M, voice af_heart, lifted to a lighter anime tone), so it sounds the same on every phone. `voice/lines.json` maps each line's text to its clip; text without a clip stays silent.
- **Loading**: an `ESTABLISHING LINK n%` screen shows until her model, the line lists and a starter pack of about ten clips (greetings, the prologue, her first memory, the first chapter's opener, a few taps) are in, for 0.4 s at least and 25 s at most (a model that fails gives `NO SIGNAL` and the scanner still works). Every other clip then downloads one at a time in story order: chapter lines and hints, memories, stories, predictions. A line whose clip hasn't arrived yet shows with her lips moving silently; its voice never starts late.
- **Vibration** works on Android only; iOS doesn't expose it.
- **Touch size and pressure** depend on what the browser reports. When they aren't available, the log shows `PRINT MASKED` or `(EST)`.

## Adding a prediction

Add an entry to `PREDICTIONS` in `predictions.js` with `id`, `title`, `text`, the accent colours, and a `scene` key. Then add that scene in `scenes.js` (`makeScenes`): an object with `init()` and `draw(dt, t)`. Legendary entries go in `LEGENDARY`.

Give it a mood in `LOOKS` (`nova.js`, keyed by `id`), and a voice clip: an mp3 in `voice/`, an entry in `voice/lines.json` (key = the spoken text `TITLE. text`, lowercased, letters and digits only), then rerun `tools/visemes.py` for its lip-sync track.
