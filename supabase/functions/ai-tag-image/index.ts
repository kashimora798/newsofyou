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

function isTrustedImageUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && u.hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent";

Deno.serve(async (req) => {
  const cors = corsFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  try {
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) return respond({ error: "GEMINI_API_KEY not configured" }, 503);

    const { messageId } = await req.json().catch(() => ({}));
    if (typeof messageId !== "string" || !messageId) {
      return respond({ error: "Missing messageId" }, 400);
    }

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

    const { data: msg } = await admin
      .from("messages")
      .select("id, image_url, message_type, image_tags")
      .eq("id", messageId)
      .maybeSingle();

    if (!msg) return respond({ error: "Message not found" }, 404);
    if (msg.message_type === "secret") return respond({ error: "Secret messages excluded" }, 403);
    if (Array.isArray(msg.image_tags) && msg.image_tags.length > 0) {
      return respond({ tags: msg.image_tags, cached: true });
    }
    if (!msg.image_url || !isTrustedImageUrl(msg.image_url)) {
      return respond({ error: "No valid image URL" }, 400);
    }

    const imgRes = await fetch(msg.image_url);
    if (!imgRes.ok) return respond({ error: "Failed to load image" }, 502);
    const buf = new Uint8Array(await imgRes.arrayBuffer());
    if (buf.byteLength > 8 * 1024 * 1024) {
      return respond({ error: "Image too large to tag" }, 413);
    }

    const rawMime = (imgRes.headers.get("content-type") || "image/webp").split(";")[0].trim().toLowerCase();
    const mimeType = rawMime.startsWith("image/") ? rawMime : "image/webp";

    const gemRes = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(geminiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text:
                  "Return 4 to 6 short, lowercase, single-word visual search tags describing this photo (objects, mood, setting, e.g. sunset, coffee, selfie, cake, night, smile, flower, food, sky, book). " +
                  'Do not guess personal names. Return STRICT JSON only: {"tags":["tag1","tag2"]}.',
              },
              { inlineData: { mimeType, data: bytesToBase64(buf) } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.15,
          maxOutputTokens: 120,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!gemRes.ok) return respond({ error: `Tagging failed (${gemRes.status})` }, 502);
    const json = await gemRes.json();
    const rawText = String(json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "");
    let tags: string[] = [];
    try {
      const parsed = JSON.parse(rawText.replace(/```json\s*/gi, "").replace(/```/g, "").trim());
      if (Array.isArray(parsed?.tags)) {
        tags = Array.from(
          new Set(
            parsed.tags
              .filter((t: unknown): t is string => typeof t === "string")
              .map((t: string) => t.toLowerCase().replace(/[^a-z0-9-]/g, "").trim())
              .filter((t: string) => t.length >= 2 && t.length <= 24),
          ),
        ).slice(0, 6);
      }
    } catch {
      tags = [];
    }

    if (tags.length > 0) {
      await admin.from("messages").update({ image_tags: tags }).eq("id", messageId);
    }

    return respond({ tags, cached: false });
  } catch (err) {
    console.error("ai-tag-image error:", err instanceof Error ? err.message : "unknown");
    return respond({ error: "Could not tag image" }, 500);
  }
});
