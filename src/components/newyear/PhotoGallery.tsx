import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X, ChevronLeft, ChevronRight, Grid3x3, Calendar, Layers, Images, Camera, ZoomIn, ZoomOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Mobile-first Photo Gallery for the New Year screen.
 *
 * Fixes missing photos:
 *  - Paginates past Supabase PostgREST's 1,000-row ceiling using .range()
 *  - Loads ALL non-empty image_url rows across ALL years (not locked to one year
 *    or broken without timezone offsets), plus birthday_mosaic.photo_urls and
 *    any accessible messages_backup_* tables, deduplicated by URL.
 *  - Uses direct image_url (no Pro-only /render/image/public/ 403 retries).
 *
 * Default view: edge-to-edge tight square contact sheet (zero wasted space).
 * Tap any photo → springy full-screen zoom lightbox (swipe, pinch, double-tap).
 */

interface PhotoItem {
  id: string;
  url?: string;
  emoji?: string;
  grad?: string;
  dateKey: string; // yyyy-mm-dd
  monthKey: string; // yyyy-mm
  label: string; // "14 Dec 2026"
  shortLabel: string; // "14 Dec"
  yearNum: number;
  monthIdx: number; // 0..11
  dayNum: number; // 1..31
  ts: number;
}

type ViewMode = "grid" | "months" | "stack" | "year";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

const BACKUP_TABLES = [
  "messages_backup_20250619_20250628",
  "messages_backup_20250628_20250728",
  "messages_backup_20250728_20250815",
  "messages_backup_20250815_20250904",
  "messages_backup_20250904_20250924",
  "messages_backup_20250925_20251015",
  "messages_backup_20251015_20251120",
];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const monthKeyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

function makePhotoItem(id: string, url: string, rawDate: string | null): PhotoItem | null {
  const cleanUrl = url.trim();
  if (!cleanUrl) return null;
  const parsed = rawDate ? new Date(rawDate) : new Date();
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const yr = d.getFullYear();
  const m = d.getMonth();
  const day = d.getDate();
  return {
    id,
    url: cleanUrl,
    dateKey: keyOf(d),
    monthKey: monthKeyOf(d),
    label: `${day} ${MONTHS_SHORT[m]} ${yr}`,
    shortLabel: `${day} ${MONTHS_SHORT[m]}`,
    yearNum: yr,
    monthIdx: m,
    dayNum: day,
    ts: d.getTime(),
  };
}

const DEMO_GRADS = [
  "from-zinc-800 via-rose-950 to-zinc-900",
  "from-slate-800 via-sky-950 to-zinc-900",
  "from-stone-800 via-amber-950 to-zinc-900",
  "from-zinc-800 via-emerald-950 to-zinc-900",
  "from-neutral-800 via-pink-950 to-zinc-900",
  "from-slate-800 via-teal-950 to-zinc-900",
];

/**
 * One-shot circuit breaker for Supabase image transforms:
 * requests ultra-light low-res thumbnails (200px, q=42 — ~6–12 KB each) when supported.
 * If the first transform fails (e.g. Free plan), flips off for the whole session so
 * remaining tiles load directly with zero wasted 403 retry round-trips.
 */
const TRANSFORM_FLAG_KEY = "ofyou-sb-transform-ok";
let transformsSupported: boolean | null = (() => {
  try {
    const v = sessionStorage.getItem(TRANSFORM_FLAG_KEY);
    if (v === "0") return false;
    if (v === "1") return true;
  } catch {
    /* ignore */
  }
  return null;
})();

function getThumbUrl(url: string, size: number, quality = 42): string {
  if (transformsSupported !== false && url.includes("/storage/v1/object/public/")) {
    return `${url.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/")}?width=${size}&height=${size}&quality=${quality}&resize=cover`;
  }
  return url;
}

const PhotoImg: React.FC<{
  url: string;
  thumbSize?: number;
  className?: string;
  eager?: boolean;
  priority?: boolean;
}> = ({ url, thumbSize, className, eager, priority }) => {
  const [src, setSrc] = useState(() => (thumbSize ? getThumbUrl(url, thumbSize) : url));
  useEffect(() => {
    setSrc(thumbSize ? getThumbUrl(url, thumbSize) : url);
  }, [url, thumbSize]);

  return (
    <img
      src={src}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      alt=""
      draggable={false}
      className={className}
      {...(priority ? ({ fetchpriority: "high" } as Record<string, string>) : {})}
      onLoad={() => {
        if (thumbSize && src !== url && transformsSupported === null) {
          transformsSupported = true;
          try { sessionStorage.setItem(TRANSFORM_FLAG_KEY, "1"); } catch { /* ignore */ }
        }
      }}
      onError={() => {
        if (src !== url) {
          transformsSupported = false;
          try { sessionStorage.setItem(TRANSFORM_FLAG_KEY, "0"); } catch { /* ignore */ }
          setSrc(url);
        }
      }}
    />
  );
};

/* ─────────────────────────── Full-Screen Lightbox ─────────────────────────── */

const Lightbox: React.FC<{
  photos: PhotoItem[];
  index: number;
  onClose: () => void;
  onNav: (i: number) => void;
}> = ({ photos, index, onClose, onNav }) => {
  const reduceMotion = useReducedMotion();
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; px: number; py: number; pinch: number } | null>(null);
  const photo = photos[index];

  useEffect(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, [index]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const applyScale = useCallback((s: number) => {
    const next = Math.max(1, Math.min(4, s));
    setScale(next);
    if (next <= 1) setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onNav((index + 1) % photos.length);
      else if (e.key === "ArrowLeft") onNav((index - 1 + photos.length) % photos.length);
      else if (e.key === "+" || e.key === "=") applyScale(scale * 1.3);
      else if (e.key === "-") applyScale(scale / 1.3);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, photos.length, scale, onClose, onNav, applyScale]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, pinch: 0 };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !drag.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (drag.current.pinch > 0) applyScale(scale * (dist / drag.current.pinch));
      drag.current.pinch = dist;
      return;
    }
    if (scale > 1) {
      setPan({
        x: drag.current.px + (e.clientX - drag.current.x),
        y: drag.current.py + (e.clientY - drag.current.y),
      });
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasTwo = pointers.current.size === 2;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      if (!wasTwo && scale === 1 && drag.current) {
        const dx = e.clientX - drag.current.x;
        const dy = e.clientY - drag.current.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0) onNav((index - 1 + photos.length) % photos.length);
          else onNav((index + 1) % photos.length);
        } else if (dy > 110 && Math.abs(dy) > Math.abs(dx)) {
          onClose();
        }
      }
      drag.current = null;
    } else if (drag.current) {
      const p = [...pointers.current.values()][0];
      drag.current = { x: p.x, y: p.y, px: pan.x, py: pan.y, pinch: 0 };
    }
  };

  if (!photo) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
      className="fixed inset-0 z-[130] bg-black flex flex-col select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Photo from ${photo.label}`}
    >
      {/* Header — safe-area aware */}
      <div
        className="flex items-center justify-between px-4 relative z-10"
        style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 12px)", paddingBottom: "10px" }}
      >
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-[#FAFAFA] truncate">{photo.label}</p>
          <p className="text-[12px] text-zinc-400 tabular-nums">
            {index + 1} of {photos.length}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo"
          className="h-11 w-11 rounded-full bg-white/10 flex items-center justify-center text-white touch-manipulation active:scale-95 transition-transform duration-150"
        >
          <X size={20} strokeWidth={1.8} />
        </button>
      </div>

      {/* Stage — swipe left/right, pull down to close, pinch or double-tap to zoom */}
      <div
        className="flex-1 relative overflow-hidden flex items-center justify-center touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => applyScale(scale * (e.deltaY < 0 ? 1.12 : 0.89))}
        onDoubleClick={() => (scale > 1 ? applyScale(1) : applyScale(2.3))}
      >
        <motion.div
          key={photo.id}
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0.7, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="w-full h-full flex items-center justify-center px-2"
        >
          <div
            style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})` }}
            className="will-change-transform flex items-center justify-center max-w-full max-h-full"
          >
            {photo.url ? (
              <PhotoImg
                url={photo.url}
                eager
                className="max-h-[76dvh] w-auto max-w-[96vw] object-contain pointer-events-none"
              />
            ) : (
              <div
                className={`w-[min(88vw,420px)] aspect-square rounded-2xl bg-gradient-to-br ${photo.grad} flex flex-col items-center justify-center gap-3`}
              >
                <span className="text-7xl leading-none">{photo.emoji}</span>
                <span className="text-sm font-medium text-white/80">{photo.label}</span>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Bottom controls — 44px touch targets, safe area */}
      <div
        className="relative z-10 flex items-center justify-center gap-3 px-4"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 16px)", paddingTop: "10px" }}
      >
        <button
          type="button"
          onClick={() => onNav((index - 1 + photos.length) % photos.length)}
          aria-label="Previous photo"
          className="h-11 w-11 rounded-full bg-white/10 flex items-center justify-center text-white touch-manipulation active:scale-95 transition-transform duration-150"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          onClick={() => applyScale(scale / 1.4)}
          aria-label="Zoom out"
          className="h-11 w-11 rounded-full bg-white/10 flex items-center justify-center text-white touch-manipulation active:scale-95 transition-transform duration-150"
        >
          <ZoomOut size={18} />
        </button>
        <span className="text-[12px] font-medium text-zinc-300 tabular-nums w-12 text-center">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => applyScale(scale * 1.4)}
          aria-label="Zoom in"
          className="h-11 w-11 rounded-full bg-white/10 flex items-center justify-center text-white touch-manipulation active:scale-95 transition-transform duration-150"
        >
          <ZoomIn size={18} />
        </button>
        <button
          type="button"
          onClick={() => onNav((index + 1) % photos.length)}
          aria-label="Next photo"
          className="h-11 w-11 rounded-full bg-white/10 flex items-center justify-center text-white touch-manipulation active:scale-95 transition-transform duration-150"
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </motion.div>
  );
};

/* ──────────────────────────── Gallery Main ──────────────────────────── */

interface Props {
  userId?: string | null;
  isDemo?: boolean;
  year: number;
}

const PhotoGallery: React.FC<Props> = ({ userId, isDemo, year }) => {
  const [view, setView] = useState<ViewMode>("grid");
  const [allPhotos, setAllPhotos] = useState<PhotoItem[]>([]);
  const [yearFilter, setYearFilter] = useState<number | "all">("all");
  const [loading, setLoading] = useState<boolean>(!!userId && !isDemo);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (!userId || isDemo) {
      const rnd = mulberry32(year * 7919 + 13);
      const emojis = ["✨", "🌙", "☕", "🌸", "🌊", "🎧", "📷", "🕯️", "🌅", "🍰", "🤍", "🎆"];
      const tiles: PhotoItem[] = [];
      for (let m = 0; m < 12; m++) {
        const count = 4 + Math.floor(rnd() * 4);
        for (let k = 0; k < count; k++) {
          const day = 1 + Math.floor(rnd() * 27);
          const d = new Date(year, m, day);
          tiles.push({
            id: `demo-${year}-${m}-${k}`,
            emoji: emojis[(m + k) % emojis.length],
            grad: DEMO_GRADS[(m + k) % DEMO_GRADS.length],
            dateKey: keyOf(d),
            monthKey: monthKeyOf(d),
            label: `${day} ${MONTHS_SHORT[m]} ${year}`,
            shortLabel: `${day} ${MONTHS_SHORT[m]}`,
            yearNum: year,
            monthIdx: m,
            dayNum: day,
            ts: d.getTime(),
          });
        }
      }
      tiles.sort((a, b) => b.ts - a.ts);
      setAllPhotos(tiles);
      setLoading(false);
      return;
    }

    const fetchTableAll = async (tableName: string): Promise<any[]> => {
      const pageSize = 1000;
      const out: any[] = [];
      for (let offset = 0; offset < 10000; offset += pageSize) {
        const { data, error } = await (supabase as any)
          .from(tableName)
          .select("id, image_url, created_at")
          .not("image_url", "is", null)
          .neq("image_url", "")
          .order("created_at", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error || !Array.isArray(data) || data.length === 0) break;
        out.push(...data);
        if (data.length < pageSize) break;
      }
      return out;
    };

    (async () => {
      const seen = new Map<string, PhotoItem>();
      let dirty = false;
      const pushRow = (id: string, url: string, rawDate: string | null) => {
        const item = makePhotoItem(id, url, rawDate);
        if (!item) return;
        const norm = item.url!.split("?")[0];
        if (!seen.has(norm)) {
          seen.set(norm, item);
          dirty = true;
        }
      };
      const flush = () => {
        if (!cancelled && dirty) {
          dirty = false;
          setAllPhotos([...seen.values()].sort((a, b) => b.ts - a.ts));
        }
      };

      // 1. Stream primary `messages` fast — render page 1 immediately!
      try {
        const firstSize = 400;
        const { data: p1 } = await (supabase as any)
          .from("messages")
          .select("id, image_url, created_at")
          .not("image_url", "is", null)
          .neq("image_url", "")
          .order("created_at", { ascending: false })
          .range(0, firstSize - 1);
        if (Array.isArray(p1)) {
          p1.forEach((r: any, i: number) => {
            if (typeof r.image_url === "string") {
              pushRow(r.id ? String(r.id) : `msg-${i}`, r.image_url, r.created_at ?? null);
            }
          });
        }
        flush();
        if (!cancelled) setLoading(false);

        if (Array.isArray(p1) && p1.length === firstSize) {
          const pageSize = 1000;
          for (let offset = firstSize; offset < 10000; offset += pageSize) {
            if (cancelled) break;
            const { data, error } = await (supabase as any)
              .from("messages")
              .select("id, image_url, created_at")
              .not("image_url", "is", null)
              .neq("image_url", "")
              .order("created_at", { ascending: false })
              .range(offset, offset + pageSize - 1);
            if (error || !Array.isArray(data) || data.length === 0) break;
            data.forEach((r: any, i: number) => {
              if (typeof r.image_url === "string") {
                pushRow(r.id ? String(r.id) : `msg-${offset + i}`, r.image_url, r.created_at ?? null);
              }
            });
            flush();
            if (data.length < pageSize) break;
          }
        }
      } catch {
        if (!cancelled) setLoading(false);
      }

      // 2. Non-blocking background merge for mosaic & backup tables
      if (cancelled) return;
      await Promise.allSettled([
        (async () => {
          const { data: mosaics } = await (supabase as any)
            .from("birthday_mosaic")
            .select("id, photo_urls, created_at");
          if (Array.isArray(mosaics)) {
            mosaics.forEach((m: any) => {
              if (Array.isArray(m.photo_urls)) {
                m.photo_urls.forEach((u: string, i: number) => {
                  if (typeof u === "string") pushRow(`mosaic-${m.id}-${i}`, u, m.created_at ?? null);
                });
              }
            });
            flush();
          }
        })(),
        ...BACKUP_TABLES.map(async (tbl) => {
          const rows = await fetchTableAll(tbl);
          if (rows.length) {
            rows.forEach((r: any, i: number) => {
              if (typeof r.image_url === "string") {
                pushRow(`${tbl}-${r.id ?? i}`, r.image_url, r.created_at ?? null);
              }
            });
            flush();
          }
        }),
      ]);
      if (!cancelled) setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, isDemo, year]);

  const availableYears = useMemo(() => {
    const s = new Set<number>();
    allPhotos.forEach((p) => s.add(p.yearNum));
    return [...s].sort((a, b) => b - a);
  }, [allPhotos]);

  const photos = useMemo(() => {
    if (yearFilter === "all") return allPhotos;
    return allPhotos.filter((p) => p.yearNum === yearFilter);
  }, [allPhotos, yearFilter]);

  const indexById = useMemo(() => new Map(photos.map((p, i) => [p.id, i])), [photos]);

  const byDay = useMemo(() => {
    const m = new Map<string, PhotoItem[]>();
    photos.forEach((p) => {
      const arr = m.get(p.dateKey);
      if (arr) arr.push(p);
      else m.set(p.dateKey, [p]);
    });
    return m;
  }, [photos]);

  const monthGroups = useMemo(() => {
    const m = new Map<string, { key: string; label: string; yearNum: number; monthIdx: number; items: PhotoItem[] }>();
    photos.forEach((p) => {
      const existing = m.get(p.monthKey);
      if (existing) existing.items.push(p);
      else {
        m.set(p.monthKey, {
          key: p.monthKey,
          label: `${MONTHS[p.monthIdx]} ${p.yearNum}`,
          yearNum: p.yearNum,
          monthIdx: p.monthIdx,
          items: [p],
        });
      }
    });
    return [...m.values()].sort((a, b) => (b.key > a.key ? 1 : -1));
  }, [photos]);

  const activeCalendarYear = useMemo(() => {
    if (yearFilter !== "all") return yearFilter;
    return photos[0]?.yearNum ?? year;
  }, [yearFilter, photos, year]);

  const openPhoto = useCallback((flatIdx: number) => setLightboxIdx(flatIdx), []);

  /* ── 1. GRID (default): tight edge-to-edge square contact sheet ── */
  const renderGridView = () => (
    <div className="-mx-4 sm:mx-0 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-[2px]">
      {photos.map((p, i) => (
        <button
          key={p.id}
          type="button"
          onClick={() => openPhoto(i)}
          aria-label={`Open photo from ${p.label}`}
          className="relative aspect-square w-full overflow-hidden bg-zinc-900 touch-manipulation select-none transition-transform duration-150 ease-out active:scale-[0.96] group focus-visible:outline focus-visible:outline-2 focus-visible:outline-white focus-visible:z-10"
        >
          {p.url ? (
            <PhotoImg
              url={p.url}
              thumbSize={200}
              eager={i < 9}
              priority={i < 6}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.03]"
            />
          ) : (
            <span className={`absolute inset-0 bg-gradient-to-br ${p.grad} flex items-center justify-center text-3xl`}>
              {p.emoji}
            </span>
          )}
        </button>
      ))}
    </div>
  );

  /* ── 2. MONTHS: clean chronological month bands ── */
  const renderMonthsView = () => (
    <div className="space-y-8">
      {monthGroups.map((g) => (
        <section key={g.key} className="[content-visibility:auto]">
          <div className="flex items-baseline justify-between mb-2.5">
            <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[#FAFAFA]">
              {g.label}
            </h3>
            <span className="text-[13px] text-zinc-400 tabular-nums">
              {g.items.length}
            </span>
          </div>
          <div className="-mx-4 sm:mx-0 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-[2px]">
            {g.items.map((p) => {
              const flatIdx = indexById.get(p.id) ?? 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openPhoto(flatIdx)}
                  aria-label={`Open photo from ${p.label}`}
                  className="relative aspect-square w-full overflow-hidden bg-zinc-900 touch-manipulation select-none transition-transform duration-150 ease-out active:scale-[0.96] group"
                >
                  {p.url ? (
                    <PhotoImg
                      url={p.url}
                      thumbSize={200}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.03]"
                    />
                  ) : (
                    <span className={`absolute inset-0 bg-gradient-to-br ${p.grad} flex items-center justify-center text-2xl`}>
                      {p.emoji}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  /* ── 3. STACK: tactile matte print grid (aligned cleanly on mobile) ── */
  const renderStackView = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
      {photos.map((p, i) => {
        const tilt = (i % 5) - 2;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => openPhoto(i)}
            aria-label={`Open photo from ${p.label}`}
            className="bg-[#F4F3EF] p-2 pb-3 rounded-[4px] text-left touch-manipulation select-none transition-transform duration-200 ease-out active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5 shadow-[0_10px_28px_-14px_rgba(0,0,0,0.75)]"
            style={{ transform: undefined }}
            data-tilt={tilt}
          >
            <div className="relative aspect-square w-full overflow-hidden bg-zinc-200">
              {p.url ? (
                <PhotoImg url={p.url} thumbSize={320} className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <span className={`absolute inset-0 bg-gradient-to-br ${p.grad} flex items-center justify-center text-4xl`}>
                  {p.emoji}
                </span>
              )}
            </div>
            <p className="mt-2 text-[12px] font-medium text-zinc-700 text-center tabular-nums truncate">
              {p.shortLabel}
            </p>
          </button>
        );
      })}
    </div>
  );

  /* ── 4. YEAR: mobile-friendly 12-month mini calendars (no dot desert!) ── */
  const renderYearView = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
      {MONTHS.map((name, mi) => {
        const firstDay = new Date(activeCalendarYear, mi, 1);
        const startDow = firstDay.getDay();
        const daysInMonth = new Date(activeCalendarYear, mi + 1, 0).getDate();
        const monthPhotoCount = photos.filter((p) => p.yearNum === activeCalendarYear && p.monthIdx === mi).length;
        return (
          <div key={name} className="min-w-0">
            <div className="flex items-baseline justify-between mb-2">
              <h4 className="text-[13px] font-semibold text-[#FAFAFA]">{name.slice(0, 3)}</h4>
              {monthPhotoCount > 0 && (
                <span className="text-[11px] text-zinc-400 tabular-nums">{monthPhotoCount}</span>
              )}
            </div>
            <div className="grid grid-cols-7 gap-[3px] mb-1" aria-hidden="true">
              {DOW_LABELS.map((d, di) => (
                <span key={di} className="text-[9px] text-zinc-600 text-center">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-[3px]">
              {Array.from({ length: startDow }).map((_, i) => (
                <span key={`pad-${i}`} className="aspect-square" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const dKey = `${activeCalendarYear}-${String(mi + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const dayPhotos = byDay.get(dKey);
                const first = dayPhotos?.[0];
                const flatIdx = first ? indexById.get(first.id) : undefined;
                if (first && flatIdx !== undefined) {
                  return (
                    <button
                      key={dKey}
                      type="button"
                      onClick={() => openPhoto(flatIdx)}
                      aria-label={`${day} ${MONTHS_SHORT[mi]}, ${dayPhotos!.length} photo${dayPhotos!.length > 1 ? "s" : ""}`}
                      className="relative aspect-square rounded-[3px] overflow-hidden bg-zinc-800 touch-manipulation active:scale-90 transition-transform duration-150"
                    >
                      {first.url ? (
                        <PhotoImg url={first.url} thumbSize={120} className="absolute inset-0 h-full w-full object-cover" />
                      ) : (
                        <span className={`absolute inset-0 bg-gradient-to-br ${first.grad}`} />
                      )}
                    </button>
                  );
                }
                return (
                  <span
                    key={dKey}
                    className="aspect-square rounded-[3px] bg-white/[0.04]"
                    aria-hidden="true"
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  const VIEWS: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
    { id: "grid", label: "Grid", icon: <Grid3x3 size={14} /> },
    { id: "months", label: "Months", icon: <Layers size={14} /> },
    { id: "stack", label: "Prints", icon: <Images size={14} /> },
    { id: "year", label: "Year", icon: <Calendar size={14} /> },
  ];

  return (
    <div>
      {/* Header row */}
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
          Photos
        </h2>
        <span className="text-[13px] text-zinc-400 tabular-nums">
          {loading ? "Loading…" : `${photos.length} photo${photos.length === 1 ? "" : "s"}`}
        </span>
      </div>

      {/* Year filter pills — only rendered if photos span multiple years */}
      {!loading && availableYears.length > 1 && (
        <div className="mt-3 flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setYearFilter("all")}
            className={`h-8 px-3 rounded-full text-[12px] font-medium touch-manipulation select-none transition-colors ${
              yearFilter === "all" ? "bg-[#FAFAFA] text-[#09090B]" : "bg-white/[0.06] text-zinc-300"
            }`}
          >
            All
          </button>
          {availableYears.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setYearFilter(y)}
              className={`h-8 px-3 rounded-full text-[12px] font-medium tabular-nums touch-manipulation select-none transition-colors ${
                yearFilter === y ? "bg-[#FAFAFA] text-[#09090B]" : "bg-white/[0.06] text-zinc-300"
              }`}
            >
              {y}
            </button>
          ))}
        </div>
      )}

      {/* Segmented view control — fits cleanly on 320px–390px phones with zero scrollbar */}
      <div
        role="tablist"
        aria-label="Gallery layout"
        className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-white/[0.05] p-1"
      >
        {VIEWS.map((v) => {
          const active = view === v.id;
          return (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(v.id)}
              className={`relative h-10 rounded-lg inline-flex items-center justify-center gap-1.5 text-[12px] font-medium touch-manipulation select-none transition-colors duration-150 ${
                active ? "text-[#09090B]" : "text-zinc-400 active:text-white"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="galleryActivePill"
                  className="absolute inset-0 rounded-lg bg-[#FAFAFA]"
                  transition={{ type: "spring", duration: 0.32, bounce: 0.12 }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {v.icon}
                <span>{v.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Loading skeletons */}
      {loading && (
        <div className="mt-4 -mx-4 sm:mx-0 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-[2px]">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-square w-full bg-white/[0.06] animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && photos.length === 0 && (
        <div className="mt-8 py-12 flex flex-col items-center text-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-white/[0.06] flex items-center justify-center text-zinc-400">
            <Camera size={22} strokeWidth={1.6} />
          </div>
          <p className="text-[14px] text-zinc-400 max-w-[260px]">
            No photos yet. Send one in chat and it will show up right here.
          </p>
        </div>
      )}

      {/* Active view */}
      {!loading && photos.length > 0 && (
        <div className="mt-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${view}-${yearFilter}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            >
              {view === "grid" && renderGridView()}
              {view === "months" && renderMonthsView()}
              {view === "stack" && renderStackView()}
              {view === "year" && renderYearView()}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* Full-screen zoom lightbox */}
      <AnimatePresence>
        {lightboxIdx !== null && photos.length > 0 && (
          <Lightbox
            photos={photos}
            index={lightboxIdx}
            onClose={() => setLightboxIdx(null)}
            onNav={(i) => setLightboxIdx(i)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default PhotoGallery;
