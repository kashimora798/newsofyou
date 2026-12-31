import React from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";

/** Dashboard entry for the auto-generated chat journal. */
const JournalCard: React.FC = () => {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => navigate("/journal")}
      className="home-card home-interactive home-journal w-full p-4 sm:p-5 text-left"
    >
      <div className="flex items-center gap-4">
        {/* Compact cloth-bound book thumbnail */}
        <div className="relative h-[68px] w-[50px] shrink-0" style={{ perspective: 320 }} aria-hidden="true">
          <div
            className="absolute inset-0 rounded-r-[4px] rounded-l-[2px] bg-[#FBF7EF] border border-[#E2D9C8]"
            style={{ transform: "translateX(3px)" }}
          >
            <div className="mx-1.5 mt-2.5 space-y-1.5">
              <div className="h-px w-[78%] bg-[#C9BCA6]" />
              <div className="h-px w-[64%] bg-[#C9BCA6]" />
              <div className="h-px w-[72%] bg-[#C9BCA6]" />
              <div className="h-px w-[52%] bg-[#C9BCA6]" />
            </div>
          </div>
          <div className="home-book-cover absolute inset-0 rounded-r-[5px] rounded-l-[2px] bg-[#5E2433] border border-[#491B27]">
            <div className="absolute inset-y-0 left-[5px] w-px bg-white/15" />
            <div className="absolute inset-[6px] left-[9px] rounded-[2px] border border-[#E7D4B5]/40" />
            <div className="absolute inset-x-[15px] top-1/2 -translate-y-1/2 space-y-1.5">
              <div className="h-px w-full bg-[#E7D4B5]/55" />
              <div className="mx-auto h-px w-[60%] bg-[#E7D4B5]/40" />
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
            Our Journal
          </h3>
          <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
            Conversations gathered by month with photos and voice notes.
          </p>
        </div>

        <ChevronRight className="home-hero-chevron h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      </div>
    </button>
  );
};

export default JournalCard;
