/**
 * Replaceable writing-suggestion provider interface (Phase 3 extension point).
 *
 * The default implementation is deliberately rules-based so the entire
 * product works without any AI dependency. An LLM-backed provider can be
 * registered behind the same interface later; the UI contract (side-by-side
 * diff, explicit accept/reject, one-click revert, facts preserved) is
 * enforced by the caller, not the provider.
 */

export interface RewriteSuggestion {
  original: string;
  suggestion: string;
  rationale: string;
  changed: boolean;
}

export interface SuggestionProvider {
  name: string;
  rewriteBullet(text: string, context: { targetRole?: string }): Promise<RewriteSuggestion>;
}

const WEAK_REWRITES: Array<[RegExp, string]> = [
  [/^responsible for\s+/i, ""],
  [/^worked on\s+/i, ""],
  [/^helped with\s+/i, ""],
  [/^involved in\s+/i, ""],
  [/^tasked with\s+/i, ""],
  [/^duties included\s+/i, ""],
];

const FILLERS = [/\bvarious\b/gi, /\bseveral\b/gi, /\bin order to\b/gi, /\bsuccessfully\b/gi];

export const rulesBasedProvider: SuggestionProvider = {
  name: "rules",
  async rewriteBullet(text) {
    let out = text.trim();
    const notes: string[] = [];

    for (const [pattern] of WEAK_REWRITES) {
      if (pattern.test(out)) {
        out = out.replace(pattern, "");
        out = out.charAt(0).toUpperCase() + out.slice(1);
        notes.push("Removed a weak opener — start with the action itself.");
        break;
      }
    }
    for (const filler of FILLERS) {
      if (filler.test(out)) {
        out = out.replace(filler, "").replace(/\s{2,}/g, " ").trim();
        notes.push("Trimmed filler words.");
      }
    }
    if (/^i\s+/i.test(out)) {
      out = out.replace(/^i\s+/i, "");
      out = out.charAt(0).toUpperCase() + out.slice(1);
      notes.push("Dropped first-person pronoun per resume convention.");
    }
    if (!/\d/.test(out)) {
      notes.push("Consider adding a truthful metric (scale, %, time or cost) — CompactCV never invents numbers for you.");
    }

    return {
      original: text,
      suggestion: out,
      rationale: notes.length ? notes.join(" ") : "No rules-based improvement found.",
      changed: out !== text.trim(),
    };
  },
};

export function getSuggestionProvider(): SuggestionProvider {
  // Extension point: switch on an env var to plug in an LLM-backed provider.
  return rulesBasedProvider;
}
