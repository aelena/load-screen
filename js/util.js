// Small helpers shared by every module

export const $ = id => document.getElementById(id);
export const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
export const clamp = v => (v < 0 ? 0 : v > 255 ? 255 : v);
export const hex = s => s.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)));
export const css = p => `rgb(${p[0]},${p[1]},${p[2]})`;
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
