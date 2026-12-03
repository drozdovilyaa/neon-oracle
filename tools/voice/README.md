# Nova's voice

Every line Nova says is a pre-rendered clip in `voice/`. `voice/lines.json` maps the line's text (lowercased, letters
and digits only) to a clip id, and `voice/visemes.json` holds each clip's lip-sync track.

## Adding lines

1. Write the line in `story.js` (or wherever the app speaks it).
2. List what still needs a clip:
   `node tools/voice/lines.mjs > /tmp/new-lines.json`
   (edit `say` there if the voice should read it differently from the text).
3. Render the clips; they are added to `voice/lines.json`:
   `KOKORO_DIR=<dir> node tools/voice/render.mjs /tmp/new-lines.json voice/`
4. Rebuild the lip-sync tracks (needs ffmpeg and numpy):
   `python3 tools/visemes.py voice`
5. Bump `?v=` of `voice/lines.json` and `voice/visemes.json` in `audio.js`.

`npm test` checks that every text in `story.js` has a clip.

## The model (not in the repo)

`KOKORO_DIR` is any directory with:

- `node_modules/kokoro-js`: `npm i kokoro-js` there;
- `models/onnx-community/Kokoro-82M-v1.0-ONNX/`: the files from
  https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX (`config.json`, `tokenizer.json`, `tokenizer_config.json`,
  `onnx/model.onnx` — the full-precision model — and `voices/af_heart.bin`).

Kokoro-82M is Apache-2.0. The voice is `af_heart`, lifted: the model reads at speed/1.12, and a plain resample by
1.12 brings it back to normal speed a little higher. That gives a lighter, younger tone without the metallic
artefacts of pitch shifting. A light EQ follows, and the silence at both ends is trimmed (see `render.mjs`).
