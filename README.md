# Neon Oracle: Nova (anime girl version)

> **Branch `hologram-girl`.** An alternative to the eye version on `main`. The oracle is **Nova**, a 3D anime girl presented like a live video call (`● LIVE · NOVA`). The scanner, predictions and scenes are the same as on `main`.
>
> - **3D avatar**: a VRM model rendered with three.js + three-vrm and restyled at runtime: black bob with a blue sheen, light-blue eyes, cyber earpieces, a forehead chip and a choker. She fades in once the model has loaded (`CONNECTING…` until then). She renders at ~30 fps to keep phones cool.
> - **Emotions** (`nova/face.js`): a face rig mixes the model's brow, eye and mouth shapes into 16 expressions (smile, joy ^^, giggle, excited, surprised, shock, pout, smug, shy, love, thinking, sleepy, yawn, humming, fang grin, glassy hypnotic stare), each with body language (nods, bounces, shy looks down, sulky looks away) and anime signs drawn in code: ! ? ♥ ✦ ♪ anger mark, z, plus cheek blush.
> - **Feels like a call**: she breathes, makes small head movements, blinks (sometimes twice) and keeps eye contact while you tilt the phone; her hair swings with physics.
> - **Idle**: while dreaming she glances around, tilts her head, winks, leans in, hums with her eyes half closed, and whispers out loud. Swipe to wake her: she startles, then smiles and nods. After 5 s without action she goes back to dreaming.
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
| ★ LEGENDARY (3 variants) | golden god-rays, sacred geometry, rising motes |

The same prediction never comes up twice in a row.

## Tech

Plain HTML, CSS, Canvas 2D and native ES modules, with no build step. three.js and three-vrm are vendored in `nova/vendor/`; the only external request is Google Fonts. Rendering is capped at about 60 fps (Nova at ~30 fps), and canvas resolution at 1.5×, to keep phones cool.

- `index.html`: markup
- `style.css`: neon styling, glitch text, scanner pad, card
- `app.js` (ES module): state machine, touch reading, fingerprint, overlay effects, and the 12 canvas scenes
- `nova.js`: Nova, the 3D oracle (behaviour, expressions, lip-sync, moods); exports the `Nova` API that `app.js` drives
- `nova/`: the model (`nova.vrm`), its runtime restyle (`style.js`), the face rig and emotions (`face.js`), vendored three.js + three-vrm, and `CREDITS.md`
- `tools/visemes.py`: regenerates `voice/visemes.json` from the clips (`python3 tools/visemes.py voice`; needs ffmpeg and numpy)
- `audio.js`: WebAudio synthwave sequencer, sound effects, mute (remembered), and Nova's voice: pre-generated clips in `voice/` (Kokoro-82M, Apache-2.0, voice af_heart; `voice/lines.json` maps text → clip, `voice/visemes.json` holds the lip-sync tracks)

Run it locally with `python3 -m http.server`, then open http://localhost:8000.

### URL switches

| Parameter | Effect |
|---|---|
| `?p=<id>` | jump straight to a prediction: `wealth`, `love`, `travel`, `career`, `health`, `knowledge`, `luck`, `network`, `change`, `creativity`, `golden`, `zeroday`, `overclock` |
| `?legendary=1` | force the next reading to be legendary |
| `?idle=<seconds>` | how long without action before Nova goes back to dreaming (default 5) |

### Device notes

- **Sound on iPhone** is unlocked when you lift your finger at the end of the waking swipe or tap (iOS won't start audio from a long press). Audio plays even with the silent switch on (iOS 16.4+; older iOS uses a fallback).
- **Voice** is pre-generated (Kokoro-82M, voice af_heart, lifted to a lighter anime tone), so it sounds the same on every phone. `voice/lines.json` maps each line's text to its clip; text without a clip stays silent.
- **Vibration** works on Android only; iOS doesn't expose it.
- **Touch size and pressure** depend on what the browser reports. When they aren't available, the log shows `PRINT MASKED` or `(EST)`.

## Adding a prediction

Add an entry to `PREDICTIONS` in `app.js` with `id`, `title`, `text`, the accent colours, and a `scene` key. Then add that scene to `SCENES`: an object with `init()` and `draw(dt, t)`. Legendary entries go in `LEGENDARY`.

Give it a mood in `LOOKS` (`nova.js`, keyed by `id`), and a voice clip: an mp3 in `voice/`, an entry in `voice/lines.json` (key = the spoken text `TITLE. text`, lowercased, letters and digits only), then rerun `tools/visemes.py` for its lip-sync track.
