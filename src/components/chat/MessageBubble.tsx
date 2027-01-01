import React, { useState, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { Check, CheckCheck, Clock, Copy, Reply, SmilePlus, Music, Bookmark, Pin, Brain, Sparkles, MoreHorizontal, Play, X, Bell, CalendarPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { detectMessageIntent } from "@/lib/detectIntent";
import { toast } from "@/hooks/use-toast";
import { formatMessageTime, formatFullDate } from "@/lib/dateUtils";
import { formatMessageContent } from "@/lib/formatMessage";
import FileBubble from "./FileBubble";
import LinkPreview from "./LinkPreview";
import SocialLinkCard from "./SocialLinkCard";
import { extractSharedLinks } from "@/lib/sharedLinks";
import EmojiPicker from "./EmojiPicker";
import ReactionParticles from "./ReactionParticles";
import SecretMessage from "./SecretMessage";
import LetterBubble from "./LetterBubble";
import { VoiceNoteBubble } from "./VoiceNoteBubble";
import { TOUCH_EMOTIONS, type TouchEmotion } from "./TouchReactionOverlay";
import { QUICK_REACTIONS } from "@/lib/emojiData";
import { DieFace } from "@/components/secrets/DieFace";
import { decodeRps, RPS_EMOJI } from "@/lib/secretCommands";
import { haptic } from "@/lib/haptics";
import { jumboEmojiCount } from "@/lib/album";
import AlbumGrid from "./AlbumGrid";
import { getMessageFontSizeClass, getMessageFontStyle } from "@/lib/fontSettings";
import type { Tables } from "@/integrations/supabase/types";

interface MessageBubbleProps {
  message: Tables<"messages">;
  currentUserId?: string;
  isOwn: boolean;
  fontSize?: string;
  customFontSize?: string;
  isHandwriting?: boolean;
  reactions?: Tables<"message_reactions">[];
  replyToMessage?: Tables<"messages"> | null;
  onReply?: (message: Tables<"messages">) => void;
  onReact?: (emoji: string) => void;
  onImageClick?: (url: string) => void;
  onVideoClick?: (url: string) => void;
  onScrollToMessage?: (id: string) => void;
  onBookmark?: (message: Tables<"messages">) => void;
  onPin?: (message: Tables<"messages">) => void;
  onTeachAi?: (message: Tables<"messages">) => void;
  onAskCompanion?: (message: Tables<"messages">) => void;
  isPinned?: boolean;
  /** when set, this bubble represents a whole photo album (message = last row, carries caption/status) */
  album?: Tables<"messages">[];
}

const SWIPE_THRESHOLD = 60;

const MessageBubble: React.FC<MessageBubbleProps> = ({
  message, currentUserId, isOwn, fontSize = "medium", customFontSize, isHandwriting = false, reactions = [], replyToMessage, onReply, onReact, onImageClick, onVideoClick, onScrollToMessage, onBookmark, onPin, onTeachAi, onAskCompanion, isPinned, album,
}) => {
  const [showReactions, setShowReactions] = useState(false);
  const [showFullEmojiPicker, setShowFullEmojiPicker] = useState(false);
  const [showMsgInfo, setShowMsgInfo] = useState(false);
  const [reactionAnimation, setReactionAnimation] = useState<string | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [intentSaved, setIntentSaved] = useState(false);
  const bubbleWrapRef = useRef<HTMLDivElement>(null);
  const replyIconRef = useRef<HTMLDivElement>(null);
  const swipeXRef = useRef(0);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);
  const isSwiping = useRef(false);
  const hapticTriggered = useRef(false);

  const msgType = (message as any).message_type ?? "text";
  const hasImage = !!message.image_url && !album;
  const hasVideo = message.video && message.vidUrl;
  const hasFile = !!(message as any).file_url;
  const hasGif = !!(message as any).gif_url;
  const hasSticker = !!(message as any).sticker_url;
  const hasLinkPreview = message.link_preview_active && message.link_title;
  const albumUrls = useMemo(
    () => (album ? album.map((m) => m.image_url).filter((u): u is string => !!u) : []),
    [album]
  );
  const isSending = (message as any).status === "sending";
  const socialLinks = useMemo(
    () => (msgType === "text" && !isSending ? extractSharedLinks(message.content) : []),
    [msgType, isSending, message.content],
  );
  const detectedIntent = useMemo(
    () => (msgType === "text" && !isSending ? detectMessageIntent(message.content, message.created_at) : null),
    [msgType, isSending, message.content, message.created_at],
  );

  const handleIntentAction = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!detectedIntent || intentSaved) return;
    if (detectedIntent.kind === "bookmark") {
      onBookmark?.(message);
      setIntentSaved(true);
      return;
    }
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      if (detectedIntent.kind === "reminder" && detectedIntent.whenIso) {
        const { error } = await supabase.from("reminders").insert({
          user_id: user.id,
          target_user_id: user.id,
          title: detectedIntent.title,
          remind_at: detectedIntent.whenIso,
        });
        if (error) throw error;
        toast({ title: "Reminder created", description: detectedIntent.title });
        setIntentSaved(true);
      } else if (detectedIntent.kind === "event" && detectedIntent.eventDate) {
        const { error } = await supabase.from("shared_events").insert({
          user_id: user.id,
          title: detectedIntent.title,
          event_date: detectedIntent.eventDate,
        });
        if (error) throw error;
        toast({ title: "Added to calendar", description: detectedIntent.eventDate });
        setIntentSaved(true);
      }
    } catch (err: unknown) {
      toast({
        title: "Could not save",
        description: err instanceof Error ? err.message : "Try again",
        variant: "destructive",
      });
    }
  }, [detectedIntent, intentSaved, message, onBookmark]);
  const jumbo = msgType === "text" && !hasImage && !hasGif && !hasFile && !message.reply_to_id && !hasLinkPreview ? jumboEmojiCount(message.content) : 0;

  const fontSizeClass = useMemo(() => {
    return getMessageFontSizeClass(fontSize, isHandwriting);
  }, [fontSize, isHandwriting]);

  const handwritingStyle = useMemo(() => {
    return isHandwriting ? getMessageFontStyle(true, customFontSize) : undefined;
  }, [isHandwriting, customFontSize]);

  const handleReact = useCallback((emoji: string) => {
    setReactionAnimation(emoji);
    setPulseKey((k) => k + 1);
    setTimeout(() => setReactionAnimation(null), 900);
    haptic.success();
    onReact?.(emoji);
    setShowReactions(false);
    setShowFullEmojiPicker(false);
    setShowMsgInfo(false);
  }, [onReact]);

  const applySwipeStyles = useCallback((x: number, animate: boolean) => {
    const wrap = bubbleWrapRef.current;
    const icon = replyIconRef.current;
    const ease = "cubic-bezier(0.23, 1, 0.32, 1)";
    if (wrap) {
      wrap.style.transition = animate ? `transform 240ms ${ease}` : "none";
      wrap.style.transform = x !== 0 ? `translateX(${x}px)` : "";
    }
    if (icon) {
      const progress = Math.min(Math.abs(x) / SWIPE_THRESHOLD, 1);
      const committed = Math.abs(x) >= SWIPE_THRESHOLD;
      icon.style.transition = animate ? `opacity 180ms ${ease}, transform 220ms ${ease}` : "none";
      icon.style.opacity = Math.abs(x) > 8 ? String(progress) : "0";
      icon.style.transform = `translateY(-50%) scale(${0.65 + progress * 0.4}) rotate(${committed ? (isOwn ? -12 : 12) : 0}deg)`;
      icon.dataset.committed = committed ? "1" : "0";
    }
  }, [isOwn]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    isSwiping.current = false;
    hapticTriggered.current = false;
    swipeXRef.current = 0;
    longPressTimer.current = setTimeout(() => {
      if (!isSwiping.current) {
        haptic.impact();
        setShowMsgInfo(true);
      }
    }, 420);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartPos.current) return;
    const dx = e.touches[0].clientX - touchStartPos.current.x;
    const dy = Math.abs(e.touches[0].clientY - touchStartPos.current.y);
    const absDx = Math.abs(dx);

    if (dy > 26) {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      if (swipeXRef.current !== 0) {
        swipeXRef.current = 0;
        applySwipeStyles(0, true);
      }
      isSwiping.current = false;
      return;
    }

    if (absDx > 14 && absDx > dy) {
      isSwiping.current = true;
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      const swipeDir = isOwn ? Math.min(0, dx) : Math.max(0, dx);
      // Rubber-band resistance past commit threshold — direct DOM write for 120Hz tracking
      const raw = isOwn ? Math.max(swipeDir, -110) : Math.min(swipeDir, 110);
      const over = Math.abs(raw) - SWIPE_THRESHOLD;
      const eased = over > 0 ? Math.sign(raw) * (SWIPE_THRESHOLD + over * 0.32) : raw;
      swipeXRef.current = eased;
      applySwipeStyles(eased, false);
      if (Math.abs(raw) >= SWIPE_THRESHOLD && !hapticTriggered.current) {
        hapticTriggered.current = true;
        haptic.impact();
      } else if (Math.abs(raw) < SWIPE_THRESHOLD && hapticTriggered.current) {
        hapticTriggered.current = false;
      }
    } else if (absDx > 10 || dy > 10) {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
    }
  }, [applySwipeStyles, isOwn]);

  const handleTouchEnd = useCallback(() => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    const finalX = swipeXRef.current;
    if (isSwiping.current && Math.abs(finalX) >= SWIPE_THRESHOLD) {
      haptic.success();
      onReply?.(message);
    }
    isSwiping.current = false;
    swipeXRef.current = 0;
    applySwipeStyles(0, true);
  }, [applySwipeStyles, message, onReply]);

  const lastTap = useRef(0);
  const handleDoubleTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      // Double-tap → instant ❤️ react (the modern chat standard).
      handleReact("❤️");
      setShowMsgInfo(false);
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  }, [handleReact]);

  const handleCopy = () => {
    if (message.content) navigator.clipboard.writeText(message.content);
    setShowMsgInfo(false);
  };

  const reactionGroups = reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  // Coin flip result — persistent card
  if (msgType === "coinflip") {
    const isHeads = (message.content ?? "heads") !== "tails";
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"}`}>
        <div className="rounded-[20px] px-3.5 py-2.5 flex items-center gap-3 bubble-shadow-own bg-bubble-partner">
          <div
            className="h-10 w-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
            style={{ background: "radial-gradient(circle at 35% 28%, #fff4c4, #f5c542 46%, #d99a25 78%, #b8791a)", boxShadow: "inset 0 -3px 6px rgba(0,0,0,0.2), inset 0 2px 4px rgba(255,255,255,0.4)" }}
          >
            {isHeads ? "H" : "T"}
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground leading-tight">{isHeads ? "Heads" : "Tails"}</p>
            <p className="text-[11px] text-muted-foreground">{isOwn ? "You" : message.username} flipped a coin 🪙</p>
            <StatusRow isOwn={isOwn} message={message} />
          </div>
        </div>
      </div>
    );
  }

  // Dice roll result — persistent card
  if (msgType === "diceroll") {
    const n = Math.min(6, Math.max(1, Number(message.content) || 1));
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"}`}>
        <div className="rounded-[20px] px-3.5 py-2.5 flex items-center gap-3 bubble-shadow-own bg-bubble-partner">
          <DieFace n={n} size={40} rounded={10} />
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground leading-tight">Rolled a {n}</p>
            <p className="text-[11px] text-muted-foreground">{isOwn ? "You" : message.username} rolled the dice 🎲</p>
            <StatusRow isOwn={isOwn} message={message} />
          </div>
        </div>
      </div>
    );
  }

  // Magic 8-ball answer — persistent card
  if (msgType === "eightball") {
    const answer = message.content ?? "...";
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"}`}>
        <div className="rounded-[20px] px-3.5 py-2.5 flex items-center gap-3 bubble-shadow-own bg-bubble-partner max-w-[80%]">
          <div
            className="h-10 w-10 rounded-full flex items-center justify-center text-white font-bold text-base shrink-0"
            style={{ background: "radial-gradient(circle at 34% 28%, #4a4a52, #1a1a1f 60%, #000)" }}
          >
            8
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground leading-snug">"{answer}"</p>
            <p className="text-[11px] text-muted-foreground">{isOwn ? "You" : message.username} asked the 8-ball 🎱</p>
            <StatusRow isOwn={isOwn} message={message} />
          </div>
        </div>
      </div>
    );
  }

  // Lucky number — persistent card
  if (msgType === "lucky") {
    const num = message.content ?? "?";
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"}`}>
        <div className="rounded-[20px] px-3.5 py-2.5 flex items-center gap-3 bubble-shadow-own bg-bubble-partner">
          <div className="h-10 w-10 rounded-full flex items-center justify-center text-lg shrink-0 bg-[hsl(142_50%_45%/0.15)]">🍀</div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground leading-tight">Lucky number {num}</p>
            <p className="text-[11px] text-muted-foreground">{isOwn ? "You" : message.username} — match it for a bonus</p>
            <StatusRow isOwn={isOwn} message={message} />
          </div>
        </div>
      </div>
    );
  }

  // Rock-paper-scissors — persistent card
  if (msgType === "rps") {
    const { mine, opp, outcome } = decodeRps(message.content ?? "");
    const verb = outcome === "win" ? "won" : outcome === "lose" ? "lost" : "tied";
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"}`}>
        <div className="rounded-[20px] px-3.5 py-2.5 flex items-center gap-3 bubble-shadow-own bg-bubble-partner">
          <div className="flex items-center gap-1 text-xl shrink-0">
            <span>{RPS_EMOJI[mine]}</span>
            <span className="text-[10px] text-muted-foreground">vs</span>
            <span>{RPS_EMOJI[opp]}</span>
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground leading-tight">{isOwn ? "You" : message.username} {verb}</p>
            <p className="text-[11px] text-muted-foreground">Rock · Paper · Scissors ✊</p>
            <StatusRow isOwn={isOwn} message={message} />
          </div>
        </div>
      </div>
    );
  }

  // Surprise — persistent card
  if (msgType === "surprise") {
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"}`}>
        <div className="rounded-[20px] px-3.5 py-2.5 flex items-center gap-3 bubble-shadow-own bg-bubble-partner">
          <div className="h-10 w-10 rounded-full flex items-center justify-center text-lg shrink-0 bg-primary/10">🎁</div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground leading-tight">A little surprise</p>
            <p className="text-[11px] text-muted-foreground">{isOwn ? "You" : message.username} sent a surprise ✨</p>
            <StatusRow isOwn={isOwn} message={message} />
          </div>
        </div>
      </div>
    );
  }

  // Touch reaction — special card
  if (msgType === "touch_reaction") {
    const emotionKey = (message.content ?? "hug") as TouchEmotion;
    const emotionConfig = TOUCH_EMOTIONS[emotionKey] ?? TOUCH_EMOTIONS.hug;
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"}`}>
        <div
          className="rounded-[24px] px-5 py-3 text-center max-w-[200px] bubble-shadow-own"
          style={{ background: emotionConfig.color.replace(/[\d.]+\)$/, "0.12)") }}
        >
          <div className="text-4xl mb-1">{emotionConfig.emoji}</div>
          <p className="text-xs font-semibold text-foreground">
            {isOwn ? "You" : message.username} sent a {emotionConfig.label}
          </p>
          <StatusRow isOwn={isOwn} message={message} />
        </div>
      </div>
    );
  }

  // Letter
  if (msgType === "letter") {
    return <LetterBubble message={message} isOwn={isOwn} />;
  }

  // Sticker — no bubble bg
  if (hasSticker || msgType === "sticker") {
    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"}`}
        onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}
      >
        <div className="max-w-[160px] relative">
          <img src={(message as any).sticker_url} alt="sticker" className="w-full h-auto" loading="lazy" />
          <StatusRow isOwn={isOwn} message={message} />
          {showReactions && (
            <QuickReactionBar isOwn={isOwn} onReact={handleReact} onMore={() => { setShowFullEmojiPicker(true); setShowReactions(false); }} onClose={() => setShowReactions(false)} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex ${isOwn ? "justify-end" : "justify-start"} ${isOwn ? "animate-msg-own" : "animate-msg-partner"} relative`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={handleDoubleTap}
    >
      {/* Solid dim scrim + detached floating action cards (zero glassmorphism) */}
      {(showMsgInfo || showReactions || showFullEmojiPicker) &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="chat-backdrop-in fixed inset-0 z-40 bg-black/45 md:bg-transparent"
            onClick={(e) => {
              e.stopPropagation();
              setShowMsgInfo(false);
              setShowReactions(false);
              setShowFullEmojiPicker(false);
            }}
          />,
          document.body,
        )}

      {showFullEmojiPicker &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="chat-sheet-up chat-safe-bottom fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl border border-border bg-card p-2.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="text-[13.5px] font-semibold text-foreground">Pick a reaction</span>
              <button
                type="button"
                onClick={() => setShowFullEmojiPicker(false)}
                aria-label="Close reactions"
                className="chat-btn chat-btn-hover flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
            <EmojiPicker onSelect={handleReact} />
          </div>,
          document.body,
        )}

      {showMsgInfo &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="chat-safe-bottom fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md flex-col gap-2.5 md:hidden"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Message actions"
          >
            {/* 1. Floating solid reaction pill */}
            <div
              className="chat-pop-in flex items-center justify-between rounded-full border border-border bg-card px-2 py-1.5 shadow-xl"
              style={{ animationDelay: "15ms" }}
            >
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleReact(emoji)}
                  className="chat-btn flex h-10 w-10 items-center justify-center rounded-full text-[23px] leading-none"
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setShowMsgInfo(false);
                  setShowFullEmojiPicker(true);
                }}
                aria-label="More reactions"
                className="chat-btn flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground"
              >
                <SmilePlus className="h-[18px] w-[18px]" strokeWidth={1.85} />
              </button>
            </div>

            {/* 2. Solid grouped action card */}
            <div className="chat-sheet-up overflow-hidden rounded-[22px] border border-border bg-card shadow-2xl">
              {/* Compact message context snippet */}
              <div className="border-b border-border px-4 py-3">
                <p className="truncate text-[13.5px] font-medium text-foreground">
                  {message.content?.trim() || (hasImage ? "Photo" : hasVideo ? "Video" : hasGif ? "GIF" : "Message")}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground tabular-nums">
                  Sent {formatFullDate(message.created_at ?? "")}
                  {isOwn && message.seen_at ? " · Seen" : isOwn && message.delivered_at ? " · Delivered" : ""}
                </p>
              </div>

              {/* Quick 4-up primary actions (compact, thumb-first) */}
              <div className="grid grid-cols-4 gap-1 px-2.5 py-3">
                {onReply && (
                  <ActionTile
                    icon={<Reply className="h-[19px] w-[19px]" strokeWidth={1.85} />}
                    label="Reply"
                    onClick={() => { onReply(message); setShowMsgInfo(false); }}
                  />
                )}
                {message.content && (
                  <ActionTile
                    icon={<Copy className="h-[19px] w-[19px]" strokeWidth={1.85} />}
                    label="Copy"
                    onClick={handleCopy}
                  />
                )}
                {onBookmark && (
                  <ActionTile
                    icon={<Bookmark className="h-[19px] w-[19px]" strokeWidth={1.85} />}
                    label="Save"
                    onClick={() => { onBookmark(message); setShowMsgInfo(false); }}
                  />
                )}
                {onPin && (
                  <ActionTile
                    icon={<Pin className="h-[19px] w-[19px]" strokeWidth={1.85} />}
                    label={isPinned ? "Unpin" : "Pin"}
                    active={isPinned}
                    onClick={() => { onPin(message); setShowMsgInfo(false); }}
                  />
                )}
              </div>

              {/* Secondary AI actions, separated cleanly */}
              {((onTeachAi && message.content) || (onAskCompanion && !isOwn && message.content)) && (
                <div className="divide-y divide-border border-t border-border">
                  {onTeachAi && message.content && (
                    <SheetBtn
                      icon={<Brain className="h-[18px] w-[18px]" strokeWidth={1.8} />}
                      label="Teach AI from this message"
                      onClick={() => { onTeachAi(message); setShowMsgInfo(false); }}
                    />
                  )}
                  {onAskCompanion && !isOwn && message.content && (
                    <SheetBtn
                      icon={<Sparkles className="h-[18px] w-[18px]" strokeWidth={1.8} />}
                      label="Ask companion"
                      onClick={() => { onAskCompanion(message); setShowMsgInfo(false); }}
                    />
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}

      {reactionAnimation && (
        <ReactionParticles emoji={reactionAnimation} isOwn={isOwn} />
      )}

      {/* Swipe reply arrow — updated directly via ref during drag for 120Hz fluidity */}
      <div
        ref={replyIconRef}
        className={`pointer-events-none absolute top-1/2 ${isOwn ? "right-2" : "left-2"} z-10 opacity-0`}
        style={{ transform: "translateY(-50%) scale(0.65)" }}
        aria-hidden="true"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
          <Reply className="h-4 w-4" strokeWidth={2} />
        </div>
      </div>

      <div
        ref={bubbleWrapRef}
        className="relative max-w-[84%] sm:max-w-[78%] md:max-w-[65%]"
      >
        {/* Quick reaction bar (desktop / quick trigger) */}
        {showReactions && (
          <QuickReactionBar isOwn={isOwn} onReact={handleReact} onMore={() => { setShowFullEmojiPicker(true); setShowReactions(false); }} onClose={() => setShowReactions(false)} />
        )}

        {/* Desktop message info popover (solid, crisp) */}
        {showMsgInfo && (
          <div
            className={`hidden md:block chat-pop-in absolute ${isOwn ? "right-0" : "left-0"} -top-2 -translate-y-full z-50 rounded-[16px] border border-border bg-card shadow-xl py-1.5 min-w-[208px] overflow-hidden`}
          >
            {onReply && (
              <InfoBtn icon={<Reply className="h-3.5 w-3.5 text-muted-foreground" />} label="Reply" onClick={() => { onReply(message); setShowMsgInfo(false); }} />
            )}
            <InfoBtn icon={<SmilePlus className="h-3.5 w-3.5 text-muted-foreground" />} label="React" onClick={() => { setShowReactions(true); setShowMsgInfo(false); }} />
            {message.content && (
              <InfoBtn icon={<Copy className="h-3.5 w-3.5 text-muted-foreground" />} label="Copy" onClick={handleCopy} />
            )}
            {onBookmark && (
              <InfoBtn icon={<Bookmark className="h-3.5 w-3.5 text-muted-foreground" />} label="Remember this" onClick={() => { onBookmark(message); setShowMsgInfo(false); }} />
            )}
            {onPin && (
              <InfoBtn icon={<Pin className="h-3.5 w-3.5 text-muted-foreground" />} label={isPinned ? "Unpin message" : "Pin message"} onClick={() => { onPin(message); setShowMsgInfo(false); }} />
            )}
            {onTeachAi && message.content && (
              <InfoBtn icon={<Brain className="h-3.5 w-3.5 text-muted-foreground" />} label="Teach AI" onClick={() => { onTeachAi(message); setShowMsgInfo(false); }} />
            )}
            {onAskCompanion && !isOwn && message.content && (
              <InfoBtn icon={<Sparkles className="h-3.5 w-3.5 text-muted-foreground" />} label="Ask companion" onClick={() => { onAskCompanion(message); setShowMsgInfo(false); }} />
            )}
            <div className="border-t border-border/50 my-1" />
            <div className="px-3 py-2 text-[11px] text-muted-foreground tabular-nums space-y-0.5">
              <p>Sent: {formatFullDate(message.created_at ?? "")}</p>
              {isOwn && message.delivered_at && <p>Delivered: {formatFullDate(message.delivered_at)}</p>}
              {isOwn && message.seen_at && <p>Seen: {formatFullDate(message.seen_at)}</p>}
              <p>From: {message.username}</p>
            </div>
          </div>
        )}

        {/* Bubble */}
        <div
          key={pulseKey > 0 ? pulseKey : undefined}
          className={`${pulseKey > 0 ? "chat-bubble-pulse " : ""}rounded-[20px] ${albumUrls.length > 0 ? "p-1.5" : "px-3.5 py-2"} ${
            jumbo
              ? "bg-transparent shadow-none px-1"
              : isOwn
              ? "bg-bubble-own text-bubble-own-foreground rounded-br-[6px] bubble-shadow-own"
              : "bg-bubble-partner text-bubble-partner-foreground rounded-bl-[6px] bubble-shadow-partner"
          }`}
        >
          {/* Reply reference */}
          {message.reply_to_id && (
            <div
              onClick={(e) => { e.stopPropagation(); onScrollToMessage?.(message.reply_to_id!); }}
              className="chat-btn mb-1.5 flex items-start gap-2 rounded-xl bg-foreground/[0.06] px-2.5 py-1.5 text-xs cursor-pointer"
            >
              <Reply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.9} />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold leading-tight text-primary truncate">{replyToMessage?.username ?? "…"}</p>
                <p className="truncate text-[12px] text-muted-foreground">{replyToMessage?.content || (replyToMessage?.image_url ? "Photo" : (replyToMessage as any)?.gif_url ? "GIF" : "Attachment")}</p>
              </div>
            </div>
          )}

          {/* GIF */}
          {(hasGif || msgType === "gif") && (
            <img src={(message as any).gif_url} alt="GIF" className="rounded-xl mb-1.5 max-h-56 w-auto object-cover" loading="lazy" />
          )}

          {/* Photo album (2+ photos stacked) */}
          {albumUrls.length > 0 && (
            <AlbumGrid urls={albumUrls} sending={isSending} onOpen={(u) => onImageClick?.(u)} />
          )}

          {/* Image */}
          {hasImage && (
            <img
              src={message.image_url!}
              alt="shared"
              className="rounded-xl mb-1.5 max-h-64 min-h-[120px] min-w-[160px] w-auto object-cover bg-muted/40 cursor-pointer hover:opacity-90 transition-opacity"
              loading="lazy"
              decoding="async"
              onClick={(e) => { e.stopPropagation(); onImageClick?.(message.image_url!); }}
            />
          )}

          {/* Video */}
          {hasVideo && (
            <div
              className="relative rounded-xl mb-1.5 max-h-64 w-full overflow-hidden cursor-pointer hover:opacity-90 transition-opacity bg-black/10 group/vid flex items-center justify-center"
              onClick={(e) => { e.stopPropagation(); onVideoClick?.(message.vidUrl!); }}
            >
              <video 
                src={message.vidUrl!} 
                className="w-full max-h-64 object-cover block" 
                preload="metadata" 
                playsInline 
                muted 
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 transition-colors group-hover/vid:bg-black/40">
                <div className="h-12 w-12 rounded-full bg-white/90 shadow-md flex items-center justify-center text-black hover:scale-105 transition-transform">
                  <Play className="h-6 w-6 fill-current ml-0.5" />
                </div>
              </div>
            </div>
          )}

          {/* Voice Note — custom player with collapsible transcript */}
          {msgType === "voice_note" && (message as any).file_url && (
            <div className="mb-1.5">
              <VoiceNoteBubble
                messageId={message.id}
                initialTranscript={(message as any).transcript ?? null}
                isSecret={msgType === "secret"}
                src={(message as any).file_url}
                mimeType={(message as any).file_type ?? "audio/webm"}
                recordedDuration={(message as any).duration ?? 0}
                isOwn={isOwn}
              />
            </div>
          )}

          {/* Legacy audio file attachment */}
          {msgType === "audio" && (message as any).file_url && (
            <div className="mb-1.5">
              <div className="flex items-center gap-2 p-2 rounded-xl bg-muted/30">
                <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Music className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{(message as any).file_name ?? "Audio"}</p>
                  <audio controls className="w-full h-8 mt-1" preload="metadata">
                    <source src={(message as any).file_url} type={(message as any).file_type ?? "audio/mpeg"} />
                  </audio>
                </div>
              </div>
            </div>
          )}

          {/* File */}
          {hasFile && msgType !== "audio" && msgType !== "voice_note" && (
            <div className="mb-1.5">
              <FileBubble
                fileUrl={(message as any).file_url}
                fileName={(message as any).file_name ?? "file"}
                fileType={(message as any).file_type ?? "application/octet-stream"}
                fileSize={(message as any).file_size ?? 0}
              />
            </div>
          )}

          {/* Content */}
          {message.content && msgType === "secret" ? (
            <SecretMessage
              messageId={message.id}
              content={message.content}
              revealed={(message as any).revealed ?? false}
              isOwn={isOwn}
              fontSizeClass={fontSizeClass}
              isHandwriting={isHandwriting}
              customFontSize={customFontSize}
            />
          ) : message.content ? (
            <div
              style={handwritingStyle}
              className={`whitespace-pre-wrap break-words leading-relaxed ${jumbo ? (jumbo === 1 ? "text-[56px]" : jumbo === 2 ? "text-[46px]" : "text-[38px]") + " !leading-[1.1]" : fontSizeClass} ${isHandwriting ? "font-handwriting" : ""}`}
            >
              {formatMessageContent(message.content)}
            </div>
          ) : null}

          {/* Rich Pinterest & YouTube Shorts cards */}
          {socialLinks.length > 0 && (
            <div className="space-y-1.5">
              {socialLinks.slice(0, 2).map((link) => (
                <SocialLinkCard
                  key={link.url}
                  link={link}
                  messageId={message.id}
                  senderName={isOwn ? "You" : message.username}
                  sentAtLabel={formatMessageTime(message.created_at ?? "")}
                  currentUserId={currentUserId}
                  isOwn={isOwn}
                />
              ))}
            </div>
          )}

          {/* Link Preview */}
          {hasLinkPreview && socialLinks.length === 0 && (
            <LinkPreview title={message.link_title} description={message.link_description} image={message.link_image} url={message.link_target_url} />
          )}

          {/* Reactions */}
          {Object.keys(reactionGroups).length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {Object.entries(reactionGroups).map(([emoji, count]) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleReact(emoji); }}
                  className="chat-btn flex items-center gap-1 px-2 py-0.5 rounded-full bg-card/85 border border-border/70 text-[12px] tabular-nums"
                >
                  <span>{emoji}</span>
                  {count > 1 && <span className="text-muted-foreground font-medium">{count}</span>}
                </button>
              ))}
            </div>
          )}

          {/* Time + Status */}
          <StatusRow isOwn={isOwn} message={message} />
        </div>

        {/* Quiet 1-tap Smart Promise / Date Pill (zero modal spam, local detection) */}
        {detectedIntent && !intentSaved && (
          <div className={`mt-1 flex ${isOwn ? "justify-end" : "justify-start"}`}>
            <button
              type="button"
              onClick={handleIntentAction}
              className="chat-btn inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm"
            >
              {detectedIntent.kind === "reminder" ? (
                <Bell className="h-3 w-3 text-primary" strokeWidth={2} />
              ) : detectedIntent.kind === "event" ? (
                <CalendarPlus className="h-3 w-3 text-primary" strokeWidth={2} />
              ) : (
                <Bookmark className="h-3 w-3 text-primary" strokeWidth={2} />
              )}
              {detectedIntent.label}
            </button>
          </div>
        )}

        {/* Desktop hover actions (capability-gated via chat.css) */}
        <div className={`chat-row-actions absolute top-1/2 -translate-y-1/2 ${isOwn ? "-left-[84px]" : "-right-[84px]"} hidden md:flex items-center gap-0.5`}>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onReply?.(message); }}
            className="chat-btn chat-btn-hover flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground"
            aria-label="Reply"
            title="Reply"
          >
            <Reply className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setShowReactions(true); }}
            className="chat-btn chat-btn-hover flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground"
            aria-label="React"
            title="React"
          >
            <SmilePlus className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setShowMsgInfo(true); }}
            className="chat-btn chat-btn-hover flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground"
            aria-label="More options"
            title="More"
          >
            <MoreHorizontal className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </div>
  );
};


// Status row — shared between bubble types
const StatusRow: React.FC<{ isOwn: boolean; message: Tables<"messages"> }> = ({ isOwn, message }) => (
  <div className={`flex items-center gap-1 mt-0.5 ${isOwn ? "justify-end" : "justify-start"}`}>
    <span className="text-[10.5px] opacity-55 tabular-nums">{formatMessageTime(message.created_at ?? "")}</span>
    {isOwn && (
      <span className="inline-flex">
        {(message as any).status === "sending" ? (
          <Clock className="h-3 w-3 opacity-45" />
        ) : message.seen ? (
          <CheckCheck className="h-3.5 w-3.5 text-seen" />
        ) : message.delivered ? (
          <CheckCheck className="h-3.5 w-3.5 opacity-45" />
        ) : (
          <Check className="h-3.5 w-3.5 opacity-45" />
        )}
      </span>
    )}
  </div>
);

// Mobile quick-action tile inside the floating card menu
const ActionTile: React.FC<{ icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }> = ({
  icon,
  label,
  active,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="chat-tile-btn flex flex-col items-center justify-center gap-1.5 rounded-2xl py-1.5"
  >
    <span
      className={`chat-tile-circle flex h-11 w-11 items-center justify-center rounded-2xl ${
        active ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
      }`}
    >
      {icon}
    </span>
    <span className="text-[11.5px] font-medium leading-none text-foreground">
      {label}
    </span>
  </button>
);

// Mobile secondary action row
const SheetBtn: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({ icon, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="chat-btn chat-btn-hover flex h-12 w-full items-center gap-3 px-4 text-left text-[14px] font-medium text-foreground"
  >
    <span className="text-muted-foreground">{icon}</span>
    <span>{label}</span>
  </button>
);

// Info button for desktop context menu
const InfoBtn: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({ icon, label, onClick }) => (
  <button type="button" onClick={onClick} className="chat-btn chat-btn-hover flex items-center gap-2.5 w-full px-3 py-2 text-[12.5px] text-left">
    {icon} {label}
  </button>
);

// Quick reaction bar (pure CSS animations from chat.css — zero inline <style> injection)
const QuickReactionBar: React.FC<{
  isOwn: boolean;
  onReact: (emoji: string) => void;
  onMore: () => void;
  onClose: () => void;
}> = ({ isOwn, onReact, onMore }) => (
  <div
    className={`chat-pop-in absolute ${isOwn ? "right-0" : "left-0"} -top-11 flex gap-0.5 rounded-full border border-border bg-card px-1.5 py-1 shadow-xl z-20`}
    onClick={(e) => e.stopPropagation()}
  >
    {QUICK_REACTIONS.map((emoji, i) => (
      <button
        key={emoji}
        type="button"
        onClick={() => onReact(emoji)}
        className="chat-reaction-item chat-reaction-pill chat-btn h-8 w-8 flex items-center justify-center rounded-full text-lg"
        style={{ animationDelay: `${i * 30}ms` }}
      >
        {emoji}
      </button>
    ))}
    <button
      type="button"
      onClick={onMore}
      aria-label="More reactions"
      className="chat-reaction-item chat-reaction-pill chat-btn h-8 w-8 flex items-center justify-center rounded-full text-muted-foreground"
      style={{ animationDelay: `${QUICK_REACTIONS.length * 30}ms` }}
    >
      <SmilePlus className="h-4 w-4" strokeWidth={1.8} />
    </button>
  </div>
);

export default React.memo(MessageBubble);
