'use strict';

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const clamp = v => (v < 0 ? 0 : v > 255 ? 255 : v);
const hex = s => s.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)));
const css = p => `rgb(${p[0]},${p[1]},${p[2]})`;
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/* ---------- palettes ---------- */
const PAL = {
  // index = Spectrum colour number (bit0 blue, bit1 red, bit2 green); 8-15 are BRIGHT
  zx: [215, 255].flatMap(v => range(0, 8).map(i => [i & 2 ? v : 0, i & 4 ? v : 0, i & 1 ? v : 0])),
  // Colodore
  c64: hex('000000 FFFFFF 813338 75CEC8 8E3C97 56AC4D 2E2C9B EDF171 8E5029 553800 C46C71 4A4A4A 7B7B7B A9FF9F 706DEB B2B2B2'),
  // firmware colour n = 9*G + 3*R + B, three levels per gun
  cpc: range(0, 27).map(i => [[0, 128, 255][Math.floor(i / 3) % 3], [0, 128, 255][Math.floor(i / 9)], [0, 128, 255][i % 3]]),
  // TMS9918A; index 0 is "transparent" and never used
  msx: hex('000000 000000 3EB849 74D07D 5955E0 8076F1 B95E51 65DBEF DB6559 FF897D CCC35E DED087 3AA241 B766B5 CCCCCC FFFFFF'),
};

/* ---------- machine modes ----------
   w,h      native resolution          sx,sy  size of one native pixel in output pixels
   bx,by    border in output pixels    cw,ch  attribute cell size (native pixels)
   k        colours per cell           groups sets a cell's colours must all come from
   sharedBg one extra colour shared by every cell (C64 multicolour)
   global   no cells: N colours picked from the palette for the whole screen (CPC)
   boot     [paper, ink] shown while the picture is still loading                  */
const MODES = {
  zx: {
    machine: 'zx', label: '256×192',
    info: '256×192, 15 colours. Each 8×8 cell holds only 2 colours, and both must share the same brightness: the famous attribute clash.',
    w: 256, h: 192, sx: 3, sy: 3, bx: 96, by: 72, pal: PAL.zx,
    cw: 8, ch: 8, k: 2, groups: [range(0, 8), [0, ...range(9, 16)]],
    border: 0, boot: [7, 0], spread: 150, pilot: [2, 5], data: [1, 6], ext: 'scr',
  },
  c64m: {
    machine: 'c64', label: 'Multicolour 160×200',
    info: '160×200 with double-wide pixels, 16 colours. Each 4×8 cell holds 3 free colours plus one background colour shared by the whole screen.',
    w: 160, h: 200, sx: 4, sy: 2, bx: 64, by: 88, pal: PAL.c64,
    cw: 4, ch: 8, k: 3, sharedBg: true, groups: [range(0, 16)],
    border: 0, boot: [6, 14], spread: 70, pilot: [6, 14], data: 'random', ext: 'koa',
  },
  c64h: {
    machine: 'c64', label: 'Hi-res 320×200',
    info: '320×200, 16 colours. Each 8×8 cell holds only 2 colours.',
    w: 320, h: 200, sx: 2, sy: 2, bx: 64, by: 88, pal: PAL.c64,
    cw: 8, ch: 8, k: 2, groups: [range(0, 16)],
    border: 0, boot: [6, 14], spread: 70, pilot: [6, 14], data: 'random', ext: 'art',
  },
  cpc0: {
    machine: 'cpc', label: 'Mode 0 · 160×200 · 16 colours',
    info: '160×200 with double-wide pixels. 16 colours chosen from a palette of 27, usable anywhere: no colour clash, but chunky pixels.',
    w: 160, h: 200, sx: 4, sy: 2, bx: 64, by: 88, pal: PAL.cpc, global: 16,
    border: 0, boot: [1, 24], spread: 90, pilot: [6, 20], data: [2, 24],
  },
  cpc1: {
    machine: 'cpc', label: 'Mode 1 · 320×200 · 4 colours',
    info: '320×200, but only 4 colours chosen from a palette of 27 for the whole screen.',
    w: 320, h: 200, sx: 2, sy: 2, bx: 64, by: 88, pal: PAL.cpc, global: 4,
    border: 0, boot: [1, 24], spread: 110, pilot: [6, 20], data: [2, 24],
  },
  cpc2: {
    machine: 'cpc', label: 'Mode 2 · 640×200 · 2 colours',
    info: '640×200 with tall thin pixels, and just 2 colours chosen from a palette of 27.',
    w: 640, h: 200, sx: 1, sy: 2, bx: 64, by: 88, pal: PAL.cpc, global: 2,
    border: 0, boot: [1, 24], spread: 130, pilot: [6, 20], data: [2, 24],
  },
  msx2: {
    machine: 'msx', label: 'Screen 2 · 256×192',
    info: 'MSX1 (TMS9918A chip), Screen 2: 256×192, 15 fixed colours. Each 8×1 strip of pixels holds only 2 colours, so clash shows up as horizontal streaks.',
    w: 256, h: 192, sx: 3, sy: 3, bx: 96, by: 72, pal: PAL.msx,
    cw: 8, ch: 1, k: 2, groups: [range(1, 16)],
    border: 1, boot: [4, 15], spread: 80, pilot: null, data: null, ext: 'sc2',
  },
};
const MACHINES = {
  zx: { label: 'Spectrum', modes: ['zx'] },
  c64: { label: 'C64', modes: ['c64m', 'c64h'] },
  cpc: { label: 'Amstrad', modes: ['cpc0', 'cpc1', 'cpc2'] },
  msx: { label: 'MSX', modes: ['msx2'] },
};

/* ---------- conversion ---------- */
// Weighted RGB + luma distance: cheap and close enough to perception for tiny palettes
function dist(r, g, b, p) {
  const dr = r - p[0], dg = g - p[1], db = b - p[2];
  const dl = dr * 0.299 + dg * 0.587 + db * 0.114;
  return (dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114) * 0.75 + dl * dl;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Map every pixel to the nearest colour of the set allowed at that position, with dithering
function quantize(src, w, h, pal, setAt, o, spread) {
  const buf = new Float32Array(src), out = new Uint8Array(w * h);
  const ed = o.dither === 'fs' || o.dither === 'atk', ord = o.dither === 'ord', amt = o.amount;
  const add = (x, y, er, eg, eb, f) => {
    if (x < 0 || x >= w || y >= h) return;
    const j = (y * w + x) * 3;
    buf[j] += er * f; buf[j + 1] += eg * f; buf[j + 2] += eb * f;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      let r = buf[i], g = buf[i + 1], b = buf[i + 2];
      if (ord) {
        const t = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.46875) * spread * amt;
        r += t; g += t; b += t;
      } else if (ed) {
        r = clamp(r); g = clamp(g); b = clamp(b);
      }
      const set = setAt(x, y);
      let best = set[0], bd = Infinity;
      for (let s = 0; s < set.length; s++) {
        const d = dist(r, g, b, pal[set[s]]);
        if (d < bd) { bd = d; best = set[s]; }
      }
      out[y * w + x] = best;
      if (ed) {
        const p = pal[best];
        const er = (r - p[0]) * amt, eg = (g - p[1]) * amt, eb = (b - p[2]) * amt;
        if (o.dither === 'fs') {
          add(x + 1, y, er, eg, eb, 7 / 16); add(x - 1, y + 1, er, eg, eb, 3 / 16);
          add(x, y + 1, er, eg, eb, 5 / 16); add(x + 1, y + 1, er, eg, eb, 1 / 16);
        } else {
          for (const [dx, dy] of [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]) add(x + dx, y + dy, er, eg, eb, 1 / 8);
        }
      }
    }
  }
  return out;
}

// CPC: greedily pick the N palette colours that best cover the unconstrained picture
function pickGlobal(pre, pal, n) {
  const hist = new Float64Array(pal.length);
  for (let i = 0; i < pre.length; i++) hist[pre[i]]++;
  const D = pal.map(a => pal.map(b => dist(...a, b)));
  const cost = set => {
    let t = 0;
    for (let c = 0; c < pal.length; c++) {
      if (!hist[c]) continue;
      let m = 1e12;
      for (const s of set) if (D[c][s] < m) m = D[c][s];
      t += hist[c] * m;
    }
    return t;
  };
  const chosen = [];
  while (chosen.length < n) {
    let best = -1, bs = Infinity;
    for (let s = 0; s < pal.length; s++) {
      if (chosen.includes(s)) continue;
      const t = cost([...chosen, s]);
      if (t < bs) { bs = t; best = s; }
    }
    chosen.push(best);
  }
  // greedy keeps its early "average" picks; swap colours in and out until nothing improves
  let cur = cost(chosen);
  for (let improved = true, guard = 0; improved && guard < 20; guard++) {
    improved = false;
    for (let i = 0; i < n; i++) {
      for (let s = 0; s < pal.length; s++) {
        if (chosen.includes(s)) continue;
        const trial = chosen.slice(); trial[i] = s;
        const t = cost(trial);
        if (t < cur) { cur = t; chosen[i] = s; improved = true; }
      }
    }
  }
  return chosen.sort((a, b) => a - b);
}

// Attribute machines: per cell, keep the k colours the unconstrained picture uses most there
function pickCells(pre, mode) {
  const { w, h, cw, ch, pal } = mode, cols = w / cw, rows = h / ch;
  const counts = range(0, cols * rows).map(() => new Uint16Array(pal.length));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) counts[((y / ch) | 0) * cols + ((x / cw) | 0)][pre[y * w + x]]++;
  let bg = -1;
  if (mode.sharedBg) {
    let bs = -1;
    for (const c of mode.groups[0]) {
      let s = 0;
      for (const cnt of counts) {
        const o = Array.from(cnt, (v, i) => (i === c ? 0 : v)).sort((a, b) => b - a);
        s += cnt[c] + o[0] + o[1] + o[2];
      }
      if (s > bs) { bs = s; bg = c; }
    }
  }
  const sets = counts.map(cnt => {
    let best, bs = -1;
    for (const g of mode.groups) {
      const cand = g.filter(c => c !== bg).sort((a, b) => cnt[b] - cnt[a]).slice(0, mode.k);
      const s = cand.reduce((t, c) => t + cnt[c], 0);
      if (s > bs) { bs = s; best = cand; }
    }
    return bg >= 0 ? [bg, ...best] : best;
  });
  return { sets, bg, cols };
}

function convert(src, mode, o) {
  const { w, h, pal } = mode;
  const all = mode.groups ? [...new Set(mode.groups.flat())] : range(0, pal.length);
  // pass 1: dither against the whole palette, ignoring the machine's limits
  const pre = quantize(src, w, h, pal, () => all, o, mode.spread);
  // pass 2: decide which colours each cell (or the whole screen) may keep, then dither again within them
  let setAt, sets = null, bg = -1;
  if (mode.global) {
    const set = pickGlobal(pre, pal, mode.global);
    setAt = () => set;
  } else {
    const r = pickCells(pre, mode);
    sets = r.sets; bg = r.bg;
    const { cw, ch } = mode, cols = r.cols;
    setAt = (x, y) => sets[((y / ch) | 0) * cols + ((x / cw) | 0)];
  }
  return { idx: quantize(src, w, h, pal, setAt, o, mode.spread), sets, bg, setAt };
}

/* ---------- source image ---------- */
let srcCanvas = null;

function demoImage() {
  const c = makeCanvas(800, 600), g = c.getContext('2d');
  let gr = g.createLinearGradient(0, 0, 0, 380);
  gr.addColorStop(0, '#140a3c'); gr.addColorStop(0.6, '#c2337a'); gr.addColorStop(1, '#ffb347');
  g.fillStyle = gr; g.fillRect(0, 0, 800, 380);
  g.fillStyle = '#ffe65c'; g.beginPath(); g.arc(400, 300, 120, 0, 7); g.fill();
  g.fillStyle = '#3b1d6e'; g.beginPath(); g.moveTo(0, 380);
  for (const [x, y] of [[90, 250], [200, 340], [330, 220], [470, 350], [600, 240], [720, 330], [800, 280], [800, 380]]) g.lineTo(x, y);
  g.fill();
  gr = g.createLinearGradient(0, 380, 0, 600);
  gr.addColorStop(0, '#16307a'); gr.addColorStop(1, '#05081c');
  g.fillStyle = gr; g.fillRect(0, 380, 800, 220);
  g.strokeStyle = '#35e0e0'; g.lineWidth = 2; g.beginPath();
  for (let i = -12; i <= 12; i++) { g.moveTo(400 + i * 30, 380); g.lineTo(400 + i * 220, 600); }
  for (let j = 0; j < 8; j++) { const y = 380 + 220 * Math.pow(j / 8, 2); g.moveTo(0, y); g.lineTo(800, y); }
  g.stroke();
  return c;
}

function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    srcCanvas = makeCanvas(Math.round(img.naturalWidth * s), Math.round(img.naturalHeight * s));
    srcCanvas.getContext('2d').drawImage(img, 0, 0, srcCanvas.width, srcCanvas.height);
    URL.revokeObjectURL(url);
    $('cancelPhoto').hidden = false;
    resetView();
    schedule();
  };
  img.onerror = () => { URL.revokeObjectURL(url); $('info').textContent = 'Could not read that file as an image.'; };
  img.src = url;
}

// Crop/fit to the machine's screen shape, shrink to native resolution, apply the tone sliders
function prepare(mode, o) {
  const { w, h } = mode, aspect = (w * mode.sx) / (h * mode.sy);
  let cur = srcCanvas;
  const iw = cur.width, ih = cur.height;
  // The viewport is a screen-shaped window onto the picture. "Fill" starts with the largest one that fits
  // inside the picture, "fit" with the smallest one that contains it; zoom shrinks it, panning moves it.
  const wide = iw / ih > aspect, byHeight = (o.fit === 'cover') === wide;
  const vw = (byHeight ? ih * aspect : iw) / view.zoom, vh = (byHeight ? ih : iw / aspect) / view.zoom;
  const centre = (c, v, size) => (v >= size ? size / 2 : Math.min(size - v / 2, Math.max(v / 2, c)));
  const cx = centre(view.cx * iw, vw, iw), cy = centre(view.cy * ih, vh, ih);
  Object.assign(view, { cx: cx / iw, cy: cy / ih, vw, vh });
  const vx = cx - vw / 2, vy = cy - vh / 2;
  // the part of the viewport that actually has picture under it, and where that lands on the screen
  let sx = Math.max(0, vx), sy = Math.max(0, vy), sw = Math.min(iw, vx + vw) - sx, sh = Math.min(ih, vy + vh) - sy;
  const dx = (sx - vx) / vw * w, dy = (sy - vy) / vh * h, dw = sw / vw * w, dh = sh / vh * h;
  // halve repeatedly so big photos are averaged down instead of point-sampled
  while (sw > dw * 2 || sh > dh * 2) {
    const nw = Math.max(Math.ceil(dw), Math.ceil(sw / 2)), nh = Math.max(Math.ceil(dh), Math.ceil(sh / 2));
    const t = makeCanvas(nw, nh);
    t.getContext('2d').drawImage(cur, sx, sy, sw, sh, 0, 0, nw, nh);
    cur = t; sx = 0; sy = 0; sw = nw; sh = nh;
  }
  const c = makeCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(cur, sx, sy, sw, sh, dx, dy, dw, dh);
  const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h * 3);
  const f = 1 + o.contrast / 100, s = 1 + o.sat / 100, br = o.bright * 1.27;
  for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
    const l = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    for (let k = 0; k < 3; k++) out[j + k] = clamp((l + (d[i + k] - l) * s - 128) * f + 128 + br);
  }
  return out;
}

/* ---------- state + rendering ---------- */
const state = { machine: 'zx', mode: 'zx', border: 0 };
// zoom 1 = the plain fill/fit framing; cx, cy = centre of the view as a fraction of the picture;
// vw, vh = size of the view in picture pixels, filled in by prepare()
const view = { zoom: 1, cx: 0.5, cy: 0.5, vw: 1, vh: 1 };
let result = null, pending = false, anim = null, native = null, nativeImg = null;
const cv = $('cv'), ctx = cv.getContext('2d');
const mode = () => MODES[state.mode];
const opts = () => ({
  dither: $('dither').value, amount: $('amount').value / 100,
  bright: +$('bright').value, contrast: +$('contrast').value, sat: +$('sat').value,
  fit: $('fit').value,
});

// Where each pixel's data sits in the machine's screen memory, i.e. the order a tape fills it in
function loadPos(m) {
  const { w, h } = m;
  if (m.machine === 'zx') return {
    nBit: 6144, bit: (x, y) => ((y & 0xC0) << 5) | ((y & 7) << 8) | ((y & 0x38) << 2) | (x >> 3),
    nAttr: 768, attr: (x, y) => (y >> 3) * 32 + (x >> 3),
  };
  if (m.global) return { nBit: 16000, bit: (x, y) => (y & 7) * 2000 + (y >> 3) * 80 + ((x * 80 / w) | 0), nAttr: 0 };
  const cols = w / m.cw, chr = (x, y) => (y >> 3) * cols + ((x / m.cw) | 0), bit = (x, y) => chr(x, y) * 8 + (y & 7);
  const n = cols * (h >> 3);
  return m.ch === 1 ? { nBit: n * 8, bit, nAttr: n * 8, attr: bit } : { nBit: n * 8, bit, nAttr: n, attr: chr };
}

// bytes < 0 draws the finished picture; otherwise only the first `bytes` of screen memory are "loaded"
function draw(bytes = -1, bands = null, t = 0) {
  const m = mode(), { w, h, pal } = m, W = cv.width, H = cv.height;
  ctx.fillStyle = css(pal[state.border]);
  ctx.fillRect(0, 0, W, H);
  if (bands === 'pilot' && m.pilot) {
    const bh = 30, off = (t * 0.25) % (bh * 2);
    for (let y = -off, i = 0; y < H; y += bh, i++) { ctx.fillStyle = css(pal[m.pilot[i & 1]]); ctx.fillRect(0, y, W, bh); }
  } else if (bands === 'data' && m.data) {
    for (let y = 0, i = 0; y < H; i++) {
      const bh = 3 + ((Math.random() * 14) | 0);
      const c = m.data === 'random' ? (Math.random() * pal.length) | 0 : m.data[i & 1];
      ctx.fillStyle = css(pal[c]); ctx.fillRect(0, y, W, bh); y += bh;
    }
  }
  if (!result) return;
  const lp = bytes >= 0 ? loadPos(m) : null, d = nativeImg.data, idx = result.idx;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      let c = idx[i];
      if (lp) {
        if (lp.bit(x, y) >= bytes) c = m.boot[0];
        else if (lp.nAttr && lp.attr(x, y) >= bytes - lp.nBit) c = c === result.setAt(x, y)[0] ? m.boot[0] : m.boot[1];
      }
      const p = pal[c], j = i * 4;
      d[j] = p[0]; d[j + 1] = p[1]; d[j + 2] = p[2]; d[j + 3] = 255;
    }
  }
  native.getContext('2d').putImageData(nativeImg, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(native, m.bx, m.by, w * m.sx, h * m.sy);
}

function process() {
  pending = false;
  stopAnim(false);
  const m = mode();
  if (!srcCanvas) srcCanvas = demoImage();
  if (cv.width !== m.w * m.sx + 2 * m.bx || cv.height !== m.h * m.sy + 2 * m.by) {
    cv.width = m.w * m.sx + 2 * m.bx; cv.height = m.h * m.sy + 2 * m.by;
  }
  if (!native || native.width !== m.w || native.height !== m.h) {
    native = makeCanvas(m.w, m.h);
    nativeImg = new ImageData(m.w, m.h);
  }
  const o = opts();
  result = convert(prepare(m, o), m, o);
  draw();
}
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(process);
}

/* ---------- loading animation ---------- */
let actx = null, osc = null;
function audioCtx() {
  actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  actx.resume();
  return actx;
}
// speakers: play out loud; dest: also feed a recording (louder, since nobody is wincing at it live)
function soundStart(speakers = true, dest = null) {
  try {
    const a = audioCtx();
    osc = a.createOscillator();
    osc.type = 'square'; osc.frequency.value = 807;
    for (const [on, target, vol] of [[speakers, a.destination, 0.04], [dest, dest, 0.15]]) {
      if (!on) continue;
      const gain = a.createGain();
      gain.gain.value = vol;
      osc.connect(gain).connect(target);
    }
    osc.start();
  } catch (e) { osc = null; }
}
function soundData() {
  if (!osc) return;
  for (let i = 0; i < 16; i++) osc.frequency.setValueAtTime(Math.random() < 0.5 ? 1020 : 2040, actx.currentTime + i * 0.001);
}
function soundStop() {
  if (osc) { try { osc.stop(); } catch (e) { /* already stopped */ } osc = null; }
}

let recorder = null;
function stopAnim(redraw = true) {
  if (anim === null) return;
  cancelAnimationFrame(anim);
  anim = null;
  soundStop();
  $('play').textContent = '▶ Load it';
  if (recorder) { const r = recorder; recorder = null; r.keep = false; r.stop(); }   // interrupted: discard the video
  if (redraw) draw();
}
// rec: a MediaRecorder capturing the canvas; the run is then timed to 10 s and ends on the finished picture
function play(rec = null) {
  if (anim !== null) { stopAnim(); return; }
  if (!result) return;
  const m = mode(), lp = loadPos(m), pilotT = m.pilot ? 1800 : 500, t0 = performance.now();
  const dataT = rec ? 9400 - pilotT : 8000, hold = rec ? 600 : 0;
  if (rec) soundStart($('sound').checked, rec.audio); else if ($('sound').checked) soundStart();
  $('play').textContent = '■ Stop';
  let last = t0;
  const step = now => {
    const t = now - t0;
    // a covered or backgrounded window gets its frames throttled, which would leave gaps in the video
    if (rec && now - last > 400) { stopAnim(); $('info').textContent = RECORD_STALLED; return; }
    last = now;
    if (t >= pilotT + dataT + hold) {
      recorder = null;
      stopAnim();
      if (rec) rec.stop();
      return;
    }
    if (t < pilotT) draw(0, 'pilot', t);
    else if (t < pilotT + dataT) { draw((t - pilotT) / dataT * (lp.nBit + lp.nAttr), 'data', t); soundData(); }
    else { soundStop(); draw(); }
    anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}

// Record the loading animation, border stripes and tape sound included, as a 10-second video
const VIDEO_TYPE = window.MediaRecorder && cv.captureStream
  ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find(t => MediaRecorder.isTypeSupported(t))
  : null;
function saveVideo() {
  if (recorder) { stopAnim(); return; }
  stopAnim();
  if (!result || !VIDEO_TYPE) return;
  let rec, stream;
  try {
    const audio = audioCtx().createMediaStreamDestination();
    stream = cv.captureStream(30);
    stream.addTrack(audio.stream.getAudioTracks()[0]);
    rec = new MediaRecorder(stream, { mimeType: VIDEO_TYPE, videoBitsPerSecond: 5e6 });
    rec.audio = audio;
  } catch (e) { $('info').textContent = 'This browser could not start a video recording.'; return; }
  const chunks = [], name = `loadscreen-${state.mode}.${VIDEO_TYPE.includes('mp4') ? 'mp4' : 'webm'}`;
  rec.keep = true;
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    stream.getTracks().forEach(t => t.stop());
    $('saveVideo').textContent = 'Save video';
    if (rec.keep) download(new Blob(chunks, { type: VIDEO_TYPE.split(';')[0] }), name);
  };
  recorder = rec;
  $('saveVideo').textContent = 'Recording 10 s… tap to cancel';
  rec.start(1000);
  play(rec);
}
// A hidden page stops drawing, which would leave a gap in the video: give up instead of saving a broken clip
const RECORD_STALLED = 'Recording cancelled because the app was not fully on screen. Keep it visible for the 10 seconds and try again.';
document.addEventListener('visibilitychange', () => {
  if (document.hidden && recorder) { stopAnim(); $('info').textContent = RECORD_STALLED; }
});

/* ---------- export ---------- */
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const pngBlob = () => new Promise(res => { stopAnim(); cv.toBlob(res, 'image/png'); });

// Native screen dumps that emulators and the real machines can load
function nativeBytes() {
  const m = mode(), { w, h } = m, { idx, sets, bg } = result;
  if (m.ext === 'scr') {            // 6144 bitmap + 768 attributes
    const out = new Uint8Array(6912), lp = loadPos(m);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (idx[y * w + x] === sets[lp.attr(x, y)][1]) out[lp.bit(x, y)] |= 0x80 >> (x & 7);
    sets.forEach(([paper, ink], c) => { out[6144 + c] = (paper > 7 || ink > 7 ? 0x40 : 0) | ((paper & 7) << 3) | (ink & 7); });
    return out;
  }
  if (m.ext === 'koa') {            // Koala Painter: bitmap, screen RAM, colour RAM, background
    const out = new Uint8Array(10003);
    out[1] = 0x60;
    sets.forEach((set, c) => {
      const cx = (c % 40) * 4, cy = ((c / 40) | 0) * 8;
      for (let r = 0; r < 8; r++) for (let p = 0; p < 4; p++)
        out[2 + c * 8 + r] |= set.indexOf(idx[(cy + r) * w + cx + p]) << (6 - 2 * p);
      out[8002 + c] = (set[1] << 4) | set[2];
      out[9002 + c] = set[3];
    });
    out[10002] = bg;
    return out;
  }
  if (m.ext === 'art') {            // OCP Art Studio hi-res: bitmap, screen RAM, border
    const out = new Uint8Array(9009);
    out[1] = 0x20;
    sets.forEach(([paper, ink], c) => {
      const cx = (c % 40) * 8, cy = ((c / 40) | 0) * 8;
      for (let r = 0; r < 8; r++) for (let p = 0; p < 8; p++)
        if (idx[(cy + r) * w + cx + p] === ink) out[2 + c * 8 + r] |= 0x80 >> p;
      out[8002 + c] = (ink << 4) | paper;
    });
    out[9002] = state.border;
    return out;
  }
  if (m.ext === 'sc2') {            // BLOAD"file",S: 7-byte header + VRAM 0000-37FF
    const out = new Uint8Array(7 + 0x3800);
    out.set([0xFE, 0, 0, 0xFF, 0x37, 0, 0]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [paper, ink] = sets[y * 32 + (x >> 3)], a = ((y >> 3) * 32 + (x >> 3)) * 8 + (y & 7);
      if (idx[y * w + x] === ink) out[7 + a] |= 0x80 >> (x & 7);
      out[7 + 0x2000 + a] = (ink << 4) | paper;
    }
    for (let i = 0; i < 768; i++) out[7 + 0x1800 + i] = i & 255;
    out[7 + 0x1B00] = 0xD0;         // no sprites
    return out;
  }
  return null;
}

/* ---------- UI ---------- */
function buildModeUI() {
  const mc = MACHINES[state.machine];
  $('modeSel').innerHTML = mc.modes.map(k => `<option value="${k}">${MODES[k].label}</option>`).join('');
  $('modeSel').value = state.mode;
  $('modeRow').hidden = mc.modes.length < 2;
  for (const b of $('machines').children) b.setAttribute('aria-pressed', b.dataset.m === state.machine);
  const m = mode();
  $('info').textContent = m.info;
  $('saveNative').hidden = !m.ext;
  $('saveNative').textContent = m.ext ? `Save .${m.ext}` : '';
  const all = m.groups ? [...new Set(m.groups.flat())] : range(0, m.pal.length);
  $('swatches').innerHTML = all.map(c =>
    `<button type="button" data-c="${c}" aria-label="Border colour ${c}" aria-pressed="${c === state.border}" style="background:${css(m.pal[c])}"></button>`).join('');
}
function setMode(key) {
  const prev = mode().pal;
  state.mode = key; state.machine = MODES[key].machine;
  if (MODES[key].pal !== prev) state.border = MODES[key].border;
  buildModeUI();
  schedule();
}

$('machines').innerHTML = Object.entries(MACHINES).map(([k, v]) => `<button type="button" data-m="${k}">${v.label}</button>`).join('');
$('machines').addEventListener('click', e => { const k = e.target.dataset.m; if (k && k !== state.machine) setMode(MACHINES[k].modes[0]); });
$('modeSel').addEventListener('change', e => setMode(e.target.value));
$('swatches').addEventListener('click', e => {
  if (e.target.dataset.c === undefined) return;
  state.border = +e.target.dataset.c;
  for (const b of $('swatches').children) b.setAttribute('aria-pressed', +b.dataset.c === state.border);
  if (anim === null) draw();
});
for (const id of ['dither', 'amount', 'bright', 'contrast', 'sat', 'fit']) $(id).addEventListener('input', schedule);
$('reset').addEventListener('click', () => { for (const id of ['bright', 'contrast', 'sat']) $(id).value = 0; schedule(); });
$('file').addEventListener('change', e => loadFile(e.target.files[0]));
// Cancel: drop the user's photo and go back to the built-in sample picture
$('cancelPhoto').addEventListener('click', () => {
  srcCanvas = demoImage();
  $('file').value = '';
  $('cancelPhoto').hidden = true;
  resetView();
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); loadFile(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) loadFile(f); });
$('play').addEventListener('click', () => play());

/* ---------- move and zoom the picture ---------- */
function setZoom(z) {
  view.zoom = Math.min(8, Math.max(1, z));
  $('zoom').value = Math.round(view.zoom * 100);
  schedule();
}
function resetView() {
  view.cx = view.cy = 0.5;
  setZoom(1);
}
// dx, dy in CSS pixels: the picture follows the finger
function pan(dx, dy) {
  if (!srcCanvas) return;
  const m = mode(), k = cv.width / cv.clientWidth;
  view.cx -= dx * k * view.vw / (m.w * m.sx) / srcCanvas.width;
  view.cy -= dy * k * view.vh / (m.h * m.sy) / srcCanvas.height;
  schedule();
}
$('zoom').addEventListener('input', e => setZoom(e.target.value / 100));
$('resetView').addEventListener('click', resetView);
cv.addEventListener('wheel', e => { e.preventDefault(); setZoom(view.zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });

// One finger or the mouse drags, two fingers pinch; a touch that never moved is a tap and plays the animation
const ptrs = new Map();
let gesture = null;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) gesture = { moved: 0, t: performance.now(), multi: false };
  else if (gesture) gesture.multi = true;
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p || !gesture) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (ptrs.size === 1) {
    gesture.moved += Math.abs(dx) + Math.abs(dy);
    if (gesture.moved > 6) pan(dx, dy);
  } else if (ptrs.size === 2) {
    const o = [...ptrs].find(([id]) => id !== e.pointerId)[1];
    const before = Math.hypot(p.x - o.x, p.y - o.y), after = Math.hypot(e.clientX - o.x, e.clientY - o.y);
    if (before > 0) setZoom(view.zoom * after / before);
    pan(dx / 2, dy / 2);
  }
  p.x = e.clientX; p.y = e.clientY;
});
for (const type of ['pointerup', 'pointercancel']) cv.addEventListener(type, e => {
  if (!ptrs.delete(e.pointerId) || ptrs.size || !gesture) return;
  const tap = type === 'pointerup' && !gesture.multi && gesture.moved <= 6 && performance.now() - gesture.t < 600;
  gesture = null;
  if (tap) play();
});
$('saveVideo').hidden = !VIDEO_TYPE;
$('saveVideo').addEventListener('click', saveVideo);

// Splash screen: shown once per session, tap to skip
const splash = $('splash');
if (splash) {
  try { sessionStorage.setItem('splash', '1'); } catch (e) { /* storage blocked */ }
  const hide = () => { splash.classList.add('done'); setTimeout(() => splash.remove(), 400); };
  splash.addEventListener('click', hide);
  setTimeout(hide, 1800);
}
$('savePng').addEventListener('click', async () => download(await pngBlob(), `loadscreen-${state.mode}.png`));
$('saveNative').addEventListener('click', () => {
  const b = nativeBytes();
  if (b) download(new Blob([b], { type: 'application/octet-stream' }), `loadscreen.${mode().ext}`);
});
if (navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })) {
  $('share').hidden = false;
  $('share').addEventListener('click', async () => {
    const file = new File([await pngBlob()], `loadscreen-${state.mode}.png`, { type: 'image/png' });
    try { await navigator.share({ files: [file] }); } catch (e) { /* cancelled */ }
  });
}

buildModeUI();
schedule();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

// Chrome/Edge/Android offer installation through this event; iOS uses Share > Add to Home Screen
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('install').hidden = false; });
$('install').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('install').hidden = true; });
addEventListener('appinstalled', () => { $('install').hidden = true; });

/* ---------- About dialog + QR code ---------- */
const APP_URL = 'https://aelena.com/load-screen/';

// Minimal QR encoder: version 3 (29×29), error correction M, byte mode: up to 42 bytes of text.
// Returns rows of booleans (true = dark).
function qrMatrix(text) {
  const N = 29, DATA = 44, ECC = 26, bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > 42) throw new Error('QR text too long');
  // data codewords: mode 0100, 8-bit length, bytes, terminator, padding
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8));
  put(0, Math.min(4, DATA * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const cw = [];
  for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xEC; cw.length < DATA; pad ^= 0xEC ^ 0x11) cw.push(pad);
  // Reed-Solomon over GF(256), polynomial 0x11D
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >> 7) * 0x11D); z ^= ((y >> i) & 1) * x; } return z; };
  const gen = new Array(ECC).fill(0); gen[ECC - 1] = 1;
  for (let i = 0, root = 1; i < ECC; i++, root = mul(root, 2))
    for (let j = 0; j < ECC; j++) { gen[j] = mul(gen[j], root); if (j + 1 < ECC) gen[j] ^= gen[j + 1]; }
  const rem = new Array(ECC).fill(0);
  for (const b of cw) { const f = b ^ rem.shift(); rem.push(0); gen.forEach((g, i) => { rem[i] ^= mul(g, f); }); }
  const all = cw.concat(rem);
  // function patterns
  const mod = range(0, N).map(() => new Array(N).fill(false)), fn = range(0, N).map(() => new Array(N).fill(false));
  const set = (x, y, d) => { if (x >= 0 && x < N && y >= 0 && y < N) { mod[y][x] = d; fn[y][x] = true; } };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(22 + dx, 22 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const format = mask => {
    let r = mask;                                  // EC level M = 00
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = ((mask << 10) | r) ^ 0x5412, bit = i => ((f >> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(N - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, N - 15 + i, bit(i));
    set(8, N - 8, true);
  };
  format(0);                                       // reserve the format areas
  // zigzag data placement
  for (let right = N - 1, i = 0; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < N; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? N - 1 - v : v;
      if (!fn[y][x] && i < all.length * 8) { mod[y][x] = ((all[i >> 3] >> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }
  // try every mask, keep the one with the fewest long runs and the best dark/light balance
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3,
    (x, y) => (((x / 3) | 0) + ((y / 2) | 0)) % 2, (x, y) => (x * y) % 2 + (x * y) % 3,
    (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];
  const flip = m => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!fn[y][x] && MASKS[m](x, y) === 0) mod[y][x] = !mod[y][x]; };
  let best = 0, bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    flip(m); format(m);
    let score = 0, dark = 0;
    for (let a = 0; a < N; a++) for (const get of [b => mod[a][b], b => mod[b][a]]) {
      for (let b = 0, run = 0; b < N; b++) { run = b && get(b) === get(b - 1) ? run + 1 : 1; if (run === 5) score += 3; else if (run > 5) score++; }
    }
    for (const row of mod) for (const d of row) if (d) dark++;
    score += Math.floor(Math.abs(dark * 20 / (N * N) - 10)) * 10;
    if (score < bestScore) { bestScore = score; best = m; }
    flip(m);
  }
  flip(best); format(best);
  return mod;
}

function qrSvg(text) {
  const m = qrMatrix(text), n = m.length + 8;        // 4-module quiet zone
  let d = '';
  m.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

$('aboutBtn').addEventListener('click', () => {
  if (!$('qr').firstChild) $('qr').innerHTML = qrSvg(APP_URL);
  $('about').showModal();
});
$('aboutClose').addEventListener('click', () => $('about').close());
$('about').addEventListener('click', e => { if (e.target === $('about')) $('about').close(); });
$('shareLink').addEventListener('click', async () => {
  try {
    if (navigator.share) await navigator.share({ title: 'Load Screen Generator', url: APP_URL });
    else { await navigator.clipboard.writeText(APP_URL); $('shareLink').textContent = 'Link copied'; }
  } catch (e) { /* cancelled */ }
});
