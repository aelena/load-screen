# Load Screen Generator

<!-- badges-start -->
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat)](https://github.com/aelena/load-screen/blob/main/LICENSE) [![Website](https://img.shields.io/website?url=https%3A%2F%2Faelena.com%2Fload-screen%2F&style=flat&label=app)](https://aelena.com/load-screen/) [![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?style=flat&logo=pwa&logoColor=white)](https://aelena.com/load-screen/) [![Language](https://img.shields.io/github/languages/top/aelena/load-screen?style=flat)](https://github.com/aelena/load-screen)
<!-- badges-end -->

Turn any picture into a loading screen in the style of the ZX Spectrum, Commodore 64, Amstrad CPC or MSX.

![example](/examples/example01.jpeg "Example")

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
- **Video:** "Save video" records the loading animation, border stripes and tape sound included, as a 10-second clip.
- **Cancel:** after loading a photo, "Cancel" discards it and brings back the built-in sample picture.
- **Compare:** hold the "Hold: original" button on the picture to see the untouched photo in the same framing.
- **Old TV look:** optional scanlines and softened pixels, applied to the preview, the PNG and the video.
- **Share into the app:** once installed on Android, the app appears in the share sheet of your gallery, so a photo can be sent straight to it.
- **Input:** file picker (offers the camera on a phone), drag and drop, or paste.
- **Sharing:** the About screen shows a QR code for the app's address.

## Controls

Every change is applied to the preview straight away.

### Machine and mode

Pick the computer, then (for the C64 and Amstrad) the screen mode. The mode sets the resolution, pixel shape and colour rule from the table above; the line of text under the selector describes the one in use. Switching machine resets the border colour, because each machine has its own palette.

### Dithering

Dithering mixes dots of the few available colours so that, from a distance, they read as shades the machine cannot show.

| Option | What it does | Good for |
|---|---|---|
| Floyd–Steinberg | Passes each pixel's colour error on to its neighbours. Smooth gradients, organic-looking grain. | Photos (default) |
| Atkinson | Same idea, but passes on only part of the error. Cleaner and higher contrast; loses detail in very dark and very light areas. | Line art, a crisp early-Macintosh look |
| Ordered (Bayer) | Uses a fixed 4×4 pattern. Regular cross-hatch texture that stays put inside cells. | The look of hand-converted 8-bit art; less colour clash |
| None | Each pixel takes the nearest allowed colour. Flat areas, hard edges. | Pixel art, logos, pictures that are already retro |

### Amount

How strong the dithering is, from 0 to 100% (default 85%). Lower values give flatter, cleaner areas with more banding; higher values give smoother shading with more grain. On the cell-based machines, turning it down also reduces stray speckles where a cell cannot hold the colours it needs. It has no effect when dithering is "None".

### Framing

| Option | What it does |
|---|---|
| Fill the screen (crop) | Scales the picture until it covers the whole screen and cuts off what overhangs, keeping the centre. |
| Fit whole picture | Shows the entire picture and fills the leftover space with black bars. |

The screen shape is 4:3 on the Spectrum and MSX and 16:10 on the C64 and Amstrad.

### Zoom and position

To focus on a face or any part of the picture:

- **Zoom** goes from 100% (the plain framing above) to 800%. You can also pinch the picture with two fingers, or use the mouse wheel over it.
- **Drag the picture** with a finger or the mouse to move it around. It stops at the picture's edges, so you never drag empty space into view.
- **Reset** returns to 100%, centred. Loading a new picture also resets it.

With "Fit whole picture", zooming in gradually pushes the black bars out until the picture fills the screen. A quick tap on the picture, without dragging, still plays the loading animation. Because touching the picture now moves it, scroll the page on a phone by swiping anywhere outside the picture.

### Tone

These adjust the picture before it is converted, which often matters more than the dithering choice: small palettes reward strong, simple colours.

| Slider | Range | Effect |
|---|---|---|
| Brightness | −100 to +100 | Lightens or darkens everything. Raise it if the result is swallowed by black. |
| Contrast | −100 to +100 | Pushes tones apart or together. Raising it gives bolder shapes and less dither noise. |
| Saturation | −100 to +100 | Colour intensity. Raise it to steer pixels towards the pure primaries these palettes are made of; −100 gives a greyscale source. |

"Reset" returns all three to 0.

### Border

The colour of the area around the picture, chosen from the current machine's palette. It is included in the PNG, and in the `.art` file for the C64.

### Load it

Plays the loading animation; tapping the picture does the same, and tapping again stops it. "Tape sound during loading" adds the pilot tone and data noise.

### Save and share

- **Save PNG** saves the screen with its border at a size suited to sharing (960×720 for the Spectrum and MSX, 768×576 for the C64 and Amstrad).
- **Save .scr / .koa / .art / .sc2** saves the native file for the current mode, where one exists.
- **Save video** records a 10-second clip of the loading animation with the border stripes and the tape sound, ending on the finished picture. Recording happens in real time, so it takes 10 seconds; tap the button again to cancel, and keep the app in the foreground while it records. The file is MP4 where the browser can record it, otherwise WebM. The sound is always in the video; the "Tape sound" tick box only decides whether you also hear it while recording. MSX clips have no border stripes, because MSX tape loading did not flash the border.
- **Share clip…** appears after a recording finishes, on devices that support it, and sends the clip to another app. Changing any setting hides it again, because the clip no longer matches the picture.
- **Share…** appears on devices that support it and sends the PNG to another app.

### Options

| Option | What it does |
|---|---|
| Tape sound during loading | Plays the pilot tone and data noise with the loading animation. |
| Old TV look (scanlines) | Softens the pixel edges and darkens the gap between scanlines, roughly how these screens looked on a television. It affects the preview, the PNG and the video, but not the native files. |
| Remember my settings on this device | Off by default. When ticked, the machine, mode, dithering, framing choice, tone sliders, border colour and the other options are restored the next time you open the app. Your photo, zoom and position are never stored. Unticking it erases what was saved. |

On a phone the picture stays pinned to the top of the screen while you scroll through the controls, so you can see the effect of each slider as you move it.

### Tips

- Clash-heavy result on the Spectrum or MSX? Raise contrast and saturation, lower the dithering amount, or try "Ordered".
- Amstrad Mode 1 looks washed out? With only 4 colours, raise saturation and contrast so the picture commits to a few strong hues.
- Faces and skin tones usually come out best on the C64 multicolour and Amstrad Mode 0 modes.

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

Then open <http://127.0.0.1:8765/>. Opening `index.html` straight from disk does not work: browsers only load script modules over HTTP.

## Project layout

```
index.html              page markup
manifest.webmanifest    PWA manifest
sw.js                   service worker: network first, cache when offline
css/styles.css          all styles
js/app.js               source picture, rendering, loading animation, exports, UI
js/machines.js          palettes, screen modes and screen-memory layout of the four computers
js/convert.js           dithering and colour selection
js/qr.js                QR code encoder for the About screen
js/util.js              small shared helpers
icons/                  app icons
examples/               pictures used in this README
```

The scripts are plain ES modules loaded straight by the browser. `sw.js`, `index.html` and the manifest have to stay at the root, because a service worker can only control pages at or below its own folder.

When adding a file the app needs, list it in `ASSETS` in `sw.js` and bump the `CACHE` name there, or it will not be available offline.

## Deployment

The site is served by GitHub Pages from the root of the `main` branch, so pushing to `main` publishes it.

## Known limits

- Pictures that are already pixel art come out noisier than photos, because they are rescaled and dithered again. Setting dithering to "None" helps.
- There is no native file export for the Amstrad CPC.

## For the curious

Why did these four machines look so different from each other? In the early 1980s memory was the expensive part. A full-colour picture at these resolutions would have eaten most of a home computer's RAM, so each designer found a different way to store less than "one colour per pixel". Each shortcut left its own fingerprint on the screen.

### ZX Spectrum: colour as a coarse overlay

The Spectrum stores the picture twice. One layer is a sharp 256×192 bitmap that only says "ink" or "paper" for each pixel. The other is a coarse 32×24 grid of *attributes*, one per 8×8 block, saying which two of the 8 colours ink and paper are, plus a brightness bit that applies to both and a flash bit. The whole screen fits in 6912 bytes.

The price is *attribute clash*: a third colour cannot enter a block, so colour bleeds in squares around anything detailed. Spectrum artists designed around the grid, which is why its graphics so often have black outlines and blocky colour areas.

- [ZX Spectrum graphic modes](https://en.wikipedia.org/wiki/ZX_Spectrum_graphic_modes) (Wikipedia)
- [Attribute clash](https://en.wikipedia.org/wiki/Attribute_clash) (Wikipedia)

### Commodore 64: a choice between sharp and colourful

The C64's video chip, the VIC-II, has a fixed palette of 16 rather muted colours and several modes. Two matter for full-screen pictures:

- **Hi-res bitmap** is the same idea as the Spectrum: 320×200, with two colours per 8×8 cell, but any two of the 16.
- **Multicolour bitmap** halves the horizontal resolution to 160×200, making the pixels twice as wide. In exchange each cell gets three colours of its own plus a background colour shared by the whole screen.

Most C64 loading screens used multicolour, which is where the machine's chunky, painterly look comes from. The chip also has text modes and hardware sprites, which this app does not use.

- [Graphics modes](https://www.c64-wiki.com/wiki/Graphics_Modes) (C64-Wiki)
- [Standard bitmap mode](https://www.c64-wiki.com/wiki/Standard_Bitmap_Mode) and [multicolour bitmap mode](https://www.c64-wiki.com/wiki/Multicolor_Bitmap_Mode) (C64-Wiki)
- [MOS Technology VIC-II](https://en.wikipedia.org/wiki/MOS_Technology_VIC-II) (Wikipedia)

### Amstrad CPC: no cells, just a trade-off

The CPC has no colour cells at all. Every pixel can be any colour in the current palette, so there is no clash. Instead, the same 16 KB of screen memory is cut up in three ways, trading resolution for colours:

| Mode | Resolution | Colours on screen |
|---|---|---|
| 0 | 160×200 | 16 |
| 1 | 320×200 | 4 |
| 2 | 640×200 | 2 |

The colours on screen are picked from a hardware palette of 27 (three levels each of red, green and blue), and they are vivid. Mode 0, with its wide pixels and bright colours, is the classic CPC loading-screen look; Mode 1 was the usual choice for games that needed finer detail.

- [Video modes](https://www.cpcwiki.eu/index.php/Video_modes) (CPCWiki)
- [CPC palette](https://www.cpcwiki.eu/index.php/CPC_Palette) (CPCWiki)

### MSX: the Spectrum's idea, sliced thinner

First-generation MSX machines use a Texas Instruments chip, the TMS9918A, with 15 fixed colours plus transparent. Its bitmap-like mode, called Screen 2 in MSX BASIC, is 256×192 like the Spectrum and also allows two colours per block. The difference is the block size: 8 pixels wide but only 1 pixel tall.

So colour can change on every line, and clash only happens horizontally. MSX pictures are noticeably more colourful than Spectrum ones, with a tell-tale tendency towards short horizontal streaks. The same chip was used in the ColecoVision and the Sega SG-1000. Later MSX2 machines added true bitmap modes with many more colours, which this app does not cover.

- [SCREEN 2](https://www.msx.org/wiki/SCREEN_2) (MSX Wiki)
- [TMS9918](https://en.wikipedia.org/wiki/TMS9918) (Wikipedia)

## License

[MIT](LICENSE)
