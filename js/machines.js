// The four computers: palettes, screen modes and screen-memory layout
import { range, hex } from './util.js';

/* ---------- palettes ---------- */
export const PAL = {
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
export const MODES = {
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
export const MACHINES = {
  zx: { label: 'Spectrum', modes: ['zx'] },
  c64: { label: 'C64', modes: ['c64m', 'c64h'] },
  cpc: { label: 'Amstrad', modes: ['cpc0', 'cpc1', 'cpc2'] },
  msx: { label: 'MSX', modes: ['msx2'] },
};

// Where each pixel's data sits in the machine's screen memory, i.e. the order a tape fills it in
export function loadPos(m) {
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
