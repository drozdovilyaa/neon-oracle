// Renders the app icons (icons/*.png) from one SVG with Playwright: node tools/pwa-icons.cjs
// "any" icons fill more of the square; the maskable one keeps its art inside the 80 % safe zone the OS may crop to.
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.resolve(__dirname, '../icons');

const svg = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#1b0a3a"/><stop offset="1" stop-color="#05010d"/></radialGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)" filter="url(#glow)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="256" cy="256" r="196" stroke="#00f0ff" stroke-width="14" opacity=".95"/>
    <circle cx="256" cy="256" r="150" stroke="#ff2bd6" stroke-width="8" stroke-dasharray="40 24" opacity=".85"/>
    <path d="M176 340V172l160 168V172" stroke="#ffffff" stroke-width="26"/>
  </g>
</svg>`;

(async () => {
  const browser = await chromium.launch();
  const jobs = [
    ['icon-192.png', 192, 0.9], ['icon-512.png', 512, 0.9],
    ['icon-maskable-512.png', 512, 0.66], ['apple-touch-icon.png', 180, 0.9],
  ];
  for (const [file, size, scale] of jobs) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<body style="margin:0;background:#05010d"><div style="width:${size}px;height:${size}px">${svg(scale).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</div></body>`);
    await page.screenshot({ path: path.join(OUT, file), clip: { x: 0, y: 0, width: size, height: size } });
    await page.close();
  }
  await browser.close();
})();
