import type { APIRoute } from "astro";
import { build } from "../lib/build";

/**
 * Machine-readable build marker, prerendered to /version.json.
 * Lets you check what is actually deployed without opening devtools:
 *   curl -s https://www.boxclub-lustenau.at/version.json
 */
export const GET: APIRoute = () =>
  new Response(JSON.stringify(build, null, 2) + "\n", {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
