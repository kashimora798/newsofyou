import React from "react";
import { formatLastSeen } from "@/lib/dateUtils";
import { Mic } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

interface PresenceStatusProps {
  partner: Tables<"user_status"> | null;
  partnerTyping: boolean;
  partnerRecording?: boolean;
  partnerAwayMessage?: string | null;
}

const STATUS_PRESETS: Record<string, { emoji: string; label: string }> = {
  coffee: { emoji: "☕", label: "Having coffee" },
  music: { emoji: "🎧", label: "Listening to music" },
  working: { emoji: "💻", label: "Working" },
  gaming: { emoji: "🎮", label: "Gaming" },
  sleeping: { emoji: "😴", label: "Sleeping" },
  reading: { emoji: "📖", label: "Reading" },
  cooking: { emoji: "🍳", label: "Cooking" },
  exercising: { emoji: "🏃", label: "Exercising" },
};

const PresenceStatus: React.FC<PresenceStatusProps> = ({
  partner,
  partnerTyping,
  partnerRecording,
  partnerAwayMessage,
}) => {
  if (partnerAwayMessage) {
    return <span className="text-[12px] text-amber-600 dark:text-amber-400">{partnerAwayMessage}</span>;
  }

  if (partnerRecording) {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-medium text-rose-500">
        <Mic className="h-3 w-3 shrink-0" strokeWidth={2} />
        <span>Recording audio…</span>
      </span>
    );
  }

  if (partnerTyping) {
    return <span className="text-[12px] font-medium text-primary">Typing…</span>;
  }

  const isOnline = Boolean(partner?.is_online);
  const rawState = partner?.activity_state;
  const isOffline = !isOnline || rawState === "offline";

  if (isOffline) {
    const label = formatLastSeen(partner?.last_seen ?? null);
    return (
      <span className="text-[12px] text-muted-foreground tabular-nums">
        {label === "offline" ? "Offline" : `Last seen ${label}`}
      </span>
    );
  }

  const customStatus = partner?.custom_status;
  if (customStatus && STATUS_PRESETS[customStatus]) {
    const preset = STATUS_PRESETS[customStatus];
    return (
      <span className="text-[12px] text-muted-foreground">
        {preset.label}
      </span>
    );
  }

  if (customStatus) {
    return <span className="text-[12px] text-muted-foreground">{customStatus}</span>;
  }

  if (rawState === "away" || rawState === "idle") {
    return <span className="text-[12px] font-medium text-amber-600 dark:text-amber-400">Away</span>;
  }

  return <span className="text-[12px] font-medium text-online">Active now</span>;
};

export { STATUS_PRESETS };
export default PresenceStatus;
