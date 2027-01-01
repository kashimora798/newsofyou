import React, { useState } from "react";
import { ExternalLink, Play, Tag, Bookmark, Check } from "lucide-react";
import {
  useLinkPreview,
  updateSharedLinkTag,
  updateSharedLinkWatched,
} from "@/hooks/useLinkPreview";
import {
  TAG_CHIP,
  TAG_LABEL,
  VAULT_TAGS,
  compactThumbUrl,
  type ExtractedLink,
  type VaultTag,
} from "@/lib/sharedLinks";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import ShortsPlayerModal from "./ShortsPlayerModal";

interface SocialLinkCardProps {
  link: ExtractedLink;
  messageId: string;
  senderName?: string | null;
  sentAtLabel?: string | null;
  currentUserId?: string;
  isOwn?: boolean;
  onQuickReply?: (text: string, replyToId: string) => void;
}

const SocialLinkCard: React.FC<SocialLinkCardProps> = ({
  link,
  messageId,
  senderName,
  sentAtLabel,
  currentUserId,
  onQuickReply,
}) => {
  const meta = useLinkPreview(link.url);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [localTag, setLocalTag] = useState<VaultTag | null | undefined>(undefined);
  const [imgError, setImgError] = useState(false);

  const activeTag = localTag !== undefined ? localTag : (meta?.tag ?? null);
  const isPinterest = link.kind === "pinterest";
  const videoId = meta?.video_id ?? link.videoId;
  // Only render a verified cached thumbnail URL — never blindly guess i.ytimg.com (stops 404 console spam on deleted Shorts)
  const thumb = !imgError ? compactThumbUrl(meta?.image_url) : null;
  const isUnavailable = meta?.fetch_status === "failed" && !thumb;
  const title = meta?.title ?? null;
  const resolvedUrl = meta?.resolved_url ?? link.url;
  const isWatched = Boolean(currentUserId && meta?.watched_by?.includes(currentUserId));

  const handleSetTag = async (next: VaultTag | null, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setLocalTag(next);
    setTagMenuOpen(false);
    const { error } = await updateSharedLinkTag(link.url, link.kind, next, videoId);
    if (error) {
      setLocalTag(undefined);
      toast({ title: "Could not save tag", variant: "destructive" });
    } else if (next) {
      toast({ title: `Saved to Vault · ${TAG_LABEL[next]}` });
    }
  };

  const handleOpenShort = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!videoId) return;
    setPlayerOpen(true);
    if (currentUserId && !isWatched) {
      void updateSharedLinkWatched(link.url, link.kind, currentUserId, true, videoId);
    }
  };

  const handleQuickReact = async (label: string) => {
    const replyText = `${label} — ${title ? `"${title.slice(0, 60)}"` : "that Short"}`;
    if (onQuickReply) {
      onQuickReply(replyText, messageId);
      toast({ title: "Sent reaction to chat" });
      return;
    }
    if (!currentUserId) return;
    const { data: status } = await supabase
      .from("user_status")
      .select("name")
      .eq("user_id", currentUserId)
      .maybeSingle();
    const { error } = await supabase.from("messages").insert({
      user_id: currentUserId,
      username: status?.name ?? "You",
      content: replyText,
      reply_to_id: messageId,
      message_type: "text",
    });
    if (!error) toast({ title: "Sent reaction to chat" });
  };

  if (isPinterest) {
    return (
      <div
        className="mt-1.5 mb-0.5 w-full max-w-[260px] overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <a
          href={resolvedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block touch-manipulation"
        >
          {thumb ? (
            <div className="relative bg-muted">
              <img
                src={thumb}
                alt={title || "Pinterest pin"}
                loading="lazy"
                decoding="async"
                onError={() => setImgError(true)}
                className="max-h-[260px] w-full object-cover block"
              />
              <span className="absolute left-2 top-2 inline-flex items-center rounded-full bg-[#e60023] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white shadow">
                Pin
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 bg-secondary px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e60023] text-[13px] font-bold text-white">
                P
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-foreground">
                  {title || "Pinterest Pin"}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {meta?.fetch_status === "pending" || !meta ? "Loading preview…" : "Open on Pinterest"}
                </p>
              </div>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </div>
          )}
        </a>

        {/* Title + quick Vault tag bar */}
        <div className="px-2.5 py-2 space-y-1.5">
          {thumb && title && (
            <p className="line-clamp-2 text-[12px] font-medium leading-snug text-foreground">
              {title}
            </p>
          )}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setTagMenuOpen((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium touch-manipulation ${
                activeTag ? TAG_CHIP[activeTag] : "border-border bg-secondary text-muted-foreground"
              }`}
            >
              {activeTag ? <Check className="h-2.5 w-2.5" /> : <Tag className="h-2.5 w-2.5" />}
              {activeTag ? TAG_LABEL[activeTag] : "Tag pin"}
            </button>
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-muted-foreground"
            >
              Open <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>

          {tagMenuOpen && (
            <div className="flex flex-wrap gap-1 pt-1 border-t border-border">
              {VAULT_TAGS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={(e) => void handleSetTag(activeTag === t.key ? null : t.key, e)}
                  className={`rounded-full border px-2 py-0.5 text-[10.5px] font-medium touch-manipulation ${
                    activeTag === t.key ? TAG_CHIP[t.key] : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // YouTube / YouTube Shorts card
  const isShort = link.kind === "youtube_short";

  return (
    <>
      <div
        className={`mt-1.5 mb-0.5 overflow-hidden rounded-2xl border border-border bg-card shadow-sm ${
          isShort ? "w-full max-w-[205px]" : "w-full max-w-[265px]"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleOpenShort}
          className="group relative block w-full overflow-hidden bg-black text-left touch-manipulation"
        >
          {thumb ? (
            <img
              src={thumb}
              alt={title || (isShort ? "YouTube Short" : "YouTube video")}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className={`block w-full object-cover ${isShort ? "h-[245px]" : "h-[148px]"}`}
            />
          ) : (
            <div className="flex h-[132px] w-full flex-col items-center justify-center gap-1.5 bg-[#18181c] px-3 text-center">
              <Play className="h-7 w-7 text-white/75" />
              <span className="text-[11px] font-medium text-white/70">
                {isUnavailable ? "Preview unavailable" : isShort ? "Tap to watch Short" : "Tap to watch"}
              </span>
            </div>
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/25">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform group-active:scale-95">
              <Play className="h-5 w-5 fill-current ml-0.5" />
            </span>
          </div>
          <span className="absolute left-2 top-2 inline-flex items-center rounded-full bg-[#ff0033] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white shadow">
            {isShort ? "Short" : "YouTube"}
          </span>
          {isWatched && (
            <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-medium text-white">
              <Check className="h-2.5 w-2.5" /> Watched
            </span>
          )}
        </button>

        <div className="px-2.5 py-2 space-y-1.5">
          <p className="line-clamp-2 text-[12px] font-medium leading-snug text-foreground">
            {title || (isUnavailable ? (isShort ? "Short unavailable or private" : "Video unavailable") : isShort ? "Watch Short inline" : "Watch video inline")}
          </p>
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setTagMenuOpen((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium touch-manipulation ${
                activeTag ? TAG_CHIP[activeTag] : "border-border bg-secondary text-muted-foreground"
              }`}
            >
              {activeTag ? <Check className="h-2.5 w-2.5" /> : <Bookmark className="h-2.5 w-2.5" />}
              {activeTag ? TAG_LABEL[activeTag] : "Save tag"}
            </button>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[10.5px] text-muted-foreground"
            >
              YT <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>

          {tagMenuOpen && (
            <div className="flex flex-wrap gap-1 pt-1 border-t border-border">
              {VAULT_TAGS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={(e) => void handleSetTag(activeTag === t.key ? null : t.key, e)}
                  className={`rounded-full border px-2 py-0.5 text-[10.5px] font-medium touch-manipulation ${
                    activeTag === t.key ? TAG_CHIP[t.key] : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {videoId && (
        <ShortsPlayerModal
          open={playerOpen}
          url={link.url}
          videoId={videoId}
          kind={link.kind}
          title={title}
          author={meta?.author}
          senderName={senderName}
          sentAtLabel={sentAtLabel}
          tag={activeTag}
          onSelectTag={(t) => void handleSetTag(t)}
          onQuickReact={handleQuickReact}
          onClose={() => setPlayerOpen(false)}
        />
      )}
    </>
  );
};

export default React.memo(SocialLinkCard);
