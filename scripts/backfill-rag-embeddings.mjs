/**
 * One-time / incremental CLI backfill for `public.rag_chunks` using Gemini `gemini-embedding-001`.
 * Reads ALL credentials from environment variables — NEVER hardcode API keys here.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL = "https://itjukxjshcobpibmbrzq.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY = "<your-service-role-key>"
 *   $env:GEMINI_API_KEY = "<your-gemini-api-key>"
 *   node scripts/backfill-rag-embeddings.mjs
 */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const BATCH_SIZE = Math.min(Math.max(Number(process.env.BATCH_SIZE || 80), 1), 100);

if (!SUPABASE_URL || !SERVICE_KEY || !GEMINI_KEY) {
  console.error("Missing env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY");
  process.exit(1);
}

const sbHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

async function fetchPending() {
  const url = `${SUPABASE_URL}/rest/v1/rag_chunks?select=id,transcript&embedding=is.null&order=day.desc&limit=${BATCH_SIZE}`;
  const res = await fetch(url, { headers: sbHeaders });
  if (!res.ok) throw new Error(`Supabase fetch failed: ${res.status} ${await res.text()}`);
  return await res.json();
}

async function embedBatch(rows) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key=${encodeURIComponent(GEMINI_KEY)}`;
  const res = await fetch(endpoint, {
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
  if (!res.ok) {
    throw new Error(`Gemini error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const json = await res.json();
  return json.embeddings.map((e) => e.values);
}

async function saveOne(id, vec) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rag_chunks?id=eq.${id}`, {
    method: "PATCH",
    headers: { ...sbHeaders, Prefer: "return=minimal" },
    body: JSON.stringify({ embedding: `[${vec.join(",")}]`, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) throw new Error(`Patch failed for ${id}: ${res.status}`);
}

async function main() {
  let totalDone = 0;
  while (true) {
    const rows = await fetchPending();
    if (!rows.length) {
      console.log(`All chunks indexed! Total updated this run: ${totalDone}`);
      break;
    }
    const vectors = await embedBatch(rows);
    await Promise.all(rows.map((r, i) => saveOne(r.id, vectors[i])));
    totalDone += rows.length;
    console.log(`Embedded ${totalDone} chunks...`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
