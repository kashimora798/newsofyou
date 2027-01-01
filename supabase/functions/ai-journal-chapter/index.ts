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

const VALID_MOODS = new Set(["happy", "loved", "silly", "cozy", "dreamy", "tired", "sad", "excited"]);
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
    const day = typeof body?.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.day) ? body.day : "";
    if (!day) return respond({ error: "Valid day (YYYY-MM-DD) required" }, 400);

    // Fetch that IST day's non-secret messages
    const startUtc = new Date(`${day}T00:00:00+05:30`).toISOString();
    const endUtc = new Date(`${day}T23:59:59.999+05:30`).toISOString();

    const { data: rows } = await admin
      .from("messages")
      .select("user_id, content, created_at")
      .gte("created_at", startUtc)
      .lte("created_at", endUtc)
      .not("content", "is", null)
      .neq("message_type", "secret")
      .order("created_at", { ascending: true })
      .limit(180);

    const messages = (rows ?? []).filter((r: { content: string }) => r.content.trim().length >= 3);
    if (messages.length === 0) {
      return respond({ error: "Not enough messages on this day to write a chapter." }, 400);
    }

    const transcript = messages
      .slice(0, 120)
      .map((m: { user_id: string; content: string }) =>
        `${m.user_id === user.id ? "Person A" : "Person B"}: ${m.content.replace(/\s+/g, " ").trim().slice(0, 220)}`,
      )
      .join("\n");

    const gemRes = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(geminiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text:
                "You are an intimate scrapbook editor titling one day of a couple's diary. " +
                "Return STRICT JSON only: " +
                '{"title":"3-8 word poetic natural title","caption":"One short gentle sentence summarizing the day","mood":"happy|loved|silly|cozy|dreamy|tired|sad|excited","highlights":["verbatim short quote 1","verbatim short quote 2"]}. ' +
                "Never invent quotes: pick 2 real sweet/funny/memorable lines verbatim from the transcript.",
            },
          ],
        },
        contents: [{ role: "user", parts: [{ text: `Date: ${day}\n\n${transcript}` }] }],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 320,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!gemRes.ok) return respond({ error: `Gemini error (${gemRes.status})` }, 502);
    const json = await gemRes.json();
    const raw = String(json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "");
    const parsed = JSON.parse(raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim());

    const title = String(parsed?.title ?? "").trim().slice(0, 90);
    const caption = String(parsed?.caption ?? "").trim().slice(0, 180);
    const mood = VALID_MOODS.has(parsed?.mood) ? String(parsed.mood) : "loved";
    const highlights = Array.isArray(parsed?.highlights)
      ? parsed.highlights
          .filter((h: unknown): h is string => typeof h === "string" && h.trim().length >= 3)
          .map((h: string) => h.trim().slice(0, 160))
          .slice(0, 2)
      : [];

    await (admin as any)
      .from("journal_days")
      .upsert(
        {
          day,
          title: title || null,
          caption: caption || null,
          mood,
          highlights,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "day" },
      );

    return respond({ day, title, caption, mood, highlights });
  } catch (err) {
    console.error("ai-journal-chapter error:", err instanceof Error ? err.message : "unknown");
    return respond({ error: "Could not generate journal chapter" }, 500);
  }
});
