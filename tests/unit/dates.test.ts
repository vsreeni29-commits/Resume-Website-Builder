import { describe, expect, it } from "vitest";
import {
  findEmploymentGaps,
  formatDateRange,
  formatMonthDate,
  parseMonthDate,
  recencyScore,
} from "@/lib/engine/dates";

describe("parseMonthDate", () => {
  it("parses YYYY-MM", () => {
    expect(parseMonthDate("2023-06")).toEqual({ year: 2023, month: 6 });
  });
  it("parses bare years", () => {
    expect(parseMonthDate("2019")).toEqual({ year: 2019, month: null });
  });
  it("rejects invalid months and garbage", () => {
    expect(parseMonthDate("2023-13")).toBeNull();
    expect(parseMonthDate("June 2023")).toBeNull();
    expect(parseMonthDate("")).toBeNull();
  });
});

describe("formatMonthDate", () => {
  it("formats per style", () => {
    expect(formatMonthDate("2023-06", "MMM YYYY")).toBe("Jun 2023");
    expect(formatMonthDate("2023-06", "MM/YYYY")).toBe("06/2023");
    expect(formatMonthDate("2023-06", "YYYY")).toBe("2023");
  });
  it("degrades gracefully without a month", () => {
    expect(formatMonthDate("2023", "MMM YYYY")).toBe("2023");
  });
});

describe("formatDateRange", () => {
  it("renders Present for current roles", () => {
    expect(formatDateRange("2021-04", "", true, "MMM YYYY")).toBe("Apr 2021 – Present");
  });
  it("renders closed ranges", () => {
    expect(formatDateRange("2018-06", "2021-03", false, "MMM YYYY")).toBe("Jun 2018 – Mar 2021");
  });
  it("handles missing pieces", () => {
    expect(formatDateRange("", "", false, "MMM YYYY")).toBe("");
    expect(formatDateRange("2020-01", "", false, "MMM YYYY")).toBe("Jan 2020");
  });
});

describe("findEmploymentGaps", () => {
  it("finds gaps of at least the minimum length", () => {
    const gaps = findEmploymentGaps(
      [
        { id: "a", start: "2018-01", end: "2019-01", current: false },
        { id: "b", start: "2020-01", end: "2021-01", current: false },
      ],
      6,
    );
    expect(gaps).toHaveLength(1);
    expect(gaps[0]!.months).toBeGreaterThanOrEqual(6);
    expect(gaps[0]!.afterId).toBe("a");
  });
  it("ignores contiguous periods and current roles", () => {
    const gaps = findEmploymentGaps(
      [
        { id: "a", start: "2018-01", end: "2020-01", current: false },
        { id: "b", start: "2020-02", end: "", current: true },
      ],
      3,
    );
    expect(gaps).toHaveLength(0);
  });
});

describe("recencyScore", () => {
  const now = new Date(2026, 6, 1);
  it("is 1 for current roles and decays with age", () => {
    expect(recencyScore("", true, now)).toBe(1);
    const recent = recencyScore("2026-01", false, now);
    const old = recencyScore("2016-01", false, now);
    expect(recent).toBeGreaterThan(old);
    expect(old).toBe(0);
  });
});
