import React, { useRef, useEffect } from "react";
import { Search, X, Loader2, Image as ImageIcon, Film, FileText, Link2, Sticker, Mic } from "lucide-react";
import { Input } from "@/components/ui/input";
import { format, isToday, isYesterday } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

interface SearchBarProps {
  query: string;
  onSearch: (q: string) => void;
  onClose: () => void;
  results: Tables<"messages">[];
  totalCount?: number;
  hasMore?: boolean;
  searching?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onLoadAll?: () => void;
  onResultClick: (message: Tables<"messages">) => void;
}

function formatResultDate(dateStr: string | null): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  if (isToday(date)) return `Today, ${format(date, "h:mm a")}`;
  if (isYesterday(date)) return `Yesterday, ${format(date, "h:mm a")}`;
  return format(date, "MMM d, yyyy");
}

function highlightMatch(text: string, query: string) {
  if (!query.trim()) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded-[3px] bg-primary/20 px-0.5 text-foreground">
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  );
}

function mediaMeta(m: Record<string, unknown>): { icon: React.ReactNode; label: string } | null {
  if (m.image_url) return { icon: <ImageIcon className="h-4 w-4" strokeWidth={1.75} />, label: "Photo" };
  if (m.video && m.vidUrl) return { icon: <Film className="h-4 w-4" strokeWidth={1.75} />, label: "Video" };
  if (m.message_type === "voice_note" || m.message_type === "audio") {
    return { icon: <Mic className="h-4 w-4" strokeWidth={1.75} />, label: "Voice note" };
  }
  if (m.sticker_url || m.message_type === "sticker") {
    return { icon: <Sticker className="h-4 w-4" strokeWidth={1.75} />, label: "Sticker" };
  }
  if (m.gif_url || m.message_type === "gif") {
    return { icon: <Film className="h-4 w-4" strokeWidth={1.75} />, label: "GIF" };
  }
  if (m.file_url) {
    return {
      icon: <FileText className="h-4 w-4" strokeWidth={1.75} />,
      label: typeof m.file_name === "string" ? m.file_name : "File",
    };
  }
  if (m.link_preview_active && m.link_title) {
    return { icon: <Link2 className="h-4 w-4" strokeWidth={1.75} />, label: "Link" };
  }
  return null;
}

const SearchBar: React.FC<SearchBarProps> = ({
  query,
  onSearch,
  onClose,
  results,
  totalCount,
  hasMore,
  searching,
  loadingMore,
  onLoadMore,
  onLoadAll,
  onResultClick,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const showResults = query.trim().length > 0;
  const effectiveTotal = totalCount ?? results.length;

  return (
    <div className="relative z-40 shrink-0 border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-3 py-2 sm:px-4">
        <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-secondary/65 px-3.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.8} />
          <Input
            ref={inputRef}
            placeholder="Search text, photos, files, names…"
            value={query}
            onChange={(e) => onSearch(e.target.value)}
            className="h-6 min-w-0 border-0 bg-transparent p-0 text-[16px] sm:text-[14.5px] placeholder:text-muted-foreground/75 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          {searching && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />}
          {query && !searching && (
            <button
              type="button"
              onClick={() => onSearch("")}
              aria-label="Clear search"
              className="chat-btn flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground/15 text-card"
            >
              <X className="h-3 w-3" strokeWidth={2.2} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="chat-btn shrink-0 rounded-lg px-2 py-1.5 text-[14px] font-medium text-primary"
        >
          Cancel
        </button>
      </div>

      {showResults && (
        <div className="chat-panel-in absolute left-0 right-0 top-full max-h-[68dvh] overflow-y-auto border-b border-border bg-card shadow-xl scrollbar-thin">
          <div className="mx-auto w-full max-w-3xl px-2 py-2 sm:px-3">
            {!searching && results.length === 0 && (
              <div className="px-4 py-8 text-center">
                <p className="text-[14px] font-medium text-foreground">No messages found</p>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  Try another word, or search “photo”, “video”, or “voice”.
                </p>
              </div>
            )}

            {results.length > 0 && (
              <div className="flex items-center justify-between gap-2 px-3 pb-1.5 pt-1">
                <p className="text-[12px] font-medium text-muted-foreground tabular-nums">
                  Showing {results.length.toLocaleString()} of {effectiveTotal.toLocaleString()}{" "}
                  {effectiveTotal === 1 ? "match" : "matches"}
                </p>
                {hasMore && onLoadAll && (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={onLoadAll}
                    className="chat-btn text-[12px] font-semibold text-primary disabled:opacity-50"
                  >
                    {loadingMore ? "Loading…" : `Show all ${effectiveTotal.toLocaleString()}`}
                  </button>
                )}
              </div>
            )}

            <div className="space-y-0.5">
              {results.map((r) => {
                const media = mediaMeta(r as unknown as Record<string, unknown>);
                const content = r.content?.trim() ?? "";
                const preview = content || media?.label || "Message";
                const isLong = content.length > 140 || content.split("\n").length > 3;

                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onResultClick(r)}
                    className="chat-btn chat-btn-hover flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left"
                  >
                    {r.image_url ? (
                      <img
                        src={r.image_url}
                        alt=""
                        className="h-11 w-11 shrink-0 rounded-xl bg-muted object-cover"
                        loading="lazy"
                      />
                    ) : media ? (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                        {media.icon}
                      </div>
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-[14px] font-semibold text-foreground">
                        {(r.username ?? "?").charAt(0)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[14px] font-semibold text-foreground">
                          {r.username ?? "Unknown"}
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-[11.5px] text-muted-foreground tabular-nums">
                          {formatResultDate(r.created_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[13.5px] leading-snug text-muted-foreground">
                        {content ? (
                          highlightMatch(preview, query)
                        ) : (
                          <span className="inline-flex items-center gap-1.5">
                            {media?.icon}
                            {media?.label ?? "Message"}
                          </span>
                        )}
                      </p>
                      {isLong && (
                        <span className="mt-1 inline-block text-[11.5px] font-medium text-primary">
                          Tap to view full message
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {hasMore && (
              <div className="flex items-center justify-center gap-2 px-3 pb-2 pt-3">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={onLoadMore}
                  className="chat-btn h-10 flex-1 rounded-xl border border-border bg-secondary text-[13px] font-semibold text-foreground disabled:opacity-50"
                >
                  {loadingMore ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading…
                    </span>
                  ) : (
                    `Load more (${(effectiveTotal - results.length).toLocaleString()} left)`
                  )}
                </button>
                {onLoadAll && (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={onLoadAll}
                    className="chat-btn h-10 rounded-xl bg-primary px-4 text-[13px] font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    All
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchBar;
