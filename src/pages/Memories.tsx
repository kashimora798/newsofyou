import React, { useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePartner } from "@/hooks/usePartner";
import {
  useAiMemory,
  type AiMemory,
  type MemoryCategory,
  type MemoryContradiction,
} from "@/hooks/useAiMemory";
import { dayKeyOf } from "@/lib/journal";

const CATEGORY_META: Record<MemoryCategory, { label: string; dot: string; chip: string }> = {
  likes: {
    label: "Likes",
    dot: "bg-emerald-500",
    chip: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  },
  dislikes: {
    label: "Dislikes",
    dot: "bg-rose-500",
    chip: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20",
  },
  important: {
    label: "Important",
    dot: "bg-amber-500",
    chip: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20",
  },
  date: {
    label: "Date",
    dot: "bg-sky-500",
    chip: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
  },
  other: {
    label: "Other",
    dot: "bg-muted-foreground",
    chip: "bg-muted text-muted-foreground border-border",
  },
};

const CATEGORIES: MemoryCategory[] = ["likes", "dislikes", "important", "date", "other"];
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

function monthHeadingOf(iso: string): { key: string; label: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { key: "unknown", label: "Undated" };
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const label = d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  return { key, label };
}

function shortDateOf(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

const Memories: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  if (authLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <MemoriesView userId={user.id} />;
};

const MemoriesView: React.FC<{ userId: string }> = ({ userId }) => {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const currentUser = useCurrentUser(userId);
  const partner = usePartner(userId);
  const { memories, loading, remember, forget, autoExtract, auditContradictions } = useAiMemory();

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<MemoryCategory | "all">("all");
  const [subjectFilter, setSubjectFilter] = useState<"all" | "me" | "partner">("all");

  const [addOpen, setAddOpen] = useState(false);
  const [newFact, setNewFact] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("likes");
  const [newSubject, setNewSubject] = useState<"partner" | "me">("partner");
  const [savingNew, setSavingNew] = useState(false);

  const [extracting, setExtracting] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<{
    checked: number;
    pairs: MemoryContradiction[];
  } | null>(null);
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyDeleteId, setBusyDeleteId] = useState<string | null>(null);

  const myName = currentUser?.name?.trim() || "You";
  const partnerName = partner?.name?.trim() || "Partner";

  const subjectLabel = (id: string) => {
    if (id === userId) return myName;
    if (partner?.user_id && id === partner.user_id) return partnerName;
    return partnerName;
  };

  const memoryById = useMemo(() => {
    const map = new Map<string, AiMemory>();
    for (const m of memories) map.set(m.id, m);
    return map;
  }, [memories]);

  const activePairs = useMemo(() => {
    if (!auditResult) return [];
    return auditResult.pairs.filter((pair) => {
      const pairKey = [...pair.ids].sort().join(":");
      if (dismissedKeys.has(pairKey)) return false;
      return memoryById.has(pair.ids[0]) && memoryById.has(pair.ids[1]);
    });
  }, [auditResult, dismissedKeys, memoryById]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories.filter((m) => {
      if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
      if (subjectFilter === "me" && m.subject_user_id !== userId) return false;
      if (subjectFilter === "partner" && m.subject_user_id === userId) return false;
      if (q && !m.fact.toLowerCase().includes(q) && !m.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [memories, query, categoryFilter, subjectFilter, userId]);

  const groups = useMemo(() => {
    const map = new Map<string, { label: string; items: AiMemory[] }>();
    for (const m of filtered) {
      const { key, label } = monthHeadingOf(m.created_at);
      let g = map.get(key);
      if (!g) {
        g = { label, items: [] };
        map.set(key, g);
      }
      g.items.push(m);
    }
    return [...map.entries()].map(([key, value]) => ({ key, ...value }));
  }, [filtered]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFact.trim();
    if (!trimmed || savingNew) return;
    const subjectId = newSubject === "partner" && partner?.user_id ? partner.user_id : userId;
    setSavingNew(true);
    const { error } = await remember(trimmed, subjectId, newCategory);
    setSavingNew(false);
    if (error) {
      toast.error("Could not save memory.");
      return;
    }
    setNewFact("");
    setAddOpen(false);
    toast.success("Memory saved");
  };

  const handleExtract = async () => {
    if (extracting) return;
    setExtracting(true);
    const { added, error } = await autoExtract(partner?.user_id);
    setExtracting(false);
    if (error) {
      toast.error("Could not extract recent memories.");
      return;
    }
    toast.success(added > 0 ? `Added ${added} new ${added === 1 ? "memory" : "memories"}` : "Already up to date", {
      description: added > 0 ? "Review them in the timeline below." : "No new durable facts found in recent chats.",
    });
  };

  const handleAudit = async () => {
    if (auditing) return;
    if (memories.length < 2) {
      toast("Add at least two memories to check for conflicts.");
      return;
    }
    setAuditing(true);
    const { contradictions, checked, error } = await auditContradictions();
    setAuditing(false);
    if (error) {
      toast.error(error.message || "Could not check contradictions.");
      return;
    }
    setDismissedKeys(new Set());
    setAuditResult({ checked, pairs: contradictions });
    if (contradictions.length === 0) {
      toast.success("No conflicts found", { description: `Checked ${checked} memories.` });
    } else {
      toast(`Found ${contradictions.length} ${contradictions.length === 1 ? "pair" : "pairs"} to review`);
    }
  };

  const handleDelete = async (id: string) => {
    if (busyDeleteId) return;
    setBusyDeleteId(id);
    try {
      await forget(id);
      setConfirmDeleteId(null);
      toast("Memory removed");
    } finally {
      setBusyDeleteId(null);
    }
  };

  const dismissPair = (pair: MemoryContradiction) => {
    const pairKey = [...pair.ids].sort().join(":");
    setDismissedKeys((prev) => {
      const next = new Set(prev);
      next.add(pairKey);
      return next;
    });
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Solid mobile-first header */}
      <header className="sticky top-0 z-20 border-b border-border bg-card pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-3 pb-3">
          <button
            type="button"
            onClick={() => navigate("/settings")}
            aria-label="Back to settings"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground touch-manipulation transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[17px] font-semibold leading-tight tracking-tight">Memories</h1>
              <span className="inline-flex h-5 items-center rounded-full bg-muted px-2 text-[11px] font-medium text-muted-foreground tabular-nums">
                {memories.length}
              </span>
            </div>
            <p className="truncate text-[12px] text-muted-foreground">
              Timeline &amp; contradiction check for your saved facts
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-3.5 py-2 text-[13px] font-semibold text-primary-foreground touch-manipulation transition-transform active:scale-95"
          >
            {addOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{addOpen ? "Close" : "Add"}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-3.5 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        {/* Primary actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExtract}
            disabled={extracting}
            className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 text-[13px] font-medium text-foreground shadow-sm touch-manipulation transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/60 active:scale-[0.98] disabled:opacity-60"
          >
            {extracting ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            ) : (
              <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            )}
            <span className="truncate">{extracting ? "Scanning…" : "Extract recent"}</span>
          </button>

          <button
            type="button"
            onClick={handleAudit}
            disabled={auditing || memories.length < 2}
            className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 text-[13px] font-medium text-foreground shadow-sm touch-manipulation transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/60 active:scale-[0.98] disabled:opacity-60"
          >
            {auditing ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            <span className="truncate">{auditing ? "Checking…" : "Check conflicts"}</span>
          </button>
        </div>

        {/* Inline add memory card */}
        <AnimatePresence initial={false}>
          {addOpen && (
            <motion.form
              onSubmit={handleAdd}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3.5"
            >
              <div>
                <label htmlFor="memory-fact-input" className="text-[12px] font-medium text-muted-foreground">
                  Fact to remember
                </label>
                <input
                  id="memory-fact-input"
                  type="text"
                  value={newFact}
                  onChange={(e) => setNewFact(e.target.value)}
                  maxLength={200}
                  placeholder="e.g. Prefers filter coffee without sugar"
                  className="mt-1.5 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-[16px] sm:text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground/60"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewCategory(cat)}
                    className={`rounded-full border px-3 py-1.5 text-[12px] font-medium touch-manipulation transition-colors ${
                      newCategory === cat
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    {CATEGORY_META[cat].label}
                  </button>
                ))}
              </div>

              {partner?.user_id && (
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-muted-foreground">About:</span>
                  <button
                    type="button"
                    onClick={() => setNewSubject("partner")}
                    className={`rounded-full border px-3 py-1 text-[12px] font-medium touch-manipulation ${
                      newSubject === "partner"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    {partnerName}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewSubject("me")}
                    className={`rounded-full border px-3 py-1 text-[12px] font-medium touch-manipulation ${
                      newSubject === "me"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    {myName}
                  </button>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-xl border border-border bg-background px-3.5 py-2 text-[13px] font-medium text-foreground touch-manipulation active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newFact.trim() || savingNew}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground touch-manipulation transition-transform active:scale-95 disabled:opacity-50"
                >
                  {savingNew ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  Save
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Contradiction / duplicate review section */}
        <AnimatePresence initial={false}>
          {auditResult && activePairs.length > 0 && (
            <motion.section
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className="space-y-2.5"
              aria-label="Contradictions to review"
            >
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-300">
                  Needs review ({activePairs.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setAuditResult(null)}
                  className="text-[12px] font-medium text-muted-foreground touch-manipulation"
                >
                  Hide
                </button>
              </div>

              {activePairs.map((pair) => {
                const left = memoryById.get(pair.ids[0]);
                const right = memoryById.get(pair.ids[1]);
                if (!left || !right) return null;
                const pairKey = [...pair.ids].sort().join(":");
                const isConflict = pair.kind === "conflict";

                return (
                  <div
                    key={pairKey}
                    className="rounded-2xl border border-amber-500/35 bg-card p-3.5 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isConflict
                              ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {isConflict ? "Conflict" : "Duplicate"}
                        </span>
                        <p className="text-[13px] leading-snug text-foreground">{pair.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => dismissPair(pair)}
                        className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium text-muted-foreground touch-manipulation [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
                      >
                        Dismiss
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {[
                        { item: left, other: right, label: "Keep this" },
                        { item: right, other: left, label: "Keep this" },
                      ].map(({ item, other, label }) => (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between gap-2.5 rounded-xl border border-border bg-background p-3"
                        >
                          <div>
                            <p className="text-[13px] leading-snug text-foreground">{item.fact}</p>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {subjectLabel(item.subject_user_id)} · {shortDateOf(item.created_at)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDelete(other.id)}
                            disabled={busyDeleteId === other.id}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-[12px] font-semibold text-foreground touch-manipulation transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:border-primary/40 [@media(hover:hover)_and_(pointer:fine)]:hover:text-primary active:scale-[0.98]"
                          >
                            <Check className="h-3.5 w-3.5" />
                            {label}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </motion.section>
          )}

          {auditResult && activePairs.length === 0 && (
            <motion.div
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/25 bg-card px-3.5 py-3 text-[13px] text-foreground shadow-sm"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="flex-1">
                All clear — no unresolved conflicts across {auditResult.checked} memories.
              </span>
              <button
                type="button"
                onClick={() => setAuditResult(null)}
                aria-label="Dismiss status"
                className="p-1 text-muted-foreground touch-manipulation"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search & filters */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search memories…"
              aria-label="Search memories"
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

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium touch-manipulation transition-colors ${
                categoryFilter === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              All
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium touch-manipulation transition-colors ${
                  categoryFilter === cat
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground"
                }`}
              >
                {CATEGORY_META[cat].label}
              </button>
            ))}
          </div>

          {partner?.user_id && (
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
                  onClick={() => setSubjectFilter(opt.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium touch-manipulation transition-colors ${
                    subjectFilter === opt.id
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Timeline */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <p className="text-[13px]">Loading memories…</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Brain className="h-5 w-5" />
            </div>
            <p className="text-[15px] font-semibold text-foreground">
              {memories.length === 0 ? "No memories saved yet" : "No matches"}
            </p>
            <p className="mx-auto mt-1 max-w-xs text-[13px] text-muted-foreground leading-snug">
              {memories.length === 0
                ? "Add a fact manually or tap Extract recent to gather quiet details from your chat."
                : "Try clearing the search box or switching filters."}
            </p>
          </div>
        ) : (
          <div className="space-y-6 pt-1">
            {groups.map((group) => (
              <section key={group.key}>
                <div className="mb-2.5 flex items-center justify-between px-0.5">
                  <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {group.label}
                  </h2>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {group.items.length}
                  </span>
                </div>

                <div className="relative space-y-2.5 border-l border-border pl-4 ml-1.5">
                  {group.items.map((m) => {
                    const meta = CATEGORY_META[m.category] ?? CATEGORY_META.other;
                    const dayKey = dayKeyOf(m.created_at);
                    const isConfirming = confirmDeleteId === m.id;
                    const isBusy = busyDeleteId === m.id;

                    return (
                      <article
                        key={m.id}
                        className="relative rounded-2xl border border-border bg-card px-3.5 py-3 shadow-sm"
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full ring-2 ring-background ${meta.dot}`}
                        />

                        <p className="text-[14px] leading-relaxed text-foreground break-words">
                          {m.fact}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.chip}`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {subjectLabel(m.subject_user_id)}
                            </span>
                            <span className="text-[11px] text-muted-foreground/70">·</span>
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              {shortDateOf(m.created_at)}
                            </span>
                            {m.source === "auto" && (
                              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                Auto
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {m.source_message_id && (
                              <button
                                type="button"
                                onClick={() => navigate(`/journal?d=${dayKey}`)}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground touch-manipulation [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
                              >
                                <BookOpen className="h-3 w-3" />
                                Day
                              </button>
                            )}

                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(m.id)}
                                  disabled={isBusy}
                                  className="rounded-full bg-destructive px-2.5 py-1 text-[11px] font-semibold text-destructive-foreground touch-manipulation"
                                >
                                  {isBusy ? "…" : "Delete"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-full px-2 py-1 text-[11px] font-medium text-muted-foreground touch-manipulation"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(m.id)}
                                aria-label="Remove memory"
                                className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground touch-manipulation transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-destructive/10 [@media(hover:hover)_and_(pointer:fine)]:hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Memories;
