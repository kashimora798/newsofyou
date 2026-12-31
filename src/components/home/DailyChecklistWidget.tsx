import React from "react";
import { useNavigate } from "react-router-dom";
import { useDailyChecklist } from "@/hooks/useDailyChecklist";
import { usePartner } from "@/hooks/usePartner";
import { useAuth } from "@/contexts/AuthContext";
import { CheckSquare, ChevronRight } from "lucide-react";

const DailyChecklistWidget: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const partner = usePartner(user?.id);
  const { myProgress, partnerProgress } = useDailyChecklist(new Date());

  const partnerName = partner?.name?.trim() || "Partner";
  const myPct = myProgress.total > 0 ? Math.round((myProgress.completed / myProgress.total) * 100) : 0;
  const partnerPct =
    partnerProgress.total > 0 ? Math.round((partnerProgress.completed / partnerProgress.total) * 100) : 0;

  return (
    <button
      type="button"
      onClick={() => navigate("/daily-checklist")}
      className="home-card home-interactive w-full p-4 sm:p-5 text-left"
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckSquare className="h-[17px] w-[17px] text-muted-foreground" strokeWidth={1.75} />
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Daily checklist
          </h3>
        </div>
        <ChevronRight className="home-hero-chevron h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-1">
            <span className="text-[13px] font-medium text-foreground">You</span>
            <span className="text-[12px] text-muted-foreground tabular-nums">{myPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full w-full rounded-full bg-primary"
              style={{
                transform: `translateX(-${100 - myPct}%)`,
                transition: "transform 300ms cubic-bezier(0.23, 1, 0.32, 1)",
              }}
            />
          </div>
          <span className="mt-1.5 block text-[12px] text-muted-foreground tabular-nums">
            {myProgress.completed} of {myProgress.total} done
          </span>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-1">
            <span className="text-[13px] font-medium text-foreground truncate">{partnerName}</span>
            <span className="text-[12px] text-muted-foreground tabular-nums">{partnerPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full w-full rounded-full bg-foreground/60"
              style={{
                transform: `translateX(-${100 - partnerPct}%)`,
                transition: "transform 300ms cubic-bezier(0.23, 1, 0.32, 1)",
              }}
            />
          </div>
          <span className="mt-1.5 block text-[12px] text-muted-foreground tabular-nums">
            {partnerProgress.completed} of {partnerProgress.total} done
          </span>
        </div>
      </div>
    </button>
  );
};

export default DailyChecklistWidget;
