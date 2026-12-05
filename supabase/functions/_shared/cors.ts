const ALLOWED = new Set([
  "https://www.boxclub-lustenau.at",
  "https://boxclub-lustenau.at",
  "http://localhost:4321",
]);

const FALLBACK = "https://www.boxclub-lustenau.at";

/** Per-request CORS headers — the allowed origin depends on who is calling. */
export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.has(origin) ? origin : FALLBACK,
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

/** JSON responder bound to one request's CORS headers. */
export function jsonResponder(req: Request) {
  const headers = cors(req);
  return {
    headers,
    json: (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { ...headers, "Content-Type": "application/json" },
      }),
  };
}
