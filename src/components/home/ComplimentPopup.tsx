import React, { useEffect } from "react";
import { Heart, X, Calendar } from "lucide-react";
import { formatFullDate } from "@/lib/dateUtils";
import type { Compliment } from "@/hooks/useCompliments";

interface ComplimentPopupProps {
  compliment?: Compliment | null;
  onDismiss?: () => void;
}

const ComplimentPopup: React.FC<ComplimentPopupProps> = ({ compliment, onDismiss }) => {
  useEffect(() => {
    if (!compliment || !onDismiss) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [compliment, onDismiss]);

  if (!compliment) return null;

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      aria-labelledby="compliment-popup-title"
    >
      <div
        className="home-modal-in relative flex max-h-[82dvh] w-full max-w-sm flex-col rounded-2xl border border-border bg-card p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/70">
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-primary" strokeWidth={1.75} />
            <h2
              id="compliment-popup-title"
              className="text-[15px] font-semibold tracking-[-0.015em] text-foreground"
            >
              A note for you
            </h2>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="home-btn-press home-icon-btn flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground"
            aria-label="Close note"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div
          className="flex-1 overflow-y-auto py-5 scrollbar-thin select-text"
          style={{ WebkitOverflowScrolling: "touch", overscrollBehavior: "contain" }}
        >
          <p className="text-[16px] leading-relaxed text-foreground whitespace-pre-wrap">
            “{compliment.content}”
          </p>
          <div className="mt-4 flex items-center gap-1.5 text-[12px] text-muted-foreground tabular-nums">
            <Calendar className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>Written {formatFullDate(compliment.created_at)}</span>
          </div>
        </div>

        <div className="pt-3 border-t border-border/70">
          <button
            type="button"
            onClick={onDismiss}
            className="home-btn-press h-11 w-full rounded-xl bg-primary text-[14px] font-semibold text-primary-foreground"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default ComplimentPopup;
