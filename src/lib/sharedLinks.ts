export type SharedLinkKind = "youtube_short" | "youtube" | "pinterest";

export type VaultTag = "us" | "date_idea" | "gift_hint" | "outfit" | "make_this" | "save";

export interface ExtractedLink {
  url: string;
  kind: SharedLinkKind;
  videoId: string | null;
}

export interface SharedLinkMeta {
  url: string;
  kind: SharedLinkKind;
  video_id: string | null;
  resolved_url: string | null;
  title: string | null;
  author: string | null;
  image_url: string | null;
  tag: VaultTag | null;
  watched_by: string[];
  fetch_status: "pending" | "ok" | "failed";
}

export interface VaultItem extends SharedLinkMeta {
  message_id: string;
  user_id: string;
  username: string;
  content: string;
  created_at: string;
}

export const VAULT_TAGS: { key: VaultTag; label: string; chip: string }[] = [
  {
    key: "us",
    label: "Us",
    chip: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
  },
  {
    key: "date_idea",
    label: "Date idea",
    chip: "bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25",
  },
  {
    key: "gift_hint",
    label: "Gift hint",
    chip: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/25",
  },
  {
    key: "outfit",
    label: "Outfit",
    chip: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25",
  },
  {
    key: "make_this",
    label: "Make this",
    chip: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  },
  {
    key: "save",
    label: "Save",
    chip: "bg-muted text-foreground border-border",
  },
];

export const TAG_LABEL: Record<VaultTag, string> = VAULT_TAGS.reduce(
  (acc, t) => ({ ...acc, [t.key]: t.label }),
  {} as Record<VaultTag, string>,
);

export const TAG_CHIP: Record<VaultTag, string> = VAULT_TAGS.reduce(
  (acc, t) => ({ ...acc, [t.key]: t.chip }),
  {} as Record<VaultTag, string>,
);

const SOCIAL_URL_RE =
  /https?:\/\/(?:(?:www|m|in|[a-z]{2})\.)?(?:youtube\.com\/shorts\/[A-Za-z0-9_-]{6,20}|youtu\.be\/[A-Za-z0-9_-]{6,20}|youtube\.com\/watch\?[^\s]*v=[A-Za-z0-9_-]{6,20}|pinterest\.[a-z.]+\/pin\/[0-9]+\/?|pin\.it\/[A-Za-z0-9_-]+)/gi;

export function normalizeSharedUrl(raw: string): string {
  return raw.replace(/[.,)!?;"'>]+$/, "");
}

export function getYouTubeId(url: string): string | null {
  const m =
    url.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/i) ??
    url.match(/youtu\.be\/([A-Za-z0-9_-]{11})/i) ??
    url.match(/[?&]v=([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

export function youtubeThumbUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

export function compactThumbUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/i\.ytimg\.com\/vi\//i.test(url)) {
    return url.replace(/\/(maxresdefault|sddefault|hqdefault)\.jpg/i, "/mqdefault.jpg");
  }
  if (/i\.pinimg\.com\//i.test(url)) {
    return url.replace(/\/(170x|236x|736x|originals)\//i, "/474x/");
  }
  return url;
}

export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
}

export function extractSharedLinks(text: string | null | undefined): ExtractedLink[] {
  if (!text) return [];
  if (
    !/(youtube\.com|youtu\.be|pinterest\.|pin\.it)/i.test(text)
  ) {
    return [];
  }
  const seen = new Set<string>();
  const out: ExtractedLink[] = [];
  SOCIAL_URL_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SOCIAL_URL_RE.exec(text)) !== null) {
    const url = normalizeSharedUrl(match[0]);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const kind: SharedLinkKind = /youtube\.com\/shorts\//i.test(url)
      ? "youtube_short"
      : /(youtu\.be\/|youtube\.com\/watch)/i.test(url)
      ? "youtube"
      : "pinterest";
    out.push({
      url,
      kind,
      videoId: kind === "pinterest" ? null : getYouTubeId(url),
    });
  }
  return out;
}
