import { describe, it, expect } from "vitest";
import {
  getNextNewYear,
  getCountdownParts,
  isCelebrationWindow,
  isNewYearSeason,
  compactCountdown,
  deriveTitles,
} from "@/lib/newYear";

describe("newYear countdown", () => {
  it("targets Jan 1 2027 from 28 Dec 2026", () => {
    const t = getNextNewYear(new Date(2026, 11, 28, 18, 0, 0));
    expect(t.getFullYear()).toBe(2027);
    expect(t.getMonth()).toBe(0);
    expect(t.getDate()).toBe(1);
  });

  it("computes days/hours correctly", () => {
    const p = getCountdownParts(new Date(2026, 11, 30, 12, 0, 0));
    expect(p.targetYear).toBe(2027);
    expect(p.days).toBe(1);
    expect(p.hours).toBe(12);
    expect(p.celebrating).toBe(false);
  });

  it("celebrates in the first 15 minutes of Jan 1", () => {
    expect(isCelebrationWindow(new Date(2027, 0, 1, 0, 5, 0))).toBe(true);
    expect(isCelebrationWindow(new Date(2027, 0, 1, 0, 20, 0))).toBe(false);
    const p = getCountdownParts(new Date(2027, 0, 1, 0, 3, 0));
    expect(p.celebrating).toBe(true);
    expect(compactCountdown(p)).toContain("Happy New Year");
  });

  it("season window is Dec 20 - Jan 7", () => {
    expect(isNewYearSeason(new Date(2026, 11, 28))).toBe(true);
    expect(isNewYearSeason(new Date(2027, 0, 5))).toBe(true);
    expect(isNewYearSeason(new Date(2026, 5, 19))).toBe(false);
  });
});

describe("deriveTitles", () => {
  it("awards talker + novel writer from per-person stats", () => {
    const awards = deriveTitles({
      mine: { name: "Asha", count: 800, avgLength: 120 },
      theirs: { name: "Ravi", count: 200, avgLength: 20 },
      nightOwlCount: 100,
      totalMessages: 1000,
      topEmoji: "❤️",
      myWins: 5,
      theirWins: 2,
    });
    const titles = awards.map((a) => a.title);
    expect(titles).toContain("Chief Storyteller");
    expect(titles).toContain("Novel Writer");
    expect(titles).toContain("Game Champion");
    expect(awards.find((a) => a.title === "Chief Storyteller")?.holder).toBe("Asha");
  });

  it("returns empty when there is no data", () => {
    expect(
      deriveTitles({ mine: null, theirs: null, nightOwlCount: 0, totalMessages: 0, topEmoji: null, myWins: 0, theirWins: 0 })
    ).toEqual([]);
  });
});
