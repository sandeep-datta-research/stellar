# Stellar — Music Player

<img src="public/logo.svg" alt="Stellar Logo" width="64" height="64" />

**Stellar** is a sleek, free, open-source web music player. Built on top of **Mochy Music** by **realidkroo** ([github.com/realidkroo/Mochy-Music](https://github.com/realidkroo/Mochy-Music)) and distributed under **GPL-3.0**.

> Free and open source. No account required, no ads, no telemetry, no paywalls.

## What's Inside

- **Sleek OLED Design** — Deep black surfaces, Inter extra-bold tight headings, dotted Audio Lab ground, floating pill mini player, translucent pill bottom nav (`Home`, `Search`, `Library`, `Stellar`).
- **4 Switchable Player Styles** (plus interactive Styles carousel):
  - **Desktop Split** — Blurred cover backdrop, left album art + seek bar, right word-timed Flow Lyrics, floating icon rail.
  - **Flagship** — Edge-to-edge album art melting into color-matched blur with bottom synced-lyric preview pill.
  - **Turntable** — Rotating matte-black vinyl record with etched track text and animated pivoting tonearm.
  - **iPod Classic** — Brushed aluminum body, Aqua progress bar, 3D reflected cover art, and working click wheel (`MENU`, wheel scroll, select, transport).
- **Live Music Sources**:
  - **YouTube Music (InnerTube)** — Full-catalog search, autocomplete suggestions, home shelves, lyrics fallback, and full-length streaming via the built-in Node proxy (`server/mochyApiPlugin.ts`) with 512 KB bounded HTTP `Range` (`206 Partial Content`) forwarding.
  - **JioSaavn (320K AAC)** — Full-length AAC streams (320 / 160 / 96 kbps) using the open DES-ECB URL decoder ported from Mochy's `JioSaavnModule.kt` (also used as an automatic fallback if YouTube rejects a track).
  - **Local Audio Files** — Drag-and-drop or import MP3, FLAC, WAV, OGG, M4A, AAC directly into your library (stored in IndexedDB so they persist across reloads).
  - **Audius & iTunes** — Extra optional search chips for Audius open streams and iTunes 30-second previews.
- **Synced Flow Lyrics** — Live word-interpolated lyrics via **LRCLIB** (`lrclib.net`) with YouTube Music lyrics fallback, click-to-seek, blur falloff, and custom LRC editor.
- **Audio Lab (Real Web Audio API DSP)**:
  - 10-band parametric Equalizer + AutoEq-inspired presets (`Flat`, `Harman 2019`, `Sony WH-1000XM5`, `Bass Boost`, `Vocal`, `Electronic`, `Rock`, `Jazz`, `Air`, `Late Night`).
  - **8D Audio** orbital stereo panner with speed & depth.
  - **Spatial Stereo Width** Haas delay stage.
  - **Convolver Reverb** (`Studio`, `Room`, `Hall`, `Cathedral`, `Plate`).
  - **Bass Boost / Clarity**, **Playback Speed (0.5x–2.0x)**, **Slowed + Reverb** & **Nightcore** one-tap modes, **Crossmix crossfade**, and live FFT spectrum visualizer.
- **Profile ID Card, Stats & 2026 Re'cap** — Editable profile card, listening time counter, month tick-ruler scrubber, live dominant-genre donut chart.
- **Customisation** — Live Cover Rounding (`0px–36px`), Blur intensity (`Off`, `Low`, `High`), Accent color, Animation speed, and Settings search.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

> **Hosting note:** YouTube Music InnerTube (`/api/ytm/*`), JioSaavn (`/api/jiosaavn/*`), and the chunked audio proxy (`/api/stream`) run inside Vite's Node middleware (`server/mochyApiPlugin.ts`). Run with `npm run dev` or `npm run preview` (or deploy to a Node host — static-only hosts like GitHub Pages won't serve `/api/*`).

## Credits

Stellar is forked/adapted from **Mochy Music** — huge thanks to the open-source projects that made this possible:

- **Mochy Music** by [realidkroo](https://github.com/realidkroo/Mochy-Music) — original app, design, player styles, and Audio Lab concept.
- **ViviMusic** by [vivizzz007Z](https://github.com/vivizzz007/vivi-music)
- **Metrolist** by [Mostafa Alagamy](https://github.com/mostafaalagamy/Metrolist)
- **SimpMusic** by [maxrave-dev](https://github.com/maxrave-dev/SimpMusic)
- **ArchiveTune** by [Rukamori](https://github.com/rukamori/ArchiveTune)
- **RiMusic / InnerTube** by [fast4x](https://github.com/fast4x/RiMusic)
- **LRCLIB** by [tranxuanthang](https://github.com/tranxuanthang/lrclib)
- **AutoEq** ([autoeq.app](https://autoeq.app))
- **lrc.red** ([lrc.red](https://lrc.red))
