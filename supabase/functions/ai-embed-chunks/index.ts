import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://chat.myanshika.xyz",
  "https://newsofyou.vercel.app",
  "https://newsofyou-main.vercel.app",
  "https://eduflow-ptdpms.vercel.app",
  "http://localhost:8080",
  "http://localhost:5173",
]);

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "https://chat.myanshika.xyz";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const GEMINI_BATCH_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents";

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  try {
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) {
      return respond({ error: "GEMINI_API_KEY is not configured in Supabase secrets yet." }, 503);
    }

    const body = await req.json().catch(() => ({}));
    const batchSize = Math.min(Math.max(Number(body?.batchSize) || 60, 1), 100);
    const refreshRecent = Boolean(body?.refreshRecent);
    const statusOnly = Boolean(body?.statusOnly);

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
      return respond({ error: "Not authorized" }, 403);
    }

    if (refreshRecent) {
      const since = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
      await (admin.rpc as any)("build_rag_chunks", { p_since: since, p_person_a_id: null });
    }

    if (statusOnly) {
      const [{ count: total }, { count: missing }] = await Promise.all([
        (admin as any).from("rag_chunks").select("id", { count: "exact", head: true }),
        (admin as any).from("rag_chunks").select("id", { count: "exact", head: true }).is("embedding", null),
      ]);
      return respond({
        total: total ?? 0,
        embedded: Math.max(0, (total ?? 0) - (missing ?? 0)),
        remaining: missing ?? 0,
        done: (missing ?? 0) === 0,
      });
    }

    const { data: pending, error: fetchErr } = await (admin as any)
      .from("rag_chunks")
      .select("id, transcript")
      .is("embedding", null)
      .order("day", { ascending: false })
      .limit(batchSize);

    if (fetchErr) throw fetchErr;
    const rows = (pending ?? []) as Array<{ id: string; transcript: string }>;

    if (rows.length === 0) {
      return respond({ embedded: 0, remaining: 0, done: true });
    }

    // Batch-embed via Gemini gemini-embedding-001 (768 dims)
    const embedRes = await fetch(`${GEMINI_BATCH_URL}?key=${encodeURIComponent(geminiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: rows.map((r) => ({
          model: "models/gemini-embedding-001",
          content: { parts: [{ text: r.transcript.slice(0, 2200) }] },
          taskType: "RETRIEVAL_DOCUMENT",
          outputDimensionality: 768,
        })),
      }),
    });

    if (!embedRes.ok) {
      const status = embedRes.status;
      return respond(
        { error: `Gemini embedding request failed (${status}). Check API quota or key.` },
        status === 429 ? 429 : 502,
      );
    }

    const json = await embedRes.json();
    const embeddings = json?.embeddings as Array<{ values?: number[] }> | undefined;
    if (!Array.isArray(embeddings) || embeddings.length !== rows.length) {
      return respond({ error: "Unexpected embedding response length." }, 502);
    }

    let written = 0;
    await Promise.all(
      rows.map(async (row, idx) => {
        const vals = embeddings[idx]?.values;
        if (!Array.isArray(vals) || vals.length !== 768) return;
        const { error: upErr } = await (admin as any)
          .from("rag_chunks")
          .update({ embedding: `[${vals.join(",")}]`, updated_at: new Date().toISOString() })
          .eq("id", row.id);
        if (!upErr) written += 1;
      }),
    );

    const { count: remaining } = await (admin as any)
      .from("rag_chunks")
      .select("id", { count: "exact", head: true })
      .is("embedding", null);

    return respond({
      embedded: written,
      remaining: remaining ?? 0,
      done: (remaining ?? 0) === 0,
    });
  } catch (err) {
    console.error("ai-embed-chunks error:", err instanceof Error ? err.message : "unknown");
    return respond({ error: "Embedding batch failed." }, 500);
  }
});
