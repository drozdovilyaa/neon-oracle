# Neon Oracle

A cyberpunk fortune-telling demo. The oracle asks for your fingerprint; hold your finger on the scanner, watch the scan, and get a prediction for the year ahead. Each prediction has its own animation.

**Live demo:** https://drozdovilyaa.github.io/neon-oracle/

## Flow

1. **Home**: an animated oracle eye that follows your finger, glyph rain, a neon floor grid, and a pulsing scanner pad. Tilting the phone (or moving the mouse) shifts the layers in parallax.
2. **Scan**: hold a finger on the pad for 3 seconds. The eye's pupil dilates as it reads you. The scan log shows **real readings from your touch**: contact size, pressure, tremor, local time. Let go early and you get `SIGNAL LOST`.
3. **Absorption**: the eye locks on, and your fingerprint dissolves into particles that stream into it.
4. **Trance**: the iris opens into a hypnotic spiral with synthwave music and fading mantra lines. **Keep your finger on the screen.** If you lift it, you have about 1.6 s to touch again before the vision breaks.
5. **Reveal**: a white flash, a shockwave, a glitch, and a bass hit. The prediction's own animation plays alone, then the card appears. The oracle **reads the prophecy aloud** (browser speech) while it types.
6. **Share**: generates a 1080×1350 prophecy card image with a QR code back to the demo. It opens the phone's share sheet, or downloads the image on desktop.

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

Plain HTML, CSS, Canvas 2D and WebGL, with no build step. The only third-party code is a vendored QR library; fonts come from Google Fonts.

- `index.html`: markup
- `style.css`: neon styling, glitch text, scanner pad, card
- `app.js`: state machine, touch reading, fingerprint, overlay effects, and the 12 canvas scenes
- `audio.js`: WebAudio synthwave sequencer, sound effects, oracle voice, mute (remembered)
- `post.js`: WebGL post-processing (bloom, chromatic aberration, CRT curve, grain, glitch tear). It switches itself off on devices that can't hold about 30 fps.
- `share.js`: renders the prophecy card PNG and shares or downloads it
- `vendor/qrcode.js`: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT)

Run it locally with `python3 -m http.server`, then open http://localhost:8000.

### URL switches

| Parameter | Effect |
|---|---|
| `?p=<id>` | jump straight to a prediction: `wealth`, `love`, `travel`, `career`, `health`, `knowledge`, `luck`, `network`, `change`, `creativity`, `golden`, `zeroday`, `overclock` |
| `?legendary=1` | force the next reading to be legendary |
| `?hold=0` | don't require the finger to stay down through the trance |
| `?fx=0` | turn off WebGL post-processing |

### Device notes

- **Voice** uses the phone's built-in text-to-speech, so its quality depends on the device.
- **Tilt parallax** works automatically on Android. iOS asks for motion permission the first time you tap *Sound*, *Share* or *Scan again*.
- **Vibration** works on Android only; iOS doesn't expose it.
- **Touch size and pressure** depend on what the browser reports. When they aren't available, the log shows `PRINT MASKED` or `(EST)`.

## Adding a prediction

Add an entry to `PREDICTIONS` in `app.js` with `title`, `sector`, `text`, the accent colours, and a `scene` key. Then add that scene to `SCENES`: an object with `init()` and `draw(dt, t)`. Legendary entries go in `LEGENDARY`.
