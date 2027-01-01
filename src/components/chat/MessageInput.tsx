import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  Send,
  Paperclip,
  Smile,
  Clock,
  Heart,
  Plus,
  X,
  Lock,
  Mail,
  Flame,
  Handshake,
  Image as ImageIcon,
  Sparkles,
  Loader2,
} from "lucide-react";
import type { ComposeMode } from "@/hooks/useAiMemory";
import { supabase } from "@/integrations/supabase/client";
import { uploadMedia } from "@/lib/mediaStorage";
import { IMAGE_PRESETS } from "@/lib/mediaCompression";
import { motion, AnimatePresence } from "framer-motion";
import { haptic } from "@/lib/haptics";
import MediaPanel from "./MediaPanel";
import { preloadEmojiData } from "./EmojiPicker";
import ReplyPreview from "./ReplyPreview";
import SchedulePicker from "./SchedulePicker";
import TouchReactionPicker from "./TouchReactionPicker";
import { TOUCH_EMOTIONS, type TouchEmotion } from "./TouchReactionOverlay";
import { toast } from "@/hooks/use-toast";
import { SECRET_COMMANDS } from "@/lib/secretCommands";
import type { Tables } from "@/integrations/supabase/types";
import type { CustomReaction } from "@/pages/CustomTouchReactions";
import { VoiceNoteRecorder, MicButton } from "./VoiceNoteRecorder";

interface MessageInputProps {
  onSend: (content: string, extras?: any) => Promise<any>;
  /** photos (1 or many) — shown instantly, uploaded in parallel, stacked as an album */
  onSendImages?: (files: File[], caption: string, extras?: any) => Promise<any>;
  onTyping: () => void;
  onRecording?: (isRecording: boolean) => void;
  userId: string;
  replyTo: Tables<"messages"> | null;
  onCancelReply: () => void;
  onOpenLetter?: () => void;
  onOpenProposal?: () => void;
  onComposeHelp?: (draft: string, mode?: ComposeMode) => Promise<string | null>;
  placeholder?: string;
  secretPlaceholder?: string;
  sendLabel?: string;
  useHandwritingFont?: boolean;
  customFontSize?: string;
}

const DRAFT_KEY = "newsofyou_chat_draft";
const MAX_TRAY = 30;

const MessageInput: React.FC<MessageInputProps> = ({
  onSend,
  onSendImages,
  onTyping,
  onRecording,
  userId,
  replyTo,
  onCancelReply,
  onOpenLetter,
  onOpenProposal,
  onComposeHelp,
  placeholder = "Message",
  secretPlaceholder = "Write a secret message…",
  useHandwritingFont = false,
  customFontSize,
}) => {
  const [composeModeBusy, setComposeModeBusy] = useState<ComposeMode | null>(null);
  const [text, setText] = useState(() => {
    try {
      return sessionStorage.getItem(DRAFT_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [tray, setTray] = useState<{ id: string; file: File; url: string }[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activePanel, setActivePanel] = useState<null | "more" | "media" | "schedule" | "touch">(null);
  const [secretMode, setSecretMode] = useState(false);
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const trayRef = useRef(tray);
  trayRef.current = tray;

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!el.value) {
      if (el.style.height !== "") el.style.height = "";
      el.style.overflowY = "hidden";
      return;
    }
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight, 120);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > 120 ? "auto" : "hidden";
  }, []);

  useEffect(() => {
    try {
      if (text) sessionStorage.setItem(DRAFT_KEY, text);
      else sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore storage failure
    }
  }, [text]);

  useEffect(() => {
    if (text) requestAnimationFrame(adjustHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => trayRef.current.forEach((t) => URL.revokeObjectURL(t.url)), []);

  const closePanels = useCallback(() => setActivePanel(null), []);

  const addToTray = useCallback((files: File[]) => {
    setTray((prev) => {
      const room = MAX_TRAY - prev.length;
      const added = files.slice(0, Math.max(0, room)).map((file) => ({
        id: Math.random().toString(36).slice(2),
        file,
        url: URL.createObjectURL(file),
      }));
      if (files.length > room) {
        toast({ title: `Up to ${MAX_TRAY} photos at a time` });
      }
      return [...prev, ...added];
    });
    setActivePanel(null);
  }, []);

  const removeFromTray = (id: string) =>
    setTray((prev) => {
      const gone = prev.find((t) => t.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      return prev.filter((t) => t.id !== id);
    });

  const uploadAndSendFile = useCallback(
    async (file: File) => {
      setUploading(true);
      let fileExt = file.name ? file.name.split(".").pop() : "";
      if (!fileExt || fileExt === file.name) {
        if (file.type === "image/gif") fileExt = "gif";
        else if (file.type === "image/png") fileExt = "png";
        else if (file.type === "image/jpeg") fileExt = "jpg";
        else if (file.type.startsWith("image/")) fileExt = "png";
        else fileExt = "bin";
      }
      const filePath = `${Date.now()}_${Math.random().toString(36).slice(2)}.${fileExt}`;
      const isVideo = file.type.startsWith("video/");
      const isImage = file.type.startsWith("image/");
      const isAudio = file.type.startsWith("audio/");
      const bucket = isImage || isVideo || isAudio ? "chat-images" : "documents";

      const { publicUrl, error: uploadError } = await uploadMedia(bucket, filePath, file, {
        image: isImage ? IMAGE_PRESETS.chat : undefined,
      });

      if (!uploadError && publicUrl) {
        const extras: Record<string, unknown> = {};
        if (replyTo) extras.reply_to_id = replyTo.id;
        const isGif = file.type === "image/gif" || fileExt === "gif";

        if (isAudio) {
          await onSend(text.trim() || "", {
            ...extras,
            file_url: publicUrl,
            file_name: file.name || `audio.${fileExt}`,
            file_type: file.type,
            file_size: file.size,
            message_type: "audio",
          });
        } else if (isVideo) {
          await onSend(text.trim() || "", {
            ...extras,
            video: true,
            vidUrl: publicUrl,
            message_type: "video",
          });
        } else if (isGif) {
          await onSend(text.trim() || "", { ...extras, gif_url: publicUrl, message_type: "gif" });
        } else if (isImage) {
          await onSend(text.trim() || "", { ...extras, image_url: publicUrl, message_type: "image" });
        } else {
          await onSend(text.trim() || "", {
            ...extras,
            file_url: publicUrl,
            file_name: file.name || `file.${fileExt}`,
            file_type: file.type,
            file_size: file.size,
            message_type: "file",
          });
        }
        setText("");
        onCancelReply();
      } else {
        toast({
          title: "Upload failed",
          description: uploadError?.message ?? "Please try again.",
          variant: "destructive",
        });
      }

      setUploading(false);
    },
    [onCancelReply, onSend, replyTo, text],
  );

  const routeFiles = useCallback(
    async (files: File[]) => {
      const photos = files.filter((f) => f.type.startsWith("image/") && f.type !== "image/gif");
      const others = files.filter((f) => !photos.includes(f));
      if (photos.length) {
        if (onSendImages) addToTray(photos);
        else others.push(...photos);
      }
      for (const f of others) await uploadAndSendFile(f);
    },
    [addToTray, onSendImages, uploadAndSendFile],
  );

  const handleSchedule = useCallback(
    async (date: Date) => {
      const trimmed = text.trim();
      if (!trimmed) {
        toast({ title: "Type a message first to schedule it" });
        return;
      }
      const { data: userStatus } = await supabase
        .from("user_status")
        .select("name")
        .eq("user_id", userId)
        .maybeSingle();
      const extras: Record<string, unknown> = {};
      if (replyTo) extras.reply_to_id = replyTo.id;
      await supabase.from("scheduled_messages").insert({
        user_id: userId,
        username: userStatus?.name ?? "User",
        content: trimmed,
        send_at: date.toISOString(),
        extras,
      } as any);
      setText("");
      onCancelReply();
      closePanels();
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      toast({ title: "Message scheduled" });
    },
    [closePanels, onCancelReply, replyTo, text, userId],
  );

  const handleSend = useCallback(async () => {
    const trimmed = text.trim();
    const photos = tray;
    if (!trimmed && photos.length === 0) return;
    const extras: Record<string, unknown> = {};
    if (replyTo) extras.reply_to_id = replyTo.id;
    if (secretMode && photos.length === 0) extras.message_type = "secret";

    const savedText = text;
    setText("");
    setTray([]);
    setSecretMode(false);
    onCancelReply();
    closePanels();
    if (textareaRef.current) {
      textareaRef.current.style.height = "";
      textareaRef.current.style.overflowY = "hidden";
    }
    textareaRef.current?.focus({ preventScroll: true });

    let error: unknown = null;
    if (photos.length > 0 && onSendImages) {
      error = await onSendImages(
        photos.map((t) => t.file),
        trimmed,
        extras,
      );
      photos.forEach((t) => URL.revokeObjectURL(t.url));
    } else {
      error = await onSend(trimmed, extras);
    }

    if (error && photos.length === 0) {
      setText((cur) => cur || savedText);
      toast({
        title: "Message not sent",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
    }
  }, [closePanels, onCancelReply, onSend, onSendImages, replyTo, secretMode, text, tray]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Slash-command suggestions (/flip, /dice, …)
  const commandQuery = text.startsWith("/") ? text.slice(1).toLowerCase() : null;
  const matchedCommands =
    commandQuery !== null
      ? SECRET_COMMANDS.filter((c) => c.cmd.slice(1).startsWith(commandQuery))
      : [];

  const runCommand = useCallback(
    async (cmd: string) => {
      setText("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      await onSend(cmd, {});
    },
    [onSend],
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length) await routeFiles(files);
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length) {
      e.preventDefault();
      await routeFiles(files);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) await routeFiles(files);
  };

  const handleEmojiSelect = (emoji: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText((prev) => prev.slice(0, start) + emoji + prev.slice(end));
    requestAnimationFrame(() => {
      if (el && document.activeElement === el) {
        const pos = start + emoji.length;
        el.setSelectionRange(pos, pos);
      }
    });
  };

  const handleGifSelect = async (gifUrl: string) => {
    const extras: Record<string, unknown> = { gif_url: gifUrl, message_type: "gif" };
    if (replyTo) extras.reply_to_id = replyTo.id;
    await onSend("", extras);
    closePanels();
    onCancelReply();
  };

  const handleStickerSelect = async (stickerUrl: string) => {
    const extras: Record<string, unknown> = { sticker_url: stickerUrl, message_type: "sticker" };
    if (replyTo) extras.reply_to_id = replyTo.id;
    await onSend("", extras);
    closePanels();
    onCancelReply();
  };

  const handleVideoSelect = async (videoUrl: string) => {
    const extras: Record<string, unknown> = { video: true, vidUrl: videoUrl, message_type: "video" };
    if (replyTo) extras.reply_to_id = replyTo.id;
    await onSend("", extras);
    closePanels();
    onCancelReply();
  };

  const handleTouchReaction = useCallback(
    async (emotion: TouchEmotion) => {
      await onSend(emotion, { message_type: "touch_reaction" });
      closePanels();
      toast({ title: `Sent a ${TOUCH_EMOTIONS[emotion].label}` });
    },
    [closePanels, onSend],
  );

  const handleCustomTouchReaction = useCallback(
    async (reaction: CustomReaction) => {
      await onSend(`custom:${reaction.id}`, { message_type: "touch_reaction" });
      closePanels();
      toast({ title: `Sent ${reaction.label}` });
    },
    [closePanels, onSend],
  );

  const canSend = Boolean(text.trim() || uploading || tray.length > 0);
  const moreOpen = activePanel === "more";
  const mediaOpen = activePanel === "media";

  return (
    <div className="shrink-0">
      {replyTo && <ReplyPreview message={replyTo} onCancel={onCancelReply} />}

      {showVoiceRecorder ? (
        <div className="chat-composer-bar glass-chat-input">
          <div className="mx-auto w-full max-w-3xl">
            <VoiceNoteRecorder
              onSend={onSend}
              replyToId={replyTo?.id}
              onRecordingChange={onRecording}
              onDone={() => {
                setShowVoiceRecorder(false);
                onCancelReply();
              }}
            />
          </div>
        </div>
      ) : (
        <div className="relative">
          {/* Action sheets & pickers — centered to match the reading stream */}
          {(activePanel || tray.length > 0 || matchedCommands.length > 0) && (
            <div className="mx-auto w-full max-w-3xl space-y-1.5 px-3 pb-1.5 sm:px-4">
              {activePanel === "media" && (
                <div className="chat-panel-in relative">
                  <button
                    type="button"
                    onClick={closePanels}
                    aria-label="Close media picker"
                    className="chat-btn chat-btn-hover absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                  <MediaPanel
                    onEmojiSelect={handleEmojiSelect}
                    onGifSelect={handleGifSelect}
                    onStickerSelect={handleStickerSelect}
                    onVideoSelect={handleVideoSelect}
                    draft={text}
                  />
                </div>
              )}

              {activePanel === "schedule" && (
                <div className="chat-panel-in relative">
                  <button
                    type="button"
                    onClick={closePanels}
                    aria-label="Close schedule picker"
                    className="chat-btn chat-btn-hover absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                  <SchedulePicker onSchedule={handleSchedule} onClose={closePanels} />
                </div>
              )}

              {activePanel === "touch" && (
                <div className="chat-panel-in relative">
                  <button
                    type="button"
                    onClick={closePanels}
                    aria-label="Close touch reactions"
                    className="chat-btn chat-btn-hover absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                  <TouchReactionPicker
                    onSelect={handleTouchReaction}
                    onSelectCustom={handleCustomTouchReaction}
                  />
                </div>
              )}

              {activePanel === "more" && (
                <div className="chat-panel-in rounded-2xl border border-border bg-card p-2.5 shadow-xl">
                  <div className="grid grid-cols-4 gap-1.5">
                    <MoreBtn
                      icon={<ImageIcon className="h-5 w-5" strokeWidth={1.8} />}
                      label="Photos"
                      tone="bg-sky-500/12 text-sky-600 dark:text-sky-400"
                      onClick={() => {
                        haptic.tap();
                        imageInputRef.current?.click();
                        closePanels();
                      }}
                    />
                    <MoreBtn
                      icon={<Paperclip className="h-5 w-5" strokeWidth={1.8} />}
                      label="File"
                      tone="bg-slate-500/12 text-slate-700 dark:text-slate-300"
                      onClick={() => {
                        haptic.tap();
                        fileInputRef.current?.click();
                        closePanels();
                      }}
                    />
                    <MoreBtn
                      icon={<Heart className="h-5 w-5" strokeWidth={1.8} />}
                      label="Touch"
                      tone="bg-rose-500/12 text-rose-600 dark:text-rose-400"
                      onClick={() => {
                        haptic.tap();
                        setActivePanel("touch");
                      }}
                    />
                    <MoreBtn
                      icon={<Clock className="h-5 w-5" strokeWidth={1.8} />}
                      label="Schedule"
                      tone="bg-amber-500/12 text-amber-700 dark:text-amber-400"
                      onClick={() => {
                        haptic.tap();
                        setActivePanel("schedule");
                      }}
                    />
                    <MoreBtn
                      icon={<Mail className="h-5 w-5" strokeWidth={1.8} />}
                      label="Letter"
                      tone="bg-pink-500/12 text-pink-600 dark:text-pink-400"
                      onClick={() => {
                        haptic.tap();
                        onOpenLetter?.();
                        closePanels();
                      }}
                    />
                    <MoreBtn
                      icon={<Handshake className="h-5 w-5" strokeWidth={1.8} />}
                      label="Pact"
                      tone="bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                      onClick={() => {
                        haptic.tap();
                        onOpenProposal?.();
                        closePanels();
                      }}
                    />
                    <MoreBtn
                      icon={<Flame className="h-5 w-5" strokeWidth={1.8} />}
                      label="Lantern"
                      tone="bg-orange-500/12 text-orange-600 dark:text-orange-400"
                      onClick={() => {
                        haptic.tap();
                        (window as unknown as { __skyLanternComposer?: { show?: () => void } })
                          .__skyLanternComposer?.show?.();
                        closePanels();
                      }}
                    />
                    <MoreBtn
                      icon={<Lock className="h-5 w-5" strokeWidth={1.8} />}
                      label={secretMode ? "Normal" : "Secret"}
                      tone={secretMode ? "bg-primary text-primary-foreground" : "bg-primary/12 text-primary"}
                      onClick={() => {
                        haptic.tap();
                        setSecretMode((v) => !v);
                        closePanels();
                        textareaRef.current?.focus({ preventScroll: true });
                      }}
                    />
                  </div>

                  {onComposeHelp && (
                    <div className="mt-2.5 border-t border-border pt-2.5">
                      <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[11.5px] font-medium text-muted-foreground">
                        <Sparkles className="h-3.5 w-3.5 text-primary" strokeWidth={1.9} />
                        <span>{text.trim() ? "Rewrite draft" : "Suggest a message"}</span>
                      </div>
                      <div className="chat-no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                        {([
                          ["softer", "Softer"],
                          ["shorten", "Shorten"],
                          ["playful", "Playful"],
                          ["to_english", "→ English"],
                          ["to_hinglish", "→ Hinglish"],
                        ] as Array<[ComposeMode, string]>).map(([modeKey, label]) => {
                          const busy = composeModeBusy === modeKey;
                          return (
                            <button
                              key={modeKey}
                              type="button"
                              disabled={composeModeBusy !== null}
                              onClick={async () => {
                                haptic.tap();
                                setComposeModeBusy(modeKey);
                                const suggestion = await onComposeHelp(text.trim(), modeKey);
                                setComposeModeBusy(null);
                                if (suggestion) {
                                  setText(suggestion);
                                  requestAnimationFrame(adjustHeight);
                                  closePanels();
                                  textareaRef.current?.focus({ preventScroll: true });
                                }
                              }}
                              className="chat-btn inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1.5 text-[12px] font-medium text-foreground disabled:opacity-55"
                            >
                              {busy && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tray.length > 0 && (
                <div className="chat-panel-in rounded-2xl border border-border bg-card p-2.5 shadow-lg">
                  <div className="flex items-center justify-between px-1 pb-2">
                    <span className="text-[12px] font-medium text-muted-foreground tabular-nums">
                      {tray.length} {tray.length > 1 ? "photos · album" : "photo ready"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        tray.forEach((t) => URL.revokeObjectURL(t.url));
                        setTray([]);
                      }}
                      className="chat-btn text-[12px] font-medium text-muted-foreground"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-thin">
                    {tray.map((t) => (
                      <div
                        key={t.id}
                        className="relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-xl bg-muted"
                      >
                        <img src={t.url} alt="" className="h-full w-full object-cover" draggable={false} />
                        <button
                          type="button"
                          onClick={() => removeFromTray(t.id)}
                          aria-label="Remove photo"
                          className="chat-btn absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white"
                        >
                          <X className="h-3 w-3" strokeWidth={2.2} />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      aria-label="Add more photos"
                      className="chat-btn chat-btn-hover flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground"
                    >
                      <Plus className="h-5 w-5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              )}

              {matchedCommands.length > 0 && (
                <div className="chat-panel-in rounded-2xl border border-border bg-card p-1.5 shadow-lg">
                  {matchedCommands.map((c) => (
                    <button
                      key={c.cmd}
                      type="button"
                      onClick={() => runCommand(c.cmd)}
                      className="chat-btn chat-btn-hover flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left"
                    >
                      <span className="text-[18px] leading-none" aria-hidden="true">
                        {c.emoji}
                      </span>
                      <span className="text-[13.5px] font-semibold text-foreground">{c.cmd}</span>
                      <span className="truncate text-[12.5px] text-muted-foreground">{c.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Main composer bar — crisp 3-column alignment */}
          <div
            className={`chat-composer-bar glass-chat-input ${
              dragging ? "bg-primary/10 ring-2 ring-inset ring-primary/40" : ""
            }`}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                setDragging(true);
              }
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/*,audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar,.txt,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <input
              ref={imageInputRef}
              type="file"
              multiple
              accept="image/*,video/*"
              onChange={handleFileUpload}
              className="hidden"
            />

            <div className="mx-auto w-full max-w-3xl">
              {secretMode && (
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary">
                    <Lock className="h-3.5 w-3.5" strokeWidth={2} />
                    Secret message
                  </span>
                  <button
                    type="button"
                    onClick={() => setSecretMode(false)}
                    className="chat-btn text-[12px] font-medium text-muted-foreground"
                  >
                    Turn off
                  </button>
                </div>
              )}

              <div className="flex min-w-0 items-end gap-2">
                {/* Attach / Actions */}
                <button
                  type="button"
                  onClick={() => setActivePanel((p) => (p === "more" ? null : "more"))}
                  aria-label="More actions"
                  aria-expanded={moreOpen}
                  className={`chat-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
                    moreOpen
                      ? "border-primary/20 bg-primary/12 text-primary"
                      : "border-border/80 bg-secondary/70 text-foreground/80 chat-btn-hover"
                  }`}
                >
                  <Plus
                    className={`chat-plus-icon h-[20px] w-[20px] ${moreOpen ? "chat-plus-icon-open" : ""}`}
                    strokeWidth={1.9}
                  />
                </button>

                {/* Pill input housing Emoji + Textarea + Secret toggle (min-w-0 prevents cols=20 intrinsic overflow pushing Send/Mic off mobile screens) */}
                <div
                  className={`flex min-h-[40px] min-w-0 flex-1 items-end rounded-[22px] border px-1.5 py-0.5 ${
                    secretMode
                      ? "border-primary/35 bg-primary/[0.06]"
                      : "border-border/80 bg-secondary/55"
                  }`}
                >
                  <button
                    type="button"
                    onPointerEnter={preloadEmojiData}
                    onTouchStart={preloadEmojiData}
                    onClick={() => setActivePanel((p) => (p === "media" ? null : "media"))}
                    aria-label="Emoji, GIFs, and stickers"
                    aria-expanded={mediaOpen}
                    className={`chat-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      mediaOpen ? "bg-primary/12 text-primary" : "text-muted-foreground chat-btn-hover"
                    }`}
                  >
                    <Smile className="h-[19px] w-[19px]" strokeWidth={1.8} />
                  </button>

                  <textarea
                    ref={textareaRef}
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      adjustHeight();
                      onTyping();
                    }}
                    onKeyDown={handleKeyDown}
                    onPaste={handlePaste}
                    placeholder={secretMode ? secretPlaceholder : placeholder}
                    enterKeyHint="send"
                    rows={1}
                    className={`max-h-[120px] min-h-[36px] w-0 min-w-0 flex-1 resize-none overflow-y-hidden border-0 bg-transparent px-2 py-[7px] text-[16px] sm:text-[15px] leading-[1.35] text-foreground placeholder:text-muted-foreground/75 outline-none focus:outline-none focus-visible:outline-none focus:ring-0 scrollbar-thin ${
                      useHandwritingFont ? "font-handwriting" : ""
                    }`}
                    style={
                      useHandwritingFont && customFontSize
                        ? { fontSize: customFontSize, lineHeight: "1.4" }
                        : undefined
                    }
                  />

                  <button
                    type="button"
                    onClick={() => {
                      haptic.tap();
                      setSecretMode((v) => !v);
                    }}
                    aria-label={secretMode ? "Disable secret message" : "Enable secret message"}
                    title="Secret message"
                    className={`chat-btn hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      secretMode ? "bg-primary text-primary-foreground" : "text-muted-foreground chat-btn-hover"
                    }`}
                  >
                    <Lock className="h-[16px] w-[16px]" strokeWidth={1.85} />
                  </button>
                </div>

                {/* Morphing Send ↔ Mic spring swap */}
                <AnimatePresence mode="wait" initial={false}>
                  {canSend ? (
                    <motion.button
                      key="send"
                      type="button"
                      initial={{ opacity: 0, scale: 0.78, rotate: -10 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      exit={{ opacity: 0, scale: 0.78, rotate: 10 }}
                      transition={{ type: "spring", stiffness: 520, damping: 30 }}
                      onClick={() => {
                        haptic.tap();
                        handleSend();
                      }}
                      disabled={uploading}
                      aria-label="Send message"
                      className="chat-btn chat-send-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm disabled:opacity-45"
                    >
                      <Send className="h-[18px] w-[18px]" strokeWidth={1.9} />
                    </motion.button>
                  ) : (
                    <motion.div
                      key="mic"
                      className="shrink-0"
                      initial={{ opacity: 0, scale: 0.78 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.78 }}
                      transition={{ type: "spring", stiffness: 520, damping: 30 }}
                    >
                      <MicButton
                        onClick={() => {
                          haptic.tap();
                          closePanels();
                          setShowVoiceRecorder(true);
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MoreBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  tone: string;
  onClick: () => void;
}> = ({ icon, label, tone, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="chat-tile-btn flex flex-col items-center justify-center gap-1.5 rounded-xl py-2 px-1"
  >
    <span className={`chat-tile-circle flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}>
      {icon}
    </span>
    <span className="text-[11.5px] font-medium leading-none text-foreground/85">{label}</span>
  </button>
);

export default MessageInput;
