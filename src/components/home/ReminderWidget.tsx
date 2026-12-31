import React from "react";
import { useNavigate } from "react-router-dom";
import { useReminders } from "@/hooks/useReminders";
import { Bell, ChevronRight } from "lucide-react";
import { format, parseISO, isPast } from "date-fns";

const ReminderWidget: React.FC = () => {
  const { reminders } = useReminders();
  const navigate = useNavigate();

  const active = reminders.filter((r) => !r.is_completed);
  const overdue = active.filter((r) => isPast(parseISO(r.remind_at)));
  const upcoming = active.filter((r) => !isPast(parseISO(r.remind_at))).slice(0, 2);

  if (active.length === 0) return null;

  return (
    <button
      type="button"
      onClick={() => navigate("/reminders")}
      className="home-card home-interactive w-full p-4 sm:p-5 text-left"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-[17px] w-[17px] text-muted-foreground" strokeWidth={1.75} />
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Reminders
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {overdue.length > 0 && (
            <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11.5px] font-medium text-destructive tabular-nums">
              {overdue.length} overdue
            </span>
          )}
          <ChevronRight className="home-hero-chevron h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
        </div>
      </div>

      {upcoming.length > 0 && (
        <div className="divide-y divide-border/70">
          {upcoming.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[14px] text-foreground">
                {r.title}
              </span>
              <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums">
                {format(parseISO(r.remind_at), "MMM d")}
              </span>
            </div>
          ))}
        </div>
      )}

      {active.length > upcoming.length && (
        <p className="mt-1.5 text-[12px] font-medium text-primary tabular-nums">
          +{active.length - upcoming.length} more
        </p>
      )}
    </button>
  );
};

export default ReminderWidget;
