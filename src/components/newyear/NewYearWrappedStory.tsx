import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Sparkles, Gift, Rocket } from "lucide-react";
import type { WrappedData } from "@/hooks/useWrappedData";
import { CountUp, FloatingHearts, Reveal } from "@/components/wrapped/wrappedAnim";
import { deriveTitles, funConversions } from "@/lib/newYear";

interface Props {
  data: WrappedData;
  onClose: () => void;
  /** Jump to the fireworks hero (finale button). */
  onCelebrate?: () => void;
  /** Jump to the time-capsule section (finale button). */
  onCapsule?: () => void;
  isDemo?: boolean;
}

const AUTO_MS = 6500;

const G = {
  intro: "linear-gradient(160deg,#020617 0%,#1e1b4b 45%,#831843 100%)",
  total: "linear-gradient(160deg,#0f172a 0%,#312e81 60%,#7c3aed 100%)",
  versus: "linear-gradient(160deg,#7c2d12 0%,#be123c 55%,#881337 100%)",
  monthly: "linear-gradient(160deg,#082f49 0%,#0c4a6e 55%,#155e75 100%)",
  emoji: "linear-gradient(160deg,#92400e 0%,#b45309 55%,#f59e0b 100%)",
  love: "linear-gradient(160deg,#831843 0%,#be123c 50%,#fb7185 100%)",
  night: "linear-gradient(180deg,#020617 0%,#172554 65%,#1e3a8a 100%)",
  words: "linear-gradient(160deg,#064e3b 0%,#065f46 55%,#047857 100%)",
  busy: "linear-gradient(160deg,#713f12 0%,#b45309 55%,#dc2626 100%)",
  first: "linear-gradient(160deg,#1e293b 0%,#334155 60%,#475569 100%)",
  titles: "linear-gradient(160deg,#451a03 0%,#92400e 50%,#78350f 100%)",
  streak: "linear-gradient(160deg,#7c2d12 0%,#ea580c 60%,#f97316 100%)",
  finale: "linear-gradient(160deg,#020617 0%,#4c1d95 45%,#be185d 100%)",
};

const Frame: React.FC<{ gradient: string; emoji?: string; children: React.ReactNode }> = ({ gradient, emoji, children }) => (
  <div className="absolute inset-0 flex flex-col items-center justify-center px-7 text-center overflow-hidden" style={{ background: gradient }}>
    {emoji && <FloatingHearts emoji={emoji} count={14} />}
    <div className="relative z-10 w-full max-w-sm flex flex-col items-center max-h-full overflow-y-auto py-10 scrollbar-none">{children}</div>
  </div>
);

const Kicker: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-white/70 text-[11px] font-bold tracking-[0.25em] uppercase">{children}</p>
);

function normalizeMonthly(monthly: { month: string; count: number }[]) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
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

const NewYearWrappedStory: React.FC<Props> = ({ data, onClose, onCelebrate, onCapsule, isDemo }) => {
  const year = new Date().getFullYear();
  const nextYear = year + 1;
  const monthly = useMemo(() => normalizeMonthly(data.monthly), [data.monthly]);
  const peakMonth = useMemo(() => {
    let best = { label: "—", count: -1, idx: -1 };
    monthly.forEach((m, i) => {
      if (m.count > best.count) best = { label: m.label, count: m.count, idx: i };
    });
    return best;
  }, [monthly]);
  const titles = useMemo(
    () => deriveTitles({
      mine: data.mine, theirs: data.theirs, nightOwlCount: data.nightOwlCount,
      totalMessages: data.totalMessages, topEmoji: data.topEmoji,
      myWins: data.myWins, theirWins: data.theirWins,
    }),
    [data]
  );
  const fun = funConversions(data.totalMessages, data.longestMessage?.length ?? null);
  const lovePct = data.totalMessages > 0 ? Math.max(1, Math.round((data.loveCount / data.totalMessages) * 100)) : 0;

  const cards = useMemo(() => {
    const list: React.ReactNode[] = [];

    /* 1 — Intro */
    list.push(
      <Frame gradient={G.intro} emoji="✨">
        <Reveal delay={0.1}><Sparkles className="text-amber-300 mb-3" size={28} /></Reveal>
        <Reveal delay={0.25}><p className="text-white/80 text-sm font-semibold tracking-widest uppercase">✦ {year} Wrapped ✦ New Year Edition</p></Reveal>
        <Reveal delay={0.5}>
          <motion.h1 className="text-6xl font-black text-white mt-3 leading-none" animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2.4, repeat: Infinity }}>
            Our {year}
          </motion.h1>
        </Reveal>
        <Reveal delay={0.9}><p className="text-white/75 mt-5 leading-relaxed">Twelve months of us,<br />wrapped in one little story 💞</p></Reveal>
        {isDemo && <Reveal delay={1.1}><p className="text-[11px] text-amber-200/80 mt-4 bg-white/10 rounded-full px-3 py-1">Demo preview — sign in to see your real story</p></Reveal>}
        <Reveal delay={1.3}><p className="text-white/45 text-xs mt-8 animate-pulse">tap to begin →</p></Reveal>
      </Frame>
    );

    /* 2 — The Big Number */
    if (data.totalMessages > 0) list.push(
      <Frame gradient={G.total} emoji="💬">
        <Reveal delay={0.15}><Kicker>The big number</Kicker></Reveal>
        <Reveal delay={0.4}><CountUp value={data.totalMessages} className="text-7xl font-black text-white my-4 tabular-nums block" /></Reveal>
        <Reveal delay={0.7}><p className="text-white/85 text-xl font-semibold">messages this year 💌</p></Reveal>
        <Reveal delay={1}>
          <div className="grid grid-cols-2 gap-3 mt-8 w-full">
            <div className="rounded-2xl bg-white/10 backdrop-blur px-4 py-3">
              <p className="text-2xl font-black text-white">{data.avgPerDay.toLocaleString()}</p>
              <p className="text-white/60 text-[11px] mt-0.5">every single day</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur px-4 py-3">
              <p className="text-2xl font-black text-white">≈{fun.perHourAwake}</p>
              <p className="text-white/60 text-[11px] mt-0.5">per waking hour</p>
            </div>
          </div>
        </Reveal>
        <Reveal delay={1.3}><p className="text-white/55 text-sm mt-6">That's a love language all by itself.</p></Reveal>
      </Frame>
    );

    /* 3 — Versus (NEW) */
    if (data.mine && data.theirs) {
      const total = Math.max(1, data.mine.count + data.theirs.count);
      const minePct = Math.round((data.mine.count / total) * 100);
      const longer = data.mine.avgLength >= data.theirs.avgLength ? data.mine : data.theirs;
      const shorter = longer === data.mine ? data.theirs : data.mine;
      list.push(
        <Frame gradient={G.versus} emoji="⚔️">
          <Reveal delay={0.15}><Kicker>Head to head</Kicker></Reveal>
          <Reveal delay={0.35}><h2 className="text-3xl font-black text-white mt-2">Who talked more?</h2></Reveal>
          <Reveal delay={0.6}>
            <div className="w-full mt-7">
              <div className="flex justify-between text-sm font-bold text-white"><span>{data.mine.name}</span><span>{data.theirs.name}</span></div>
              <div className="flex h-4 rounded-full overflow-hidden mt-2 bg-white/15">
                <motion.div className="bg-gradient-to-r from-amber-300 to-orange-400" initial={{ width: "50%" }} animate={{ width: `${minePct}%` }} transition={{ delay: 0.8, duration: 1.2, ease: "easeOut" }} />
                <div className="flex-1 bg-gradient-to-r from-sky-300 to-blue-500" />
              </div>
              <div className="flex justify-between text-white/70 text-xs mt-1.5"><span>{minePct}% · {data.mine.count.toLocaleString()}</span><span>{100 - minePct}% · {data.theirs.count.toLocaleString()}</span></div>
            </div>
          </Reveal>
          <Reveal delay={1.4}>
            <div className="rounded-2xl bg-white/10 backdrop-blur px-5 py-4 mt-7 w-full">
              <p className="text-white/80 text-sm">📚 Novel Writer: <span className="font-black text-white">{longer.name}</span></p>
              <p className="text-white/55 text-xs mt-1">{shorter.name} still wins “Short & Sweet” ✂️</p>
            </div>
          </Reveal>
        </Frame>
      );
    }

    /* 4 — Monthly Journey (NEW) */
    if (monthly.some((m) => m.count > 0)) {
      const max = Math.max(...monthly.map((m) => m.count), 1);
      list.push(
        <Frame gradient={G.monthly} emoji="🌙">
          <Reveal delay={0.15}><Kicker>Your year in 12 moons</Kicker></Reveal>
          <Reveal delay={0.4}><h2 className="text-2xl font-black text-white mt-2">The Monthly Journey</h2></Reveal>
          <Reveal delay={0.6}>
            <div className="flex items-end gap-[5px] h-36 mt-8 w-full px-1">
              {monthly.map((m, i) => (
                <div key={m.label} className="flex-1 flex flex-col items-center justify-end h-full">
                  <motion.div
                    className={`w-full rounded-t-md ${i === peakMonth.idx ? "bg-gradient-to-t from-amber-500 to-yellow-300 shadow-[0_0_14px_rgba(251,191,36,0.7)]" : "bg-white/35"}`}
                    initial={{ height: "4%" }}
                    animate={{ height: `${Math.max(4, (m.count / max) * 100)}%` }}
                    transition={{ delay: 0.7 + i * 0.07, type: "spring", stiffness: 90, damping: 16 }}
                  />
                  <span className={`text-[8px] mt-1.5 ${i === peakMonth.idx ? "text-amber-300 font-bold" : "text-white/45"}`}>{m.label[0]}</span>
                </div>
              ))}
            </div>
          </Reveal>
          <Reveal delay={1.6}>
            <p className="text-white/80 text-sm mt-6">Your love peaked in <span className="font-black text-amber-300">{peakMonth.label} 🔥</span><br /><span className="text-white/55 text-xs">{peakMonth.count.toLocaleString()} messages — what a month.</span></p>
          </Reveal>
        </Frame>
      );
    }

    /* 5 — Emoji Podium (NEW ranking) */
    if (data.topEmojis.length > 0) list.push(
      <Frame gradient={G.emoji} emoji={data.topEmoji ?? "😊"}>
        <Reveal delay={0.15}><Kicker>Signature emojis</Kicker></Reveal>
        <Reveal delay={0.4}>
          <motion.div className="text-[6.5rem] leading-none my-3" initial={{ scale: 0, rotate: -160 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.4, type: "spring", stiffness: 180, damping: 12 }}>
            {data.topEmojis[0][0]}
          </motion.div>
        </Reveal>
        <Reveal delay={0.9}>
          <div className="w-full space-y-2 mt-2">
            {data.topEmojis.slice(0, 5).map(([e, c], i) => (
              <motion.div key={e} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1 + i * 0.15 }} className="flex items-center gap-3 rounded-xl bg-black/20 px-4 py-2">
                <span className="text-xs font-black text-amber-200 w-5">{["🥇", "🥈", "🥉", "4", "5"][i]}</span>
                <span className="text-2xl">{e}</span>
                <span className="text-white/70 text-xs ml-auto">{c.toLocaleString()} times</span>
              </motion.div>
            ))}
          </div>
        </Reveal>
      </Frame>
    );

    /* 6 — Love Language (NEW percentages) */
    if (data.loveCount > 0 || data.lolCount > 0 || data.missCount > 0) list.push(
      <Frame gradient={G.love} emoji="❤️">
        <Reveal delay={0.15}><Kicker>Love language</Kicker></Reveal>
        <Reveal delay={0.4}>
          <motion.div animate={{ scale: [1, 1.18, 1] }} transition={{ duration: 1.2, repeat: Infinity }} className="text-7xl my-3">❤️</motion.div>
        </Reveal>
        <Reveal delay={0.6}>
          <div className="w-full space-y-3 mt-2">
            {[
              { label: `"I love you"`, value: data.loveCount, color: "from-rose-300 to-pink-400" },
              { label: `😂 laughs`, value: data.lolCount, color: "from-amber-300 to-orange-400" },
              { label: `🫂 "miss you"`, value: data.missCount, color: "from-sky-300 to-blue-400" },
            ].map((r, i) => {
              const maxV = Math.max(data.loveCount, data.lolCount, data.missCount, 1);
              return (
                <div key={r.label} className="text-left">
                  <div className="flex justify-between text-sm text-white/85"><span>{r.label}</span><span className="font-black">{r.value.toLocaleString()}</span></div>
                  <div className="h-2.5 rounded-full bg-white/15 mt-1 overflow-hidden">
                    <motion.div className={`h-full rounded-full bg-gradient-to-r ${r.color}`} initial={{ width: 0 }} animate={{ width: `${(r.value / maxV) * 100}%` }} transition={{ delay: 0.9 + i * 0.2, duration: 1 }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
        <Reveal delay={1.6}><p className="text-white/60 text-sm mt-6">1 in every {lovePct > 0 ? Math.max(1, Math.round(100 / lovePct)) : "—"} messages was an “I love you” 🥹</p></Reveal>
      </Frame>
    );

    /* 7 — Night Owl */
    if (data.nightOwlCount > 0) list.push(
      <Frame gradient={G.night} emoji="⭐">
        <Reveal delay={0.15}><motion.div className="text-7xl mb-3" animate={{ rotate: [0, -8, 8, 0], y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity }}>🦉</motion.div></Reveal>
        <Reveal delay={0.45}><p className="text-white/80 text-lg">Late-night whispers</p></Reveal>
        <Reveal delay={0.7}><CountUp value={data.nightOwlCount} className="text-6xl font-black text-white my-3 tabular-nums block" /></Reveal>
        <Reveal delay={1}><p className="text-white/70">messages between 2–4 AM 🌙</p></Reveal>
        <Reveal delay={1.3}><p className="text-white/50 text-sm mt-6 italic">“The world slept. We talked.”</p></Reveal>
      </Frame>
    );

    /* 8 — Word Cloud */
    if (data.topWords.length > 0) {
      const max = data.topWords[0]?.count ?? 1;
      list.push(
        <Frame gradient={G.words} emoji="💭">
          <Reveal delay={0.1}><p className="text-white/85 text-lg mb-6">The words of your year 📝</p></Reveal>
          <div className="flex flex-wrap gap-2 justify-center items-center">
            {data.topWords.slice(0, 16).map((w, i) => (
              <motion.span key={w.word} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 0.55 + (w.count / max) * 0.45, scale: 1 }} transition={{ delay: 0.3 + i * 0.06, type: "spring", stiffness: 200 }} className="font-black text-white leading-none" style={{ fontSize: `${Math.max(14, (0.7 + (w.count / max) * 1.1) * 22)}px` }}>
                {w.word}
              </motion.span>
            ))}
          </div>
          <Reveal delay={1.4}><p className="text-white/60 text-sm mt-8">“<span className="font-bold text-white">{data.topWords[0].word}</span>” — said {data.topWords[0].count.toLocaleString()} times</p></Reveal>
        </Frame>
      );
    }

    /* 9 — Busiest Day */
    if (data.busiestDay) list.push(
      <Frame gradient={G.busy} emoji="🔥">
        <Reveal delay={0.15}><Kicker>Most talkative day</Kicker></Reveal>
        <Reveal delay={0.45}><motion.p className="text-5xl font-black text-white my-5" initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ delay: 0.45, type: "spring", stiffness: 120 }}>{data.busiestDay.date}</motion.p></Reveal>
        <Reveal delay={0.8}>
          <div className="rounded-2xl px-6 py-4 bg-white/10 backdrop-blur">
            <CountUp value={data.busiestDay.count} className="text-4xl font-black text-white tabular-nums" />
            <p className="text-white/70 text-sm mt-1">messages in ONE day 😮</p>
          </div>
        </Reveal>
        <Reveal delay={1.1}><p className="text-white/55 text-sm mt-6">Somebody had a LOT to say…</p></Reveal>
      </Frame>
    );

    /* 10 — First Message (chat bubble) */
    if (data.firstMessage) list.push(
      <Frame gradient={G.first} emoji="💌">
        <Reveal delay={0.15}><Kicker>Where it sparkled</Kicker></Reveal>
        <Reveal delay={0.4}><p className="text-white/60 text-xs mt-2">{data.firstMessage.date}</p></Reveal>
        <Reveal delay={0.7}>
          <div className="mt-6 w-full max-w-[290px] text-left">
            <motion.div initial={{ opacity: 0, y: 14, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.8, type: "spring", stiffness: 180 }} className="rounded-2xl rounded-bl-md bg-white/95 px-4 py-3 shadow-xl">
              <p className="text-[11px] font-bold text-rose-500">{data.firstMessage.username}</p>
              <p className="text-slate-800 text-[15px] leading-snug mt-1 break-words">“{data.firstMessage.content}”</p>
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ delay: 1.6, duration: 1.4, repeat: Infinity }} className="mt-4 inline-flex gap-1 rounded-full bg-white/15 px-3 py-2">
              <span className="h-1.5 w-1.5 rounded-full bg-white" /><span className="h-1.5 w-1.5 rounded-full bg-white" /><span className="h-1.5 w-1.5 rounded-full bg-white" />
            </motion.div>
          </div>
        </Reveal>
        <Reveal delay={1.8}><p className="text-white/60 text-sm mt-7">And look — you're still talking. ✨</p></Reveal>
      </Frame>
    );

    /* 11 — Awards / Titles (NEW) */
    if (titles.length > 0) list.push(
      <Frame gradient={G.titles} emoji="🏆">
        <Reveal delay={0.15}><Kicker>The {year} awards</Kicker></Reveal>
        <Reveal delay={0.35}><h2 className="text-3xl font-black text-white mt-2 mb-5">Superlatives 💫</h2></Reveal>
        <div className="w-full space-y-2.5">
          {titles.slice(0, 4).map((t, i) => (
            <motion.div key={t.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.22, type: "spring", stiffness: 160 }} className="flex items-center gap-3 rounded-2xl bg-white/10 backdrop-blur px-4 py-3 text-left">
              <span className="text-3xl">{t.emoji}</span>
              <div className="min-w-0">
                <p className="text-white font-black text-sm">{t.title} · <span className="text-amber-300">{t.holder}</span></p>
                <p className="text-white/60 text-xs truncate">{t.detail}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </Frame>
    );

    /* 12 — Streak + longest message */
    list.push(
      <Frame gradient={G.streak} emoji="🔥">
        <Reveal delay={0.15}><motion.div className="text-7xl mb-2" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 1.4, repeat: Infinity }}>🔥</motion.div></Reveal>
        <Reveal delay={0.4}><CountUp value={data.longestStreak} className="text-6xl font-black text-white tabular-nums block" /></Reveal>
        <Reveal delay={0.7}><p className="text-white/80">day longest streak</p></Reveal>
        <div className="grid grid-cols-2 gap-3 mt-7 w-full">
          <Reveal delay={1}><div className="rounded-2xl bg-white/10 px-4 py-3"><p className="text-2xl font-black text-white">{data.daysTogether.toLocaleString()}</p><p className="text-white/60 text-[11px]">days together 💞</p></div></Reveal>
          <Reveal delay={1.15}><div className="rounded-2xl bg-white/10 px-4 py-3"><p className="text-2xl font-black text-white">{data.longestMessage?.length?.toLocaleString() ?? "—"}</p><p className="text-white/60 text-[11px]">longest message chars{fun.novelPages > 0 ? ` ≈ ${fun.novelPages} page${fun.novelPages > 1 ? "s" : ""} 📚` : ""}</p></div></Reveal>
        </div>
        {data.gamesPlayed > 0 && <Reveal delay={1.4}><p className="text-white/60 text-sm mt-6">🎮 {data.gamesPlayed} games played · you {data.myWins} — {data.theirWins} them</p></Reveal>}
      </Frame>
    );

    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, monthly, peakMonth, titles, fun, lovePct, year]);

  const total = cards.length + 1; // + finale
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const go = useCallback((next: number) => {
    if (next < 0) return;
    if (next >= total) { onClose(); return; }
    setIndex(next);
  }, [total, onClose]);

  const replay = useCallback(() => setIndex(0), []);
  const isFinale = index === total - 1;

  useEffect(() => {
    if (paused || isFinale) return;
    timerRef.current = setTimeout(() => setIndex((i) => Math.min(i + 1, total - 1)), AUTO_MS);
    return () => clearTimeout(timerRef.current);
  }, [index, paused, isFinale, total]);

  const finale = (
    <Frame gradient={G.finale} emoji="🎆">
      <Reveal delay={0.15}><p className="text-amber-300 text-xs font-bold tracking-[0.3em] uppercase">✦ {nextYear} begins ✦</p></Reveal>
      <Reveal delay={0.35}>
        <motion.h2 className="text-[2.6rem] leading-tight font-black text-white mt-3" animate={{ scale: [1, 1.04, 1] }} transition={{ duration: 2.2, repeat: Infinity }}>
          Here's to {nextYear}<br />with you 💞
        </motion.h2>
      </Reveal>
      <Reveal delay={0.8}>
        <div className="grid grid-cols-3 gap-2 mt-6 w-full text-center">
          <div className="rounded-xl bg-white/10 px-2 py-3"><p className="font-black text-white">{data.totalMessages.toLocaleString()}</p><p className="text-white/55 text-[10px]">messages</p></div>
          <div className="rounded-xl bg-white/10 px-2 py-3"><p className="font-black text-white">{data.daysTogether.toLocaleString()}</p><p className="text-white/55 text-[10px]">days together</p></div>
          <div className="rounded-xl bg-white/10 px-2 py-3"><p className="font-black text-white text-xl leading-6">{data.topEmoji ?? "💞"}</p><p className="text-white/55 text-[10px]">our emoji</p></div>
        </div>
      </Reveal>
      <Reveal delay={1.1}><p className="text-white/70 text-sm mt-6 italic">May {nextYear} be even louder, softer,<br />and more us. ✨</p></Reveal>
      <Reveal delay={1.4}>
        <div className="flex flex-wrap justify-center gap-2.5 mt-7">
          <button onClick={() => { onClose(); onCelebrate?.(); }} className="px-4 h-11 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 text-white font-bold text-sm flex items-center gap-1.5 shadow-lg shadow-rose-900/40 active:scale-95 transition">
            <Rocket size={16} /> Midnight Fireworks
          </button>
          <button onClick={() => { onClose(); onCapsule?.(); }} className="px-4 h-11 rounded-2xl bg-white/15 text-white font-bold text-sm flex items-center gap-1.5 active:scale-95 transition">
            <Gift size={16} /> Seal a Letter
          </button>
          <button onClick={replay} className="px-4 h-11 rounded-2xl bg-white/10 text-white/85 font-semibold text-sm active:scale-95 transition">↺ Replay</button>
        </div>
      </Reveal>
    </Frame>
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[120] bg-black select-none">
      <div className="absolute top-0 left-0 right-0 z-30 flex gap-1 px-3 pt-3">
        {Array.from({ length: total }).map((_, i) => (
          <div key={i} className="flex-1 h-[3px] rounded-full bg-white/25 overflow-hidden">
            <motion.div
              className="h-full bg-white rounded-full"
              initial={false}
              animate={{ width: i < index ? "100%" : i === index ? "100%" : "0%" }}
              transition={i === index && !paused && !isFinale ? { duration: AUTO_MS / 1000, ease: "linear" } : { duration: 0.2 }}
            />
          </div>
        ))}
      </div>
      <button onClick={onClose} aria-label="Close Wrapped" className="absolute top-6 right-3 z-40 h-9 w-9 rounded-full bg-black/30 backdrop-blur flex items-center justify-center">
        <X className="h-4 w-4 text-white" />
      </button>
      <div className="absolute inset-0">
        <AnimatePresence mode="wait">
          <motion.div key={index} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.4 }} className="absolute inset-0" drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={0.4} onDragEnd={(_, info) => { if (info.offset.y > 120) onClose(); }}>
            {isFinale ? finale : cards[index]}
          </motion.div>
        </AnimatePresence>
      </div>
      {!isFinale && (
        <div className="absolute inset-0 z-20 flex">
          <button aria-label="Previous" className="w-1/3 h-full" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onClick={() => go(index - 1)} />
          <button aria-label="Pause" className="w-1/3 h-full" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} />
          <button aria-label="Next" className="w-1/3 h-full" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onClick={() => go(index + 1)} />
        </div>
      )}
    </motion.div>
  );
};

export default NewYearWrappedStory;
