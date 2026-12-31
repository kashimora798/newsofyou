import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, ChevronRight } from "lucide-react";
import { useNewYearCountdown } from "@/hooks/useNewYearCountdown";
import { isNewYearSeason, compactCountdown } from "@/lib/newYear";

/**
 * Clean mobile-first New Year banner on Home (Dec 20 – Jan 7).
 * One focused Surprise button launches the full experience; tapping the row
 * opens the New Year lobby and full photo archive.
 */
const NewYearBanner: React.FC = () => {
  const navigate = useNavigate();
  const parts = useNewYearCountdown();
  const now = new Date();

  if (!isNewYearSeason(now)) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
      className="w-full rounded-2xl border border-white/10 bg-[#0E0E12] px-4 py-3.5 text-left"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/new-year")}
          className="flex flex-1 min-w-0 items-center gap-3 text-left touch-manipulation select-none active:opacity-80 transition-opacity"
        >
          <div className="h-10 w-10 rounded-xl bg-white/[0.08] flex items-center justify-center shrink-0">
            <Sparkles className="h-4.5 w-4.5 text-[#FAFAFA]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#FAFAFA] truncate">
              New Year · {parts.targetYear}
            </p>
            <p className="text-[12px] text-zinc-400 tabular-nums mt-0.5 truncate">
              {compactCountdown(parts)}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/new-year?film=1")}
          className="shrink-0 h-10 px-4 rounded-full bg-[#FAFAFA] text-[#09090B] text-[13px] font-semibold touch-manipulation select-none transition-transform duration-150 ease-out active:scale-[0.96]"
        >
          Surprise
        </button>
      </div>
    </motion.div>
  );
};

export default NewYearBanner;
