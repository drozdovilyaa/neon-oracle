# Neon Oracle: Nova (anime girl version)

> **Branch `hologram-girl`.** An alternative to the eye version on `main`. The oracle is **Nova**, a cel-shaded anime girl presented like a live video call (`● LIVE · NOVA`). The scanner, predictions and scenes are the same as on `main`.
>
> - **3D Nova** (`nova3d.js`): a real 3D anime avatar (VRM model, three.js + three-vrm, see `vrm/CREDITS.md`) restyled at runtime (black bob, light-blue eyes, cyber earpieces, choker). It loads in the background while the 2D Nova below is on screen, then takes over the same `HoloGirl` API: idle behaviours and whispers, wake-up, looking down at your finger, trance with closed eyes, per-prediction moods with hair/eye glow colours, lip-sync to the voice clips, and eye contact while you tilt the phone. It renders at ~30 fps to keep phones cool. If WebGL or the model fails she stays 2D; add `?2d` to force the 2D version.
> - **Voice**: every line is a pre-generated neural-voice clip (`voice/`, Kokoro-82M af_heart, lifted to a lighter anime tone).
>
> The 2D fallback is drawn entirely in code (SVG, no images):
>
> - **Feels like a call**: she breathes, makes small head movements, glances around with quick eye saccades, blinks (sometimes twice), and her hair swings after each head move. When she talks, her mouth shapes vowels with teeth and tongue, and she nods on words.
> - **3D head**: the face outline, eyes, nose, hair and body sit at different depths. When she turns (on her own, or when you tilt the phone or move the mouse), her chin slides, the far eye narrows and the shading moves, so the turn reads as 3D. Her pupils counter-move, so she keeps eye contact.
> - **Idle**: while dreaming she looks around, hums and sways, winks, giggles, yawns, tilts her head, leans in, glances away and back, waves "hello? can you hear me?", and dozes off then jolts awake. Swipe to wake her: she startles, then smiles and waves. After 5 s without action she goes back to dreaming.
> - **Scan**: she looks down at your finger with small nods, frowning in focus, and her pupils dilate. Then she gasps as your print streams in, closes her eyes for the trance, and speaks the mantra.
> - **Transformation**: for each prediction her hair and eye colours morph and she gets new pupils, accessories and an expression (gold with $ pupils and coins; pink with heart pupils and blush; sunset visor and wind-blown hair; blue with a HUD monocle and crown; green with a leaf pin; glasses and a forehead chip; lightning clips with star pupils and a wink; a constellation in her hair; warp streaks; headphones with live EQ while she sings; gold with a halo and tiara for legendary). Then she reads the prophecy aloud.


A cyberpunk fortune-telling demo. The oracle asks for your fingerprint; hold your finger on the scanner, watch the scan, and get a prediction for the year ahead. Each prediction has its own animation.

**Live demo:** https://drozdovilyaa.github.io/neon-oracle/

## Flow

1. **Home**: an animated oracle eye that follows your finger, glyph rain, a neon floor grid, and a pulsing scanner pad.
   - **Idle first**: the app opens in *dreaming* mode. The eye sits big in the centre and lives its own life: it wanders, tracks invisible things, rolls, squints, dozes off and jolts awake, stares, twitches, and whispers. **Swipe** (or tap) to wake it and show the scanner. After **5 s** without any action it drifts back into dreaming. The first wake also unlocks sound, and the oracle greets you.
2. **Scan**: hold a finger on the pad for 3 seconds. The eye's pupil dilates as it reads you. The scan log shows **real readings from your touch**: contact size, pressure, tremor, local time. Let go early and you get `SIGNAL LOST`.
3. **Absorption**: the eye locks on, and your fingerprint dissolves into particles that stream into it.
4. **Trance**: the iris opens into a hypnotic spiral with synthwave music and fading mantra lines. You can lift your finger once the scan is done.
5. **Reveal**: a white flash, a shockwave, a glitch, and a bass hit. The prediction's own animation plays alone, then the card appears. The oracle **reads the prophecy aloud** (browser speech) while it types.

The prediction is derived from your reading (touch data + time), and the card shows your reading tags, e.g. `FINE PRINT · STEADY HAND · NIGHT-BORN`.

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

Plain HTML, CSS and Canvas 2D, with no build step and no dependencies apart from Google Fonts. Rendering is capped at about 60 fps, and the canvas resolution is capped at 1.5× to keep phones cool.

- `index.html`: markup
- `style.css`: neon styling, glitch text, scanner pad, card
- `app.js`: state machine, touch reading, fingerprint, overlay effects, and the 12 canvas scenes
- `nova3d.js`: the 3D Nova (loads `vrm/nova.vrm`, styled by `vrm/style.js`); `vrm/` is also a standalone 3D test page
- `audio.js`: WebAudio synthwave sequencer, sound effects, mute (remembered), and Nova's voice: pre-generated clips in `voice/` (Kokoro-82M, Apache-2.0, voice af_heart; `voice/lines.json` maps text → clip), falling back to the browser voice for any text without a clip

Run it locally with `python3 -m http.server`, then open http://localhost:8000.

### URL switches

| Parameter | Effect |
|---|---|
| `?p=<id>` | jump straight to a prediction: `wealth`, `love`, `travel`, `career`, `health`, `knowledge`, `luck`, `network`, `change`, `creativity`, `golden`, `zeroday`, `overclock` |
| `?legendary=1` | force the next reading to be legendary |
| `?idle=<seconds>` | how long without action before the eye goes back to dreaming (default 5) |

### Device notes

- **Sound on iPhone** is unlocked when you lift your finger at the end of the waking swipe or tap (iOS won't start audio from a long press). Audio plays even with the silent switch on (iOS 16.4+; older iOS uses a fallback).
- **Voice** uses the phone's built-in text-to-speech, so its quality depends on the device.
- **Vibration** works on Android only; iOS doesn't expose it.
- **Touch size and pressure** depend on what the browser reports. When they aren't available, the log shows `PRINT MASKED` or `(EST)`.

## Adding a prediction

Add an entry to `PREDICTIONS` in `app.js` with `title`, `sector`, `text`, the accent colours, and a `scene` key. Then add that scene to `SCENES`: an object with `init()` and `draw(dt, t)`. Legendary entries go in `LEGENDARY`.
