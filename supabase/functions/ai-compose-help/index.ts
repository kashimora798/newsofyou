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

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const FREE_MODELS = ["google/gemini-2.0-flash-exp:free", "meta-llama/llama-3.3-70b-instruct:free"];

const MODE_INSTRUCTIONS: Record<string, string> = {
  improve: "Polish the draft so it sounds warm, natural, and personal while keeping the exact intent.",
  softer: "Rewrite the draft to sound noticeably softer, gentler, kinder, and more empathetic while keeping its core meaning.",
  shorten: "Trim the draft to be crisp, warm, and short (under 15 words if possible) without losing the feeling.",
  playful: "Rewrite the draft in a light, teasing, playful, affectionate tone (natural, not cringe).",
  to_english: "Translate/rewrite the draft (including any Hinglish/Hindi words) into natural, warm everyday English.",
  to_hinglish: "Translate/rewrite the draft into natural, affectionate Hinglish (Roman Hindi mixed with English, like real Indian couples text).",
};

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
    const draft = typeof body?.draft === "string" ? body.draft.trim().slice(0, 600) : "";
    const partnerId = typeof body?.partnerId === "string" ? body.partnerId : "";
    const modeKey = typeof body?.mode === "string" && body.mode in MODE_INSTRUCTIONS ? body.mode : "improve";

    // Pull partner memories & recent non-secret context (pseudonymized)
    const [{ data: memories }, { data: recent }] = await Promise.all([
      admin
        .from("ai_memories")
        .select("fact, category")
        .eq("subject_user_id", partnerId)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("messages")
        .select("user_id, content")
        .not("content", "is", null)
        .neq("message_type", "secret")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    const memoryText = (memories ?? [])
      .map((m: { category: string; fact: string }) => `- (${m.category}) ${m.fact}`)
      .join("\n") || "(none)";

    const recentText = (recent ?? [])
      .reverse()
      .map((m: { user_id: string; content: string }) =>
        `${m.user_id === user.id ? "Me" : "Partner"}: ${String(m.content).slice(0, 180)}`,
      )
      .join("\n") || "(none)";

    const sys =
      "You help someone write a genuine, natural text message to their romantic partner. " +
      `Task: ${MODE_INSTRUCTIONS[modeKey]} ` +
      "Keep any Hinglish natural (Roman script). Return ONLY the rewritten message text — no quotes, no preamble, no explanations.";

    const userPrompt =
      `Draft:\n${draft || "(empty — suggest one short, sweet, natural message to send right now)"}\n\n` +
      `Known preferences:\n${memoryText}\n\n` +
      `Recent vibe:\n${recentText}`;

    // 1. Gemini 2.5 Flash Lite (fast!)
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (geminiKey) {
      try {
        const res = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(geminiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sys }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.65, maxOutputTokens: 200 },
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const suggestion = String(json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "")
            .trim()
            .replace(/^["“]|["”]$/g, "");
          if (suggestion) return respond({ suggestion, mode: modeKey });
        }
      } catch {
        // fall through
      }
    }

    // 2. Fallback: OpenRouter
    const openrouterKey = Deno.env.get("OPENROUTER_API_KEY");
    if (openrouterKey) {
      for (const model of FREE_MODELS) {
        try {
          const res = await fetch(OPENROUTER_URL, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${openrouterKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: sys },
                { role: "user", content: userPrompt },
              ],
              temperature: 0.65,
              max_tokens: 200,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            const suggestion = String(data?.choices?.[0]?.message?.content ?? "")
              .trim()
              .replace(/^["“]|["”]$/g, "");
            if (suggestion) return respond({ suggestion, mode: modeKey });
          }
        } catch {
          // try next
        }
      }
    }

    return respond({ error: "Rewrite service unavailable right now." }, 502);
  } catch (err) {
    console.error("ai-compose-help error:", err instanceof Error ? err.message : "unknown");
    return respond({ error: "Could not rewrite draft" }, 500);
  }
});
