// Nova acts on command: every act, the new feelings, and regionAt() on her face.
const { open, checker } = require('./harness.cjs');
const ACTS = ['glance', 'tilt', 'wave', 'turnAway', 'blink', 'lookUp', 'closeEyes', 'crackle', 'leanIn', 'coverEars'];
(async () => {
  const c = checker('acts');
  const h = await open('?p=career'); // a calm, fixed scene behind her
  const { page } = h;
  await page.evaluate(async () => {
    const src = [...document.scripts].find((s) => s.type === 'module').src;
    const app = await (await fetch(src)).text();
    const url = new URL(app.match(/from '(\.\/nova\.js[^']*)'/)[1], src).href;
    window.N = (await import(url)).Nova;
  });
  c.ok(await page.evaluate(() => typeof N.act === 'function' && typeof N.regionAt === 'function' && typeof N.setBase === 'function'), 'act/regionAt/setBase exist');
  for (const a of ACTS) {
    await page.evaluate((a) => N.act(a, a === 'lookUp' ? {} : undefined), a);
    await page.waitForTimeout(a === 'wave' ? 700 : 400);
    await page.screenshot({ path: `${__dirname}/out/acts-${a}.png` });
    if (a === 'lookUp') await page.evaluate(() => N.act('lookUp', { off: true }));
  }
  await page.evaluate(() => N.act('sign', 'swirl'));
  for (const f of ['dizzy', 'angry', 'listen', 'calm', 'sad']) {
    await page.evaluate((f) => N.feel(f, 3000), f); await page.waitForTimeout(900);
    await page.screenshot({ path: `${__dirname}/out/feel-${f}.png` });
  }
  await page.evaluate(() => N.setBase('pout', 0.35)); await page.waitForTimeout(600);
  const r = await page.evaluate(() => { const f = N.faceCenter(); return { face: N.regionAt(f.x, f.y), none: N.regionAt(0, 0) }; });
  c.ok(['nose', 'eyes', 'mouth'].includes(r.face), 'regionAt(face centre) = ' + r.face);
  c.ok(r.none === null, 'regionAt(0,0) = ' + r.none);
  const hair = await page.evaluate(() => { const f = N.faceCenter(); for (let dy = 10; dy < 200; dy += 4) { const k = N.regionAt(f.x, f.y - dy); if (k === 'hair' || k === 'forehead') return k; } return null; });
  c.ok(hair === 'forehead' || hair === 'hair', 'above the face is forehead/hair: ' + hair);
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
