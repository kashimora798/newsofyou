# 🎆 New Year Experience (`/new-year`)

A public, shareable New Year page built for the midnight moment — no sign-in
required to view (signed-in couples see their *real* Wrapped).

Open it: `/new-year` · Preview the midnight moment instantly: `/new-year?midnight=1`

## What's inside

### 1. Midnight Sky Celebration
- Live countdown to next Jan 1 (local time) with flipping glass tiles
- Midnight sky: stars, full moon (app's moon asset), aurora wash, snowfall,
  rising lanterns, rooftop silhouette (`NewYearSky`)
- **Canvas fireworks** (`FireworksCanvas`) — tap anywhere to launch,
  occasional heart-shaped bursts, auto-barrage at midnight / preview
- At Jan 1 00:00–00:15 (or via *Preview Midnight Moment*) letters animate in:
  “Happy New Year ✨ {year}”

### 2. Our {Year} Wrapped — New Year Edition (`NewYearWrappedStory`)
More interesting than a plain stat replay — 12 story slides:
1. Intro · 2. The Big Number (+ per-waking-hour fun conversion) ·
3. **Head-to-Head Versus** (animated split bar, Novel Writer vs Short & Sweet) ·
4. **Monthly Journey** (12 animated bars, peak month 🔥) ·
5. **Emoji Podium** (🥇–🥉 ranked top-5) · 6. **Love Language bars**
(“I love you” / 😂 / miss you + “1 in X messages…”) · 7. Night Owls ·
8. Word Cloud · 9. Busiest Day · 10. First Message chat-bubble ·
11. **Superlative Awards** (Chief Storyteller, Novel Writer, Night Owl Duo,
Emoji Royalty, Game Champion — derived in `deriveTitles`) ·
12. Streak + longest-message-as-novel-pages · Finale → fireworks / seal a letter

Uses real data via `useWrappedData` when signed in; a clearly-labelled demo
dataset fills in otherwise so shared preview links are never empty.

### 3. Sealed Time-Capsule Letter (`TimeCapsule`)
Write + wax-seal a letter (spring seal animation) unlocking Jan 1, next
New Year, or a custom date. Stored on-device (`ofyou-new-year-capsules-v1`);
unlocks automatically and opens with the app's `open_envelope.webm` video
into a parchment reading view. A shared-sync-ready table lives in
`supabase/migrations/20261228000000_new_year_capsules.sql` (apply when ready).

### 🎬 Our {Year}: The Movie (`YearMovie`)
A ~1-minute cinematic trailer of the real year — letterbox bars that grow in,
animated film grain + vignette, slow Ken Burns zooms and dissolving scenes:
Of You Pictures logo → *"Based on a true love story"* typewriter → first
message bubble → flipping calendar months (peak month held) → the big number
→ night-owl moon → signature emoji → love/laugh/miss counters → games
rivalry scoreboard → drifting word-cloud credits → **film-strip of real
photos** (signed-in) or milestone stills → superlative awards → streak →
finale poster *"COMING IN {nextYear} — US, AGAIN"* with mini-fireworks.
Includes a framed poster pre-show card ("PG · Pure Love"), scene captions,
timecode, seekable progress rail, tap-to-skip scenes and pause/replay.
Finale actions jump to Midnight Fireworks or the Time Capsule.

### Bonus: 2027 Promise Jar (`PromiseJar`)
Each resolution drops in as a glowing orb in a glass jar (tap to read /
release). Stored on-device.

### Home integration
`NewYearBanner` appears on Home Dec 20 – Jan 7 with a live countdown chip.

## Files
- `src/pages/NewYear.tsx` — page assembly + demo data
- `src/lib/newYear.ts` — countdown maths, season window, capsule/promise
  storage, `deriveTitles` (unit-tested in `src/test/newYear.test.ts`)
- `src/hooks/useNewYearCountdown.ts`
- `src/components/newyear/` — `NewYearSky`, `FireworksCanvas`,
  `NewYearWrappedStory`, `TimeCapsule`, `PromiseJar`
- `src/components/home/NewYearBanner.tsx`
- Routes: `/new-year` (public), `/newyear` → redirect
