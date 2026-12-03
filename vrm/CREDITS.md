# 3D Nova credits (main app and the /vrm/ test page)

- **Model:** `nova.vrm` is *VRM1_Constraint_Twist_Sample* by pixiv Inc. (from the pixiv/three-vrm repository), under the [VRM Public License 1.0](https://vrm.dev/licenses/1.0/). Its embedded license settings: avatar use by everyone, commercial use by corporations allowed, modification and redistribution allowed, credit not required.
- **three.js** r180 (MIT): `vendor/three*.js`, `vendor/loaders`, `vendor/utils`. See `vendor/LICENSE-three.txt`.
- **@pixiv/three-vrm** 3.6.1 (MIT): `vendor/three-vrm.module.min.js`. See `vendor/LICENSE-three-vrm.txt`.

Nova's look (black shoulder-length hair, light-blue eyes, dark top, earpieces, choker, forehead chip, cheek trace) is applied at runtime by `style.js`. The model file itself is unchanged except that its unused thumbnail and two normal maps were downscaled (10.8 MB → 6 MB).
- **Voice:** `../voice/*.mp3` (shared with the main app) were generated offline with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) via kokoro-js (Apache-2.0), voice af_heart (rendered slower with the full-precision model, then resampled up ~2 semitones for a lighter, anime-style tone).
