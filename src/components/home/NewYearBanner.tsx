import React from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, ChevronRight } from "lucide-react";
import { useNewYearCountdown } from "@/hooks/useNewYearCountdown";
import { isNewYearSeason, compactCountdown } from "@/lib/newYear";

/**
 * Seasonal New Year invitation card (Dec 20 – Jan 7).
 * Deliberate midnight surface echoing the cinema experience at /new-year.
 */
const NewYearBanner: React.FC = () => {
  const navigate = useNavigate();
  const parts = useNewYearCountdown();
  const now = new Date();

  if (!isNewYearSeason(now)) return null;

  return (
    <div className="w-full rounded-2xl bg-[#111014] px-4 py-3.5 sm:px-5 sm:py-4 text-[#FAFAFA]">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/new-year")}
          className="home-btn-press flex min-w-0 flex-1 items-center gap-3 text-left rounded-xl"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
            <Sparkles className="h-[18px] w-[18px] text-[#FAFAFA]" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold tracking-[-0.015em] text-[#FAFAFA] truncate">
              New Year · {parts.targetYear}
            </p>
            <p className="mt-0.5 text-[12.5px] text-zinc-400 tabular-nums truncate">
              {compactCountdown(parts)}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={() => navigate("/new-year?film=1")}
          className="home-btn-press h-10 shrink-0 rounded-full bg-[#FAFAFA] px-4 text-[13px] font-semibold text-[#111014]"
        >
          Surprise
        </button>
      </div>
    </div>
  );
};

export default NewYearBanner;
