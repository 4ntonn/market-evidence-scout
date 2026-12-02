import { fetchScoutMarkets } from "@/lib/polymarket";
import AnalyzeButton from "./AnalyzeButton";

// Refresh the live market list at most once a minute.
export const revalidate = 60;

function fmtUsd(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return `$${n.toFixed(0)}`;
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export default async function Home() {
  let markets: Awaited<ReturnType<typeof fetchScoutMarkets>> = [];
  let error: string | null = null;
  let fetchedAt = "";
  try {
    markets = await fetchScoutMarkets(50);
    fetchedAt = new Date().toISOString();
  } catch (e) {
    error = e instanceof Error ? e.message : "Failed to load markets";
  }

  return (
    <main>
      <header>
        <h1>🔍 Market Evidence Scout</h1>
        <p>
          Live prediction markets, triaged for mispricing. We scan Polymarket odds
          and rank markets where the price looks least trustworthy — thin books,
          stale prices, extreme long-dated odds — so an evidence check (dated,
          sourced facts + a Gemini calibration) can find where the market is wrong.
        </p>
        <p className="meta">
          Data: <b>Polymarket Gamma API (live, public)</b>
          {fetchedAt && <> · fetched {new Date(fetchedAt).toLocaleTimeString("en-GB")} UTC</>}
          {" · "}Showing top {markets.length} markets by volume.
        </p>
      </header>

      <div className="notice">
        <b>Honest scope (v0, Dec 2 2026):</b> the “Scout score” is a transparent
        heuristic for triage only — it is <b>not</b> a probability. A calibrated
        probability comes from the AI analysis, which reasons only from evidence
        you supply (and says “insufficient evidence” when there is not enough).
        Live news-evidence retrieval lands next in the sprint.
      </div>

      {error && <div className="notice">Could not load live markets: {error}</div>}

      <div className="grid">
        {markets.map((m) => (
          <article className="card" key={m.id}>
            <span className="score">Scout score {m.scoutScore}/100</span>
            <h2>
              <a href={m.polymarketUrl} target="_blank" rel="noreferrer">
                {m.question}
              </a>
            </h2>
            <div className="prices">
              <span>
                Yes <span className="yes">{m.yesPrice === null ? "—" : `${(m.yesPrice * 100).toFixed(1)}%`}</span>
              </span>
              <span>
                No <span className="no">{m.noPrice === null ? "—" : `${(m.noPrice * 100).toFixed(1)}%`}</span>
              </span>
              <span className="dim">Volume {fmtUsd(m.volume)}</span>
              <span className="dim">Liquidity {fmtUsd(m.liquidity)}</span>
              <span className="dim">Ends {fmtDate(m.endDate)}</span>
            </div>
            {m.signals.length > 0 && (
              <ul className="signals">
                {m.signals.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            )}
            <AnalyzeButton question={m.question} description={m.description} yesPrice={m.yesPrice} />
          </article>
        ))}
      </div>

      <footer>
        Built Dec 2–7, 2026 for the Zyrelyx Global AI Hackathon (Devpost).
        Market data: Polymarket Gamma API. AI calibration: Google Gemini free tier
        (server-side only; key via <code>GEMINI_API_KEY</code> env var). No
        ForecastLens code is used in this repository — written fresh during the sprint.
      </footer>
    </main>
  );
}
