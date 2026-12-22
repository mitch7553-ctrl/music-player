# Sonora · music-player

A local MP3 player built with React, TypeScript, Vite and Tailwind. Import your collection once, then browse, organize and play it offline on the same device. Vercel serves static files. Audio, extracted artwork, tags, playlists and playback state stay in the browser.

![Sonora desktop library with a demo collection](docs/desktop.png)

[Mobile library](docs/mobile.png) · [Now Playing](docs/playing.png) · [Queue drawer](docs/queue.png)

<!-- Screenshot placeholder: replace with your own upload progress capture. -->
<!-- Screenshot placeholder: add a light theme playlist detail capture. -->

## Quick start

Use Node 22.17.1 or a compatible newer Node 22 release and npm. Run these commands at the repository root.

```sh
npm ci
npm run dev
```

Keep the terminal running and open [http://127.0.0.1:56143/](http://127.0.0.1:56143/). If Vite reports that port 56143 is in use, check whether Sonora is already running at that address. The fixed address keeps your browser library consistent between runs.

The development flag in `.env.development` seeds a fresh database with 12 fictional tracks, short synthesized audio loops and three playlists. The demo starts paused. Set `VITE_SEED_DEMO=false` in `.env.development.local` and restart Vite to disable seeding. Use a fresh browser profile or port for an empty library. Changing the flag leaves existing records intact.

```sh
npm run lint
npm test
npm run build
npm run preview
```

The build runs strict TypeScript checks and writes the production PWA to `dist/`. The service worker runs in production builds only. [Preview](http://127.0.0.1:56144/) uses a different origin from development and starts with an empty library. No environment secrets or database server are required. Run `npm run format` to apply Prettier.

## Features and controls

| Page                              | What you can do                                                                                                                                                        |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/upload`                         | Drop a batch of MP3s or choose files. Watch import progress, duplicates and errors.                                                                                    |
| `/songs`                          | Search by title, artist, album or genre. Filter by genre and sort by date, title, artist, album or duration. Select multiple songs to queue them or add to a playlist. |
| `/liked`                          | Find songs saved with the heart button.                                                                                                                                |
| `/playlists` and `/playlists/:id` | Create, rename and delete playlists. Search, add, remove, reorder, play or enqueue songs.                                                                              |
| `/now-playing`                    | Scrub, play, pause, skip, shuffle, repeat and manage the queue. The persistent mini player keeps working across routes.                                                |

- Press **/** to focus search. Use **Tab** and **Shift+Tab** to reach controls. Use arrow keys on the seek and volume sliders.
- Open a song’s **…** menu for **Play next**, **Add to queue**, **Add to playlist**, selection and playlist removal.
- **Play all** replaces the queue with the visible results. **Play next** inserts after the current song. **Clear queue** stops playback and removes the current song and history from the queue. Library data stays intact.
- Drag a grip to move an upcoming song. With the grip focused, press **Space**, use **↑ / ↓**, then **Space** to drop or **Esc** to cancel. Playlist grips appear in **Playlist order** after clearing searches, filters and multi-select.
- The shuffle button rearranges upcoming tracks. Repeat cycles through off, all and one. On supported devices, Media Session exposes metadata, playback and seek controls to the operating system.
- Open **Settings** for the light and dark themes and library backups.

## Deploy to Vercel

1. Push this project, including `package-lock.json`, to your Git provider.
2. In Vercel, choose **Add New → Project** and import the repository. Select its root and the **Vite** framework preset.
3. Use `npm ci` for installation, `npm run build` for the build and `dist` for the output directory. Choose **Deploy**.
4. Open the HTTPS production address. Reload `/songs` and a playlist URL directly to confirm routing. The included [Vercel configuration](vercel.json) rewrites SPA paths to the shell and requests revalidation of the service worker. See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

Use a stable production hostname for your music. Localhost, preview deployments and the production domain each have separate libraries.

## Install and verify offline use

Open the deployed HTTPS site or run the production preview on localhost. Visit it online at least once and wait for the service worker to activate. In Chromium, check **DevTools → Application → Manifest** and **Service Workers**. Choose the browser’s install action when offered. See [MDN’s installability guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

In Safari on iPhone, open **Share → Add to Home Screen** and enable **Open as Web App** if offered. Launch the installed app and import a small test collection there first. See [Apple’s Home Screen instructions](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios).

Workbox precaches the HTML shell, hashed JavaScript and CSS, local font, banner, icons, manifest, offline page and lazy metadata parser. Known routes use the cached shell. Unmatched offline navigations use `offline.html`. The worker generates thumbnails from IndexedDB under `/_art/` and caches up to 160 entries, oldest first for eviction. Full-size artwork and playback use local object URLs that are revoked on replacement or unmount. Audio stays in IndexedDB.

## Backup and restore

1. Choose **Settings → Export metadata**. Save the dated JSON file alongside your original MP3s.
2. In the destination browser choose **Settings → Restore backup** and select that JSON file. The importer checks the version and record shapes, adds missing tracks and playlists and keeps existing IDs unchanged.
3. Existing audio and artwork are linked by ID. Entries marked **Relink original MP3** need their files again. Drop the same files on **Upload** to reconnect them while preserving playlist references and likes.

The JSON contains track metadata, likes and ordered playlists. It excludes audio, artwork bytes, the queue and settings. Keep a separate copy of your MP3s. Renaming a file preserves its ID. Editing its tags or transcoding it changes the file hash and creates a different song. Demo records are for development and require the demo data to play.

## Data model

```mermaid
flowchart LR
    P["playlists<br/>id, name, trackIds[], timestamps"] -->|ordered IDs| T
    S["app → settings<br/>theme, volume, repeat, shuffle<br/>lastQueue, lastTrackId, lastPosition"] -->|queue IDs and index| T
    T["tracks<br/>id, title, artist, album, duration<br/>year?, genre?, artworkBlobId?<br/>liked?, missing?, timestamps"] -->|id| A["blobs · audio<br/>id, type, blob"]
    T -->|artworkBlobId| B["blobs · artwork<br/>id, type, blob"]
```

- The `sonora` IndexedDB schema uses `idb`. Version 1 creates four stores. Version 2 adds the track creation-time index in a versioned upgrade transaction. Creation and update times are epoch milliseconds. Duration and position are seconds.
- SHA-256 of the file bytes supplies the audio and track key. The artwork key prefixes it with `art-`. Import probes browser playback metadata and reads ID3 tags with `music-metadata`. Missing tags fall back to `Artist - Title.mp3` or the filename. Missing covers use deterministic colors and initials.
- Each track and its blobs commit atomically. Playlists keep unique IDs in user order. Queues allow duplicates and use a zero-based current index, with −1 for an empty queue.
- One native audio element serves every page. The player saves position periodically and on pause or page hide. Reload restores the session paused. Timelines use animation frames independently from the library list.

## Project map

```text
.
├── index.html
├── package.json, package-lock.json, .env.development
├── vite.config.ts, tsconfig.json, vercel.json
├── tailwind.config.ts, postcss.config.cjs
├── eslint.config.js, .eslintrc.cjs, .prettierrc, .prettierignore
├── playwright.config.ts
├── public/
│   ├── manifest.webmanifest, offline.html, sunset.webp
│   └── icons/  icon.svg, icon-192.png, icon-512.png, maskable.png, apple.png
├── src/
│   ├── main.tsx, App.tsx, types.ts, sw.ts, covers.webp
│   ├── styles/tailwind.css
│   ├── db/indexedDb.ts
│   ├── hooks/  useIndexedDb.ts, usePlayer.ts
│   ├── lib/  audio.ts, backup.ts, demo.ts, filter.ts, id3.ts, queue.ts
│   ├── pages/  Upload.tsx, Songs.tsx, Playlists.tsx, PlaylistDetail.tsx, NowPlaying.tsx
│   └── components/
│       ├── Artwork.tsx, SongList.tsx, UploadDropzone.tsx, PlaylistCard.tsx
│       ├── PlayerBar.tsx, QueueDrawer.tsx, Sortable.tsx
│       └── TopBar.tsx, SearchBar.tsx, Menu.tsx, DialogHost.tsx, dialogs.ts
├── tests/  core.test.ts, library.e2e.ts
├── docs/  desktop.png, mobile.png, playing.png, queue.png
└── README.md, ARTWORK.md
```

[Artwork sources and prompts](ARTWORK.md)

## Acceptance checks

Run the following with a production preview or deployed build in a fresh browser profile.

1. Upload at least three MP3s including a tagged file with a cover and a file without artwork. Import a duplicate. Verify the progress report, skipped duplicate, metadata, cover and initials on **All Songs**.
2. Search for an artist, filter by genre, sort by title, then clear the search and filter. Choose **Select**, check several songs and choose **Add to queue**.
3. Press **Play** and open **Now Playing**. Scrub, pause, resume, change tracks and cycle shuffle and repeat. Confirm playback continues when you change pages.
4. Expand **Queue**, move an upcoming song, remove one, collapse and reopen. Use **Play next** from another song’s menu. Verify it plays next.
5. Create a playlist, add songs, reorder with a grip and search within the playlist. Clear the search and confirm the new order. Export a backup.
6. With the service worker active, select **Offline** in DevTools Network and reload the playlist URL normally. Check the saved order and artwork. Press **Play**, seek, skip, browse and reload **All Songs** while offline. Restore networking.
7. Restore the JSON in a fresh profile, relink original MP3s and check playback. Rename the playlist, remove a song and delete the playlist. Confirm the library still contains the song.

### Automated checks

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The Playwright suite starts a production preview on loopback port 56145. It generates silent MPEG frames with tags and cover art in memory. To use installed Chrome instead of downloading Chromium, set `CHROME_CHANNEL=chrome` in your shell before running the suite.

## Troubleshooting and limitations

- **Storage unavailable or full** — Allow site storage, close older tabs during upgrades and free device space. Keep your originals. Browsers can evict data under storage pressure, and private sessions may discard everything on close. Clearing site data deletes local music. See [browser quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).
- **Audio unavailable** — Press Play after a reload. Some browsers require a gesture. Use a valid MP3 when the decoder rejects a file. The importer processes files sequentially but hashes a whole file in memory, so very large individual files can strain mobile devices.
- **Offline setup missing** — Use the production build, check HTTPS or localhost, load once online and close old app tabs to activate an updated worker. A device that has never downloaded the shell must connect first.
- **Platform differences** — Installation, hardware keys, lock-screen artwork, volume controls and background playback vary by browser and OS, especially Safari on iOS. Use device volume buttons where browser volume is restricted.
- **Library scope** — There is no account or cross-device sync. Use the same browser profile and origin. Reload after making edits in another tab. The storage estimate covers the whole site, including cached assets.
