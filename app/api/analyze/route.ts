import { NextResponse } from "next/server";

/**
 * POST /api/analyze — calibrate a market's Yes probability from dated,
 * sourced evidence, using Gemini (free tier, server-side only).
 *
 * Body: {
 *   question: string,
 *   description?: string,
 *   yesPrice?: number,        // current market Yes price, 0..1
 *   evidence?: { title: string; url: string; date: string; snippet: string }[]
 * }
 *
 * The model is instructed to reason ONLY from the evidence supplied and the
 * market's own resolution criteria, and to answer "insufficient evidence"
 * rather than invent facts. No API key is ever sent to the browser; the key
 * comes from process.env.GEMINI_API_KEY (set it in .env.local / Vercel).
 * Without a key the route answers 503 — it never fabricates an analysis.
 */

const GEMINI_MODEL = "gemini-3.5-flash-lite";

interface EvidenceItem {
  title: string;
  url: string;
  date: string;
  snippet: string;
}

interface AnalyzeBody {
  question?: string;
  description?: string;
  yesPrice?: number;
  evidence?: EvidenceItem[];
}

function buildPrompt(body: AnalyzeBody): string {
  const evidence = (body.evidence ?? [])
    .map(
      (e, i) =>
        `[${i + 1}] ${e.title} (${e.date}) — ${e.url}\n${e.snippet}`,
    )
    .join("\n\n") || "(no external evidence supplied yet)";

  return [
    "You are a forecasting analyst. Calibrate the probability that the following prediction-market question resolves YES.",
    "",
    `Question: ${body.question ?? "(missing)"}`,
    `Market description / resolution criteria: ${body.description ?? "(none)"}`,
    `Current market Yes price: ${
      typeof body.yesPrice === "number" ? body.yesPrice.toFixed(3) : "unknown"
    }`,
    "",
    "Dated, sourced evidence (use ONLY this — never invent facts, dates, or sources):",
    evidence,
    "",
    "Rules:",
    "- If the evidence does not support a judgement, say so: calibratedYesProb must be null and confidence 'low'.",
    "- Ground every claim in a numbered evidence item; quote its date.",
    "- Compare your calibrated probability with the market price and state the direction and size of any disagreement.",
    "- Reply with JSON ONLY, exactly this shape:",
    '{"calibratedYesProb": number|null, "confidence": "low"|"medium"|"high", "reasoning": "string", "keyEvidence": ["string", "..."], "marketVerdict": "string"}',
  ].join("\n");
}

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "GEMINI_API_KEY is not configured on the server. AI analysis is unavailable; the market list and heuristic triage still work.",
      },
      { status: 503 },
    );
  }

  let body: AnalyzeBody;
  try {
    body = (await req.json()) as AnalyzeBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body.question) {
    return NextResponse.json({ ok: false, error: "Field 'question' is required." }, { status: 400 });
  }

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt(body) }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
    });
    if (!res.ok) {
      const detail = await res.text();
      return NextResponse.json(
        { ok: false, error: `Gemini API returned HTTP ${res.status}: ${detail.slice(0, 300)}` },
        { status: 502 },
      );
    }
    const data = await res.json();
    const text: string | undefined =
      data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return NextResponse.json({ ok: false, error: "Gemini returned no content." }, { status: 502 });
    }
    let analysis: unknown;
    try {
      analysis = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { ok: false, error: "Gemini returned non-JSON output.", raw: text.slice(0, 500) },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true, model: GEMINI_MODEL, analysis });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error calling Gemini";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
