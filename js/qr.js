// QR code for the About screen, generated locally so it works offline
import { range } from './util.js';

// Minimal QR encoder: version 3 (29×29), error correction M, byte mode: up to 42 bytes of text.
// Returns rows of booleans (true = dark).
export function qrMatrix(text) {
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

export function qrSvg(text) {
  const m = qrMatrix(text), n = m.length + 8;        // 4-module quiet zone
  let d = '';
  m.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
