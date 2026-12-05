import { createClient } from "jsr:@supabase/supabase-js@2";
import { jsonResponder } from "../_shared/cors.ts";
import {
  confirmToApplicant,
  notifyTrainers,
  type Registration,
} from "../_shared/email.ts";

/** How long a confirmation link stays valid. */
const TOKEN_TTL_DAYS = 7;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const { headers, json } = jsonResponder(req);

  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const { token } = await req.json();

    // Shape-check before touching the database.
    if (typeof token !== "string" || !UUID_RE.test(token)) {
      return json({ error: "invalid_token" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabase
      .from("registrations")
      .select()
      .eq("confirmation_token", token)
      .maybeSingle();

    if (error) {
      console.error("lookup failed", error);
      return json({ error: "lookup_failed" }, 500);
    }
    if (!data) return json({ error: "invalid_token" }, 404);

    const registration = data as Registration & {
      confirmed_at: string | null;
      created_at: string;
    };

    // Already done — report it as a distinct state so a second click on the
    // link reads as "you're all set", not as an error.
    if (registration.confirmed_at) {
      return json({ ok: true, already: true });
    }

    const ageMs = Date.now() - new Date(registration.created_at).getTime();
    if (ageMs > TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000) {
      return json({ error: "expired" }, 410);
    }

    const { error: updateError } = await supabase
      .from("registrations")
      .update({ status: "new", confirmed_at: new Date().toISOString() })
      .eq("id", registration.id);

    if (updateError) {
      console.error("confirm update failed", updateError);
      return json({ error: "update_failed" }, 500);
    }

    // Only now do the trainers hear about it.
    const results = await Promise.allSettled([
      notifyTrainers(registration),
      confirmToApplicant(registration),
    ]);

    for (const [i, r] of results.entries()) {
      if (r.status === "rejected") {
        console.error(i === 0 ? "trainer mail failed" : "applicant mail failed", r.reason);
      }
    }

    return json({
      ok: true,
      already: false,
      mail: { trainers: results[0].status, applicant: results[1].status },
    });
  } catch (err) {
    console.error(err);
    return json({ error: "bad_request" }, 400);
  }
});
