import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://chat.myanshika.xyz",
  "https://newsofyou.vercel.app",
  "https://newsofyou-main.vercel.app",
  "https://eduflow-ptdpms.vercel.app",
  "http://localhost:8080",
  "http://localhost:5173",
]);

function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://chat.myanshika.xyz",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

type LinkKind = "youtube_short" | "youtube" | "pinterest";

interface PreviewResult {
  url: string;
  kind: LinkKind;
  video_id: string | null;
  resolved_url: string | null;
  title: string | null;
  author: string | null;
  image_url: string | null;
  fetch_status: "ok" | "failed";
}

function isAllowedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "pin.it" || h === "youtu.be") return true;
  if (h === "youtube.com" || h === "www.youtube.com" || h === "m.youtube.com") return true;
  if (h === "pinterest.com" || h.endsWith(".pinterest.com")) return true;
  if (/^([a-z0-9-]+\.)*pinterest\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h)) return true;
  return false;
}

function isSafeHttpsUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!isAllowedHost(parsed.hostname)) return null;
    parsed.protocol = "https:";
    return parsed;
  } catch {
    return null;
  }
}

function extractYouTubeId(url: string): string | null {
  const m =
    url.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/i) ??
    url.match(/youtu\.be\/([A-Za-z0-9_-]{11})/i) ??
    url.match(/[?&]v=([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

function classifyUrl(url: string): LinkKind | null {
  if (/youtube\.com\/shorts\//i.test(url)) return "youtube_short";
  if (/(youtu\.be\/|youtube\.com\/watch)/i.test(url)) return "youtube";
  if (/(pin\.it\/|pinterest\.[a-z.]+\/pin\/)/i.test(url)) return "pinterest";
  return null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function extractMeta(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const esc = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name)=["']${esc}["'][^>]+content=["']([^"']+)["']`, "i"),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${esc}["']`, "i"),
    ];
    for (const re of patterns) {
      const m = html.match(re);
      if (m && m[1]?.trim()) return decodeHtmlEntities(m[1]);
    }
  }
  return null;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchYouTubePreview(rawUrl: string, kind: LinkKind): Promise<PreviewResult> {
  const videoId = extractYouTubeId(rawUrl);
  if (!videoId) {
    return {
      url: rawUrl,
      kind,
      video_id: null,
      resolved_url: null,
      title: null,
      author: null,
      image_url: null,
      fetch_status: "failed",
    };
  }
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const resolvedUrl = kind === "youtube_short" ? `https://www.youtube.com/shorts/${videoId}` : watchUrl;
  const compactThumb = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

  try {
    const res = await fetchWithTimeout(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { headers: { Accept: "application/json" } },
      4000,
    );
    if (res.ok) {
      const data = await res.json();
      const title = typeof data?.title === "string" ? data.title.trim().slice(0, 180) : null;
      const author = typeof data?.author_name === "string" ? data.author_name.trim().slice(0, 80) : null;
      return {
        url: rawUrl,
        kind,
        video_id: videoId,
        resolved_url: resolvedUrl,
        title,
        author,
        image_url: compactThumb,
        fetch_status: "ok",
      };
    }
    // Deleted, private, or embed-blocked: NEVER cache a broken i.ytimg.com URL (prevents browser 404 spam)
    if (res.status === 404 || res.status === 401 || res.status === 403 || res.status === 400) {
      return {
        url: rawUrl,
        kind,
        video_id: videoId,
        resolved_url: resolvedUrl,
        title: null,
        author: null,
        image_url: null,
        fetch_status: "failed",
      };
    }
  } catch {
    // Transient timeout/network error — mark failed without storing a broken thumbnail URL
  }

  return {
    url: rawUrl,
    kind,
    video_id: videoId,
    resolved_url: resolvedUrl,
    title: null,
    author: null,
    image_url: null,
    fetch_status: "failed",
  };
}

function cleanPinterestTitle(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/\s*\|\s*Pinterest\s*$/i, "")
    .replace(/^Pinterest\s*$/i, "")
    .replace(/^Discover and save.*$/i, "")
    .trim();
  return cleaned.length > 0 ? cleaned.slice(0, 180) : null;
}

function isUsefulPinImage(raw: string | null): string | null {
  if (!raw || !raw.startsWith("https://")) return null;
  if (/pinimg\.com/i.test(raw) && !/avatar|favicon|default_avatar|logo|75x75/i.test(raw)) {
    // 474x is ~3x lighter than 736x while staying crisp on mobile 2-col masonry
    return raw.replace(/\/(170x|236x|736x|originals)\//, "/474x/");
  }
  return raw;
}

async function fetchPinterestPreview(rawUrl: string): Promise<PreviewResult> {
  const start = isSafeHttpsUrl(rawUrl);
  if (!start) {
    return {
      url: rawUrl,
      kind: "pinterest",
      video_id: null,
      resolved_url: null,
      title: null,
      author: null,
      image_url: null,
      fetch_status: "failed",
    };
  }

  let current = start.toString();
  let html = "";
  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
  };

  try {
    for (let hop = 0; hop < 5; hop++) {
      const parsed = isSafeHttpsUrl(current);
      if (!parsed) break;
      const res = await fetchWithTimeout(parsed.toString(), { headers, redirect: "manual" }, 5000);
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) break;
        const nextUrl = new URL(loc, parsed.toString());
        if (!isAllowedHost(nextUrl.hostname)) break;
        nextUrl.protocol = "https:";
        current = nextUrl.toString();
        continue;
      }
      if (res.ok) {
        const ct = res.headers.get("content-type") ?? "";
        if (ct.includes("html")) {
          const text = await res.text();
          html = text.slice(0, 140_000);
        }
      }
      break;
    }
  } catch {
    // Continue to fallback check
  }

  const canonical = extractMeta(html, ["og:url"]) ?? current;
  let imageUrl = isUsefulPinImage(
    extractMeta(html, ["og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"]),
  );
  let title = cleanPinterestTitle(extractMeta(html, ["og:title", "twitter:title", "description"]));
  let author = cleanPinterestTitle(extractMeta(html, ["pinterestapp:pinboard"]));

  if (!imageUrl && html) {
    const pinImgMatch = html.match(/https:\/\/i\.pinimg\.com\/(?:originals|736x|564x|474x)\/[a-f0-9/]+\.(?:jpg|jpeg|png|webp)/i);
    if (pinImgMatch) {
      imageUrl = isUsefulPinImage(pinImgMatch[0]);
    }
  }

  if (!title && html) {
    const tMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (tMatch) title = cleanPinterestTitle(decodeHtmlEntities(tMatch[1]));
  }

  if ((!imageUrl || !title) && /pinterest\.[a-z.]+\/pin\/\d+/i.test(canonical)) {
    try {
      const oRes = await fetchWithTimeout(
        `https://www.pinterest.com/oembed.json?url=${encodeURIComponent(canonical)}`,
        { headers: { Accept: "application/json" } },
        3500,
      );
      if (oRes.ok) {
        const oData = await oRes.json();
        if (!title && typeof oData?.title === "string") title = cleanPinterestTitle(oData.title);
        if (!author && typeof oData?.author_name === "string") author = oData.author_name.trim().slice(0, 80);
        if (!imageUrl && typeof oData?.thumbnail_url === "string") {
          imageUrl = isUsefulPinImage(oData.thumbnail_url);
        }
      }
    } catch {
      // ignore fallback errors
    }
  }

  return {
    url: rawUrl,
    kind: "pinterest",
    video_id: null,
    resolved_url: isSafeHttpsUrl(canonical)?.toString() ?? current,
    title,
    author,
    image_url: imageUrl,
    fetch_status: imageUrl || title ? "ok" : "failed",
  };
}

Deno.serve(async (req) => {
  const cors = corsFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") ?? "";

    const anonClient = createClient(supabaseUrl, anonKey);
    const { data: { user }, error: authErr } = await anonClient.auth.getUser(
      authHeader.replace(/^Bearer\s+/i, ""),
    );
    if (authErr || !user) return respond({ error: "Unauthorized" }, 401);

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: profile } = await admin.from("users").select("role").eq("id", user.id).maybeSingle();
    if (!profile || !["partner", "admin"].includes(profile.role)) {
      return respond({ error: "Forbidden" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const rawUrls: string[] = Array.isArray(body?.urls)
      ? [...new Set(body.urls.filter((u: unknown): u is string => typeof u === "string" && u.length <= 500))].slice(0, 20)
      : [];
    const force = body?.force === true;

    if (rawUrls.length === 0) return respond({ items: [] });

    const { data: cached } = await admin
      .from("shared_link_items")
      .select("url, kind, video_id, resolved_url, title, author, image_url, tag, watched_by, fetch_status, fetched_at")
      .in("url", rawUrls);

    const cachedMap = new Map<string, Record<string, unknown>>();
    for (const row of cached ?? []) {
      cachedMap.set(String(row.url), row as Record<string, unknown>);
    }

    const freshItems: Record<string, unknown>[] = [];
    const toFetch: { url: string; kind: LinkKind }[] = [];

    for (const url of rawUrls) {
      const kind = classifyUrl(url);
      if (!kind || !isSafeHttpsUrl(url)) continue;
      const existing = cachedMap.get(url);
      const isFresh =
        existing &&
        (existing.fetch_status === "ok" ||
          (existing.fetch_status === "failed" &&
            existing.fetched_at &&
            Date.now() - new Date(String(existing.fetched_at)).getTime() < 1000 * 60 * 60 * 24 * 7));
      if (!force && isFresh) {
        freshItems.push(existing);
      } else {
        toFetch.push({ url, kind });
      }
    }

    const fetched = await Promise.all(
      toFetch.map(({ url, kind }) =>
        kind === "pinterest" ? fetchPinterestPreview(url) : fetchYouTubePreview(url, kind),
      ),
    );

    const nowIso = new Date().toISOString();
    if (fetched.length > 0) {
      const upsertRows = fetched.map((item) => {
        const prev = cachedMap.get(item.url);
        return {
          url: item.url,
          kind: item.kind,
          video_id: item.video_id ?? (prev?.video_id as string | null) ?? null,
          resolved_url: item.resolved_url ?? (prev?.resolved_url as string | null) ?? null,
          title: item.title ?? (prev?.title as string | null) ?? null,
          author: item.author ?? (prev?.author as string | null) ?? null,
          image_url: item.image_url,
          fetch_status: item.fetch_status,
          fetched_at: nowIso,
          updated_at: nowIso,
        };
      });
      await admin.from("shared_link_items").upsert(upsertRows, { onConflict: "url" });
      for (const item of fetched) {
        const prev = cachedMap.get(item.url);
        freshItems.push({
          ...item,
          tag: prev?.tag ?? null,
          watched_by: prev?.watched_by ?? [],
          fetched_at: nowIso,
        });
      }
    }

    return respond({ items: freshItems });
  } catch (err) {
    console.error("resolve-link-preview error:", err instanceof Error ? err.message : "unknown");
    return respond({ error: "Could not resolve link previews" }, 500);
  }
});
