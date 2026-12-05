# Us, Replayed — Gift Pages and Studio

This repo includes Stage 1 Gift Pages, the six-step Stage 2 customer Studio, and the Stage 3 Admin dashboard. Studio supports per-scene toggles, local demo drafts, section-specific photo uploads, video and music, a fixed live preview on desktop, mobile preview pop-ups, and full-flow preview. A Magic Studio Link connects an authorized Studio draft to the dedicated Cloudflare Worker, KV, and shared R2 media bucket. Authorized Studio users can publish a public gift with a QR code and WhatsApp metadata. The Admin dashboard creates and lists gifts in real KV and opens Studio with a separate admin link. Checkout remains a later stage.

See [Stage 2 Studio Editor](./STAGE-2-STUDIO-PREP.md) for the current form, access, and publish flow.

For local admin work against the real Worker and KV, run `npm run dev:admin` and open `http://127.0.0.1:3140/admin`. The admin token stays in the ignored `.env.admin` file on the local server. See [Admin dashboard](./ADMIN-DASHBOARD.md). New public gift URLs use `https://us.for-you-always.my.id/auto-…` without `.html`; existing `/replay-…` links remain supported. Studio and Admin have `/studio` and `/admin` routes.

```powershell
cd C:\Users\aldor\.codex\worktrees\f01f\snoopy-gift-standalone\us-replayed
npm run dev
```

Open `http://localhost:3136/studio.html` to try the Studio. Its initial content is sample data; replace the names, text, and media with your own. A Studio without a Magic Studio Link saves drafts and media in this browser through IndexedDB and cannot publish. The Gift Pages demo remains at `http://localhost:3136/`.

Open `http://localhost:3136/` (or port `3137` if started with `$env:PORT='3137'`). Press **Start Replay** on the personal cover to enter the 17-section demo directly. The demo has `access.enabled = false` for easy MVP recording. A future gift can enable its optional password and hint in the config. `?mode=crush` starts in Crush mode; the mode switch is hidden from the gift UI. Music starts after Start Replay and can be paused or resumed from the header or soundtrack scene. Previous and next change songs in `musicTracks`. Desktop keeps the portrait story centered, without extra side navigation.

The visual direction follows Wrapped's 2026 topographic contours, luminous color, dense camera-roll gallery, receipt and collector-card motifs. The gallery and Top Moments cards respond to taps. Top Moments captions sit on a dark fitted panel so they remain legible across bright cards. Labels, titles, and selected details reveal in sequence after each scene enters view; the animation pauses behind the opening gate and is skipped for reduced motion. Music controls use drawn vector icons so mobile browsers do not substitute emoji. The contours and record pulse with the local music when the browser supports Web Audio. The story is navigated by vertical scroll and manual controls.

Tap either gallery photo to view the next image; a small dark hint shows the current count. Our Top Places follows Our Favorite Place with a five-photo ranking reveal. Its places are supplied by `topPlaces`; setting `enabledScenes.topPlaces = false` or providing an empty array hides only that scene. The video section uses two CDN MP4 clips and locally derived posters. A clip starts muted when its scene is entered, advances to the next clip when it ends, and can be changed with the slim side arrows. The selected video is unloaded when its scene is left. A gift can provide up to three MP4 clips with posters; `activeScenes()` removes the video section when no clips are supplied. Our Top Tracks and Us By The Numbers were removed. The final summary shows Our Song, Favorite Place, Top Moment, days and calculated minutes together, and Our Vibe.

Each section has **Share to IG Story**. It renders the currently visible frame to a 1080 × 1920 PNG using the same canvas drawing function as the gift. Mobile browsers with file sharing open the system Share Sheet; choose Instagram if it appears. Desktop and unsupported browsers download the PNG for manual upload. Websites cannot force the Instagram app to be the share destination.

Share currently exports the fully revealed still frame, including the selected gallery, moment, or video frame when the media is canvas-safe. Animated story video export is not in Stage 1 yet. Video playback controls are omitted from the share image.

The eight gallery photos are temporary visuals copied from the existing The Plan demo media in this workspace. They do not represent one real customer or a coherent couple story. The demo playlist starts with The 1975's About You, followed by Ivy and Everything u are, selected from `../assets/data/music.json`; audio streams from the existing music Worker, while the album covers are local copies for reliable canvas sharing. Replace demo media with approved customer content before release. Music use and licensing need to be settled before public launch.

`window.UsReplayed.load(config)` accepts a local config for the future Studio preview. `enabledScenes` can hide any section without deleting its data; `sectionCopy` holds editable scene copy, `musicTracks` supports multiple songs, and `access` controls the optional password/hint. This Stage 1 password gate is client-side presentation, not secure server authorization. The current schema and content are still under visual review.

Run `npm run check` for syntax, model, and Worker checks, and `npm run build` for a `dist/` output. The optional `tests/browser-review.mjs` and `tests/studio-review.mjs` check desktop and mobile with Playwright when `PLAYWRIGHT_MODULE` and `CHROME_EXECUTABLE` are set.

## Vercel preview

`vercel.json` selects the **Other** framework, runs `npm run build`, and serves the `dist/` folder with a serverless metadata route for public gift links. The local Node preview server lives under `dev/` and is not part of the deployed website. The Vercel project root should be this repository root. `US_REPLAYED_API_ORIGIN` is optional; it defaults to `https://api-us.for-you-always.my.id`. The Worker requires its dedicated KV namespace, shared R2 bucket, and `ADMIN_TOKEN` secret. `SITE_ORIGIN` uses `https://us.for-you-always.my.id`.
