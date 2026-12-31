import { supabase } from "@/integrations/supabase/client";

export interface MonthlyPhoto {
  id: string;
  url: string;
  date: string;
  monthIdx: number; // 0..11
  monthLabel: string; // "Jan 2026"
}

export interface MonthlyNote {
  id: string;
  text: string;
  sender: string;
  date: string;
  monthIdx: number; // 0..11
  monthLabel: string;
  tag: "Heartfelt" | "Late night" | "Saved note" | "Compliment";
  score: number;
}

export interface YearMemoriesBundle {
  year: number;
  photosByMonth: MonthlyPhoto[][]; // index 0..11, up to 2–4 distinct photos per month
  notesByMonth: MonthlyNote[][];   // index 0..11, top 2 distinct sweet notes per month
  bookmarksAndCompliments: MonthlyNote[];
  allDistinctPhotos: MonthlyPhoto[]; // interleaved across different months
  allDistinctNotes: MonthlyNote[];   // interleaved across different months
  monthlyCounts: { label: string; short: string; count: number }[];
  totalMessages: number;
  avgPerDay: number;
  nightOwlCount: number;
  loveCount: number;
  lolCount: number;
  missCount: number;
  firstMessage: { content: string; username: string; date: string } | null;
  topWords: { word: string; count: number }[];
  topEmoji: string | null;
  gamesPlayed: number;
  myWins: number;
  theirWins: number;
}

export const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const LOVE_WORDS =
  /\b(love|pyaar|pyar|miss|yaad|forever|always|home|proud|lucky|sorry|thank|smile|happy|dil|jaan|safe|special|favourite|favorite|princess|hug|dream|promise|calm|peace|together|mine|yours|heart|khush|cute|adorable|sweet|best|care|life|soul|beautiful|handsome|gorgeous)\b/gi;

const JUNK_WORDS =
  /^(ok|okay|hmm+|hnn+|haa+n?|yes|no|nah|gn|gm|good\s*(night|morning)|bye|lol|haha+|kk|k+|yup|yep|accha|thik|theek|same|nice|done|coming|wait|call)$/i;

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "you", "your", "have", "not", "are", "was",
  "but", "from", "just", "like", "what", "when", "can", "will", "all", "one", "out", "too",
  "its", "it's", "she", "her", "him", "his", "our", "out", "get", "got", "how", "now", "are",
  "had", "has", "did", "was", "been", "were", "them", "they", "then", "than", "also", "very",
  "hai", "nahi", "kya", "mein", "tum", "main", "aur", "bhi", "woh", "yeh", "ko", "ki", "ka",
  "ke", "se", "ho", "hi", "na", "toh", "ab", "kar", "raha", "rahi", "tha", "thi", "mera",
  "meri", "mere", "tera", "teri", "tere", "hoga", "hogi", "kuch", "nahin", "haan", "nhi",
  "kal", "aaj", "bhai", "yaar", "koi", "sab", "fir", "phir", "par", "jab", "tab", "bas",
  "gaya", "gayi", "rha", "rhi", "hua", "hui", "tha", "thi", "the", "karo", "karen", "karna",
  "baat", "bata", "dekh", "dekho", "abhi", "yrr", "bro", "acha", "accha", "thik", "theek",
  "yeah", "okay", "dont", "don't", "cant", "can't", "will", "would", "could", "should",
  "about", "into", "more", "some", "here", "there", "that's", "going", "know", "really",
]);

export function cleanPersonName(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const lower = raw.toLowerCase();
  if (lower.includes("anshika")) return "Anshika";
  if (lower.includes("kratagya")) return "Kratagya";
  if (/\b(you|your love|unknown|baby|babe|my love|jaan|princess|shona|cutie|darling|honey|sweetheart|dear)\b/i.test(lower)) {
    return fallback;
  }
  const stripped = raw.replace(/[^\p{L}\p{N}\s'-]/gu, "").trim();
  if (!stripped) return fallback;
  const parts = stripped.split(/\s*-\s*|\s+/).filter(Boolean);
  return parts[parts.length - 1] || fallback;
}

function monthRangeIso(year: number, monthIdx: number): [string, string] {
  const start = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIdx + 1, 1, 0, 0, 0, 0));
  return [start.toISOString(), end.toISOString()];
}

function fmtDay(iso: string | null, year: number, mFallback: number): string {
  if (!iso) return `${MONTHS_SHORT[mFallback]} ${year}`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return `${MONTHS_SHORT[mFallback]} ${year}`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function scoreMessage(text: string, bonus: number): number {
  const matches = text.match(LOVE_WORDS)?.length ?? 0;
  const sweetLen = text.length >= 34 && text.length <= 180 ? 4.5 : text.length >= 20 ? 2 : 0;
  const punct = /[.!?…❤️💕🥹✨🌙]/.test(text) ? 1.5 : 0;
  return bonus + matches * 3.8 + sweetLen + punct;
}

/** Round-robin interleave so consecutive items come from DIFFERENT months. */
function interleaveByMonth<T>(buckets: T[][], maxTotal: number): T[] {
  const out: T[] = [];
  let round = 0;
  while (out.length < maxTotal) {
    let added = false;
    for (let m = 0; m < 12; m++) {
      const item = buckets[m]?.[round];
      if (item !== undefined) {
        out.push(item);
        added = true;
        if (out.length >= maxTotal) break;
      }
    }
    if (!added) break;
    round++;
  }
  return out;
}

const sessionCache = new Map<string, Promise<YearMemoriesBundle>>();

/**
 * Fetches 1–2 sweet memories AND 1–2 real pictures from EVERY month of `year`
 * in parallel, plus exact per-month message counts, games, bookmarks & compliments.
 * Cached per session so opening Walk → Trailer is instantaneous.
 */
export function fetchYearMemories(
  year: number,
  userId: string,
  fallbackMine = "Kratagya",
  fallbackTheirs = "Anshika",
): Promise<YearMemoriesBundle> {
  const key = `${userId}:${year}`;
  const cached = sessionCache.get(key);
  if (cached) return cached;

  const task = (async (): Promise<YearMemoriesBundle> => {
    const startYearIso = `${year}-01-01T00:00:00.000Z`;
    const endYearIso = `${year + 1}-01-01T00:00:00.000Z`;

    const photosByMonth: MonthlyPhoto[][] = Array.from({ length: 12 }, () => []);
    const notesByMonth: MonthlyNote[][] = Array.from({ length: 12 }, () => []);
    const monthlyCountsNum = new Array<number>(12).fill(0);
    const wordFreq = new Map<string, number>();
    const emojiFreq = new Map<string, number>();
    const seenUrls = new Set<string>();
    const seenTexts = new Set<string>();

    let nightOwlCount = 0;
    let loveCount = 0;
    let lolCount = 0;
    let missCount = 0;
    let firstMessage: YearMemoriesBundle["firstMessage"] = null;

    const emojiRegex = /[\p{Extended_Pictographic}]/gu;

    const monthJobs = Array.from({ length: 12 }, async (_, m) => {
      const [mStart, mEnd] = monthRangeIso(year, m);
      const [countRes, photoRes, textRes] = await Promise.allSettled([
        (supabase as any)
          .from("messages")
          .select("id", { count: "exact", head: true })
          .gte("created_at", mStart)
          .lt("created_at", mEnd),
        (supabase as any)
          .from("messages")
          .select("id, image_url, created_at")
          .not("image_url", "is", null)
          .neq("image_url", "")
          .gte("created_at", mStart)
          .lt("created_at", mEnd)
          .order("created_at", { ascending: true })
          .limit(12),
        (supabase as any)
          .from("messages")
          .select("id, user_id, username, content, created_at")
          .not("content", "is", null)
          .neq("content", "")
          .gte("created_at", mStart)
          .lt("created_at", mEnd)
          .order("created_at", { ascending: true })
          .limit(220),
      ]);

      if (countRes.status === "fulfilled" && typeof countRes.value?.count === "number") {
        monthlyCountsNum[m] = countRes.value.count;
      }

      if (photoRes.status === "fulfilled" && Array.isArray(photoRes.value?.data)) {
        const rows = photoRes.value.data as any[];
        // Spread picks evenly across the month (e.g. early + late in month)
        const picks: any[] = [];
        if (rows.length <= 4) picks.push(...rows);
        else {
          for (let i = 0; i < 4; i++) {
            picks.push(rows[Math.floor((i * (rows.length - 1)) / 3)]);
          }
        }
        for (const r of picks) {
          if (typeof r.image_url !== "string") continue;
          const url = r.image_url.trim();
          const norm = url.split("?")[0];
          if (!url || seenUrls.has(norm)) continue;
          seenUrls.add(norm);
          photosByMonth[m].push({
            id: r.id ? String(r.id) : `m${m}-${photosByMonth[m].length}`,
            url,
            date: fmtDay(r.created_at, year, m),
            monthIdx: m,
            monthLabel: `${MONTHS_SHORT[m]} ${year}`,
          });
        }
      }

      if (textRes.status === "fulfilled" && Array.isArray(textRes.value?.data)) {
        const rows = textRes.value.data as any[];
        const candidates: MonthlyNote[] = [];

        for (const r of rows) {
          const text = typeof r.content === "string" ? r.content.replace(/\s+/g, " ").trim() : "";
          if (!text) continue;
          const dt = r.created_at ? new Date(r.created_at) : null;
          const validDt = dt && !Number.isNaN(dt.getTime()) ? dt : null;
          const sender = r.user_id === userId ? fallbackMine : cleanPersonName(r.username, fallbackTheirs);

          if (!firstMessage && m === 0 && text.length >= 2) {
            firstMessage = { content: text.slice(0, 140), username: sender, date: fmtDay(r.created_at, year, m) };
          } else if (!firstMessage && text.length >= 2 && monthlyCountsNum.slice(0, m).every((c) => c === 0)) {
            firstMessage = { content: text.slice(0, 140), username: sender, date: fmtDay(r.created_at, year, m) };
          }

          if (validDt) {
            const hr = validDt.getHours();
            if (hr >= 2 && hr < 4) nightOwlCount++;
          }

          const lower = text.toLowerCase();
          if (/\blove\b|\bi love u\b|\bily\b|\bpyaar\b|\bpyar\b/.test(lower)) loveCount++;
          if (/\blol\b|\bhaha+\b|\blmao\b|😂|🤣/.test(lower)) lolCount++;
          if (/\bmiss\b|\byaad\b/.test(lower)) missCount++;

          const words = lower.match(/[a-z]{3,16}/g);
          if (words) {
            for (const w of words) {
              if (!STOP_WORDS.has(w)) {
                wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
              }
            }
          }
          const ems = text.match(emojiRegex);
          if (ems) {
            for (const e of ems) emojiFreq.set(e, (emojiFreq.get(e) ?? 0) + 1);
          }

          if (text.length < 18 || text.length > 260) continue;
          if (/https?:\/\//i.test(text) || JUNK_WORDS.test(text)) continue;
          const norm = lower.slice(0, 46);
          if (seenTexts.has(norm)) continue;
          const hr = validDt ? validDt.getHours() : 12;
          const isLate = hr >= 22 || hr < 5;
          candidates.push({
            id: r.id ? String(r.id) : `n${m}-${candidates.length}`,
            text,
            sender,
            date: fmtDay(r.created_at, year, m),
            monthIdx: m,
            monthLabel: `${MONTHS_SHORT[m]} ${year}`,
            tag: isLate ? "Late night" : "Heartfelt",
            score: scoreMessage(text, isLate ? 2.2 : 0),
          });
        }

        candidates.sort((a, b) => b.score - a.score);
        for (const c of candidates) {
          if (notesByMonth[m].length >= 2) break;
          const norm = c.text.toLowerCase().slice(0, 46);
          if (seenTexts.has(norm)) continue;
          seenTexts.add(norm);
          notesByMonth[m].push(c);
        }
      }
    });

    const bookmarksAndCompliments: MonthlyNote[] = [];
    let gamesPlayed = 0;
    let myWins = 0;
    let theirWins = 0;

    await Promise.allSettled([
      ...monthJobs,
      (async () => {
        const { data } = await supabase
          .from("bookmarks")
          .select("id, note, created_at")
          .order("created_at", { ascending: false })
          .limit(18);
        if (Array.isArray(data)) {
          data.forEach((b: any) => {
            const text = typeof b.note === "string" ? b.note.replace(/\s+/g, " ").trim() : "";
            if (text.length < 12) return;
            const norm = text.toLowerCase().slice(0, 46);
            if (seenTexts.has(norm)) return;
            seenTexts.add(norm);
            const dt = b.created_at ? new Date(b.created_at) : null;
            const mi = dt && !Number.isNaN(dt.getTime()) ? dt.getMonth() : 11;
            bookmarksAndCompliments.push({
              id: `bm-${b.id}`,
              text,
              sender: fallbackMine,
              date: fmtDay(b.created_at, year, mi),
              monthIdx: mi,
              monthLabel: `${MONTHS_SHORT[mi]} ${year}`,
              tag: "Saved note",
              score: scoreMessage(text, 10),
            });
          });
        }
      })(),
      (async () => {
        const { data } = await supabase
          .from("compliments")
          .select("id, content, created_at")
          .order("created_at", { ascending: false })
          .limit(18);
        if (Array.isArray(data)) {
          data.forEach((c: any) => {
            const text = typeof c.content === "string" ? c.content.replace(/\s+/g, " ").trim() : "";
            if (text.length < 12) return;
            const norm = text.toLowerCase().slice(0, 46);
            if (seenTexts.has(norm)) return;
            seenTexts.add(norm);
            const dt = c.created_at ? new Date(c.created_at) : null;
            const mi = dt && !Number.isNaN(dt.getTime()) ? dt.getMonth() : 11;
            bookmarksAndCompliments.push({
              id: `cp-${c.id}`,
              text,
              sender: fallbackMine,
              date: fmtDay(c.created_at, year, mi),
              monthIdx: mi,
              monthLabel: `${MONTHS_SHORT[mi]} ${year}`,
              tag: "Compliment",
              score: scoreMessage(text, 9),
            });
          });
        }
      })(),
      (async () => {
        const { data } = await supabase
          .from("game_sessions")
          .select("winner_id, status, created_at")
          .eq("status", "completed")
          .gte("created_at", startYearIso)
          .lt("created_at", endYearIso);
        if (Array.isArray(data)) {
          for (const g of data as any[]) {
            gamesPlayed++;
            if (g.winner_id === userId) myWins++;
            else if (g.winner_id) theirWins++;
          }
        }
      })(),
    ]);

    const totalFromCounts = monthlyCountsNum.reduce((a, b) => a + b, 0);
    const dayOfYear = Math.max(
      1,
      Math.min(
        365,
        Math.ceil(
          (Math.min(Date.now(), new Date(`${year}-12-31T23:59:59Z`).getTime()) - new Date(startYearIso).getTime()) /
            86400000,
        ),
      ),
    );

    const topWords = [...wordFreq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 32)
      .map(([word, count]) => ({ word, count }));

    const topEmoji = [...emojiFreq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    // Interleave across DIFFERENT months so every room and trailer gets all 12 months!
    const allDistinctPhotos = interleaveByMonth(photosByMonth, 36);
    const monthlyNotesInterleaved = interleaveByMonth(notesByMonth, 24);
    const allDistinctNotes = [
      ...monthlyNotesInterleaved,
      ...bookmarksAndCompliments.filter((b) => !monthlyNotesInterleaved.some((n) => n.id === b.id)),
    ];

    return {
      year,
      photosByMonth,
      notesByMonth,
      bookmarksAndCompliments,
      allDistinctPhotos,
      allDistinctNotes,
      monthlyCounts: MONTHS_FULL.map((label, i) => ({
        label,
        short: MONTHS_SHORT[i],
        count: monthlyCountsNum[i],
      })),
      totalMessages: totalFromCounts,
      avgPerDay: Math.round(totalFromCounts / dayOfYear),
      nightOwlCount,
      loveCount,
      lolCount,
      missCount,
      firstMessage,
      topWords,
      topEmoji,
      gamesPlayed,
      myWins,
      theirWins,
    };
  })();

  sessionCache.set(key, task);
  task.catch(() => sessionCache.delete(key));
  return task;
}
