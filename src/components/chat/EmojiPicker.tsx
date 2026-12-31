import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock, Search, X } from "lucide-react";

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
}

interface RawEmoji {
  id: string;
  name: string;
  keywords: string[];
  version: number;
  skins: { native: string }[];
}
interface RawData {
  categories: { id: string; emojis: string[] }[];
  emojis: Record<string, RawEmoji>;
}
interface Entry {
  id: string;
  search: string;
  skins: string[];
}
interface Section {
  id: string;
  label: string;
  tab: string;
  entries: Entry[];
}

const CATEGORY_META: Record<string, { label: string; tab: string }> = {
  people: { label: "Smileys", tab: "😀" },
  nature: { label: "Nature", tab: "🐻" },
  foods: { label: "Food", tab: "🍔" },
  activity: { label: "Activity", tab: "⚽" },
  places: { label: "Places", tab: "🚗" },
  objects: { label: "Objects", tab: "💡" },
  symbols: { label: "Symbols", tab: "❤️" },
  flags: { label: "Flags", tab: "🏁" },
};

const MAX_VERSION = 15;

let dataPromise: Promise<Section[]> | null = null;
function loadSections(): Promise<Section[]> {
  if (!dataPromise) {
    dataPromise = import("@emoji-mart/data").then((mod) => {
      const data = ((mod as unknown as { default?: RawData }).default ?? mod) as RawData;
      return data.categories
        .filter((c) => CATEGORY_META[c.id])
        .map((c) => ({
          id: c.id,
          ...CATEGORY_META[c.id],
          entries: c.emojis
            .map((id) => data.emojis[id])
            .filter((e) => e && e.version <= MAX_VERSION)
            .map((e) => ({
              id: e.id,
              search: `${e.id} ${e.name} ${e.keywords.join(" ")}`.toLowerCase(),
              skins: e.skins.map((s) => s.native),
            })),
        }));
    });
  }
  return dataPromise;
}

export const preloadEmojiData = () => {
  void loadSections();
};

const RECENT_KEY = "newsofyou_recent_emoji";
const TONE_KEY = "newsofyou_emoji_tone";
const TONES = ["🖐️", "🖐🏻", "🖐🏼", "🖐🏽", "🖐🏾", "🖐🏿"];

const readRecents = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
  } catch {
    return [];
  }
};
const readTone = (): number => {
  try {
    return Math.min(5, Math.max(0, Number(localStorage.getItem(TONE_KEY) || 0)));
  } catch {
    return 0;
  }
};

const EmojiPicker: React.FC<EmojiPickerProps> = ({ onSelect }) => {
  const [sections, setSections] = useState<Section[] | null>(null);
  const [query, setQuery] = useState("");
  const [recents, setRecents] = useState<string[]>(readRecents);
  const [tone, setTone] = useState<number>(readTone);
  const [showTones, setShowTones] = useState(false);
  const [active, setActive] = useState("recent");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    loadSections().then((s) => alive && setSections(s));
    return () => {
      alive = false;
    };
  }, []);

  const pick = useCallback(
    (native: string) => {
      onSelect(native);
      setRecents((prev) => {
        const next = [native, ...prev.filter((e) => e !== native)].slice(0, 28);
        try {
          localStorage.setItem(RECENT_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [onSelect],
  );

  const onGridClick = (e: React.MouseEvent) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-e]");
    if (btn?.dataset.e) pick(btn.dataset.e);
  };

  const skinOf = (en: Entry) => (en.skins.length > 1 ? en.skins[tone] ?? en.skins[0] : en.skins[0]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !sections) return null;
    const out: Entry[] = [];
    for (const s of sections) {
      for (const en of s.entries) {
        if (en.search.includes(q)) out.push(en);
        if (out.length >= 160) return out;
      }
    }
    return out;
  }, [query, sections]);

  const jumpTo = (id: string) => {
    setActive(id);
    setQuery("");
    requestAnimationFrame(() => {
      const el = scrollRef.current?.querySelector<HTMLElement>(`[data-sec="${id}"]`);
      if (el && scrollRef.current) scrollRef.current.scrollTo({ top: el.offsetTop - 4, behavior: "smooth" });
    });
  };

  const onScroll = () => {
    const root = scrollRef.current;
    if (!root || query) return;
    const secs = Array.from(root.querySelectorAll<HTMLElement>("[data-sec]"));
    let cur = secs[0]?.dataset.sec ?? "recent";
    for (const el of secs) if (el.offsetTop - root.scrollTop <= 24) cur = el.dataset.sec!;
    if (cur !== active) setActive(cur);
  };

  const grid = "grid grid-cols-7 sm:grid-cols-8 gap-0.5 px-1";
  const cell =
    "chat-btn chat-btn-hover flex h-10 w-full items-center justify-center rounded-xl text-[25px] leading-none";

  return (
    <div
      className="flex w-full flex-col overflow-hidden rounded-xl bg-background/50"
      style={{ height: "clamp(210px, 36dvh, 290px)" }}
    >
      {/* Search + skin tone */}
      <div className="flex items-center gap-1.5 px-1 pb-2 pt-0.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search emoji"
            className="h-9 w-full rounded-full bg-secondary/75 pl-8 pr-8 text-[16px] sm:text-[13px] outline-none placeholder:text-muted-foreground/75 focus:ring-2 focus:ring-ring/40"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="chat-btn absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowTones((v) => !v)}
            className="chat-btn chat-btn-hover flex h-9 w-9 items-center justify-center rounded-full bg-secondary/75 text-base"
            aria-label="Skin tone"
          >
            {TONES[tone]}
          </button>
          {showTones && (
            <div className="chat-pop-in absolute right-0 top-10 z-20 flex gap-0.5 rounded-full border border-border bg-popover p-1 shadow-xl">
              {TONES.map((t, i) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTone(i);
                    setShowTones(false);
                    try {
                      localStorage.setItem(TONE_KEY, String(i));
                    } catch {
                      // ignore
                    }
                  }}
                  className={`chat-btn flex h-8 w-8 items-center justify-center rounded-full text-base ${
                    i === tone ? "bg-secondary" : ""
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Grid */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        onClick={onGridClick}
        className="flex-1 overflow-y-auto overscroll-contain pb-1 scrollbar-thin"
      >
        {!sections ? (
          <div className="grid grid-cols-7 gap-1.5 p-2 sm:grid-cols-8">
            {Array.from({ length: 32 }).map((_, i) => (
              <div key={i} className="h-9 rounded-lg bg-secondary/70 animate-pulse" />
            ))}
          </div>
        ) : results ? (
          results.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-muted-foreground">No emoji found</p>
          ) : (
            <div className={`${grid} pt-1`}>
              {results.map((en) => {
                const n = skinOf(en);
                return (
                  <button key={en.id} data-e={n} className={cell} type="button">
                    {n}
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <>
            {recents.length > 0 && (
              <section data-sec="recent">
                <h4 className="px-2 pb-1 pt-1.5 text-[11.5px] font-semibold text-muted-foreground">
                  Recent
                </h4>
                <div className={grid}>
                  {recents.map((e) => (
                    <button key={e} data-e={e} className={cell} type="button">
                      {e}
                    </button>
                  ))}
                </div>
              </section>
            )}
            {sections.map((s) => (
              <section
                key={s.id}
                data-sec={s.id}
                style={{
                  contentVisibility: "auto",
                  containIntrinsicSize: `auto ${Math.ceil(s.entries.length / 7) * 42 + 28}px`,
                }}
              >
                <h4 className="px-2 pb-1 pt-2 text-[11.5px] font-semibold text-muted-foreground">
                  {s.label}
                </h4>
                <div className={grid}>
                  {s.entries.map((en) => {
                    const n = skinOf(en);
                    return (
                      <button key={en.id} data-e={n} className={cell} type="button">
                        {n}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </>
        )}
      </div>

      {/* Category strip — horizontally scrollable on narrow phones */}
      <div className="chat-no-scrollbar flex items-center justify-between gap-0.5 overflow-x-auto border-t border-border/60 px-1 pt-1.5">
        {recents.length > 0 && (
          <TabBtn on={active === "recent" && !query} onClick={() => jumpTo("recent")} label="Recent">
            <Clock className="h-[17px] w-[17px]" strokeWidth={1.85} />
          </TabBtn>
        )}
        {(sections ?? []).map((s) => (
          <TabBtn key={s.id} on={active === s.id && !query} onClick={() => jumpTo(s.id)} label={s.label}>
            <span className="text-[17px] leading-none">{s.tab}</span>
          </TabBtn>
        ))}
      </div>
    </div>
  );
};

const TabBtn: React.FC<{
  on: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}> = ({ on, onClick, label, children }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    className={`chat-btn relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
      on ? "bg-primary/12 text-primary" : "text-muted-foreground chat-btn-hover"
    }`}
  >
    {children}
  </button>
);

export default EmojiPicker;
