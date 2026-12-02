/* NEON ORACLE — shareable prophecy card (1080×1350 PNG) + Web Share / download. */
(() => {
  'use strict';

  const W = 1080, H = 1350;

  function wrap(ctx, text, maxW) {
    const words = text.split(/\s+/), lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  function cutPanel(ctx, x, y, w, h, c) {
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h); ctx.lineTo(x + c, y + h); ctx.lineTo(x, y + h - c);
    ctx.closePath();
  }

  function drawQR(ctx, url, x, y, size) {
    if (typeof window.qrcode !== 'function') return false;
    const qr = window.qrcode(0, 'M');
    qr.addData(url); qr.make();
    const n = qr.getModuleCount(), quiet = 2, cell = size / (n + quiet * 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#05010d';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(Math.floor(x + (c + quiet) * cell), Math.floor(y + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
    }
    return true;
  }

  async function makeCard(o) {
    try {
      await Promise.all([
        document.fonts.load('900 72px "Orbitron"'),
        document.fonts.load('700 30px "Orbitron"'),
        document.fonts.load('40px "Share Tech Mono"'),
      ]);
    } catch (e) { /* fonts optional */ }

    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    // background: snapshot of the live prediction animation, cover-fit
    ctx.fillStyle = '#05010d'; ctx.fillRect(0, 0, W, H);
    if (o.snapshot && o.snapshot.width) {
      const s = o.snapshot, k = Math.max(W / s.width, (H * 0.72) / s.height);
      const sw = s.width * k, sh = s.height * k;
      ctx.drawImage(s, (W - sw) / 2, 0, sw, sh);
    }
    const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
    g.addColorStop(0, 'rgba(5,1,13,0)'); g.addColorStop(0.45, 'rgba(5,1,13,.85)'); g.addColorStop(1, 'rgba(5,1,13,1)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // scanlines
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);

    // header
    ctx.textBaseline = 'top';
    ctx.font = '900 46px "Orbitron", sans-serif';
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = o.accent; ctx.shadowBlur = 24;
    ctx.fillText('NEON ORACLE', 60, 56);
    ctx.shadowBlur = 0;
    ctx.font = '28px "Share Tech Mono", monospace'; ctx.fillStyle = o.accent;
    ctx.textAlign = 'right'; ctx.fillText(`FORECAST // ${o.year}`, W - 60, 66); ctx.textAlign = 'left';

    // text measurements (to size the panel)
    const px = 60, pw = W - 120, inner = pw - 100;
    ctx.font = '900 76px "Orbitron", sans-serif';
    const titleLines = wrap(ctx, o.title, inner);
    ctx.font = '44px "Share Tech Mono", monospace';
    const textLines = wrap(ctx, o.text, inner);
    const ph = 50 + (o.legendary ? 50 : 0) + 40 + titleLines.length * 86 + 24 + textLines.length * 60 + 40 + 60 + 40;
    const py = H - 230 - ph;

    // panel
    cutPanel(ctx, px, py, pw, ph, 34);
    ctx.fillStyle = 'rgba(8,2,20,.82)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = o.accent; ctx.shadowColor = o.accent; ctx.shadowBlur = 30; ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = o.accent2; ctx.fillRect(px, py, 90, 6); ctx.fillRect(px + pw - 90, py + ph - 6, 90, 6);

    let y = py + 50;
    ctx.font = '28px "Share Tech Mono", monospace'; ctx.fillStyle = o.accent2;
    ctx.fillText(o.code, px + 50, y);
    y += 40;
    if (o.legendary) {
      ctx.font = '700 30px "Orbitron", sans-serif'; ctx.fillStyle = '#ffd700';
      ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 16;
      ctx.fillText('★ LEGENDARY PROPHECY ★', px + 50, y);
      ctx.shadowBlur = 0; y += 50;
    }
    ctx.font = '900 76px "Orbitron", sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.shadowColor = o.accent; ctx.shadowBlur = 26;
    for (const l of titleLines) { ctx.fillText(l, px + 50, y); y += 86; }
    ctx.shadowBlur = 0; y += 24;
    ctx.font = '44px "Share Tech Mono", monospace'; ctx.fillStyle = '#f2f6ff';
    for (const l of textLines) { ctx.fillText(l, px + 50, y); y += 60; }
    y += 20;
    ctx.strokeStyle = o.accent; ctx.globalAlpha = 0.5; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(px + 50, y); ctx.lineTo(px + pw - 50, y); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1; y += 22;
    ctx.font = '28px "Share Tech Mono", monospace'; ctx.fillStyle = o.accent;
    ctx.fillText(o.footer, px + 50, y);

    // footer with QR
    const qrSize = 170, qx = W - 60 - qrSize, qy = H - 60 - qrSize;
    const hasQR = drawQR(ctx, o.url, qx, qy, qrSize);
    ctx.font = '700 30px "Orbitron", sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('GET YOUR PROPHECY', 60, qy + 40);
    ctx.font = '28px "Share Tech Mono", monospace'; ctx.fillStyle = o.accent;
    ctx.fillText(o.url.replace(/^https?:\/\//, '').replace(/\/$/, ''), 60, qy + 92);
    if (!hasQR) { /* QR library missing: URL text alone is fine */ }

    return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  }

  async function share(blob, filename, title, text) {
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title, text });
        return 'shared';
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'downloaded';
  }

  window.NeonShare = { makeCard, share };
})();
