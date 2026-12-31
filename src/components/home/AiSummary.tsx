import React, { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, X } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const AiSummary: React.FC = () => {
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msgCount, setMsgCount] = useState(0);

  const fetchSummary = async (mode: "recent" | "missed") => {
    setLoading(true);
    setError(null);
    setSummary(null);

    try {
      const { data, error: fnErr } = await supabase.functions.invoke("ai-chat-summary", {
        body: { mode },
      });

      if (fnErr) throw fnErr;
      if (data?.error) throw new Error(data.error);

      setSummary(data.summary);
      setMsgCount(data.messageCount ?? 0);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Could not generate a summary right now.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="home-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-[17px] w-[17px] text-muted-foreground" strokeWidth={1.75} />
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Chat summary
          </h3>
        </div>
        {summary && (
          <button
            type="button"
            onClick={() => setSummary(null)}
            className="home-btn-press home-icon-btn flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground"
            aria-label="Clear summary"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {!summary && !loading && !error && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fetchSummary("recent")}
            className="home-btn-press h-10 rounded-xl border border-border bg-secondary/50 px-3 text-[13px] font-medium text-foreground"
          >
            Recent chat
          </button>
          <button
            type="button"
            onClick={() => fetchSummary("missed")}
            className="home-btn-press h-10 rounded-xl border border-border bg-secondary/50 px-3 text-[13px] font-medium text-foreground"
          >
            What I missed
          </button>
        </div>
      )}

      {loading && (
        <div className="space-y-2 py-1" aria-busy="true">
          <Skeleton className="h-3.5 w-[92%]" />
          <Skeleton className="h-3.5 w-[80%]" />
          <Skeleton className="h-3.5 w-[60%]" />
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 text-[13px] text-destructive">
          <span className="min-w-0 truncate">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="home-btn-press shrink-0 font-medium text-foreground underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      )}

      {summary && (
        <div className="space-y-2.5">
          <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-foreground/90">
            {summary}
          </p>
          <p className="text-[12px] text-muted-foreground tabular-nums">
            Based on {msgCount} messages
          </p>
        </div>
      )}
    </div>
  );
};

export default AiSummary;
