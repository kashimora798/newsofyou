import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { SharedLinkKind, SharedLinkMeta, VaultTag } from "@/lib/sharedLinks";

/**
 * Shared client-side batch queue + cache so dozens of visible chat bubbles
 * resolve Pinterest & YouTube previews in compact batches of <= 10 URLs
 * without spamming the Edge Function or re-fetching the same link.
 */

const cache = new Map<string, SharedLinkMeta>();
const inflight = new Set<string>();
const pendingQueue = new Set<string>();
const listeners = new Map<string, Set<(meta: SharedLinkMeta) => void>>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function notify(url: string, meta: SharedLinkMeta) {
  cache.set(url, meta);
  const subs = listeners.get(url);
  if (subs) subs.forEach((fn) => fn(meta));
}

async function flushQueue() {
  flushTimer = null;
  const batch = Array.from(pendingQueue).slice(0, 10);
  if (batch.length === 0) return;
  for (const url of batch) {
    pendingQueue.delete(url);
    inflight.add(url);
  }
  if (pendingQueue.size > 0) {
    flushTimer = setTimeout(flushQueue, 250);
  }

  try {
    // 1. Check DB table directly first (instant, zero external fetch if cached)
    const { data: rows } = await (supabase as any)
      .from("shared_link_items")
      .select("url, kind, video_id, resolved_url, title, author, image_url, tag, watched_by, fetch_status")
      .in("url", batch);

    const resolvedUrls = new Set<string>();
    for (const row of (rows ?? []) as SharedLinkMeta[]) {
      if (row.fetch_status === "ok" || row.fetch_status === "failed") {
        resolvedUrls.add(row.url);
        notify(row.url, {
          ...row,
          watched_by: Array.isArray(row.watched_by) ? row.watched_by : [],
        });
      } else {
        // Carry user tag / watched_by even before preview fetch finishes
        cache.set(row.url, {
          ...row,
          watched_by: Array.isArray(row.watched_by) ? row.watched_by : [],
        });
      }
    }

    const missing = batch.filter((u) => !resolvedUrls.has(u));
    if (missing.length > 0) {
      const { data, error } = await supabase.functions.invoke("resolve-link-preview", {
        body: { urls: missing },
      });
      if (!error && Array.isArray(data?.items)) {
        for (const item of data.items as SharedLinkMeta[]) {
          notify(item.url, {
            ...item,
            watched_by: Array.isArray(item.watched_by) ? item.watched_by : [],
          });
        }
      }
    }
  } catch {
    // Leave card on graceful fallback UI
  } finally {
    for (const url of batch) inflight.delete(url);
  }
}

export function enqueueLinkPreview(url: string) {
  if (cache.has(url) && cache.get(url)!.fetch_status !== "pending") return;
  if (inflight.has(url) || pendingQueue.has(url)) return;
  pendingQueue.add(url);
  if (!flushTimer) {
    flushTimer = setTimeout(flushQueue, 120);
  }
}

export function seedLinkPreviewCache(items: SharedLinkMeta[]) {
  for (const item of items) {
    if (!cache.has(item.url) || item.fetch_status !== "pending") {
      cache.set(item.url, item);
    }
  }
}

export function useLinkPreview(url: string | null): SharedLinkMeta | null {
  const [meta, setMeta] = useState<SharedLinkMeta | null>(() => (url ? cache.get(url) ?? null : null));

  useEffect(() => {
    if (!url) {
      setMeta(null);
      return;
    }
    const existing = cache.get(url) ?? null;
    setMeta(existing);

    const handler = (next: SharedLinkMeta) => setMeta(next);
    let subs = listeners.get(url);
    if (!subs) {
      subs = new Set();
      listeners.set(url, subs);
    }
    subs.add(handler);
    enqueueLinkPreview(url);

    return () => {
      subs?.delete(handler);
      if (subs && subs.size === 0) listeners.delete(url);
    };
  }, [url]);

  return meta;
}

export async function updateSharedLinkTag(
  url: string,
  kind: SharedLinkKind,
  tag: VaultTag | null,
  videoId?: string | null,
) {
  const prev = cache.get(url);
  if (prev) notify(url, { ...prev, tag });
  const { error } = await (supabase as any).rpc("set_shared_link_tag", {
    p_url: url,
    p_kind: kind,
    p_tag: tag,
    p_video_id: videoId ?? null,
  });
  if (error && prev) notify(url, prev);
  return { error };
}

export async function updateSharedLinkWatched(
  url: string,
  kind: SharedLinkKind,
  userId: string,
  watched: boolean,
  videoId?: string | null,
) {
  const prev = cache.get(url);
  if (prev) {
    const nextWatched = watched
      ? Array.from(new Set([...(prev.watched_by ?? []), userId]))
      : (prev.watched_by ?? []).filter((id) => id !== userId);
    notify(url, { ...prev, watched_by: nextWatched });
  }
  const { error } = await (supabase as any).rpc("set_shared_link_watched", {
    p_url: url,
    p_kind: kind,
    p_watched: watched,
    p_video_id: videoId ?? null,
  });
  if (error && prev) notify(url, prev);
  return { error };
}
