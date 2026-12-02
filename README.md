# Neon Oracle

A cyberpunk fortune-telling demo. The oracle asks for your fingerprint; hold your finger on the scanner, watch the scan, and get a prediction for the year ahead. Each prediction has its own animation.

**Live demo:** https://drozdovilyaa.github.io/neon-oracle/

## Flow

1. **Home**: an animated oracle eye (it follows your pointer), glyph rain, a neon floor grid, and a pulsing scanner pad.
2. **Scan**: hold a finger (or the mouse, or Space/Enter) on the pad for 3 seconds. A progress ring fills, a beam sweeps, the fingerprint lights up, and a data log scrolls. Let go early and you get `SIGNAL LOST`.
3. **Decrypt**: a glitchy "decrypting your timeline" moment, with haptics on phones that support them.
4. **Prediction**: a scrambled-then-typed prophecy card over a full-screen animation that belongs to that prediction.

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

Predictions come from a shuffled deck, so you see all 10 before any repeats.

## Tech

Plain HTML, CSS, and Canvas 2D in three files, with no build step and no dependencies apart from Google Fonts. Sound comes from tiny WebAudio blips.

- `index.html`: markup
- `style.css`: neon styling, glitch text, scanner pad
- `app.js`: state machine, fingerprint generator, and the 11 canvas scenes

Run it locally with `python3 -m http.server`, then open http://localhost:8000.

To jump straight to a prediction, add `?p=` with its id: `wealth`, `love`, `travel`, `career`, `health`, `knowledge`, `luck`, `network`, `change`, `creativity`. For example, `?p=travel`.

## Adding a prediction

Add an entry to `PREDICTIONS` in `app.js` with `title`, `sector`, `text`, the accent colours, and a `scene` key. Then add that scene to `SCENES`: an object with `init()` and `draw(dt, t)`.
