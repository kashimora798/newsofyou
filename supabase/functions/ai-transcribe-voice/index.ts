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

function isTrustedMediaUrl(raw: string): boolean {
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
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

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
      .select("id, file_url, file_type, message_type, transcript")
      .eq("id", messageId)
      .maybeSingle();

    if (!msg) return respond({ error: "Message not found" }, 404);
    if (msg.message_type === "secret") return respond({ error: "Secret messages are excluded" }, 403);
    if (msg.transcript && msg.transcript.trim().length > 0) {
      return respond({ transcript: msg.transcript, cached: true });
    }
    if (!msg.file_url || !isTrustedMediaUrl(msg.file_url)) {
      return respond({ error: "No valid voice note audio URL" }, 400);
    }

    const audioRes = await fetch(msg.file_url);
    if (!audioRes.ok) return respond({ error: "Failed to load audio" }, 502);
    const buf = new Uint8Array(await audioRes.arrayBuffer());
    if (buf.byteLength > 10 * 1024 * 1024) {
      return respond({ error: "Audio clip is too large to transcribe" }, 413);
    }

    const rawMime = (msg.file_type || audioRes.headers.get("content-type") || "audio/webm")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const mimeType = rawMime.startsWith("audio/") ? rawMime : "audio/webm";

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
                  "Transcribe this short voice note accurately. It may contain English, Hindi, or Hinglish (Roman Hindi). " +
                  "Write Hinglish in Roman letters if Hindi is spoken. Reply with ONLY the plain transcript text, no quotes or commentary. If silent or unclear, return [inaudible].",
              },
              {
                inlineData: {
                  mimeType,
                  data: bytesToBase64(buf),
                },
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.1, maxOutputTokens: 500 },
      }),
    });

    if (!gemRes.ok) {
      return respond({ error: `Transcription failed (${gemRes.status})` }, 502);
    }

    const json = await gemRes.json();
    const transcript = String(json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim();
    if (!transcript) return respond({ error: "Empty transcript" }, 502);

    await admin
      .from("messages")
      .update({ transcript: transcript.slice(0, 4000) })
      .eq("id", messageId);

    return respond({ transcript: transcript.slice(0, 4000), cached: false });
  } catch (err) {
    console.error("ai-transcribe-voice error:", err instanceof Error ? err.message : "unknown");
    return respond({ error: "Could not transcribe voice note" }, 500);
  }
});
