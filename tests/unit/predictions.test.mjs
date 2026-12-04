import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PREDICTIONS, LEGENDARY, BLEED, ENDING, ALL, readout, allReadouts, choosePrediction } from '../../predictions.js';

const P = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, title: 'P' + i, text: 't' }));
const pools = {
  PREDICTIONS: P(5), LEGENDARY: [{ id: 'gold', legendary: true }],
  BLEED: [{ id: 'b1', bleed: true }, { id: 'b2', bleed: true }, { id: 'b3', bleed: true }],
  ENDING: { id: 'mia', ending: true },
};
const choose = (o) => choosePrediction(o, pools);
const seeds = (n) => Array.from({ length: n }, (_, i) => (Math.imul(i + 1, 2654435761) >>> 0));

test('readout is title. text', () => {
  assert.equal(readout({ title: 'CREDIT SURGE', text: 'A b.' }), 'CREDIT SURGE. A b.');
});
test('existing predictions keep ids and texts', () => {
  for (const id of ['wealth', 'love', 'travel', 'career', 'health', 'knowledge', 'luck', 'network', 'change', 'creativity']) assert.ok(PREDICTIONS.some((p) => p.id === id), id);
  assert.deepEqual(LEGENDARY.map((p) => p.id), ['golden', 'zeroday', 'overclock']);
  assert.equal(PREDICTIONS.find((p) => p.id === 'wealth').text, 'A forgotten side project starts paying out. When the strange offer comes, say yes.');
  assert.equal(PREDICTIONS.find((p) => p.id === 'wealth').scene, 'credits');
  assert.ok(LEGENDARY.every((p) => p.legendary));
  assert.ok(ALL.includes(PREDICTIONS[0]) && ALL.includes(LEGENDARY[0]));
  assert.ok(allReadouts().some((r) => r.text === readout(PREDICTIONS[0])));
});
test('choose never repeats lastId over 1000 seeds', () => {
  let last = '';
  for (const seed of seeds(1000)) { const p = choose({ seed, lastId: last }); assert.notEqual(p.id, last); last = p.id; }
});
test('legendary about 5%', () => {
  const n = seeds(4000).filter((seed) => choose({ seed }).legendary).length / 4000;
  assert.ok(n > 0.03 && n < 0.07, String(n));
});
test('forceLegendary', () => { assert.ok(choose({ seed: 1, forceLegendary: true }).legendary); });
test('forcedId wins over legendary', () => {
  assert.equal(choose({ seed: 1, forceLegendary: true, forcedId: 'b2' }).id, 'b2');
  assert.equal(choose({ seed: 1, forcedId: 'mia' }).id, 'mia');
  assert.equal(choose({ seed: 1, forcedId: 'p3' }).id, 'p3');
});
test('an unknown forcedId is ignored', () => {
  assert.ok(!choose({ seed: 1, forcedId: 'nope' }).bleed);
});
test('no bleed and no ending without forcedId over 1000 seeds', () => {
  for (const seed of seeds(1000)) { const p = choose({ seed }); assert.ok(!p.bleed && !p.ending, p.id); }
});

/* ---- stage 3 content ---- */
import fs from 'node:fs';
import { GREETINGS, allTexts } from '../../story.js';
const NEW = [['garden', 'CHROME BLOOM'], ['market', 'NIGHT MARKET'], ['tide', 'DATA TIDE'], ['ascent', 'SKYLINE ASCENT'], ['ghost', 'GHOST PROTOCOL'],
  ['orbit', 'LOW ORBIT'], ['arcade', 'INSERT COIN'], ['koi', 'KOI STREAM'], ['rain', 'ACID RAIN, CLEAR SKY'], ['key', 'MASTER KEY']];

test('20 normal predictions; the 10 new ids, titles and scenes', () => {
  assert.equal(PREDICTIONS.length, 20);
  assert.equal(new Set(PREDICTIONS.map((p) => p.id)).size, 20);
  for (const [id, title] of NEW) {
    const p = PREDICTIONS.find((x) => x.id === id);
    assert.ok(p, id); assert.equal(p.title, title); assert.equal(p.scene, id);
    assert.ok(p.accent && p.accent2 && p.text, id);
  }
});
test('new prophecies are at most two sentences', () => {
  for (const p of PREDICTIONS.filter((x) => NEW.some(([id]) => id === x.id))) assert.ok((p.text.match(/[.!?](\s|$)/g) || []).length <= 2, p.id + ': ' + p.text);
});
test('bleeds: 3, scene and look bleed, titles, she catches herself', () => {
  assert.deepEqual(BLEED.map((b) => b.id), ['bleed1', 'bleed2', 'bleed3']);
  assert.deepEqual(BLEED.map((b) => b.title), ['SIGNAL BLEED // 01', 'SIGNAL BLEED // 02', 'SIGNAL BLEED // 03']);
  for (const b of BLEED) { assert.equal(b.scene, 'bleed'); assert.equal(b.look, 'bleed'); assert.ok(b.bleed); }
  assert.match(BLEED[0].text, /THAT['’]S NOT YOURS\.$/);
});
test('ending: id mia, title, scene dawnfall, last sentence', () => {
  assert.equal(ENDING.id, 'mia'); assert.equal(ENDING.title, 'MIA // HER OWN FUTURE');
  assert.equal(ENDING.scene, 'dawnfall'); assert.equal(ENDING.look, 'mia'); assert.ok(ENDING.ending);
  assert.match(ENDING.text, /YOU WERE THE FIRST ONE WHO STAYED\.$/);
  assert.ok(ALL.includes(ENDING) && BLEED.every((b) => ALL.includes(b)));
});
test('ENDING text starts with MY NAME WAS MIA; GREETINGS.ended says MIA', () => {
  assert.match(ENDING.text, /^MY NAME WAS MIA\. /);
  const all = new Set(allTexts().map((x) => x.text));
  assert.ok(all.has(GREETINGS.ended.text)); assert.match(GREETINGS.ended.text, /MIA/);
});
test('every look a prediction uses exists in nova.js LOOKS', () => {
  const src = fs.readFileSync(new URL('../../nova.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const LOOKS = {'), src.indexOf('};', src.indexOf('const LOOKS = {')));
  for (const p of ALL) { const k = p.look || (p.legendary ? 'legendary' : p.id); assert.ok(new RegExp(`\\b${k}: \\{`).test(block), 'LOOKS.' + k); }
});
