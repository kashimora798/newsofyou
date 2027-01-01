import React, { useRef, useEffect, useState } from "react";
import {
  Search,
  Sparkles,
  X,
  Loader2,
  Image as ImageIcon,
  Film,
  FileText,
  Link2,
  Sticker,
  Mic,
  ShieldCheck,
  ArrowUp,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { format, isToday, isYesterday } from "date-fns";
import { useAskChat } from "@/hooks/useAskChat";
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

const STARTER_QUESTIONS = [
  "When did we plan a trip or outing?",
  "What gifts or things did we wish for?",
  "Sweetest late-night talks",
  "Promises we made to each other",
];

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
  const [mode, setMode] = useState<"search" | "ask">("search");
  const askState = useAskChat();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    if (mode === "ask" && !askState.indexStatus && !askState.syncing) {
      void askState.checkIndexStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const showKeywordResults = mode === "search" && query.trim().length > 0;
  const effectiveTotal = totalCount ?? results.length;

  const submitAsk = (e?: React.FormEvent) => {
    e?.preventDefault();
    void askState.ask(askState.question);
  };

  return (
    <div className="relative z-40 shrink-0 border-b border-border bg-card">
      <div className="mx-auto w-full max-w-3xl px-3 pb-2 pt-2 sm:px-4">
        {/* Segmented mode switch: exact Search vs semantic Ask AI */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="inline-flex rounded-full border border-border bg-secondary/70 p-0.5">
            <button
              type="button"
              onClick={() => setMode("search")}
              className={`chat-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                mode === "search" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.9} />
              Search
            </button>
            <button
              type="button"
              onClick={() => setMode("ask")}
              className={`chat-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                mode === "ask" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.9} />
              Ask our chat
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="chat-btn shrink-0 rounded-lg px-2 py-1 text-[13.5px] font-medium text-primary"
          >
            Done
          </button>
        </div>

        {/* Input row */}
        {mode === "search" ? (
          <div className="flex h-10 min-w-0 items-center gap-2 rounded-full border border-border bg-secondary/65 px-3.5">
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
        ) : (
          <form onSubmit={submitAsk} className="flex items-center gap-2">
            <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-primary/30 bg-secondary/65 px-3.5">
              <Sparkles className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.85} />
              <Input
                ref={inputRef}
                placeholder="Ask anything about your chats…"
                value={askState.question}
                onChange={(e) => askState.setQuestion(e.target.value)}
                className="h-6 min-w-0 border-0 bg-transparent p-0 text-[16px] sm:text-[14.5px] placeholder:text-muted-foreground/75 focus-visible:ring-0 focus-visible:ring-offset-0"
              />
              {askState.question && !askState.loading && (
                <button
                  type="button"
                  onClick={askState.reset}
                  aria-label="Clear question"
                  className="chat-btn flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground/15 text-card"
                >
                  <X className="h-3 w-3" strokeWidth={2.2} />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={askState.loading || askState.question.trim().length < 2}
              aria-label="Ask"
              className="chat-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
            >
              {askState.loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.2} />
              )}
            </button>
          </form>
        )}
      </div>

      {/* Mode 1: Exact Keyword Search Results */}
      {showKeywordResults && (
        <div className="chat-panel-in absolute left-0 right-0 top-full max-h-[68dvh] overflow-y-auto border-b border-border bg-card shadow-xl scrollbar-thin">
          <div className="mx-auto w-full max-w-3xl px-2 py-2 sm:px-3">
            {!searching && results.length === 0 && (
              <div className="px-4 py-8 text-center">
                <p className="text-[14px] font-medium text-foreground">No exact matches found</p>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  Try another word, or switch to <span className="font-semibold text-primary">Ask our chat</span> to search by meaning.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const q = query.trim();
                    setMode("ask");
                    void askState.ask(q);
                  }}
                  className="chat-btn mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-[12.5px] font-semibold text-primary-foreground"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={2} />
                  Ask AI about “{query.trim().slice(0, 28)}”
                </button>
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

      {/* Mode 2: Semantic "Ask our chat" panel */}
      {mode === "ask" && (
        <div className="chat-panel-in absolute left-0 right-0 top-full max-h-[70dvh] overflow-y-auto border-b border-border bg-card shadow-xl scrollbar-thin">
          <div className="mx-auto w-full max-w-3xl space-y-3 px-3 py-3 sm:px-4">
            {/* Privacy transparency bar + vector index status */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
              <div className="flex min-w-0 items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-online" strokeWidth={2} />
                <span className="truncate">
                  {askState.result?.privacyNote || "Secrets excluded · PII & names scrubbed"}
                </span>
              </div>

              {askState.syncing ? (
                <button
                  type="button"
                  onClick={askState.stopIndexSync}
                  className="chat-btn inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11.5px] font-semibold text-primary tabular-nums"
                >
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {askState.indexStatus
                    ? `Indexing ${askState.indexStatus.embedded.toLocaleString()}/${askState.indexStatus.total.toLocaleString()} · Stop`
                    : "Indexing…"}
                </button>
              ) : askState.indexStatus && !askState.indexStatus.done ? (
                <button
                  type="button"
                  onClick={() => void askState.runIndexSync()}
                  className="chat-btn shrink-0 rounded-full border border-border bg-secondary px-2.5 py-1 text-[11.5px] font-semibold text-foreground tabular-nums"
                >
                  Index {askState.indexStatus.remaining.toLocaleString()} chunks
                </button>
              ) : askState.indexStatus?.done ? (
                <span className="shrink-0 text-[11.5px] font-medium text-online tabular-nums">
                  {askState.indexStatus.total.toLocaleString()} chunks indexed
                </span>
              ) : null}
            </div>

            {askState.syncError && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-700 dark:text-amber-300">
                {askState.syncError}
              </p>
            )}

            {/* Starter suggestions when idle */}
            {!askState.loading && !askState.result && !askState.error && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void askState.ask(q)}
                    className="chat-btn chat-btn-hover rounded-full border border-border bg-secondary/70 px-3.5 py-2 text-[12.5px] font-medium text-foreground"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Loading */}
            {askState.loading && (
              <div className="space-y-2.5 rounded-2xl border border-border bg-secondary/45 p-4">
                <div className="flex items-center gap-2 text-[13px] font-medium text-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  Searching your memories…
                </div>
                <div className="h-3.5 w-[90%] rounded bg-secondary animate-pulse" />
                <div className="h-3.5 w-[72%] rounded bg-secondary animate-pulse" />
              </div>
            )}

            {/* Error */}
            {askState.error && (
              <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-[13px] text-destructive">
                {askState.error}
              </div>
            )}

            {/* Grounded answer + verified sources */}
            {askState.result && !askState.loading && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-border bg-secondary/50 p-4">
                  <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-foreground">
                    {askState.result.answer}
                  </p>
                  {askState.result.mode === "retrieval_only" && (
                    <p className="mt-2 text-[11.5px] text-muted-foreground">
                      Showing top direct matches from your database.
                    </p>
                  )}
                </div>

                {askState.result.sources.length > 0 && (
                  <div>
                    <p className="mb-1.5 px-1 text-[12px] font-semibold text-muted-foreground tabular-nums">
                      Matching messages ({askState.result.sources.length})
                    </p>
                    <div className="space-y-1">
                      {askState.result.sources.map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => onResultClick(src)}
                          className="chat-btn chat-btn-hover flex w-full items-start gap-3 rounded-xl border border-border/80 bg-card px-3 py-2.5 text-left"
                        >
                          {src.image_url ? (
                            <img
                              src={src.image_url}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-lg bg-muted object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-[13px] font-semibold text-foreground">
                              {(src.username ?? "?").charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-[13.5px] font-semibold text-foreground">
                                {src.username ?? "Unknown"}
                              </span>
                              <span className="shrink-0 text-[11.5px] text-muted-foreground tabular-nums">
                                {formatResultDate(src.created_at)}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
                              {src.content?.trim() || (src.image_url ? "Photo" : "Message")}
                            </p>
                            {src.why && (
                              <p className="mt-1 text-[11.5px] font-medium text-primary truncate">
                                {src.why}
                              </p>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {askState.result.followups.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {askState.result.followups.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => void askState.ask(f)}
                        className="chat-btn chat-btn-hover rounded-full border border-border bg-secondary px-3 py-1.5 text-[12px] font-medium text-foreground"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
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
