import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  useBookmarks,
  BOOKMARK_CATEGORIES,
  type Bookmark,
  type BookmarkCategory,
} from "@/hooks/useBookmarks";
import {
  ArrowLeft,
  Trash2,
  Loader2,
  Search,
  Bookmark as BookmarkIcon,
  ChevronDown,
  ChevronUp,
  BookOpen,
  X,
} from "lucide-react";
import BottomNav from "@/components/layout/BottomNav";
import ImageLightbox from "@/components/chat/ImageLightbox";
import { formatLastSeen, formatFullDate } from "@/lib/dateUtils";
import { dayKeyOf } from "@/lib/journal";
import { formatMessageContent } from "@/lib/formatMessage";

const LONG_THRESHOLD = 160;

const BookmarkCard: React.FC<{
  bookmark: Bookmark;
  onRemove: (id: string) => void;
  onOpenImage: (url: string) => void;
  onOpenDiary: (dayKey: string) => void;
}> = ({ bookmark: b, onRemove, onOpenImage, onOpenDiary }) => {
  const cat = BOOKMARK_CATEGORIES.find((c) => c.value === b.category);
  const content = b.message_content?.trim() ?? "";
  const isLong = content.length > LONG_THRESHOLD || content.split("\n").length > 3;
  const [expanded, setExpanded] = useState(false);

  const daySource = b.message_created_at ?? b.created_at;
  const dayKey = daySource ? dayKeyOf(daySource) : null;

  return (
    <article className="rounded-2xl border border-border bg-card p-3.5 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
            <span className="rounded-full bg-secondary px-2.5 py-0.5 font-medium text-foreground">
              {cat?.label ?? "Saved"}
            </span>
            <span className="tabular-nums">{formatLastSeen(b.created_at)}</span>
          </div>

          {b.message_image_url && (
            <button
              type="button"
              onClick={() => onOpenImage(b.message_image_url!)}
              className="mb-2.5 block w-full overflow-hidden rounded-xl border border-border bg-secondary"
            >
              <img
                src={b.message_image_url}
                alt={content || b.note || "Saved photo"}
                loading="lazy"
                className="max-h-72 w-full object-cover"
              />
            </button>
          )}

          {content && (
            <div>
              <div
                className={`whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-foreground ${
                  isLong && !expanded ? "line-clamp-3" : ""
                }`}
              >
                {formatMessageContent(content)}
              </div>
              {isLong && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="mt-2 inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-3 py-1 text-[12px] font-semibold text-foreground"
                >
                  {expanded ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" strokeWidth={2} />
                      Show less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                      See complete message
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {b.note && (
            <p className="mt-2 rounded-xl bg-secondary/70 px-3 py-2 text-[13px] leading-snug text-foreground/85">
              {b.note}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
            <span className="text-[11.5px] text-muted-foreground tabular-nums">
              {daySource ? formatFullDate(daySource) : ""}
            </span>
            {dayKey && (
              <button
                type="button"
                onClick={() => onOpenDiary(dayKey)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold text-primary active:opacity-75"
              >
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.9} />
                Open day in diary
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onRemove(b.id)}
          aria-label="Delete saved message"
          title="Delete"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-destructive/10 active:text-destructive sm:hover:bg-destructive/10 sm:hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>
    </article>
  );
};

const Bookmarks: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { bookmarks, loading, removeBookmark } = useBookmarks();
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState<BookmarkCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const q = search.trim().toLowerCase();
  const filtered = bookmarks
    .filter((b) => activeCategory === "all" || b.category === activeCategory)
    .filter(
      (b) =>
        !q ||
        (b.message_content ?? "").toLowerCase().includes(q) ||
        (b.note ?? "").toLowerCase().includes(q),
    );

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="shrink-0 border-b border-border bg-card px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top,0px))]">
        <div className="mx-auto w-full max-w-3xl">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Back"
              className="flex h-9 w-9 items-center justify-center rounded-full text-foreground active:bg-muted"
            >
              <ArrowLeft className="h-5 w-5" strokeWidth={1.85} />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">
                Saved messages
              </h1>
              <p className="text-[12px] text-muted-foreground tabular-nums">
                {bookmarks.length} saved
              </p>
            </div>
          </div>

          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved messages and captions…"
              className="h-10 w-full rounded-full border border-border bg-secondary/65 pl-9 pr-9 text-[16px] sm:text-[14px] text-foreground placeholder:text-muted-foreground/75 focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-foreground/15 text-card"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium ${
                activeCategory === "all"
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-secondary text-foreground"
              }`}
            >
              All
            </button>
            {BOOKMARK_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setActiveCategory(cat.value)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium ${
                  activeCategory === cat.value
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-secondary text-foreground"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-4 overscroll-contain scrollbar-thin">
        <div className="mx-auto w-full max-w-3xl space-y-3">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
              <BookmarkIcon className="mx-auto h-7 w-7 text-muted-foreground" strokeWidth={1.6} />
              <p className="mt-2.5 text-[14.5px] font-semibold text-foreground">
                No saved messages yet
              </p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Long-press any message or photo in chat and choose Save.
              </p>
            </div>
          ) : (
            filtered.map((b) => (
              <BookmarkCard
                key={b.id}
                bookmark={b}
                onRemove={removeBookmark}
                onOpenImage={(url) => setLightboxSrc(url)}
                onOpenDiary={(dayKey) => navigate(`/journal?d=${dayKey}`)}
              />
            ))
          )}
        </div>
      </main>

      {lightboxSrc && (
        <ImageLightbox src={lightboxSrc} type="image" onClose={() => setLightboxSrc(null)} />
      )}
      <BottomNav />
    </div>
  );
};

export default Bookmarks;
