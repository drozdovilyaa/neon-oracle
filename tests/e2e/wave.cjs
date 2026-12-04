// Her wave (user report): palm to you, thumb toward her face, the hand in front of her face (not behind her hair),
// beside her cheek, the elbow inside the picture; the swing never covers her eye.
const { open, checker } = require('./harness.cjs');

(async () => {
  const c = checker('wave');
  const h = await open('?test=1', { context: { viewport: { width: 390, height: 844 } } }); const { page, touch } = h;
  await page.evaluate(async () => {
    const src = [...document.scripts].find((s) => s.type === 'module').src, app = await (await fetch(src)).text();
    window.N = (await import(new URL(app.match(/from '(\.\/nova\.js[^']*)'/)[1], src).href)).Nova;
  });
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 30000 });
  await touch('touchStart', 30, 600); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 600); await page.waitForTimeout(16); } await touch('touchEnd');
  await page.waitForTimeout(1500);
  c.ok(await page.evaluate(() => typeof N.handPose === 'function'), 'Nova.handPose() exists');
  await page.evaluate(() => N.act('wave'));
  await page.waitForTimeout(500);
  const samples = [];
  for (let i = 0; i < 8; i++) { samples.push(await page.evaluate(() => N.handPose && N.handPose())); await page.waitForTimeout(90); } // mid-wave, across the swing
  const s = samples.filter(Boolean);
  const all = (f) => s.length > 0 && s.every(f), show = (k) => s.map((x) => x[k]).join(',');
  c.ok(all((x) => x.palm > 0.7), 'palm faces you: ' + show('palm'));
  c.ok(all((x) => x.thumbToFace), 'thumb points toward her face');
  c.ok(all((x) => x.frontCm >= 8), 'hand in front of her head (cm): ' + show('frontCm'));
  c.ok(all((x) => x.side < -0.6 && x.side > -2.2), 'hand beside her face, her right (head widths): ' + show('side'));
  c.ok(all((x) => x.up > -0.6 && x.up < 1.6), 'hand around face height (head widths above head): ' + show('up'));
  c.ok(all((x) => x.side < -0.6), 'never over her eye: ' + show('side'));
  c.ok(all((x) => x.elbowIn), 'elbow inside the picture');
  const sw = s.map((x) => x.side); c.ok(Math.max(...sw) - Math.min(...sw) > 0.15, 'the hand swings: ' + show('side'));
  await page.waitForTimeout(2500);
  c.ok(await page.evaluate(() => N.handPose().frontCm < 8), 'arm back down after the wave');
  c.ok(h.errors.length === 0, 'no page errors ' + h.errors.join(' | '));
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
