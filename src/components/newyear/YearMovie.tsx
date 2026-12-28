import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Play, Pause, RotateCcw, Rocket, Gift, Clapperboard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { WrappedData } from "@/hooks/useWrappedData";
import { CountUp } from "@/components/wrapped/wrappedAnim";
import { deriveTitles } from "@/lib/newYear";
import FireworksCanvas, { type FireworksHandle } from "./FireworksCanvas";

interface Props {
  data: WrappedData;
  userId?: string | null;
  isDemo?: boolean;
  onClose: () => void;
  onCelebrate?: () => void;
  onCapsule?: () => void;
}

const NOISE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E";

const fmt = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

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
          style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
        >
          {cur.label}
        </motion.p>
      </AnimatePresence>
      <p className="text-white/60 text-sm mt-3 tabular-nums">{cur.count.toLocaleString()} messages</p>
      {isPeak && <motion.p initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="text-amber-300 font-bold mt-1">🔥 the peak month</motion.p>}
    </div>
  );
};

const FinaleFireworks: React.FC = () => {
  const ref = useRef<FireworksHandle>(null);
  useEffect(() => {
    const t1 = setTimeout(() => ref.current?.barrage(5), 500);
    const t2 = setTimeout(() => ref.current?.launch(0.5, 0.3), 2600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  return <FireworksCanvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" />;
};

interface Scene {
  id: string;
  chapter: string;
  duration: number;
  subtitle?: string;
  bg: string;
  content: React.ReactNode;
}

const serif = { fontFamily: "Georgia, 'Times New Roman', serif" } as React.CSSProperties;

const YearMovie: React.FC<Props> = ({ data, userId, isDemo, onClose, onCelebrate, onCapsule }) => {
  const [photos, setPhotos] = useState<string[]>([]);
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
          .select("image_url")
          .not("image_url", "is", null)
          .order("created_at", { ascending: false })
          .limit(8);
        if (!cancelled && Array.isArray(rows)) {
          setPhotos(rows.map((r: any) => r.image_url).filter(Boolean));
        }
      } catch { /* stills scene falls back to milestone frames */ }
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
  const stars = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ id: i, left: Math.random() * 100, top: Math.random() * 70, s: 1 + Math.random() * 2, d: Math.random() * 3 })), []);

  const scenes: Scene[] = useMemo(() => {
    const list: Scene[] = [];
    const mineName = data.mine?.name ?? "You";
    const theirName = data.theirs?.name ?? "Your Love";

    list.push({
      id: "logo", chapter: "Studio", duration: 2600, bg: "#000000",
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
      id: "based", chapter: "A True Story", duration: 4200, bg: "linear-gradient(180deg,#0a0a0f,#171225)",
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
      id: "first", chapter: "The First Hello", duration: 4800, bg: "linear-gradient(160deg,#1e293b,#0f172a 60%,#1e1b4b)",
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
      id: "months", chapter: "Twelve Months", duration: 5600, bg: "linear-gradient(160deg,#082f49,#0c1a2e 60%,#172554)",
      subtitle: "Twelve months. Zero dull days.",
      content: <MonthFlip monthly={monthly} />,
    });

    list.push({
      id: "talked", chapter: "They Talked", duration: 4800, bg: "radial-gradient(ellipse at 50% 40%,#312e81 0%,#0f172a 70%)",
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
      id: "night", chapter: "Night Scenes", duration: 4400, bg: "linear-gradient(180deg,#020617,#172554 75%)",
      subtitle: "Some love stories are written at 3 AM.",
      content: (
        <div className="text-center relative">
          {stars.map((s) => <motion.span key={s.id} className="absolute rounded-full bg-white" style={{ left: `${s.left - 50}%`, top: s.top - 30, width: s.s, height: s.s }} animate={{ opacity: [0.2, 1, 0.3] }} transition={{ duration: 1.8 + s.d, delay: s.d, repeat: Infinity }} />)}
          <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 3.5, repeat: Infinity }} className="text-8xl mb-2">🌙</motion.div>
          <CountUp value={data.nightOwlCount} className="text-5xl font-black text-white tabular-nums block" />
          <p className="text-white/65 mt-1">late-night whispers · 2–4 AM</p>
        </div>
      ),
    });

    if (data.topEmoji) list.push({
      id: "emoji", chapter: "Their Emoji", duration: 4200, bg: "radial-gradient(circle at 50% 45%,#92400e 0%,#451a03 75%)",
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
      id: "love", chapter: "Love, Laughter, Missing", duration: 4800, bg: "linear-gradient(160deg,#831843,#4c0519 70%)",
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

    if (data.gamesPlayed > 0) list.push({
      id: "versus", chapter: "The Rivalry", duration: 4400, bg: "linear-gradient(160deg,#4c1d95,#1e1033 75%)",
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
      id: "words", chapter: "The Vocabulary of Us", duration: 4600, bg: "linear-gradient(160deg,#064e3b,#022c22 75%)",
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

    // Film strip — real photos when signed in, milestone frames otherwise
    const stills: { img?: string; emoji: string; label: string }[] = photos.length
      ? photos.slice(0, 6).map((img) => ({ img, emoji: "🎞️", label: "a still from the film" }))
      : [
          { emoji: "💬", label: `${data.totalMessages.toLocaleString()} messages` },
          { emoji: data.topEmoji ?? "❤️", label: "signature emoji" },
          { emoji: "🔥", label: `${data.longestStreak}-day streak` },
          { emoji: "🌙", label: `${data.nightOwlCount.toLocaleString()} night whispers` },
          { emoji: "🎮", label: `${data.gamesPlayed} games together` },
          { emoji: "💞", label: `${data.daysTogether.toLocaleString()} days together` },
        ];
    list.push({
      id: "stills", chapter: "Stills From The Film", duration: 5200, bg: "#050505",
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
                  <div className="h-44 w-36 rounded-sm bg-gradient-to-br from-violet-900 via-rose-900 to-amber-800 flex flex-col items-center justify-center gap-2 px-2">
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
      id: "awards", chapter: "Award Season", duration: 4800, bg: "linear-gradient(160deg,#451a03,#1c0a00 75%)",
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
      id: "streak", chapter: "Still Today", duration: 4200, bg: "linear-gradient(180deg,#7c2d12,#431407 80%)",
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
      id: "finale", chapter: "Coming Soon", duration: 8000, bg: "linear-gradient(180deg,#020617 0%,#4c1d95 55%,#831843 100%)",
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
  }, [data, photos, monthly, titles, stars]);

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
            <p className="text-amber-200/80 text-[10px] font-bold tracking-[0.35em] uppercase">★ Official Selection ★ Best Couple {year} ★</p>
            <p className="text-white/60 text-[11px] tracking-[0.3em] uppercase mt-5" style={serif}>Of You Pictures presents</p>
            <h2 className="text-5xl font-black text-white mt-2 leading-none" style={serif}>OUR {year}</h2>
            <p className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-rose-300 text-2xl font-black tracking-[0.5em] mt-2" style={serif}>THE MOVIE</p>
            <p className="text-white/70 text-sm mt-5 italic" style={serif}>“Based on a true love story”</p>
            <p className="text-white/45 text-xs mt-2">Starring {data.mine?.name ?? "You"} & {data.theirs?.name ?? "Your Love"}</p>
            {isDemo && <p className="text-[11px] text-amber-200/75 mt-3 bg-white/10 rounded-full px-3 py-1 inline-block">Demo preview — sign in for your real film</p>}
            <button onClick={() => { setStarted(true); setPlaying(true); setElapsed(0); }} className="mt-7 inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 px-7 h-13 py-3.5 text-white font-black text-base shadow-lg shadow-rose-950/60 active:scale-95 transition">
              <Play size={19} className="fill-white" /> Watch Trailer
            </button>
            <div className="flex items-center justify-center gap-2 mt-5">
              <span className="rounded-md border border-white/40 px-2 py-0.5 text-[10px] font-black text-white/85">PG</span>
              <span className="text-white/45 text-[11px]">Pure Love · Runtime {fmt(total)} · In-memory scenes from your real year</span>
            </div>
          </motion.div>
        </div>
      ) : (
        /* ── SCREENING ── */
        <div className="absolute inset-0">
          <AnimatePresence>
            <motion.div key={scene.id} className="absolute inset-0" style={{ background: scene.bg }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.65 }}>
              <motion.div
                className="absolute inset-0 flex items-center justify-center"
                initial={{ scale: sceneIdx % 2 === 0 ? 1.02 : 1.14 }}
                animate={{ scale: sceneIdx % 2 === 0 ? 1.14 : 1.02 }}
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
              <button onClick={() => { onClose(); onCelebrate?.(); }} className="px-4 h-11 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 text-white font-black text-sm flex items-center gap-1.5 shadow-lg shadow-rose-950/50 active:scale-95 transition"><Rocket size={16} /> Midnight Fireworks</button>
              <button onClick={() => { onClose(); onCapsule?.(); }} className="px-4 h-11 rounded-2xl bg-white text-rose-900 font-black text-sm flex items-center gap-1.5 active:scale-95 transition"><Gift size={16} /> Seal a Letter</button>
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
