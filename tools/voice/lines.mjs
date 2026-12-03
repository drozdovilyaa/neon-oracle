// Lists Nova's lines that still need a voice clip.
//   node tools/voice/lines.mjs > /tmp/new-lines.json
// Output: { id: { say, key, speed } } — `key` is the text the app looks the clip up by (normalised),
// `say` what the voice model reads (sentence case: the model spells out words in capitals).
import fs from 'node:fs';
import * as story from '../../story.js';
import { allReadouts } from '../../predictions.js';
import { allVoiced } from '../../voice-plan.js';

// every voiced line, with the trance year from now through 2030
function everything() {
  const seen = new Set(), out = [], readouts = allReadouts().map((r) => r.text);
  for (let y = new Date().getFullYear() + (new Date().getMonth() >= 8 ? 1 : 0); y <= 2030; y++) for (const u of allVoiced(y, story, readouts)) if (!seen.has(u.text)) { seen.add(u.text); out.push(u); }
  return out;
}

const ROOT = new URL('../../', import.meta.url);
export const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');

// "HEY! THAT’S MY CHIP" → "Hey! That's my chip"
export function speakable(text) {
  let s = text.replace(/[’‘]/g, "'").replace(/…/g, '...').toLowerCase();
  s = s.replace(/(^|[.!?]\s+|^\.\.\.)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  s = s.replace(/\bi\b/g, 'I').replace(/\bi'(m|ve|ll|d)\b/g, (m, x) => "I'" + x);
  return s;
}

const slug = (t) => speakable(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-$/, '');

export function pendingLines() {
  const manifest = JSON.parse(fs.readFileSync(new URL('voice/lines.json', ROOT)));
  const taken = new Set(Object.values(manifest)), out = {};
  for (const { text, say } of everything()) {
    if (manifest[norm(text)]) continue;
    let id = 'n-' + slug(text), k = 2;
    while (taken.has(id) || out[id]) id = `n-${slug(text)}-${k++}`;
    out[id] = { say: say === text ? speakable(text) : say, key: text, speed: 0.95 };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) process.stdout.write(JSON.stringify(pendingLines(), null, 1) + '\n');
