# rm -rf memories

A terminal deletes someone's memories, one file at a time. An 88-second film made entirely of code: the pictures are drawn live in the browser with [Three.js](https://threejs.org), and the music is synthesised in Python.

**[Open the live page](https://bybardia.github.io/rm-rf-memories/)** (3 MB, runs on your graphics card) or **[watch the film](https://bybardia.github.io/rm-rf-memories/film/)** (1080p video, 30 MB). Turn the sound on.

[![A child made of light loses a kite over a field at dusk](public/poster.jpg)](https://bybardia.github.io/rm-rf-memories/)

There are no photos, recordings, samples or 3D models in it. The people, the kite and the kitchen are up to 60,000 particles placed by code. Every instrument and the humming voice are computed from scratch.

The commands you see are animated text. Nothing in this repository runs them.

## Run it

You need [Node.js](https://nodejs.org).

```
npm install
npm run dev
```

Then open http://127.0.0.1:5198. `npm run build` writes the finished page to `dist/`.

| Key | Does |
|---|---|
| Space | play and pause |
| ← → | one second back or forward, five with Shift |
| , . | one frame back or forward |
| M | sound on and off |
| F | full screen |

## How it is put together

- `timeline.json` holds every moment of the film. The pictures and the music both read it, so they always agree. `tools/make-timeline.mjs` writes it.
- `src/film.js` draws any moment as a pure function of time. The same second always gives the same picture.
- `src/scenes/` has one file per memory.
- `sound/` has the instruments, the voice, the score and the mix.

## Rebuild the parts

| Command | Makes |
|---|---|
| `node tools/make-timeline.mjs` | `timeline.json` |
| `python sound/mix.py all` | the soundtrack and its separate layers, in `audio/` (first `pip install -r sound/requirements.txt`) |
| `node tools/render.mjs` | the 1080p film, in `render/` (needs ffmpeg and the soundtrack) |
| `node tools/check-player.mjs` | a test that plays the live page and measures speed and sync |

The rendering tools were written for Windows with an NVIDIA graphics card, and use the browser from `npx playwright-core install chromium-headless-shell`. A render works in 10-second segments, can be stopped and resumed, and pauses when the card gets hot.

## License

The code is under the [MIT License](LICENSE). The film, still images and soundtrack are under [CC BY 4.0](LICENSE-MEDIA.md). Three.js (MIT) and the font JetBrains Mono (SIL Open Font License 1.1) keep their own licenses.

Made with Claude Code.
