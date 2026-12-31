import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowLeft, Sparkles, ChevronDown, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWrappedData, type WrappedData } from "@/hooks/useWrappedData";
import { markNewYearFilmSeen } from "@/lib/newYear";
import { primeFilmAudio } from "@/components/newyear/film/filmAudio";
import PhotoGallery from "@/components/newyear/PhotoGallery";
import "@/components/newyear/journey.css";

// Code-split heavy interactive experiences so /new-year renders instantaneously
const loadNewYearFilm = () => import("@/components/newyear/film/NewYearFilm");
const NewYearFilm = lazy(loadNewYearFilm);
const Journey = lazy(() => import("@/components/newyear/Journey"));
const YearMovie = lazy(() => import("@/components/newyear/YearMovie"));

const OverlayLoader = () => (
  <div className="fixed inset-0 z-[120] bg-[#050408] flex items-center justify-center">
    <Loader2 className="h-6 w-6 animate-spin text-white/70" />
  </div>
);

/**
 * Clean, mobile-first New Year screen for Kratagya & Anshika.
 * Built first for a phone held in one hand: one tactile "Surprise" button
 * that launches the 7-chapter WebGL2 film + fullscreen finale video,
 * two quiet links beneath, and the edge-to-edge square photo gallery below.
 */

const DEMO_DATA: WrappedData = {
  totalMessages: 38412,
  daysTogether: 560,
  avgPerDay: 69,
  mine: { name: "Kratagya", count: 21980, avgLength: 64 },
  theirs: { name: "Anshika", count: 16432, avgLength: 31 },
  busiestDay: { date: "December 14", count: 412 },
  nightOwlCount: 1204,
  topWords: [
    { word: "love", count: 2910 }, { word: "you", count: 2640 }, { word: "good", count: 1890 },
    { word: "night", count: 1540 }, { word: "morning", count: 1420 }, { word: "miss", count: 1180 },
    { word: "happy", count: 960 }, { word: "forever", count: 870 }, { word: "always", count: 790 },
    { word: "home", count: 640 }, { word: "us", count: 580 }, { word: "smile", count: 510 },
  ],
  topEmoji: "❤️",
  topEmojis: [["❤️", 4820], ["😂", 3110], ["🥹", 2240], ["✨", 1890], ["🌙", 1240]],
  loveCount: 1840, lolCount: 2210, missCount: 760,
  longestMessage: { length: 3840, username: "Kratagya" },
  firstMessage: {
    content: "Hey… I think this is the start of something beautiful.",
    username: "Anshika",
    date: "June 19, 2025",
  },
  monthly: [
    ["2026-01", 2410], ["2026-02", 2680], ["2026-03", 2550], ["2026-04", 2900],
    ["2026-05", 3120], ["2026-06", 2980], ["2026-07", 3640], ["2026-08", 3310],
    ["2026-09", 3180], ["2026-10", 3420], ["2026-11", 3710], ["2026-12", 4512],
  ].map(([month, count]) => ({ month: month as string, count: count as number })),
  photos: 640,
  gamesPlayed: 87, myWins: 46, theirWins: 41,
  forestCount: 0,
  longestStreak: 212,
  randomCompliment: null,
  randomBookmark: null,
};

/** Keeps display headers crisp even when a DB profile includes emojis or nicknames. */
function cleanDisplayName(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  if (/^(you|your love|unknown)$/i.test(raw.trim())) return fallback;
  if (/anshika/i.test(raw)) return "Anshika";
  if (/kratagya/i.test(raw)) return "Kratagya";
  const stripped = raw.replace(/[^\p{L}\p{N}\s'-]/gu, "").trim();
  if (!stripped) return fallback;
  const parts = stripped.split(/\s*-\s*|\s+/).filter(Boolean);
  return parts[parts.length - 1] || fallback;
}

const NewYearPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: realData } = useWrappedData(user?.id ?? "");
  const [movieOpen, setMovieOpen] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [filmOpen, setFilmOpen] = useState(() => searchParams.get("film") === "1");

  useEffect(() => {
    if (searchParams.get("film") === "1") {
      setFilmOpen(true);
      setJourneyOpen(false);
      setMovieOpen(false);
    }
  }, [searchParams]);

  // Silently warm the Surprise film chunk during idle time so tapping feels instant
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(() => { void loadNewYearFilm(); }, { timeout: 2200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => { void loadNewYearFilm(); }, 900);
    return () => window.clearTimeout(timer);
  }, []);

  const wrapped: WrappedData = useMemo(() => {
    if (user && realData && realData.totalMessages > 0) return realData;
    return DEMO_DATA;
  }, [user, realData]);
  const isDemo = wrapped === DEMO_DATA;

  const today = new Date();
  const year = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
  const nextYear = year + 1;
  const mineName = cleanDisplayName(wrapped.mine?.name, "Kratagya");
  const theirName = cleanDisplayName(wrapped.theirs?.name, "Anshika");

  const scrollToPhotos = () =>
    document.getElementById("photos")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });

  return (
    <div
      className="min-h-dvh w-full bg-[#09090B] text-[#FAFAFA] selection:bg-white selection:text-[#09090B]"
      style={{ WebkitTapHighlightColor: "transparent", overscrollBehaviorY: "none" }}
    >
      {/* Top navigation — mobile-first, 44px touch targets, notch safe */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 bg-[#09090B]/90 backdrop-blur-md"
        style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 12px)", paddingBottom: "12px" }}
      >
        <button
          type="button"
          onClick={() => navigate(user ? "/home" : "/")}
          aria-label="Back"
          className="h-11 w-11 -ml-1.5 rounded-full flex items-center justify-center text-zinc-300 touch-manipulation select-none transition-colors duration-150 active:bg-white/10"
        >
          <ArrowLeft size={20} strokeWidth={1.8} />
        </button>
        <span className="text-[13px] font-medium text-zinc-400 tabular-nums">
          {nextYear}
        </span>
        <span className="h-11 w-11" aria-hidden="true" />
      </header>

      {/* First screen — quiet, mobile-first, one clear Surprise button */}
      <main className="w-full max-w-5xl mx-auto">
        <section className="min-h-[calc(86svh-68px)] flex flex-col items-center justify-center px-6 pb-10 pt-4 text-center">
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
            className="w-full max-w-sm flex flex-col items-center"
          >
            <h1 className="text-[40px] sm:text-[56px] font-semibold leading-[1.04] tracking-[-0.035em] text-[#FAFAFA] [text-wrap:balance]">
              Happy New Year
            </h1>
            <p className="mt-3 text-[16px] text-zinc-400 tracking-[-0.01em]">
              {mineName} &amp; {theirName}
            </p>

            {/* Primary action — clean, unmistakable, tactile Surprise button */}
            <button
              type="button"
              onClick={() => {
                primeFilmAudio("alfaaz");
                setFilmOpen(true);
              }}
              className="mt-10 w-full sm:w-auto sm:min-w-[232px] h-14 px-8 rounded-full bg-[#FAFAFA] text-[#09090B] text-[16px] font-semibold tracking-[-0.01em] inline-flex items-center justify-center gap-2.5 touch-manipulation select-none transition-transform duration-150 ease-out active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <Sparkles size={18} strokeWidth={2} />
              Surprise
            </button>

            {/* Quiet secondary links */}
            <div className="mt-7 flex items-center justify-center gap-6 text-[14px] text-zinc-400">
              <button
                type="button"
                onClick={() => setJourneyOpen(true)}
                className="min-h-[44px] px-1 inline-flex items-center touch-manipulation select-none transition-colors duration-150 active:text-white [@media(hover:hover)_and_(pointer:fine)]:hover:text-white"
              >
                Our {year} walk
              </button>
              <span className="h-3.5 w-px bg-zinc-800" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  primeFilmAudio("alfaaz");
                  setMovieOpen(true);
                }}
                className="min-h-[44px] px-1 inline-flex items-center touch-manipulation select-none transition-colors duration-150 active:text-white [@media(hover:hover)_and_(pointer:fine)]:hover:text-white"
              >
                {year} trailer
              </button>
            </div>
          </motion.div>

          {/* Subtle scroll cue to Photos */}
          <button
            type="button"
            onClick={scrollToPhotos}
            className="mt-auto pt-12 min-h-[44px] inline-flex flex-col items-center gap-1 text-[13px] text-zinc-500 touch-manipulation select-none transition-colors duration-150 active:text-zinc-200 [@media(hover:hover)_and_(pointer:fine)]:hover:text-zinc-200"
          >
            <span>Photos</span>
            <ChevronDown size={16} strokeWidth={1.75} />
          </button>
        </section>

        {/* Full photo gallery — edge-to-edge tight square contact sheet by default */}
        <section
          id="photos"
          className="px-4 sm:px-6 pt-4 scroll-mt-16"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 48px)" }}
        >
          <PhotoGallery userId={user?.id ?? null} isDemo={isDemo} year={year} />
        </section>
      </main>

      {/* Surprise film (all WebGL2 FormFlux chapters + fullscreen finale HTML) */}
      <AnimatePresence>
        {filmOpen && (
          <Suspense fallback={<OverlayLoader />}>
            <NewYearFilm
              year={nextYear}
              mineName={mineName}
              theirName={theirName}
              onComplete={() => {
                if (user) markNewYearFilmSeen(user.id, nextYear);
                setFilmOpen(false);
                if (searchParams.has("film")) {
                  searchParams.delete("film");
                  setSearchParams(searchParams, { replace: true });
                }
              }}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Musical 6-room Journey */}
      <AnimatePresence>
        {journeyOpen && (
          <Suspense fallback={<OverlayLoader />}>
            <Journey
              userId={user?.id ?? null}
              year={year}
              mineName={mineName}
              theirName={theirName}
              wrapped={wrapped}
              onClose={() => setJourneyOpen(false)}
              onTrailer={() => {
                setJourneyOpen(false);
                setMovieOpen(true);
              }}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Year trailer */}
      <AnimatePresence>
        {movieOpen && (
          <Suspense fallback={<OverlayLoader />}>
            <YearMovie
              data={wrapped}
              userId={user?.id ?? null}
              isDemo={isDemo}
              onClose={() => setMovieOpen(false)}
            />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NewYearPage;
