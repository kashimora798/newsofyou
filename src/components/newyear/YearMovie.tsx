import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Moon,
  Flame,
  Trophy,
  Heart,
  Smile,
  MessageCircle,
  BookOpen,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { WrappedData } from "@/hooks/useWrappedData";
import { CountUp } from "@/components/wrapped/wrappedAnim";
import FireworksCanvas, { type FireworksHandle } from "./FireworksCanvas";
import {
  cleanPersonName,
  fetchYearMemories,
  MONTHS_FULL,
  MONTHS_SHORT,
} from "./fetchYearMemories";
import {
  FILM_TRACK_KEYS,
  getFilmAudio,
  pauseAllFilmAudio,
  primeFilmAudio,
  type FilmTrackKey,
} from "./film/filmAudio";

/**
 * Clean, mobile-first, A24-inspired "Our 2026" year trailer.
 * Fetches LIVE 2026-only messages, photos, and games directly from Supabase
 * (2026-01-01T00:00:00Z → 2027-01-01T00:00:00Z) so it never accidentally shows
 * 2025 stats or 2025 photos. Falls back gracefully to `data` if unavailable.
 */

interface Props {
  data: WrappedData;
  userId?: string | null;
  isDemo?: boolean;
  onClose: () => void;
}

interface PhotoStill {
  url: string;
  label: string;
}

interface JournalChapterHighlight {
  day: string;
  label: string;
  title: string;
  caption: string | null;
  mood: string | null;
  quote: string | null;
}

interface YearSnapshot {
  year: number;
  totalMessages: number;
  avgPerDay: number;
  nightOwlCount: number;
  loveCount: number;
  lolCount: number;
  missCount: number;
  mine: { name: string; count: number };
  theirs: { name: string; count: number };
  firstMessage: { content: string; username: string; date: string } | null;
  monthly: { label: string; short: string; count: number }[];
  topWords: { word: string; count: number }[];
  topEmoji: string | null;
  gamesPlayed: number;
  myWins: number;
  theirWins: number;
  photos: PhotoStill[];
  daysTogether: number;
  longestStreak: number;
  isLiveYearData: boolean;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function cleanName(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  if (/^(you|your love|unknown)$/i.test(raw.trim())) return fallback;
  if (/anshika/i.test(raw)) return "Anshika";
  if (/kratagya/i.test(raw)) return "Kratagya";
  const stripped = raw.replace(/[^\p{L}\p{N}\s'-]/gu, "").trim();
  if (!stripped) return fallback;
  const parts = stripped.split(/\s*-\s*|\s+/).filter(Boolean);
  return parts[parts.length - 1] || fallback;
}

function normalizeMonthlyForYear(
  monthly: { month: string; count: number }[],
  year: number,
): { label: string; short: string; count: number }[] {
  const yrPrefix = String(year);
  const byIdx = new Array<number>(12).fill(0);
  for (const m of monthly ?? []) {
    if (!m.month.startsWith(yrPrefix)) continue;
    const idx = Number(m.month.slice(5, 7)) - 1;
    if (idx >= 0 && idx < 12) byIdx[idx] += m.count;
  }
  return MONTHS_FULL.map((label, i) => ({ label, short: MONTHS_SHORT[i], count: byIdx[i] }));
}

/* ─────────────────────────── Scene Components ─────────────────────────── */

const ApertureLeader: React.FC = () => {
  const [n, setN] = useState(3);
  useEffect(() => {
    setN(3);
    const id = window.setInterval(() => setN((v) => Math.max(1, v - 1)), 900);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-48 w-48 sm:h-56 sm:w-56 rounded-full border border-white/15 flex items-center justify-center">
        <div className="absolute inset-5 rounded-full border border-white/10" />
        <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/10" />
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/10" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={n}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.06 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="text-7xl sm:text-8xl font-light text-[#FAFAFA] tabular-nums tracking-[-0.04em]"
          >
            {n}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
};

const MonthBars: React.FC<{ monthly: { label: string; short: string; count: number }[] }> = ({ monthly }) => {
  const max = Math.max(1, ...monthly.map((m) => m.count));
  const peak = monthly.reduce((best, cur) => (cur.count > best.count ? cur : best), monthly[0]);
  return (
    <div className="w-full max-w-md px-6 text-center">
      <p className="text-[14px] text-zinc-400">Busiest month</p>
      <p className="mt-1.5 text-[42px] sm:text-[52px] font-semibold tracking-[-0.03em] text-[#FAFAFA] leading-none">
        {peak?.label ?? "—"}
      </p>
      <p className="mt-2 text-[14px] text-zinc-400 tabular-nums">
        {(peak?.count ?? 0).toLocaleString()} messages
      </p>
      <div className="mt-10 h-28 flex items-end justify-between gap-1.5 sm:gap-2">
        {monthly.map((m, i) => {
          const isPeak = m.label === peak?.label && m.count > 0;
          const pct = Math.max(m.count > 0 ? 10 : 4, Math.round((m.count / max) * 100));
          return (
            <div key={m.label} className="flex-1 h-full flex flex-col items-center justify-end gap-2">
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: 0.12 + i * 0.04, duration: 0.5, ease: EASE_OUT }}
                style={{ height: `${pct}%`, transformOrigin: "bottom" }}
                className={`w-full rounded-[3px] ${isPeak ? "bg-[#FAFAFA]" : "bg-white/20"}`}
              />
              <span className={`text-[10px] tabular-nums ${isPeak ? "text-[#FAFAFA] font-medium" : "text-zinc-500"}`}>
                {m.short[0]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const StillCrossfade: React.FC<{ photos: PhotoStill[]; fallbackText: string }> = ({ photos, fallbackText }) => {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (photos.length <= 1) return;
    setIdx(0);
    const id = window.setInterval(() => setIdx((v) => (v + 1) % photos.length), 2100);
    return () => window.clearInterval(id);
  }, [photos.length]);

  if (!photos.length) {
    return (
      <div className="w-[min(82vw,340px)] aspect-[4/5] rounded-2xl bg-zinc-900/90 border border-white/10 flex items-center justify-center px-8 text-center">
        <p className="text-[20px] font-medium text-zinc-200 tracking-[-0.02em] leading-snug">
          {fallbackText}
        </p>
      </div>
    );
  }

  const cur = photos[Math.min(idx, photos.length - 1)];
  return (
    <div className="flex flex-col items-center gap-4 px-5 w-full max-w-md">
      <div className="relative w-full aspect-[4/5] max-h-[54dvh] rounded-2xl overflow-hidden bg-zinc-900 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.85)]">
        <AnimatePresence mode="sync" initial={false}>
          <motion.img
            key={cur.url}
            src={cur.url}
            alt=""
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1.09 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 0.7, ease: EASE_OUT }, scale: { duration: 2.6, ease: "linear" } }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </AnimatePresence>
      </div>
      <div className="flex flex-col items-center gap-2">
        <p className="text-[12px] font-medium text-zinc-400 tabular-nums">{cur.label}</p>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {photos.slice(0, 12).map((_, i) => (
            <span
              key={i}
              className={`h-1 rounded-full transition-all duration-300 ${i === idx % Math.min(12, photos.length) ? "w-4 bg-white" : "w-1 bg-white/25"}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

const PrintsSpread: React.FC<{ photos: PhotoStill[] }> = ({ photos }) => {
  const show = photos.slice(0, 6);
  if (!show.length) return null;
  return (
    <div className="w-full max-w-lg px-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
      {show.map((p, i) => (
        <motion.div
          key={p.url}
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.08 + i * 0.09, duration: 0.4, ease: EASE_OUT }}
          className="bg-[#F4F3EF] p-1.5 pb-2 rounded-[4px] shadow-[0_14px_32px_-14px_rgba(0,0,0,0.75)]"
        >
          <div className="relative aspect-square w-full overflow-hidden bg-zinc-200">
            <img src={p.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <p className="mt-1.5 text-[11px] font-medium text-zinc-700 text-center tabular-nums truncate">
            {p.label}
          </p>
        </motion.div>
      ))}
    </div>
  );
};

const RollingCredits: React.FC<{ lines: { role: string; name: string }[] }> = ({ lines }) => (
  <div
    className="relative w-full max-w-xs h-[52dvh] max-h-[380px] overflow-hidden"
    style={{
      maskImage: "linear-gradient(transparent, black 18%, black 82%, transparent)",
      WebkitMaskImage: "linear-gradient(transparent, black 18%, black 82%, transparent)",
    }}
  >
    <motion.div
      className="flex flex-col items-center gap-6 pt-10"
      animate={{ y: [90, -520] }}
      transition={{ duration: 6.2, ease: "linear" }}
    >
      {lines.map((l, i) => (
        <div key={i} className="text-center">
          <p className="text-[11px] font-medium text-zinc-500">{l.role}</p>
          <p className="mt-1 text-[18px] font-semibold tracking-[-0.015em] text-[#FAFAFA]">{l.name}</p>
        </div>
      ))}
    </motion.div>
  </div>
);

const FinaleFireworks: React.FC = () => {
  const ref = useRef<FireworksHandle>(null);
  useEffect(() => {
    const t1 = window.setTimeout(() => ref.current?.barrage(4), 350);
    const t2 = window.setTimeout(() => ref.current?.barrage(4), 2400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);
  return <FireworksCanvas ref={ref} paletteMode="warm" className="absolute inset-0 w-full h-full pointer-events-none" />;
};

interface Scene {
  id: string;
  duration: number;
  bg: string;
  content: React.ReactNode;
}

/* ─────────────────────────── Main Component ─────────────────────────── */

const YearMovie: React.FC<Props> = ({ data, userId, isDemo, onClose }) => {
  const reduceMotion = useReducedMotion();
  const now = new Date();
  const year = 2026; // Explicit 2026 year-in-review requested by user (Dec 31, 2026 → 2027)
  const nextYear = now.getFullYear() >= 2027 ? now.getFullYear() : year + 1;

  const [snap, setSnap] = useState<YearSnapshot>(() => ({
    year,
    totalMessages: data.totalMessages,
    avgPerDay: data.avgPerDay,
    nightOwlCount: data.nightOwlCount,
    loveCount: data.loveCount,
    lolCount: data.lolCount,
    missCount: data.missCount,
    mine: { name: "Kratagya", count: data.mine?.count ?? 0 },
    theirs: { name: "Anshika", count: data.theirs?.count ?? 0 },
    firstMessage: data.firstMessage
      ? { ...data.firstMessage, username: cleanPersonName(data.firstMessage.username, "Kratagya") }
      : null,
    monthly: normalizeMonthlyForYear(data.monthly, year),
    topWords: data.topWords,
    topEmoji: data.topEmoji,
    gamesPlayed: data.gamesPlayed,
    myWins: data.myWins,
    theirWins: data.theirWins,
    photos: [],
    daysTogether: data.daysTogether,
    longestStreak: data.longestStreak,
    isLiveYearData: false,
  }));
  const [fetchingYear, setFetchingYear] = useState<boolean>(!!userId && !isDemo);
  const [chapters, setChapters] = useState<JournalChapterHighlight[]>([]);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const fadeRef = useRef<number | null>(null);

  // Fetch 1–2 sweet memories AND 1–2 photos from EVERY month of 2026 (shared session cache!)
  useEffect(() => {
    if (!userId || isDemo) {
      setFetchingYear(false);
      return;
    }
    let cancelled = false;
    const baseMine = "Kratagya";
    const baseTheirs = "Anshika";

    fetchYearMemories(year, userId, baseMine, baseTheirs)
      .then((res) => {
        if (cancelled) return;
        if (res.totalMessages === 0 && res.allDistinctPhotos.length === 0) {
          setFetchingYear(false);
          return;
        }
        // Pick distinct photos spread cleanly across ALL months of 2026
        const crossMonthPhotos: PhotoStill[] = res.allDistinctPhotos
          .slice(0, 12)
          .map((p) => ({ url: p.url, label: p.monthLabel }));

        setSnap({
          year,
          totalMessages: res.totalMessages,
          avgPerDay: res.avgPerDay,
          nightOwlCount: res.nightOwlCount,
          loveCount: res.loveCount,
          lolCount: res.lolCount,
          missCount: res.missCount,
          mine: { name: baseMine, count: data.mine?.count ?? 0 },
          theirs: { name: baseTheirs, count: data.theirs?.count ?? 0 },
          firstMessage: res.firstMessage,
          monthly: res.monthlyCounts,
          topWords: res.topWords,
          topEmoji: res.topEmoji ?? data.topEmoji,
          gamesPlayed: res.gamesPlayed,
          myWins: res.myWins,
          theirWins: res.theirWins,
          photos: crossMonthPhotos,
          daysTogether: data.daysTogether,
          longestStreak: data.longestStreak,
          isLiveYearData: true,
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setFetchingYear(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, isDemo, year, data]);

  // Pull optional AI-written chapter titles & highlight quotes from journal_days
  useEffect(() => {
    if (!userId || isDemo) return;
    let cancelled = false;
    (supabase as any)
      .from("journal_days")
      .select("day, title, caption, mood, highlights")
      .gte("day", `${year}-01-01`)
      .lte("day", `${year}-12-31`)
      .not("title", "is", null)
      .order("day", { ascending: true })
      .then(({ data: rows }: { data: any[] | null }) => {
        if (cancelled || !Array.isArray(rows)) return;
        const valid = rows
          .filter((r) => typeof r?.title === "string" && r.title.trim().length > 0)
          .map((r): JournalChapterHighlight => {
            const monthIdx = Math.max(0, Math.min(11, Number(String(r.day).slice(5, 7)) - 1));
            const dayNum = Number(String(r.day).slice(8, 10)) || 1;
            const quote = Array.isArray(r.highlights) && typeof r.highlights[0] === "string"
              ? r.highlights[0].trim()
              : null;
            return {
              day: String(r.day),
              label: `${MONTHS_SHORT[monthIdx]} ${dayNum}`,
              title: String(r.title).trim(),
              caption: typeof r.caption === "string" && r.caption.trim() ? r.caption.trim() : null,
              mood: typeof r.mood === "string" && r.mood ? r.mood : null,
              quote: quote && quote.length > 0 ? quote : null,
            };
          });
        if (!valid.length) return;
        // Prefer chapters that carry a verbatim quote, spread evenly up to 4
        const rich = valid.filter((c) => !!c.quote);
        const pool = rich.length >= 2 ? rich : valid;
        const picked: JournalChapterHighlight[] = [];
        if (pool.length <= 4) {
          picked.push(...pool);
        } else {
          for (let i = 0; i < 4; i++) {
            const idx = Math.round((i * (pool.length - 1)) / 3);
            if (!picked.some((p) => p.day === pool[idx].day)) picked.push(pool[idx]);
          }
        }
        setChapters(picked);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, isDemo, year]);

  // Subtle calm star positions for the late-night scene
  const stars = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: ((i * 37) % 94) + 3,
        top: ((i * 53) % 72) + 6,
        size: i % 4 === 0 ? 2 : 1.5,
        opacity: 0.15 + ((i * 19) % 45) / 100,
      })),
    [],
  );

  const scenes: Scene[] = useMemo(() => {
    const list: Scene[] = [];

    list.push({
      id: "leader",
      duration: 2700,
      bg: "#08080A",
      content: <ApertureLeader />,
    });

    list.push({
      id: "title",
      duration: 3400,
      bg: "#0A0A0D",
      content: (
        <div className="px-6 text-center max-w-md">
          <motion.h2
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            className="text-[76px] sm:text-[96px] font-semibold leading-none tracking-[-0.04em] text-[#FAFAFA] tabular-nums"
          >
            {year}
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.35, duration: 0.45 }}
            className="mt-4 text-[17px] text-zinc-400 tracking-[-0.01em]"
          >
            {snap.mine.name} &amp; {snap.theirs.name}
          </motion.p>
        </div>
      ),
    });

    if (snap.firstMessage) {
      list.push({
        id: "first",
        duration: 4400,
        bg: "#0D0D11",
        content: (
          <div className="w-full max-w-sm px-6 text-left">
            <p className="text-[13px] text-zinc-500 mb-3 text-center">
              First message of {year} · {snap.firstMessage.date}
            </p>
            <motion.div
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              className="rounded-2xl bg-[#18181C] border border-white/10 px-5 py-4"
            >
              <p className="text-[12px] font-medium text-zinc-400">{snap.firstMessage.username}</p>
              <p className="mt-1.5 text-[18px] text-[#FAFAFA] leading-snug tracking-[-0.01em]">
                “{snap.firstMessage.content}”
              </p>
            </motion.div>
          </div>
        ),
      });
    }

    list.push({
      id: "volume",
      duration: 4200,
      bg: "#09090C",
      content: (
        <div className="text-center px-6">
          <p className="text-[14px] text-zinc-400">Messages sent in {year}</p>
          <CountUp
            value={snap.totalMessages}
            className="mt-2 block text-[68px] sm:text-[84px] font-semibold tracking-[-0.04em] text-[#FAFAFA] leading-none tabular-nums"
          />
          <p className="mt-4 text-[15px] text-zinc-400 tabular-nums">
            Around {snap.avgPerDay.toLocaleString()} every day
          </p>
        </div>
      ),
    });

    list.push({
      id: "months",
      duration: 4800,
      bg: "#0C0C10",
      content: <MonthBars monthly={snap.monthly} />,
    });

    if (snap.nightOwlCount > 0) {
      list.push({
        id: "night",
        duration: 4000,
        bg: "radial-gradient(ellipse at 50% 35%, #161824 0%, #08080C 72%)",
        content: (
          <div className="relative w-full max-w-md px-6 text-center py-12">
            <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
              {stars.map((s) => (
                <span
                  key={s.id}
                  className="absolute rounded-full bg-white"
                  style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, opacity: s.opacity }}
                />
              ))}
            </div>
            <div className="relative z-10 flex flex-col items-center">
              <div className="h-12 w-12 rounded-2xl bg-white/[0.06] flex items-center justify-center text-zinc-200 mb-5">
                <Moon size={22} strokeWidth={1.6} />
              </div>
              <CountUp
                value={snap.nightOwlCount}
                className="text-[60px] sm:text-[72px] font-semibold tracking-[-0.04em] text-[#FAFAFA] leading-none tabular-nums"
              />
              <p className="mt-3 text-[15px] text-zinc-400">messages between 2 AM and 4 AM</p>
            </div>
          </div>
        ),
      });
    }

    list.push({
      id: "moments",
      duration: 5400,
      bg: "#08080A",
      content: (
        <StillCrossfade
          photos={snap.photos}
          fallbackText={`${snap.daysTogether.toLocaleString()} days of quiet moments`}
        />
      ),
    });

    list.push({
      id: "feelings",
      duration: 4600,
      bg: "#0E0C0F",
      content: (
        <div className="w-full max-w-xs px-6 space-y-5">
          {[
            { icon: Heart, label: "“I love you”", value: snap.loveCount },
            { icon: Smile, label: "Laughs shared", value: snap.lolCount },
            { icon: MessageCircle, label: "“Miss you”", value: snap.missCount },
          ].map((row, i) => (
            <motion.div
              key={row.label}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.16, duration: 0.4, ease: EASE_OUT }}
              className="flex items-center justify-between border-b border-white/10 pb-4 last:border-b-0"
            >
              <div className="flex items-center gap-3 text-zinc-300">
                <row.icon size={18} strokeWidth={1.7} className="text-zinc-400" />
                <span className="text-[15px]">{row.label}</span>
              </div>
              <CountUp
                value={row.value}
                duration={1800}
                className="text-[28px] font-semibold tracking-[-0.03em] text-[#FAFAFA] tabular-nums"
              />
            </motion.div>
          ))}
        </div>
      ),
    });

    if (snap.photos.length >= 2) {
      list.push({
        id: "prints",
        duration: 4800,
        bg: "#0B0B0D",
        content: <PrintsSpread photos={snap.photos} />,
      });
    }

    if (chapters.length > 0) {
      list.push({
        id: "chapters",
        duration: 5600,
        bg: "#09090C",
        content: (
          <div className="w-full max-w-md px-6 text-left">
            <div className="flex items-center justify-center gap-2 text-[13px] text-zinc-400 mb-6">
              <BookOpen size={15} strokeWidth={1.7} />
              <span>Chapters from our journal</span>
            </div>
            <div className="space-y-3.5">
              {chapters.map((ch, i) => (
                <motion.div
                  key={ch.day}
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 + i * 0.14, duration: 0.42, ease: EASE_OUT }}
                  className="rounded-2xl border border-white/10 bg-[#141418] px-4 py-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-400">
                      {ch.label}
                    </span>
                    {ch.mood && (
                      <span className="text-[11px] capitalize text-zinc-500">{ch.mood}</span>
                    )}
                  </div>
                  <p className="mt-1 text-[16px] font-medium leading-snug text-[#FAFAFA]">
                    {ch.title}
                  </p>
                  {ch.quote && (
                    <p className="mt-1 text-[13px] leading-snug text-zinc-400 line-clamp-2">
                      “{ch.quote}”
                    </p>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        ),
      });
    }

    if (snap.topWords.length > 0) {
      const words = snap.topWords.slice(0, 28);
      const maxC = Math.max(1, words[0]?.count ?? 1);
      const minC = words[words.length - 1]?.count ?? 1;
      const spread = Math.max(1, maxC - minC);
      const tints = ["#FAFAFA", "#F5D08A", "#E9A6B8", "#D4D4D8", "#93C5FD", "#A1A1AA"];

      list.push({
        id: "words",
        duration: 5800,
        bg: "radial-gradient(ellipse at 50% 48%, #15141f 0%, #08080b 74%)",
        content: (
          <div className="w-full max-w-lg px-5 text-center">
            <p className="text-[13px] text-zinc-400 mb-6">
              The words of {year}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2 sm:gap-x-4 sm:gap-y-2.5 leading-tight">
              {words.map((w, i) => {
                const ratio = (w.count - minC) / spread;
                const fontSize = Math.round(14 + Math.pow(ratio, 0.72) * 28); // 14px -> 42px
                const color =
                  i === 0 ? "#FAFAFA"
                  : i === 1 ? tints[1]
                  : i === 2 ? tints[2]
                  : i < 8 ? tints[0]
                  : i % 5 === 0 ? tints[4]
                  : tints[3];
                const opacity = 0.42 + ratio * 0.58;
                return (
                  <motion.span
                    key={w.word}
                    initial={reduceMotion ? { opacity } : { opacity: 0, y: 12, scale: 0.92 }}
                    animate={
                      reduceMotion
                        ? { opacity }
                        : {
                            opacity,
                            y: [0, i % 2 === 0 ? -5 : 5, 0],
                            scale: 1,
                          }
                    }
                    transition={
                      reduceMotion
                        ? { duration: 0.2 }
                        : {
                            opacity: { delay: 0.04 * Math.min(i, 18), duration: 0.42, ease: EASE_OUT },
                            scale: { delay: 0.04 * Math.min(i, 18), duration: 0.45, ease: EASE_OUT },
                            y: {
                              delay: 0.5 + (i % 6) * 0.15,
                              duration: 3.2 + (i % 4) * 0.65,
                              repeat: Infinity,
                              ease: "easeInOut",
                            },
                          }
                    }
                    style={{
                      fontSize: `${fontSize}px`,
                      color,
                      fontWeight: ratio > 0.55 ? 600 : ratio > 0.25 ? 500 : 400,
                      letterSpacing: ratio > 0.5 ? "-0.03em" : "-0.01em",
                    }}
                    className="inline-block select-none"
                  >
                    {w.word}
                  </motion.span>
                );
              })}
            </div>
          </div>
        ),
      });
    }

    if (snap.gamesPlayed > 0) {
      list.push({
        id: "games",
        duration: 4200,
        bg: "#0C0C10",
        content: (
          <div className="px-6 text-center w-full max-w-sm">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.06] text-zinc-200 mb-5">
              <Trophy size={20} strokeWidth={1.7} />
            </div>
            <div className="flex items-center justify-center gap-10">
              <div>
                <p className="text-[52px] font-semibold leading-none tracking-[-0.04em] text-[#FAFAFA] tabular-nums">
                  {snap.myWins}
                </p>
                <p className="mt-2 text-[14px] text-zinc-400">{snap.mine.name}</p>
              </div>
              <span className="h-10 w-px bg-white/15" aria-hidden="true" />
              <div>
                <p className="text-[52px] font-semibold leading-none tracking-[-0.04em] text-[#FAFAFA] tabular-nums">
                  {snap.theirWins}
                </p>
                <p className="mt-2 text-[14px] text-zinc-400">{snap.theirs.name}</p>
              </div>
            </div>
            <p className="mt-6 text-[13px] text-zinc-500 tabular-nums">
              {snap.gamesPlayed} games played in {year}
            </p>
          </div>
        ),
      });
    }

    list.push({
      id: "streak",
      duration: 3800,
      bg: "#0B0A0C",
      content: (
        <div className="text-center px-6 flex flex-col items-center">
          <div className="h-12 w-12 rounded-2xl bg-white/[0.06] flex items-center justify-center text-zinc-200 mb-5">
            <Flame size={22} strokeWidth={1.6} />
          </div>
          <CountUp
            value={snap.longestStreak}
            className="text-[64px] sm:text-[76px] font-semibold tracking-[-0.04em] text-[#FAFAFA] leading-none tabular-nums"
          />
          <p className="mt-3 text-[15px] text-zinc-400">day longest streak</p>
          <p className="mt-5 text-[14px] text-zinc-500 tabular-nums">
            {snap.daysTogether.toLocaleString()} days together
          </p>
        </div>
      ),
    });

    list.push({
      id: "credits",
      duration: 6400,
      bg: "#060608",
      content: (
        <RollingCredits
          lines={[
            { role: "Starring", name: `${snap.mine.name} & ${snap.theirs.name}` },
            { role: "Year", name: String(year) },
            { role: "Script", name: `${snap.totalMessages.toLocaleString()} messages` },
            { role: "Late nights", name: `${snap.nightOwlCount.toLocaleString()} whispers` },
            { role: "Photographs", name: `${snap.photos.length > 0 ? snap.photos.length : data.photos} moments` },
            { role: "Next chapter", name: String(nextYear) },
          ]}
        />
      ),
    });

    list.push({
      id: "finale",
      duration: 6800,
      bg: "#070709",
      content: (
        <div className="relative w-full h-full flex flex-col items-center justify-center px-6 text-center">
          <FinaleFireworks />
          <motion.h2
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.35, duration: 0.55, ease: EASE_OUT }}
            className="relative z-10 text-[44px] sm:text-[62px] font-semibold tracking-[-0.035em] leading-[1.04] text-[#FAFAFA]"
          >
            See you in {nextYear}
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.5 }}
            className="relative z-10 mt-3 text-[16px] text-zinc-400"
          >
            {snap.mine.name} &amp; {snap.theirs.name}
          </motion.p>
        </div>
      ),
    });

    return list;
  }, [snap, chapters, year, nextYear, stars, data.photos, reduceMotion]);

  const total = useMemo(() => scenes.reduce((acc, s) => acc + s.duration, 0), [scenes]);
  const starts = useMemo(() => {
    const out: number[] = [];
    let acc = 0;
    for (const s of scenes) {
      out.push(acc);
      acc += s.duration;
    }
    return out;
  }, [scenes]);

  const sceneIdx = useMemo(() => {
    let idx = 0;
    scenes.forEach((_, i) => {
      if (elapsed >= starts[i]) idx = i;
    });
    return idx;
  }, [elapsed, scenes, starts]);

  const ended = started && elapsed >= total;

  // 5-song soundtrack mapped smoothly across the 2026 trailer
  const trailerTrack: FilmTrackKey | null = useMemo(() => {
    if (!started || !playing || ended || total <= 0) return null;
    const p = elapsed / total;
    if (p < 0.22) return "alfaaz";
    if (p < 0.44) return "mashup";
    if (p < 0.64) return "tu_chahiye";
    if (p < 0.82) return "jhumka";
    return "waada";
  }, [started, playing, ended, elapsed, total]);

  useEffect(() => {
    const targets: Record<FilmTrackKey, number> = {
      alfaaz: 0, mashup: 0, tu_chahiye: 0, jhumka: 0, waada: 0,
    };
    if (trailerTrack && !muted) targets[trailerTrack] = 0.62;
    if (trailerTrack && !muted) {
      const el = getFilmAudio(trailerTrack);
      if (el && el.paused) el.play().catch(() => {});
    }
    if (fadeRef.current) window.clearInterval(fadeRef.current);
    fadeRef.current = window.setInterval(() => {
      let moving = false;
      FILM_TRACK_KEYS.forEach((k) => {
        const el = getFilmAudio(k);
        if (!el) return;
        const goal = targets[k];
        const diff = goal - el.volume;
        if (Math.abs(diff) > 0.025) {
          el.volume = Math.max(0, Math.min(1, el.volume + diff * 0.18));
          moving = true;
        } else {
          el.volume = goal;
          if (goal === 0 && !el.paused) el.pause();
        }
      });
      if (!moving && fadeRef.current) {
        window.clearInterval(fadeRef.current);
        fadeRef.current = null;
      }
    }, 65);
  }, [trailerTrack, muted]);

  useEffect(() => {
    return () => {
      if (fadeRef.current) window.clearInterval(fadeRef.current);
      pauseAllFilmAudio();
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setElapsed((e) => {
        const next = Math.min(total, e + 100);
        if (next >= total) setPlaying(false);
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, total]);

  const seekToScene = useCallback(
    (i: number) => {
      setElapsed(starts[Math.max(0, Math.min(i, scenes.length - 1))]);
    },
    [starts, scenes.length],
  );

  const replay = useCallback(() => {
    primeFilmAudio("alfaaz");
    setElapsed(0);
    setPlaying(true);
  }, []);

  const handleClose = useCallback(() => {
    pauseAllFilmAudio();
    onClose();
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
      else if (e.key === " ") {
        e.preventDefault();
        if (started && !ended) setPlaying((p) => !p);
      } else if (e.key === "ArrowRight" && started) {
        seekToScene(sceneIdx + 1);
      } else if (e.key === "ArrowLeft" && started) {
        seekToScene(sceneIdx - 1);
      } else if (e.key === "m" || e.key === "M") {
        setMuted((m) => !m);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, ended, sceneIdx, seekToScene, handleClose]);

  const seekByBar = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    setElapsed(ratio * total);
  };

  const scene = scenes[sceneIdx];
  const progressPct = total > 0 ? (elapsed / total) * 100 : 0;
  const coverPhoto = snap.photos[0]?.url;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="fixed inset-0 z-[120] bg-[#08080A] text-[#FAFAFA] select-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`${year} Trailer`}
    >
      {/* Top minimal chrome — safe-area aware, 40px touch targets */}
      <div
        className="absolute inset-x-0 top-0 z-[45] flex items-center justify-between px-4 sm:px-6"
        style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 14px)" }}
      >
        <span className="text-[13px] font-medium text-zinc-400 tabular-nums">
          {started ? `${year}` : ""}
        </span>
        <div className="flex items-center gap-2">
          {started && (
            <button
              type="button"
              onClick={() => {
                if (muted) primeFilmAudio(trailerTrack ?? "alfaaz");
                setMuted((m) => !m);
              }}
              aria-label={muted ? "Unmute" : "Mute"}
              className="h-10 w-10 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white touch-manipulation active:scale-95 transition-transform duration-150"
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close trailer"
            className="h-10 w-10 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white touch-manipulation active:scale-95 transition-transform duration-150"
          >
            <X size={17} />
          </button>
        </div>
      </div>

      {!started ? (
        /* ── Minimal A24-style Mobile-First Poster ── */
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE_OUT }}
            className="w-full max-w-xs flex flex-col items-center"
          >
            {coverPhoto && (
              <div className="w-28 h-28 rounded-2xl overflow-hidden bg-zinc-900 mb-7 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.85)]">
                <img src={coverPhoto} alt="" className="w-full h-full object-cover" />
              </div>
            )}
            <h2 className="text-[64px] sm:text-[76px] font-semibold leading-none tracking-[-0.04em] text-[#FAFAFA] tabular-nums">
              {year}
            </h2>
            <p className="mt-3 text-[16px] text-zinc-400">
              {snap.mine.name} &amp; {snap.theirs.name}
            </p>
            <button
              type="button"
              onClick={() => {
                primeFilmAudio("alfaaz");
                setStarted(true);
                setPlaying(true);
                setElapsed(0);
              }}
              className="mt-9 w-full sm:w-auto sm:min-w-[216px] h-13 py-3.5 px-8 rounded-full bg-[#FAFAFA] text-[#09090B] text-[15px] font-semibold inline-flex items-center justify-center gap-2 touch-manipulation active:scale-[0.97] transition-transform duration-150"
            >
              <Play size={15} className="fill-current" />
              Watch trailer
            </button>
            <p className="mt-5 text-[12px] text-zinc-500 tabular-nums">
              {fetchingYear ? `Loading ${year}…` : `${fmt(total)} · ${snap.totalMessages.toLocaleString()} messages`}
            </p>
          </motion.div>
        </div>
      ) : (
        /* ── Clean Full-Screen Screening ── */
        <div className="absolute inset-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={scene.id}
              className="absolute inset-0 flex items-center justify-center"
              style={{ background: scene.bg }}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
            >
              {scene.content}
            </motion.div>
          </AnimatePresence>

          {/* Tap zones (prev / play-pause / next) */}
          {!ended && (
            <div className="absolute inset-0 z-[27] flex">
              <button type="button" aria-label="Previous scene" className="w-1/4 h-full touch-manipulation" onClick={() => seekToScene(sceneIdx - 1)} />
              <button type="button" aria-label={playing ? "Pause" : "Play"} className="w-2/4 h-full touch-manipulation" onClick={() => setPlaying((p) => !p)} />
              <button type="button" aria-label="Next scene" className="w-1/4 h-full touch-manipulation" onClick={() => seekToScene(sceneIdx + 1)} />
            </div>
          )}

          {!playing && !ended && (
            <div className="absolute inset-0 z-[28] flex items-center justify-center pointer-events-none">
              <div className="h-16 w-16 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center">
                <Play size={26} className="text-white fill-white ml-1" />
              </div>
            </div>
          )}

          {/* Clean end actions */}
          {ended && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.35, ease: EASE_OUT }}
              className="absolute inset-x-0 bottom-[14%] z-[35] flex items-center justify-center gap-3 px-6"
            >
              <button
                type="button"
                onClick={replay}
                className="h-12 px-5 rounded-full bg-white/12 text-white text-[14px] font-medium inline-flex items-center gap-2 touch-manipulation active:scale-95 transition-transform"
              >
                <RotateCcw size={15} /> Replay
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="h-12 px-6 rounded-full bg-[#FAFAFA] text-[#09090B] text-[14px] font-semibold touch-manipulation active:scale-95 transition-transform"
              >
                Done
              </button>
            </motion.div>
          )}

          {/* Bottom scrubber & time — safe-area aware */}
          <div
            className="absolute inset-x-0 bottom-0 z-[32] px-4 sm:px-6"
            style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 18px)" }}
          >
            <div
              className="h-6 flex items-center cursor-pointer touch-manipulation"
              onClick={seekByBar}
              role="slider"
              aria-label="Seek trailer"
            >
              <div className="h-[2px] w-full rounded-full bg-white/20 overflow-hidden">
                <div className="h-full bg-[#FAFAFA]" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
            <div className="flex items-center justify-between text-[12px] text-zinc-400 tabular-nums mt-0.5">
              <span>
                {fmt(elapsed)} <span className="text-zinc-600">/ {fmt(total)}</span>
              </span>
              <button
                type="button"
                onClick={() => (ended ? replay() : setPlaying((p) => !p))}
                aria-label={ended ? "Replay" : playing ? "Pause" : "Play"}
                className="h-9 w-9 rounded-full bg-white/10 flex items-center justify-center text-white touch-manipulation active:scale-95 transition-transform"
              >
                {ended ? <RotateCcw size={14} /> : playing ? <Pause size={14} /> : <Play size={14} className="fill-current ml-0.5" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default YearMovie;
