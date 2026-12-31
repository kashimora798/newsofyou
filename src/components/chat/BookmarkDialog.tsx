import React, { useState } from "react";
import { createPortal } from "react-dom";
import { useBookmarks, BOOKMARK_CATEGORIES, type BookmarkCategory } from "@/hooks/useBookmarks";
import { X, Bookmark, Image as ImageIcon } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { toast } from "@/hooks/use-toast";

interface BookmarkDialogProps {
  message: Tables<"messages">;
  onClose: () => void;
}

const BookmarkDialog: React.FC<BookmarkDialogProps> = ({ message, onClose }) => {
  const { addBookmark } = useBookmarks();
  const [category, setCategory] = useState<BookmarkCategory>("important");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const hasImage = Boolean(message.image_url);
  const existingCaption = message.content?.trim() || "";

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    // Keep the image's original caption via message_id AND persist any custom caption/note.
    await addBookmark(message.id, category, note.trim() || undefined);
    setSaving(false);
    toast({
      title: hasImage ? "Saved photo" : "Saved message",
      description: hasImage
        ? note.trim() || existingCaption
          ? "Saved with caption in Bookmarks."
          : "Saved to Bookmarks."
        : "Added to Bookmarks.",
    });
    onClose();
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Save message"
    >
      <div className="fixed inset-0 bg-black/45" />

      <div
        className="relative w-full max-w-md rounded-t-[24px] sm:rounded-[22px] border border-border bg-card p-5 shadow-2xl safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
            <Bookmark className="h-4 w-4 text-primary" strokeWidth={1.9} />
            {hasImage ? "Save image" : "Remember this"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-muted-foreground active:scale-95"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        {/* Preview: shows actual image thumbnail + original caption */}
        {(hasImage || existingCaption) && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-border bg-secondary/50 p-3">
            {hasImage && (
              <img
                src={message.image_url!}
                alt="Preview"
                className="h-16 w-16 shrink-0 rounded-xl bg-muted object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              {hasImage && (
                <p className="mb-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-muted-foreground">
                  <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Photo{existingCaption ? " with caption" : ""}
                </p>
              )}
              {existingCaption ? (
                <p className="line-clamp-3 whitespace-pre-wrap break-words text-[13px] leading-snug text-foreground">
                  {existingCaption}
                </p>
              ) : (
                <p className="text-[12.5px] text-muted-foreground">
                  Add a caption below to find this photo easily later.
                </p>
              )}
            </div>
          </div>
        )}

        <p className="mb-2 text-[12px] font-medium text-muted-foreground">Category</p>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {BOOKMARK_CATEGORIES.map((cat) => {
            const active = category === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-secondary text-foreground"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <label className="mb-1.5 block text-[12px] font-medium text-muted-foreground">
          {hasImage ? (existingCaption ? "Extra note (optional)" : "Caption (optional)") : "Note (optional)"}
        </label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder={
            hasImage
              ? existingCaption
                ? "Add a note about this photo…"
                : "Write a caption for this photo…"
              : "Why do you want to remember this?"
          }
          className="mb-4 w-full resize-none rounded-xl border border-border bg-secondary/55 px-3 py-2.5 text-[16px] sm:text-[14px] text-foreground placeholder:text-muted-foreground/75 focus:outline-none focus:ring-2 focus:ring-ring/40"
        />

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="h-11 w-full rounded-xl bg-primary text-[14px] font-semibold text-primary-foreground active:scale-[0.98] disabled:opacity-50"
        >
          {saving ? "Saving…" : hasImage ? "Save image & caption" : "Save bookmark"}
        </button>
      </div>
    </div>,
    document.body,
  );
};

export default BookmarkDialog;
