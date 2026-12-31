import React from "react";
import { useNavigate } from "react-router-dom";
import { useSharedCalendar } from "@/hooks/useSharedCalendar";
import { differenceInCalendarDays, parseISO, isFuture, isToday } from "date-fns";
import { CalendarDays, ChevronRight } from "lucide-react";

const CalendarWidget: React.FC = () => {
  const { events } = useSharedCalendar();
  const navigate = useNavigate();

  const upcoming = events
    .filter((e) => isToday(parseISO(e.event_date)) || isFuture(parseISO(e.event_date)))
    .slice(0, 3);

  if (upcoming.length === 0) return null;

  return (
    <button
      type="button"
      onClick={() => navigate("/calendar")}
      className="home-card home-interactive w-full p-4 sm:p-5 text-left"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-[17px] w-[17px] text-muted-foreground" strokeWidth={1.75} />
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Upcoming events
          </h3>
        </div>
        <ChevronRight className="home-hero-chevron h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
      </div>

      <div className="divide-y divide-border/70">
        {upcoming.map((e) => {
          const days = Math.max(0, differenceInCalendarDays(parseISO(e.event_date), new Date()));
          return (
            <div key={e.id} className="flex items-center justify-between gap-3 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {e.emoji ? (
                  <span className="shrink-0 text-[15px] leading-none" aria-hidden="true">
                    {e.emoji}
                  </span>
                ) : null}
                <span className="truncate text-[14px] text-foreground">{e.title}</span>
              </div>
              <span className="shrink-0 text-[12px] font-medium text-primary tabular-nums">
                {days === 0 ? "Today" : `${days}d`}
              </span>
            </div>
          );
        })}
      </div>
    </button>
  );
};

export default CalendarWidget;
