import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles } from "lucide-react";
import EmojiPicker from "./EmojiPicker";
import GifPicker from "./GifPicker";
import StickerPicker from "./StickerPicker";
import EmojiMixer from "../stickers/EmojiMixer";
import AiStickerStudio from "../stickers/AiStickerStudio";
import { notoAnimatedUrl } from "@/lib/notoSticker";
import { detectMood } from "@/lib/moodSuggest";
import { haptic } from "@/lib/haptics";

interface MediaPanelProps {
  onEmojiSelect: (emoji: string) => void;
  onGifSelect: (gifUrl: string) => void;
  onStickerSelect: (stickerUrl: string) => void;
  onVideoSelect?: (videoUrl: string) => void;
  draft?: string;
}

const TABS = ["Emoji", "Stickers", "Mix", "AI", "GIF"] as const;

const MediaPanel: React.FC<MediaPanelProps> = ({
  onEmojiSelect,
  onGifSelect,
  onStickerSelect,
  onVideoSelect,
  draft,
}) => {
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>("Emoji");
  const suggest = useMemo(() => detectMood(draft ?? ""), [draft]);

  return (
    <div className="rounded-2xl border border-border bg-card p-2 shadow-xl">
      {/* Instant mood suggestion chip */}
      {suggest && (
        <div className="chat-panel-in mb-2 flex items-center gap-1.5 overflow-x-auto chat-no-scrollbar px-1">
          <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.9} />
            {suggest.emotion}
          </span>
          {suggest.emojis.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                haptic.tap();
                onStickerSelect(notoAnimatedUrl(e));
              }}
              className="chat-btn chat-btn-hover flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary/70 text-[18px]"
              title="Send animated sticker"
            >
              {e}
            </button>
          ))}
        </div>
      )}

      {/* Segmented pill bar with sliding spring indicator */}
      <div className="mb-2 flex items-center justify-center pr-8 sm:pr-0">
        <div className="chat-no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-secondary/75 p-0.5">
          {TABS.map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  haptic.tap();
                  setActiveTab(tab);
                }}
                className={`chat-btn relative flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-medium ${
                  active ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="media-panel-tab-pill"
                    transition={{ type: "spring", stiffness: 500, damping: 36 }}
                    className="absolute inset-0 rounded-full bg-card shadow-sm"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1">
                  {tab === "AI" && <Sparkles className="h-3 w-3" strokeWidth={1.9} />}
                  {tab}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab content crossfade */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
        >
          {activeTab === "Emoji" && <EmojiPicker onSelect={onEmojiSelect} />}
          {activeTab === "Stickers" && <StickerPicker onSelect={onStickerSelect} />}
          {activeTab === "Mix" && <EmojiMixer onSend={onStickerSelect} />}
          {activeTab === "AI" && (
            <AiStickerStudio
              onSend={(url, kind) =>
                kind === "video" ? (onVideoSelect ?? onGifSelect)(url) : onStickerSelect(url)
              }
            />
          )}
          {activeTab === "GIF" && <GifPicker onSelect={onGifSelect} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default MediaPanel;
