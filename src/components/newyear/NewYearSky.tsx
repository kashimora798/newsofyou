import React, { useMemo } from "react";
import { motion } from "framer-motion";
import fullMoon from "@/assets/moon/full_moon.png";

/**
 * The Midnight Sky backdrop for /new-year:
 * indigo→violet gradient, twinkling stars, full moon, aurora wash,
 * gentle snowfall, rising lanterns and a city/rooftop silhouette.
 * Pure CSS/framer — no images to load except the app's own moon.
 */
const NewYearSky: React.FC = () => {
  const stars = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        top: Math.random() * 62,
        size: 1 + Math.random() * 2.2,
        delay: Math.random() * 3,
        dur: 1.6 + Math.random() * 2.4,
      })),
    []
  );
  const snow = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 2 + Math.random() * 4,
        dur: 7 + Math.random() * 9,
        delay: -Math.random() * 12,
        drift: 18 + Math.random() * 30,
      })),
    []
  );
  const lanterns = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        id: i,
        left: 6 + i * 19 + Math.random() * 6,
        size: 16 + Math.random() * 14,
        dur: 16 + Math.random() * 10,
        delay: -Math.random() * 18,
      })),
    []
  );

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Sky gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #020617 0%, #1e1b4b 38%, #4c1d95 68%, #831843 100%)",
        }}
      />
      {/* Aurora wash */}
      <motion.div
        className="absolute -top-1/4 left-[-20%] right-[-20%] h-[55%] rounded-[100%]"
        style={{
          background:
            "radial-gradient(ellipse at 30% 40%, rgba(52,211,153,0.28), transparent 60%), radial-gradient(ellipse at 70% 30%, rgba(167,139,250,0.32), transparent 60%), radial-gradient(ellipse at 50% 80%, rgba(56,189,248,0.18), transparent 65%)",
          filter: "blur(10px)",
        }}
        animate={{ x: [0, 24, 0], opacity: [0.75, 1, 0.75] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Stars */}
      {stars.map((s) => (
        <motion.span
          key={s.id}
          className="absolute rounded-full bg-white"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size }}
          animate={{ opacity: [0.15, 1, 0.25] }}
          transition={{ duration: s.dur, delay: s.delay, repeat: Infinity }}
        />
      ))}
      {/* Full moon with halo */}
      <div className="absolute right-[8%] top-[7%] w-20 h-20 sm:w-24 sm:h-24">
        <div className="absolute inset-[-45%] rounded-full bg-amber-100/20 blur-2xl" />
        <motion.img
          src={fullMoon}
          alt=""
          className="relative w-full h-full object-contain drop-shadow-[0_0_18px_rgba(253,230,138,0.55)]"
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      {/* Snowfall */}
      {snow.map((f) => (
        <motion.span
          key={f.id}
          className="absolute top-[-3%] rounded-full bg-white/85"
          style={{ left: `${f.left}%`, width: f.size, height: f.size }}
          animate={{ y: ["0vh", "108vh"], x: [0, f.drift, 0] }}
          transition={{ duration: f.dur, delay: f.delay, repeat: Infinity, ease: "linear" }}
        />
      ))}
      {/* Rising lanterns */}
      {lanterns.map((l) => (
        <motion.div
          key={l.id}
          className="absolute bottom-[-6%]"
          style={{ left: `${l.left}%` }}
          animate={{ y: ["0vh", "-112vh"], x: [0, 14, -10, 0], opacity: [0, 1, 1, 0.9] }}
          transition={{ duration: l.dur, delay: l.delay, repeat: Infinity, ease: "linear" }}
        >
          <div
            className="rounded-[45%] bg-gradient-to-b from-amber-200 to-orange-400 shadow-[0_0_22px_rgba(251,191,36,0.75)]"
            style={{ width: l.size, height: l.size * 1.25 }}
          />
        </motion.div>
      ))}
      {/* Rooftop / skyline silhouette */}
      <svg className="absolute bottom-0 left-0 w-full text-black/70" viewBox="0 0 1440 170" preserveAspectRatio="none" style={{ height: 130 }}>
        <path
          fill="currentColor"
          d="M0,170 L0,120 L90,120 L90,88 L170,88 L170,132 L260,132 L260,70 L330,96 L400,64 L470,108 L540,84 L620,128 L700,92 L790,118 L870,66 L950,104 L1030,80 L1110,124 L1190,90 L1270,112 L1350,78 L1440,104 L1440,170 Z"
        />
      </svg>
      {/* Warm windows */}
      <div className="absolute bottom-[13%] left-[12%] h-1.5 w-1.5 rounded-sm bg-amber-300/90" />
      <div className="absolute bottom-[19%] left-[38%] h-1.5 w-1.5 rounded-sm bg-amber-200/80" />
      <div className="absolute bottom-[11%] left-[64%] h-1.5 w-1.5 rounded-sm bg-amber-300/90" />
      <div className="absolute bottom-[16%] left-[84%] h-1.5 w-1.5 rounded-sm bg-yellow-200/80" />
    </div>
  );
};

export default NewYearSky;
