// Picture conversion: dithering and choosing which colours each cell or screen may use
import { range, clamp } from './util.js';

// Weighted RGB + luma distance: cheap and close enough to perception for tiny palettes
export function dist(r, g, b, p) {
  const dr = r - p[0], dg = g - p[1], db = b - p[2];
  const dl = dr * 0.299 + dg * 0.587 + db * 0.114;
  return (dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114) * 0.75 + dl * dl;
}

export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Map every pixel to the nearest colour of the set allowed at that position, with dithering
export function quantize(src, w, h, pal, setAt, o, spread) {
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
export function pickGlobal(pre, pal, n) {
  const hist = new Float64Array(pal.length);
  for (let i = 0; i < pre.length; i++) hist[pre[i]]++;
  const D = pal.map(a => pal.map(b => dist(...a, b)));
  // With very few colours what matters is which blends dithering can reach, so also measure each colour's
  // distance to the nearest line between two chosen colours. Otherwise the picks huddle around one hue.
  const blend = n <= 4;
  const inner = (u, v) => {
    const lu = u[0] * 0.299 + u[1] * 0.587 + u[2] * 0.114, lv = v[0] * 0.299 + v[1] * 0.587 + v[2] * 0.114;
    return (u[0] * v[0] * 0.299 + u[1] * v[1] * 0.587 + u[2] * v[2] * 0.114) * 0.75 + lu * lv;
  };
  const segMemo = new Map();
  const seg = (c, a, b) => {
    const key = (c * pal.length + a) * pal.length + b;
    let d = segMemo.get(key);
    if (d === undefined) {
      const ab = pal[b].map((v, i) => v - pal[a][i]), ac = pal[c].map((v, i) => v - pal[a][i]);
      const len = inner(ab, ab), t = len ? Math.max(0, Math.min(1, inner(ac, ab) / len)) : 0;
      d = dist(...pal[c], pal[a].map((v, i) => v + ab[i] * t));
      segMemo.set(key, d);
    }
    return d;
  };
  const cost = set => {
    let t = 0;
    for (let c = 0; c < pal.length; c++) {
      if (!hist[c]) continue;
      let m = 1e12;
      for (const s of set) if (D[c][s] < m) m = D[c][s];
      if (blend) {
        let r = m;
        for (let i = 0; i < set.length; i++) for (let j = i + 1; j < set.length; j++) r = Math.min(r, seg(c, set[i], set[j]));
        m = r + 0.25 * m;
      }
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
export function pickCells(pre, mode) {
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

export function convert(src, mode, o) {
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
