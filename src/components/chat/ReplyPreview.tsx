import React from "react";
import { Reply, X } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

interface ReplyPreviewProps {
  message: Tables<"messages">;
  onCancel: () => void;
}

const ReplyPreview: React.FC<ReplyPreviewProps> = ({ message, onCancel }) => {
  const preview =
    message.content?.trim() ||
    (message.image_url ? "Photo" : message.video ? "Video" : "Message");

  return (
    <div className="chat-panel-in border-t border-border bg-card">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-2.5 px-3 py-2 sm:px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Reply className="h-4 w-4" strokeWidth={1.8} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold leading-tight text-primary truncate">
            Replying to {message.username || "Partner"}
          </p>
          <p className="mt-0.5 truncate text-[13px] leading-snug text-muted-foreground">
            {preview}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel reply"
          className="chat-btn chat-btn-hover flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground"
        >
          <X className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
};

export default ReplyPreview;
