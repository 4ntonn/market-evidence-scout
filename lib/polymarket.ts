/**
 * Polymarket Gamma API client + deterministic v0 triage scoring.
 *
 * All data comes live from the public Gamma API (no key, no payment):
 *   https://gamma-api.polymarket.com/markets
 *
 * The v0 score is a transparent heuristic for TRIAGE ONLY — it ranks which
 * markets are worth an evidence check. It is NOT a calibrated probability
 * and must never be presented as one. Calibrated probabilities come from
 * /api/analyze, which reasons over dated, sourced evidence with Gemini.
 */

export interface GammaMarket {
  id: string;
  question: string;
  slug: string;
  description: string;
  outcomes: string; // JSON string, e.g. '["Yes","No"]'
  outcomePrices: string; // JSON string, e.g. '["0.42","0.58"]'
  volume: string;
  liquidity: string;
  endDate: string;
  startDate: string;
  updatedAt: string;
  active: boolean;
  closed: boolean;
  image?: string;
  icon?: string;
}

export interface ScoutMarket {
  id: string;
  question: string;
  slug: string;
  description: string;
  yesPrice: number | null;
  noPrice: number | null;
  volume: number;
  liquidity: number;
  endDate: string;
  updatedAt: string;
  polymarketUrl: string;
  image?: string;
  /** 0-100 heuristic triage score (higher = more worth an evidence check). */
  scoutScore: number;
  /** Plain-language reasons behind the score. */
  signals: string[];
}

const GAMMA_BASE = "https://gamma-api.polymarket.com";

function toNum(v: string | number | undefined): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
}

function parsePrices(m: GammaMarket): { yes: number | null; no: number | null } {
  try {
    const outcomes: string[] = JSON.parse(m.outcomes ?? "[]");
    const prices: string[] = JSON.parse(m.outcomePrices ?? "[]");
    const yesIdx = outcomes.findIndex((o) => o.toLowerCase() === "yes");
    const noIdx = outcomes.findIndex((o) => o.toLowerCase() === "no");
    const yes = yesIdx >= 0 ? toNum(prices[yesIdx]) : null;
    const no = noIdx >= 0 ? toNum(prices[noIdx]) : null;
    return { yes, no };
  } catch {
    return { yes: null, no: null };
  }
}

/**
 * Deterministic triage scoring. Every contributing factor is listed in
 * `signals` so the UI can show exactly why a market ranked where it did.
 */
export function scoreMarket(m: GammaMarket): { score: number; signals: string[] } {
  const { yes, no } = parsePrices(m);
  const volume = toNum(m.volume);
  const liquidity = toNum(m.liquidity);
  const end = m.endDate ? new Date(m.endDate).getTime() : NaN;
  const updated = m.updatedAt ? new Date(m.updatedAt).getTime() : NaN;
  const now = Date.now();
  const daysToExpiry = Number.isFinite(end) ? (end - now) / 86_400_000 : NaN;
  const hoursSinceUpdate = Number.isFinite(updated) ? (now - updated) / 3_600_000 : NaN;

  let score = 0;
  const signals: string[] = [];

  // Thin market: little liquidity behind the price -> price is less reliable.
  if (liquidity > 0 && volume > 0 && liquidity < volume * 0.05) {
    score += 30;
    signals.push("Thin market — liquidity is under 5% of volume, so the price moves on little money.");
  }
  // High attention: lots of trading means the question matters and evidence exists.
  if (volume >= 1_000_000) {
    score += 20;
    signals.push("High attention — over $1M traded, so fresh evidence is likely to exist.");
  }
  // Long-dated extreme odds: the most room for new evidence to move the price.
  if (yes !== null && Number.isFinite(daysToExpiry) && daysToExpiry > 14 && (yes >= 0.9 || yes <= 0.1)) {
    score += 20;
    signals.push(
      `Extreme odds (${(yes * 100).toFixed(0)}% Yes) with ${Math.round(daysToExpiry)} days left — long runway for evidence to matter.`,
    );
  }
  // Wide vig: Yes + No far above $1 means an inefficient book.
  if (yes !== null && no !== null && yes + no > 1.02) {
    score += 15;
    signals.push(`Wide book — Yes + No = $${(yes + no).toFixed(2)}, above the usual ~$1.00.`);
  }
  // Stale price: not updated in 24h, the market may lag the news.
  if (Number.isFinite(hoursSinceUpdate) && hoursSinceUpdate > 24) {
    score += 15;
    signals.push(`Stale — price not updated for ${Math.round(hoursSinceUpdate)}h, it may lag recent news.`);
  }

  return { score: Math.min(100, score), signals };
}

export function toScoutMarket(m: GammaMarket): ScoutMarket {
  const { yes, no } = parsePrices(m);
  const { score, signals } = scoreMarket(m);
  return {
    id: m.id,
    question: m.question,
    slug: m.slug,
    description: m.description ?? "",
    yesPrice: yes,
    noPrice: no,
    volume: toNum(m.volume),
    liquidity: toNum(m.liquidity),
    endDate: m.endDate,
    updatedAt: m.updatedAt,
    polymarketUrl: `https://polymarket.com/event/${m.slug}`,
    image: m.image || m.icon,
    scoutScore: score,
    signals,
  };
}

/** Fetch the highest-volume live markets from Gamma, scored and sorted. */
export async function fetchScoutMarkets(limit = 50): Promise<ScoutMarket[]> {
  const url =
    `${GAMMA_BASE}/markets?limit=${limit}&active=true&closed=false` +
    `&order=volume&ascending=false`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    // Revalidate server-side every 60s; the page adds its own revalidate too.
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    throw new Error(`Gamma API returned HTTP ${res.status}`);
  }
  const raw: GammaMarket[] = await res.json();
  return raw
    .filter((m) => m.active && !m.closed)
    .map(toScoutMarket)
    .sort((a, b) => b.scoutScore - a.scoutScore || b.volume - a.volume);
}
