"use client";

import { useState } from "react";

interface Analysis {
  calibratedYesProb: number | null;
  confidence: "low" | "medium" | "high";
  reasoning: string;
  keyEvidence: string[];
  marketVerdict: string;
}

export default function AnalyzeButton({
  question,
  description,
  yesPrice,
}: {
  question: string;
  description: string;
  yesPrice: number | null;
}) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState<string>("");

  async function run() {
    setState("loading");
    setError("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          description,
          yesPrice,
          evidence: [],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      setResult(data.analysis as Analysis);
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
      setState("error");
    }
  }

  return (
    <div>
      <button className="analyze" onClick={run} disabled={state === "loading"}>
        {state === "loading" ? "Analyzing with Gemini..." : "Analyze with AI"}
      </button>
      {state === "error" && <div className="analysis"><span className="err">{error}</span></div>}
      {state === "done" && result && (
        <div className="analysis">
          <div>
            <b>Calibrated Yes probability: </b>
            {result.calibratedYesProb === null
              ? "insufficient evidence"
              : `${(result.calibratedYesProb * 100).toFixed(1)}% (market: ${
                  yesPrice === null ? "?" : `${(yesPrice * 100).toFixed(1)}%`
                })`}
            {" "}· confidence: {result.confidence}
          </div>
          <div><b>Verdict:</b> {result.marketVerdict}</div>
          <div>{result.reasoning}</div>
          {result.keyEvidence?.length > 0 && (
            <div>
              <b>Key evidence:</b>
              <ul>
                {result.keyEvidence.map((k, i) => <li key={i}>{k}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
