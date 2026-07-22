"use client";

import type { TextMeasurer } from "@/lib/engine/types";
import { approximateMeasurer } from "@/lib/engine/measure";

const FONT_STACKS: Record<string, string> = {
  sans: '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif',
  serif: 'Georgia, "Liberation Serif", "Times New Roman", serif',
  mixed: '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif',
};

const PX_PER_PT = 4 / 3;

/**
 * Canvas-based text measurer so layout estimates track real browser wrapping.
 * Deterministic for a given font environment; falls back to the approximate
 * table measurer when canvas is unavailable (SSR, tests).
 */
export function createCanvasMeasurer(fontFamily: string): TextMeasurer {
  if (typeof document === "undefined") return approximateMeasurer;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return approximateMeasurer;
  const stack = FONT_STACKS[fontFamily] ?? FONT_STACKS.sans!;
  const cache = new Map<string, number>();
  return (text, fontPt, bold = false) => {
    const key = `${bold ? "b" : "n"}:${fontPt}:${text}`;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    ctx.font = `${bold ? 600 : 400} ${fontPt * PX_PER_PT}px ${stack}`;
    const width = ctx.measureText(text).width / PX_PER_PT;
    cache.set(key, width);
    return width;
  };
}
