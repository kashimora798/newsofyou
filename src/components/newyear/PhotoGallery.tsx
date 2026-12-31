import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight, CalendarDays, LayoutGrid, Layers, Images, ZoomIn, ZoomOut, Camera } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/**
 * 📸 365-Day Photo Gallery for the New Year section.
 * Switchable views (all in one screen):
 *  · Year      — GitHub-style calendar: every day of the year as a cell,
 *                photo thumbnail where a photo was shared that day.
 *  · Masonry   — Pinterest columns of every photo.
 *  · Months    — photos grouped under each month.
 *  · Polaroids — taped scrapbook wall.
 * Tap any photo → zoom lightbox (pinch / wheel / double-tap / drag-pan,
 * ←/→/Esc keys). Performance: Supabase render-image thumbnails at the
 * exact display width (cover-cropped), lazy loading + async decode,
 * original-URL fallback on transform error, content-visibility for the
 * long Months list, and no per-item mount animations (instant switches).
 */

interface PhotoItem {
  id: string;
  url?: string; // real photo
  emoji?: string; // demo tile
  grad?: string; // demo tile gradient
  dateKey: string; // yyyy-mm-dd
  label: string; // "14 Dec 2026"
  shortLabel: string; // "14 Dec"
  dayIndex: number; // 0-based day of year
  monthIdx: number; // 0..11
}

interface DayCell {
  index: number;
  key: string;
  label: string;
  short: string;
  monthIdx: number;
}

type ViewMode = "year" | "masonry" | "months" | "polaroids";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Supabase storage → resized/WebP thumbnail at display width; falls back to original elsewhere (and on error). */
function thumbUrl(url: string, width: number): string {
  if (url.includes("/storage/v1/object/public/")) {
    return `${url.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/")}?width=${width}&quality=70&resize=cover`;
  }
  return url;
}

const SmartImg: React.FC<{ url: string; width: number; className?: string; eager?: boolean }> = ({ url, width, className, eager }) => (
  <img
    src={thumbUrl(url, width)}
    loading={eager ? "eager" : "lazy"}
    decoding="async"
    alt=""
    draggable={false}
    className={className}
    onError={(e) => {
      const t = e.currentTarget;
      if (!t.dataset.fbk) { t.dataset.fbk = "1"; t.src = url; }
    }}
  />
);

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const DEMO_EMOJI: Record<number, string[]> = {
  0: ["❄️", "🧣", "☕"], 1: ["💝", "🌹", "🍫"], 2: ["🌸", "🐣", "🌷"], 3: ["🌷", "☀️", "🧺"],
  4: ["🌻", "🍓", "🎋"], 5: ["🏖️", "🌊", "🍦"], 6: ["🌴", "🍉", "🎆"], 7: ["🏝️", "🌅", "🎇"],
  8: ["🍂", "🎒", "📚"], 9: ["🎃", "🍁", "🕸️"], 10: ["🪔", "🍪", "🧡"], 11: ["🎄", "🎆", "⛄"],
};
const DEMO_GRADS = [
  "from-violet-800 via-rose-900 to-amber-800", "from-sky-900 via-indigo-900 to-rose-900",
  "from-emerald-900 via-teal-900 to-sky-900", "from-amber-800 via-orange-900 to-rose-900",
  "from-fuchsia-900 via-purple-900 to-indigo-900", "from-rose-900 via-pink-900 to-amber-800",
  "from-slate-800 via-indigo-900 to-violet-900", "from-teal-900 via-emerald-900 to-amber-900",
];

/* ───────────────────────────── Zoom lightbox ───────────────────────────── */

const Lightbox: React.FC<{
  photos: PhotoItem[];
  index: number;
  totalDays: number;
  onClose: () => void;
  onNav: (i: number) => void;
}> = ({ photos, index, totalDays, onClose, onNav }) => {
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; px: number; py: number; pinch: number } | null>(null);
  const photo = photos[index];

  useEffect(() => { setScale(1); setPan({ x: 0, y: 0 }); }, [index]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const clampScale = (s: number) => Math.max(1, Math.min(4, s));
  const applyScale = (s: number) => {
    const next = clampScale(s);
    setScale(next);
    if (next <= 1) setPan({ x: 0, y: 0 });
  };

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
  });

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
      setPan({ x: drag.current.px + (e.clientX - drag.current.x), y: drag.current.py + (e.clientY - drag.current.y) });
    }
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasTwo = pointers.current.size === 2;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      // swipe to navigate when not zoomed
      if (!wasTwo && scale === 1 && drag.current) {
        const dx = e.clientX - drag.current.x;
        if (dx > 70) onNav((index - 1 + photos.length) % photos.length);
        else if (dx < -70) onNav((index + 1) % photos.length);
      }
      drag.current = null;
    } else if (drag.current) {
      const p = [...pointers.current.values()][0];
      drag.current = { x: p.x, y: p.y, px: pan.x, py: pan.y, pinch: 0 };
    }
  };

  if (!photo) return null;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[130] bg-black/95 backdrop-blur-sm flex flex-col select-none">
      {/* top bar */}
      <div className="flex items-center justify-between px-4 py-3 relative z-10">
        <span className="text-white/70 text-xs font-bold tabular-nums">{index + 1} / {photos.length}</span>
        <span className="text-white/50 text-xs hidden sm:block">{photo.label} · Day {photo.dayIndex + 1} of {totalDays}</span>
        <button onClick={onClose} aria-label="Close zoom view" className="h-9 w-9 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white active:scale-90 transition"><X size={17} /></button>
      </div>

      {/* stage */}
      <div
        className="flex-1 relative overflow-hidden flex items-center justify-center touch-none"
        style={{ cursor: scale > 1 ? "grab" : "default" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => applyScale(scale * (e.deltaY < 0 ? 1.12 : 0.89))}
        onDoubleClick={() => (scale > 1 ? applyScale(1) : applyScale(2.4))}
      >
        <div style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }} className="will-change-transform">
          {photo.url ? (
            <SmartImg url={photo.url} width={1400} eager className="max-h-[72vh] w-auto max-w-[92vw] rounded-lg shadow-2xl object-contain pointer-events-none" />
          ) : (
            <div className={`w-[min(86vw,480px)] aspect-[4/5] max-h-[72vh] rounded-2xl bg-gradient-to-br ${photo.grad} flex flex-col items-center justify-center gap-4 shadow-2xl pointer-events-none`}>
              <span className="text-[8rem] leading-none">{photo.emoji}</span>
              <span className="text-white/85 font-bold">{photo.label}</span>
            </div>
          )}
        </div>
        {scale === 1 && <p className="absolute bottom-2 inset-x-0 text-center text-white/35 text-[11px] pointer-events-none">pinch · scroll · double-tap to zoom 🔍</p>}
      </div>

      {/* controls */}
      <div className="relative z-10 flex items-center justify-center gap-2 pb-5 pt-1 px-4">
        <button onClick={() => onNav((index - 1 + photos.length) % photos.length)} aria-label="Previous photo" className="h-11 w-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white active:scale-90 transition"><ChevronLeft size={19} /></button>
        <button onClick={() => applyScale(scale / 1.4)} aria-label="Zoom out" className="h-11 w-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white active:scale-90 transition"><ZoomOut size={17} /></button>
        <span className="text-white/80 text-xs font-black tabular-nums w-12 text-center">{Math.round(scale * 100)}%</span>
        <button onClick={() => applyScale(scale * 1.4)} aria-label="Zoom in" className="h-11 w-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white active:scale-90 transition"><ZoomIn size={17} /></button>
        <button onClick={() => onNav((index + 1) % photos.length)} aria-label="Next photo" className="h-11 w-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white active:scale-90 transition"><ChevronRight size={19} /></button>
      </div>
      <p className="sm:hidden text-center text-white/45 text-[11px] pb-4 -mt-3">{photo.label} · Day {photo.dayIndex + 1} of {totalDays}</p>
    </motion.div>
  );
};

/* ───────────────────────────── Gallery ───────────────────────────── */

interface Props {
  userId?: string | null;
  isDemo?: boolean;
  year: number;
}

const PhotoGallery: React.FC<Props> = ({ userId, isDemo, year }) => {
  const [view, setView] = useState<ViewMode>("year");
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState<boolean>(!!userId && !isDemo);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const totalDays = useMemo(() => (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365), [year]);

  const days = useMemo<DayCell[]>(() => {
    const out: DayCell[] = [];
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(year, 0, 1 + i);
      out.push({
        index: i,
        key: keyOf(d),
        label: `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${year}`,
        short: `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`,
        monthIdx: d.getMonth(),
      });
    }
    return out;
  }, [year, totalDays]);

  // ── load: real shared photos (signed in) or deterministic demo tiles ──
  useEffect(() => {
    let cancelled = false;
    if (!userId || isDemo) {
      const rnd = mulberry32(year * 7919 + 13);
      const tiles: PhotoItem[] = [];
      days.forEach((day) => {
        const mine = [];
        if (rnd() < 0.58) mine.push(rnd());
        if (rnd() < 0.16) mine.push(rnd());
        mine.forEach((r, k) => {
          const emo = DEMO_EMOJI[day.monthIdx];
          tiles.push({
            id: `${day.key}-${k}`,
            emoji: emo[Math.floor(r * emo.length)],
            grad: DEMO_GRADS[Math.floor(rnd() * DEMO_GRADS.length)],
            dateKey: day.key,
            label: day.label,
            shortLabel: day.short,
            dayIndex: day.index,
            monthIdx: day.monthIdx,
          });
        });
      });
      setPhotos(tiles);
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const { data: rows } = await (supabase as any)
          .from("messages")
          .select("id, image_url, created_at")
          .not("image_url", "is", null)
          .gte("created_at", `${year}-01-01T00:00:00`)
          .lt("created_at", `${year + 1}-01-01T00:00:00`)
          .order("created_at", { ascending: true })
          .limit(2000);
        if (!cancelled && Array.isArray(rows)) {
          const dayByKey = new Map(days.map((d) => [d.key, d]));
          setPhotos(
            rows
              .filter((r: any) => r.image_url && r.created_at)
              .map((r: any, i: number) => {
                const d = new Date(r.created_at);
                const key = keyOf(d);
                const cell = dayByKey.get(key);
                return {
                  id: r.id ? String(r.id) : `${key}-${i}`,
                  url: r.image_url as string,
                  dateKey: key,
                  label: cell ? cell.label : `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${year}`,
                  shortLabel: cell ? cell.short : `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`,
                  dayIndex: cell ? cell.index : 0,
                  monthIdx: d.getMonth(),
                } as PhotoItem;
              })
          );
        }
      } catch { /* year view still renders every day cell */ }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isDemo, year]);

  const byDay = useMemo(() => {
    const m = new Map<string, PhotoItem[]>();
    for (const p of photos) {
      const arr = m.get(p.dateKey);
      if (arr) arr.push(p); else m.set(p.dateKey, [p]);
    }
    return m;
  }, [photos]);

  const firstIndexByDay = useMemo(() => {
    const m = new Map<string, number>();
    photos.forEach((p, i) => { if (!m.has(p.dateKey)) m.set(p.dateKey, i); });
    return m;
  }, [photos]);

  const indexById = useMemo(() => new Map(photos.map((p, i) => [p.id, i])), [photos]);

  const daysWithPhotos = byDay.size;
  const openPhoto = useCallback((flatIdx: number) => setLightboxIdx(flatIdx), []);

  /* ── view: YEAR (365 days, one screen) ── */
  const yearView = useMemo(() => {
    const firstDow = new Date(year, 0, 1).getDay();
    const cols = Math.ceil((firstDow + totalDays) / 7);
    const monthLeft: { label: string; leftPct: number }[] = [];
    MONTHS.forEach((label, mi) => {
      const startIdx = days.findIndex((d) => d.monthIdx === mi);
      if (startIdx < 0) return;
      const col = Math.floor((firstDow + startIdx) / 7);
      monthLeft.push({ label: MONTHS_SHORT[mi], leftPct: (col / cols) * 100 });
    });
    return { firstDow, cols, monthLeft };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, totalDays, days]);

  const renderYearView = () => (
    <div>
      <div className="relative h-5 mb-1 min-w-[640px]" aria-hidden="true">
        {yearView.monthLeft.map((m) => (
          <span key={m.label} className="absolute text-[10px] font-bold text-white/45" style={{ left: `${m.leftPct}%` }}>{m.label}</span>
        ))}
      </div>
      <div className="overflow-x-auto pb-2 -mx-1 px-1">
        <div
          className="grid min-w-[640px] gap-[3px]"
          style={{ gridTemplateRows: "repeat(7, minmax(0,1fr))", gridTemplateColumns: `repeat(${yearView.cols}, minmax(0,1fr))`, gridAutoFlow: "column" }}
          role="grid"
          aria-label={`Photo calendar of ${year}`}
        >
          {Array.from({ length: yearView.firstDow }).map((_, i) => <span key={`pad-${i}`} />)}
          {days.map((day) => {
            const dayPhotos = byDay.get(day.key);
            const first = dayPhotos?.[0];
            const flatIdx = firstIndexByDay.get(day.key);
            return (
              <button
                key={day.key}
                role="gridcell"
                aria-label={first ? `${day.label}, ${dayPhotos!.length} photo${dayPhotos!.length > 1 ? "s" : ""}` : `${day.label}, no photo`}
                title={first ? `${day.label} · ${dayPhotos!.length} photo${dayPhotos!.length > 1 ? "s" : ""} — tap to zoom 🔍` : `${day.label} · no photo yet`}
                onClick={() => { if (flatIdx !== undefined) openPhoto(flatIdx); }}
                className={`relative aspect-square rounded-[3px] sm:rounded-md overflow-hidden ${first ? "ring-1 ring-white/15 hover:ring-amber-300/80 hover:scale-110 hover:z-10 transition-all duration-150 cursor-pointer" : "bg-white/[0.05] cursor-default"}`}
              >
                {first ? (
                  <>
                    {first.url ? (
                      <SmartImg url={first.url} width={180} className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <span className={`absolute inset-0 bg-gradient-to-br ${first.grad} flex items-center justify-center text-sm sm:text-base`}>{first.emoji}</span>
                    )}
                    {dayPhotos!.length > 1 && (
                      <span className="absolute bottom-[1px] right-[1px] text-[8px] leading-none font-black text-white bg-black/65 rounded px-[2px] py-[1px]">+{dayPhotos!.length - 1}</span>
                    )}
                  </>
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center"><span className="h-[3px] w-[3px] rounded-full bg-white/15" /></span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[11px] text-white/45">
        <span className="flex items-center gap-1.5">📸 photo day <span className="inline-block h-3 w-3 rounded-[3px] bg-gradient-to-br from-violet-500 to-rose-500" /></span>
        <span className="flex items-center gap-1.5">quiet day <span className="inline-block h-3 w-3 rounded-[3px] bg-white/[0.07] border border-white/10" /></span>
        <span>tap any photo to zoom 🔍 · scroll sideways for December →</span>
      </div>
    </div>
  );

  /* ── view: MASONRY ── */
  const renderMasonryView = () => (
    <div className="columns-2 md:columns-3 gap-3">
      {photos.map((p, i) => (
        <motion.button
          key={p.id}
          whileTap={{ scale: 0.97 }}
          onClick={() => openPhoto(i)}
          className="relative mb-3 break-inside-avoid w-full rounded-xl overflow-hidden ring-1 ring-white/10 hover:ring-amber-300/70 transition-shadow group text-left bg-white/[0.04]"
          aria-label={`Zoom photo from ${p.label}`}
        >
          {p.url ? (
            <SmartImg url={p.url} width={600} className="w-full h-auto block" />
          ) : (
            <span className={`w-full aspect-[3/4] bg-gradient-to-br ${p.grad} flex flex-col items-center justify-center gap-2`}>
              <span className="text-6xl">{p.emoji}</span>
              <span className="text-white/80 text-xs font-bold px-3 text-center">{p.label}</span>
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end px-3 pb-2 pointer-events-none">
            <span className="text-white text-[11px] font-bold">{p.label} 🔍</span>
          </span>
        </motion.button>
      ))}
    </div>
  );

  /* ── view: MONTHS ── */
  const renderMonthsView = () => (
    <div className="space-y-7">
      {MONTHS.map((name, mi) => {
        const monthPhotos = photos.filter((p) => p.monthIdx === mi);
        return (
          <section key={name} className="[content-visibility:auto]">
            <div className="flex items-baseline gap-2.5 mb-2.5">
              <h4 className="text-lg font-black text-white" style={{ fontFamily: "Georgia, serif" }}>{name}</h4>
              <span className="text-[10px] font-black tracking-widest uppercase text-amber-300/80">{monthPhotos.length} photo{monthPhotos.length === 1 ? "" : "s"}</span>
              <span className="flex-1 h-px bg-white/10" />
            </div>
            {monthPhotos.length ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {monthPhotos.map((p) => {
                  const flatIdx = indexById.get(p.id) ?? 0;
                  return (
                    <motion.button
                      key={p.id}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => openPhoto(flatIdx)}
                      className="relative aspect-square rounded-lg overflow-hidden ring-1 ring-white/10 hover:ring-amber-300/70 transition group bg-white/[0.04]"
                      aria-label={`Zoom photo from ${p.label}`}
                      title={`${p.label} — tap to zoom 🔍`}
                    >
                      {p.url ? (
                        <SmartImg url={p.url} width={300} className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <span className={`absolute inset-0 bg-gradient-to-br ${p.grad} flex items-center justify-center text-3xl`}>{p.emoji}</span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            ) : (
              <p className="text-white/30 text-xs italic py-1">No photos shared this month — yet 🌙</p>
            )}
          </section>
        );
      })}
    </div>
  );

  /* ── view: POLAROIDS ── */
  const renderPolaroidView = () => (
    <div className="flex flex-wrap justify-center gap-4 sm:gap-5 pt-2">
      {photos.map((p, i) => {
        const rot = (((i * 37) % 13) - 6);
        return (
          <motion.button
            key={p.id}
            whileTap={{ scale: 0.96 }}
            whileHover={{ rotate: 0, scale: 1.06, zIndex: 10 }}
            animate={{ rotate: rot }}
            onClick={() => openPhoto(i)}
            className="relative w-[138px] sm:w-[168px] bg-[#fdfaf3] p-2 pb-2.5 shadow-[0_16px_36px_-12px_rgba(0,0,0,0.75)] rounded-[3px]"
            aria-label={`Zoom polaroid from ${p.label}`}
          >
            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 bg-amber-100/70 -rotate-3 rounded-[1px] z-10" />
            {p.url ? (
              <SmartImg url={p.url} width={400} className="w-full aspect-square object-cover block" />
            ) : (
              <span className={`w-full aspect-square bg-gradient-to-br ${p.grad} flex items-center justify-center text-5xl`}>{p.emoji}</span>
            )}
            <span className="block text-slate-600 text-[11px] text-center mt-2 truncate" style={{ fontFamily: "'Segoe Script', 'Comic Sans MS', cursive" }}>{p.shortLabel}</span>
          </motion.button>
        );
      })}
    </div>
  );

  const VIEWS: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
    { id: "year", label: "365 Days", icon: <CalendarDays size={15} /> },
    { id: "masonry", label: "Masonry", icon: <LayoutGrid size={15} /> },
    { id: "months", label: "Months", icon: <Layers size={15} /> },
    { id: "polaroids", label: "Polaroids", icon: <Images size={15} /> },
  ];

  return (
    <div>
      {/* header */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-2xl font-black text-white flex items-center gap-2"><Camera size={22} className="text-amber-300" /> {year} in Photos</h3>
          <p className="text-white/55 text-sm mt-1">Every day of {year}, in one screen. Tap any photo to zoom in 🔍</p>
        </div>
        <span className="text-[11px] font-black tracking-widest uppercase text-white/50 tabular-nums">
          {loading ? "loading…" : `${photos.length} photos · ${daysWithPhotos} day${daysWithPhotos === 1 ? "" : "s"}`}
        </span>
      </div>

      {/* view switcher */}
      <div className="flex gap-1 p-1 mt-4 rounded-2xl bg-white/[0.07] backdrop-blur-xl border border-white/15 overflow-x-auto" role="tablist" aria-label="Gallery view">
        {VIEWS.map((v) => {
          const active = view === v.id;
          return (
            <button
              key={v.id}
              role="tab"
              aria-selected={active}
              onClick={() => setView(v.id)}
              className={`relative flex-1 min-w-[86px] h-10 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-black transition-colors ${active ? "text-white" : "text-white/55 hover:text-white/85"}`}
            >
              {active && <motion.span layoutId="galleryTab" className="absolute inset-0 rounded-xl bg-gradient-to-r from-amber-500/90 to-rose-500/90 shadow-lg shadow-rose-950/40" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <span className="relative flex items-center gap-1.5">{v.icon}{v.label}</span>
            </button>
          );
        })}
      </div>

      {/* empty real-gallery hint */}
      {!loading && photos.length === 0 && (
        <div className="mt-4 rounded-2xl bg-white/[0.06] border border-white/12 px-4 py-3.5 text-sm text-white/70 flex items-center gap-2.5">
          <Camera size={16} className="text-amber-300 shrink-0" />
          <span>No photos shared in {year} yet — send a photo in your chats and it will appear here, day by day 📸</span>
        </div>
      )}

      {/* active view */}
      <div className="mt-5 rounded-[1.5rem] bg-black/35 backdrop-blur-xl border border-white/12 px-3.5 sm:px-5 py-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          >
            {view === "year" && renderYearView()}
            {view === "masonry" && (photos.length ? renderMasonryView() : <p className="text-white/40 text-sm text-center py-8 italic">Nothing to pin here yet 📌</p>)}
            {view === "months" && renderMonthsView()}
            {view === "polaroids" && (photos.length ? renderPolaroidView() : <p className="text-white/40 text-sm text-center py-8 italic">The scrapbook is waiting for its first photo 📷</p>)}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* zoom lightbox */}
      <AnimatePresence>
        {lightboxIdx !== null && photos.length > 0 && (
          <Lightbox
            photos={photos}
            index={lightboxIdx}
            totalDays={totalDays}
            onClose={() => setLightboxIdx(null)}
            onNav={(i) => setLightboxIdx(i)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default PhotoGallery;
