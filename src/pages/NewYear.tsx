import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Heart, Play, Clapperboard, Camera, Sparkles, Star } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWrappedData, type WrappedData } from "@/hooks/useWrappedData";
import YearMovie from "@/components/newyear/YearMovie";
import PhotoGallery from "@/components/newyear/PhotoGallery";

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

const SPARKS = [
  { left: "8%", top: "12%", s: 2, d: 0 }, { left: "22%", top: "26%", s: 3, d: 1.2 },
  { left: "78%", top: "10%", s: 2, d: 0.6 }, { left: "88%", top: "30%", s: 3, d: 1.8 },
  { left: "14%", top: "58%", s: 2, d: 2.2 }, { left: "92%", top: "62%", s: 2, d: 0.9 },
  { left: "6%", top: "82%", s: 3, d: 1.5 }, { left: "72%", top: "86%", s: 2, d: 0.3 },
  { left: "40%", top: "6%", s: 2, d: 2.6 }, { left: "58%", top: "18%", s: 2, d: 1.1 },
];

const NewYearPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: realData } = useWrappedData(user?.id ?? "");
  const [movieOpen, setMovieOpen] = useState(false);

  const wrapped: WrappedData = useMemo(() => {
    if (user && realData && realData.totalMessages > 0) return realData;
    return DEMO_DATA;
  }, [user, realData]);
  const isDemo = wrapped === DEMO_DATA;

  const year = new Date().getFullYear();
  const mineName = wrapped.mine?.name ?? "You";
  const theirName = wrapped.theirs?.name ?? "Your Love";
  const photoCount = wrapped.photos ?? 0;

  return (
    <div className="min-h-dvh text-white relative overflow-hidden" style={{ background: "linear-gradient(180deg,#020617 0%,#1e1b4b 34%,#3b0764 62%,#500724 100%)" }}>
      {/* twinkling dust */}
      {SPARKS.map((s, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-white pointer-events-none"
          style={{ left: s.left, top: s.top, width: s.s, height: s.s }}
          animate={{ opacity: [0.15, 0.9, 0.2] }}
          transition={{ duration: 2.6 + s.d, delay: s.d, repeat: Infinity }}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-64 pointer-events-none" style={{ background: "radial-gradient(ellipse at 50% 110%, rgba(244,63,94,0.28), transparent 65%)" }} />

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-5 max-w-md mx-auto w-full">
        <button onClick={() => navigate(user ? "/home" : "/")} aria-label="Back" className="h-9 w-9 rounded-full bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center active:scale-90 transition">
          <ArrowLeft size={17} />
        </button>
        <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-white/70 flex items-center gap-1.5"><Clapperboard size={13} className="text-amber-300" /> Of You Pictures</p>
        <span className="h-9 w-9" />
      </div>

      {/* Cinema poster */}
      <div className="relative z-10 mx-auto w-full max-w-md px-4 pt-6 pb-4">
        <motion.p
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center text-amber-200/90 text-[11px] sm:text-xs font-black tracking-[0.4em] uppercase mb-4 flex items-center justify-center gap-2"
        >
          <Sparkles size={13} /> Now Showing <Sparkles size={13} />
        </motion.p>

        <motion.button
          onClick={() => setMovieOpen(true)}
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 28, rotate: -1 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ type: "spring", stiffness: 110, damping: 18 }}
          className="relative w-full rounded-[1.75rem] overflow-hidden text-left shadow-2xl shadow-black/70 border-2 border-amber-200/40"
          style={{ background: "linear-gradient(165deg,#000000 0%,#150b2e 45%,#3b0764 75%,#500724 100%)" }}
        >
          <div className="flex justify-between px-3 pt-3" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, i) => <span key={i} className="h-2.5 w-4 rounded-[3px] bg-white/75" />)}
          </div>
          <span className="block px-6 pt-5 pb-2 text-center relative">
            <span className="absolute inset-x-6 top-8 h-40 rounded-full bg-rose-500/20 blur-3xl pointer-events-none" aria-hidden="true" />
            <span className="relative block text-[10px] font-black tracking-[0.35em] uppercase text-amber-300/90">🎬 Of You Pictures presents</span>
            <span className="relative block text-5xl font-black text-white mt-3 leading-none" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>OUR {year}</span>
            <span className="relative block text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-rose-300 text-2xl font-black tracking-[0.45em] mt-2" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>THE MOVIE</span>
            <span className="relative block text-white/65 text-sm italic mt-3" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>“Based on a true love story”</span>
            <span className="relative block text-white/45 text-xs mt-2">Starring {mineName} & {theirName}</span>
            <span className="relative flex items-center justify-center gap-2 mt-4">
              <span className="rounded-md border border-white/40 px-2 py-0.5 text-[10px] font-black text-white/85">PG</span>
              <span className="text-white/55 text-[11px]">Pure Love · ~1 min trailer · your real year, as scenes</span>
            </span>
          </span>
          <span className="flex justify-center pb-2 pt-2">
            <span className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 px-5 h-11 text-white font-black text-sm shadow-lg shadow-rose-950/50"><Play size={16} className="fill-white" /> Watch Trailer</span>
          </span>
          <div className="flex justify-between px-3 pb-3" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, i) => <span key={i} className="h-2.5 w-4 rounded-[3px] bg-white/75" />)}
          </div>
        </motion.button>

        {/* quick facts */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="flex flex-wrap justify-center gap-1.5 mt-5">
          {[
            `💬 ${wrapped.totalMessages.toLocaleString()} messages`,
            wrapped.topEmoji ? `${wrapped.topEmoji} signature emoji` : null,
            photoCount > 0 ? `📸 ${photoCount.toLocaleString()} photos in your story` : null,
            `🔥 ${wrapped.longestStreak}-day streak`,
          ].filter(Boolean).map((chip) => (
            <span key={chip as string} className="rounded-full bg-white/10 backdrop-blur border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white/85">{chip}</span>
          ))}
        </motion.div>

        <div className="flex justify-center mt-5">
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => document.getElementById("365-gallery")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 px-5 h-11 text-sm font-black text-white shadow-lg shadow-rose-950/50"
          >
            <Camera size={16} /> Open 365-Day Gallery 📸
          </motion.button>
        </div>

        {isDemo && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="text-center text-white/45 text-[11px] mt-4">
            Demo preview — sign in and this becomes your real {year} 💌
          </motion.p>
        )}

        {/* what's in the trailer */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="mt-7 rounded-3xl bg-white/[0.07] backdrop-blur-xl border border-white/15 px-5 py-4">
          <p className="text-[10px] font-black tracking-[0.3em] uppercase text-amber-300/90 flex items-center gap-1.5"><Star size={12} /> In the trailer</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-3 text-[13px] text-white/80 font-medium">
            <span>🎞️ Film-leader countdown</span>
            <span>📸 Ken Burns photo drift</span>
            <span>📌 Polaroid scrapbook</span>
            <span>🎬 Rolling end credits</span>
            <span>🌙 Parallax night sky</span>
            <span>🎆 Fireworks finale</span>
          </div>
          <p className="flex items-center gap-1.5 text-white/45 text-[11px] mt-3"><Camera size={12} /> Signed-in couples see their <span className="text-amber-200 font-bold">real shared photos</span> in the film — and in the gallery below.</p>
        </motion.div>
      </div>

      {/* ── 365-DAY PHOTO GALLERY ─────────────────────────────────── */}
      <div id="365-gallery" className="relative z-10 mx-auto w-full max-w-3xl px-4 pb-4 pt-8 scroll-mt-4">
        <PhotoGallery userId={user?.id ?? null} isDemo={isDemo} year={year} />
      </div>

      {/* Footer */}
      <div className="relative z-10 pb-10 pt-2 text-center px-6">
        <div className="flex items-center justify-center gap-2 text-rose-300"><Heart size={15} className="fill-rose-400 text-rose-400" /><span className="text-sm font-bold text-white/70">Made with love, for the two of you</span><Heart size={15} className="fill-rose-400 text-rose-400" /></div>
        <p className="text-white/35 text-xs mt-2">Happy New Year · {year + 1} ✨ Coming soon — US, AGAIN 🎬</p>
      </div>

      {/* ── MOVIE TRAILER OVERLAY ───────────────────────────────── */}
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
