import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Play, Camera } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWrappedData, type WrappedData } from "@/hooks/useWrappedData";
import YearMovie from "@/components/newyear/YearMovie";
import Journey from "@/components/newyear/Journey";
import PhotoGallery from "@/components/newyear/PhotoGallery";

/**
 * New Year page — a quiet cinema lobby for one thing: the trailer.
 * Design: warm editorial. Near-black warm ground, ivory serif display
 * type, a single muted gold accent, hairline rules, letterspaced small
 * caps. No gradient soup, no bubbly pills.
 */

/** Gorgeous stand-in so the page (and preview links) works before sign-in. */
const DEMO_DATA: WrappedData = {
  totalMessages: 38412,
  daysTogether: 560,
  avgPerDay: 69,
  mine: { name: "You", count: 21980, avgLength: 64 },
  theirs: { name: "Your Love", count: 16432, avgLength: 31 },
  busiestDay: { date: "December 14", count: 412 },
  nightOwlCount: 1204,
  topWords: [
    { word: "love", count: 2910 }, { word: "you", count: 2640 }, { word: "good", count: 1890 },
    { word: "night", count: 1540 }, { word: "morning", count: 1420 }, { word: "miss", count: 1180 },
    { word: "happy", count: 960 }, { word: "forever", count: 870 }, { word: "always", count: 790 },
    { word: "home", count: 640 }, { word: "us", count: 580 }, { word: "smile", count: 510 },
  ].map((w) => ({ ...w, word: w.word })),
  topEmoji: "❤️",
  topEmojis: [["❤️", 4820], ["😂", 3110], ["🥹", 2240], ["✨", 1890], ["🌙", 1240]],
  loveCount: 1840, lolCount: 2210, missCount: 760,
  longestMessage: { length: 3840, username: "You" },
  firstMessage: { content: "Hey… I think this is the start of something beautiful ✨", username: "Your Love", date: "June 19, 2025" },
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

const serif = { fontFamily: "Georgia, 'Times New Roman', serif" } as React.CSSProperties;
const GOLD = "#D6B25E";
const IVORY = "#F3ECDC";

const STARS = [
  { left: "7%", top: "9%", s: 2, d: 0 }, { left: "18%", top: "22%", s: 1.5, d: 1.1 },
  { left: "83%", top: "7%", s: 2, d: 0.5 }, { left: "91%", top: "26%", s: 1.5, d: 1.7 },
  { left: "12%", top: "52%", s: 1.5, d: 2.1 }, { left: "88%", top: "58%", s: 2, d: 0.8 },
  { left: "4%", top: "78%", s: 1.5, d: 1.4 }, { left: "76%", top: "84%", s: 1.5, d: 0.3 },
  { left: "42%", top: "4%", s: 1.5, d: 2.5 }, { left: "63%", top: "15%", s: 1, d: 1.9 },
  { left: "30%", top: "66%", s: 1.5, d: 0.6 }, { left: "56%", top: "92%", s: 1.5, d: 1.3 },
];

const TRAILER_SCENES = [
  "Film-leader countdown",
  "Ken Burns photo drift",
  "Polaroid scrapbook",
  "Parallax night sky",
  "Rolling end credits",
  "Fireworks finale",
];

const NewYearPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: realData } = useWrappedData(user?.id ?? "");
  const [movieOpen, setMovieOpen] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(true);

  const wrapped: WrappedData = useMemo(() => {
    if (user && realData && realData.totalMessages > 0) return realData;
    return DEMO_DATA;
  }, [user, realData]);
  const isDemo = wrapped === DEMO_DATA;

  const today = new Date();
  // in January we are still celebrating the year that just ended
  const year = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
  const mineName = wrapped.mine?.name ?? "You";
  const theirName = wrapped.theirs?.name ?? "Your Love";
  const photoCount = wrapped.photos ?? 0;

  const stats = [
    `${wrapped.totalMessages.toLocaleString()} messages`,
    `${wrapped.longestStreak}-day streak`,
    photoCount > 0 ? `${photoCount.toLocaleString()} photographs` : null,
    wrapped.topEmoji ? `${wrapped.topEmoji} their emoji` : null,
  ].filter(Boolean) as string[];

  const scrollToGallery = () => document.getElementById("365-gallery")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="min-h-dvh relative overflow-hidden" style={{ background: "#0B0A08", color: IVORY }}>
      {/* faint warm glows */}
      <div className="absolute -top-48 left-1/2 -translate-x-1/2 h-96 w-[44rem] max-w-none rounded-full pointer-events-none blur-3xl" style={{ background: "radial-gradient(ellipse, rgba(185,138,47,0.16), transparent 65%)" }} aria-hidden="true" />
      <div className="absolute -bottom-56 left-1/2 -translate-x-1/2 h-96 w-[40rem] max-w-none rounded-full pointer-events-none blur-3xl" style={{ background: "radial-gradient(ellipse, rgba(122,36,64,0.14), transparent 65%)" }} aria-hidden="true" />
      {STARS.map((s, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-[#F3ECDC] pointer-events-none"
          style={{ left: s.left, top: s.top, width: s.s, height: s.s }}
          animate={{ opacity: [0.08, 0.45, 0.12] }}
          transition={{ duration: 3.2 + s.d, delay: s.d, repeat: Infinity }}
        />
      ))}

      {/* top bar */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-6 max-w-md mx-auto w-full">
        <button onClick={() => navigate(user ? "/home" : "/")} aria-label="Back" className="h-10 w-10 rounded-full border border-white/15 bg-white/[0.03] flex items-center justify-center text-white/80 active:scale-90 transition hover:bg-white/10">
          <ArrowLeft size={16} />
        </button>
        <p className="text-[10px] font-bold tracking-[0.38em] uppercase text-white/40">Of You Pictures</p>
        <span className="h-10 w-10" />
      </div>

      {/* ── poster ── */}
      <div className="relative z-10 mx-auto w-full max-w-md px-5 pt-12">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} className="flex items-center gap-4" aria-hidden="true">
          <span className="flex-1 h-px bg-white/10" />
          <span className="text-[10px] font-bold tracking-[0.38em] uppercase" style={{ color: GOLD }}>Now Showing</span>
          <span className="flex-1 h-px bg-white/10" />
        </motion.div>

        <motion.button
          onClick={() => setMovieOpen(true)}
          whileTap={{ scale: 0.99 }}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="relative block w-full mt-7 rounded-[10px] border border-white/10 text-left overflow-hidden shadow-[0_50px_100px_-30px_rgba(0,0,0,0.95)] cursor-pointer"
          style={{ background: "linear-gradient(180deg,#18121C 0%,#120E14 55%,#0C0A10 100%)" }}
          aria-label={`Watch the trailer — Our ${year}: The Movie`}
        >
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-56 w-[26rem] rounded-full pointer-events-none blur-3xl" style={{ background: "radial-gradient(ellipse, rgba(214,178,94,0.14), transparent 65%)" }} aria-hidden="true" />
          <div className="absolute inset-2.5 rounded-[6px] border border-white/[0.07] pointer-events-none" aria-hidden="true" />
          <span className="relative block px-7 pt-11 pb-8 text-center">
            <span className="block text-[10px] font-bold tracking-[0.42em] uppercase text-white/40">Of You Pictures presents</span>
            <span className="block mt-9 italic text-xl text-white/55" style={serif}>our</span>
            <span className="block mt-1 text-7xl font-black leading-none tracking-tight" style={{ ...serif, color: IVORY }}>{year}</span>
            <span className="block mt-3.5 text-[11px] font-bold tracking-[0.55em] uppercase pl-[0.55em]" style={{ color: GOLD }}>The Movie</span>
            <span className="block mt-5 italic text-lg text-white/60" style={serif}>“Based on a true love story”</span>

            <span className="mx-auto block my-7 h-px w-14" style={{ background: `${GOLD}80` }} aria-hidden="true" />

            <span className="block text-[9px] font-bold tracking-[0.38em] uppercase text-white/35">Starring</span>
            <span className="block mt-2 text-base text-white/85" style={serif}>{mineName} &amp; {theirName}</span>

            <span className="mt-9 inline-flex items-center gap-2.5 rounded-full bg-[#EDE6D6] text-stone-900 pl-4 pr-6 h-11 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.7)]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-stone-900 text-[#EDE6D6]"><Play size={11} className="fill-current ml-[1px]" /></span>
              <span className="text-[11px] font-black tracking-[0.24em] uppercase">Watch the trailer</span>
            </span>

            <span className="mt-9 block border-t border-white/[0.08] pt-4 text-[8px] leading-[1.9] tracking-[0.24em] uppercase text-white/28">
              Pure Love · {wrapped.totalMessages.toLocaleString()} messages · {wrapped.longestStreak}-day streak{photoCount > 0 ? ` · ${photoCount.toLocaleString()} photographs` : ""} · PG
            </span>
          </span>
        </motion.button>

        <button onClick={() => setJourneyOpen(true)} className="mx-auto mt-6 block rounded-full bg-[#D6B25E] px-6 h-11 text-sm font-bold text-stone-900">Walk through the year</button>

        {/* stats line */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.8 }}
          className="mt-7 text-center text-[10px] font-bold tracking-[0.28em] uppercase text-white/45 leading-loose"
        >
          {stats.map((s, i) => (
            <React.Fragment key={s}>
              {i > 0 && <span className="mx-2.5" style={{ color: GOLD }}>·</span>}
              {s}
            </React.Fragment>
          ))}
        </motion.p>

        {isDemo && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.65 }} className="text-center mt-3 text-sm italic text-white/35" style={serif}>
            Demo preview — sign in, and this becomes your real {year}.
          </motion.p>
        )}

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="flex justify-center mt-7">
          <button onClick={scrollToGallery} className="inline-flex items-center gap-2.5 rounded-full border border-white/20 px-5 h-11 text-[11px] font-bold tracking-[0.24em] uppercase text-white/85 active:scale-95 transition hover:bg-white/[0.06]">
            <Camera size={14} style={{ color: GOLD }} /> The 365-day gallery
          </button>
        </motion.div>

        {/* in the trailer */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.7 }} className="mt-14">
          <div className="flex items-center gap-4">
            <span className="text-[10px] font-bold tracking-[0.38em] uppercase" style={{ color: GOLD }}>In the trailer</span>
            <span className="flex-1 h-px bg-white/10" />
          </div>
          <div className="mt-2">
            {TRAILER_SCENES.map((label, i) => (
              <div key={label} className="flex items-baseline gap-4 py-3 border-b border-white/[0.07]">
                <span className="italic text-sm w-7 shrink-0" style={{ ...serif, color: GOLD }}>{String(i + 1).padStart(2, "0")}</span>
                <span className="text-sm text-white/75">{label}</span>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm italic text-white/40 leading-relaxed" style={serif}>
            Signed-in couples watch with their real photographs — here, and in the gallery below.
          </p>
        </motion.div>
      </div>

      {/* ── 365-day gallery ── */}
      <div id="365-gallery" className="relative z-10 mx-auto w-full max-w-3xl px-5 pt-16 scroll-mt-6">
        <PhotoGallery userId={user?.id ?? null} isDemo={isDemo} year={year} />
      </div>

      {/* footer */}
      <div className="relative z-10 mt-20 border-t border-white/[0.07]">
        <div className="py-10 text-center px-6">
          <p className="italic text-lg text-white/60" style={serif}>Happy New Year {year + 1}</p>
          <p className="mt-3 text-[10px] font-bold tracking-[0.38em] uppercase text-white/30">Coming soon — Us, Again</p>
          <p className="mt-2 text-[10px] font-bold tracking-[0.38em] uppercase text-white/22">Made with love, for the two of you</p>
        </div>
      </div>

      {journeyOpen && (
        <Journey userId={user?.id ?? null} year={year} onClose={() => setJourneyOpen(false)} onTrailer={() => setMovieOpen(true)} />
      )}

      {/* ── trailer ── */}
      <AnimatePresence>
        {movieOpen && (
          <YearMovie
            data={wrapped}
            userId={user?.id ?? null}
            isDemo={isDemo}
            onClose={() => setMovieOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default NewYearPage;
