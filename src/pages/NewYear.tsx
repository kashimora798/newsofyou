import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ChevronDown, Gift, Heart, Rocket, Sparkles, Play, Clapperboard, Terminal } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWrappedData, type WrappedData } from "@/hooks/useWrappedData";
import { useNewYearCountdown } from "@/hooks/useNewYearCountdown";
import { pad2 } from "@/lib/newYear";
import NewYearSky from "@/components/newyear/NewYearSky";
import FireworksCanvas, { type FireworksHandle } from "@/components/newyear/FireworksCanvas";
import NewYearWrappedStory from "@/components/newyear/NewYearWrappedStory";
import TimeCapsule from "@/components/newyear/TimeCapsule";
import PromiseJar from "@/components/newyear/PromiseJar";
import YearMovie from "@/components/newyear/YearMovie";
import AsciiLoveStory from "@/components/newyear/AsciiLoveStory";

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

const Tile: React.FC<{ value: number; label: string; pad?: boolean }> = ({ value, label, pad = true }) => (
  <div className="flex flex-col items-center">
    <div className="relative h-20 w-[4.4rem] sm:h-24 sm:w-24 rounded-3xl bg-white/[0.09] backdrop-blur-xl border border-white/20 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex items-center justify-center">
      <div className="absolute inset-x-0 top-0 h-1/2 bg-white/[0.06]" />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 18, opacity: 0, filter: "blur(3px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: -18, opacity: 0, filter: "blur(3px)" }}
          transition={{ type: "spring", stiffness: 320, damping: 28 }}
          className="text-4xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-300 to-rose-300 tabular-nums drop-shadow-sm"
        >
          {pad ? pad2(value) : value}
        </motion.span>
      </AnimatePresence>
      <div className="absolute inset-x-3 top-1/2 h-px bg-black/25" />
    </div>
    <span className="mt-2 text-[10px] font-bold tracking-[0.25em] uppercase text-white/60">{label}</span>
  </div>
);

const Colon: React.FC = () => (
  <motion.span animate={{ opacity: [1, 0.25, 1] }} transition={{ duration: 1, repeat: Infinity }} className="text-3xl font-black text-amber-200/80 mt-6 hidden sm:block">:</motion.span>
);

const LetterReveal: React.FC<{ text: string; delayBase?: number; className?: string }> = ({ text, delayBase = 0, className }) => (
  <span className={className} aria-label={text}>
    {text.split("").map((ch, i) =>
      ch === " " ? (
        <span key={i} className="inline-block w-[0.35em]" />
      ) : (
        <motion.span
          key={i}
          className="inline-block"
          initial={{ opacity: 0, y: 26, rotateX: 80 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ delay: delayBase + i * 0.045, type: "spring", stiffness: 190, damping: 15 }}
        >
          {ch}
        </motion.span>
      )
    )}
  </span>
);

const NewYearPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const parts = useNewYearCountdown();
  const { data: realData } = useWrappedData(user?.id ?? "");
  const fireworksRef = useRef<FireworksHandle>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const [movieOpen, setMovieOpen] = useState(false);
  const [asciiOpen, setAsciiOpen] = useState(false);
  const [previewMidnight, setPreviewMidnight] = useState(false);
  const barrageDoneRef = useRef(false);

  useEffect(() => {
    if (params.get("midnight") === "1") setPreviewMidnight(true);
  }, [params]);

  const celebrating = parts.celebrating || previewMidnight;

  const wrapped: WrappedData = useMemo(() => {
    if (user && realData && realData.totalMessages > 0) return realData;
    return DEMO_DATA;
  }, [user, realData]);
  const isDemo = wrapped === DEMO_DATA;

  useEffect(() => {
    if (celebrating && !barrageDoneRef.current) {
      barrageDoneRef.current = true;
      const t = setTimeout(() => fireworksRef.current?.barrage(9), 350);
      return () => clearTimeout(t);
    }
    if (!celebrating) barrageDoneRef.current = false;
  }, [celebrating]);

  const launchAt = (e: React.PointerEvent) => {
    const rect = heroRef.current?.getBoundingClientRect();
    if (!rect) return;
    fireworksRef.current?.launch((e.clientX - rect.left) / rect.width, Math.max(0.12, Math.min(0.65, (e.clientY - rect.top) / rect.height)));
  };

  const scrollToCapsule = () => {
    document.getElementById("time-capsule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const year = new Date().getFullYear();

  return (
    <div className="min-h-dvh text-white" style={{ background: "linear-gradient(180deg,#020617 0%,#1e1b4b 34%,#3b0764 62%,#500724 100%)" }}>
      {/* ── HERO · Midnight Sky ─────────────────────────────────── */}
      <div ref={heroRef} onPointerDown={launchAt} className="relative min-h-dvh overflow-hidden flex flex-col select-none touch-manipulation">
        <NewYearSky />
        <FireworksCanvas ref={fireworksRef} className="absolute inset-0 w-full h-full z-20 pointer-events-none" />

        {/* Top bar */}
        <div className="relative z-30 flex items-center justify-between px-4 pt-5">
          <button onClick={() => navigate(user ? "/home" : "/")} aria-label="Back" className="h-9 w-9 rounded-full bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center active:scale-90 transition">
            <ArrowLeft size={17} />
          </button>
          <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-white/70">Of You · New Year</p>
          <span className="h-9 w-9" />
        </div>

        {/* Center */}
        <div className="relative z-30 flex-1 flex flex-col items-center justify-center px-5 text-center -mt-6">
          <AnimatePresence mode="wait">
            {celebrating ? (
              <motion.div key="celebrate" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
                <motion.p initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1, type: "spring", stiffness: 160 }} className="text-amber-300 text-xs font-black tracking-[0.4em] uppercase mb-4">
                  ✨ It's midnight ✨
                </motion.p>
                <h1 className="font-black leading-[0.95] text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-300 to-rose-400 drop-shadow-[0_10px_30px_rgba(0,0,0,0.45)] text-[13vw] sm:text-7xl">
                  <LetterReveal text="Happy New Year" />
                </h1>
                <motion.p initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.9, type: "spring", stiffness: 200, damping: 12 }} className="text-6xl sm:text-7xl font-black text-white mt-3 drop-shadow-[0_6px_24px_rgba(251,191,36,0.45)]">
                  {parts.targetYear}
                </motion.p>
                <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} className="text-white/85 mt-4 text-base sm:text-lg">
                  A brand-new year, and still… <span className="font-black text-rose-300">you & me</span> 💞
                </motion.p>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.7 }} className="text-white/50 text-sm mt-8 animate-pulse">tap anywhere for fireworks 🎆</motion.p>
              </motion.div>
            ) : (
              <motion.div key="countdown" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -16 }} className="flex flex-col items-center">
                <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-amber-200/90 text-[11px] sm:text-xs font-black tracking-[0.35em] uppercase">
                  Counting every second with you
                </motion.p>
                <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="text-4xl sm:text-6xl font-black mt-3 leading-tight">
                  Until <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-rose-300 to-violet-300">{parts.targetYear}</span> 🎆
                </motion.h1>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="text-white/60 text-sm mt-2">
                  under the same moon, from {year} → {parts.targetYear}
                </motion.p>

                <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, type: "spring", stiffness: 120, damping: 18 }} className="flex items-start gap-2 sm:gap-3 mt-9">
                  <Tile value={parts.days} label="Days" />
                  <Colon />
                  <Tile value={parts.hours} label="Hours" />
                  <Colon />
                  <Tile value={parts.minutes} label="Minutes" />
                  <Colon />
                  <Tile value={parts.seconds} label="Seconds" />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Actions */}
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: celebrating ? 1.9 : 0.85 }} className="flex flex-wrap justify-center gap-2.5 mt-10 px-2">
            <motion.button whileTap={{ scale: 0.94 }} onClick={(e) => { e.stopPropagation(); const r = heroRef.current?.getBoundingClientRect(); fireworksRef.current?.launch(Math.random(), 0.3); void r; }} className="px-5 h-12 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 font-black text-sm shadow-lg shadow-rose-950/50 flex items-center gap-2">
              <Rocket size={17} /> Launch a Firework
            </motion.button>
            {!previewMidnight && (
              <button onClick={(e) => { e.stopPropagation(); setPreviewMidnight(true); }} className="px-5 h-12 rounded-2xl bg-white/12 backdrop-blur border border-white/20 font-bold text-sm flex items-center gap-2 active:scale-95 transition">
                <Sparkles size={16} className="text-amber-300" /> Preview Midnight Moment
              </button>
            )}
            {previewMidnight && !parts.celebrating && (
              <button onClick={(e) => { e.stopPropagation(); setPreviewMidnight(false); barrageDoneRef.current = false; }} className="px-5 h-12 rounded-2xl bg-white/12 backdrop-blur border border-white/20 font-bold text-sm active:scale-95 transition">
                ↺ Back to countdown
              </button>
            )}
          </motion.div>
        </div>

        <motion.button onClick={(e) => { e.stopPropagation(); document.getElementById("wrapped-card")?.scrollIntoView({ behavior: "smooth" }); }} animate={{ y: [0, 7, 0] }} transition={{ duration: 1.8, repeat: Infinity }} className="relative z-30 mx-auto mb-5 flex flex-col items-center text-white/55 text-[11px] font-semibold gap-0.5">
          scroll for your year 💞 <ChevronDown size={16} />
        </motion.button>
      </div>

      {/* ── WRAPPED CARD ────────────────────────────────────────── */}
      <div id="wrapped-card" className="relative z-10 mx-auto w-full max-w-md px-4 pt-4 pb-10 scroll-mt-4">
        <motion.button
          onClick={() => setStoryOpen(true)}
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          className="relative w-full rounded-[1.75rem] p-[1.5px] text-left shadow-2xl shadow-violet-950/60 overflow-hidden"
          style={{ background: "linear-gradient(135deg,#f59e0b,#ec4899,#8b5cf6,#38bdf8)" }}
        >
          <span className="block rounded-[calc(1.75rem-1.5px)] px-5 py-5" style={{ background: "linear-gradient(150deg,#1e1b4b 0%,#4c1d95 55%,#831843 100%)" }}>
            <span className="flex items-start justify-between gap-3">
              <span>
                <span className="block text-[10px] font-black tracking-[0.3em] uppercase text-amber-300">✦ New {year} Wrapped</span>
                <span className="block text-2xl font-black text-white mt-1 leading-snug">Our year, in a<br />little love story 💞</span>
              </span>
              <span className="text-4xl animate-pulse">🎬</span>
            </span>
            <span className="flex flex-wrap gap-1.5 mt-4">
              {[`💬 ${wrapped.totalMessages.toLocaleString()} messages`, wrapped.topEmoji ? `${wrapped.topEmoji} signature emoji` : null, `🔥 ${wrapped.longestStreak}-day streak`, "🏆 awards inside"].filter(Boolean).map((chip) => (
                <span key={chip as string} className="rounded-full bg-white/12 border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white/85">{chip}</span>
              ))}
            </span>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white text-rose-900 px-4 h-10 font-black text-sm"><Play size={15} /> Watch our Wrapped</span>
            {isDemo && <span className="block text-white/45 text-[11px] mt-3">Demo preview — sign in and this becomes your real {year} 💌</span>}
          </span>
        </motion.button>
      </div>

      {/* ── THE MOVIE ───────────────────────────────────────────── */}
      <div className="relative z-10 mx-auto w-full max-w-md px-4 pb-10">
        <motion.button
          onClick={() => setMovieOpen(true)}
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          className="relative w-full rounded-[1.75rem] overflow-hidden text-left shadow-2xl shadow-black/60 border border-amber-200/25"
          style={{ background: "linear-gradient(165deg,#000000 0%,#150b2e 45%,#3b0764 75%,#500724 100%)" }}
        >
          {/* sprocket holes */}
          <div className="flex justify-between px-3 pt-2.5" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, i) => <span key={i} className="h-2.5 w-4 rounded-[3px] bg-white/75" />)}
          </div>
          <span className="block px-6 pt-4 pb-2 text-center">
            <span className="block text-[10px] font-black tracking-[0.35em] uppercase text-amber-300/90">🎬 Of You Pictures presents</span>
            <span className="block text-4xl font-black text-white mt-2 leading-none" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>OUR {year}</span>
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-rose-300 text-lg font-black tracking-[0.45em] mt-1.5" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>THE MOVIE</span>
            <span className="block text-white/60 text-sm italic mt-2.5" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>“Based on a true love story”</span>
          </span>
          <span className="flex items-center justify-center gap-2 pb-2">
            <span className="rounded-md border border-white/40 px-2 py-0.5 text-[10px] font-black text-white/85">PG</span>
            <span className="text-white/50 text-[11px]">Pure Love · ~1 min trailer · your real year, as scenes</span>
          </span>
          <span className="flex justify-center pb-5 pt-1">
            <span className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 px-5 h-11 text-white font-black text-sm shadow-lg shadow-rose-950/50"><Clapperboard size={16} /> Watch Trailer</span>
          </span>
          <div className="flex justify-between px-3 pb-2.5" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, i) => <span key={i} className="h-2.5 w-4 rounded-[3px] bg-white/75" />)}
          </div>
        </motion.button>
      </div>

      {/* ── ASCII LOVE STORY ────────────────────────────────────── */}
      <div className="relative z-10 mx-auto w-full max-w-md px-4 pb-10">
        <motion.button
          onClick={() => setAsciiOpen(true)}
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          className="relative w-full rounded-[1.75rem] overflow-hidden text-left shadow-2xl shadow-emerald-950/50 border border-emerald-300/25 bg-black/70 backdrop-blur-xl px-6 py-6"
        >
          <span className="flex items-center justify-between">
            <span className="text-[10px] font-black tracking-[0.35em] uppercase text-emerald-300/90 font-mono">◆ formflux ◆ ascii short film</span>
            <Terminal size={16} className="text-emerald-300" />
          </span>
          <span className="block font-mono text-[11px] leading-[1.25] mt-4 whitespace-pre text-emerald-400/90" aria-hidden="true">
{`      .  ✦  .
   ✿    \\♥/    ✿
  ___  \\|||/  ___
        | || |
  ♥  HAPPY NEW YEAR  ♥`}
          </span>
          <span className="block text-2xl font-black text-white mt-4 leading-snug">The Words We Lived By <span className="text-emerald-300 font-mono text-lg">.txt</span></span>
          <span className="block text-white/60 text-sm mt-1.5 leading-relaxed">A 54-second film where every character is a real letter from your 2026 texts — growing a tree, living through seasons, blooming into a heart, and spelling <span className="text-amber-300 font-semibold">Happy New Year</span> ✨</span>
          <span className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-rose-500 px-5 h-11 text-white font-black text-sm font-mono shadow-lg shadow-emerald-950/50"><Play size={15} className="fill-white" /> ▶ Play ASCII Film</span>
        </motion.button>
      </div>

      {/* ── PROMISE JAR ─────────────────────────────────────────── */}
      <PromiseJar />

      {/* ── TIME CAPSULE ────────────────────────────────────────── */}
      <div className="pt-8">
        <TimeCapsule />
      </div>

      {/* Footer */}
      <div className="relative z-10 pb-10 text-center px-6">
        <div className="flex items-center justify-center gap-2 text-rose-300"><Heart size={15} className="fill-rose-400 text-rose-400" /><span className="text-sm font-bold text-white/70">Made with love, for the two of you</span><Heart size={15} className="fill-rose-400 text-rose-400" /></div>
        <p className="text-white/35 text-xs mt-2">Happy New Year · {parts.targetYear} ✨ Tap the sky on /new-year for fireworks 🎆</p>
        <button onClick={scrollToCapsule} className="mt-4 inline-flex items-center gap-1.5 text-amber-300 text-sm font-bold"><Gift size={15} /> Seal a letter for midnight</button>
      </div>

      {/* ── WRAPPED STORY OVERLAY ───────────────────────────────── */}
      <AnimatePresence>
        {storyOpen && (
          <NewYearWrappedStory
            data={wrapped}
            isDemo={isDemo}
            onClose={() => setStoryOpen(false)}
            onCelebrate={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            onCapsule={scrollToCapsule}
          />
        )}
      </AnimatePresence>

      {/* ── MOVIE TRAILER OVERLAY ───────────────────────────────── */}
      <AnimatePresence>
        {movieOpen && (
          <YearMovie
            data={wrapped}
            userId={user?.id ?? null}
            isDemo={isDemo}
            onClose={() => setMovieOpen(false)}
            onCelebrate={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            onCapsule={scrollToCapsule}
          />
        )}
      </AnimatePresence>

      {/* ── ASCII LOVE STORY OVERLAY ────────────────────────────── */}
      <AnimatePresence>
        {asciiOpen && (
          <AsciiLoveStory
            data={wrapped}
            userId={user?.id ?? null}
            isDemo={isDemo}
            onClose={() => setAsciiOpen(false)}
            onCelebrate={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            onCapsule={scrollToCapsule}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default NewYearPage;
