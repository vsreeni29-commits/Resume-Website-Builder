/** Date helpers for "YYYY" / "YYYY-MM" strings used across the profile. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type DateStyle = "MMM YYYY" | "MM/YYYY" | "YYYY";

export function parseMonthDate(value: string): { year: number; month: number | null } | null {
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = m[2] ? Number(m[2]) : null;
  if (month !== null && (month < 1 || month > 12)) return null;
  return { year, month };
}

export function formatMonthDate(value: string, style: DateStyle): string {
  const parsed = parseMonthDate(value);
  if (!parsed) return "";
  if (parsed.month === null || style === "YYYY") return String(parsed.year);
  if (style === "MM/YYYY") return `${String(parsed.month).padStart(2, "0")}/${parsed.year}`;
  return `${MONTHS[parsed.month - 1]} ${parsed.year}`;
}

export function formatDateRange(
  start: string,
  end: string,
  current: boolean,
  style: DateStyle,
): string {
  const from = formatMonthDate(start, style);
  const to = current ? "Present" : formatMonthDate(end, style);
  if (!from && !to) return "";
  if (from && !to) return from;
  if (!from && to) return to;
  return `${from} – ${to}`;
}

/** Months since epoch for gap arithmetic; missing month counts as January/December. */
export function toComparableMonths(value: string, roundUp = false): number | null {
  const parsed = parseMonthDate(value);
  if (!parsed) return null;
  const month = parsed.month ?? (roundUp ? 12 : 1);
  return parsed.year * 12 + (month - 1);
}

export interface DatedPeriod {
  id: string;
  start: string;
  end: string;
  current: boolean;
}

export interface EmploymentGap {
  afterId: string;
  beforeId: string;
  months: number;
}

/** Finds gaps longer than `minMonths` between consecutive dated periods. */
export function findEmploymentGaps(periods: DatedPeriod[], minMonths = 3): EmploymentGap[] {
  const dated = periods
    .map((p) => ({
      id: p.id,
      start: toComparableMonths(p.start),
      end: p.current ? currentMonths() : toComparableMonths(p.end, true),
    }))
    .filter((p): p is { id: string; start: number; end: number } => p.start !== null && p.end !== null)
    .sort((a, b) => a.start - b.start);

  const gaps: EmploymentGap[] = [];
  for (let i = 1; i < dated.length; i++) {
    const prev = dated[i - 1]!;
    const next = dated[i]!;
    const gap = next.start - prev.end - 1;
    if (gap >= minMonths) gaps.push({ afterId: prev.id, beforeId: next.id, months: gap });
  }
  return gaps;
}

function currentMonths(): number {
  const now = new Date();
  return now.getFullYear() * 12 + now.getMonth();
}

/** Recency score 0–1: 1 for ongoing/this year, decaying ~10 years back. */
export function recencyScore(end: string, current: boolean, now = new Date()): number {
  if (current) return 1;
  const months = toComparableMonths(end, true);
  if (months === null) return 0.5;
  const nowMonths = now.getFullYear() * 12 + now.getMonth();
  const age = Math.max(0, nowMonths - months);
  return Math.max(0, 1 - age / 120);
}
