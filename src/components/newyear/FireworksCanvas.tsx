import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export interface FireworksHandle {
  launch: (xNorm?: number, yNorm?: number) => void;
  barrage: (count?: number) => void;
}

const PALETTES: string[][] = [
  ["#fbbf24", "#f59e0b", "#fff7ed", "#fde68a"],
  ["#fb7185", "#e11d48", "#fda4af", "#fff1f2"],
  ["#a78bfa", "#7c3aed", "#ddd6fe", "#ede9fe"],
  ["#38bdf8", "#0284c7", "#bae6fd", "#f0f9ff"],
  ["#34d399", "#059669", "#a7f3d0", "#ffffff"],
  ["#f472b6", "#ec4899", "#fbcfe8", "#fdf2f8"],
];

const WARM_PALETTES: string[][] = [
  ["#f3d58d", "#d4af63", "#fff5de", "#b8893a"],
  ["#e8b89a", "#c98686", "#fdf0e6", "#d89c7f"],
  ["#fcebc2", "#e5be73", "#fffaf0", "#d4a652"],
  ["#dfa7a7", "#f0cfa0", "#fff4ea", "#b86b6b"],
];

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; size: number; color: string;
}
interface Rocket {
  x: number; y: number; ty: number; vy: number; palette: string[];
}

/**
 * Lightweight canvas fireworks. Tap-to-launch friendly, DPR-aware,
 * pauses when the tab is hidden. Exposes launch()/barrage() via ref.
 */
const FireworksCanvas = forwardRef<FireworksHandle, { className?: string; paletteMode?: "default" | "warm" }>(function FireworksCanvas({ className, paletteMode = "default" }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rocketsRef = useRef<Rocket[]>([]);
  const partsRef = useRef<Particle[]>([]);
  const rafRef = useRef<number>(0);
  const modeRef = useRef(paletteMode);
  modeRef.current = paletteMode;

  const launch = (xNorm = Math.random(), yNorm = 0.25 + Math.random() * 0.35) => {
    const c = canvasRef.current;
    if (!c || c.clientWidth === 0) return;
    const bank = modeRef.current === "warm" ? WARM_PALETTES : PALETTES;
    const palette = bank[Math.floor(Math.random() * bank.length)];
    rocketsRef.current.push({
      x: xNorm * c.clientWidth,
      y: c.clientHeight + 8,
      ty: yNorm * c.clientHeight,
      vy: -(c.clientHeight * (0.012 + Math.random() * 0.005)),
      palette,
    });
  };

  const barrage = (count = 8) => {
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => launch(Math.random(), 0.15 + Math.random() * 0.45), i * 240);
    }
  };

  useImperativeHandle(ref, () => ({ launch, barrage }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, canvas.clientWidth * dpr);
      canvas.height = Math.max(1, canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const explode = (x: number, y: number, palette: string[]) => {
      const heart = Math.random() < 0.18;
      const n = 70 + Math.floor(Math.random() * 50);
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        let vx: number, vy: number;
        if (heart) {
          vx = 16 * Math.pow(Math.sin(t), 3) * 0.11;
          vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.11;
        } else {
          const angle = t + (Math.random() - 0.5) * 0.2;
          const speed = 1.4 + Math.random() * 3.6;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        }
        partsRef.current.push({
          x, y, vx, vy,
          life: 0, maxLife: 55 + Math.random() * 45,
          size: 1.6 + Math.random() * 2.2,
          color: palette[Math.floor(Math.random() * palette.length)],
        });
      }
    };

    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);
      if (document.visibilityState !== "visible") return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      rocketsRef.current = rocketsRef.current.filter((r) => {
        r.y += r.vy;
        r.x += 0.3;
        if (r.y <= r.ty) {
          explode(r.x, r.y, r.palette);
          return false;
        }
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = r.palette[0];
        ctx.shadowColor = r.palette[0];
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;
        return true;
      });

      partsRef.current = partsRef.current.filter((p) => {
        p.life++;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.vx *= 0.985;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.7), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        return p.life < p.maxLife && p.y < h + 20;
      });
    };
    loop();

    return () => {
      cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
});

export default FireworksCanvas;
