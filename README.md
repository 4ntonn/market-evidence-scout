# Market Evidence Scout

Finds mispriced prediction markets by comparing **live Polymarket odds**
against **dated, sourced evidence** — and shows a calibrated probability
with the reasoning and sources behind it.

Built fresh Dec 2–7, 2026 for the **Zyrelyx Global AI Hackathon**
(Devpost, $15,000 winner-take-all). No code is copied from any other
project (including ForecastLens): this repository was written from scratch
during the sprint, using only public libraries, frameworks, and APIs.

## What it does (v0, Dec 2)

1. **Live scan** — server-side fetch of the highest-volume active markets
   from the public Polymarket Gamma API (no key, no payment).
2. **Triage scoring** — a transparent, deterministic heuristic ranks which
   markets are worth an evidence check:
   - thin market (liquidity < 5% of volume) → price moves on little money
   - high attention (>$1M volume) → fresh evidence likely exists
   - long-dated extreme odds (>90% / <10% with 14+ days left)
   - wide book (Yes + No > $1.02) and stale prices (>24h without update)
   
   The score is **triage only, never a probability** — every contributing
   reason is shown on the card.
3. **AI calibration** — per-market "Analyze with AI" calls the server-side
   `/api/analyze` route, which asks Gemini (free tier) to calibrate the Yes
   probability **only from evidence supplied**, and to answer
   "insufficient evidence" rather than invent facts.

## Roadmap for the rest of the sprint (Dec 3–7)

- **Dec 3:** live evidence retrieval — fetch dated news per market
  (free news APIs / RSS) and feed it into `/api/analyze` automatically.
- **Dec 4:** calibration quality — backtest the heuristic + Gemini
  calibration on recently resolved markets; tune the score.
- **Dec 5:** polish — market detail view, filters (category, expiry),
  evidence timeline per market.
- **Dec 6:** deploy to Vercel (free), record the walkthrough video,
  write the Devpost submission.
- **Dec 7 (before 12:00 WIB):** submit on Devpost with live URL + repo + video.

## Run locally

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY for AI analysis (optional)
npm run dev                  # http://localhost:3000
```

Without `GEMINI_API_KEY` the market list and triage still work; the AI
analysis button returns a clear 503 explaining the key is missing.

Get a free Gemini key at https://aistudio.google.com (no card, no billing).
The key is read only from `process.env` on the server — it is never
hardcoded and never sent to the browser.

## Deploy (free)

Vercel Hobby (free): import this repo, set `GEMINI_API_KEY` in the
project's environment variables, deploy. No build config needed —
standard Next.js. Alternative: Firebase Hosting (static export not used;
the app needs server routes, so Vercel is the primary target).

## Tech

- Next.js 15 (App Router) + TypeScript + React 19
- Data: Polymarket Gamma API — `https://gamma-api.polymarket.com/markets`
- AI: Google Gemini `gemini-3.5-flash-lite` (free tier, server-side REST)
- No database, no auth, no payments — everything is public live data.

## Credits & disclosure (Devpost rules)

- Market data: Polymarket Gamma API (public).
- AI model: Google Gemini (free tier).
- Frameworks: Next.js, React (MIT).
- All application code, prompts, and UI in this repo were written during
  the Dec 1–7, 2026 sprint window.
