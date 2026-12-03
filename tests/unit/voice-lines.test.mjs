import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { allTexts as storyTexts } from '../../story.js';
import { allReadouts } from '../../predictions.js';
const allTexts = () => [...storyTexts(), ...allReadouts()];
import { pendingLines, speakable, norm } from '../../tools/voice/lines.mjs';

const manifest = JSON.parse(fs.readFileSync(new URL('../../voice/lines.json', import.meta.url)));

test('speakable: sentence case, real apostrophes, ellipses', () => {
  assert.equal(speakable('I’M LISTENING'), "I'm listening");
  assert.equal(speakable('HEY! THAT’S MY CHIP'), "Hey! That's my chip");
  assert.equal(speakable('…IT’S DARK IN HERE'), "...It's dark in here");
  assert.equal(speakable("YOU AGAIN? I'LL WAIT. I SAW IT"), "You again? I'll wait. I saw it");
});

test('every story text has a clip or is pending; ids unique and safe', () => {
  const pending = pendingLines();
  const keys = new Set([...Object.keys(manifest), ...Object.values(pending).map((l) => norm(l.key))]);
  for (const { text } of allTexts()) assert.ok(keys.has(norm(text)), text);
  const ids = Object.keys(pending);
  for (const id of ids) { assert.match(id, /^[a-z0-9-]+$/); assert.ok(!Object.values(manifest).includes(id), 'id clash ' + id); }
});

test('every story text has a rendered clip on disk', () => {
  for (const { text } of allTexts()) {
    const id = manifest[norm(text)];
    assert.ok(id, 'no clip for: ' + text);
    assert.ok(fs.existsSync(new URL(`../../voice/${id}.mp3`, import.meta.url)), 'missing mp3 ' + id);
  }
});
