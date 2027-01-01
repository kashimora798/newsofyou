export interface DetectedIntent {
  kind: "reminder" | "event" | "bookmark";
  label: string;
  title: string;
  whenIso?: string;
  eventDate?: string;
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function nextWeekday(base: Date, targetDow: number): Date {
  const d = new Date(base);
  const diff = (targetDow - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + diff);
  return d;
}

function parseRelativeTime(lower: string, base: Date): Date | null {
  const d = new Date(base);
  let foundDate = false;

  if (/\btomorrow\b|\bkal\b/.test(lower)) {
    d.setDate(d.getDate() + 1);
    foundDate = true;
  } else if (/\btonight\b|\baaj raat\b/.test(lower)) {
    d.setHours(21, 0, 0, 0);
    foundDate = true;
  } else {
    for (let i = 0; i < WEEKDAYS.length; i++) {
      if (new RegExp(`\\b${WEEKDAYS[i]}\\b`).test(lower)) {
        const wd = nextWeekday(base, i);
        d.setFullYear(wd.getFullYear(), wd.getMonth(), wd.getDate());
        foundDate = true;
        break;
      }
    }
  }

  const timeMatch = lower.match(/\b(?:at|baje)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b|\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (timeMatch) {
    let hr = Number(timeMatch[1] ?? timeMatch[4]);
    const min = Number(timeMatch[2] ?? timeMatch[5] ?? 0);
    const meridiem = (timeMatch[3] ?? timeMatch[6] ?? "").toLowerCase();
    if (meridiem === "pm" && hr < 12) hr += 12;
    if (meridiem === "am" && hr === 12) hr = 0;
    if (!meridiem && hr >= 1 && hr <= 7) hr += 12; // "at 6" / "at 8" usually means evening
    d.setHours(hr, min, 0, 0);
    if (!foundDate && d.getTime() <= base.getTime()) {
      d.setDate(d.getDate() + 1);
    }
    return d;
  }

  if (foundDate) {
    if (!/\btonight\b|\baaj raat\b/.test(lower)) d.setHours(9, 0, 0, 0);
    return d;
  }
  return null;
}

/**
 * Instant, zero-network intent detector for chat bubbles.
 * Spots reminders, dates/plans, and "save this" lines without calling any LLM.
 */
export function detectMessageIntent(rawText: string | null | undefined, createdAt?: string | null): DetectedIntent | null {
  if (!rawText) return null;
  const text = rawText.replace(/\s+/g, " ").trim();
  if (text.length < 8 || text.length > 260) return null;

  const lower = text.toLowerCase();
  const base = createdAt ? new Date(createdAt) : new Date();
  if (Number.isNaN(base.getTime())) return null;

  // 1. Explicit reminder phrasing
  if (/\b(remind me|reminder|yaad dila|don'?t forget to|bhoolna mat)\b/.test(lower)) {
    const when = parseRelativeTime(lower, base) ?? new Date(base.getTime() + 3600 * 1000);
    const cleaned = text
      .replace(/^(please\s+)?(remind me to|remind me|don'?t forget to)\s*/i, "")
      .trim()
      .slice(0, 72);
    return {
      kind: "reminder",
      label: "Remind",
      title: cleaned || text.slice(0, 72),
      whenIso: when.toISOString(),
    };
  }

  // 2. Date / hangout / plan phrasing
  if (
    /\b(let'?s go|let'?s meet|let'?s watch|dinner on|lunch on|coffee on|date on|movie on|plan for|we should go|milte hain|chalte hain)\b/.test(lower) &&
    /\b(tomorrow|tonight|sunday|monday|tuesday|wednesday|thursday|friday|saturday|weekend|kal)\b/.test(lower)
  ) {
    const when = parseRelativeTime(lower, base) ?? nextWeekday(base, 0);
    const eventDate = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, "0")}-${String(when.getDate()).padStart(2, "0")}`;
    return {
      kind: "event",
      label: "Add event",
      title: text.slice(0, 64),
      eventDate,
    };
  }

  // 3. "Save this" recommendation phrasing
  if (/\b(save this|must try|bookmark this|let'?s try this|gift idea|this restaurant|this cafe|must visit)\b/.test(lower)) {
    return {
      kind: "bookmark",
      label: "Save",
      title: text.slice(0, 72),
    };
  }

  return null;
}
