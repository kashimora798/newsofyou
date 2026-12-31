import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TOUCH_EMOTIONS, type TouchEmotion } from "./TouchReactionOverlay";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { haptic } from "@/lib/haptics";
import type { CustomReaction } from "@/pages/CustomTouchReactions";

interface TouchReactionPickerProps {
  onSelect: (emotion: TouchEmotion) => void;
  onSelectCustom?: (reaction: CustomReaction) => void;
}

const CATEGORIES: { key: string; label: string; icon: string; emotions: TouchEmotion[] }[] = [
  { key: "love", label: "Love", icon: "❤️", emotions: ["hug", "love", "cuddle", "miss_you", "rose", "kiss"] },
  { key: "energy", label: "Energy", icon: "⚡", emotions: ["celebrate", "proud", "fire", "high_five", "cheer"] },
  { key: "comfort", label: "Comfort", icon: "💙", emotions: ["tears", "comfort", "goodnight", "good_morning"] },
  { key: "playful", label: "Playful", icon: "😜", emotions: ["lol", "boo", "magic", "poke"] },
  { key: "vibes", label: "Vibes", icon: "✨", emotions: ["blush", "sleepy", "butterfly"] },
];

const TouchReactionPicker: React.FC<TouchReactionPickerProps> = ({ onSelect, onSelectCustom }) => {
  const { user } = useAuth();
  const [customReactions, setCustomReactions] = useState<CustomReaction[]>([]);
  const [activeTab, setActiveTab] = useState("love");

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("custom_touch_reactions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setCustomReactions((data as unknown as CustomReaction[]) ?? []);
    };
    load();
  }, [user]);

  const activeCat = CATEGORIES.find((c) => c.key === activeTab);
  const showCustom = activeTab === "custom";

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
      {/* Scrollable category pills with sliding spring indicator */}
      <div className="chat-no-scrollbar flex gap-1 overflow-x-auto border-b border-border/60 p-2 pr-10">
        {CATEGORIES.map((cat) => {
          const active = activeTab === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                haptic.tap();
                setActiveTab(cat.key);
              }}
              className={`chat-btn relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-medium ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="touch-cat-pill"
                  transition={{ type: "spring", stiffness: 520, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-primary/12"
                />
              )}
              <span className="relative z-10 text-[13px] leading-none">{cat.icon}</span>
              <span className="relative z-10">{cat.label}</span>
            </button>
          );
        })}
        {customReactions.length > 0 && (
          <button
            type="button"
            onClick={() => {
              haptic.tap();
              setActiveTab("custom");
            }}
            className={`chat-btn relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-medium ${
              showCustom ? "text-primary" : "text-muted-foreground"
            }`}
          >
            {showCustom && (
              <motion.span
                layoutId="touch-cat-pill"
                transition={{ type: "spring", stiffness: 520, damping: 36 }}
                className="absolute inset-0 rounded-full bg-primary/12"
              />
            )}
            <span className="relative z-10 text-[13px] leading-none">🎨</span>
            <span className="relative z-10">Custom</span>
          </button>
        )}
      </div>

      {/* Reaction grid */}
      <div className="max-h-[210px] overflow-y-auto overscroll-contain p-2 scrollbar-thin">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            className="grid grid-cols-3 gap-1.5 sm:grid-cols-4"
          >
            {!showCustom &&
              activeCat?.emotions.map((key) => {
                const e = TOUCH_EMOTIONS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      haptic.success();
                      onSelect(key);
                    }}
                    className="chat-tile-btn chat-btn-hover flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-2xl bg-secondary/45 px-1.5 py-2"
                  >
                    <span className="chat-tile-circle text-[28px] leading-none">{e.emoji}</span>
                    <span className="max-w-full truncate text-[11.5px] font-medium text-foreground/85">
                      {e.label}
                    </span>
                  </button>
                );
              })}

            {showCustom &&
              customReactions.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    haptic.success();
                    onSelectCustom?.(r);
                  }}
                  className="chat-tile-btn chat-btn-hover flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-2xl bg-secondary/45 px-1.5 py-2"
                >
                  {r.emoji?.startsWith("http") ? (
                    <img src={r.emoji} alt={r.label} className="chat-tile-circle h-8 w-8 object-contain" />
                  ) : (
                    <span className="chat-tile-circle text-[28px] leading-none">{r.emoji}</span>
                  )}
                  <span className="max-w-full truncate text-[11.5px] font-medium text-foreground/85">
                    {r.label}
                  </span>
                </button>
              ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default TouchReactionPicker;
