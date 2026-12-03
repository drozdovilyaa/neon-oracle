// ?debug=1 shows the mind + senses panel with buttons that fire events; without it there is no panel.
const { open, checker } = require('./harness.cjs');
(async () => {
  const c = checker('debug');
  let h = await open('?debug=1'); let { page } = h;
  await page.waitForSelector('#nova-debug', { timeout: 5000 }).catch(() => {});
  c.ok(await page.$('#nova-debug') !== null, 'panel present with ?debug=1');
  await page.evaluate(() => { document.querySelector('#nova-debug [data-ev="shake:hard"]').click(); });
  await page.waitForTimeout(600);
  const txt = await page.evaluate(() => document.querySelector('#nova-debug pre').textContent);
  const m = /annoyance[":\s]+([0-9.]+)/.exec(txt);
  c.ok(m && +m[1] > 0, 'annoyance rose after shake:hard: ' + (m && m[1]));
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close();
  h = await open(''); page = h.page; await page.waitForTimeout(800);
  c.ok(await page.$('#nova-debug') === null, 'no panel without ?debug');
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
