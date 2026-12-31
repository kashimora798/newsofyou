import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, type Target } from "framer-motion";
import { X, Play, Pause, RotateCcw, Clapperboard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { WrappedData } from "@/hooks/useWrappedData";
import { CountUp } from "@/components/wrapped/wrappedAnim";
import { deriveTitles } from "@/lib/newYear";
import FireworksCanvas, { type FireworksHandle } from "./FireworksCanvas";

/**
 * "Our {Year}: The Movie" — a cinematic trailer of the couple's real year.
 * Animation styles on show: vintage film-leader countdown · typewriter ·
 * flipping calendar · parallax starfield · Ken Burns photo drift ·
 * spring emoji pop · slide-in counters · polaroid scrapbook cascade ·
 * rivalry scoreboard · floating word cloud · scrolling film strip ·
 * award cards · rolling credits · fireworks finale — plus per-scene
 * transitions (fade / zoom / slide / blur / cut), letterbox bars, film
 * grain, vignette and warm light leaks over the photo scenes.
 */

interface Props {
  data: WrappedData;
  userId?: string | null;
  isDemo?: boolean;
  onClose: () => void;
}

const NOISE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E";

const fmt = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const serif = { fontFamily: "Georgia, 'Times New Roman', serif" } as React.CSSProperties;

function normalizeMonthly(monthly: { month: string; count: number }[]) {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  if (!monthly?.length) return months.map((label) => ({ label, count: 0 }));
  const latestYear = monthly.map((m) => m.month.slice(0, 4)).sort().at(-1);
  const byIdx = new Array(12).fill(0);
  for (const m of monthly) {
    if (m.month.slice(0, 4) !== latestYear) continue;
    const idx = Number(m.month.slice(5, 7)) - 1;
    if (idx >= 0 && idx < 12) byIdx[idx] = m.count;
  }
  return months.map((label, i) => ({ label, count: byIdx[i] }));
}

interface TileItem {
  img?: string;
  emoji: string;
  label: string;
  grad: string;
}

const Typewriter: React.FC<{ text: string; className?: string }> = ({ text, className }) => {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => setN((v) => (v >= text.length ? v : v + 1)), 85);
    return () => clearInterval(id);
  }, [text]);
  return (
    <span className={className}>
      {text.slice(0, n)}
      <motion.span animate={{ opacity: [1, 0, 1] }} transition={{ duration: 0.8, repeat: Infinity }} className="text-amber-300">|</motion.span>
    </span>
  );
};

/** Vintage picture-start leader: rotating sweep + crosshair + 3·2·1. */
const FilmLeader: React.FC = () => {
  const [n, setN] = useState(3);
  useEffect(() => {
    setN(3);
    const id = setInterval(() => setN((v) => Math.max(1, v - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-60 w-60 sm:h-72 sm:w-72 rounded-full overflow-hidden">
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{ background: "conic-gradient(from 0deg, rgba(255,255,255,0.22) 0deg, transparent 80deg)" }}
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        />
        <div className="absolute inset-0 rounded-full border-2 border-white/50" />
        <div className="absolute inset-[22%] rounded-full border border-white/35" />
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/40" />
        <div className="absolute top-1/2 left-0 right-0 h-px bg-white/40" />
        <div className="absolute inset-0 flex items-center justify-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={n}
              initial={{ scale: 1.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="text-8xl sm:text-9xl font-black text-white tabular-nums drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)]"
            >
              {n}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
      <p className="text-white/50 text-[10px] font-bold tracking-[0.5em] uppercase mt-6">Picture Start</p>
    </div>
  );
};

/** Flipping calendar months — ends holding on the peak month. */
const MonthFlip: React.FC<{ monthly: { label: string; count: number }[] }> = ({ monthly }) => {
  const [i, setI] = useState(0);
  const peak = monthly.reduce((b, m, idx) => (m.count > b.count ? { ...m, idx } : b), { label: "—", count: -1, idx: 0 });
  const active = monthly.filter((m) => m.count > 0);
  const seq = active.length ? active : monthly;
  useEffect(() => {
    const id = setInterval(() => setI((v) => Math.min(v + 1, seq.length - 1)), 420);
    return () => clearInterval(id);
  }, [seq.length]);
  const cur = seq[Math.min(i, seq.length - 1)];
  const isPeak = cur.label === peak.label && i >= seq.length - 1;
  return (
    <div className="flex flex-col items-center">
      <AnimatePresence mode="wait">
        <motion.p
          key={cur.label}
          initial={{ rotateX: 75, opacity: 0, y: 18 }}
          animate={{ rotateX: 0, opacity: 1, y: 0 }}
          exit={{ rotateX: -75, opacity: 0, y: -18 }}
          transition={{ duration: 0.32 }}
          className={`text-6xl sm:text-7xl font-black ${isPeak ? "text-transparent bg-clip-text bg-gradient-to-b from-amber-200 to-rose-400" : "text-white"}`}
          style={serif}
        >
          {cur.label}
        </motion.p>
      </AnimatePresence>
      <p className="text-white/60 text-sm mt-3 tabular-nums">{cur.count.toLocaleString()} messages</p>
      {isPeak && <motion.p initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="text-amber-300 font-bold mt-1">🔥 the peak month</motion.p>}
    </div>
  );
};

/** Ken Burns photo drift — slow pan/zoom crossfade through the collection. */
const KenBurns: React.FC<{ items: TileItem[] }> = ({ items }) => {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    setIdx(0);
    const id = setInterval(() => setIdx((v) => (items.length ? (v + 1) % items.length : 0)), 2400);
    return () => clearInterval(id);
  }, [items.length]);
  const cur = items[Math.min(idx, Math.max(0, items.length - 1))];
  return (
    <div className="relative w-full max-w-[320px] h-[46vh] max-h-[420px] rounded-2xl overflow-hidden border border-white/25 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] bg-black">
      <AnimatePresence initial={false}>
        {cur && (
          <motion.div
            key={idx}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.04, x: -18 }}
            animate={{ opacity: 1, scale: 1.18, x: 16 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 0.9 }, scale: { duration: 2.8, ease: "linear" }, x: { duration: 2.8, ease: "linear" } }}
          >
            {cur.img ? (
              <img src={cur.img} alt="" className="h-full w-full object-cover sepia-[0.12] contrast-[1.05]" />
            ) : (
              <div className={`h-full w-full bg-gradient-to-br ${cur.grad} flex flex-col items-center justify-center gap-3 px-6`}>
                <span className="text-8xl">{cur.emoji}</span>
                <span className="text-white/85 font-bold text-center leading-tight">{cur.label}</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 to-transparent pointer-events-none" />
      <div className="absolute bottom-2.5 left-0 right-0 flex items-center justify-center gap-1.5">
        {items.map((_, i) => (
          <span key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i === idx ? "w-5 bg-amber-300" : "w-1.5 bg-white/40"}`} />
        ))}
      </div>
    </div>
  );
};

/** Polaroid scrapbook cascade — photos drop, tilt and gently sway. */
const PolaroidCascade: React.FC<{ items: TileItem[] }> = ({ items }) => {
  const spots = [
    { left: "1%", top: "4%", r: -7 },
    { left: "36%", top: "0%", r: 5 },
    { left: "64%", top: "9%", r: -4 },
    { left: "16%", top: "46%", r: 6 },
    { left: "52%", top: "42%", r: -8 },
  ];
  return (
    <div className="relative w-full max-w-[340px] h-[52vh] max-h-[450px]">
      {items.slice(0, 5).map((it, i) => {
        const s = spots[i % spots.length];
        return (
          <motion.div
            key={i}
            className="absolute w-[44%] max-w-[185px]"
            style={{ left: s.left, top: s.top }}
            initial={{ y: -90, opacity: 0, rotate: s.r - 16 }}
            animate={{ y: 0, opacity: 1, rotate: s.r }}
            transition={{ delay: 0.35 + i * 0.4, type: "spring", stiffness: 120, damping: 13 }}
          >
            <motion.div animate={{ rotate: [0, 1.6, 0] }} transition={{ duration: 3 + i * 0.5, repeat: Infinity, ease: "easeInOut" }} className="relative bg-[#fdfaf3] p-2 pb-3 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.8)] rounded-[3px]">
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 bg-amber-100/70 -rotate-3 rounded-[1px] z-10" />
              {it.img ? (
                <img src={it.img} alt="" className="w-full aspect-square object-cover sepia-[0.12] contrast-[1.05]" />
              ) : (
                <div className={`w-full aspect-square bg-gradient-to-br ${it.grad} flex flex-col items-center justify-center gap-1.5 px-2`}>
                  <span className="text-4xl">{it.emoji}</span>
                  <span className="text-white/85 text-[10px] font-bold text-center leading-tight">{it.label}</span>
                </div>
              )}
              <p className="text-slate-600 text-[11px] text-center mt-2 truncate" style={{ fontFamily: "'Segoe Script', 'Comic Sans MS', cursive" }}>{it.label}</p>
            </motion.div>
          </motion.div>
        );
      })}
    </div>
  );
};

/** Rolling end credits. */
const RollingCredits: React.FC<{ lines: { role: string; name: string }[] }> = ({ lines }) => (
  <div className="relative w-full max-w-[330px] h-[58vh] max-h-[420px] overflow-hidden" style={{ maskImage: "linear-gradient(transparent, black 18%, black 82%, transparent)", WebkitMaskImage: "linear-gradient(transparent, black 18%, black 82%, transparent)" }}>
    <motion.div className="flex flex-col items-center gap-6 pt-16" animate={{ y: [110, -640] }} transition={{ duration: 6.4, ease: "linear" }}>
      {lines.map((l, i) => (
        <div key={i} className="text-center">
          <p className="text-white/45 text-[10px] font-black tracking-[0.4em] uppercase">{l.role}</p>
          <p className="text-white font-black text-lg mt-1" style={serif}>{l.name}</p>
        </div>
      ))}
      <p className="text-amber-200/80 text-xs mt-2" style={serif}>— ✦ —</p>
    </motion.div>
  </div>
);

/** Warm wandering light leak, used over the photo scenes. */
const LightLeak: React.FC = () => (
  <motion.div
    className="absolute inset-0 pointer-events-none mix-blend-screen z-[5]"
    style={{ background: "radial-gradient(circle at 30% 35%, rgba(251,191,36,0.35), rgba(244,63,94,0.18) 45%, transparent 70%)" }}
    animate={{ x: [0, 60, -30, 0], y: [0, -24, 18, 0], opacity: [0.7, 1, 0.8, 0.7] }}
    transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
  />
);

const FinaleFireworks: React.FC = () => {
  const ref = useRef<FireworksHandle>(null);
  useEffect(() => {
    const t1 = setTimeout(() => ref.current?.barrage(5), 500);
    const t2 = setTimeout(() => ref.current?.launch(0.5, 0.3), 2600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  return <FireworksCanvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" />;
};

type SceneTransition = "fade" | "zoom" | "slide" | "blur" | "cut";

interface Scene {
  id: string;
  chapter: string;
  duration: number;
  subtitle?: string;
  bg: string;
  transition: SceneTransition;
  leak?: boolean;
  content: React.ReactNode;
}

const transitionStyles: Record<SceneTransition, { initial: Target; exit: Target; duration: number }> = {
  fade: { initial: { opacity: 0 }, exit: { opacity: 0 }, duration: 0.65 },
  zoom: { initial: { opacity: 0, scale: 1.22 }, exit: { opacity: 0, scale: 0.94 }, duration: 0.7 },
  slide: { initial: { opacity: 0, x: 80 }, exit: { opacity: 0, x: -80 }, duration: 0.6 },
  blur: { initial: { opacity: 0, filter: "blur(16px)", scale: 1.04 }, exit: { opacity: 0, filter: "blur(16px)" }, duration: 0.75 },
  cut: { initial: { opacity: 0 }, exit: { opacity: 0 }, duration: 0.12 },
};

const YearMovie: React.FC<Props> = ({ data, userId, isDemo, onClose }) => {
  const [photoRows, setPhotoRows] = useState<{ url: string; label: string }[]>([]);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: rows } = await (supabase as any)
          .from("messages")
          .select("image_url, created_at")
          .not("image_url", "is", null)
          .order("created_at", { ascending: false })
          .limit(12);
        if (!cancelled && Array.isArray(rows)) {
          const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          setPhotoRows(
            rows
              .filter((r: any) => r.image_url)
              .map((r: any) => {
                const d = r.created_at ? new Date(r.created_at) : null;
                return { url: r.image_url as string, label: d && !isNaN(d.getTime()) ? `${monthNames[d.getMonth()]} ${d.getFullYear()} 🎞️` : "a still from the film 🎞️" };
              })
          );
        }
      } catch { /* photo scenes fall back to milestone tiles */ }
    })();
    return () => { cancelled = true; };
  }, [userId]);

  const year = new Date().getFullYear();
  const nextYear = year + 1;
  const monthly = useMemo(() => normalizeMonthly(data.monthly), [data.monthly]);
  const titles = useMemo(
    () => deriveTitles({ mine: data.mine, theirs: data.theirs, nightOwlCount: data.nightOwlCount, totalMessages: data.totalMessages, topEmoji: data.topEmoji, myWins: data.myWins, theirWins: data.theirWins }),
    [data]
  );
  const stars = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ id: i, left: Math.random() * 100, top: Math.random() * 70, s: 1 + Math.random() * 2, d: Math.random() * 3 })), []);

  const scenes: Scene[] = useMemo(() => {
    const list: Scene[] = [];
    const mineName = data.mine?.name ?? "You";
    const theirName = data.theirs?.name ?? "Your Love";

    // Photo pool: real photos when signed in, milestone tiles otherwise.
    const fallbackTiles: TileItem[] = [
      { emoji: "💬", label: `${data.totalMessages.toLocaleString()} messages`, grad: "from-violet-900 via-rose-900 to-amber-800" },
      { emoji: data.topEmoji ?? "❤️", label: "signature emoji", grad: "from-amber-800 via-rose-900 to-violet-900" },
      { emoji: "🔥", label: `${data.longestStreak}-day streak`, grad: "from-orange-900 via-rose-900 to-purple-900" },
      { emoji: "🌙", label: `${data.nightOwlCount.toLocaleString()} night whispers`, grad: "from-slate-900 via-indigo-900 to-violet-900" },
      { emoji: "💞", label: `${data.daysTogether.toLocaleString()} days together`, grad: "from-pink-900 via-rose-900 to-amber-800" },
      { emoji: "🎮", label: `${data.gamesPlayed} games together`, grad: "from-indigo-900 via-purple-900 to-fuchsia-900" },
      { emoji: "✨", label: data.firstMessage ? "one hello changed everything" : "where it all began", grad: "from-sky-900 via-indigo-900 to-rose-900" },
      { emoji: "❤️", label: `${data.loveCount.toLocaleString()} “I love you”s`, grad: "from-rose-950 via-pink-900 to-amber-900" },
    ];
    const pool: TileItem[] = photoRows.length
      ? photoRows.map((p) => ({ img: p.url, emoji: "🎞️", label: p.label, grad: "from-violet-900 to-rose-900" }))
      : fallbackTiles;
    const pick = (from: number, count: number) => Array.from({ length: count }, (_, i) => pool[(from + i) % pool.length]);

    list.push({
      id: "leader", chapter: "Picture Start", duration: 3000, bg: "#080808", transition: "cut",
      content: <FilmLeader />,
    });

    list.push({
      id: "logo", chapter: "Studio", duration: 2600, bg: "#000000", transition: "fade",
      content: (
        <div className="flex flex-col items-center">
          <motion.p initial={{ opacity: 0, letterSpacing: "0.2em" }} animate={{ opacity: 1, letterSpacing: "0.45em" }} transition={{ duration: 1.8 }} className="text-amber-200/90 text-sm sm:text-base font-bold uppercase" style={serif}>
            Of You Pictures
          </motion.p>
          <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.7, duration: 1.2 }} className="h-px w-40 bg-gradient-to-r from-transparent via-amber-300 to-transparent mt-4" />
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} transition={{ delay: 1.1 }} className="text-white text-[11px] tracking-[0.3em] uppercase mt-3">presents</motion.p>
        </div>
      ),
    });

    list.push({
      id: "based", chapter: "A True Story", duration: 4200, bg: "linear-gradient(180deg,#0a0a0f,#171225)", transition: "blur",
      subtitle: "Based on a true love story…",
      content: (
        <div className="text-center px-6">
          <Typewriter text="Based on a true love story" />
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }} className="block text-white/55 text-sm mt-5 italic" style={serif}>
            {data.firstMessage ? `${data.firstMessage.date} — one hello changed everything` : "One hello changed everything"}
          </motion.p>
        </div>
      ),
    });

    if (data.firstMessage) list.push({
      id: "first", chapter: "The First Hello", duration: 4800, bg: "linear-gradient(160deg,#1e293b,#0f172a 60%,#1e1b4b)", transition: "zoom",
      subtitle: "It started with one hello.",
      content: (
        <div className="w-full max-w-[300px] text-left">
          <motion.div initial={{ opacity: 0, y: 30, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.5, type: "spring", stiffness: 130, damping: 18 }} className="rounded-3xl rounded-bl-md bg-white/95 px-5 py-4 shadow-2xl">
            <p className="text-[11px] font-black text-rose-500">{data.firstMessage.username}</p>
            <p className="text-slate-800 text-lg leading-snug mt-1">“{data.firstMessage.content}”</p>
          </motion.div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }} className="text-white/45 text-xs mt-4 text-center">— the first frame of the film —</motion.p>
        </div>
      ),
    });

    list.push({
      id: "months", chapter: "Twelve Months", duration: 5000, bg: "linear-gradient(160deg,#082f49,#0c1a2e 60%,#172554)", transition: "fade",
      subtitle: "Twelve months. Zero dull days.",
      content: <MonthFlip monthly={monthly} />,
    });

    list.push({
      id: "talked", chapter: "They Talked", duration: 4400, bg: "radial-gradient(ellipse at 50% 40%,#312e81 0%,#0f172a 70%)", transition: "zoom",
      subtitle: "…and they talked. A lot.",
      content: (
        <div className="text-center">
          <CountUp value={data.totalMessages} className="text-7xl sm:text-8xl font-black text-white tabular-nums block" />
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="text-white/70 text-lg mt-2">messages</motion.p>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }} className="text-amber-200/80 text-sm mt-4">≈ {data.avgPerDay.toLocaleString()} every single day 💬</motion.p>
        </div>
      ),
    });

    if (data.nightOwlCount > 0) list.push({
      id: "night", chapter: "Night Scenes", duration: 4400, bg: "linear-gradient(180deg,#020617,#172554 75%)", transition: "blur",
      subtitle: "Some love stories are written at 3 AM.",
      content: (
        <div className="text-center relative">
          {/* two parallax star layers drifting past each other */}
          <motion.div className="absolute inset-[-60px] pointer-events-none" animate={{ x: [0, -26, 0] }} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}>
            {stars.filter((s) => s.id % 2 === 0).map((s) => <motion.span key={s.id} className="absolute rounded-full bg-white" style={{ left: `${s.left}%`, top: s.top, width: s.s, height: s.s }} animate={{ opacity: [0.2, 1, 0.3] }} transition={{ duration: 1.8 + s.d, delay: s.d, repeat: Infinity }} />)}
          </motion.div>
          <motion.div className="absolute inset-[-60px] pointer-events-none" animate={{ x: [0, 18, 0] }} transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}>
            {stars.filter((s) => s.id % 2 === 1).map((s) => <motion.span key={s.id} className="absolute rounded-full bg-amber-100" style={{ left: `${s.left}%`, top: s.top + 24, width: s.s * 0.8, height: s.s * 0.8 }} animate={{ opacity: [0.3, 0.9, 0.4] }} transition={{ duration: 2.4 + s.d, delay: s.d, repeat: Infinity }} />)}
          </motion.div>
          <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 3.5, repeat: Infinity }} className="text-8xl mb-2 relative">🌙</motion.div>
          <CountUp value={data.nightOwlCount} className="text-5xl font-black text-white tabular-nums block relative" />
          <p className="text-white/65 mt-1 relative">late-night whispers · 2–4 AM</p>
        </div>
      ),
    });

    list.push({
      id: "moments", chapter: "Moments", duration: 5800, bg: "linear-gradient(170deg,#12081f,#1c0a2e 60%,#2a0a1f)", transition: "fade", leak: true,
      subtitle: photoRows.length ? "Moments from the film — the real ones. 📸" : "Moments from the film. 🎞️",
      content: <KenBurns items={pick(0, 4)} />,
    });

    if (data.topEmoji) list.push({
      id: "emoji", chapter: "Their Emoji", duration: 4200, bg: "radial-gradient(circle at 50% 45%,#92400e 0%,#451a03 75%)", transition: "zoom",
      subtitle: "The emoji that said it all.",
      content: (
        <div className="text-center">
          <motion.div initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 150, damping: 11 }} className="text-[8rem] leading-none drop-shadow-[0_0_40px_rgba(251,191,36,0.5)]">{data.topEmoji}</motion.div>
          <div className="flex justify-center gap-3 mt-4">
            {data.topEmojis.slice(1, 5).map(([e], i) => (
              <motion.span key={e} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 + i * 0.25 }} className="text-3xl">{e}</motion.span>
            ))}
          </div>
        </div>
      ),
    });

    list.push({
      id: "love", chapter: "Love, Laughter, Missing", duration: 4800, bg: "linear-gradient(160deg,#831843,#4c0519 70%)", transition: "slide",
      subtitle: "Falling, laughing, missing — on loop. ❤️",
      content: (
        <div className="w-full max-w-[300px] space-y-4">
          {[
            { label: "“I love you”", value: data.loveCount, emoji: "❤️" },
            { label: "laughs 😂", value: data.lolCount, emoji: "😂" },
            { label: "“miss you”", value: data.missCount, emoji: "🫂" },
          ].map((r, i) => (
            <motion.div key={r.label} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.7 }} className="flex items-center gap-3">
              <span className="text-3xl w-10 text-center">{r.emoji}</span>
              <div className="flex-1 text-left">
                <p className="text-white/75 text-xs">{r.label}</p>
                <CountUp value={r.value} duration={2200} className="text-3xl font-black text-white tabular-nums" />
              </div>
            </motion.div>
          ))}
        </div>
      ),
    });

    list.push({
      id: "polaroids", chapter: "The Photo Album", duration: 6000, bg: "linear-gradient(165deg,#1c1917,#292524 55%,#1c0a2e)", transition: "fade", leak: true,
      subtitle: "Kept. Pinned. Loved. 📌",
      content: <PolaroidCascade items={pick(4, 5)} />,
    });

    if (data.gamesPlayed > 0) list.push({
      id: "versus", chapter: "The Rivalry", duration: 4400, bg: "linear-gradient(160deg,#4c1d95,#1e1033 75%)", transition: "slide",
      subtitle: "Every champion needs a rival. 🏆",
      content: (
        <div className="text-center">
          <p className="text-white/55 text-[11px] font-bold tracking-[0.3em] uppercase mb-3">games played : {data.gamesPlayed}</p>
          <div className="flex items-center gap-5 justify-center">
            <div><p className="text-6xl font-black text-white tabular-nums">{data.myWins}</p><p className="text-amber-300 text-sm font-bold mt-1">{mineName}</p></div>
            <motion.span animate={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 1.6, repeat: Infinity }} className="text-4xl">🏆</motion.span>
            <div><p className="text-6xl font-black text-white tabular-nums">{data.theirWins}</p><p className="text-sky-300 text-sm font-bold mt-1">{theirName}</p></div>
          </div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.2 }} className="text-white/60 text-sm mt-5 italic" style={serif}>the greatest rivalry in {year}…</motion.p>
        </div>
      ),
    });

    if (data.topWords.length > 0) list.push({
      id: "words", chapter: "The Vocabulary of Us", duration: 4600, bg: "linear-gradient(160deg,#064e3b,#022c22 75%)", transition: "blur",
      subtitle: "The vocabulary of us.",
      content: (
        <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center items-center max-w-[320px] px-2">
          {data.topWords.slice(0, 14).map((w, i) => {
            const max = data.topWords[0]?.count ?? 1;
            return (
              <motion.span key={w.word} initial={{ opacity: 0 }} animate={{ opacity: 0.4 + (w.count / max) * 0.6, y: [0, -7, 0] }} transition={{ opacity: { delay: 0.4 + i * 0.14 }, y: { duration: 2.6 + (i % 3), repeat: Infinity, ease: "easeInOut" } }} className="font-black text-white leading-tight" style={{ fontSize: `${Math.max(14, (0.7 + (w.count / max) * 1.05) * 21)}px`, fontFamily: "Georgia, serif" }}>
                {w.word}
              </motion.span>
            );
          })}
        </div>
      ),
    });

    // Scrolling film strip — real photos when signed in, milestone frames otherwise
    const stills = pick(2, 6);
    list.push({
      id: "stills", chapter: "Stills From The Film", duration: 5200, bg: "#050505", transition: "slide", leak: true,
      subtitle: "Stills from the film.",
      content: (
        <div className="w-full overflow-hidden">
          <motion.div initial={{ x: "4%" }} animate={{ x: "-34%" }} transition={{ duration: 5, ease: "linear" }} className="flex gap-2 w-max px-2">
            {stills.map((s, i) => (
              <div key={i} className="shrink-0 w-36">
                <div className="flex justify-between px-1 mb-1">{Array.from({ length: 6 }).map((_, d) => <span key={d} className="h-2 w-3 rounded-[2px] bg-white/70" />)}</div>
                {s.img ? (
                  <img src={s.img} alt="" className="h-44 w-36 object-cover rounded-sm sepia-[0.15] contrast-[1.05]" />
                ) : (
                  <div className={`h-44 w-36 rounded-sm bg-gradient-to-br ${s.grad} flex flex-col items-center justify-center gap-2 px-2`}>
                    <span className="text-5xl">{s.emoji}</span>
                    <span className="text-white/80 text-[11px] font-bold text-center leading-tight">{s.label}</span>
                  </div>
                )}
                <div className="flex justify-between px-1 mt-1">{Array.from({ length: 6 }).map((_, d) => <span key={d} className="h-2 w-3 rounded-[2px] bg-white/70" />)}</div>
              </div>
            ))}
          </motion.div>
        </div>
      ),
    });

    if (titles.length > 0) list.push({
      id: "awards", chapter: "Award Season", duration: 4800, bg: "linear-gradient(160deg,#451a03,#1c0a00 75%)", transition: "zoom",
      subtitle: "And the awards for best co-stars go to…",
      content: (
        <div className="w-full max-w-[310px] space-y-2.5">
          {titles.slice(0, 3).map((t, i) => (
            <motion.div key={t.title} initial={{ opacity: 0, y: 22, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.6 + i * 0.85, type: "spring", stiffness: 160, damping: 16 }} className="flex items-center gap-3 rounded-2xl bg-white/10 border border-amber-200/25 backdrop-blur px-4 py-3 text-left">
              <span className="text-3xl">{t.emoji}</span>
              <div className="min-w-0">
                <p className="text-white font-black text-sm">{t.title} · <span className="text-amber-300">{t.holder}</span></p>
                <p className="text-white/55 text-xs truncate">{t.detail}</p>
              </div>
            </motion.div>
          ))}
        </div>
      ),
    });

    list.push({
      id: "streak", chapter: "Still Today", duration: 4200, bg: "linear-gradient(180deg,#7c2d12,#431407 80%)", transition: "fade",
      subtitle: "Still daydreaming. Still today. 🔥",
      content: (
        <div className="text-center">
          <motion.div animate={{ scale: [1, 1.18, 1] }} transition={{ duration: 1.3, repeat: Infinity }} className="text-8xl">🔥</motion.div>
          <CountUp value={data.longestStreak} className="text-6xl font-black text-white tabular-nums block mt-1" />
          <p className="text-white/70">day longest streak</p>
          <p className="text-amber-200/85 font-bold mt-3">{data.daysTogether.toLocaleString()} days together 💞</p>
        </div>
      ),
    });

    list.push({
      id: "credits", chapter: "End Credits", duration: 7000, bg: "linear-gradient(180deg,#050505,#0d0d14 70%)", transition: "fade",
      content: (
        <RollingCredits
          lines={[
            { role: "Directed by", name: "Destiny ✨" },
            { role: "Starring", name: `${mineName} & ${theirName}` },
            { role: "The Script", name: `${data.totalMessages.toLocaleString()} messages of pure ad-lib` },
            { role: "Cinematography", name: `${data.nightOwlCount.toLocaleString()} moonlit scenes` },
            { role: "Original Emoji", name: data.topEmoji ?? "❤️" },
            { role: "Stunt Coordination", name: `${data.gamesPlayed} games · ${data.myWins} – ${data.theirWins}` },
            { role: "Filmed on location in", name: "every late-night chat 💬" },
            { role: "Produced by", name: "Of You Pictures 🎬" },
            { role: "No cliffhanger was harmed", name: "the sequel is already green-lit 🍿" },
          ]}
        />
      ),
    });

    list.push({
      id: "finale", chapter: "Coming Soon", duration: 7500, bg: "linear-gradient(180deg,#020617 0%,#4c1d95 55%,#831843 100%)", transition: "zoom",
      subtitle: "In cinemas everywhere you are. 🍿",
      content: (
        <div className="relative flex flex-col items-center text-center px-6 py-8">
          <FinaleFireworks />
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="relative text-amber-300 text-[11px] font-black tracking-[0.45em] uppercase">Coming in {nextYear}</motion.p>
          <motion.h2 initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.9, type: "spring", stiffness: 120, damping: 14 }} className="relative text-6xl sm:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-300 to-rose-400 mt-3 leading-none" style={serif}>
            US, AGAIN
          </motion.h2>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} className="relative text-white/80 mt-4" style={serif}>
            Jan 1 · {nextYear} — the sequel begins 🎆
          </motion.p>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }} className="relative text-white/40 text-[11px] mt-6 leading-relaxed">
            Directed by Destiny · Starring {mineName} & {theirName}<br />Music by your laughter · No intermission, ever.
          </motion.p>
        </div>
      ),
    });

    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, photoRows, monthly, titles, stars]);

  const total = scenes.reduce((s, sc) => s + sc.duration, 0);
  const starts = useMemo(() => {
    const arr: number[] = [];
    let acc = 0;
    for (const sc of scenes) { arr.push(acc); acc += sc.duration; }
    return arr;
  }, [scenes]);

  const sceneIdx = useMemo(() => {
    let idx = 0;
    scenes.forEach((sc, i) => { if (elapsed >= starts[i]) idx = i; });
    return idx;
  }, [elapsed, scenes, starts]);

  const ended = started && elapsed >= total;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setElapsed((e) => {
        const next = Math.min(total, e + 100);
        if (next >= total) setPlaying(false);
        return next;
      });
    }, 100);
    return () => clearInterval(id);
  }, [playing, total]);

  const seekToScene = useCallback((i: number) => {
    setElapsed(starts[Math.max(0, Math.min(i, scenes.length - 1))]);
  }, [starts, scenes.length]);

  const replay = useCallback(() => { setElapsed(0); setPlaying(true); }, []);

  const progressPct = total > 0 ? (elapsed / total) * 100 : 0;
  const scene = scenes[sceneIdx];
  const ts = scene ? transitionStyles[scene.transition] : transitionStyles.fade;

  const seekByBar = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setElapsed(ratio * total);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[120] bg-black select-none overflow-hidden">
      {/* Film grain + vignette */}
      {started && (
        <>
          <motion.div className="absolute inset-[-40px] z-[25] pointer-events-none opacity-[0.09] mix-blend-overlay" style={{ backgroundImage: `url("${NOISE}" })` }} animate={{ x: [0, -14, 9, -6, 0], y: [0, 8, -11, 5, 0] }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }} />
          <div className="absolute inset-0 z-[24] pointer-events-none" style={{ background: "radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.55) 100%)" }} />
        </>
      )}

      {/* Close */}
      <button onClick={onClose} aria-label="Close trailer" className="absolute top-3 right-3 z-[45] h-9 w-9 rounded-full bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center text-white active:scale-90 transition">
        <X size={17} />
      </button>
      {started && <span className="absolute top-4 left-4 z-[45] text-[10px] font-black tracking-[0.3em] uppercase text-white/45">🎬 Our {year}: The Movie</span>}

      {!started ? (
        /* ── POSTER / PRE-SHOW ── */
        <div className="absolute inset-0 flex items-center justify-center px-5" style={{ background: "linear-gradient(170deg,#020617 0%,#1e1b4b 45%,#831843 100%)" }}>
          <motion.div initial={{ opacity: 0, y: 26, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 110, damping: 18 }} className="relative w-full max-w-sm rounded-[1.25rem] border-2 border-amber-200/50 px-6 py-8 text-center shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]" style={{ background: "linear-gradient(170deg,#150b2e 0%,#3b0764 55%,#500724 100%)" }}>
            <div className="absolute inset-2 rounded-[1rem] border border-amber-100/25 pointer-events-none" />
            <div className="flex justify-between px-1 pb-3" aria-hidden="true">
              {Array.from({ length: 9 }).map((_, i) => <span key={i} className="h-2.5 w-4 rounded-[3px] bg-white/60" />)}
            </div>
            <p className="text-amber-200/80 text-[10px] font-bold tracking-[0.35em] uppercase">★ Official Selection ★ Best Couple {year} ★</p>
            <p className="text-white/60 text-[11px] tracking-[0.3em] uppercase mt-5" style={serif}>Of You Pictures presents</p>
            <h2 className="text-5xl font-black text-white mt-2 leading-none" style={serif}>OUR {year}</h2>
            <p className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-rose-300 text-2xl font-black tracking-[0.5em] mt-2" style={serif}>THE MOVIE</p>
            <p className="text-white/70 text-sm mt-5 italic" style={serif}>“Based on a true love story”</p>
            <p className="text-white/45 text-xs mt-2">Starring {data.mine?.name ?? "You"} & {data.theirs?.name ?? "Your Love"}</p>
            {isDemo && <p className="text-[11px] text-amber-200/75 mt-3 bg-white/10 rounded-full px-3 py-1 inline-block">Demo preview — sign in for your real film</p>}
            <button onClick={() => { setStarted(true); setPlaying(true); setElapsed(0); }} className="mt-7 inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 px-7 py-3.5 text-white font-black text-base shadow-lg shadow-rose-950/60 active:scale-95 transition">
              <Play size={19} className="fill-white" /> Watch Trailer
            </button>
            <div className="flex items-center justify-center gap-2 mt-5">
              <span className="rounded-md border border-white/40 px-2 py-0.5 text-[10px] font-black text-white/85">PG</span>
              <span className="text-white/45 text-[11px]">Pure Love · Runtime {fmt(total)} · {scenes.length} scenes from your real year</span>
            </div>
            <div className="flex justify-between px-1 pt-3" aria-hidden="true">
              {Array.from({ length: 9 }).map((_, i) => <span key={i} className="h-2.5 w-4 rounded-[3px] bg-white/60" />)}
            </div>
          </motion.div>
        </div>
      ) : (
        /* ── SCREENING ── */
        <div className="absolute inset-0">
          <AnimatePresence>
            <motion.div key={scene.id} className="absolute inset-0" style={{ background: scene.bg }} initial={ts.initial} animate={{ opacity: 1, scale: 1, x: 0, filter: "blur(0px)" }} exit={ts.exit} transition={{ duration: ts.duration }}>
              {scene.leak && <LightLeak />}
              <motion.div
                className="absolute inset-0 flex items-center justify-center"
                initial={{ scale: sceneIdx % 2 === 0 ? 1.02 : 1.12 }}
                animate={{ scale: sceneIdx % 2 === 0 ? 1.12 : 1.02 }}
                transition={{ duration: Math.max(3, scene.duration / 1000), ease: "linear" }}
              >
                {scene.content}
              </motion.div>
            </motion.div>
          </AnimatePresence>

          {/* Subtitle */}
          <AnimatePresence mode="wait">
            {scene.subtitle && !ended && (
              <motion.p key={scene.id + "-sub"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.5 }} className="absolute left-0 right-0 bottom-[16%] z-[26] text-center text-white/90 text-base sm:text-lg italic px-10 pointer-events-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]" style={serif}>
                {scene.subtitle}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Tap zones */}
          {!ended && (
            <div className="absolute inset-0 z-[27] flex">
              <button aria-label="Previous scene" className="w-1/4 h-full" onClick={() => seekToScene(sceneIdx - 1)} />
              <button aria-label={playing ? "Pause" : "Play"} className="w-2/4 h-full" onClick={() => setPlaying((p) => !p)} />
              <button aria-label="Next scene" className="w-1/4 h-full" onClick={() => seekToScene(sceneIdx + 1)} />
            </div>
          )}
          {!playing && !ended && (
            <div className="absolute inset-0 z-[28] flex items-center justify-center pointer-events-none">
              <motion.span initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="h-20 w-20 rounded-full bg-black/55 backdrop-blur border border-white/30 flex items-center justify-center">
                <Play size={30} className="text-white fill-white ml-1" />
              </motion.span>
            </div>
          )}

          {/* Finale actions */}
          {ended && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="absolute left-0 right-0 bottom-[15%] z-[35] flex flex-wrap justify-center gap-2.5 px-4">
              <button onClick={replay} className="px-4 h-11 rounded-2xl bg-white/15 backdrop-blur border border-white/25 text-white font-bold text-sm flex items-center gap-1.5 active:scale-95 transition"><RotateCcw size={15} /> Replay</button>
              <button onClick={onClose} className="px-4 h-11 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 text-white font-black text-sm flex items-center gap-1.5 shadow-lg shadow-rose-950/50 active:scale-95 transition"><Clapperboard size={16} /> Back to Poster</button>
            </motion.div>
          )}

          {/* Letterbox bars */}
          <motion.div className="absolute top-0 left-0 right-0 z-[30] bg-black flex items-end justify-center pb-1.5" animate={{ height: "9%" }} initial={{ height: "0%" }} transition={{ duration: 0.9 }}>
            <span className="text-[9px] font-black tracking-[0.35em] uppercase text-white/35">Scene {sceneIdx + 1} · {scene.chapter}</span>
          </motion.div>
          <motion.div className="absolute bottom-0 left-0 right-0 z-[30] bg-black flex items-center justify-between px-4" animate={{ height: "9%" }} initial={{ height: "0%" }} transition={{ duration: 0.9 }}>
            <span className="text-[11px] font-bold text-white/60 tabular-nums">{fmt(elapsed)} <span className="text-white/30">/ {fmt(total)}</span></span>
            <span className="hidden sm:flex text-[9px] font-black tracking-[0.3em] uppercase text-amber-200/60 items-center gap-1.5"><Clapperboard size={12} /> {year} · The Movie</span>
            <button onClick={() => (ended ? replay() : setPlaying((p) => !p))} aria-label={ended ? "Replay trailer" : playing ? "Pause trailer" : "Play trailer"} className="h-8 w-8 rounded-full bg-white/12 border border-white/20 flex items-center justify-center text-white active:scale-90 transition">
              {ended ? <RotateCcw size={14} /> : playing ? <Pause size={14} /> : <Play size={14} className="fill-white ml-0.5" />}
            </button>
          </motion.div>

          {/* Seekable progress rail */}
          <div className="absolute bottom-[9%] left-0 right-0 z-[32] h-4 flex items-end cursor-pointer" onClick={seekByBar} role="slider" aria-label="Seek trailer">
            <div className="relative h-[3px] w-full bg-white/15">
              <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-300 to-rose-400" style={{ width: `${progressPct}%` }} />
              <div className="absolute top-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.9)]" style={{ left: `calc(${progressPct}% - 6px)` }} />
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default YearMovie;
