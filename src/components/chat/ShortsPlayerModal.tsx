import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ExternalLink, X, Check } from "lucide-react";
import {
  TAG_CHIP,
  VAULT_TAGS,
  youtubeEmbedUrl,
  type SharedLinkKind,
  type VaultTag,
} from "@/lib/sharedLinks";

interface ShortsPlayerModalProps {
  open: boolean;
  url: string;
  videoId: string;
  kind: SharedLinkKind;
  title?: string | null;
  author?: string | null;
  senderName?: string | null;
  sentAtLabel?: string | null;
  tag?: VaultTag | null;
  onSelectTag?: (tag: VaultTag | null) => void;
  onQuickReact?: (label: string) => Promise<void> | void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}

const QUICK_REACTIONS = ["❤️", "💀", "🥹", "So us", "Need this"] as const;

const ShortsPlayerModal: React.FC<ShortsPlayerModalProps> = ({
  open,
  url,
  videoId,
  kind,
  title,
  author,
  senderName,
  sentAtLabel,
  tag,
  onSelectTag,
  onQuickReact,
  onPrev,
  onNext,
  onClose,
}) => {
  const [sentReaction, setSentReaction] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [frameBox, setFrameBox] = useState<{ w: number; h: number }>({ w: 280, h: 498 });

  const isShort = kind === "youtube_short";
  const hasNav = Boolean(onPrev || onNext);

  useEffect(() => {
    setSentReaction(null);
  }, [videoId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && onPrev) onPrev();
      if (e.key === "ArrowRight" && onNext) onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, onPrev, onNext]);

  // Pin modal strictly to the visible viewport on mobile (zero top/bottom clipping)
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    const sync = () => {
      const el = rootRef.current;
      if (!el) return;
      const vh = vv ? Math.round(vv.height) : window.innerHeight;
      const top = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      el.style.height = `${vh}px`;
      el.style.top = `${top}px`;
    };
    sync();
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    window.addEventListener("orientationchange", sync);
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      window.removeEventListener("orientationchange", sync);
    };
  }, [open]);

  // Compute exact pixel width/height for the iframe so browsers never collapse it to 300x150
  useLayoutEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;

    const compute = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(200, rect.width - (hasNav ? 104 : 24));
      const availH = Math.max(220, rect.height - 16);
      const ratio = isShort ? 9 / 16 : 16 / 9;

      let w = availH * ratio;
      let h = availH;
      if (w > availW) {
        w = availW;
        h = w / ratio;
      }
      setFrameBox({ w: Math.floor(w), h: Math.floor(h) });
    };

    compute();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, isShort, hasNav]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={rootRef}
      className="fixed left-0 right-0 top-0 z-[80] flex h-dvh flex-col overflow-hidden bg-[#0a0a0d] text-white"
      role="dialog"
      aria-modal="true"
      aria-label={title || "Video player"}
    >
      {/* Top solid bar */}
      <header className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#111116] px-3.5 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,0px))]">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-semibold leading-snug text-white">
            {title || (isShort ? "YouTube Short" : "YouTube video")}
          </p>
          <p className="truncate text-[11.5px] leading-snug text-zinc-400">
            {[senderName ? `From ${senderName}` : null, sentAtLabel, author].filter(Boolean).join(" · ")}
          </p>
        </div>

        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open on YouTube"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white touch-manipulation active:scale-95"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close player"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white touch-manipulation active:scale-95"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      {/* Stage — exact computed pixel iframe box */}
      <div
        ref={stageRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-3 py-2"
      >
        {onPrev && (
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous video"
            className="absolute left-2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#1b1b22] text-white shadow-lg touch-manipulation active:scale-95"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <div
          className="relative shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl"
          style={{ width: `${frameBox.w}px`, height: `${frameBox.h}px` }}
        >
          <iframe
            key={videoId}
            src={youtubeEmbedUrl(videoId)}
            title={title || "YouTube player"}
            width={frameBox.w}
            height={frameBox.h}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="absolute inset-0 block h-full w-full border-0"
          />
        </div>

        {onNext && (
          <button
            type="button"
            onClick={onNext}
            aria-label="Next video"
            className="absolute right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#1b1b22] text-white shadow-lg touch-manipulation active:scale-95"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Bottom controls: quick reply reaction + tag strip */}
      <footer className="shrink-0 space-y-2 border-t border-white/10 bg-[#111116] px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
        {onQuickReact && (
          <div className="mx-auto flex max-w-lg items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="shrink-0 pr-1 text-[11px] font-medium text-zinc-400">Reply:</span>
            {QUICK_REACTIONS.map((label) => {
              const sent = sentReaction === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={async () => {
                    setSentReaction(label);
                    await onQuickReact(label);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-medium touch-manipulation transition-transform active:scale-95 ${
                    sent
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                      : "border-white/15 bg-[#1b1b22] text-white"
                  }`}
                >
                  {sent && <Check className="h-3 w-3" />}
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {onSelectTag && (
          <div className="mx-auto flex max-w-lg items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="shrink-0 pr-1 text-[11px] font-medium text-zinc-400">Tag:</span>
            {VAULT_TAGS.map((t) => {
              const active = tag === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onSelectTag(active ? null : t.key)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-medium touch-manipulation transition-transform active:scale-95 ${
                    active ? TAG_CHIP[t.key] : "border-white/15 bg-transparent text-zinc-300"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        )}
      </footer>
    </div>,
    document.body,
  );
};

export default ShortsPlayerModal;
