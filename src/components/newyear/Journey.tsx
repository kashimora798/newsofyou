import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Clapperboard, Maximize2, Minimize2, RotateCcw, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { WrappedData } from "@/hooks/useWrappedData";
import FireworksCanvas, { type FireworksHandle } from "./FireworksCanvas";
import { ROOM_CUTS, TRACKS, useMashup, type RoomId } from "./useMashup";
import "./journey.css";

const ROOMS: RoomId[] = ["welcome", "wall", "cinema", "polaroid", "diary", "wish"];

const ROOM_META: Record<RoomId, { label: string; chapter: string }> = {
  welcome: { label: "Invitation", chapter: "Prologue" },
  wall: { label: "Gallery", chapter: "Chapter I" },
  cinema: { label: "Screening", chapter: "Chapter II" },
  polaroid: { label: "Polaroids", chapter: "Chapter III" },
  diary: { label: "Notebook", chapter: "Chapter IV" },
  wish: { label: "Letter", chapter: "Epilogue" },
};

interface Shot {
  id: string;
  url?: string;
  date: string;
  title?: string;
  whisper: string;
  grad?: string;
}

const CARD_GRADS = [
  "linear-gradient(155deg, #2d1b20 0%, #170f12 65%, #3d241b 100%)",
  "linear-gradient(155deg, #1d2233 0%, #12111a 60%, #2d1d24 100%)",
  "linear-gradient(155deg, #32231a 0%, #18110e 65%, #41271c 100%)",
  "linear-gradient(155deg, #251a2b 0%, #120e17 65%, #361d24 100%)",
  "linear-gradient(155deg, #1f2826 0%, #111615 65%, #2f2319 100%)",
  "linear-gradient(155deg, #381c22 0%, #190e12 65%, #2c1e16 100%)",
];

const GALLERY_WHISPERS = [
  "The way you turn an ordinary day quiet and warm.",
  "Still the first person I want to tell everything to.",
  "No photograph quite catches the way your smile lands.",
  "Every quiet minute here felt worth keeping.",
  "I keep finding new reasons to admire you.",
  "Somehow you still surprise me in the best way.",
];

const POLAROID_WHISPERS = [
  "Little proof we laughed more than we noticed.",
  "The kind of moment I wish I could replay twice.",
  "Kept right here so time can't blur it out.",
  "One of those small days that quietly meant everything.",
  "Easy, unhurried, and completely ours.",
  "My favourite version of a good evening.",
];

const DIARY_NOTES = (year: number, theirName: string) => [
  `Some conversations feel like coming home after a long day. That was you, every single month of ${year}.`,
  `If I could keep one sound from this whole year in a bottle, it would be your laugh when neither of us is making sense.`,
  `Thank you for the patience, the softness, and the way you make even busy weeks feel lighter.`,
  `I wrote down the small days here too — because honestly, those are the ones I never want to forget.`,
  `No matter how loud the world gets, I always want to be the calm place you come back to, ${theirName}.`,
  `Another year ahead, and I still just want to choose you quietly, patiently, and completely.`,
];

const thumb = (u: string, w: number) =>
  u.includes("/storage/v1/object/public/")
    ? `${u.replace("/object/public/", "/render/image/public/")}?width=${w}&quality=76&resize=cover`
    : u;

const ShotMedia: React.FC<{ shot: Shot; w?: number; eager?: boolean }> = ({ shot, w = 640, eager = false }) => {
  if (shot.url) {
    return (
      <img
        src={thumb(shot.url, w)}
        alt={`${shot.date}${shot.title ? ` — ${shot.title}` : ""}`}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onError={(e) => {
          if (shot.url && e.currentTarget.src !== shot.url) e.currentTarget.src = shot.url;
        }}
      />
    );
  }
  return (
    <div className="jy-card-art" style={{ background: shot.grad ?? CARD_GRADS[0] }}>
      <span className="text-[9px] font-semibold tracking-[0.28em] uppercase text-[#d4af63]/85 mb-2.5">
        {shot.date}
      </span>
      <p className="jy-serif italic text-[clamp(1.1rem,3vw,1.45rem)] leading-snug text-[#f4ede0]/92 max-w-[16ch]">
        {shot.title ?? shot.whisper}
      </p>
      <span className="mt-4 h-px w-8 bg-[#d4af63]/45" aria-hidden="true" />
    </div>
  );
};

const LANTERNS = [
  { left: "9%", size: 14, dur: 22, delay: -4, drift: "26px" },
  { left: "21%", size: 10, dur: 27, delay: -12, drift: "-18px" },
  { left: "34%", size: 12, dur: 25, delay: -18, drift: "22px" },
  { left: "66%", size: 11, dur: 24, delay: -9, drift: "-26px" },
  { left: "78%", size: 15, dur: 29, delay: -16, drift: "20px" },
  { left: "89%", size: 10, dur: 21, delay: -7, drift: "-14px" },
];

const FAIRY_BULBS = [8, 19, 31, 43, 56, 69, 81, 92];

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
  mineName = "Kratagya",
  theirName = "Anshika",
  wrapped,
  onClose,
  onTrailer,
}) => {
  const [room, setRoom] = useState(0);
  const [audioStarted, setAudioStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shots, setShots] = useState<Shot[]>([]);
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
  const diaryNotes = useMemo(() => DIARY_NOTES(year, theirName), [year, theirName]);

  // Fetch real shared photographs across the whole year when signed in.
  useEffect(() => {
    if (!userId) return;
    let live = true;
    (supabase as any)
      .from("messages")
      .select("id, image_url, created_at")
      .not("image_url", "is", null)
      .gte("created_at", new Date(year, 0, 1).toISOString())
      .lt("created_at", new Date(year + 1, 0, 1).toISOString())
      .order("created_at", { ascending: true })
      .limit(1200)
      .then(({ data }: any) => {
        if (!live || !Array.isArray(data) || !data.length) return;
        const count = Math.min(36, data.length);
        const step = Math.max(1, data.length / count);
        setShots(
          Array.from({ length: count }, (_, i) => data[Math.floor(i * step)]).map((r: any, idx: number) => ({
            id: r.id ? String(r.id) : `real-${idx}`,
            url: r.image_url,
            date: new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long" }),
            whisper: GALLERY_WHISPERS[idx % GALLERY_WHISPERS.length],
          }))
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [userId, year]);

  // Poetic chapter cards when signed out or before photos are shared.
  const fallbackShots = useMemo<Shot[]>(() => {
    const totalMsg = wrapped?.totalMessages ? `${wrapped.totalMessages.toLocaleString()} messages` : "Countless late talks";
    const streak = wrapped?.longestStreak ? `${wrapped.longestStreak}-day streak` : "Every single day";
    const night = wrapped?.nightOwlCount ? `${wrapped.nightOwlCount.toLocaleString()} night whispers` : "2 AM conversations";
    const days = wrapped?.daysTogether ? `${wrapped.daysTogether.toLocaleString()} days together` : `All of ${year}`;
    const love = wrapped?.loveCount ? `${wrapped.loveCount.toLocaleString()} “I love you”s` : "Quiet devotion";
    const laughs = wrapped?.lolCount ? `${wrapped.lolCount.toLocaleString()} shared laughs` : "Endless laughter";
    const firstDate = wrapped?.firstMessage?.date ?? "Where it began";

    return [
      { id: "f1", date: firstDate, title: "One hello that changed everything", whisper: GALLERY_WHISPERS[0], grad: CARD_GRADS[0] },
      { id: "f2", date: "Late Nights", title: night, whisper: GALLERY_WHISPERS[1], grad: CARD_GRADS[1] },
      { id: "f3", date: "Our Rhythm", title: totalMsg, whisper: GALLERY_WHISPERS[2], grad: CARD_GRADS[2] },
      { id: "f4", date: "Still Going", title: streak, whisper: GALLERY_WHISPERS[3], grad: CARD_GRADS[3] },
      { id: "f5", date: "Unfiltered Joy", title: laughs, whisper: GALLERY_WHISPERS[4], grad: CARD_GRADS[4] },
      { id: "f6", date: "Softest Words", title: love, whisper: GALLERY_WHISPERS[5], grad: CARD_GRADS[5] },
      { id: "f7", date: "Always Us", title: days, whisper: POLAROID_WHISPERS[0], grad: CARD_GRADS[0] },
      { id: "f8", date: `Winter ${year}`, title: "Coming home to you", whisper: POLAROID_WHISPERS[1], grad: CARD_GRADS[1] },
      { id: "f9", date: `Into ${nextYear}`, title: "Still my favourite person", whisper: POLAROID_WHISPERS[2], grad: CARD_GRADS[5] },
    ];
  }, [wrapped, year, nextYear]);

  const hasRealPhotos = shots.length > 0;
  const pool = hasRealPhotos ? shots : fallbackShots;

  const take = useCallback(
    (slot: number, n: number) => {
      if (!hasRealPhotos) return fallbackShots.slice(0, n);
      const mine = pool.filter((_, i) => i % 3 === slot);
      const src = mine.length >= Math.min(3, n) ? mine : pool;
      return src.slice(0, n);
    },
    [hasRealPhotos, pool, fallbackShots]
  );

  const wallShots = useMemo(() => take(0, 6), [take]);
  const filmShots = useMemo(() => take(1, 9), [take]);
  const polaShots = useMemo(
    () =>
      take(2, 6).map((s, i) => ({
        ...s,
        whisper: hasRealPhotos ? POLAROID_WHISPERS[i % POLAROID_WHISPERS.length] : s.whisper,
      })),
    [take, hasRealPhotos]
  );
  const diaryShots = useMemo(() => take(0, 6), [take]);

  // Jump cleanly to any room while keeping audio transitions seamless.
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
    [room, audioStarted, music]
  );

  // Opening the wax-sealed invitation starts Alfaaz from its whisper intro (0.14s)
  // and glides into the Gallery so the whole song flows unbroken.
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
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const handleTrailer = useCallback(() => {
    setTrailerOpen(true);
    music.pause();
    onTrailer();
  }, [music, onTrailer]);

  // Track fullscreen status for icon toggle.
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Poll live lyric whisper only when audio is running & unmuted.
  useEffect(() => {
    if (!audioStarted || muted || trailerOpen) {
      setNowPlaying((prev) =>
        prev.playing || prev.lyric ? { ...prev, playing: false, lyric: "" } : prev
      );
      return;
    }
    const tick = () => {
      const snap = music.getPlayback();
      setNowPlaying((prev) =>
        prev.title === snap.title && prev.lyric === snap.lyric && prev.playing === snap.playing
          ? prev
          : { title: snap.title, lyric: snap.lyric, playing: snap.playing }
      );
    };
    tick();
    const id = window.setInterval(tick, 240);
    return () => window.clearInterval(id);
  }, [audioStarted, muted, trailerOpen, music]);

  // Lock background scroll while modal is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Keyboard shortcuts.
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

  // Cinema projector beat-paced slide advance (~4.05s matches Mashup cadence).
  useEffect(() => {
    if (roomId !== "cinema") return;
    setFrame(0);
    const id = window.setInterval(() => setFrame((f) => f + 1), 4050);
    return () => window.clearInterval(id);
  }, [roomId]);

  // Soft warm ambient fireworks in Welcome & Wish rooms (mounted immediately outside AnimatePresence).
  useEffect(() => {
    if (roomId !== "welcome" && roomId !== "wish") return;
    const first = window.setTimeout(() => works.current?.launch(0.5, 0.24), 400);
    const second = window.setTimeout(() => works.current?.launch(0.28, 0.3), 1100);
    const id = window.setInterval(() => works.current?.barrage(roomId === "wish" ? 3 : 2), roomId === "wish" ? 2600 : 3400);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
      window.clearInterval(id);
    };
  }, [roomId]);

  const currentTrackTitle = audioStarted ? nowPlaying.title || TRACKS[ROOM_CUTS[roomId].track].title : "Soundtrack ready";
  const currentFilmShot = filmShots[frame % filmShots.length];
  const currentDiaryShot = diaryShots[page % diaryShots.length];
  const currentDiaryNote = diaryNotes[page % diaryNotes.length];

  const handleSkyTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (roomId !== "wish" && roomId !== "welcome") return;
    const rect = e.currentTarget.getBoundingClientRect();
    works.current?.launch((e.clientX - rect.left) / rect.width, Math.min(0.52, (e.clientY - rect.top) / rect.height));
  };

  return (
    <div
      className="jy"
      role="dialog"
      aria-modal="true"
      aria-label={`New Year journey for ${theirName} from ${mineName}`}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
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
      {/* Film grain */}
      <div className="jy-grain" aria-hidden="true" />

      {/* Viewport-anchored ambient layers (kept outside transformed motion wrappers so fixed positioning always spans 100% of the screen) */}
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
                style={
                  {
                    left: l.left,
                    width: l.size,
                    height: l.size * 1.28,
                    animationDuration: `${l.dur}s`,
                    animationDelay: `${l.delay}s`,
                    "--drift": l.drift,
                  } as React.CSSProperties
                }
              />
            ))}
        </>
      )}

      {roomId === "cinema" && (
        <>
          <div className="jy-cinema-bg" aria-hidden="true" />
          <div key="beam" className="jy-beam" aria-hidden="true" />
          <div key="seats" className="jy-seats" aria-hidden="true" />
          <div key="curtain-l" className="jy-curtain jy-curtain-left" aria-hidden="true" />
          <div key="curtain-r" className="jy-curtain jy-curtain-right" aria-hidden="true" />
        </>
      )}

      {/* Top chrome bar */}
      <div
        className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4 pointer-events-none"
        style={{ paddingTop: "calc(12px + env(safe-area-inset-top))" }}
      >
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
            <span />
            <span />
            <span />
          </span>
          <span className="text-[11px] font-medium tracking-[0.06em] text-[#f4ede0]/80 max-w-[160px] truncate">
            {muted ? "Muted" : currentTrackTitle}
          </span>
        </button>

        <div className="flex items-center gap-2 pointer-events-auto">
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
            {muted ? <VolumeX size={16} strokeWidth={1.6} /> : <Volume2 size={16} strokeWidth={1.6} />}
          </button>
          <button
            type="button"
            className="jy-glass-btn hidden sm:inline-flex"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={15} strokeWidth={1.6} /> : <Maximize2 size={15} strokeWidth={1.6} />}
          </button>
          <button type="button" className="jy-glass-btn" onClick={handleClose} aria-label="Close journey">
            <X size={16} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      {/* Room stage with graceful crossfade */}
      <AnimatePresence mode="wait">
        <motion.div
          key={roomId}
          initial={{ opacity: 0, filter: "blur(6px)", scale: 1.015 }}
          animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
          exit={{ opacity: 0, filter: "blur(4px)", scale: 0.99 }}
          transition={{ duration: 0.55, ease: [0.32, 0.72, 0, 1] }}
          className={`jy-room jy-${roomId}`}
          onClick={handleSkyTap}
        >
          {/* ── ROOM 1: WELCOME INVITATION ── */}
          {roomId === "welcome" && (
            <div className="jy-mid relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                className="jy-invite-card"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="jy-kicker">For {theirName}</p>
                <p className="jy-hindi text-[clamp(1.1rem,3.4vw,1.35rem)] text-[#d4af63]/85 mt-4 tracking-[0.04em]">
                  नया साल मुबारक
                </p>
                <h2 className="jy-serif text-[clamp(2.55rem,9vw,4rem)] font-normal leading-[1.02] tracking-[-0.015em] mt-2 text-[#f4ede0]">
                  Our {year}
                </h2>
                <p className="jy-serif italic text-[1.18rem] text-[#f4ede0]/66 mt-3 leading-relaxed">
                  Before {nextYear} begins, stay with me for two quiet minutes.
                </p>

                <div className="flex items-center gap-3 my-7 px-6" aria-hidden="true">
                  <span className="flex-1 h-px bg-[#d4af63]/22" />
                  <span className="jy-serif italic text-xs text-[#d4af63]/75">{mineName} &amp; {theirName}</span>
                  <span className="flex-1 h-px bg-[#d4af63]/22" />
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openJourney();
                  }}
                  className="jy-wax"
                  aria-label="Break seal and open with music"
                >
                  {mineName[0]}&amp;{theirName[0]}
                </button>
                <p className="mt-4 text-[10px] font-semibold tracking-[0.3em] uppercase text-[#f4ede0]/48">
                  Tap the seal · with sound
                </p>
              </motion.div>
            </div>
          )}

          {/* ── ROOM 2: MUSEUM GALLERY ── */}
          {roomId === "wall" && (
            <div className="relative z-10 w-full flex flex-col items-center">
              <p className="jy-kicker">{ROOM_META.wall.chapter}</p>
              <h2 className="jy-heading">The Gallery of Us</h2>
              <p className="jy-sub">
                Some things are easier to keep in light than to put into words, {theirName}.
              </p>

              <div className="jy-gallery-grid">
                {wallShots.map((s, i) => (
                  <motion.figure
                    key={s.id}
                    className="jy-exhibit"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.08, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className="jy-picture-light" aria-hidden="true" />
                    <button
                      type="button"
                      className="jy-frame-outer text-left border-0"
                      onClick={() => setInspected(s)}
                      aria-label={`View memory from ${s.date}`}
                    >
                      <div className="jy-frame-mat">
                        <div className="jy-frame-art">
                          <ShotMedia shot={s} w={520} />
                        </div>
                      </div>
                    </button>
                    <figcaption className="jy-plaque">{s.date}</figcaption>
                  </motion.figure>
                ))}
              </div>

              {!hasRealPhotos && (
                <p className="mt-8 jy-serif italic text-sm text-[#f4ede0]/40">
                  Preview chapters — sign in to hang your own photographs under the lights.
                </p>
              )}
            </div>
          )}

          {/* ── ROOM 3: PRIVATE CINEMA ── */}
          {roomId === "cinema" && (
            <div className="jy-mid relative z-10">
              <p className="jy-kicker relative z-[6]">{ROOM_META.cinema.chapter}</p>
              <h2 className="jy-heading relative z-[6]">Now Showing: Us</h2>
              <p className="jy-sub relative z-[6]">
                {mineName} &amp; {theirName} — when you arrived, everything bloomed.
              </p>

              <div className="jy-screen relative z-[6]">
                <AnimatePresence mode="wait">
                  {currentFilmShot && (
                    <motion.div
                      key={currentFilmShot.id + "-" + frame}
                      className="absolute inset-0"
                      initial={{ opacity: 0, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1.1 }}
                      exit={{ opacity: 0 }}
                      transition={{ opacity: { duration: 0.7 }, scale: { duration: 4.1, ease: "linear" } }}
                    >
                      <ShotMedia shot={currentFilmShot} w={1000} eager />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="jy-screen-vignette" aria-hidden="true" />
                <span className="absolute bottom-3 left-4 z-10 text-[10px] font-semibold tracking-[0.26em] uppercase text-[#f4ede0]/70">
                  {currentFilmShot?.date}
                </span>
                <span className="absolute bottom-3 right-4 z-10 text-[10px] tracking-[0.2em] uppercase text-[#d4af63]/80 tabular-nums">
                  {String((frame % filmShots.length) + 1).padStart(2, "0")} / {String(filmShots.length).padStart(2, "0")}
                </span>
              </div>

              <button
                type="button"
                className="jy-btn relative z-[6] mt-6"
                onClick={handleTrailer}
              >
                <Clapperboard size={14} strokeWidth={1.7} /> Watch our full film
              </button>
            </div>
          )}

          {/* ── ROOM 4: POLAROIDS ON FAIRY-LIGHT TWINE ── */}
          {roomId === "polaroid" && (
            <div className="relative z-10 w-full flex flex-col items-center">
              <p className="jy-kicker">{ROOM_META.polaroid.chapter}</p>
              <h2 className="jy-heading">Little Days to Keep</h2>
              <p className="jy-sub">
                Ordinary evenings that quietly became my favourite. Tap any print to hold it close.
              </p>

              {/* Draped string light wire */}
              <div className="jy-fairy-bar" aria-hidden="true">
                <svg viewBox="0 0 800 38" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                  <path d="M 0 8 Q 400 36 800 8" fill="none" stroke="rgba(212,175,99,0.28)" strokeWidth="1" />
                </svg>
                {FAIRY_BULBS.map((pct, i) => {
                  const t = pct / 100;
                  const y = (1 - t) * (1 - t) * 8 + 2 * (1 - t) * t * 36 + t * t * 8;
                  return (
                    <span
                      key={pct}
                      className="jy-bulb"
                      style={{
                        left: `${pct}%`,
                        top: `${y}px`,
                        marginLeft: -3,
                        animationDelay: `${i * 0.42}s`,
                      }}
                    />
                  );
                })}
              </div>

              <div className="jy-line">
                {polaShots.map((s, i) => (
                  <button
                    type="button"
                    key={s.id}
                    className="jy-pola"
                    style={{ animationDelay: `-${i * 0.85}s` }}
                    onClick={() => setInspected(s)}
                    aria-label={`Open polaroid from ${s.date}`}
                  >
                    <div className="jy-pola-media">
                      <ShotMedia shot={s} w={460} />
                    </div>
                    <div className="jy-pola-caption">{s.date}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── ROOM 5: OPEN NOTEBOOK / DIARY ── */}
          {roomId === "diary" && (
            <div className="jy-book-wrap relative z-10">
              <p className="jy-kicker">{ROOM_META.diary.chapter}</p>
              <h2 className="jy-heading mb-5">Pages Kept for You</h2>

              <div className="jy-book-cover">
                <AnimatePresence mode="wait">
                  <motion.article
                    key={page}
                    initial={{ opacity: 0, rotateY: -24, x: -12 }}
                    animate={{ opacity: 1, rotateY: 0, x: 0 }}
                    exit={{ opacity: 0, rotateY: 18, x: 10 }}
                    transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
                    className="jy-page"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="jy-serif italic text-base text-[#6d4e3d]">
                        {currentDiaryShot?.date ?? `December ${year}`}
                      </span>
                      <span className="text-[10px] tracking-[0.22em] uppercase text-[#7f6a5e] tabular-nums">
                        {String((page % diaryShots.length) + 1).padStart(2, "0")} / {String(diaryShots.length).padStart(2, "0")}
                      </span>
                    </div>

                    {currentDiaryShot && (
                      <div className="jy-page-photo">
                        <span className="jy-page-tape" aria-hidden="true" />
                        <ShotMedia shot={currentDiaryShot} w={680} eager />
                      </div>
                    )}

                    <p className="jy-hand text-[1.45rem] leading-[1.32] text-[#2f2622] mt-2">
                      “{currentDiaryNote}”
                    </p>
                    <p className="jy-hand text-right text-[1.25rem] text-[#6a4438] mt-2">
                      — {mineName}
                    </p>

                    <div className="mt-5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setPage((p) => p + 1)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#6a4438]/25 bg-[#efe4d0] px-4 h-9 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#4b3127] hover:bg-[#e6d6bc] active:scale-95 transition"
                      >
                        Turn the page <ChevronRight size={13} />
                      </button>
                    </div>
                  </motion.article>
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* ── ROOM 6: MIDNIGHT LETTER & WISH ── */}
          {roomId === "wish" && (
            <div className="jy-mid relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                className="jy-letter"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="jy-kicker">31 December {year} · For {theirName}</p>
                <h2 className="jy-heading mt-3">{nextYear}, with you.</h2>

                <div className="my-5 flex items-center justify-center gap-3" aria-hidden="true">
                  <span className="h-px w-10 bg-[#d4af63]/35" />
                  <Sparkles size={13} className="text-[#d4af63]" strokeWidth={1.6} />
                  <span className="h-px w-10 bg-[#d4af63]/35" />
                </div>

                <p className="jy-serif text-[clamp(1.12rem,3.1vw,1.32rem)] leading-[1.68] text-[#f4ede0]/86 text-left">
                  Another year begins tonight, and of everything I could wish for — all I really want is more of this.
                  More late-night conversations that make us forget the clock, more calm when the days get loud, and more
                  of your laugh turning ordinary evenings into memories worth keeping. Whatever {nextYear} brings, I want
                  to meet it with you — never letting distance come between us.
                </p>

                <p className="jy-hand text-[1.9rem] text-[#e6c57a] text-right mt-6">
                  Always yours, {mineName}
                </p>

                <div className="mt-7 pt-5 border-t border-[#f4ede0]/10 flex flex-wrap items-center justify-center gap-2.5">
                  <button type="button" className="jy-btn" onClick={() => goTo(0)}>
                    <RotateCcw size={13} strokeWidth={1.7} /> Read again
                  </button>
                  <button type="button" className="jy-btn jy-btn-gold" onClick={handleTrailer}>
                    <Clapperboard size={13} strokeWidth={1.7} /> Our {year} film
                  </button>
                </div>
              </motion.div>
              <p className="mt-5 text-[10px] tracking-[0.26em] uppercase text-[#f4ede0]/36">
                Tap the sky to light a firework
              </p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Bottom frosted dock with synced lyric whisper & chapter dots */}
      <div className="jy-dock">
        <AnimatePresence mode="wait">
          {audioStarted && !muted && nowPlaying.lyric && (
            <motion.p
              key={nowPlaying.lyric}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.35 }}
              className="jy-lyric"
            >
              “{nowPlaying.lyric}”
            </motion.p>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2" role="tablist" aria-label="Journey chapters">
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

        <div className="flex items-center gap-2.5">
          {room > 0 && (
            <button type="button" className="jy-btn" onClick={() => go(-1)}>
              <ChevronLeft size={14} strokeWidth={1.8} /> Back
            </button>
          )}
          {room === 0 ? (
            <button type="button" className="jy-btn jy-btn-gold" onClick={openJourney}>
              Open &amp; listen <ChevronRight size={14} strokeWidth={1.8} />
            </button>
          ) : room < ROOMS.length - 1 ? (
            <button type="button" className="jy-btn jy-btn-gold" onClick={() => go(1)}>
              {ROOM_META[ROOMS[room + 1]].label} <ChevronRight size={14} strokeWidth={1.8} />
            </button>
          ) : (
            <button type="button" className="jy-btn jy-btn-gold" onClick={handleClose}>
              Visit gallery
            </button>
          )}
        </div>
      </div>

      {/* Polaroid / Gallery frame inspection lightbox */}
      <AnimatePresence>
        {inspected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center p-5 bg-black/82 backdrop-blur-md"
            onClick={() => setInspected(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[380px] rounded-[6px] bg-[#f7f0e2] p-3.5 pb-6 text-center shadow-[0_40px_100px_-20px_rgba(0,0,0,0.95)]"
            >
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setInspected(null)}
                className="absolute -top-3 -right-3 h-9 w-9 rounded-full bg-[#1a1412] border border-[#d4af63]/35 text-[#f4ede0] flex items-center justify-center shadow-lg cursor-pointer"
              >
                <X size={15} />
              </button>
              <div className="w-full aspect-[4/5] overflow-hidden bg-[#1a1412] rounded-[2px]">
                <ShotMedia shot={inspected} w={900} eager />
              </div>
              <p className="mt-4 text-[10px] font-semibold tracking-[0.28em] uppercase text-[#7b5d42]">
                {inspected.date}
              </p>
              <p className="jy-hand text-[1.45rem] leading-snug text-[#342720] mt-1.5 px-2">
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
