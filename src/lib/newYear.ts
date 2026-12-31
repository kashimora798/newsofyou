/**
 * New Year helpers for the Of You New Year experience.
 * Pure functions (no React) so they are unit-testable.
 */

/** Next Jan 1, 00:00 local time strictly after `now` (or today if `now` is exactly midnight). */
export function getNextNewYear(now: Date = new Date()): Date {
  const thisYears = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
  if (now.getTime() < thisYears.getTime()) return thisYears;
  // On/after Jan 1 midnight -> countdown targets *next* Jan 1,
  // except during the first minutes of Jan 1 we still want the celebration target = today.
  return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
}

/** The Jan 1 midnight that most recently passed (for celebration-window checks). */
export function lastNewYearMidnight(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
}

/**
 * True during the celebration window: Jan 1, 00:00 → 00:15 local.
 * Short and magical — after that, the page returns to "countdown to next year"
 * but keeps fireworks freely tappable.
 */
export function isCelebrationWindow(now: Date = new Date()): boolean {
  const start = lastNewYearMidnight(now);
  const diff = now.getTime() - start.getTime();
  return diff >= 0 && diff < 15 * 60 * 1000;
}

/** Should the Home banner show? Dec 20 → Jan 7 (in local time), every year. */
export function isNewYearSeason(now: Date = new Date()): boolean {
  const m = now.getMonth(); // 11 = Dec, 0 = Jan
  const d = now.getDate();
  if (m === 11 && d >= 20) return true;
  if (m === 0 && d <= 7) return true;
  return false;
}

/**
 * True once New Year has begun for the current year (Jan 1, 00:00 → Jan 31).
 * Used to auto-play the hierarchical New Year Film on first login after midnight.
 */
export function isNewYearFilmSeason(now: Date = new Date()): boolean {
  return now.getFullYear() >= 2027 && now.getMonth() === 0;
}

function filmSeenKey(userId: string, year: number): string {
  return `ofyou-ny-film-seen-v1-${userId}-${year}`;
}

export function isNewYearFilmSeen(userId: string, year: number): boolean {
  try {
    return localStorage.getItem(filmSeenKey(userId, year)) === "1";
  } catch {
    return false;
  }
}

export function markNewYearFilmSeen(userId: string, year: number): void {
  try {
    localStorage.setItem(filmSeenKey(userId, year), "1");
  } catch {
    /* storage unavailable — avoid breaking close flow */
  }
}

export interface CountdownParts {
  target: Date;
  targetYear: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  celebrating: boolean;
}

export function getCountdownParts(now: Date = new Date()): CountdownParts {
  const celebrating = isCelebrationWindow(now);
  const target = celebrating ? lastNewYearMidnight(now) : getNextNewYear(now);
  const totalMs = Math.max(0, target.getTime() - now.getTime());
  const totalSec = Math.floor(totalMs / 1000);
  return {
    target,
    targetYear: target.getFullYear(),
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
    totalMs,
    celebrating,
  };
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

/** "3d 04:12:09" style compact label for the Home banner. */
export function compactCountdown(p: CountdownParts): string {
  if (p.celebrating) return "Happy New Year! 🎆";
  if (p.days > 0) return `${p.days}d ${pad2(p.hours)}:${pad2(p.minutes)}:${pad2(p.seconds)}`;
  return `${pad2(p.hours)}:${pad2(p.minutes)}:${pad2(p.seconds)}`;
}

/* ------------------------------------------------------------------ */
/* Time-capsule letters (localStorage — instant, no migration needed)  */
/* ------------------------------------------------------------------ */

export interface CapsuleLetter {
  id: string;
  title: string;
  body: string;
  sealedAt: string; // ISO
  unlockAt: string; // ISO
  opened: boolean;
}

const CAPSULE_KEY = "ofyou-new-year-capsules-v1";

export function loadCapsules(): CapsuleLetter[] {
  try {
    const raw = localStorage.getItem(CAPSULE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCapsules(list: CapsuleLetter[]): void {
  try {
    localStorage.setItem(CAPSULE_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable — capsule simply won't persist */
  }
}

export function makeCapsule(title: string, body: string, unlockAt: Date): CapsuleLetter {
  return {
    id: `${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `c-${Date.now()}`}`,
    title: title.trim() || "For New Year ✨",
    body: body.trim(),
    sealedAt: new Date().toISOString(),
    unlockAt: unlockAt.toISOString(),
    opened: false,
  };
}

export function isUnlocked(c: CapsuleLetter, now: Date = new Date()): boolean {
  return now.getTime() >= new Date(c.unlockAt).getTime();
}

/* ------------------------------------------------------------------ */
/* Promise Jar (localStorage)                                          */
/* ------------------------------------------------------------------ */

const PROMISE_KEY = "ofyou-new-year-promises-v1";

export interface PromiseOrb {
  id: string;
  text: string;
  createdAt: string;
  color: string;
}

export const ORB_COLORS = ["#fbbf24", "#fb7185", "#a78bfa", "#38bdf8", "#34d399", "#f472b6", "#facc15"];

export function loadPromises(): PromiseOrb[] {
  try {
    const raw = localStorage.getItem(PROMISE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePromises(list: PromiseOrb[]): void {
  try {
    localStorage.setItem(PROMISE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* Wrapped personality titles — the fun, shareable bit                 */
/* ------------------------------------------------------------------ */

export interface PersonStats {
  name: string;
  count: number;
  avgLength: number;
}

export interface TitleAward {
  emoji: string;
  title: string;
  holder: string;
  detail: string;
}

/**
 * Derives playful superlative titles for both partners from real stats.
 * Pure & defensive: any missing field simply skips that award.
 */
export function deriveTitles(opts: {
  mine: PersonStats | null;
  theirs: PersonStats | null;
  nightOwlCount: number;
  totalMessages: number;
  topEmoji: string | null;
  myWins: number;
  theirWins: number;
}): TitleAward[] {
  const { mine, theirs, nightOwlCount, totalMessages, topEmoji, myWins, theirWins } = opts;
  const awards: TitleAward[] = [];

  if (mine && theirs && mine.count + theirs.count > 0) {
    const talker = mine.count >= theirs.count ? mine : theirs;
    const quiet = talker === mine ? theirs : mine;
    const pct = Math.round((talker.count / Math.max(1, mine.count + theirs.count)) * 100);
    awards.push({
      emoji: "🎤",
      title: "Chief Storyteller",
      holder: talker.name,
      detail: `sent ${pct}% of all messages`,
    });
    awards.push({
      emoji: "🥹",
      title: "Short & Sweet",
      holder: (mine.avgLength <= theirs.avgLength ? mine : theirs).name,
      detail: `says it in fewer, perfect words`,
    });
    if (mine.avgLength !== theirs.avgLength) {
      const novel = mine.avgLength > theirs.avgLength ? mine : theirs;
      awards.push({
        emoji: "📚",
        title: "Novel Writer",
        holder: novel.name,
        detail: `avg ${Math.round(novel.avgLength)} chars per message`,
      });
    }
    void quiet;
  }

  if (totalMessages > 0 && nightOwlCount > 0) {
    const pct = Math.round((nightOwlCount / totalMessages) * 100);
    const holderName =
      mine && theirs ? (mine.count >= theirs.count ? mine.name : theirs.name) : "You two";
    awards.push({
      emoji: "🦉",
      title: "Night Owl Duo",
      holder: holderName,
      detail: `${pct}% of messages after 2 AM`,
    });
  }

  if (topEmoji) {
    awards.push({ emoji: topEmoji, title: "Emoji Royalty", holder: "Together", detail: `your signature emoji` });
  }

  if (myWins + theirWins > 0) {
    if (myWins === theirWins) {
      awards.push({ emoji: "🤝", title: "Perfectly Matched", holder: "Both of you", detail: `${myWins} wins each — no rivals here` });
    } else {
      const champ = myWins > theirWins ? mine : theirs;
      const wins = Math.max(myWins, theirWins);
      awards.push({
        emoji: "🏆",
        title: "Game Champion",
        holder: champ?.name ?? "One of you",
        detail: `${wins} wins this year`,
      });
    }
  }

  return awards.slice(0, 6);
}

/** Fun human conversions used across the Wrapped cards. */
export function funConversions(totalMessages: number, longestLength: number | null) {
  const perHourAwake = totalMessages > 0 ? Math.max(1, Math.round(totalMessages / 365 / 16)) : 0;
  const novelPages = longestLength ? Math.max(1, Math.round(longestLength / 1800)) : 0;
  return { perHourAwake, novelPages };
}
