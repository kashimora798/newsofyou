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

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_EMBED_MODEL = "gemini-embedding-001";
const GEMINI_CHAT_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODELS = [
  "google/gemini-2.0-flash-exp:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "google/gemma-2-9b-it:free",
];

interface ChatMsg {
  role: "system" | "user" | "assistant";
  content: string;
}

interface RagRow {
  id: string;
  user_id: string;
  username: string | null;
  content: string | null;
  image_url: string | null;
  created_at: string;
  message_type: string | null;
  video: boolean | null;
  vidUrl: string | null;
  file_url: string | null;
  file_name: string | null;
  score?: number;
}

interface VectorChunk {
  id: string;
  day: string;
  first_msg_id: string;
  last_msg_id: string;
  source_ids: string[];
  transcript: string;
  similarity: number;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "you", "your", "have", "had", "was", "were",
  "are", "but", "not", "what", "when", "where", "which", "who", "whom", "how", "why", "can",
  "could", "would", "should", "did", "does", "done", "about", "from", "into", "over", "after",
  "before", "between", "our", "mine", "his", "her", "she", "him", "they", "them", "their",
  "been", "being", "some", "any", "all", "just", "very", "more", "most", "much", "many",
  "talk", "talked", "talking", "said", "say", "says", "tell", "told", "chat", "message",
  "messages", "remember", "find", "show", "me", "us", "time", "day", "night", "thing", "things",
  "kya", "kab", "kaha", "kaise", "hai", "hain", "tha", "thi", "the", "mein", "hum", "tum",
]);

const HINGLISH_SYNONYMS: Record<string, string[]> = {
  gift: ["gift", "present", "surprise", "buy", "order", "pasand", "chahiye", "want", "wish", "birthday", "perfume", "watch", "dress"],
  present: ["gift", "present", "surprise", "pasand", "chahiye", "want"],
  trip: ["trip", "travel", "goa", "plan", "vacation", "holiday", "ghoomne", "ghoom", "jaana", "flight", "train", "hotel", "beach"],
  travel: ["trip", "travel", "plan", "vacation", "ghoomne", "jaana"],
  miss: ["miss", "missing", "yaad", "alone", "hug", "meet", "milna"],
  cry: ["cry", "crying", "cried", "tears", "ro", "rona", "sad", "hurt", "sorry", "upset"],
  fight: ["fight", "argued", "angry", "gussa", "ladai", "sorry", "maaf", "upset", "hurt"],
  sorry: ["sorry", "maaf", "galti", "fight", "angry", "gussa"],
  love: ["love", "pyaar", "pyar", "ily", "forever", "yours", "heart", "special"],
  song: ["song", "music", "gaana", "spotify", "playlist", "listen", "sing", "lyrics"],
  music: ["song", "music", "gaana", "spotify", "playlist"],
  movie: ["movie", "film", "watch", "netflix", "show", "series", "theatre"],
  food: ["food", "eat", "khana", "dinner", "lunch", "breakfast", "cafe", "coffee", "pizza", "cake", "restaurant", "chai", "maggi"],
  coffee: ["coffee", "cafe", "chai", "tea", "date"],
  future: ["future", "shaadi", "marriage", "dream", "life", "together", "plan", "promise", "home"],
  promise: ["promise", "vaada", "waada", "forever", "always", "swear"],
  first: ["first", "pehle", "pehli", "start", "beginning", "met", "meet"],
  sweet: ["cute", "sweet", "special", "love", "forever", "proud", "lucky", "thank", "grateful"],
  cute: ["cute", "sweet", "adorable", "pyari", "pyara", "smile"],
  night: ["night", "raat", "sleep", "neend", "goodnight", "3am", "2am", "late"],
  birthday: ["birthday", "bday", "janamdin", "wish", "cake", "gift", "party"],
  anniversary: ["anniversary", "month", "year", "june", "19", "together"],
  newyear: ["new year", "2026", "2027", "midnight", "resolution", "celebrate"],
};

const MONTH_INDEX: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7,
  sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeForAi(raw: string, nameMap: Array<{ pattern: RegExp; token: string }>): string {
  let out = raw;
  out = out.replace(/(https?:\/\/[^\s?]+)\?[^\s)]+/gi, "$1?[redacted]");
  out = out.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]");
  out = out.replace(/\b[a-z0-9._-]{2,}@(okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi)\b/gi, "[upi]");
  out = out.replace(/(?:\+?\d[\s-]?){10,13}\d/g, "[phone]");
  out = out.replace(/\b(otp|pin|code|password|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, "$1 [code]");
  for (const { pattern, token } of nameMap) {
    out = out.replace(pattern, token);
  }
  return out;
}

function restoreNames(text: string, myName: string, partnerName: string): string {
  return text.replace(/\bPerson A\b/g, myName).replace(/\bPerson B\b/g, partnerName);
}

function localPlanQuery(question: string): {
  keywords: string[];
  afterIso: string | null;
  beforeIso: string | null;
} {
  const lower = question.toLowerCase();
  const now = new Date();
  let afterIso: string | null = null;
  let beforeIso: string | null = null;

  const yearMatch = lower.match(/\b(202[4-9])\b/);
  const explicitYear = yearMatch ? Number(yearMatch[1]) : null;
  for (const [label, mIdx] of Object.entries(MONTH_INDEX)) {
    const re = new RegExp(`\\b${label}\\b`, "i");
    if (re.test(lower)) {
      let y = explicitYear ?? now.getFullYear();
      if (!explicitYear && mIdx > now.getMonth()) y -= 1;
      afterIso = new Date(Date.UTC(y, mIdx, 1, 0, 0, 0)).toISOString();
      beforeIso = new Date(Date.UTC(y, mIdx + 1, 1, 0, 0, 0)).toISOString();
      break;
    }
  }

  if (!afterIso) {
    if (/\byesterday\b/.test(lower)) {
      const start = new Date(now);
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      afterIso = start.toISOString();
      beforeIso = end.toISOString();
    } else if (/\blast week\b/.test(lower)) {
      afterIso = new Date(now.getTime() - 14 * 86400000).toISOString();
    } else if (/\blast month\b/.test(lower)) {
      const y = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      const m = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
      afterIso = new Date(Date.UTC(y, m, 1, 0, 0, 0)).toISOString();
      beforeIso = new Date(Date.UTC(y, m + 1, 1, 0, 0, 0)).toISOString();
    } else if (/\bnew\s*year\b/.test(lower)) {
      afterIso = new Date(Date.UTC(2026, 11, 28, 0, 0, 0)).toISOString();
      beforeIso = new Date(Date.UTC(2027, 0, 4, 0, 0, 0)).toISOString();
    }
  }

  const rawTokens = lower
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !(w in MONTH_INDEX) && !/^202\d$/.test(w));

  const kw = new Set<string>();
  for (const tok of rawTokens) {
    kw.add(tok);
    if (HINGLISH_SYNONYMS[tok]) {
      for (const s of HINGLISH_SYNONYMS[tok]) kw.add(s);
    }
  }
  if (/\bnew\s*year\b/.test(lower)) {
    for (const s of HINGLISH_SYNONYMS.newyear) kw.add(s);
  }

  return { keywords: Array.from(kw).slice(0, 14), afterIso, beforeIso };
}

function parseJsonLoose<T>(text: string): T | null {
  const cleaned = text.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      return null;
    }
  }
}

async function embedQueryGemini(text: string): Promise<number[] | null> {
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiKey) return null;
  try {
    const res = await fetch(
      `${GEMINI_BASE}/${GEMINI_EMBED_MODEL}:embedContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: { parts: [{ text }] },
          taskType: "RETRIEVAL_QUERY",
          outputDimensionality: 768,
        }),
      },
    );
    if (!res.ok) return null;
    const json = await res.json();
    const values = json?.embedding?.values;
    return Array.isArray(values) && values.length === 768 ? (values as number[]) : null;
  } catch {
    return null;
  }
}

async function callLlm(messages: ChatMsg[], maxTokens = 600): Promise<string | null> {
  // 1. Prefer Gemini API directly (gemini-2.5-flash / flash-lite)
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (geminiKey) {
    const sys = messages.find((m) => m.role === "system")?.content ?? "";
    const userPrompt = messages.filter((m) => m.role !== "system").map((m) => m.content).join("\n\n");
    for (const model of GEMINI_CHAT_MODELS) {
      try {
        const res = await fetch(
          `${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: sys ? { parts: [{ text: sys }] } : undefined,
              contents: [{ role: "user", parts: [{ text: userPrompt }] }],
              generationConfig: {
                temperature: 0.2,
                maxOutputTokens: maxTokens,
                responseMimeType: "application/json",
              },
            }),
          },
        );
        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (typeof text === "string" && text.trim().length > 0) return text;
        }
      } catch {
        // try fallback model/provider
      }
    }
  }

  // 2. Fallback: Lovable gateway
  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  if (lovableKey) {
    try {
      const res = await fetch(LOVABLE_GATEWAY_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${lovableKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ messages, temperature: 0.25, max_tokens: maxTokens }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text === "string" && text.trim().length > 0) return text;
      }
    } catch {
      // fall through
    }
  }

  // 3. Fallback: OpenRouter
  const openrouterKey = Deno.env.get("OPENROUTER_API_KEY");
  if (openrouterKey) {
    for (const model of OPENROUTER_MODELS) {
      try {
        const res = await fetch(OPENROUTER_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${openrouterKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://chat.myanshika.xyz",
            "X-Title": "NewsOfYou",
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: 0.25,
            max_tokens: maxTokens,
            response_format: { type: "json_object" },
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (typeof text === "string" && text.trim().length > 0) return text;
        }
        if (res.status === 402) break;
      } catch {
        // try next model
      }
    }
  }

  return null;
}

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  try {
    const body = await req.json().catch(() => ({}));
    const rawQuestion = typeof body?.question === "string" ? body.question.trim() : "";
    if (!rawQuestion || rawQuestion.length < 2) {
      return respond({ error: "Ask a question first." }, 400);
    }
    const question = rawQuestion.slice(0, 300);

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
    const [{ data: profile }, { data: activeBan }] = await Promise.all([
      admin.from("users").select("role").eq("id", user.id).maybeSingle(),
      admin
        .from("user_bans")
        .select("banned_until")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (!profile || !["partner", "admin"].includes(profile.role)) {
      return respond({ error: "Not authorized for chat search" }, 403);
    }
    if (activeBan?.banned_until && new Date(activeBan.banned_until).getTime() > Date.now()) {
      return respond({ error: "Account restricted" }, 403);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: statuses } = await userClient.from("user_status").select("user_id, name");
    const meRow = (statuses ?? []).find((s) => s.user_id === user.id);
    const otherRow = (statuses ?? []).find((s) => s.user_id !== user.id);
    const myName = (meRow?.name?.trim() || "You").slice(0, 40);
    const partnerName = (otherRow?.name?.trim() || "Partner").slice(0, 40);

    const nameMap: Array<{ pattern: RegExp; token: string }> = [];
    for (const [n, token] of [
      [myName, "Person A"],
      [partnerName, "Person B"],
      ["Kratagya", /kratagya/i.test(myName) ? "Person A" : "Person B"],
      ["Anshika", /anshika/i.test(myName) ? "Person A" : "Person B"],
    ] as const) {
      if (n && n.length >= 3 && n !== "You" && n !== "Partner") {
        nameMap.push({ pattern: new RegExp(`\\b${escapeRegExp(n)}\\b`, "gi"), token });
      }
    }

    const safeQuestion = sanitizeForAi(question, nameMap);
    const localPlan = localPlanQuery(question);
    const todayStr = new Date().toISOString().slice(0, 10);

    // Run query embedding + query expansion in parallel for low latency!
    const [queryVec, plannerRaw] = await Promise.all([
      embedQueryGemini(safeQuestion),
      callLlm(
        [
          {
            role: "system",
            content:
              `Today is ${todayStr}. Convert a natural-language question about a private couple's English+Hinglish chat into search keywords and optional date bounds. ` +
              `Return STRICT JSON only: {"keywords":["word1","word2",...],"after":null|"YYYY-MM-DD","before":null|"YYYY-MM-DD"}. ` +
              `Provide 6-12 short lowercase keywords including common Hinglish equivalents (e.g. pyaar, yaad, gift, pasand, gussa, sorry, trip, ghoomne, coffee, birthday, raat). ` +
              `Only set after/before when the question mentions a time period.`,
          },
          { role: "user", content: safeQuestion },
        ],
        180,
      ),
    ]);

    let expandedKeywords = localPlan.keywords;
    let afterIso = localPlan.afterIso;
    let beforeIso = localPlan.beforeIso;

    if (plannerRaw) {
      const planned = parseJsonLoose<{
        keywords?: unknown[];
        after?: string | null;
        before?: string | null;
      }>(plannerRaw);
      if (planned?.keywords && Array.isArray(planned.keywords)) {
        const merged = new Set<string>(localPlan.keywords);
        for (const k of planned.keywords) {
          if (typeof k === "string" && k.trim().length >= 2 && k.trim().length <= 24) {
            merged.add(k.trim().toLowerCase());
          }
        }
        expandedKeywords = Array.from(merged).slice(0, 16);
      }
      if (!afterIso && typeof planned?.after === "string" && /^\d{4}-\d{2}-\d{2}$/.test(planned.after)) {
        afterIso = `${planned.after}T00:00:00.000Z`;
      }
      if (!beforeIso && typeof planned?.before === "string" && /^\d{4}-\d{2}-\d{2}$/.test(planned.before)) {
        beforeIso = `${planned.before}T23:59:59.999Z`;
      }
    }

    const afterDate = afterIso ? afterIso.slice(0, 10) : null;
    const beforeDate = beforeIso ? beforeIso.slice(0, 10) : null;

    // Parallel hybrid retrieval: pgvector chunks + pg_trgm keywords + ai_memories
    const [vecResp, kwResp, memResp] = await Promise.all([
      queryVec
        ? (userClient.rpc as any)("search_rag_chunks", {
            p_embedding: `[${queryVec.join(",")}]`,
            p_after: afterDate,
            p_before: beforeDate,
            p_limit: 8,
          })
        : Promise.resolve({ data: [], error: null }),
      expandedKeywords.length > 0
        ? (userClient.rpc as any)("search_chat_rag", {
            p_terms: expandedKeywords,
            p_after: afterIso,
            p_before: beforeIso,
            p_limit: 24,
          })
        : Promise.resolve({ data: [], error: null }),
      (userClient as any)
        .from("ai_memories")
        .select("fact, category, created_at")
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    const vectorChunks = (!vecResp.error && Array.isArray(vecResp.data) ? vecResp.data : []) as VectorChunk[];
    let kwRows = (!kwResp.error && Array.isArray(kwResp.data) ? kwResp.data : []) as RagRow[];

    // Hydrate top representative messages from vector-matched chunks so citations always link to real rows
    const vectorMsgIds = Array.from(
      new Set(
        vectorChunks.flatMap((c) => [c.first_msg_id, ...(c.source_ids ?? []).slice(0, 2)]),
      ),
    ).slice(0, 18);

    let vectorMsgRows: RagRow[] = [];
    if (vectorMsgIds.length > 0) {
      const { data: vRows } = await userClient
        .from("messages")
        .select('id, user_id, username, content, image_url, created_at, message_type, video, "vidUrl", file_url, file_name')
        .in("id", vectorMsgIds)
        .neq("message_type", "secret");
      if (Array.isArray(vRows)) vectorMsgRows = vRows as RagRow[];
    }

    // Merge unique source message rows for citations
    const rowMap = new Map<string, RagRow>();
    for (const r of vectorMsgRows) rowMap.set(r.id, r);
    for (const r of kwRows) if (!rowMap.has(r.id)) rowMap.set(r.id, r);

    const matchingMemories = Array.isArray(memResp.data)
      ? (memResp.data as Array<{ fact: string; category: string; created_at: string }>)
          .filter(
            (m) =>
              expandedKeywords.length === 0 ||
              expandedKeywords.some((kw) => m.fact.toLowerCase().includes(kw)),
          )
          .slice(0, 6)
      : [];

    if (vectorChunks.length === 0 && kwRows.length === 0 && matchingMemories.length === 0) {
      return respond({
        mode: "empty",
        usedVector: Boolean(queryVec),
        answer: "I couldn't find matching messages for that yet (secret messages are always excluded).",
        sources: [],
        followups: ["Sweetest late-night talks", "Times we planned a trip", "Promises we made"],
        keywordsUsed: expandedKeywords.slice(0, 8),
        privacyNote: "Secret messages excluded · PII & names scrubbed",
      });
    }

    // Build compact, scrubbed synthesis context
    const chunkContext = vectorChunks.slice(0, 6).map(
      (c) =>
        `[msg:${c.first_msg_id}] (${c.day}, match ${(c.similarity * 100).toFixed(0)}%)\n` +
        sanitizeForAi(c.transcript.slice(0, 700), nameMap),
    );

    const kwContext = kwRows.slice(0, 14).map((r) => {
      const who = r.user_id === user.id ? "Person A" : "Person B";
      const day = r.created_at ? r.created_at.slice(0, 10) : "unknown";
      const text = sanitizeForAi((r.content ?? "").replace(/\s+/g, " ").trim().slice(0, 240), nameMap);
      return `[msg:${r.id}] (${day}) ${who}: ${text}`;
    });

    const memLines = matchingMemories.map(
      (m) => `[memory:${m.category}] ${sanitizeForAi(m.fact, nameMap)}`,
    );

    const synthRaw = await callLlm(
      [
        {
          role: "system",
          content:
            "You answer questions about a private couple's chat using ONLY the provided conversation chunks, message snippets, and saved memories. " +
            "Never invent dates, quotes, or facts not present in the context. Refer to speakers as Person A and Person B. " +
            "Keep the answer warm, concise, and specific (2-5 sentences or short bullets). " +
            'Return STRICT JSON only: {"answer":"...","sources":[{"id":"exact-uuid-from-msg-prefix","why":"short 5-10 word reason"}],"followups":["short question 1","short question 2"]}. ' +
            "Choose up to 6 most relevant message UUIDs copied verbatim from [msg:<uuid>].",
        },
        {
          role: "user",
          content:
            `Question: ${safeQuestion}\n\n` +
            (memLines.length ? `Saved memories:\n${memLines.join("\n")}\n\n` : "") +
            (chunkContext.length ? `Semantic conversation matches:\n${chunkContext.join("\n---\n")}\n\n` : "") +
            (kwContext.length ? `Exact message matches:\n${kwContext.join("\n")}` : ""),
        },
      ],
      650,
    );

    const allCandidates = Array.from(rowMap.values());
    if (synthRaw) {
      const parsed = parseJsonLoose<{
        answer?: string;
        sources?: Array<{ id?: string; why?: string }>;
        followups?: string[];
      }>(synthRaw);

      if (parsed?.answer) {
        const verifiedSources: Array<RagRow & { why?: string }> = [];
        const usedIds = new Set<string>();
        for (const s of parsed.sources ?? []) {
          if (typeof s?.id === "string" && rowMap.has(s.id) && !usedIds.has(s.id)) {
            usedIds.add(s.id);
            verifiedSources.push({
              ...rowMap.get(s.id)!,
              why: typeof s.why === "string" ? restoreNames(s.why.slice(0, 90), myName, partnerName) : undefined,
            });
          }
        }
        if (verifiedSources.length === 0) {
          for (const r of allCandidates.slice(0, 6)) verifiedSources.push(r);
        }

        const followups = Array.isArray(parsed.followups)
          ? parsed.followups
              .filter((f): f is string => typeof f === "string" && f.trim().length > 3)
              .slice(0, 3)
              .map((f) => restoreNames(f.trim().slice(0, 80), myName, partnerName))
          : [];

        return respond({
          mode: "ai",
          usedVector: vectorChunks.length > 0,
          answer: restoreNames(parsed.answer.trim(), myName, partnerName),
          sources: verifiedSources,
          followups,
          keywordsUsed: expandedKeywords.slice(0, 8),
          privacyNote:
            vectorChunks.length > 0
              ? "Hybrid vector + keyword search · secrets excluded · PII scrubbed"
              : "Keyword + AI search · secrets excluded · PII scrubbed",
        });
      }
    }

    return respond({
      mode: "retrieval_only",
      usedVector: vectorChunks.length > 0,
      answer: `Found ${allCandidates.length} matching messages across your chat history. Tap any message below to read it in full or open that day in the diary.`,
      sources: allCandidates.slice(0, 12),
      followups: [],
      keywordsUsed: expandedKeywords.slice(0, 8),
      privacyNote: "Matched directly inside your database",
    });
  } catch (err) {
    console.error("ai-ask-chat error:", err instanceof Error ? err.message : "unknown");
    return respond({ error: "Couldn't search right now. Please try again." }, 500);
  }
});
