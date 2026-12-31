# 🎆 New Year (`/new-year`) — "Our {Year}: The Movie"

The New Year page is now a single feature: a **cinematic trailer of the
couple's real year**. Everything else (countdown hero, Wrapped recap,
time-capsule letter, promise jar, ASCII film) was removed — the page is a
cinema lobby: a movie poster, quick facts, and the trailer.

Open it: `/new-year` (public). Signed-in couples see their real data;
otherwise a clearly-labelled demo dataset fills in so shared links work.

## 🎬 The Trailer (`YearMovie`, ~1 min, 18 scenes)

Letterbox bars grow in, film grain + vignette run throughout, and each scene
uses a **different transition** (fade / zoom / slide / blur / hard cut) and a
different animation style:

1. **Picture Start** — vintage film-leader countdown (3·2·1, rotating sweep)
2. **Studio logo** — "Of You Pictures presents" (letter-spacing breathe)
3. **A True Story** — typewriter line + first-message date
4. **The First Hello** — chat bubble springs in over a zoom transition
5. **Twelve Months** — flipping calendar, ends holding the peak month 🔥
6. **They Talked** — count-up to the year's message total
7. **Night Scenes** — two parallax star layers drifting past the moon 🌙
8. **Moments** — **Ken Burns photo collection**: slow pan/zoom crossfade of
   real shared photos (signed-in) or milestone tiles, with a warm light leak
9. **Their Emoji** — signature emoji springs in with its runners-up
10. **Love, Laughter, Missing** — slide-in counters ❤️😂🫂
11. **The Photo Album** — **polaroid scrapbook cascade**: photos drop in
    tilted, taped, gently swaying, captioned by month 📌
12. **The Rivalry** — games scoreboard with wobbling trophy 🏆
13. **Vocabulary of Us** — floating word cloud sized by real counts
14. **Stills From The Film** — scrolling film strip of photos / tiles
15. **Award Season** — superlative cards (`deriveTitles`)
16. **Still Today** — pulsing streak flame + days together 🔥
17. **End Credits** — rolling credits (director, cast, "music by your laughter")
18. **Coming Soon** — *"US, AGAIN"* finale poster with mini-fireworks 🎆

Controls: poster pre-show card ("PG · Pure Love"), play/pause, tap left/right
thirds to change scene, seekable progress rail with timecode, chapter readout
in the letterbox bar, replay. Photo scenes fetch the couple's latest shared
photo messages from Supabase (`messages.image_url`, newest 12) and fall back
to gradient milestone tiles when signed out / no photos yet.

## 📸 365-Day Photo Gallery (`PhotoGallery`)
Every photo shared during the year, in one screen, below the poster — with
four switchable views (quiet underline tabs). The page and gallery use a warm
editorial style: near-black warm ground, ivory serif type, one muted gold
accent, hairline rules, real-poster billing-block typography:
- **365 Days** — GitHub-style calendar heatmap: all 365 day-cells at once,
  photo thumbnail on days with photos (badge `+n` for extra photos), faint
  dot on quiet days, month labels on top
- **Masonry** — Pinterest columns of every photo with hover date captions
- **Months** — photos grouped under each month header with counts
- **Polaroids** — taped scrapbook wall; cards straighten on hover

Tap any photo → **zoom lightbox**: pinch / scroll-wheel / double-tap zoom
(1–400%), drag to pan when zoomed, swipe or ←/→ to move between photos,
Esc to close, live % readout. **Performance:** Supabase
`render/image` thumbnails requested at exact display widths (180px cells /
300px months / 400px polaroids / 600px masonry / 1400px zoom) with
`resize=cover`, lazy loading + async decoding, original-URL fallback if a
transform fails, `content-visibility` on month sections, and no per-item
entrance animations. Signed-in couples see real `messages.image_url`
photos for the year (fetched once, newest 2,000 max); signed-out preview
uses deterministic demo tiles so every view is fully populated.

## Files
- `src/pages/NewYear.tsx` — poster page assembly + demo data
- `src/components/newyear/YearMovie.tsx` — the trailer (all scenes + engine)
- `src/components/newyear/FireworksCanvas.tsx` — finale fireworks (also used
  by the trailer only now)
- `src/components/newyear/PhotoGallery.tsx` — 365-day gallery + zoom lightbox
- `src/lib/newYear.ts` — countdown maths + `deriveTitles` (still used by the
  Home banner and trailer awards; unit-tested in `src/test/newYear.test.ts`)
- `src/hooks/useNewYearCountdown.ts`, `src/hooks/useWrappedData.ts`
- `src/components/home/NewYearBanner.tsx` — Home banner (Dec 20 – Jan 7)
  linking here, copy updated to the trailer
- Routes: `/new-year` (public), `/newyear` → redirect
