import { NextResponse } from "next/server";
import { fetchScoutMarkets } from "@/lib/polymarket";

/**
 * GET /api/markets — live Polymarket markets, scored and sorted.
 * Query: ?limit=50 (default 50, max 100).
 * Server-side only; the Gamma API needs no key.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") ?? 50) || 50));
  try {
    const markets = await fetchScoutMarkets(limit);
    return NextResponse.json(
      { ok: true, count: markets.length, fetchedAt: new Date().toISOString(), markets },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error fetching markets";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
