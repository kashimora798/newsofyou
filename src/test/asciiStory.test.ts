import { describe, it, expect } from "vitest";
import {
  buildCharPool,
  collectCorpusTexts,
  heartPoints,
  seasonalColor,
  phaseAt,
  phaseStart,
  ASCII_FILM_SECONDS,
  ASCII_PHASES,
} from "@/lib/asciiStory";
import type { WrappedData } from "@/hooks/useWrappedData";

const baseData = {
  topWords: [{ word: "love", count: 10 }],
  firstMessage: { content: "hello you", username: "A", date: "June 19, 2025" },
  mine: { name: "Asha", count: 5, avgLength: 4 },
  theirs: { name: "Ravi", count: 5, avgLength: 4 },
  topEmoji: "❤️",
  loveCount: 400,
  missCount: 80,
} as unknown as WrappedData;

describe("buildCharPool", () => {
  it("contains only characters that appear in the texts", () => {
    const pool = buildCharPool(["aab b!"]);
    expect(new Set(pool)).toEqual(new Set(["a", "b", "!"]));
  });

  it("drops whitespace and favours frequent letters", () => {
    const pool = buildCharPool(["eeeeeeee" + "z"]);
    const freq = (c: string) => pool.filter((p) => p === c).length;
    expect(freq("e")).toBeGreaterThan(freq("z"));
    expect(pool).not.toContain(" ");
  });

  it("returns empty for empty input", () => {
    expect(buildCharPool([])).toEqual([]);
    expect(buildCharPool(["", "  "])).toEqual([]);
  });
});

describe("collectCorpusTexts", () => {
  it("includes the first message, names and top words", () => {
    const texts = collectCorpusTexts(baseData, ["real chat line"]);
    expect(texts).toContain("real chat line");
    expect(texts).toContain("hello you");
    expect(texts).toContain("Asha");
    expect(texts).toContain("love");
    expect(texts).toContain("i love you");
  });
});

describe("heartPoints", () => {
  it("produces outline + inner rings inside the expected bounds", () => {
    const pts = heartPoints(3, 60);
    expect(pts.length).toBeGreaterThan(100);
    for (const p of pts) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(16.5);
      expect(p.y).toBeGreaterThan(-18);
      expect(p.y).toBeLessThanOrEqual(17.5); // bottom tip of the parametric heart
    }
    expect(pts.some((p) => p.ring === 0)).toBe(true);
    expect(pts.some((p) => p.ring === 2)).toBe(true);
  });
});

describe("seasonalColor", () => {
  it("changes canopy colour by season but keeps bark stable", () => {
    const spring = seasonalColor("spring", "canopy", 7);
    const autumn = seasonalColor("autumn", "canopy", 7);
    expect(spring).not.toBe(autumn);
    expect(seasonalColor("spring", "trunk", 7)).toBe(seasonalColor("autumn", "trunk", 7));
  });
});

describe("film timeline", () => {
  it("runs between 30 and 60 seconds, tree first, finale last", () => {
    expect(ASCII_FILM_SECONDS).toBeGreaterThanOrEqual(30);
    expect(ASCII_FILM_SECONDS).toBeLessThanOrEqual(60);
    expect(ASCII_PHASES[0].id).toBe("night");
    expect(ASCII_PHASES.at(-1)?.id).toBe("finale");
    expect(ASCII_PHASES.map((p) => p.id)).toContain("heart");
  });

  it("locates phases and starts correctly", () => {
    expect(phaseAt(0).phase.id).toBe("night");
    expect(phaseAt(9).phase.id).toBe("spring");
    expect(phaseStart(1)).toBe(ASCII_PHASES[0].duration);
    expect(phaseAt(ASCII_FILM_SECONDS + 99).phase.id).toBe("finale");
  });
});
