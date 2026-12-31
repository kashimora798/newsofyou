import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, VolumeX, Play, Pause, X, SkipForward, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { FormFluxRenderer, type SceneUpload } from "./formfluxCore";
import {
  buildFlowerEye,
  buildFlowerHeart,
  buildFlowersGrew,
  buildIFoundYou,
  buildInfiniteLily,
  cameraForChapter,
} from "./chapters";
import { ParisMidnightRenderer } from "./parisScene";
import { BouquetRenderer } from "./bouquetScene";
import {
  FILM_TRACK_KEYS,
  getFilmAudio,
  pauseAllFilmAudio,
  primeFilmAudio,
  type FilmTrackKey,
} from "./filmAudio";

export interface FilmChapter {
  id:
    | "flower_eye"
    | "flower_heart"
    | "flowers_grew"
    | "formflux_bouquet"
    | "i_found_you"
    | "infinite_lily"
    | "paris_new_year"
    | "finale_video";
  num: string;
  title: string;
  subtitle: string;
  duration: number; // seconds
  track?: FilmTrackKey | null;
}

export const FILM_CHAPTERS: FilmChapter[] = [
  {
    id: "flower_eye",
    num: "01",
    title: "The Eye",
    subtitle: "Everything began the moment I truly saw you.",
    duration: 8.5,
    track: "alfaaz",
  },
  {
    id: "flower_heart",
    num: "02",
    title: "The Heart",
    subtitle: "Sixty beats a minute — and one blue lily keeping watch inside.",
    duration: 9.0,
    track: "alfaaz",
  },
  {
    id: "flowers_grew",
    num: "03",
    title: "Flowers Grew Instead",
    subtitle: "With every breath together, quiet gardens bloomed.",
    duration: 9.0,
    track: "mashup",
  },
  {
    id: "formflux_bouquet",
    num: "04",
    title: "The Bouquet",
    subtitle: "Fifteen roses grown from code, wrapped and tied for you.",
    duration: 15.0,
    track: "tu_chahiye",
  },
  {
    id: "i_found_you",
    num: "05",
    title: "I Found You",
    subtitle: "Out of eight billion hearts and a hundred billion stars.",
    duration: 14.0,
    track: "tu_chahiye",
  },
  {
    id: "infinite_lily",
    num: "06",
    title: "The Infinite Lily",
    subtitle: "Some loves have no floor — only deeper petals.",
    duration: 8.5,
    track: "jhumka",
  },
  {
    id: "paris_new_year",
    num: "07",
    title: "Paris · Before Midnight",
    subtitle: "Chaho to waada yeh le lo.",
    duration: 15.5,
    track: "waada",
  },
  {
    id: "finale_video",
    num: "08",
    title: "Main Rang Sharbaton Ka",
    subtitle: "Happy New Year",
    duration: 55.0,
    track: null,
  },
];

const serif: React.CSSProperties = {
  fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
};

interface NewYearFilmProps {
  year: number;
  mineName?: string;
  theirName?: string;
  /** Called when the full sequence ends OR user taps "Over" / Close. */
  onComplete: () => void;
  /** If true, shows a subtle opening whisper before diving straight in. */
  autoLaunch?: boolean;
}

const cleanShortName = (raw: string, fallback: string) => {
  if (/anshika/i.test(raw)) return "Anshika";
  if (/kratagya/i.test(raw)) return "Kratagya";
  const cleaned = raw.replace(/[^\p{L}\p{N}\s'-]/gu, "").trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/\s*-\s*|\s+/).filter(Boolean);
  return parts[parts.length - 1] || fallback;
};

const NewYearFilm: React.FC<NewYearFilmProps> = ({
  year,
  mineName = "Kratagya",
  theirName = "Anshika",
  onComplete,
  autoLaunch = false,
}) => {
  const shortMine = useMemo(() => cleanShortName(mineName, "Kratagya"), [mineName]);
  const shortTheirs = useMemo(() => cleanShortName(theirName, "Anshika"), [theirName]);
  void autoLaunch;
  const [chapterIdx, setChapterIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [chapterProgress, setChapterProgress] = useState(0);
  const [subLabel, setSubLabel] = useState<string>("");
  const [webglFailed, setWebglFailed] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [finaleNeedsTap, setFinaleNeedsTap] = useState(false);
  const [finaleProgress, setFinaleProgress] = useState(0);
  const [closing, setClosing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const fadeTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const stateRef = useRef({
    chapterIdx: 0,
    paused: false,
    muted: false,
    chapterElapsed: 0,
    pointerX: 0,
    pointerY: 0,
    targetPX: 0,
    targetPY: 0,
    pulse: 0,
  });

  const finaleSrc = useMemo(() => "/newyear/main_rang_sharbaton_ka.html?embed=1&autoplay=1", []);

  const parisRef = useRef<ParisMidnightRenderer | null>(null);
  const sharedFormFluxRef = useRef<FormFluxRenderer | null>(null);
  const sharedCtxRef = useRef<WebGL2RenderingContext | null>(null);
  const sceneCacheRef = useRef<Map<string, SceneUpload>>(new Map());
  const chapterElapsedRef = useRef(0);
  const prefetchedFinaleRef = useRef(false);

  const isMobile = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < 768 || /Mobi|Android|iPhone/i.test(navigator.userAgent);
  }, []);

  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const chapter = FILM_CHAPTERS[chapterIdx];
  const isFinale = chapter.id === "finale_video";

  const triggerComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setClosing(true);
    // Pause all chapter audio & iframe playback smoothly
    pauseAllFilmAudio();
    try {
      iframeRef.current?.contentWindow?.postMessage({ type: "ny-finale-pause" }, "*");
    } catch {
      /* ignore */
    }
    window.setTimeout(() => onComplete(), 420);
  }, [onComplete]);

  /* ---------- Shared gesture-unlocked 5-song pool for Chapters 01–07 ---------- */
  useEffect(() => {
    FILM_TRACK_KEYS.forEach((k) => {
      audioRefs.current[k] = getFilmAudio(k);
    });
    return () => {
      if (fadeTimerRef.current) window.clearInterval(fadeTimerRef.current);
      pauseAllFilmAudio();
      audioRefs.current = {};
      sharedFormFluxRef.current?.dispose();
      sharedFormFluxRef.current = null;
      sharedCtxRef.current = null;
      sceneCacheRef.current.clear();
    };
  }, []);

  // Warm current & next chapter audio + prefetch finale HTML ahead of Chapter 08
  useEffect(() => {
    const nextTrack = FILM_CHAPTERS[chapterIdx + 1]?.track;
    [chapter.track, nextTrack].forEach((k) => {
      if (!k) return;
      const el = audioRefs.current[k];
      if (el && el.preload !== "auto") {
        el.preload = "auto";
        try {
          el.load();
        } catch {
          /* ignore */
        }
      }
    });

    if (chapterIdx >= 4 && !prefetchedFinaleRef.current && typeof document !== "undefined") {
      prefetchedFinaleRef.current = true;
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "document";
      link.href = "/newyear/main_rang_sharbaton_ka.html";
      document.head.appendChild(link);
    }
  }, [chapterIdx, chapter.track]);

  useEffect(() => {
    const activeTrack = paused ? null : chapter.track;
    const targets: Record<string, number> = {};
    FILM_TRACK_KEYS.forEach((k) => { targets[k] = 0; });
    if (activeTrack && !muted) targets[activeTrack] = 0.62;

    if (activeTrack && !muted) {
      const el = audioRefs.current[activeTrack];
      if (el && el.paused) {
        el.play()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true));
      }
    }

    if (fadeTimerRef.current) window.clearInterval(fadeTimerRef.current);
    fadeTimerRef.current = window.setInterval(() => {
      let moving = false;
      FILM_TRACK_KEYS.forEach((k) => {
        const el = audioRefs.current[k];
        if (!el) return;
        const goal = targets[k];
        const diff = goal - el.volume;
        if (Math.abs(diff) > 0.02) {
          el.volume = Math.max(0, Math.min(1, el.volume + diff * 0.16));
          moving = true;
        } else {
          el.volume = goal;
          if (goal === 0 && !el.paused) el.pause();
        }
      });
      if (!moving && fadeTimerRef.current) {
        window.clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    }, 65);
  }, [chapter.track, paused, muted]);

  const unlockAudio = useCallback(() => {
    setAudioBlocked(false);
    setMuted(false);
    const track = FILM_CHAPTERS[stateRef.current.chapterIdx]?.track;
    if (track) primeFilmAudio(track);
    if (isFinale) {
      setFinaleNeedsTap(false);
      try {
        iframeRef.current?.contentWindow?.postMessage({ type: "ny-finale-play" }, "*");
      } catch {
        /* ignore */
      }
    }
  }, [isFinale]);

  /* ---------- Sync refs ---------- */
  useEffect(() => {
    stateRef.current.chapterIdx = chapterIdx;
    stateRef.current.chapterElapsed = 0;
    chapterElapsedRef.current = 0;
    setChapterProgress(0);
    setSubLabel("");
    if (chapterIdx === FILM_CHAPTERS.length - 1) {
      setFinaleProgress(0);
    }
  }, [chapterIdx]);

  useEffect(() => {
    stateRef.current.paused = paused;
    if (isFinale) {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: paused ? "ny-finale-pause" : "ny-finale-resume" },
          "*",
        );
      } catch {
        /* ignore */
      }
    }
  }, [paused, isFinale]);

  useEffect(() => {
    stateRef.current.muted = muted;
    if (isFinale) {
      try {
        iframeRef.current?.contentWindow?.postMessage({ type: "ny-finale-mute", muted }, "*");
      } catch {
        /* ignore */
      }
    }
  }, [muted, isFinale]);

  /* ---------- Finale iframe postMessage bridge ---------- */
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data;
      if (!d || typeof d !== "object") return;
      if (d.type === "ny-finale-ended") {
        triggerComplete();
      } else if (d.type === "ny-finale-ready") {
        try {
          iframeRef.current?.contentWindow?.postMessage(
            { type: "ny-finale-mute", muted: stateRef.current.muted },
            "*",
          );
        } catch {
          /* ignore */
        }
      } else if (d.type === "ny-finale-need-tap") {
        setFinaleNeedsTap(true);
      } else if (d.type === "ny-finale-playing") {
        setFinaleNeedsTap(false);
      } else if (d.type === "ny-finale-progress" && typeof d.duration === "number" && d.duration > 0) {
        setFinaleProgress(Math.min(1, Math.max(0, (d.currentTime || 0) / d.duration)));
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [triggerComplete]);

  /* ---------- Keyboard shortcuts ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        triggerComplete();
      } else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "ArrowRight") {
        setChapterIdx((i) => Math.min(FILM_CHAPTERS.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setChapterIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "m" || e.key === "M") {
        setMuted((m) => !m);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [triggerComplete]);

  /* ---------- WebGL2 Chapters 01–06 Render Loop ---------- */
  useEffect(() => {
    if (isFinale) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      setWebglFailed(true);
      return;
    }

    let formflux: FormFluxRenderer | null = null;
    let bouquet: BouquetRenderer | null = null;
    let paris: ParisMidnightRenderer | null = null;
    let disposed = false;

    const getScene = (id: FilmChapter["id"]): SceneUpload | null => {
      const cached = sceneCacheRef.current.get(id);
      if (cached) return cached;
      let built: SceneUpload | null = null;
      if (id === "flower_eye") built = buildFlowerEye(isMobile);
      else if (id === "flower_heart") built = buildFlowerHeart(isMobile);
      else if (id === "flowers_grew") built = buildFlowersGrew(isMobile);
      else if (id === "i_found_you") built = buildIFoundYou(isMobile);
      else if (id === "infinite_lily") built = buildInfiniteLily(isMobile);
      if (built) sceneCacheRef.current.set(id, built);
      return built;
    };

    try {
      const resize = () => {
        // Cap WebGL2 backing buffer so integrated laptop GPUs & phones stay silky 60fps
        const rawDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
        const maxDim = isMobile ? 820 : 1180;
        const rawW = window.innerWidth * rawDpr;
        const rawH = window.innerHeight * rawDpr;
        const fit = Math.min(1, maxDim / Math.max(rawW, rawH, 1));
        const w = Math.max(2, Math.round(rawW * fit));
        const h = Math.max(2, Math.round(rawH * fit));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        formflux?.resize(w, h);
        bouquet?.resize(w, h);
        paris?.resize(w, h);
      };

      if (chapter.id === "paris_new_year") {
        paris = new ParisMidnightRenderer(gl, year, shortMine, shortTheirs, isMobile);
        parisRef.current = paris;
      } else if (chapter.id === "formflux_bouquet") {
        bouquet = new BouquetRenderer(gl, isMobile);
      } else {
        // Reuse one persistent FormFluxRenderer (shaders + glyph atlas + HDR FBOs)
        // across all 5 FormFlux chapters so switching takes < 2 ms!
        if (!sharedFormFluxRef.current || sharedCtxRef.current !== gl) {
          sharedFormFluxRef.current?.dispose();
          sharedFormFluxRef.current = new FormFluxRenderer(gl);
          sharedCtxRef.current = gl;
        }
        formflux = sharedFormFluxRef.current;
        const sceneUpload = getScene(chapter.id);
        if (sceneUpload) formflux.upload(sceneUpload);
      }

      // Precompute next FormFlux chapter geometry in idle time
      const nextChapter = FILM_CHAPTERS[chapterIdx + 1];
      let idleId: number | null = null;
      if (nextChapter && nextChapter.id !== "paris_new_year" && nextChapter.id !== "formflux_bouquet" && nextChapter.id !== "finale_video") {
        const win = window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          cancelIdleCallback?: (id: number) => void;
        };
        if (win.requestIdleCallback) {
          idleId = win.requestIdleCallback(() => { getScene(nextChapter.id); }, { timeout: 1500 });
        } else {
          idleId = window.setTimeout(() => { getScene(nextChapter.id); }, 450);
        }
      }

      resize();
      window.addEventListener("resize", resize);

      let raf = 0;
      let lastMs = performance.now();
      let lastUiSync = 0;
      let lastLabel = "";

      const tick = (nowMs: number) => {
        if (disposed) return;
        raf = requestAnimationFrame(tick);
        if (document.hidden) {
          lastMs = nowMs;
          return;
        }
        const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
        lastMs = nowMs;

        const st = stateRef.current;
        st.pointerX += (st.targetPX - st.pointerX) * 0.08;
        st.pointerY += (st.targetPY - st.pointerY) * 0.08;
        st.pulse = Math.max(0, st.pulse - dt * 1.4);

        if (!st.paused) {
          st.chapterElapsed += dt;
          chapterElapsedRef.current = st.chapterElapsed;
        }

        const dur = chapter.duration;
        const t = st.chapterElapsed;
        const progress = Math.min(1, t / dur);
        // Smooth velvet fade-in / fade-out envelope per chapter
        const fadeIn = Math.min(1, t / 0.85);
        const fadeOut = t > dur - 0.85 ? Math.max(0, (dur - t) / 0.85) : 1;
        const alpha = fadeIn * fadeOut;

        if (paris) {
          paris.render(t, alpha, st.pointerX, st.pointerY);
        } else if (bouquet) {
          bouquet.render(t, alpha, st.pointerX, st.pointerY, st.pulse, reducedMotion);
        } else if (formflux) {
          const cam = cameraForChapter(chapter.id, t, progress, st.pointerX, st.pointerY, isMobile);
          formflux.render({
            eye: cam.eye,
            target: cam.target,
            fovDeg: cam.fovDeg,
            time: t,
            mode: cam.mode,
            progress,
            alpha,
            pulse: st.pulse,
            beat: cam.beat,
            reducedMotion,
          });
          if (cam.subLabel !== undefined && cam.subLabel !== lastLabel) {
            lastLabel = cam.subLabel;
            setSubLabel(cam.subLabel);
          }
        }

        if (nowMs - lastUiSync > 90) {
          lastUiSync = nowMs;
          setChapterProgress(progress);
        }

        if (!st.paused && t >= dur) {
          setChapterIdx((prev) => Math.min(FILM_CHAPTERS.length - 1, prev + 1));
          return;
        }
      };
      raf = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", resize);
        if (idleId !== null) {
          const win = window as Window & { cancelIdleCallback?: (id: number) => void };
          if (win.cancelIdleCallback) win.cancelIdleCallback(idleId);
          else window.clearTimeout(idleId);
        }
        // Only dispose per-chapter renderers; sharedFormFluxRef stays warm for instant switches!
        bouquet?.dispose();
        paris?.dispose();
        parisRef.current = null;
      };
    } catch {
      setWebglFailed(true);
      sharedFormFluxRef.current?.dispose();
      sharedFormFluxRef.current = null;
      bouquet?.dispose();
      paris?.dispose();
      parisRef.current = null;
    }
  }, [chapter.id, chapter.duration, chapterIdx, isFinale, isMobile, reducedMotion, year, shortMine, shortTheirs]);

  /* Fallback auto-advance if WebGL2 fails */
  useEffect(() => {
    if (!webglFailed || isFinale || paused) return;
    const t0 = Date.now();
    const id = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / (chapter.duration * 1000));
      setChapterProgress(p);
      if (p >= 1) {
        setChapterIdx((prev) => Math.min(FILM_CHAPTERS.length - 1, prev + 1));
      }
    }, 150);
    return () => window.clearInterval(id);
  }, [webglFailed, isFinale, paused, chapter.duration, chapterIdx]);

  /* ---------- Interactive Pointer Parallax & Tap Pulse ---------- */
  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    stateRef.current.targetPX = nx;
    stateRef.current.targetPY = -ny;
  }, []);

  const handleStageClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (isFinale) return;
    // Ignore clicks on buttons
    if ((e.target as HTMLElement).closest("button")) return;
    stateRef.current.pulse = 1.0;
    if (chapter.id === "paris_new_year" && parisRef.current) {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      parisRef.current.launchShell(nx, ny, chapterElapsedRef.current);
    }
  }, [isFinale, chapter.id]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: closing ? 0 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      onPointerMove={handlePointerMove}
      onClick={handleStageClick}
      className="fixed inset-0 z-[120] overflow-hidden select-none"
      style={{ background: "#050408", color: "#F4EDE0" }}
      role="dialog"
      aria-modal="true"
      aria-label={`New Year ${year} Film`}
    >
      {/* ── Active Visual Layer ── */}
      {isFinale ? (
        <div className="absolute inset-0 bg-[#050408]">
          <iframe
            ref={iframeRef}
            src={finaleSrc}
            title="Main Rang Sharbaton Ka — New Year Finale"
            className="w-full h-full border-0 block"
            allow="autoplay; fullscreen"
          />
          {finaleNeedsTap && (
            <button
              onClick={unlockAudio}
              className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 backdrop-blur-[2px]"
            >
              <span className="inline-flex items-center gap-2.5 rounded-full border border-[#D4AF63]/50 bg-[#0B0812]/85 px-6 py-3 text-sm tracking-[0.2em] uppercase text-[#F4EDE0] shadow-2xl">
                <Play size={14} className="fill-[#D4AF63] text-[#D4AF63]" />
                Tap to play finale with sound
              </span>
            </button>
          )}
        </div>
      ) : (
        <>
          {!webglFailed ? (
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full block"
              style={{ touchAction: "none" }}
            />
          ) : (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center"
              style={{
                background:
                  "radial-gradient(ellipse at 50% 42%, rgba(164,34,68,0.28), rgba(14,10,24,0.96) 65%, #050408)",
              }}
            >
              <Sparkles className="h-8 w-8 text-[#D4AF63] mb-5 opacity-80" />
              <p className="text-[11px] tracking-[0.4em] uppercase text-[#D4AF63]/80">
                Chapter {chapter.num}
              </p>
              <h2 className="mt-3 text-4xl font-normal italic" style={serif}>
                {chapter.title}
              </h2>
              <p className="mt-4 max-w-sm text-base text-[#F4EDE0]/70 italic" style={serif}>
                {chapter.subtitle}
              </p>
            </div>
          )}
        </>
      )}

      {/* ── Top Bar — mobile-first, safe-area aware, ultra-clean during finale ── */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 sm:px-6"
        style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 12px)" }}
      >
        <div className="min-w-0 pr-3">
          {!isFinale && (
            <p className="text-[15px] font-medium tracking-[-0.01em] text-[#FAFAFA]/90 truncate">
              {chapter.title}
            </p>
          )}
        </div>

        {/* Right Controls — During finale shows the small discreet "Over" cut button requested */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {audioBlocked && !isFinale && !muted && (
            <button
              type="button"
              onClick={unlockAudio}
              className="h-9 rounded-full border border-white/20 bg-black/60 backdrop-blur px-3.5 text-[12px] font-medium text-[#FAFAFA] touch-manipulation select-none active:scale-95 transition-transform duration-150"
            >
              Tap for sound
            </button>
          )}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Unmute" : "Mute"}
            className="h-10 w-10 rounded-full border border-white/15 bg-black/55 backdrop-blur flex items-center justify-center text-[#FAFAFA]/90 touch-manipulation select-none active:scale-95 transition-transform duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/15"
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          {isFinale ? (
            <button
              type="button"
              onClick={triggerComplete}
              aria-label="Over — close finale video"
              className="h-10 rounded-full border border-white/25 bg-black/65 backdrop-blur px-4 text-[12px] font-semibold tracking-[0.04em] text-[#FAFAFA] touch-manipulation select-none active:scale-95 transition-transform duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white [@media(hover:hover)_and_(pointer:fine)]:hover:text-zinc-950"
            >
              Over
            </button>
          ) : (
            <button
              type="button"
              onClick={triggerComplete}
              aria-label="Close"
              className="h-10 w-10 rounded-full border border-white/15 bg-black/55 backdrop-blur flex items-center justify-center text-[#FAFAFA]/85 touch-manipulation select-none active:scale-95 transition-transform duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/15"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* ── Poetic micro-caption & controls (Chapters 01–06) ── */}
      {!isFinale && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-4 pt-12 sm:px-8"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 18px)" }}
        >
          <div className="mx-auto max-w-xl">
            <AnimatePresence mode="wait">
              <motion.p
                key={`${chapter.id}-${subLabel}`}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                className="text-center text-[15px] sm:text-[17px] font-normal text-[#FAFAFA]/90 leading-snug"
              >
                {chapter.id === "i_found_you" && subLabel
                  ? `${subLabel}${subLabel === "i found you" ? `, ${shortTheirs}` : ""}`
                  : chapter.subtitle}
              </motion.p>
            </AnimatePresence>

            {/* Hairline 7-segment timeline */}
            <div className="pointer-events-auto mt-4 flex items-center gap-1.5">
              {FILM_CHAPTERS.map((c, idx) => {
                const fill = idx < chapterIdx ? 100 : idx === chapterIdx ? Math.round(chapterProgress * 100) : 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setChapterIdx(idx)}
                    aria-label={`Jump to ${c.title}`}
                    className="group relative h-6 flex-1 flex items-center cursor-pointer touch-manipulation"
                  >
                    <span className="h-[2px] w-full rounded-full bg-white/22 overflow-hidden">
                      <span
                        className="block h-full rounded-full bg-[#FAFAFA]"
                        style={{ width: `${fill}%` }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Clean mobile-first transport row */}
            <div className="pointer-events-auto mt-1 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setChapterIdx((i) => Math.max(0, i - 1))}
                  disabled={chapterIdx === 0}
                  aria-label="Previous chapter"
                  className="h-10 w-10 rounded-full border border-white/15 bg-black/45 flex items-center justify-center text-[#FAFAFA] disabled:opacity-30 touch-manipulation select-none active:scale-95 transition-transform duration-150"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Play" : "Pause"}
                  className="h-10 w-10 rounded-full bg-[#FAFAFA] text-[#09090B] flex items-center justify-center touch-manipulation select-none active:scale-95 transition-transform duration-150"
                >
                  {paused ? <Play size={14} className="ml-0.5 fill-current" /> : <Pause size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => setChapterIdx((i) => Math.min(FILM_CHAPTERS.length - 1, i + 1))}
                  aria-label="Next chapter"
                  className="h-10 w-10 rounded-full border border-white/15 bg-black/45 flex items-center justify-center text-[#FAFAFA] touch-manipulation select-none active:scale-95 transition-transform duration-150"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <span className="hidden sm:inline text-[12px] text-zinc-400">
                {chapter.id === "paris_new_year" ? "Tap sky for fireworks" : `${shortMine} & ${shortTheirs}`}
              </span>

              <button
                type="button"
                onClick={() => setChapterIdx(FILM_CHAPTERS.length - 1)}
                className="h-10 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-4 text-[12px] font-medium text-[#FAFAFA] touch-manipulation select-none active:scale-95 transition-transform duration-150"
              >
                Skip <SkipForward size={12} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Ultra-slim progress hairline during finale video ── */}
      {isFinale && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px] bg-white/10">
          <div
            className="h-full transition-[width] duration-300"
            style={{
              width: `${Math.round(finaleProgress * 100)}%`,
              background: "linear-gradient(90deg, #D4AF63 0%, #ff5ca8 100%)",
            }}
          />
        </div>
      )}
    </motion.div>
  );
};

export default NewYearFilm;
