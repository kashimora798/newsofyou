import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  X,
  FileText,
  Download,
  CornerDownRight,
  Play,
  BookOpen,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Tag,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { formatFullDate } from "@/lib/dateUtils";
import { formatMessageContent } from "@/lib/formatMessage";
import { dayKeyOf } from "@/lib/journal";
import LinkPreview from "./LinkPreview";
import type { Tables } from "@/integrations/supabase/types";

interface SearchResultModalProps {
  message: Tables<"messages">;
  isOwn: boolean;
  partnerName?: string | null;
  partnerAvatar?: string | null;
  currentUserName?: string | null;
  currentUserAvatar?: string | null;
  onClose: () => void;
  onJumpToMessage: (id: string) => void;
  onOpenMedia: (src: string, type: "image" | "video") => void;
  onBookmark?: (message: Tables<"messages">) => void;
}

const LONG_CHAR_THRESHOLD = 260;

const SearchResultModal: React.FC<SearchResultModalProps> = ({
  message,
  isOwn,
  partnerName,
  partnerAvatar,
  currentUserName,
  currentUserAvatar,
  onClose,
  onJumpToMessage,
  onOpenMedia,
  onBookmark,
}) => {
  const navigate = useNavigate();
  const m = message as Record<string, unknown>;
  const content = message.content ?? "";
  const isLong = content.length > LONG_CHAR_THRESHOLD || content.split("\n").length > 6;
  const [expanded, setExpanded] = useState(!isLong);
  const [tags, setTags] = useState<string[]>(Array.isArray(m.image_tags) ? (m.image_tags as string[]) : []);
  const [tagging, setTagging] = useState(false);

  const handleTagPhoto = async () => {
    if (tagging || !message.image_url) return;
    setTagging(true);
    try {
      const { data } = await supabase.functions.invoke("ai-tag-image", { body: { messageId: message.id } });
      if (Array.isArray(data?.tags)) setTags(data.tags);
    } finally {
      setTagging(false);
    }
  };

  const name = isOwn ? (currentUserName ?? "You") : (message.username ?? partnerName ?? "Partner");
  const avatar = isOwn ? currentUserAvatar : partnerAvatar;
  const hasLink = message.link_preview_active && (message.link_title || message.link_description);
  const dayKey = message.created_at ? dayKeyOf(message.created_at) : null;

  const openDayInDiary = () => {
    if (!dayKey) return;
    onClose();
    navigate(`/journal?d=${dayKey}`);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search result message"
    >
      {/* Clean solid dim scrim (no glassmorphism) */}
      <div className="chat-backdrop-in fixed inset-0 bg-black/45" onClick={onClose} />

      <div className="chat-sheet-up relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-[24px] border border-border bg-card shadow-2xl sm:max-w-md sm:rounded-[22px]">
        {/* Header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
          <Avatar className="h-10 w-10 border border-border">
            <AvatarImage src={avatar ?? ""} alt={name} />
            <AvatarFallback className="bg-secondary text-sm font-semibold text-foreground">
              {name.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-tight text-foreground">{name}</p>
            <p className="mt-0.5 truncate text-[12px] text-muted-foreground tabular-nums">
              {formatFullDate(message.created_at ?? "")}
            </p>
          </div>
          {onBookmark && (
            <button
              type="button"
              onClick={() => onBookmark(message)}
              aria-label="Save message"
              title="Save message"
              className="chat-btn chat-btn-hover flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground"
            >
              <Bookmark className="h-4 w-4" strokeWidth={1.85} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="chat-btn chat-btn-hover flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground"
          >
            <X className="h-[18px] w-[18px]" strokeWidth={1.9} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 scrollbar-thin">
          {/* GIF */}
          {(Boolean(m.gif_url) || m.message_type === "gif") && typeof m.gif_url === "string" && (
            <img src={m.gif_url} alt="GIF" className="max-h-[46dvh] w-full rounded-2xl bg-secondary object-contain" />
          )}

          {/* Sticker */}
          {(Boolean(m.sticker_url) || m.message_type === "sticker") && typeof m.sticker_url === "string" && (
            <img src={m.sticker_url} alt="sticker" className="mx-auto h-auto w-40" />
          )}

          {/* Image */}
          {message.image_url && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onOpenMedia(message.image_url!, "image")}
                className="chat-btn block w-full overflow-hidden rounded-2xl bg-secondary"
              >
                <img
                  src={message.image_url}
                  alt="shared"
                  className="max-h-[46dvh] w-full object-contain"
                />
              </button>
              <div className="flex flex-wrap items-center gap-1.5">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-secondary px-2.5 py-0.5 text-[11.5px] font-medium text-muted-foreground"
                  >
                    #{t}
                  </span>
                ))}
                {tags.length === 0 && m.message_type !== "secret" && (
                  <button
                    type="button"
                    disabled={tagging}
                    onClick={handleTagPhoto}
                    className="chat-btn inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-1 text-[11.5px] font-medium text-foreground disabled:opacity-50"
                  >
                    {tagging ? <Loader2 className="h-3 w-3 animate-spin" /> : <Tag className="h-3 w-3" />}
                    {tagging ? "Tagging…" : "Auto-tag photo"}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Video */}
          {message.video && message.vidUrl && (
            <button
              type="button"
              onClick={() => onOpenMedia(message.vidUrl!, "video")}
              className="group/vid relative block w-full overflow-hidden rounded-2xl bg-black"
            >
              <video
                src={message.vidUrl}
                className="block max-h-[46dvh] w-full object-contain"
                preload="metadata"
                playsInline
                muted
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black shadow-md">
                  <Play className="ml-0.5 h-6 w-6 fill-current" />
                </div>
              </div>
            </button>
          )}

          {/* File */}
          {typeof m.file_url === "string" && m.message_type !== "audio" && m.message_type !== "voice_note" && (
            <a
              href={m.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="chat-btn chat-btn-hover flex items-center gap-3 rounded-2xl border border-border bg-secondary/70 p-3"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-foreground">
                  {typeof m.file_name === "string" ? m.file_name : "File"}
                </p>
                <p className="text-[12px] text-muted-foreground">Tap to open</p>
              </div>
              <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
            </a>
          )}

          {/* Audio / Voice note */}
          {(m.message_type === "audio" || m.message_type === "voice_note") && typeof m.file_url === "string" && (
            <audio controls className="w-full" preload="metadata">
              <source src={m.file_url} type={typeof m.file_type === "string" ? m.file_type : "audio/mpeg"} />
            </audio>
          )}

          {/* Message text / caption with explicit Complete Message toggle */}
          {content && (
            <div>
              <div
                className={`whitespace-pre-wrap break-words text-[15.5px] leading-relaxed text-foreground ${
                  !expanded ? "line-clamp-6" : ""
                }`}
              >
                {formatMessageContent(content)}
              </div>

              {isLong && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="chat-btn mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 py-1.5 text-[12.5px] font-semibold text-foreground"
                >
                  {expanded ? (
                    <>
                      <ChevronUp className="h-4 w-4" strokeWidth={2} />
                      Show less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4" strokeWidth={2} />
                      See complete message
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Link preview */}
          {hasLink && (
            <LinkPreview
              title={message.link_title}
              description={message.link_description}
              image={message.link_image}
              url={message.link_target_url}
            />
          )}

          {!content && !message.image_url && !m.gif_url && !m.sticker_url && !m.file_url && !message.vidUrl && (
            <p className="text-[14px] italic text-muted-foreground">No text content</p>
          )}
        </div>

        {/* Footer actions: Open day in diary + Jump to message */}
        <div className="chat-safe-bottom grid shrink-0 grid-cols-1 gap-2 border-t border-border px-4 pt-3 sm:grid-cols-2 sm:px-5">
          {dayKey && (
            <button
              type="button"
              onClick={openDayInDiary}
              className="chat-btn flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-3 text-[13.5px] font-semibold text-foreground"
            >
              <BookOpen className="h-[17px] w-[17px]" strokeWidth={1.85} />
              View day in diary
            </button>
          )}
          <button
            type="button"
            onClick={() => onJumpToMessage(message.id)}
            className="chat-btn flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-[13.5px] font-semibold text-primary-foreground"
          >
            <CornerDownRight className="h-[17px] w-[17px]" strokeWidth={1.9} />
            Jump to message
          </button>
        </div>
      </div>
    </div>
  );
};

export default SearchResultModal;
