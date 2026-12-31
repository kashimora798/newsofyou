import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CalendarClock } from "lucide-react";

interface Memory {
  content: string;
  username: string;
  created_at: string;
}

const OnThisDay: React.FC = () => {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase.rpc("get_on_this_day" as never);
      if (error || !data || !Array.isArray(data)) return;
      setMemories(data as Memory[]);
    };
    load();
  }, []);

  if (memories.length === 0) return null;

  const memory = memories[activeIdx];
  const year = memory?.created_at ? new Date(memory.created_at).getFullYear() : 0;
  const yearsAgo = Math.max(0, new Date().getFullYear() - year);
  const author = memory?.username || "Unknown";
  const dateText = memory?.created_at
    ? new Date(memory.created_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "";

  return (
    <div className="home-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-[17px] w-[17px] text-muted-foreground" strokeWidth={1.75} />
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            On this day
          </h3>
        </div>
        {yearsAgo > 0 && (
          <span className="text-[12px] font-medium text-muted-foreground tabular-nums">
            {yearsAgo} {yearsAgo === 1 ? "year" : "years"} ago
          </span>
        )}
      </div>

      <blockquote className="max-w-[54ch] text-[15px] leading-relaxed text-foreground/90">
        “{memory?.content || "Message"}”
      </blockquote>

      <p className="mt-2.5 text-[12.5px] text-muted-foreground">
        {author}
        {dateText ? ` · ${dateText}` : ""}
      </p>

      {memories.length > 1 && (
        <div className="mt-3 flex items-center gap-1" role="tablist" aria-label="On this day memories">
          {memories.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === activeIdx}
              aria-label={`Memory ${i + 1}`}
              onClick={() => setActiveIdx(i)}
              className="home-btn-press flex h-7 w-7 items-center justify-center rounded-full"
            >
              <span
                className={`h-1.5 rounded-full ${
                  i === activeIdx ? "w-4 bg-primary" : "w-1.5 bg-foreground/20"
                }`}
                style={{ transition: "width 180ms cubic-bezier(0.23, 1, 0.32, 1), background-color 180ms cubic-bezier(0.23, 1, 0.32, 1)" }}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default OnThisDay;
