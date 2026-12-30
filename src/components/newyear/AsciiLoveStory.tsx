import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Play, Pause, RotateCcw, SkipBack, SkipForward, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { WrappedData } from "@/hooks/useWrappedData";
import {
  buildCharPool, collectCorpusTexts, DEMO_ASCII_TEXTS, mulberry32,
  heartPoints, seasonalColor, ASCII_PHASES, ASCII_FILM_SECONDS, phaseAt, phaseStart,
  type PointRole, type Season,
} from "@/lib/asciiStory";

interface Props {
  data: WrappedData;
  userId?: string | null;
  isDemo?: boolean;
  onClose: () => void;
  onCelebrate?: () => void;
  onCapsule?: () => void;
}

/* ── helpers ──────────────────────────────────────────────────────── */
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const hexRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16),
];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function mixHex(c1: string, c2: string, t: number): string {
  const a = hexRgb(c1), b = hexRgb(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

interface SimPoint { x: number; y: number; order: number; color: string; role: PointRole; seed: number }
interface Particle {
  x: number; y: number; vx: number; vy: number; hx: number; hy: number;
  tx: number; ty: number; bx: number; by: number;
  r: number; g: number; b: number; tr: number; tg: number; tb: number;
  char: string; sizeCat: number; alpha: number; activeAt: number;
  pointIdx: number; seed: number; spring: number;
}
interface Faller { x: number; y: number; vy: number; sway: number; char: string; color: string; size: number; alpha: number }
interface Floater { word: string; x: number; y: number; vy: number; color: string; alpha: number; size: number; seed: number }
interface BurstP { x: number; y: number; vx: number; vy: number; life: number; max: number; char: string; color: string }
interface Star { x: number; y: number; char: string; phase: number; speed: number }

const POSTER_ART: { text: string; color: string }[] = [
  { text: "      .  ✦  .  ♥  .", color: "#f9a8d4" },
  { text: "   ✿    \\♥/    ✿", color: "#f472b6" },
  { text: "  ___  \\|||/  ___", color: "#4ade80" },
  { text: "      / ||||| \\", color: "#22c55e" },
  { text: "        | || |", color: "#a16207" },
  { text: "       _|_||_|_", color: "#92400e" },
  { text: "      /_________\\", color: "#166534" },
  { text: " ♥  HAPPY NEW YEAR  ♥", color: "#fbbf24" },
];

const CAPTION_SEASON: Record<string, Season> = Object.fromEntries(ASCII_PHASES.map((p) => [p.id, p.season] as const));

const AsciiLoveStory: React.FC<Props> = ({ data, userId, isDemo, onClose, onCelebrate, onCapsule }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [elapsedUi, setElapsedUi] = useState(0);
  const [phaseUi, setPhaseUi] = useState(0);
  const [stats, setStats] = useState<{ distinct: number; messages: number }>({ distinct: 0, messages: 0 });

  const poolRef = useRef<string[]>([]);
  const wordsRef = useRef<string[]>([]);
  const snippetsRef = useRef<string[]>([]);

  const sizeRef = useRef({ w: 0, h: 0 });
  const particlesRef = useRef<Particle[]>([]);
  const treePointsRef = useRef<SimPoint[] | null>(null);
  const fallersRef = useRef<Faller[]>([]);
  const floatersRef = useRef<Floater[]>([]);
  const burstsRef = useRef<BurstP[]>([]);
  const starsRef = useRef<Star[]>([]);
  const gradCacheRef = useRef(new Map<string, CanvasGradient>());

  const elapsedRef = useRef(0);
  const phaseIdxRef = useRef(-1);
  const playingRef = useRef(false);
  const endedRef = useRef(false);
  const heartCenterRef = useRef({ x: 0, y: 0 });
  const spawnAccRef = useRef(0);
  const wordAccRef = useRef(0);
  const burstAccRef = useRef(0);

  const pickChar = useCallback(() => {
    const pool = poolRef.current;
    if (!pool.length) return "•";
    return pool[Math.floor(Math.random() * pool.length)];
  }, []);

  /* ── corpus: instant from Wrapped data, then real chat texts ── */
  useEffect(() => {
    const applyTexts = (texts: string[], fetched: number) => {
      const pool = buildCharPool(texts);
      poolRef.current = pool;
      const wordSet = new Set<string>();
      for (const t of texts) for (const w of t.toLowerCase().split(/[^a-z']+/)) if (w.length > 3) wordSet.add(w);
      wordsRef.current = [...wordSet].slice(0, 60);
      const snips = texts.filter((t) => t.trim().length > 8 && t.trim().length < 90).slice(0, 40);
      snippetsRef.current = snips.length ? snips : ["i love you", "good morning", "good night", "miss you"];
      setStats({ distinct: new Set(pool).size, messages: fetched });
    };
    applyTexts(collectCorpusTexts(data, isDemo ? DEMO_ASCII_TEXTS : []), 0);

    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: rows } = await (supabase as any)
          .from("messages")
          .select("content")
          .not("content", "is", null)
          .order("created_at", { ascending: false })
          .limit(1200);
        if (cancelled || !Array.isArray(rows) || rows.length < 20) return;
        const texts = rows.map((r: any) => String(r.content ?? "")).filter(Boolean);
        applyTexts(collectCorpusTexts(data, texts), texts.length);
      } catch { /* demo corpus still shines */ }
    })();
    return () => { cancelled = true; };
  }, [data, userId, isDemo]);

  /* ── shape generators ─────────────────────────────────────────── */
  const generateTree = useCallback((w: number, h: number): SimPoint[] => {
    const rand = mulberry32(20260101);
    const cell = clamp(Math.min(w, h) / 44, 9, 15);
    const pts: SimPoint[] = [];
    let seed = 1;
    const push = (x: number, y: number, role: PointRole, order: number) =>
      pts.push({ x, y, order: clamp(order, 0, 1), color: "#ffffff", role, seed: seed++ });

    const grow = (x: number, y: number, angle: number, len: number, depth: number, dist: number) => {
      const steps = Math.max(2, Math.ceil(len / cell));
      const widths = depth === 0 ? [-1, 0, 1] : depth === 1 ? [0, 1] : [0];
      for (let s = 1; s <= steps; s++) {
        const px = x + Math.cos(angle) * len * (s / steps);
        const py = y + Math.sin(angle) * len * (s / steps);
        const order = clamp((dist + len * (s / steps)) / (h * 1.35), 0, 1);
        for (const off of widths) {
          push(px - Math.sin(angle) * off * cell * 0.55 + (rand() - 0.5) * 2,
               py + Math.cos(angle) * off * cell * 0.55 + (rand() - 0.5) * 2,
               depth === 0 ? "trunk" : "branch", order);
        }
      }
      const ex = x + Math.cos(angle) * len;
      const ey = y + Math.sin(angle) * len;
      const ndist = dist + len;
      if (depth >= 7 || len < cell * 2.4) {
        const radius = Math.min(w, h) * (depth >= 7 ? 0.08 : 0.052);
        const n = depth >= 7 ? 30 : 16;
        for (let i = 0; i < n; i++) {
          const gx = ex + (rand() + rand() - 1) * radius;
          const gy = ey + (rand() + rand() - 1) * radius * 0.72;
          push(gx, gy, rand() < 0.1 ? "fruit" : "canopy", clamp(ndist / (h * 1.35) + rand() * 0.06, 0, 1));
        }
        return;
      }
      const kids = rand() < 0.3 && depth < 4 ? 3 : 2;
      for (let k = 0; k < kids; k++) {
        const spread = (0.3 + rand() * 0.38) * (kids === 2 ? (k === 0 ? -1 : 1) : k - 1);
        grow(ex, ey, angle + spread, len * (0.7 + rand() * 0.14), depth + 1, ndist);
      }
    };

    grow(w * 0.5, h * 0.94, -Math.PI / 2 + (rand() - 0.5) * 0.06, h * 0.23, 0, 0);
    // roots
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      push(w * 0.5 + side * rand() * w * 0.09, h * 0.94 + rand() * h * 0.018, "trunk", rand() * 0.04);
    }
    // ground + grass
    for (let gx = w * 0.04; gx < w * 0.96; gx += cell * 0.95) {
      push(gx, h * 0.94 + (rand() - 0.5) * 4, "ground", rand() * 0.05);
      if (rand() < 0.22) {
        push(gx + 2, h * 0.94 - cell * 0.7, "canopy", 0.1 + rand() * 0.1);
        push(gx + 4, h * 0.94 - cell * 1.25, "canopy", 0.12 + rand() * 0.1);
      }
    }
    // two little hearts + lanterns under the tree (the couple's spot)
    if (w > 330) {
      const mini = heartPoints(1, 30);
      for (const c of [0.42, 0.58]) {
        for (const p of mini) {
          push(w * c + p.x * cell * 0.34, h * 0.885 + p.y * cell * 0.34, "glow", 0.92 + p.order * 0.06);
        }
      }
      for (const c of [0.3, 0.7]) {
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          push(w * c + Math.cos(a) * cell * 0.85, h * 0.8 + Math.sin(a) * cell * 0.95, "glow", 0.95);
        }
        push(w * c, h * 0.8, "glow", 0.95);
      }
    }
    return pts;
  }, []);

  const textPoints = useCallback((w: number, h: number): SimPoint[] => {
    const off = document.createElement("canvas");
    off.width = Math.max(2, Math.floor(w));
    off.height = Math.max(2, Math.floor(h));
    const octx = off.getContext("2d", { willReadFrequently: true });
    if (!octx) return [];
    const lines = ["HAPPY", "NEW YEAR", "2027"];
    let fs = Math.floor(h * 0.17);
    const setFont = (s: number) => { octx.font = `900 ${s}px Arial, sans-serif`; };
    setFont(fs);
    while (fs > 18 && Math.max(...lines.map((l) => octx.measureText(l).width)) > w * 0.88) {
      fs -= 4; setFont(fs);
    }
    const lineH = fs * 1.18;
    const totalH = lineH * lines.length;
    const cy = h * 0.46;
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    lines.forEach((line, i) => {
      octx.fillStyle = "#ffffff";
      octx.fillText(line, w / 2, cy - totalH / 2 + lineH * (i + 0.5));
    });
    const img = octx.getImageData(0, 0, off.width, off.height).data;
    const gap = Math.max(7, Math.min(w, h) / 52);
    const pts: SimPoint[] = [];
    let seed = 1;
    for (let y = 0; y < h; y += gap) {
      for (let x = gap / 2; x < w; x += gap) {
        const xi = Math.floor(x), yi = Math.floor(y);
        if (img[(yi * off.width + xi) * 4 + 3] > 120) {
          const t = x / w;
          const color = t < 0.5 ? mixHex("#fbbf24", "#fb7185", t * 2) : mixHex("#fb7185", "#a78bfa", (t - 0.5) * 2);
          pts.push({ x: x + (Math.random() - 0.5) * 2, y, order: clamp((x + y) / (w + h), 0, 1), color, role: "glow", seed: seed++ });
        }
      }
    }
    return pts;
  }, []);

  const heartShapePoints = useCallback((w: number, h: number): SimPoint[] => {
    const raw = heartPoints(5, 170);
    const scale = Math.min((w * 0.66) / 32, (h * 0.54) / 34);
    const cx = w / 2, cy = h * 0.45;
    heartCenterRef.current = { x: cx, y: cy };
    return raw.map((p) => {
      const t = clamp((p.x + 16) / 32, 0, 1);
      let color = t < 0.5 ? mixHex("#f43f5e", "#fb7185", t * 2) : mixHex("#fb7185", "#f9a8d4", (t - 0.5) * 2);
      if (p.seedSparkle) color = "#fbbf24";
      return { x: cx + p.x * scale, y: cy + p.y * scale, order: p.order, color, role: "glow" as PointRole, seed: Math.floor(Math.abs(p.x * 37 + p.y * 91)) + 3 };
    });
  }, []);

  /* ── particle assignment ──────────────────────────────────────── */
  const assignTargets = useCallback((pts: SimPoint[], delayScale: number, explode = false) => {
    const parts = particlesRef.current;
    if (!parts.length || !pts.length) return;
    const order = pts.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const elapsed = elapsedRef.current;
    const cx = heartCenterRef.current.x || sizeRef.current.w / 2;
    const cy = heartCenterRef.current.y || sizeRef.current.h / 2;
    parts.forEach((p, i) => {
      const pi = order[i % order.length];
      const pt = pts[pi];
      const dup = i >= order.length;
      p.tx = pt.x + (dup ? (Math.random() - 0.5) * 5 : 0);
      p.ty = pt.y + (dup ? (Math.random() - 0.5) * 5 : 0);
      p.bx = p.tx; p.by = p.ty;
      p.pointIdx = pi;
      const [r, g, b] = hexRgb(pt.color.startsWith("#") ? pt.color : "#ffffff");
      if (pt.color.startsWith("rgb")) {
        const m = pt.color.match(/\d+/g)?.map(Number) ?? [];
        p.tr = m[0] ?? 255; p.tg = m[1] ?? 255; p.tb = m[2] ?? 255;
      } else { p.tr = r; p.tg = g; p.tb = b; }
      p.activeAt = elapsed + pt.order * delayScale + Math.random() * 0.25;
      if (Math.random() < 0.5) p.char = pickChar();
      if (explode) {
        const dx = p.x - cx, dy = p.y - cy;
        const d = Math.max(12, Math.hypot(dx, dy));
        p.vx += (dx / d) * (1.5 + Math.random() * 3);
        p.vy += (dy / d) * (1.5 + Math.random() * 3);
      }
    });
  }, [pickChar]);

  const setupPhase = useCallback((idx: number) => {
    const { w, h } = sizeRef.current;
    if (!w || !h || !particlesRef.current.length) return;
    const phase = ASCII_PHASES[idx];
    const prev = particlesRef.current[0] ? phaseIdxRef.current : -1;
    phaseIdxRef.current = idx;

    const isTree = ["night", "spring", "summer", "autumn", "winter"].includes(phase.id);
    if (isTree) {
      if (!treePointsRef.current) treePointsRef.current = generateTree(w, h);
      const pts = treePointsRef.current;
      if (prev >= 0 && ["night", "spring", "summer", "autumn", "winter"].includes(ASCII_PHASES[prev].id)) {
        // Season change: same tree, colours bloom/fall in place — consistency!
        for (const p of particlesRef.current) {
          const tp = pts[p.pointIdx % pts.length];
          const col = hexRgb(seasonalColor(phase.season, tp.role, tp.seed));
          p.tr = col[0]; p.tg = col[1]; p.tb = col[2];
          p.activeAt = elapsedRef.current; // everyone already home
        }
        // flowers_grew motif: blossoms open in the canopy
        if (phase.id === "spring") {
          for (const p of particlesRef.current) {
            const tp = pts[p.pointIdx % pts.length];
            if (tp.role === "canopy" && Math.random() < 0.3) p.char = Math.random() < 0.7 ? "✿" : "❀";
          }
        }
        return;
      }
      const colored = pts.map((p) => ({ ...p, color: seasonalColor(phase.season, p.role, p.seed) }));
      assignTargets(colored, phase.id === "night" ? 6.5 : 1.6);
      return;
    }
    if (phase.id === "heart") {
      assignTargets(heartShapePoints(w, h), 1.8);
      // flower_heart motif: some letters bloom into flowers
      for (const p of particlesRef.current) {
        if (Math.random() < 0.15) p.char = Math.random() < 0.6 ? "✿" : "❀";
      }
      return;
    }
    // finale: heart explodes, characters re-assemble into the message
    assignTargets(textPoints(w, h), 2.4, true);
    burstAccRef.current = 0;
    for (let i = 0; i < 4; i++) spawnBurst(w * (0.15 + Math.random() * 0.7), h * (0.18 + Math.random() * 0.3));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generateTree, heartShapePoints, textPoints, assignTargets]);

  const spawnBurst = useCallback((x: number, y: number) => {
    const palettes = ["#fbbf24", "#fb7185", "#a78bfa", "#38bdf8", "#34d399", "#f9a8d4"];
    const color = palettes[Math.floor(Math.random() * palettes.length)];
    const n = 42 + Math.floor(Math.random() * 26);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      const sp = 0.7 + Math.random() * 2.6;
      burstsRef.current.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: 60 + Math.random() * 50, char: pickChar(), color,
      });
    }
    if (burstsRef.current.length > 900) burstsRef.current.splice(0, burstsRef.current.length - 900);
  }, [pickChar]);

  const initParticles = useCallback(() => {
    const { w, h } = sizeRef.current;
    if (!w || particlesRef.current.length) return;
    const count = Math.round(clamp((w * h) / 8500, 650, 1350));
    const rand = mulberry32(99);
    particlesRef.current = Array.from({ length: count }, () => {
      const x = rand() * w, y = rand() * h;
      return {
        x, y, vx: 0, vy: 0, hx: x, hy: y, tx: x, ty: y, bx: x, by: y,
        r: 180, g: 180, b: 210, tr: 180, tg: 180, tb: 210,
        char: pickChar(), sizeCat: Math.floor(rand() * 3), alpha: 0.35,
        activeAt: 0, pointIdx: 0, seed: Math.floor(rand() * 100000), spring: 0.028 + rand() * 0.03,
      };
    });
    starsRef.current = Array.from({ length: 110 }, () => ({
      x: rand() * w, y: rand() * h * 0.65, char: pickChar(), phase: rand() * Math.PI * 2, speed: 0.6 + rand() * 1.6,
    }));
  }, [pickChar]);

  /* ── sizing ───────────────────────────────────────────────────── */
  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const apply = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(280, rect.width), h = Math.max(280, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      const resized = sizeRef.current.w > 0 && (Math.abs(sizeRef.current.w - w) > 4 || Math.abs(sizeRef.current.h - h) > 4);
      sizeRef.current = { w, h };
      gradCacheRef.current.clear();
      if (resized) {
        treePointsRef.current = null;
        starsRef.current = [];
        particlesRef.current = [];
      }
      initParticles();
      if (resized && particlesRef.current.length) phaseIdxRef.current = -1;
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [started, initParticles]);

  /* ── main loop ────────────────────────────────────────────────── */
  useEffect(() => {
    if (!started) return;
    let raf = 0;
    let lastT = performance.now();
    let lastUi = 0;
    let animT = 0;

    const bgFor = (ctx: CanvasRenderingContext2D, phaseId: string, w: number, h: number) => {
      const key = `${phaseId}-${Math.round(w)}x${Math.round(h)}`;
      let grad = gradCacheRef.current.get(key);
      if (!grad) {
        grad = ctx.createLinearGradient(0, 0, 0, h);
        const stops: Record<string, [string, string, string]> = {
          night: ["#070418", "#1e1b4b", "#500724"],
          spring: ["#1e1b4b", "#6d28d9", "#be185d"],
          summer: ["#02141d", "#064e3b", "#14532d"],
          autumn: ["#1c0a00", "#7c2d12", "#451a03"],
          winter: ["#020617", "#1e293b", "#334155"],
          heart: ["#160318", "#500724", "#1e1b4b"],
          finale: ["#020617", "#2e1065", "#500724"],
        };
        const s = stops[phaseId] ?? stops.night;
        grad.addColorStop(0, s[0]); grad.addColorStop(0.62, s[1]); grad.addColorStop(1, s[2]);
        gradCacheRef.current.set(key, grad);
      }
      return grad;
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const canvas = canvasRef.current;
      if (!canvas || document.visibilityState !== "visible") { lastT = now; return; }
      const dt = clamp((now - lastT) / 1000, 0, 0.05);
      lastT = now;
      animT += dt;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const { w, h } = sizeRef.current;
      if (!w) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (playingRef.current && !endedRef.current) {
        elapsedRef.current += dt;
        if (elapsedRef.current >= ASCII_FILM_SECONDS) {
          elapsedRef.current = ASCII_FILM_SECONDS;
          endedRef.current = true;
          playingRef.current = false;
          setPlaying(false);
          setEnded(true);
        }
      }
      const { phase, index: phaseIdx } = phaseAt(elapsedRef.current);
      const season: Season = CAPTION_SEASON[phase.id] ?? "night";
      if (phaseIdx !== phaseIdxRef.current) setupPhase(phaseIdx);

      const parts = particlesRef.current;
      if (!parts.length) initParticles();

      /* spawn seasonal fallers */
      const fallCfg: Record<string, { rate: number; chars: string[]; colors: string[]; vy: [number, number] }> = {
        spring: { rate: 13, chars: ["✿", "❀", "•", "."], colors: ["#f9a8d4", "#f472b6", "#fbcfe8"], vy: [22, 48] },
        summer: { rate: 6, chars: [], colors: ["#4ade80", "#a3e635", "#86efac"], vy: [14, 30] },
        autumn: { rate: 16, chars: ["•", "."], colors: ["#fb923c", "#f97316", "#ef4444", "#facc15"], vy: [30, 64] },
        winter: { rate: 24, chars: ["*", ".", "•"], colors: ["#ffffff", "#e2e8f0", "#bae6fd"], vy: [26, 58] },
        night: { rate: 0, chars: [], colors: [], vy: [0, 0] },
      };
      const fc = fallCfg[season];
      if (fc && fc.rate > 0) {
        spawnAccRef.current += dt * fc.rate;
        while (spawnAccRef.current >= 1 && fallersRef.current.length < 230) {
          spawnAccRef.current -= 1;
          fallersRef.current.push({
            x: Math.random() * w, y: -12,
            vy: fc.vy[0] + Math.random() * (fc.vy[1] - fc.vy[0]),
            sway: Math.random() * Math.PI * 2,
            char: fc.chars.length ? fc.chars[Math.floor(Math.random() * fc.chars.length)] : pickChar(),
            color: fc.colors[Math.floor(Math.random() * fc.colors.length)],
            size: 11 + Math.random() * 7, alpha: 0.55 + Math.random() * 0.45,
          });
        }
      }
      /* word floaters in summer/autumn */
      if (phase.id === "summer" || phase.id === "autumn") {
        wordAccRef.current += dt;
        if (wordAccRef.current > 0.85) {
          wordAccRef.current = 0;
          const src = Math.random() < 0.55 && snippetsRef.current.length ? snippetsRef.current : wordsRef.current;
          const word = src[Math.floor(Math.random() * src.length)] ?? "love";
          floatersRef.current.push({
            word: word.slice(0, 26), x: w * (0.08 + Math.random() * 0.84), y: h + 14,
            vy: 20 + Math.random() * 22,
            color: phase.id === "summer" ? "#86efac" : "#fbbf24",
            alpha: 0, size: 12 + Math.random() * 5, seed: Math.random() * 100,
          });
          if (floatersRef.current.length > 26) floatersRef.current.shift();
        }
      }
      /* finale fireworks */
      if (phase.id === "finale") {
        burstAccRef.current += dt;
        if (burstAccRef.current > 2.6) {
          burstAccRef.current = 0;
          spawnBurst(w * (0.12 + Math.random() * 0.76), h * (0.14 + Math.random() * 0.3));
        }
      }

      /* ── draw background ── */
      ctx.fillStyle = bgFor(ctx, phase.id, w, h);
      ctx.fillRect(0, 0, w, h);
      // stars
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const s of starsRef.current) {
        const a = 0.18 + 0.62 * Math.abs(Math.sin(animT * s.speed + s.phase));
        ctx.globalAlpha = a * 0.8;
        ctx.font = `12px ui-monospace, monospace`;
        ctx.fillStyle = "#e0e7ff";
        ctx.fillText(s.char === " " ? "·" : s.char, s.x, s.y);
      }
      // moon
      const moonA = phase.id === "finale" ? 0.35 : 0.9;
      const mx = w * 0.87, my = h * 0.13, mr = Math.min(w, h) * 0.035 + 8;
      ctx.globalAlpha = moonA;
      const mg = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 2.6);
      mg.addColorStop(0, "rgba(254,243,199,0.5)"); mg.addColorStop(1, "rgba(254,243,199,0)");
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, mr * 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(214,178,94,0.35)";
      ctx.beginPath(); ctx.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + mr * 0.25, my + mr * 0.3, mr * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      // heart glow
      if (phase.id === "heart" || phase.id === "finale") {
        const hg = ctx.createRadialGradient(w / 2, h * 0.44, 10, w / 2, h * 0.44, Math.min(w, h) * 0.55);
        hg.addColorStop(0, "rgba(244,63,94,0.28)"); hg.addColorStop(1, "rgba(244,63,94,0)");
        ctx.fillStyle = hg; ctx.fillRect(0, 0, w, h);
      }
      // ground shadow in tree scenes
      if (["night", "spring", "summer", "autumn", "winter"].includes(phase.id)) {
        ctx.fillStyle = "rgba(2,6,16,0.55)";
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.955, w * 0.46, h * 0.035, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      /* ── update + draw particles ── */
      const heartBeat = phase.id === "heart"
        ? 1 + 0.05 * Math.pow(Math.max(0, Math.sin(animT * 4.4)), 3)
        : 1;
      const hc = heartCenterRef.current;
      const fontSizes = [Math.max(11, Math.min(w, h) / 52), Math.max(12, Math.min(w, h) / 44), Math.max(13, Math.min(w, h) / 36)];
      for (const fs of fontSizes) ctx.font = `${fs}px ui-monospace, SFMono-Regular, Menlo, monospace`;

      for (const p of parts) {
        let tx = p.tx, ty = p.ty;
        if (phase.id === "heart") { tx = hc.x + (p.bx - hc.x) * heartBeat; ty = hc.y + (p.by - hc.y) * heartBeat; }
        if (elapsedRef.current < p.activeAt) {
          // still travelling in from the dark — drifts to its halo home
          p.vx += (p.hx - p.x) * 0.006; p.vy += (p.hy - p.y) * 0.006;
          p.vx *= 0.94; p.vy *= 0.94;
          p.alpha += (0.3 - p.alpha) * 0.05;
        } else {
          p.vx += (tx - p.x) * p.spring;
          p.vy += (ty - p.y) * p.spring;
          p.vx *= 0.865; p.vy *= 0.865;
          p.x += p.vx + Math.sin(animT * 1.7 + p.seed) * 0.12;
          p.y += p.vy + Math.cos(animT * 1.4 + p.seed * 1.3) * 0.1;
          p.alpha += (1 - p.alpha) * 0.08;
          if (Math.random() < dt * 0.7) p.char = pickChar(); // the text keeps typing itself
          // continue below without double-moving
          p.r += (p.tr - p.r) * 0.07; p.g += (p.tg - p.g) * 0.07; p.b += (p.tb - p.b) * 0.07;
          ctx.font = `${fontSizes[p.sizeCat]}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = `rgb(${Math.round(p.r)},${Math.round(p.g)},${Math.round(p.b)})`;
          ctx.fillText(p.char, p.x, p.y);
          continue;
        }
        p.x += p.vx; p.y += p.vy;
        p.r += (p.tr - p.r) * 0.07; p.g += (p.tg - p.g) * 0.07; p.b += (p.tb - p.b) * 0.07;
        ctx.font = `${fontSizes[p.sizeCat]}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.globalAlpha = p.alpha * (0.7 + 0.3 * Math.sin(animT * 2 + p.seed));
        ctx.fillStyle = `rgb(${Math.round(p.r)},${Math.round(p.g)},${Math.round(p.b)})`;
        ctx.fillText(p.char, p.x, p.y);
      }
      ctx.globalAlpha = 1;

      /* fireflies (night/spring/summer) */
      if (season === "night" || season === "spring" || season === "summer") {
        ctx.font = `13px ui-monospace, monospace`;
        parts.slice(0, 26).forEach((p, i) => {
          const fx = w * 0.5 + Math.sin(animT * (0.35 + (i % 5) * 0.09) + p.seed) * w * 0.3;
          const fy = h * 0.78 + Math.cos(animT * (0.5 + (i % 4) * 0.11) + p.seed * 2) * h * 0.1;
          ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(animT * 1.8 + p.seed * 3));
          ctx.fillStyle = "#fde68a";
          ctx.fillText("✦", fx, fy);
        });
        ctx.globalAlpha = 1;
      }

      /* fallers */
      fallersRef.current = fallersRef.current.filter((f) => f.y < h + 24);
      for (const f of fallersRef.current) {
        f.y += f.vy * dt;
        f.x += Math.sin(animT * 1.6 + f.sway) * 0.7;
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = f.color;
        ctx.font = `${f.size}px ui-monospace, monospace`;
        ctx.fillText(f.char, f.x, f.y);
      }
      ctx.globalAlpha = 1;

      /* bursts */
      burstsRef.current = burstsRef.current.filter((b) => b.life < b.max);
      for (const b of burstsRef.current) {
        b.life += dt * 60;
        b.x += b.vx; b.y += b.vy; b.vy += 0.045; b.vx *= 0.985;
        ctx.globalAlpha = clamp(1 - b.life / b.max, 0, 1);
        ctx.fillStyle = b.color;
        ctx.font = `13px ui-monospace, monospace`;
        ctx.fillText(b.char, b.x, b.y);
      }
      ctx.globalAlpha = 1;

      /* word floaters */
      floatersRef.current = floatersRef.current.filter((f) => f.y > -30);
      for (const f of floatersRef.current) {
        f.y -= f.vy * dt;
        const prog = clamp(1 - f.y / h, 0, 1);
        f.alpha = Math.sin(Math.min(1, prog) * Math.PI) * 0.85;
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = f.color;
        ctx.font = `italic 600 ${f.size}px Georgia, serif`;
        ctx.fillText(f.word, f.x + Math.sin(animT + f.seed) * 8, f.y);
      }
      ctx.globalAlpha = 1;

      if (now - lastUi > 180) {
        lastUi = now;
        setElapsedUi(elapsedRef.current);
        setPhaseUi(phaseIdx);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, setupPhase, pickChar, initParticles, spawnBurst]);

  const seekTo = useCallback((sec: number) => {
    elapsedRef.current = clamp(sec, 0, ASCII_FILM_SECONDS);
    phaseIdxRef.current = -1;
    endedRef.current = elapsedRef.current >= ASCII_FILM_SECONDS;
    setEnded(endedRef.current);
    if (endedRef.current) { playingRef.current = false; setPlaying(false); }
    setElapsedUi(elapsedRef.current);
  }, []);

  const togglePlay = useCallback((v?: boolean) => {
    const next = v ?? !playingRef.current;
    playingRef.current = next;
    setPlaying(next);
    if (next && endedRef.current) { seekTo(0); playingRef.current = true; setPlaying(true); }
  }, [seekTo]);

  const startFilm = useCallback(() => {
    initParticles();
    elapsedRef.current = 0;
    phaseIdxRef.current = -1;
    endedRef.current = false;
    setEnded(false);
    setStarted(true);
    playingRef.current = true;
    setPlaying(true);
  }, [initParticles]);

  const phase = ASCII_PHASES[phaseUi];
  const mineName = data.mine?.name ?? "You";
  const theirName = data.theirs?.name ?? "Your Love";
  const year = new Date().getFullYear();

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[120] bg-black flex flex-col select-none overflow-hidden">
      {!started ? (
        /* ── POSTER ── */
        <div className="relative flex-1 flex items-center justify-center px-5 py-8 overflow-y-auto" style={{ background: "linear-gradient(170deg,#020617 0%,#0f1f14 45%,#1e1b4b 100%)" }}>
          <button onClick={onClose} aria-label="Close ASCII film" className="absolute top-3 right-3 z-20 h-9 w-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white active:scale-90 transition"><X size={17} /></button>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 110, damping: 18 }} className="w-full max-w-sm rounded-3xl border border-emerald-300/25 bg-black/55 backdrop-blur px-6 py-7 text-center shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]">
            <p className="text-emerald-300/80 text-[10px] font-bold tracking-[0.35em] uppercase font-mono">◆ formflux ◆ an ascii love story</p>
            <pre className="mt-4 font-mono text-[12px] leading-[1.15] whitespace-pre" aria-hidden="true">
              {POSTER_ART.map((line, i) => <div key={i} style={{ color: line.color }}>{line.text}</div>)}
            </pre>
            <h2 className="text-3xl font-black text-white mt-4 font-mono tracking-tight">THE WORDS<br />WE LIVED BY</h2>
            <p className="text-white/60 text-sm mt-3 leading-relaxed">
              Every character is a real letter from your {year} texts.<br />
              Watch them grow a tree, live through seasons,<br />bloom into a heart… and spell the New Year.
            </p>
            <div className="flex flex-wrap justify-center gap-1.5 mt-4">
              <span className="rounded-full bg-emerald-400/15 border border-emerald-300/30 px-2.5 py-1 text-[11px] font-bold text-emerald-200 font-mono">{stats.distinct || "—"} characters</span>
              <span className="rounded-full bg-rose-400/15 border border-rose-300/30 px-2.5 py-1 text-[11px] font-bold text-rose-200 font-mono">{stats.messages ? `${stats.messages.toLocaleString()} messages` : `${data.totalMessages.toLocaleString()} total`}</span>
              <span className="rounded-full bg-amber-400/15 border border-amber-300/30 px-2.5 py-1 text-[11px] font-bold text-amber-200 font-mono">{fmt(ASCII_FILM_SECONDS)} · silent film</span>
            </div>
            {isDemo && <p className="text-[11px] text-amber-200/70 mt-3">Demo preview — sign in and your own words star in it 💌</p>}
            <button onClick={startFilm} className="mt-6 inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-rose-500 px-7 py-3.5 text-white font-black text-base shadow-lg shadow-emerald-950/60 active:scale-95 transition font-mono">
              <Play size={18} className="fill-white" /> ▶ Play the film
            </button>
            <p className="text-white/30 text-[11px] mt-4 font-mono">inspired by FORM//FLUX — there, code types itself into sculptures; here, your words do.</p>
          </motion.div>
        </div>
      ) : (
        <>
          {/* ── STAGE ── */}
          <div ref={wrapRef} className="relative flex-1 min-h-0 overflow-hidden">
            <canvas ref={canvasRef} className="absolute inset-0" aria-label="ASCII animation of a tree made of letters from your 2026 messages" />
            {/* letterbox top */}
            <div className="absolute top-0 left-0 right-0 h-[6.5%] bg-black z-10 flex items-end justify-center pb-1.5 pointer-events-none">
              <span className="text-[9px] font-black tracking-[0.35em] uppercase text-emerald-200/60 font-mono">◆ {phase.label} · {fmt(elapsedUi)} / {fmt(ASCII_FILM_SECONDS)}</span>
            </div>
            <button onClick={onClose} aria-label="Close film" className="absolute top-2 right-3 z-20 h-8 w-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white active:scale-90 transition"><X size={15} /></button>
            {/* caption */}
            <div className="absolute left-0 right-0 bottom-[10%] z-10 text-center px-8 pointer-events-none">
              <AnimatePresence mode="wait">
                {phase.id === "finale" ? (
                  <motion.div key="fin" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 1.6 }}>
                    <p className="text-white font-bold text-sm sm:text-base drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">{mineName} & {theirName}</p>
                    <p className="text-white/55 text-[11px] mt-1 font-mono">made of every word you said in {year} 💌</p>
                  </motion.div>
                ) : phase.caption ? (
                  <motion.p key={phase.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="text-white/95 text-base sm:text-lg italic drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]" style={{ fontFamily: "Georgia, serif" }}>
                    {phase.caption}
                  </motion.p>
                ) : null}
              </AnimatePresence>
            </div>
            {/* paused veil */}
            {!playing && !ended && (
              <button onClick={() => togglePlay(true)} aria-label="Resume film" className="absolute inset-0 z-10 flex items-center justify-center bg-black/25">
                <motion.span initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="h-20 w-20 rounded-full bg-black/60 backdrop-blur border border-emerald-200/40 flex items-center justify-center">
                  <Play size={30} className="text-emerald-200 fill-emerald-200 ml-1" />
                </motion.span>
              </button>
            )}
            {/* the end card */}
            {ended && (
              <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="absolute left-0 right-0 bottom-[13%] z-20 flex flex-wrap justify-center gap-2.5 px-4">
                <button onClick={() => { seekTo(0); playingRef.current = true; setPlaying(true); }} className="px-4 h-11 rounded-2xl bg-white/12 backdrop-blur border border-white/25 text-white font-bold text-sm flex items-center gap-1.5 active:scale-95 transition"><RotateCcw size={15} /> Replay film</button>
                <button onClick={() => { onClose(); onCelebrate?.(); }} className="px-4 h-11 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 text-white font-black text-sm flex items-center gap-1.5 shadow-lg shadow-rose-950/50 active:scale-95 transition"><Sparkles size={16} /> Midnight Fireworks</button>
                <button onClick={() => { onClose(); onCapsule?.(); }} className="px-4 h-11 rounded-2xl bg-white text-rose-900 font-black text-sm active:scale-95 transition">💌 Seal a Letter</button>
              </motion.div>
            )}
            {/* seek rail */}
            <div
              className="absolute bottom-0 left-0 right-0 z-10 h-5 flex items-end cursor-pointer"
              role="slider" aria-label="Seek film" aria-valuemin={0} aria-valuemax={ASCII_FILM_SECONDS} aria-valuenow={Math.round(elapsedUi)}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                seekTo(((e.clientX - r.left) / r.width) * ASCII_FILM_SECONDS);
              }}
            >
              <div className="relative h-[3px] w-full bg-white/15">
                <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-300 via-amber-300 to-rose-400" style={{ width: `${(elapsedUi / ASCII_FILM_SECONDS) * 100}%` }} />
              </div>
            </div>
          </div>

          {/* ── CONTROLS ── */}
          <div className="h-14 shrink-0 bg-black border-t border-white/10 px-3 flex items-center gap-2.5">
            <button onClick={() => seekTo(phaseStart(Math.max(0, phaseUi - 1)))} aria-label="Previous scene" className="h-9 w-9 rounded-full bg-white/8 border border-white/12 flex items-center justify-center text-white/80 active:scale-90 transition"><SkipBack size={15} /></button>
            <button onClick={() => togglePlay()} aria-label={playing ? "Pause film" : "Play film"} className="h-10 w-10 rounded-full bg-gradient-to-br from-emerald-400 to-rose-500 flex items-center justify-center text-white active:scale-90 transition shadow-lg shadow-rose-950/50">
              {playing ? <Pause size={17} /> : <Play size={17} className="fill-white ml-0.5" />}
            </button>
            <button onClick={() => seekTo(phaseStart(Math.min(ASCII_PHASES.length - 1, phaseUi + 1)))} aria-label="Next scene" className="h-9 w-9 rounded-full bg-white/8 border border-white/12 flex items-center justify-center text-white/80 active:scale-90 transition"><SkipForward size={15} /></button>
            <span className="text-emerald-200/80 text-xs font-bold tabular-nums font-mono ml-1">{fmt(elapsedUi)}</span>
            <span className="flex-1 text-center text-[10px] font-black tracking-[0.25em] uppercase text-white/45 font-mono truncate">{phase.label}</span>
            <span className="text-white/30 text-[11px] tabular-nums font-mono hidden sm:block">/ {fmt(ASCII_FILM_SECONDS)}</span>
          </div>
        </>
      )}
    </motion.div>
  );
};

export default AsciiLoveStory;
