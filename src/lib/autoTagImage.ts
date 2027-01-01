import { supabase } from "@/integrations/supabase/client";

/**
 * Quietly generates 4–6 searchable visual tags (e.g. "sunset", "coffee", "cake")
 * in the background right after a WebP chat photo is saved. Never throws or blocks sending.
 */
export function autoTagMessageImage(messageId: string, isSecret = false): void {
  if (!messageId || isSecret || messageId.startsWith("tmp_")) return;
  void supabase.functions
    .invoke("ai-tag-image", { body: { messageId } })
    .catch(() => {
      /* non-critical background tagging */
    });
}
