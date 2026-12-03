# Card Flavor Narrator

A mobile-first Progressive Web App for creating card sets, writing flavor text and listening to it narrated - with free, on-device AI voices. No backend, no accounts, no API keys; everything is stored in your browser.

## Features

- **Sets & cards** - create, edit, duplicate, favorite, move, delete; drag-and-drop reordering (touch, mouse, keyboard); long-press for quick actions; swipe between cards.
- **Artwork** - JPG/PNG/WEBP uploads, auto-resized with thumbnails, plus an artwork gallery.
- **Search, filter, sort** - instant search across names, flavor text, sets and tags with suggestions and history; filter by set, voice, tag, favorites, recently narrated/created; five sort orders.
- **Narration engines**
  - **Kokoro** (`kokoro-js`, Kokoro-82M) - natural AI voices running locally in a Web Worker. One-time ~90 MB model download, then fully offline.
  - **Web Speech API** - instant browser voices; always the fallback.
  - `Automatic` mode uses Kokoro once it has been downloaded, otherwise browser speech.
- **10 voice presets** (Fantasy Narrator, Wise Sage, Dark Villain, Ancient Dragon…) with previews, and **6 playback modes** (Standard, Storytelling, Dungeon Master, Epic Fantasy, Horror, Character Voice).
- **Playlists** - play whole sets with previous/next/repeat/shuffle; persistent mini player with Media Session (lock-screen) controls.
- **Live AI playback** - select AI voice in Settings and play a card or a whole set without generating audio in advance. Uncached narration is generated a segment at a time; saved Studio audio is reused when available.
- **Narration Studio** - queue audio generation, cache in IndexedDB, download as WAV or MP3.
- **Share & backup** - export/import JSON for cards, sets, collections; copyable share links; full backup/restore.
- **PWA** - installable, offline-capable (assets, library, cached audio).
- **Accessible** - ARIA labels, keyboard navigation, dark/light themes, high-contrast mode, adjustable text size, 44px touch targets.

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
npm run icons      # regenerate PWA PNG icons from public/favicon.svg
```

On Linux, if `npm install` fails downloading optional ONNX Runtime CUDA binaries, run `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm install`. The app uses the browser's WebAssembly runtime, not the Node.js CUDA backend.

## Deploying to GitHub Pages

The app is fully static and uses `HashRouter` with a relative `base`, so it works from any sub-path.

1. In the repository settings, set **Pages → Source** to **GitHub Actions**.
2. Push to `main`. [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds and publishes `dist/`.

## Notes

- **Speech rate** applies to both engines; **pitch** only affects browser voices (Kokoro voices are chosen per preset).
- Downloadable audio requires the Kokoro engine - browser speech cannot be captured as a file.
- Live AI playback needs the one-time model download and may pause between segments while they are generated. It does not save generated audio; use Narration Studio to cache or download it. Seeking is available for saved audio only.
- The Kokoro model is fetched from Hugging Face and the ONNX Runtime WebAssembly files from jsDelivr on first use, then cached by the browser / service worker for offline use.
- Share links contain text only (no artwork) to stay short; use JSON export to include images.
- All data lives in your browser (IndexedDB + LocalStorage). Use **Settings → Full backup** regularly.
