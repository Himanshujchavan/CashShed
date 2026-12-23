/**
 * Benchmark scores behind every tier placement. A model missing from a source
 * has no evidence there and is never a recommendation target for those tasks.
 * Both pages are third-party mirrors, read as stored copies on CHECKED.
 */
export const CHECKED = "2026-12-23";

type EvidenceSource = {
  name: string;
  url: string;
  /** Lowest score for each tier. Choosing these cut-offs is our judgment. */
  floors: { frontier: number; good_enough: number; budget_ok: number };
  scores: Readonly<Record<string, number>>;
};

/** Human preference. Some rows are provider-variant listings of a model. */
export const CHAT_EVIDENCE: EvidenceSource = {
  name: "LMArena text Elo (Metatext mirror)",
  url: "https://metatext.io/benchmarks/lmarena-elo",
  floors: { frontier: 1470, good_enough: 1410, budget_ok: 1350 },
  scores: {
    "gpt-6.2-sol": 1413,
    "gpt-6.1-terra": 1425,
    "gpt-6-luna": 1389,
    "claude-haiku-5-5": 1399,
    "gemini-3.1-pro-preview": 1480,
    "gemini-3.8-flash": 1499,
    // Listed as the preview release.
    "gemini-3.1-flash-lite": 1416,
    "mistral-large-4": 1414,
    "moonshotai/Kimi-K3.1-Pro": 1461,
    "zai-org/GLM-5.3": 1476,
    "zai-org/GLM-5.3-Flash": 1469,
  },
};

/** Composite reasoning, coding and agentic index: a proxy for any one task. */
export const GENERAL_EVIDENCE: EvidenceSource = {
  name: "Artificial Analysis Intelligence Index (modelgrep mirror)",
  url: "https://modelgrep.com/leaderboard",
  floors: { frontier: 50, good_enough: 35, budget_ok: 20 },
  scores: {
    "gpt-6.2-sol": 54,
    "gpt-6.1-terra": 47,
    "gpt-6-luna": 24,
    "claude-opus-5-6": 65,
    "claude-sonnet-5-6": 59,
    "claude-haiku-5-5": 34,
    "mistral-large-4": 24,
    "mistral-5-flash": 37,
    "mistral-5-nano": 33,
    "deepseek-v4.1-flash-1017": 31,
    "moonshotai/Kimi-K3.1-Pro": 43,
    "zai-org/GLM-5.3-Flash": 26,
  },
};
