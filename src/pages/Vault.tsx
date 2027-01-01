import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Square,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePartner } from "@/hooks/usePartner";
import {
  seedLinkPreviewCache,
  updateSharedLinkTag,
  updateSharedLinkWatched,
} from "@/hooks/useLinkPreview";
import {
  TAG_CHIP,
  TAG_LABEL,
  VAULT_TAGS,
  compactThumbUrl,
  type VaultItem,
  type VaultTag,
} from "@/lib/sharedLinks";
import { dayKeyOf } from "@/lib/journal";
import ShortsPlayerModal from "@/components/chat/ShortsPlayerModal";

const PAGE_SIZE = 20;
const BATCH_SIZE = 20;

function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "2-digit" });
}

const Vault: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  if (authLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <VaultView userId={user.id} />;
};

const VaultView: React.FC<{ userId: string }> = ({ userId }) => {
  const navigate = useNavigate();
  const currentUser = useCurrentUser(userId);
  const partner = usePartner(userId);

  const [items, setItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"board" | "shorts">("board");
  const [query, setQuery] = useState("");
  const [senderFilter, setSenderFilter] = useState<"all" | "partner" | "me">("all");
  const [tagFilter, setTagFilter] = useState<VaultTag | "all">("all");
  const [unseenOnly, setUnseenOnly] = useState(false);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const [activeShortIdx, setActiveShortIdx] = useState<number | null>(null);
  const [activePinIdx, setActivePinIdx] = useState<number | null>(null);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());

  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ done: number; total: number } | null>(null);
  const stopSyncRef = useRef(false);
  const autoRequestedRef = useRef<Set<string>>(new Set());
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const myName = currentUser?.name?.trim() || "You";
  const partnerName = partner?.name?.trim() || "Partner";

  const applyServerUpdates = useCallback((rows: Partial<VaultItem>[]) => {
    const map = new Map<string, Partial<VaultItem>>();
    for (const row of rows) {
      if (row.url) map.set(String(row.url), row);
    }
    if (map.size === 0) return;
    seedLinkPreviewCache(rows as any);
    setItems((prev) =>
      prev.map((item) => {
        const upd = map.get(item.url);
        if (!upd) return item;
        return {
          ...item,
          resolved_url: upd.resolved_url ?? item.resolved_url,
          title: upd.title ?? item.title,
          author: upd.author ?? item.author,
          image_url: upd.image_url ?? null,
          video_id: upd.video_id ?? item.video_id,
          fetch_status: (upd.fetch_status as VaultItem["fetch_status"]) ?? item.fetch_status,
        };
      }),
    );
  }, []);

  const fetchVault = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase as any).rpc("list_shared_links", {
        p_kind: null,
        p_limit: 1500,
      });
      if (error) throw error;
      const rows = ((data ?? []) as VaultItem[]).map((r) => ({
        ...r,
        watched_by: Array.isArray(r.watched_by) ? r.watched_by : [],
      }));
      setItems(rows);
      seedLinkPreviewCache(rows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load Vault.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchVault();
  }, [fetchVault]);

  // Reset pagination when switching tab or filters so initial paint stays instant
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [tab, query, senderFilter, tagFilter, unseenOnly, showUnavailable]);

  const pinItems = useMemo(() => items.filter((i) => i.kind === "pinterest"), [items]);
  const shortItems = useMemo(() => items.filter((i) => i.kind !== "pinterest"), [items]);

  const unavailableShortsCount = useMemo(
    () => shortItems.filter((i) => i.fetch_status === "failed" && !i.image_url).length,
    [shortItems],
  );

  const unseenShortsCount = useMemo(
    () =>
      shortItems.filter(
        (i) => !i.watched_by.includes(userId) && !(i.fetch_status === "failed" && !i.image_url),
      ).length,
    [shortItems, userId],
  );

  const pendingCount = useMemo(
    () => items.filter((i) => i.fetch_status === "pending").length,
    [items],
  );

  const matchesFilters = useCallback(
    (item: VaultItem) => {
      if (senderFilter === "me" && item.user_id !== userId) return false;
      if (senderFilter === "partner" && item.user_id === userId) return false;
      if (tagFilter !== "all" && item.tag !== tagFilter) return false;
      if (tab === "shorts") {
        const isDead = item.fetch_status === "failed" && !item.image_url;
        if (!showUnavailable && isDead) return false;
        if (unseenOnly && item.watched_by.includes(userId)) return false;
      }
      const q = query.trim().toLowerCase();
      if (q) {
        const hay = `${item.title ?? ""} ${item.author ?? ""} ${item.content ?? ""} ${item.username ?? ""} ${item.tag ? TAG_LABEL[item.tag] : ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    },
    [senderFilter, tagFilter, tab, showUnavailable, unseenOnly, query, userId],
  );

  const visiblePins = useMemo(() => pinItems.filter(matchesFilters), [pinItems, matchesFilters]);
  const visibleShorts = useMemo(() => shortItems.filter(matchesFilters), [shortItems, matchesFilters]);

  const activeList = tab === "board" ? visiblePins : visibleShorts;
  const pagedPins = useMemo(() => visiblePins.slice(0, visibleLimit), [visiblePins, visibleLimit]);
  const pagedShorts = useMemo(() => visibleShorts.slice(0, visibleLimit), [visibleShorts, visibleLimit]);
  const hasMore = activeList.length > visibleLimit;

  // Automatically resolve ONLY the currently visible pending batch (zero blind i.ytimg.com 404s!)
  useEffect(() => {
    if (loading || syncing) return;
    const currentPage = tab === "board" ? pagedPins : pagedShorts;
    const batch = currentPage
      .filter((i) => i.fetch_status === "pending" && !autoRequestedRef.current.has(i.url))
      .slice(0, BATCH_SIZE)
      .map((i) => i.url);
    if (batch.length === 0) return;

    batch.forEach((u) => autoRequestedRef.current.add(u));
    let cancelled = false;
    supabase.functions
      .invoke("resolve-link-preview", { body: { urls: batch } })
      .then(({ data, error }) => {
        if (cancelled || error || !Array.isArray(data?.items)) return;
        applyServerUpdates(data.items);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [loading, syncing, tab, pagedPins, pagedShorts, applyServerUpdates]);

  // Smooth infinite reveal as the user scrolls near the bottom
  useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === "undefined") return;
    const el = loadMoreRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleLimit((n) => n + PAGE_SIZE);
        }
      },
      { rootMargin: "320px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore]);

  const handleSetTag = async (item: VaultItem, next: VaultTag | null) => {
    setItems((prev) => prev.map((r) => (r.url === item.url ? { ...r, tag: next } : r)));
    const { error } = await updateSharedLinkTag(item.url, item.kind, next, item.video_id);
    if (error) {
      toast.error("Could not update tag");
      void fetchVault();
      return;
    }
    if (next) toast.success(`Tagged as ${TAG_LABEL[next]}`);
  };

  const handleMarkWatched = async (item: VaultItem, watched = true) => {
    setItems((prev) =>
      prev.map((r) => {
        if (r.url !== item.url) return r;
        const nextSet = watched
          ? Array.from(new Set([...r.watched_by, userId]))
          : r.watched_by.filter((id) => id !== userId);
        return { ...r, watched_by: nextSet };
      }),
    );
    await updateSharedLinkWatched(item.url, item.kind, userId, watched, item.video_id);
  };

  const openShortAt = (idx: number) => {
    setActiveShortIdx(idx);
    const item = visibleShorts[idx];
    if (item && !item.watched_by.includes(userId)) {
      void handleMarkWatched(item, true);
    }
  };

  const handleQuickReact = async (item: VaultItem, label: string) => {
    const replyText = `${label} — ${item.title ? `"${item.title.slice(0, 60)}"` : "that Short"}`;
    const { error } = await supabase.from("messages").insert({
      user_id: userId,
      username: myName,
      content: replyText,
      reply_to_id: item.message_id,
      message_type: "text",
    });
    if (error) {
      toast.error("Could not send reaction");
      return;
    }
    toast.success("Sent reaction to chat");
  };

  const handleSyncPreviews = async () => {
    if (syncing) {
      stopSyncRef.current = true;
      return;
    }
    const queue = (tab === "board" ? pinItems : shortItems)
      .filter((i) => i.fetch_status === "pending")
      .concat(items.filter((i) => i.fetch_status === "pending"))
      .map((i) => i.url);
    const uniqueQueue = Array.from(new Set(queue));
    if (uniqueQueue.length === 0) {
      toast.success("All previews are already loaded!");
      return;
    }
    setSyncing(true);
    stopSyncRef.current = false;
    setSyncProgress({ done: 0, total: uniqueQueue.length });

    let done = 0;
    for (let i = 0; i < uniqueQueue.length; i += BATCH_SIZE) {
      if (stopSyncRef.current) break;
      const batch = uniqueQueue.slice(i, i + BATCH_SIZE);
      batch.forEach((u) => autoRequestedRef.current.add(u));
      try {
        const { data, error } = await supabase.functions.invoke("resolve-link-preview", {
          body: { urls: batch },
        });
        if (!error && Array.isArray(data?.items)) {
          applyServerUpdates(data.items);
        }
      } catch {
        // Keep going with next batch
      }
      done = Math.min(uniqueQueue.length, i + batch.length);
      setSyncProgress({ done, total: uniqueQueue.length });
    }
    setSyncing(false);
    if (!stopSyncRef.current) {
      toast.success("Previews updated");
    }
  };

  const activeShort = activeShortIdx !== null ? visibleShorts[activeShortIdx] ?? null : null;
  const activePin = activePinIdx !== null ? visiblePins[activePinIdx] ?? null : null;

  const markBroken = (url: string) =>
    setBrokenImages((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Solid mobile-first header */}
      <header className="sticky top-0 z-20 border-b border-border bg-card pt-[max(0.75rem,env(safe-area-inset-top,0px))]">
        <div className="mx-auto max-w-5xl space-y-3 px-3 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/home")}
              aria-label="Back to home"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground touch-manipulation transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[17px] font-semibold tracking-tight">Our Vault</h1>
                <span className="inline-flex h-5 items-center rounded-full bg-muted px-2 text-[11px] font-medium text-muted-foreground tabular-nums">
                  {items.length}
                </span>
              </div>
              <p className="truncate text-[12px] text-muted-foreground">
                Pinterest pins &amp; YouTube Shorts from your chat
              </p>
            </div>

            {pendingCount > 0 || syncing ? (
              <button
                type="button"
                onClick={() => void handleSyncPreviews()}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold touch-manipulation transition-transform active:scale-95 ${
                  syncing
                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                    : "border-primary/25 bg-primary/10 text-primary"
                }`}
              >
                {syncing ? (
                  <>
                    <Square className="h-3 w-3 fill-current" />
                    <span className="tabular-nums">
                      {syncProgress ? `${syncProgress.done}/${syncProgress.total}` : "Stop"}
                    </span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Sync {pendingCount}</span>
                  </>
                )}
              </button>
            ) : null}
          </div>

          {/* Segmented switcher: Board | Shorts */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1">
            <button
              type="button"
              onClick={() => setTab("board")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] font-semibold touch-manipulation transition-colors ${
                tab === "board" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <ImageIcon className="h-4 w-4" />
              <span>Board</span>
              <span className="text-[11px] opacity-70 tabular-nums">{pinItems.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("shorts")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] font-semibold touch-manipulation transition-colors ${
                tab === "shorts" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Clapperboard className="h-4 w-4" />
              <span>Shorts</span>
              {unseenShortsCount > 0 ? (
                <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-semibold text-white tabular-nums">
                  {unseenShortsCount}
                </span>
              ) : (
                <span className="text-[11px] opacity-70 tabular-nums">{shortItems.length}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-3 pt-3.5 pb-[max(2.5rem,env(safe-area-inset-bottom,0px))]">
        {/* Search + filters */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === "board" ? "Search pins, vibes, captions…" : "Search Shorts, channels, captions…"}
              aria-label="Search vault"
              className="w-full rounded-2xl border border-border bg-card py-2.5 pl-10 pr-9 text-[16px] sm:text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/25 placeholder:text-muted-foreground/60"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground touch-manipulation"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Tag strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tab === "shorts" && (
              <button
                type="button"
                onClick={() => setUnseenOnly((v) => !v)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium touch-manipulation transition-colors ${
                  unseenOnly
                    ? "border-rose-500/40 bg-rose-500 text-white"
                    : "border-border bg-card text-foreground"
                }`}
              >
                Unseen ({unseenShortsCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => setTagFilter("all")}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium touch-manipulation transition-colors ${
                tagFilter === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              All tags
            </button>
            {VAULT_TAGS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTagFilter(tagFilter === t.key ? "all" : t.key)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium touch-manipulation transition-colors ${
                  tagFilter === t.key ? TAG_CHIP[t.key] : "border-border bg-card text-muted-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Sender filter + unavailable Shorts toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "all", label: "Both" },
                  { id: "partner", label: partnerName },
                  { id: "me", label: myName },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSenderFilter(opt.id)}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium touch-manipulation transition-colors ${
                    senderFilter === opt.id
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {tab === "shorts" && unavailableShortsCount > 0 && (
              <button
                type="button"
                onClick={() => setShowUnavailable((v) => !v)}
                className="text-[11.5px] font-medium text-muted-foreground touch-manipulation"
              >
                {showUnavailable ? "Hide" : "Show"} unavailable ({unavailableShortsCount})
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-20 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <p className="text-[13px]">Gathering your pins &amp; Shorts…</p>
          </div>
        ) : tab === "board" ? (
          pagedPins.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
              <p className="text-[15px] font-semibold">No pins match</p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {pinItems.length === 0
                  ? "Pinterest links shared in chat will appear here automatically."
                  : "Try clearing a filter or search term."}
              </p>
            </div>
          ) : (
            <div className="columns-2 gap-2.5 sm:columns-3 lg:columns-4">
              {pagedPins.map((item, idx) => {
                const thumb = compactThumbUrl(item.image_url);
                const imgOk = Boolean(thumb && !brokenImages.has(thumb));
                const sender = item.user_id === userId ? myName : partnerName;
                return (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => setActivePinIdx(idx)}
                    className="mb-2.5 block w-full break-inside-avoid overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm touch-manipulation active:scale-[0.985]"
                  >
                    {imgOk ? (
                      <div className="relative bg-muted">
                        <img
                          src={thumb!}
                          alt={item.title || "Pinterest pin"}
                          loading="lazy"
                          decoding="async"
                          onError={() => markBroken(thumb!)}
                          className="block w-full object-cover"
                        />
                        {item.tag && (
                          <span
                            className={`absolute left-2 top-2 rounded-full border bg-card px-2 py-0.5 text-[10px] font-semibold shadow-sm ${TAG_CHIP[item.tag]}`}
                          >
                            {TAG_LABEL[item.tag]}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-start gap-2 bg-secondary p-3">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#e60023] text-[12px] font-bold text-white">
                          P
                        </span>
                        <p className="line-clamp-3 text-[12.5px] font-medium leading-snug text-foreground">
                          {item.title || (item.fetch_status === "pending" ? "Loading pin…" : "Pinterest Pin")}
                        </p>
                        {item.tag && (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TAG_CHIP[item.tag]}`}>
                            {TAG_LABEL[item.tag]}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="space-y-0.5 px-2.5 py-2">
                      {imgOk && item.title && (
                        <p className="line-clamp-2 text-[12px] font-medium leading-snug text-foreground">
                          {item.title}
                        </p>
                      )}
                      <p className="text-[10.5px] text-muted-foreground tabular-nums">
                        {sender} · {shortDate(item.created_at)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : pagedShorts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
            <p className="text-[15px] font-semibold">
              {unseenOnly ? "All caught up!" : "No Shorts match"}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {unseenOnly
                ? "You have watched every available Short."
                : "Try clearing a filter or search term."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {pagedShorts.map((item, idx) => {
              const watched = item.watched_by.includes(userId);
              const thumb = compactThumbUrl(item.image_url);
              const imgOk = Boolean(thumb && !brokenImages.has(thumb));
              const isDead = item.fetch_status === "failed" && !imgOk;
              const sender = item.user_id === userId ? myName : partnerName;

              return (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => openShortAt(idx)}
                  className="overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm touch-manipulation active:scale-[0.98]"
                >
                  <div className="relative aspect-[9/14] w-full overflow-hidden bg-[#121216]">
                    {imgOk ? (
                      <img
                        src={thumb!}
                        alt={item.title || "YouTube Short"}
                        loading="lazy"
                        decoding="async"
                        onError={() => markBroken(thumb!)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-3 text-center">
                        <Play className="h-7 w-7 text-white/50" />
                        <span className="text-[11px] font-medium text-zinc-400">
                          {isDead ? "Unavailable" : item.fetch_status === "pending" ? "Loading…" : "Tap to watch"}
                        </span>
                      </div>
                    )}

                    {imgOk && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-lg">
                          <Play className="h-[18px] w-[18px] fill-current ml-0.5" />
                        </span>
                      </div>
                    )}

                    {!watched ? (
                      <span className="absolute left-2 top-2 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                        New
                      </span>
                    ) : (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-medium text-white">
                        <Check className="h-2.5 w-2.5" /> Seen
                      </span>
                    )}

                    {item.tag && (
                      <span
                        className={`absolute bottom-2 left-2 rounded-full border bg-card px-2 py-0.5 text-[10px] font-semibold shadow-sm ${TAG_CHIP[item.tag]}`}
                      >
                        {TAG_LABEL[item.tag]}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 px-2.5 py-2">
                    <p className="line-clamp-2 text-[12px] font-medium leading-snug text-foreground">
                      {item.title || (isDead ? "Removed / private Short" : item.kind === "youtube_short" ? "YouTube Short" : "YouTube Video")}
                    </p>
                    <p className="text-[10.5px] text-muted-foreground tabular-nums">
                      {sender} · {shortDate(item.created_at)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Lightweight incremental reveal trigger */}
        {!loading && hasMore && (
          <div ref={loadMoreRef} className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
              className="rounded-full border border-border bg-card px-5 py-2 text-[12.5px] font-semibold text-foreground shadow-sm touch-manipulation active:scale-95 tabular-nums"
            >
              Show more ({activeList.length - visibleLimit} left)
            </button>
          </div>
        )}
      </main>

      {/* Shorts inline player modal with prev/next queue */}
      {activeShort && activeShort.video_id && (
        <ShortsPlayerModal
          open
          url={activeShort.url}
          videoId={activeShort.video_id}
          kind={activeShort.kind}
          title={activeShort.title}
          author={activeShort.author}
          senderName={activeShort.user_id === userId ? myName : partnerName}
          sentAtLabel={shortDate(activeShort.created_at)}
          tag={activeShort.tag}
          onSelectTag={(t) => void handleSetTag(activeShort, t)}
          onQuickReact={(label) => handleQuickReact(activeShort, label)}
          onPrev={activeShortIdx !== null && activeShortIdx > 0 ? () => openShortAt(activeShortIdx - 1) : undefined}
          onNext={
            activeShortIdx !== null && activeShortIdx < visibleShorts.length - 1
              ? () => openShortAt(activeShortIdx + 1)
              : undefined
          }
          onClose={() => setActiveShortIdx(null)}
        />
      )}

      {/* Pin detail modal (solid, zero glassmorphism) */}
      {activePin && typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
            onClick={() => setActivePinIdx(null)}
          >
            <div
              className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-foreground">
                    {activePin.title || "Pinterest Pin"}
                  </p>
                  <p className="truncate text-[11.5px] text-muted-foreground tabular-nums">
                    From {activePin.user_id === userId ? myName : partnerName} · {shortDate(activePin.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {activePinIdx !== null && activePinIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => setActivePinIdx(activePinIdx - 1)}
                      aria-label="Previous pin"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-foreground touch-manipulation"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  )}
                  {activePinIdx !== null && activePinIdx < visiblePins.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setActivePinIdx(activePinIdx + 1)}
                      aria-label="Next pin"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-foreground touch-manipulation"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActivePinIdx(null)}
                    aria-label="Close pin"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-foreground touch-manipulation"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]">
                {activePin.image_url && !brokenImages.has(activePin.image_url) && (
                  <img
                    src={activePin.image_url}
                    alt={activePin.title || "Pinterest pin"}
                    onError={() => markBroken(activePin.image_url!)}
                    className="max-h-[48dvh] w-full rounded-2xl bg-muted object-contain"
                  />
                )}

                {activePin.content && activePin.content.trim() !== activePin.url && (
                  <p className="break-words rounded-xl bg-secondary px-3 py-2 text-[13px] leading-snug text-foreground">
                    {activePin.content}
                  </p>
                )}

                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground">
                    <Tag className="h-3.5 w-3.5" />
                    <span>Tag this pin</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {VAULT_TAGS.map((t) => {
                      const active = activePin.tag === t.key;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => void handleSetTag(activePin, active ? null : t.key)}
                          className={`rounded-full border px-3 py-1.5 text-[12px] font-medium touch-manipulation ${
                            active ? TAG_CHIP[t.key] : "border-border bg-background text-muted-foreground"
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <a
                    href={activePin.resolved_url || activePin.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-[12px] font-semibold text-primary-foreground touch-manipulation"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePinIdx(null);
                      navigate(`/journal?d=${dayKeyOf(activePin.created_at)}`);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2.5 text-[12px] font-semibold text-foreground touch-manipulation"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Day
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(activePin.resolved_url || activePin.url);
                      toast.success("Link copied");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2.5 text-[12px] font-semibold text-foreground touch-manipulation"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default Vault;
