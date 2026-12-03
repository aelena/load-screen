# Load Screen Generator

<!-- badges-start -->
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat)](https://github.com/aelena/load-screen/blob/main/LICENSE) [![Website](https://img.shields.io/website?url=https%3A%2F%2Faelena.com%2Fload-screen%2F&style=flat&label=app)](https://aelena.com/load-screen/) [![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?style=flat&logo=pwa&logoColor=white)](https://aelena.com/load-screen/) [![Language](https://img.shields.io/github/languages/top/aelena/load-screen?style=flat)](https://github.com/aelena/load-screen)
<!-- badges-end -->

Turn any picture into a loading screen in the style of the ZX Spectrum, Commodore 64, Amstrad CPC or MSX.

**Try it: <https://aelena.com/load-screen/>**

It is a small installable web app (PWA). Everything runs in the browser: pictures never leave your device, and once loaded the app works offline.

## What it does

Each of these machines had hard limits on how many colours could appear where, and those limits are what gave their graphics a recognisable look. The app reproduces them rather than just applying a retro filter.

| Machine | Mode | Resolution | Colour rule |
|---|---|---|---|
| ZX Spectrum | Standard | 256×192 | 15 colours; 2 per 8×8 cell, both of the same brightness (attribute clash) |
| Commodore 64 | Multicolour | 160×200, double-wide pixels | 16 colours; 3 per 4×8 cell plus one background shared by the whole screen |
| Commodore 64 | Hi-res | 320×200 | 16 colours; 2 per 8×8 cell |
| Amstrad CPC | Mode 0 | 160×200, double-wide pixels | 16 colours chosen from 27, usable anywhere |
| Amstrad CPC | Mode 1 | 320×200 | 4 colours chosen from 27 |
| Amstrad CPC | Mode 2 | 640×200, tall pixels | 2 colours chosen from 27 |
| MSX | Screen 2 | 256×192 | 15 fixed colours; 2 per 8×1 strip (TMS9918A chip) |

Other features:

- **Dithering:** Floyd–Steinberg, Atkinson, ordered (Bayer) or none, with an amount slider.
- **Tone and framing:** brightness, contrast and saturation; crop to fill the screen or fit the whole picture.
- **Border colour:** any colour from the machine's palette.
- **Loading animation:** "Load it" replays a tape load, with border stripes and the picture filling in the order of each machine's screen memory. Tape sound is optional.
- **Export:** PNG for every mode, plus native screen files:

  | Format | Machine | Contents |
  |---|---|---|
  | `.scr` | ZX Spectrum | 6912-byte screen dump |
  | `.koa` | C64 multicolour | Koala Painter |
  | `.art` | C64 hi-res | OCP Art Studio |
  | `.sc2` | MSX | `BLOAD"file",S` screen dump |

  The native files have the correct sizes and layouts but have not yet been checked in emulators.
- **Input:** file picker (offers the camera on a phone), drag and drop, or paste.
- **Sharing:** the About screen shows a QR code for the app's address.

## Installing

- **Android, desktop Chrome or Edge:** open the link and use the "Install app" button in the header.
- **iPhone or iPad:** open the link in Safari, then Share → Add to Home Screen.

## How the conversion works

1. The picture is cropped or fitted to the machine's screen shape and scaled down to its native resolution, then the tone sliders are applied.
2. It is dithered against the machine's full palette, ignoring the per-cell limits.
3. That result decides which colours survive:
   - on the Spectrum, C64 and MSX, each cell keeps the colours it uses most (the C64 multicolour background is the colour that covers the most pixels overall);
   - on the CPC, the best 16, 4 or 2 colours for the whole screen are picked by a greedy search with a swap-refinement pass.
4. The picture is dithered again, this time restricted to the colours each cell or the screen may use.

Palettes: Spectrum with normal level 215 and bright 255, Colodore for the C64, three levels per gun for the CPC's 27 colours, and a commonly used TMS9918A palette for MSX.

## Running locally

There is no build step and no dependencies. Serve the folder with any static server, for example:

```sh
python -m http.server 8765 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8765/>. Opening `index.html` straight from disk also works, but without the service worker.

## Project layout

| File | Purpose |
|---|---|
| `index.html` | Page markup and styles |
| `app.js` | Palettes, mode definitions, conversion, loading animation, exports, UI, QR encoder |
| `sw.js` | Service worker: network first, cache when offline |
| `manifest.webmanifest`, `icon-*.png` | PWA manifest and icons |

## Deployment

The site is served by GitHub Pages from the root of the `main` branch, so pushing to `main` publishes it.

## Known limits

- The crop is always centred; there is no manual pan or zoom.
- Pictures that are already pixel art come out noisier than photos, because they are rescaled and dithered again. Setting dithering to "None" helps.
- There is no native file export for the Amstrad CPC.

## References

- [ZX Spectrum graphic modes](https://en.wikipedia.org/wiki/ZX_Spectrum_graphic_modes)
- [C64 graphics modes](https://www.c64-wiki.com/wiki/Graphics_Modes)
- [Amstrad CPC video modes](https://www.cpcwiki.eu/index.php/Video_modes)

## License

[MIT](LICENSE)
