import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, ChevronRight } from "lucide-react";
import { useNewYearCountdown } from "@/hooks/useNewYearCountdown";
import { isNewYearSeason, compactCountdown } from "@/lib/newYear";

/**
 * Home banner for the New Year window (Dec 20 – Jan 7):
 * live countdown chip → opens the full /new-year experience.
 * Renders nothing outside the season.
 */
const NewYearBanner: React.FC = () => {
  const navigate = useNavigate();
  const parts = useNewYearCountdown();

  if (!isNewYearSeason(new Date())) return null;

  return (
    <motion.button
      onClick={() => navigate("/new-year")}
      whileTap={{ scale: 0.98 }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative w-full rounded-2xl p-4 overflow-hidden text-left"
      style={{ background: "linear-gradient(120deg,#1e1b4b 0%,#4c1d95 45%,#be185d 80%,#f59e0b 115%)" }}
    >
      <motion.div
        className="absolute inset-0 opacity-40"
        style={{ background: "linear-gradient(110deg,transparent 30%,rgba(255,255,255,0.4) 50%,transparent 70%)" }}
        animate={{ x: ["-120%", "120%"] }}
        transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 1.6 }}
      />
      <div className="relative z-10 flex items-center gap-3">
        <motion.div
          animate={{ rotate: [0, 14, -14, 0], scale: [1, 1.12, 1] }}
          transition={{ duration: 2.6, repeat: Infinity }}
          className="h-11 w-11 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center shrink-0"
        >
          <Sparkles className="h-6 w-6 text-amber-200" />
        </motion.div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-sm">New Year Midnight · {parts.targetYear} 🎆</p>
          <p className="text-white/80 text-[11px] mt-0.5 truncate">
            {parts.celebrating ? "It's midnight — celebrate together!" : "Fireworks, your 2026 Wrapped & a sealed letter await"}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-black/30 backdrop-blur px-2.5 py-1 text-[11px] font-black text-amber-200 tabular-nums">
          {compactCountdown(parts)}
        </span>
        <ChevronRight className="h-5 w-5 text-white/80 shrink-0" />
      </div>
    </motion.button>
  );
};

export default NewYearBanner;
