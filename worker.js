const ALLOWED_ORIGIN = "https://kkyuvaraj.github.io";
const MODEL = "gemini-2.5-flash";

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (request.method === "GET") return json({ ok: true, service: "Indian AI Trading API", message: "Worker is online. Send a POST request from the trading app." }, 200, origin);
    if (request.method !== "POST") return json({ error: "Method not allowed. Use POST." }, 405, origin);
    if (origin && origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed." }, 403, origin);
    if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY secret is missing in this Worker." }, 500, origin);

    let body;
    try { body = await request.json(); } catch { return json({ error: "Request body must be valid JSON." }, 400, origin); }
    const { session, charts } = body || {};
    if (!session || !charts || !charts.htf || !charts.itf || !charts.ltf) return json({ error: "Session details and all three charts (htf, itf, ltf) are required." }, 400, origin);
    for (const key of ["htf", "itf", "ltf"]) {
      const c = charts[key];
      if (!c.data || !["image/png", "image/jpeg", "image/webp"].includes(c.mimeType)) return json({ error: `Invalid ${key.toUpperCase()} image. Use PNG, JPEG or WebP.` }, 400, origin);
      if (c.data.length > 10_000_000) return json({ error: `${key.toUpperCase()} image is too large. Please use a smaller screenshot.` }, 413, origin);
    }

    const prompt = `You are a cautious multi-timeframe chart analyst supporting an Indian-market trader. Analyse the three supplied chart screenshots together. Do not invent prices or levels. If text, price scale, symbol, timeframe or candles are unreadable, explicitly say so and reduce confidence. The chart roles and selected context are:
HTF (${session.timeframes?.htf || "unspecified"}): higher-timeframe trend and major zones.
ITF (${session.timeframes?.itf || "unspecified"}): structure and setup.
LTF (${session.timeframes?.ltf || "unspecified"}): entry trigger and confirmation.
Instrument: ${session.instrument || "unspecified"}; market type: ${session.marketType || "unspecified"}; trading style: ${session.style || "unspecified"}; chart basis: ${session.chartBasis || "unspecified"}; strategy mode: ${session.strategyMode || "auto"}; preferred strategy: ${session.preferredStrategy || "auto"}.

Return a clear structured review with these headings:
1. DATA QUALITY & WHAT IS VISIBLE
2. HTF CONTEXT
3. ITF STRUCTURE
4. LTF PRICE ACTION / TRIGGER
5. SUPPLY & DEMAND ZONES (identify DBR, RBD, RBR, DBD only when genuinely visible; distinguish proximal/distal only when readable; discuss freshness only if chart history supports it)
6. TIMEFRAME ALIGNMENT
7. DECISION: TRADE / WAIT / NO TRADE (choose WAIT or NO TRADE if evidence is insufficient; never force a setup)
8. TRADE PLAN (only if a defensible setup exists: direction, entry trigger, entry area, structural stop/invalidation, target areas, approximate reward:risk; otherwise say not applicable)
9. RISKS & WHAT WOULD CHANGE THE VIEW
10. FINAL CHECKS BEFORE ANY ORDER.
Do not claim certainty, provide fabricated numerical prices, or imply a guaranteed outcome. Clearly distinguish visible evidence from inference. For an option premium chart, do not confuse premium levels with underlying index/stock levels. If exact prices cannot be read, state that and request a clearer screenshot rather than guessing. This is educational analysis, not personalised financial advice.`;

    const parts = [
      { text: prompt },
      { text: "HTF chart" }, { inline_data: { mime_type: charts.htf.mimeType, data: charts.htf.data } },
      { text: "ITF chart" }, { inline_data: { mime_type: charts.itf.mimeType, data: charts.itf.data } },
      { text: "LTF chart" }, { inline_data: { mime_type: charts.ltf.mimeType, data: charts.ltf.data } }
    ];
    try {
      const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${env.GEMINI_API_KEY}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { temperature: 0.2, maxOutputTokens: 3500 } })
      });
      const result = await upstream.json();
      if (!upstream.ok) {
        const message = result?.error?.message || `Gemini request failed (${upstream.status}).`;
        return json({ error: message }, upstream.status === 429 ? 429 : 502, origin);
      }
      const analysis = (result.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("\n").trim();
      if (!analysis) return json({ error: "Gemini returned no analysis. Try clearer or smaller chart screenshots." }, 502, origin);
      return json({ analysis, model: MODEL, generatedAt: new Date().toISOString() }, 200, origin);
    } catch (error) {
      return json({ error: "Could not reach Gemini. Please try again." }, 502, origin);
    }
  }
};
