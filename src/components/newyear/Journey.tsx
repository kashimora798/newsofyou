import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Heart,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Bookmark,
} from "lucide-react";
import type { WrappedData } from "@/hooks/useWrappedData";
import FireworksCanvas, { type FireworksHandle } from "./FireworksCanvas";
import { ROOM_CUTS, TRACKS, useMashup, type RoomId } from "./useMashup";
import {
  cleanPersonName,
  fetchYearMemories,
  type YearMemoriesBundle,
} from "./fetchYearMemories";
import "./journey.css";

const ROOMS: RoomId[] = ["welcome", "wall", "cinema", "polaroid", "diary", "wish"];

const ROOM_META: Record<RoomId, { label: string }> = {
  welcome: { label: "Start" },
  wall: { label: "Gallery" },
  cinema: { label: "Cinema" },
  polaroid: { label: "Prints" },
  diary: { label: "Notes" },
  wish: { label: "Letter" },
};

interface Shot {
  id: string;
  url?: string;
  date: string;
  title?: string;
  whisper: string;
  grad?: string;
}

interface BestMessage {
  id: string;
  text: string;
  sender: string;
  date: string;
  tag: "Heartfelt" | "Late night" | "Saved note" | "Compliment";
}

const CARD_GRADS = [
  "linear-gradient(155deg, #272245 0%, #121022 100%)",
  "linear-gradient(155deg, #3b1e28 0%, #170c11 100%)",
  "linear-gradient(155deg, #1b3440 0%, #0e1920 100%)",
  "linear-gradient(155deg, #1b3a30 0%, #0c1b16 100%)",
  "linear-gradient(155deg, #3b2a1c 0%, #1a120c 100%)",
  "linear-gradient(155deg, #2e1f3b 0%, #150e1c 100%)",
];

const FALLBACK_MESSAGES = (year: number, theirName: string, mineName: string): BestMessage[] => [
  {
    id: "fm-1",
    text: `Some conversations feel like coming home after a long day. That was you, every single month of ${year}.`,
    sender: mineName,
    date: `January ${year}`,
    tag: "Heartfelt",
  },
  {
    id: "fm-2",
    text: "If I could keep one sound from this whole year in a bottle, it would be your laugh when neither of us is making sense.",
    sender: mineName,
    date: `March ${year}`,
    tag: "Late night",
  },
  {
    id: "fm-3",
    text: "Thank you for the patience, the softness, and the way you make even busy weeks feel lighter.",
    sender: mineName,
    date: `June ${year}`,
    tag: "Compliment",
  },
  {
    id: "fm-4",
    text: `No matter how loud the world gets, I always want to be the calm place you come back to, ${theirName}.`,
    sender: mineName,
    date: `September ${year}`,
    tag: "Saved note",
  },
  {
    id: "fm-5",
    text: "I wrote down the small days here too — because honestly, those are the ones I never want to forget.",
    sender: mineName,
    date: `November ${year}`,
    tag: "Heartfelt",
  },
  {
    id: "fm-6",
    text: "Another year ahead, and I still just want to choose you quietly, patiently, and completely.",
    sender: mineName,
    date: `December ${year}`,
    tag: "Heartfelt",
  },
];

const TRANSFORM_FLAG_KEY = "ofyou-sb-transform-ok";
let transformsSupported: boolean | null = (() => {
  try {
    const v = sessionStorage.getItem(TRANSFORM_FLAG_KEY);
    if (v === "0") return false;
    if (v === "1") return true;
  } catch {
    /* ignore */
  }
  return null;
})();

function getThumbUrl(url: string, width: number): string {
  if (transformsSupported !== false && url.includes("/storage/v1/object/public/")) {
    return `${url.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/")}?width=${width}&quality=58&resize=cover`;
  }
  return url;
}

const ShotMedia: React.FC<{ shot: Shot; w?: number; eager?: boolean }> = ({ shot, w = 420, eager = false }) => {
  const [src, setSrc] = useState(() => (shot.url ? getThumbUrl(shot.url, w) : ""));
  useEffect(() => {
    setSrc(shot.url ? getThumbUrl(shot.url, w) : "");
  }, [shot.url, w]);

  if (shot.url) {
    return (
      <img
        src={src}
        alt={`${shot.date}${shot.title ? ` — ${shot.title}` : ""}`}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => {
          if (src !== shot.url && transformsSupported === null) {
            transformsSupported = true;
            try { sessionStorage.setItem(TRANSFORM_FLAG_KEY, "1"); } catch { /* ignore */ }
          }
        }}
        onError={() => {
          if (src !== shot.url) {
            transformsSupported = false;
            try { sessionStorage.setItem(TRANSFORM_FLAG_KEY, "0"); } catch { /* ignore */ }
            setSrc(shot.url!);
          }
        }}
      />
    );
  }
  return (
    <div className="jy-card-art" style={{ background: shot.grad ?? CARD_GRADS[0] }}>
      <p className="text-[11px] font-medium text-white/60 mb-2">{shot.date}</p>
      <p className="jy-serif italic text-[19px] leading-snug text-[#f7f2ea]/95 max-w-[16ch]">
        {shot.title ?? shot.whisper}
      </p>
    </div>
  );
};

const LANTERNS = [
  { left: "10%", size: 13, dur: 22, delay: -4, drift: "22px" },
  { left: "26%", size: 10, dur: 27, delay: -12, drift: "-18px" },
  { left: "70%", size: 11, dur: 24, delay: -9, drift: "-24px" },
  { left: "86%", size: 14, dur: 28, delay: -16, drift: "18px" },
];

const FAIRY_BULBS = [9, 22, 36, 50, 64, 78, 91];

function tagIcon(tag: BestMessage["tag"]) {
  if (tag === "Late night") return <Moon size={11} strokeWidth={2} />;
  if (tag === "Saved note") return <Bookmark size={11} strokeWidth={2} />;
  if (tag === "Compliment") return <Sparkles size={11} strokeWidth={2} />;
  return <Heart size={11} strokeWidth={2} />;
}

interface JourneyProps {
  userId: string | null;
  year: number;
  mineName?: string;
  theirName?: string;
  wrapped?: WrappedData;
  onClose: () => void;
  onTrailer: () => void;
}

const Journey: React.FC<JourneyProps> = ({
  userId,
  year,
  mineName: rawMine = "Kratagya",
  theirName: rawTheirs = "Anshika",
  wrapped,
  onClose,
  onTrailer,
}) => {
  const mineName = "Kratagya";
  const theirName = "Anshika";
  const reduceMotion = useReducedMotion();

  const [room, setRoom] = useState(0);
  const [audioStarted, setAudioStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [bundle, setBundle] = useState<YearMemoriesBundle | null>(null);
  const [frame, setFrame] = useState(0);
  const [page, setPage] = useState(0);
  const [inspected, setInspected] = useState<Shot | null>(null);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [nowPlaying, setNowPlaying] = useState<{ title: string; lyric: string; playing: boolean }>({
    title: TRACKS[ROOM_CUTS.welcome.track].title,
    lyric: "",
    playing: false,
  });

  const music = useMashup(muted);
  const works = useRef<FireworksHandle>(null);
  const touchX = useRef<number | null>(null);
  const roomId = ROOMS[room];
  const nextYear = year + 1;

  // Fetch 1–2 sweet memories AND 1–2 photos from EVERY month of 2026 (cached across Walk & Trailer!)
  useEffect(() => {
    if (!userId) return;
    let live = true;
    fetchYearMemories(year, userId, mineName, theirName)
      .then((res) => {
        if (live) setBundle(res);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [userId, year, mineName, theirName]);

  const fallbackMsgs = useMemo(() => FALLBACK_MESSAGES(year, theirName, mineName), [year, theirName, mineName]);

  const allPhotos = useMemo(() => bundle?.allDistinctPhotos ?? [], [bundle]);
  const msgPool = useMemo<BestMessage[]>(() => {
    if (!bundle) return fallbackMsgs;
    const real: BestMessage[] = bundle.allDistinctNotes.map((n) => ({
      id: n.id,
      text: n.text,
      sender: n.sender,
      date: n.date,
      tag: n.tag,
    }));
    return real.length >= 6
      ? real
      : [...real, ...fallbackMsgs.filter((f) => !real.some((r) => r.text === f.text))];
  }, [bundle, fallbackMsgs]);

  const msgAt = useCallback((idx: number) => msgPool[idx % msgPool.length], [msgPool]);

  const makeFallbackShot = useCallback(
    (id: string, m: BestMessage, gradIdx: number): Shot => ({
      id,
      date: m.date,
      title: m.text.length > 54 ? `${m.text.slice(0, 52).trim()}…` : m.text,
      whisper: m.text,
      grad: CARD_GRADS[gradIdx % CARD_GRADS.length],
    }),
    [],
  );

  // Gallery: 1st distinct photo + 1st sweet note from each month (up to 9–12 spanning Jan → Dec!)
  const wallShots = useMemo<Shot[]>(() => {
    if (bundle) {
      const monthFirstPhotos = bundle.photosByMonth.map((b) => b[0]).filter(Boolean);
      const monthFirstNotes = bundle.notesByMonth.map((b) => b[0]).filter(Boolean);
      if (monthFirstPhotos.length > 0) {
        const count = Math.min(12, Math.max(6, monthFirstPhotos.length));
        return Array.from({ length: count }, (_, i) => {
          const p = monthFirstPhotos[i % monthFirstPhotos.length];
          const n = monthFirstNotes[i] ?? msgAt(i);
          return {
            id: `w-${p.id}-${i}`,
            url: p.url,
            date: `${p.monthLabel}`,
            whisper: n.text,
          };
        });
      }
    }
    return Array.from({ length: 6 }, (_, i) => makeFallbackShot(`wf-${i}`, msgAt(i), i));
  }, [bundle, msgAt, makeFallbackShot]);

  // Cinema: 1 photo + 1 note stepping cleanly month-by-month across ALL 12 months
  const filmShots = useMemo<Shot[]>(() => {
    if (bundle && allPhotos.length > 0) {
      const list = allPhotos.slice(0, Math.min(12, allPhotos.length));
      return list.map((p, i) => {
        const n = bundle.notesByMonth[p.monthIdx]?.[0] ?? msgAt(i);
        return {
          id: `c-${p.id}-${i}`,
          url: p.url,
          date: p.date,
          whisper: n.text,
        };
      });
    }
    return Array.from({ length: 6 }, (_, i) => makeFallbackShot(`cf-${i}`, msgAt(i + 2), i + 2));
  }, [bundle, allPhotos, msgAt, makeFallbackShot]);

  // Little Prints: 2nd distinct photo & 2nd distinct note per month whenever available!
  const polaShots = useMemo<Shot[]>(() => {
    if (bundle) {
      const secondPhotos = bundle.photosByMonth.map((b) => b[1] ?? b[0]).filter(Boolean);
      const secondNotes = bundle.notesByMonth.map((b) => b[1] ?? b[0]).filter(Boolean);
      if (secondPhotos.length > 0) {
        const count = Math.min(9, Math.max(6, secondPhotos.length));
        return Array.from({ length: count }, (_, i) => {
          const p = secondPhotos[i % secondPhotos.length];
          const n = secondNotes[i] ?? msgAt(6 + i);
          return {
            id: `pl-${p.id}-${i}`,
            url: p.url,
            date: p.date,
            whisper: n.text,
          };
        });
      }
    }
    return Array.from({ length: 6 }, (_, i) => makeFallbackShot(`pf-${i}`, msgAt(i + 4), i + 4));
  }, [bundle, msgAt, makeFallbackShot]);

  // Notebook ("Best Messages"): 1–2 sweet memories from EVERY month Jan → Dec + bookmarks & compliments
  const diaryEntries = useMemo(() => {
    if (bundle) {
      const monthlyFlat: BestMessage[] = [];
      for (let m = 0; m < 12; m++) {
        for (const n of bundle.notesByMonth[m]) {
          monthlyFlat.push({ id: n.id, text: n.text, sender: n.sender, date: n.date, tag: n.tag });
        }
      }
      const extras: BestMessage[] = bundle.bookmarksAndCompliments.map((n) => ({
        id: n.id,
        text: n.text,
        sender: n.sender,
        date: n.date,
        tag: n.tag,
      }));
      const combined = [...monthlyFlat, ...extras.filter((e) => !monthlyFlat.some((x) => x.id === e.id))];
      const list = combined.length ? combined : fallbackMsgs;
      return list.map((m, i) => {
        const monthPhoto = allPhotos.length ? allPhotos[i % allPhotos.length] : undefined;
        return {
          msg: m,
          shot: monthPhoto
            ? { id: `d-${monthPhoto.id}-${i}`, url: monthPhoto.url, date: m.date, whisper: m.text }
            : undefined,
        };
      });
    }
    return fallbackMsgs.map((m) => ({ msg: m, shot: undefined }));
  }, [bundle, allPhotos, fallbackMsgs]);

  const goTo = useCallback(
    (nextIdx: number, opts?: { skipAudio?: boolean }) => {
      const clamped = Math.max(0, Math.min(ROOMS.length - 1, nextIdx));
      if (clamped === room && audioStarted) return;
      setInspected(null);
      setRoom(clamped);
      if (!opts?.skipAudio) {
        setAudioStarted(true);
        music.play(ROOMS[clamped]);
      }
    },
    [room, audioStarted, music],
  );

  const openJourney = useCallback(() => {
    setAudioStarted(true);
    music.play("welcome");
    setRoom(1);
  }, [music]);

  const go = useCallback((delta: number) => goTo(room + delta), [goTo, room]);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onClose();
  }, [onClose]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);

  const handleTrailer = useCallback(() => {
    setTrailerOpen(true);
    music.pause();
    onTrailer();
  }, [music, onTrailer]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    if (!audioStarted || muted || trailerOpen) {
      setNowPlaying((prev) => (prev.playing || prev.lyric ? { ...prev, playing: false, lyric: "" } : prev));
      return;
    }
    const tick = () => {
      const snap = music.getPlayback();
      setNowPlaying((prev) =>
        prev.title === snap.title && prev.lyric === snap.lyric && prev.playing === snap.playing
          ? prev
          : { title: snap.title, lyric: snap.lyric, playing: snap.playing },
      );
    };
    tick();
    const id = window.setInterval(tick, 240);
    return () => window.clearInterval(id);
  }, [audioStarted, muted, trailerOpen, music]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (inspected) setInspected(null);
        else handleClose();
      } else if (e.key === "ArrowRight" && !inspected) {
        if (room === 0) openJourney();
        else go(1);
      } else if (e.key === "ArrowLeft" && !inspected) {
        go(-1);
      } else if (e.key.toLowerCase() === "m") {
        setMuted((m) => !m);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, handleClose, inspected, openJourney, room]);

  useEffect(() => {
    if (roomId !== "cinema") return;
    setFrame(0);
    const id = window.setInterval(() => setFrame((f) => f + 1), 4200);
    return () => window.clearInterval(id);
  }, [roomId]);

  useEffect(() => {
    if (roomId !== "welcome" && roomId !== "wish") return;
    const t1 = window.setTimeout(() => works.current?.launch(0.5, 0.24), 400);
    const id = window.setInterval(() => works.current?.barrage(roomId === "wish" ? 3 : 2), roomId === "wish" ? 2800 : 3800);
    return () => {
      window.clearTimeout(t1);
      window.clearInterval(id);
    };
  }, [roomId]);

  const currentTrackTitle = audioStarted ? nowPlaying.title || TRACKS[ROOM_CUTS[roomId].track].title : "Play music";
  const currentFilmShot = filmShots[frame % filmShots.length];
  const currentDiary = diaryEntries[page % diaryEntries.length];

  const handleSkyTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (roomId !== "wish" && roomId !== "welcome") return;
    const rect = e.currentTarget.getBoundingClientRect();
    works.current?.launch((e.clientX - rect.left) / rect.width, Math.min(0.52, (e.clientY - rect.top) / rect.height));
  };

  return (
    <div
      className="jy"
      data-room={roomId}
      role="dialog"
      aria-modal="true"
      aria-label={`Our ${year} walk`}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null || inspected) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 72) {
          if (dx < 0 && room === 0) openJourney();
          else go(dx < 0 ? 1 : -1);
        }
      }}
    >
      {/* Viewport-anchored ambient backgrounds */}
      {(roomId === "welcome" || roomId === "wish") && (
        <>
          <div className={roomId === "wish" ? "jy-wish-bg" : "jy-welcome-bg"} aria-hidden="true" />
          <FireworksCanvas
            key={`fw-${roomId}`}
            ref={works}
            paletteMode="warm"
            className="fixed inset-0 w-full h-full pointer-events-none z-[1]"
          />
          {roomId === "wish" &&
            LANTERNS.map((l, i) => (
              <span
                key={i}
                className="jy-lantern"
                aria-hidden="true"
                style={{
                  left: l.left,
                  width: l.size,
                  height: l.size * 1.28,
                  animationDuration: `${l.dur}s`,
                  animationDelay: `${l.delay}s`,
                  ["--drift" as string]: l.drift,
                } as React.CSSProperties}
              />
            ))}
        </>
      )}

      {roomId === "cinema" && (
        <>
          <div className="jy-cinema-bg" aria-hidden="true" />
          <div key="curtain-l" className="jy-curtain jy-curtain-left" aria-hidden="true" />
          <div key="curtain-r" className="jy-curtain jy-curtain-right" aria-hidden="true" />
        </>
      )}

      {/* Top chrome bar */}
      <div className="jy-topbar">
        <button
          type="button"
          className="jy-now-playing pointer-events-auto"
          onClick={() => {
            if (!audioStarted) {
              setAudioStarted(true);
              music.play(roomId);
            } else {
              setMuted((m) => !m);
            }
          }}
          aria-label={muted ? "Unmute music" : "Mute music"}
        >
          <span className={`jy-eq ${audioStarted && !muted ? "jy-eq--live" : "jy-eq--idle"}`} aria-hidden="true">
            <span /><span /><span />
          </span>
          <span className="text-[12px] font-medium truncate">
            {muted ? "Muted" : currentTrackTitle}
          </span>
        </button>

        <div className="flex items-center gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            className="jy-glass-btn"
            onClick={() => {
              if (!audioStarted) {
                setAudioStarted(true);
                music.play(roomId);
              } else {
                setMuted((m) => !m);
              }
            }}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? <VolumeX size={16} strokeWidth={1.7} /> : <Volume2 size={16} strokeWidth={1.7} />}
          </button>
          <button
            type="button"
            className="jy-glass-btn hidden sm:inline-flex"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={15} strokeWidth={1.7} /> : <Maximize2 size={15} strokeWidth={1.7} />}
          </button>
          <button type="button" className="jy-glass-btn" onClick={handleClose} aria-label="Close">
            <X size={16} strokeWidth={1.7} />
          </button>
        </div>
      </div>

      {/* Room stage */}
      <AnimatePresence mode="wait">
        <motion.div
          key={roomId}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.34, ease: [0.23, 1, 0.32, 1] }}
          className={`jy-room jy-${roomId}`}
          onClick={handleSkyTap}
        >
          {/* ── ROOM 1: INVITATION ── */}
          {roomId === "welcome" && (
            <div className="jy-mid relative z-10">
              <div className="jy-invite-card" onClick={(e) => e.stopPropagation()}>
                <p className="jy-hindi text-[20px] text-[#e8a4ae]">नया साल मुबारक</p>
                <h2 className="jy-serif text-[clamp(2.8rem,10vw,4rem)] font-medium leading-[1.02] tracking-[-0.02em] mt-2 text-[#f7f2ea]">
                  Our {year}
                </h2>
                <p className="text-[15px] text-white/65 mt-3 leading-relaxed">
                  Two quiet minutes of your best moments, before {nextYear} begins.
                </p>

                <div className="flex items-center gap-3 my-7 px-4" aria-hidden="true">
                  <span className="flex-1 h-px bg-white/12" />
                  <span className="text-[12px] font-medium text-white/70">
                    {mineName} &amp; {theirName}
                  </span>
                  <span className="flex-1 h-px bg-white/12" />
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openJourney();
                  }}
                  className="jy-wax"
                  aria-label="Tap seal to open with music"
                >
                  {mineName[0]}&amp;{theirName[0]}
                </button>
                <p className="mt-4 text-[12px] text-white/55">
                  Tap the seal to open with sound
                </p>
              </div>
            </div>
          )}

          {/* ── ROOM 2: GALLERY ── */}
          {roomId === "wall" && (
            <div className="relative z-10 w-full flex flex-col items-center">
              <h2 className="jy-heading">The Gallery</h2>
              <p className="jy-sub">
                Six frames from {year}, each paired with a line we really sent.
              </p>

              <div className="jy-gallery-grid">
                {wallShots.map((s, i) => (
                  <motion.figure
                    key={s.id}
                    className="jy-exhibit"
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 + i * 0.05, duration: 0.36, ease: [0.23, 1, 0.32, 1] }}
                  >
                    <span className="jy-picture-light" aria-hidden="true" />
                    <button
                      type="button"
                      className="jy-frame-outer border-0 text-left"
                      onClick={() => setInspected(s)}
                      aria-label={`Open memory from ${s.date}`}
                    >
                      <div className="jy-frame-mat">
                        <div className="jy-frame-art">
                          <ShotMedia shot={s} w={360} eager={i < 4} />
                        </div>
                      </div>
                    </button>
                    <figcaption className="jy-plaque">{s.date}</figcaption>
                  </motion.figure>
                ))}
              </div>
            </div>
          )}

          {/* ── ROOM 3: CINEMA ── */}
          {roomId === "cinema" && (
            <div className="jy-mid relative z-10">
              <h2 className="jy-heading relative z-[6]">Now Showing</h2>
              <p className="jy-sub relative z-[6]">
                {mineName} &amp; {theirName}
              </p>

              <div className="jy-screen relative z-[6]">
                <AnimatePresence mode="wait">
                  {currentFilmShot && (
                    <motion.div
                      key={`${currentFilmShot.id}-${frame}`}
                      className="absolute inset-0"
                      initial={{ opacity: 0, scale: 1.02 }}
                      animate={{ opacity: 1, scale: 1.07 }}
                      exit={{ opacity: 0 }}
                      transition={{ opacity: { duration: 0.55 }, scale: { duration: 4.2, ease: "linear" } }}
                    >
                      <ShotMedia shot={currentFilmShot} w={720} eager />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="jy-screen-vignette" aria-hidden="true" />
                <div className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-5 text-left">
                  <p className="jy-serif italic text-[17px] sm:text-[21px] leading-snug text-[#f7f2ea] line-clamp-2 drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                    “{currentFilmShot?.whisper}”
                  </p>
                  <p className="mt-1.5 text-[11px] font-medium text-white/70 tabular-nums">
                    {currentFilmShot?.date}
                  </p>
                </div>
              </div>

              <button type="button" className="jy-btn relative z-[6] mt-6" onClick={handleTrailer}>
                <Clapperboard size={15} strokeWidth={1.7} /> Watch {year} trailer
              </button>
            </div>
          )}

          {/* ── ROOM 4: POLAROIDS / PRINTS ── */}
          {roomId === "polaroid" && (
            <div className="relative z-10 w-full flex flex-col items-center">
              <h2 className="jy-heading">Little Prints</h2>
              <p className="jy-sub">
                A different set of frames and notes. Tap any print to read it close.
              </p>

              <div className="jy-fairy-bar" aria-hidden="true">
                <svg viewBox="0 0 800 32" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                  <path d="M 0 6 Q 400 30 800 6" fill="none" stroke="rgba(240,190,115,0.34)" strokeWidth="1" />
                </svg>
                {FAIRY_BULBS.map((pct, i) => {
                  const t = pct / 100;
                  const y = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 30 + t * t * 6;
                  return (
                    <span
                      key={pct}
                      className="jy-bulb"
                      style={{ left: `${pct}%`, top: `${y}px`, marginLeft: -3, animationDelay: `${i * 0.4}s` }}
                    />
                  );
                })}
              </div>

              <div className="jy-line">
                {polaShots.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    className="jy-pola"
                    onClick={() => setInspected(s)}
                    aria-label={`Open print from ${s.date}`}
                  >
                    <div className="jy-pola-media">
                      <ShotMedia shot={s} w={340} />
                    </div>
                    <p className="jy-pola-caption">{s.whisper}</p>
                    <p className="jy-pola-date">{s.date}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── ROOM 5: NOTEBOOK / BEST MESSAGES ── */}
          {roomId === "diary" && (
            <div className="jy-book-wrap relative z-10">
              <h2 className="jy-heading mb-5">Best Messages</h2>

              <div className="jy-book-cover">
                <AnimatePresence mode="wait">
                  <motion.article
                    key={currentDiary.msg.id + "-" + page}
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                    className="jy-page"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="jy-page-chip">
                        {tagIcon(currentDiary.msg.tag)}
                        {currentDiary.msg.tag}
                      </span>
                      <span className="text-[12px] font-medium text-[#4d5d58] tabular-nums">
                        {(page % diaryEntries.length) + 1} / {diaryEntries.length}
                      </span>
                    </div>

                    {currentDiary.shot && (
                      <div className="jy-page-photo">
                        <ShotMedia shot={currentDiary.shot} w={420} eager />
                      </div>
                    )}

                    <p className="jy-hand text-[1.58rem] sm:text-[1.72rem] leading-[1.28] text-[#1f2926] mt-3">
                      “{currentDiary.msg.text}”
                    </p>
                    <div className="mt-3 flex items-baseline justify-between gap-2 text-[12px] text-[#4e5f5a]">
                      <span>{currentDiary.msg.date}</span>
                      <span className="font-semibold text-[#1a473a]">— {currentDiary.msg.sender}</span>
                    </div>

                    <div className="mt-5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setPage((p) => p + 1)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#1a473a] px-4 h-10 text-[12px] font-semibold text-[#f8f4ec] active:scale-95 transition-transform"
                      >
                        Next note <ChevronRight size={14} />
                      </button>
                    </div>
                  </motion.article>
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* ── ROOM 6: MIDNIGHT LETTER ── */}
          {roomId === "wish" && (
            <div className="jy-mid relative z-10">
              <div className="jy-letter" onClick={(e) => e.stopPropagation()}>
                <h2 className="jy-heading">{nextYear}, with you.</h2>
                <p className="text-[12px] text-white/50 mb-6">
                  For {theirName} · {year} → {nextYear}
                </p>

                <p className="jy-serif text-[clamp(1.18rem,3.4vw,1.34rem)] leading-[1.66] text-[#f7f2ea]/90 text-left">
                  Another year starts tonight, and out of everything I could wish for — all I really want is more of this.
                  More late-night conversations that make us lose track of the clock, more calm when the days get loud,
                  and more of your laugh turning ordinary evenings into things worth keeping.
                  {wrapped?.daysTogether ? ` After ${wrapped.daysTogether.toLocaleString()} days, ` : " "}
                  whatever {nextYear} brings, I want to meet it right beside you.
                </p>

                <p className="jy-hand text-[1.95rem] text-[#f2be6b] text-right mt-6">
                  Always yours, {mineName}
                </p>

                <div className="mt-7 pt-5 border-t border-white/10 flex flex-wrap items-center justify-center gap-2.5">
                  <button type="button" className="jy-btn" onClick={() => goTo(0)}>
                    <RotateCcw size={14} strokeWidth={1.7} /> Read again
                  </button>
                  <button type="button" className="jy-btn jy-btn-accent" onClick={handleTrailer}>
                    <Clapperboard size={14} strokeWidth={1.7} /> {year} trailer
                  </button>
                </div>
              </div>
              <p className="mt-4 text-[12px] text-white/45">
                Tap the sky to light a firework
              </p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Bottom dock */}
      <div className="jy-dock">
        <AnimatePresence mode="wait">
          {audioStarted && !muted && nowPlaying.lyric && (
            <motion.p
              key={nowPlaying.lyric}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="jy-lyric"
            >
              “{nowPlaying.lyric}”
            </motion.p>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2" role="tablist" aria-label="Walk sections">
          {ROOMS.map((r, i) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={i === room}
              aria-label={`Go to ${ROOM_META[r].label}`}
              onClick={() => (i === 1 && room === 0 ? openJourney() : goTo(i))}
              className={`jy-dot ${i === room ? "jy-dot--active" : ""}`}
            />
          ))}
        </div>

        {room > 0 && (
          <div className="flex items-center gap-2.5">
            <button type="button" className="jy-btn" onClick={() => go(-1)}>
              <ChevronLeft size={15} strokeWidth={1.8} /> Back
            </button>
            {room < ROOMS.length - 1 ? (
              <button type="button" className="jy-btn jy-btn-accent" onClick={() => go(1)}>
                {ROOM_META[ROOMS[room + 1]].label} <ChevronRight size={15} strokeWidth={1.8} />
              </button>
            ) : (
              <button type="button" className="jy-btn jy-btn-accent" onClick={handleClose}>
                Done
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inspection lightbox */}
      <AnimatePresence>
        {inspected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 flex items-center justify-center p-5 bg-black/85 backdrop-blur-md"
            onClick={() => setInspected(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[360px] rounded-[8px] bg-[#f8f4ec] p-3 pb-5 text-center shadow-[0_36px_90px_-20px_rgba(0,0,0,0.95)]"
            >
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setInspected(null)}
                className="absolute -top-3 -right-3 h-10 w-10 rounded-full bg-[#15171e] border border-white/20 text-[#f7f2ea] flex items-center justify-center shadow-lg cursor-pointer active:scale-95 transition-transform"
              >
                <X size={16} />
              </button>
              <div className="w-full aspect-[4/5] overflow-hidden bg-[#15171e] rounded-[3px]">
                <ShotMedia shot={inspected} w={900} eager />
              </div>
              <p className="mt-3.5 text-[12px] font-medium text-[#6e5d52]">
                {inspected.date}
              </p>
              <p className="jy-hand text-[1.48rem] leading-snug text-[#271f1a] mt-1.5 px-2">
                “{inspected.whisper}”
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Journey;
