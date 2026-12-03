// The app itself: source picture, rendering, loading animation, exports and UI
import { $, range, clamp, css, makeCanvas } from './util.js';
import { MODES, MACHINES, loadPos } from './machines.js';
import { convert } from './convert.js';
import { qrSvg } from './qr.js';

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
  if ($('crt').checked) crt(m);
}

// Old TV look: soften the pixel edges, then darken the gap between scanlines
let scan = null;
function crt(m) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 0.55;
  ctx.drawImage(native, m.bx, m.by, m.w * m.sx, m.h * m.sy);
  ctx.globalAlpha = 1;
  if (!scan || scan.height !== m.sy) {
    scan = makeCanvas(1, m.sy);
    const g = scan.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(0, m.sy - 1, 1, 1);
  }
  ctx.fillStyle = ctx.createPattern(scan, 'repeat');
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.restore();
}

// The untouched photo in the same framing, for comparing against the conversion
function drawOriginal() {
  if (!srcCanvas || !result) return;
  stopAnim(false);
  const m = mode(), W = m.w * m.sx, H = m.h * m.sy, iw = srcCanvas.width, ih = srcCanvas.height;
  const vx = view.cx * iw - view.vw / 2, vy = view.cy * ih - view.vh / 2;
  ctx.fillStyle = css(m.pal[state.border]);
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#000';
  ctx.fillRect(m.bx, m.by, W, H);
  ctx.save();
  ctx.beginPath(); ctx.rect(m.bx, m.by, W, H); ctx.clip();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(srcCanvas, m.bx - vx / view.vw * W, m.by - vy / view.vh * H, iw / view.vw * W, ih / view.vh * H);
  ctx.restore();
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
  lastClip = null;
  $('shareClip').hidden = true;
  saveSettings();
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
let lastClip = null;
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
    if (!rec.keep) return;
    const blob = new Blob(chunks, { type: VIDEO_TYPE.split(';')[0] });
    download(blob, name);
    // sharing needs a tap of its own, so offer a button rather than opening the share sheet now
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { lastClip = file; $('shareClip').hidden = false; }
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
  saveSettings();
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
$('shareClip').addEventListener('click', async () => {
  if (lastClip) try { await navigator.share({ files: [lastClip] }); } catch (e) { /* cancelled */ }
});

// Hold the button (or Space/Enter) to see the original photo, release to see the conversion again
{
  const btn = $('compare'), show = e => { e.preventDefault(); drawOriginal(); }, hide = () => { if (anim === null) draw(); };
  btn.addEventListener('pointerdown', e => { btn.setPointerCapture(e.pointerId); show(e); });
  for (const type of ['pointerup', 'pointercancel']) btn.addEventListener(type, hide);
  btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) show(e); });
  btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') hide(); });
  btn.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------- options ---------- */
// "Remember my settings" is opt-in: nothing is stored unless it is ticked. The photo itself is never stored.
const STORE = 'loadscreen-settings', FIELDS = ['dither', 'amount', 'fit', 'bright', 'contrast', 'sat'];
function saveSettings() {
  try {
    if (!$('remember').checked) { localStorage.removeItem(STORE); return; }
    localStorage.setItem(STORE, JSON.stringify({
      mode: state.mode, border: state.border, crt: $('crt').checked, sound: $('sound').checked,
      ...Object.fromEntries(FIELDS.map(id => [id, $(id).value])),
    }));
  } catch (e) { /* storage blocked */ }
}
function restoreSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (!s) return;
    $('remember').checked = true;
    if (MODES[s.mode]) {
      const m = MODES[s.mode], allowed = m.groups ? m.groups.flat() : range(0, m.pal.length);
      state.mode = s.mode; state.machine = m.machine;
      state.border = allowed.includes(s.border) ? s.border : m.border;
    }
    for (const id of FIELDS) if (s[id] != null) $(id).value = s[id];
    $('crt').checked = !!s.crt; $('sound').checked = !!s.sound;
  } catch (e) { /* storage blocked or damaged: start with defaults */ }
}
for (const id of ['crt', 'sound', 'remember']) $(id).addEventListener('change', () => {
  saveSettings();
  if (id === 'crt' && anim === null) draw();
});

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

restoreSettings();
buildModeUI();
schedule();

// A photo sent from another app's share sheet (installed app on Android): the service worker parked it in a cache
if (new URLSearchParams(location.search).has('shared')) {
  history.replaceState(null, '', location.pathname);
  (async () => {
    try {
      const c = await caches.open('loadscreen-shared'), r = await c.match('image');
      if (r) { loadFile(await r.blob()); await c.delete('image'); }
    } catch (e) { /* nothing to load */ }
  })();
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

// Chrome/Edge/Android offer installation through this event; iOS uses Share > Add to Home Screen
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('install').hidden = false; });
$('install').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('install').hidden = true; });
addEventListener('appinstalled', () => { $('install').hidden = true; });

/* ---------- About dialog + QR code ---------- */
const APP_URL = 'https://aelena.com/load-screen/';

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
