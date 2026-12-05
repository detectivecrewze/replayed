# Stage 1 visual review — 5 December 2026

The first music library and timed modal were replaced with a vertical, scroll-led gift after owner feedback. The two supplied 2026 Wrapped recordings informed the motion rhythm, gallery density, large type, and luminous colors. The current revision adds a personal album-cover opening, animated topographic contours, a dense camera roll that resolves into a hero photo, a second photo ribbon, a location treatment for Favorite Place, an optional Top Places photo ranking reveal, a receipt for Little Things, a photo timeline, a multi-song record player, and a collector-style Top Person card. The public demo opens directly after Start Replay; the optional password gate remains available in gift config for the later Studio. Scene labels, titles, and selected details reveal in sequence with varied motion; reduced-motion users see the finished frame. Player controls use vector icons rather than Unicode emoji. Desktop keeps the portrait composition without side navigation. Dark label plates, a fitted caption panel for Top Moments, and small gallery hints improve text contrast. The interface uses original Us, Replayed branding and layouts, including an SVG favicon.

## Sections currently in the demo

1. Opening cover
2. Days together / since first hello
3. Camera roll gallery
4. Favorite place
5. Top places photo ranking
6. Three top moments
7. Second moving gallery
8. Video memories
9. Favorite photo
10. Most replayed phrase
11. Little things
12. Auto timeline from moments
13. Soundtrack
14. Top person
15. Final note
16. Full recap summary
17. To be continued

Every section can be hidden with `enabledScenes`. Top Places has its own `enabledScenes.topPlaces` toggle and `topPlaces` photo/name list; Favorite Place stays visible when Top Places is disabled. Customer-facing copy is stored in `sectionCopy`. Couple and Crush use the same renderer with mode-specific copy, selected by config or `?mode=crush`; the mode switch is hidden in the gift UI. Tapping a gallery or Top Moments changes the selected photo or moment. The video scene accepts up to three MP4 clips and disappears when there are none. The local fixture uses the two supplied CDN videos with extracted poster frames. They autoplay muted when the scene appears; side arrows change clips. The Our Top Tracks and Us By The Numbers sections are gone. The full summary shows Our Song, Favorite Place, Top Moment, days and calculated minutes together, and Our Vibe. The demo playlist starts with About You and the record shows its cover art.

## Sharing

Every section exposes Share to IG Story. The share file is a PNG of the section artwork at its current motion frame. A system Share Sheet is used when the browser supports sharing files; otherwise the PNG downloads. This does not include an Instagram SDK or direct posting API. Video playback controls do not appear in the exported frame; animated video export is still future work.

## Local verification

- Syntax and six model tests passed.
- Static build completed.
- Headless Chrome checked the opening, optional password gate, all 17 sections, independent Top Places toggle, scroll position, video autoplay and clip switching, playlist track switching, canvas ink, and PNG download at 320, 390, 428, and 1440 px; no page errors or horizontal overflow.
- Visual captures reviewed for Top Places and the Top Moments caption at 390 px.

## Remaining before Stage 1 approval

- Owner visual review of all sections and pacing.
- Real iPhone Safari and Android Chrome checks, including native Share Sheet and music.
- Studio upload validation and customer media flow have not been built; this is still the Gift Pages visual stage.
- Final approved demo images and music.

No live product or payment code was changed.
