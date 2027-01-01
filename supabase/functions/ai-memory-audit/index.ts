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

    const { data: rows } = await (admin as any)
      .from("ai_memories")
      .select("id, fact, category, subject_user_id, created_at")
      .order("created_at", { ascending: false })
      .limit(120);

    const memories = (rows ?? []) as Array<{
      id: string;
      fact: string;
      category: string;
      subject_user_id: string;
      created_at: string;
    }>;

    if (memories.length < 2) {
      return respond({ contradictions: [], duplicates: [], checked: memories.length });
    }

    const lines = memories.map(
      (m) => `[${m.id}] (${m.category}, ${m.created_at.slice(0, 10)}, subject:${m.subject_user_id === user.id ? "A" : "B"}) ${m.fact}`,
    );

    const gemRes = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(geminiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text:
                "Compare saved facts about two partners (A and B) and find real contradictions (e.g. likes X vs dislikes X, conflicting dates/preferences) and clear duplicates for the same subject. " +
                'Return STRICT JSON only: {"contradictions":[{"ids":["uuid1","uuid2"],"reason":"short explanation","kind":"conflict|duplicate"}]}. ' +
                "Only include genuine conflicts or duplicates. If none exist, return an empty array.",
            },
          ],
        },
        contents: [{ role: "user", parts: [{ text: lines.join("\n") }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 450,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!gemRes.ok) return respond({ error: `Audit failed (${gemRes.status})` }, 502);
    const json = await gemRes.json();
    const raw = String(json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "");
    const parsed = JSON.parse(raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim());

    const validIds = new Set(memories.map((m) => m.id));
    const findings = Array.isArray(parsed?.contradictions)
      ? parsed.contradictions
          .filter(
            (c: { ids?: unknown[]; reason?: unknown }) =>
              Array.isArray(c?.ids) &&
              c.ids.length === 2 &&
              validIds.has(String(c.ids[0])) &&
              validIds.has(String(c.ids[1])) &&
              String(c.ids[0]) !== String(c.ids[1]),
          )
          .map((c: { ids: string[]; reason?: string; kind?: string }) => ({
            ids: [String(c.ids[0]), String(c.ids[1])] as [string, string],
            reason: String(c.reason ?? "Possible overlap or change").slice(0, 140),
            kind: c.kind === "duplicate" ? "duplicate" : "conflict",
          }))
      : [];

    return respond({ contradictions: findings, checked: memories.length });
  } catch (err) {
    console.error("ai-memory-audit error:", err instanceof Error ? err.message : "unknown");
    return respond({ error: "Could not audit memories" }, 500);
  }
});
