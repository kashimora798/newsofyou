import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, ChevronRight } from "lucide-react";
import {
  isAnniversaryWindow,
  isAnniversaryToday,
  daysUntilAnniversary,
  yearsTogether,
  ordinal,
  hasAutoLaunchedThisSession,
  markAutoLaunched,
} from "@/lib/anniversary";

/**
 * Surfaces "Our Year Wrapped" during the anniversary window,
 * and auto-launches once per anniversary date on the day itself.
 */
const AnniversaryBanner: React.FC = () => {
  const navigate = useNavigate();
  const inWindow = isAnniversaryWindow();
  const today = isAnniversaryToday();

  useEffect(() => {
    if (today && !hasAutoLaunchedThisSession()) {
      markAutoLaunched();
      navigate("/wrapped");
    }
  }, [today, navigate]);

  if (!inWindow) return null;

  const years = yearsTogether();
  const until = daysUntilAnniversary();
  const yearLabel = years >= 1 ? `${ordinal(years)} anniversary` : "1 year together";

  const subtitle = today
    ? "Today is the day — relive your year together."
    : until <= 7 && until > 0
      ? `${until} day${until === 1 ? "" : "s"} until your anniversary.`
      : "Relive your year together.";

  return (
    <button
      type="button"
      onClick={() => navigate("/wrapped")}
      className="home-btn-press w-full rounded-2xl bg-[#3B1E3E] px-4 py-3.5 sm:px-5 sm:py-4 text-left text-[#FAF7FA]"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12">
          <Sparkles className="h-[18px] w-[18px] text-[#FAF7FA]" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold tracking-[-0.015em] text-[#FAF7FA] truncate">
            Our Year Wrapped · {yearLabel}
          </p>
          <p className="mt-0.5 text-[12.5px] text-white/75 truncate">{subtitle}</p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-white/70" strokeWidth={1.75} />
      </div>
    </button>
  );
};

export default AnniversaryBanner;
