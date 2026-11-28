'use strict';

// Draws the tray icon in code so the project ships no binary assets yet.

const { nativeImage } = require('electron');

function circleIcon([r, g, b]) {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4);
  const c = (size - 1) / 2;
  const radius = size / 2 - 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const alpha = Math.max(0, Math.min(1, radius - Math.hypot(x - c, y - c) + 0.5));
      const i = (y * size + x) * 4;
      // BGRA, premultiplied alpha.
      buf[i] = Math.round(b * alpha);
      buf[i + 1] = Math.round(g * alpha);
      buf[i + 2] = Math.round(r * alpha);
      buf[i + 3] = Math.round(alpha * 255);
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size, scaleFactor: 2 });
}

const COLORS = { idle: [120, 128, 140], blocking: [220, 60, 60] };
const cache = {};

/** @param {'idle' | 'blocking'} kind */
function trayIcon(kind) {
  cache[kind] ??= circleIcon(COLORS[kind]);
  return cache[kind];
}

module.exports = { trayIcon };
