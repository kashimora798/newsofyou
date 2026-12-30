/**
 * ASCII Love Story engine (pure helpers).
 *
 * Inspired by FORM//FLUX (Sxnjiq): "every character you see is a real
 * character of the code that draws it." Here, every glyph is a real
 * character from the couple's own 2026 texts — the words type themselves
 * into a tree, grow through the seasons, bloom into a heart and finally
 * assemble the New Year message.
 */
import type { WrappedData } from "@/hooks/useWrappedData";

/** Small deterministic PRNG so scenes look identical on every replay. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a weighted character pool from raw message texts.
 * Frequent letters appear more often (like the language itself), rare
 * punctuation still shows up — capped so 'e' doesn't take over the sky.
 * Whitespace/control characters are dropped (they're invisible anyway).
 */
export function buildCharPool(texts: string[]): string[] {
  const freq = new Map<string, number>();
  for (const text of texts) {
    if (!text) continue;
    for (const ch of text) {
      if (ch <= " ") continue; // space & control chars
      if (ch === "\uFFFD") continue;
      freq.set(ch, (freq.get(ch) ?? 0) + 1);
    }
  }
  const pool: string[] = [];
  for (const [ch, count] of freq) {
    const weight = Math.max(1, Math.min(22, Math.round(Math.sqrt(count) * 2)));
    for (let i = 0; i < weight; i++) pool.push(ch);
  }
  return pool;
}

/**
 * Collects the corpus texts that feed the film: the year's top words,
 * signature phrases, both names and the opening message — plus any real
 * message bodies fetched from the chat.
 */
export function collectCorpusTexts(data: WrappedData, extraTexts: string[] = []): string[] {
  const texts: string[] = [...extraTexts];
  if (data.firstMessage?.content) texts.push(data.firstMessage.content);
  if (data.mine?.name) texts.push(data.mine.name);
  if (data.theirs?.name) texts.push(data.theirs.name);
  for (const w of data.topWords) texts.push(w.word);
  if (data.topEmoji) texts.push(data.topEmoji);
  // Signature phrases of the year, weighted by how often they were said.
  const phrase = (s: string, times: number) => {
    const n = Math.max(0, Math.min(30, times));
    for (let i = 0; i < n; i++) texts.push(s);
  };
  phrase("i love you", Math.round(data.loveCount / 40));
  phrase("miss you", Math.round(data.missCount / 40));
  phrase("good morning", 12);
  phrase("good night", 12);
  return texts;
}

/** Fallback corpus for demo/shared preview links (before sign-in). */
export const DEMO_ASCII_TEXTS: string[] = [
  "i love you more every single day",
  "good morning beautiful, did you sleep well",
  "good night, dream of us",
  "i miss you so much right now",
  "you are my favourite hello and my hardest goodbye",
  "forever sounds too short with you",
  "hahaha you always know how to make me smile",
  "let's watch the moon together tonight",
  "home is wherever you are",
  "one more year with you please",
];

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

export interface ShapePoint {
  x: number; // normalized -1..1-ish (shape space)
  y: number;
  order: number; // 0..1 — growth / assembly order
  ring?: number; // 0 = outline, higher = deeper inside
  seedSparkle?: boolean; // a few outline points shine gold
}

/**
 * Parametric heart outline + inner rings. y is flipped so +y is DOWN
 * in screen space. Returns points in roughly [-16,16] × [-17,13] space.
 */
export function heartPoints(rings = 5, perRing = 150): ShapePoint[] {
  const pts: ShapePoint[] = [];
  for (let r = 0; r < rings; r++) {
    const scale = 1 - r * 0.16;
    const n = Math.max(24, Math.round(perRing * scale));
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push({ x: x * scale, y: y * scale, order: r === 0 ? i / n : 0.3 + (r / rings) * 0.7, ring: r, seedSparkle: r === 0 && i % 17 === 0 });
    }
  }
  return pts;
}

/* ------------------------------------------------------------------ */
/* Seasons & palettes                                                  */
/* ------------------------------------------------------------------ */

export type Season = "night" | "spring" | "summer" | "autumn" | "winter";
export type PointRole = "trunk" | "branch" | "canopy" | "fruit" | "ground" | "glow";

const CANOPY: Record<Season, string[]> = {
  night: ["#86efac", "#4ade80", "#bbf7d0", "#22c55e"],
  spring: ["#f9a8d4", "#f472b6", "#fbcfe8", "#fda4af", "#f9f29b"],
  summer: ["#4ade80", "#22c55e", "#a3e635", "#34d399", "#86efac"],
  autumn: ["#fb923c", "#f97316", "#ef4444", "#facc15", "#ea580c"],
  winter: ["#e2e8f0", "#cbd5e1", "#f8fafc", "#7dd3fc"],
};

const TRUNK = ["#b45309", "#92400e", "#78350f", "#a16207"];
const FRUIT = ["#fbbf24", "#f59e0b", "#fde68a"];

/** Deterministic seasonal colour for a tree point. */
export function seasonalColor(season: Season, role: PointRole, seed: number): string {
  const rand = mulberry32(seed * 7919 + 13);
  const pick = (arr: string[]) => arr[Math.floor(rand() * arr.length) % arr.length];
  switch (role) {
    case "canopy": return pick(CANOPY[season]);
    case "fruit": return season === "winter" ? pick(CANOPY.winter) : pick(FRUIT);
    case "ground": return season === "winter" ? "#e2e8f0" : season === "autumn" ? "#92400e" : "#166534";
    case "glow": return "#fcd34d";
    default: return pick(TRUNK); // trunk & branch keep their bark in every season
  }
}

/* ------------------------------------------------------------------ */
/* The 54-second film timeline                                         */
/* ------------------------------------------------------------------ */

export interface AsciiPhase {
  id: string;
  label: string;
  caption: string;
  season: Season;
  duration: number; // seconds
}

/** Morph phases after the tree has grown (growth happens in "night"). */
export const ASCII_PHASES: AsciiPhase[] = [
  { id: "night", label: "I Found You", caption: "In all that noise… I found you. 💞", season: "night", duration: 8 },
  { id: "spring", label: "Flowers Grew", caption: "Flowers grew instead — and breathed 🌸", season: "spring", duration: 8 },
  { id: "summer", label: "Summer of Words", caption: "Summer filled it with all your words…", season: "summer", duration: 8 },
  { id: "autumn", label: "Golden Autumn", caption: "Autumn turned every word to gold 🍂", season: "autumn", duration: 8 },
  { id: "winter", label: "Winter", caption: "Winter couldn't freeze it ❄️", season: "winter", duration: 6 },
  { id: "heart", label: "Flower Heart", caption: "A heart of flowers, beating for you 💗", season: "night", duration: 8 },
  { id: "finale", label: "Happy New Year", caption: "", season: "night", duration: 8 },
];

export const ASCII_FILM_SECONDS = ASCII_PHASES.reduce((s, p) => s + p.duration, 0);

export function phaseAt(seconds: number): { phase: AsciiPhase; index: number; into: number } {
  let acc = 0;
  for (let i = 0; i < ASCII_PHASES.length; i++) {
    const p = ASCII_PHASES[i];
    if (seconds < acc + p.duration) return { phase: p, index: i, into: seconds - acc };
    acc += p.duration;
  }
  const last = ASCII_PHASES[ASCII_PHASES.length - 1];
  return { phase: last, index: ASCII_PHASES.length - 1, into: last.duration };
}

export function phaseStart(index: number): number {
  return ASCII_PHASES.slice(0, Math.max(0, index)).reduce((s, p) => s + p.duration, 0);
}
