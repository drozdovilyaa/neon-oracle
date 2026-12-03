// Renders Nova's voice clips and adds them to voice/lines.json.
//   KOKORO_DIR=<dir> node tools/voice/render.mjs <new-lines.json> voice/
// KOKORO_DIR holds node_modules/kokoro-js (npm i kokoro-js) and models/onnx-community/Kokoro-82M-v1.0-ONNX
// (with onnx/model.onnx, the fp32 model). See tools/voice/README.md.
// Voice "af_heart, lifted": the fp32 model reads slower (speed / 1.12), then a plain resample by 1.12 brings it
// back to normal speed a little higher — no time-stretch artefacts — plus a light EQ polish and silence trim.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { norm } from './lines.mjs';

const K = 1.12;
const FILTER = 'asetrate=26880,aresample=24000,highpass=f=90,lowpass=f=11000,equalizer=f=3000:t=q:w=1.2:g=-1.5,'
  + 'equalizer=f=250:t=q:w=1:g=1.5,silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
  + 'silenceremove=start_periods=1:start_threshold=-50dB,areverse';

const [linesFile, outDir] = process.argv.slice(2);
const KD = process.env.KOKORO_DIR;
if (!linesFile || !outDir || !KD) { console.error('usage: KOKORO_DIR=<dir> node tools/voice/render.mjs <lines.json> <voice dir>'); process.exit(2); }

const { env } = await import(path.join(KD, 'node_modules/@huggingface/transformers/dist/transformers.node.mjs'));
const { KokoroTTS } = await import(path.join(KD, 'node_modules/kokoro-js/dist/kokoro.js'));
env.allowRemoteModels = false; env.localModelPath = path.join(KD, 'models') + '/';
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });

const lines = JSON.parse(fs.readFileSync(linesFile, 'utf8'));
const manifestPath = path.join(outDir, 'lines.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'nova-voice-'));
for (const [id, l] of Object.entries(lines)) {
  const wav = path.join(tmp, id + '.wav'), mp3 = path.join(outDir, id + '.mp3');
  await (await tts.generate(l.say, { voice: 'af_heart', speed: l.speed / K })).save(wav);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-af', FILTER, '-b:a', '64k', mp3]);
  manifest[norm(l.key)] = id;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest)); // saved as we go: an interrupted run keeps what it made
  console.log(id, '←', l.say);
}
fs.rmSync(tmp, { recursive: true, force: true });
