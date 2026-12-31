import React, { useState } from "react";
import { Pin, X } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

interface PinnedMessagesBarProps {
  pinnedMessages: Array<{
    id: string;
    message_id: string;
    pinned_by: string;
    message?: Tables<"messages"> | null;
  }>;
  onScrollToMessage: (id: string) => void;
  onUnpin: (messageId: string) => void;
  currentUserId: string;
}

const PinnedMessagesBar: React.FC<PinnedMessagesBarProps> = ({
  pinnedMessages,
  onScrollToMessage,
  onUnpin,
  currentUserId,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  if (pinnedMessages.length === 0) return null;

  const safeIdx = currentIndex % pinnedMessages.length;
  const current = pinnedMessages[safeIdx];
  if (!current?.message) return null;

  const preview = current.message.content?.trim() || "Attachment";

  return (
    <div className="shrink-0 border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-2.5 px-3 py-1.5 sm:px-4">
        <Pin className="h-3.5 w-3.5 shrink-0 rotate-45 text-primary" strokeWidth={1.9} />

        <button
          type="button"
          onClick={() => {
            onScrollToMessage(current.message_id);
            if (pinnedMessages.length > 1) {
              setCurrentIndex((prev) => (prev + 1) % pinnedMessages.length);
            }
          }}
          className="chat-btn min-w-0 flex-1 rounded-lg py-0.5 text-left"
        >
          <p className="text-[11.5px] font-semibold leading-tight text-primary tabular-nums">
            Pinned{pinnedMessages.length > 1 ? ` · ${safeIdx + 1}/${pinnedMessages.length}` : ""}
          </p>
          <p className="truncate text-[13px] leading-snug text-foreground">
            {preview}
          </p>
        </button>

        {current.pinned_by === currentUserId && (
          <button
            type="button"
            onClick={() => onUnpin(current.message_id)}
            aria-label="Unpin message"
            title="Unpin"
            className="chat-btn chat-btn-hover flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.9} />
          </button>
        )}
      </div>
    </div>
  );
};

export default PinnedMessagesBar;
