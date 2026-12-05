import { createClient } from "jsr:@supabase/supabase-js@2";
import { confirmToApplicant, notifyTrainers, type Registration } from "./email.ts";

const ALLOWED = new Set([
  "https://www.boxclub-lustenau.at",
  "https://boxclub-lustenau.at",
  "http://localhost:4321"
]);

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.has(origin) ? origin : "https://www.boxclub-lustenau.at",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function ageOn(birthDate: string): number {
  const b = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

Deno.serve(async (req) => {
  // Headers depend on the caller's Origin, so build them per request.
  const headers = cors(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const b = await req.json();

    // --- validation (the browser's checks are a UX nicety, not a guarantee) ---
    const required = ["first_name", "last_name", "birth_date", "email", "training_group"];
    for (const f of required) {
      if (typeof b[f] !== "string" || !b[f].trim()) {
        return json({ error: "missing_field", field: f }, 400);
      }
    }
    if (b.privacy_accepted !== true) return json({ error: "consent_required" }, 400);

    const age = ageOn(b.birth_date);
    if (!Number.isFinite(age) || age < 5 || age > 100) {
      return json({ error: "invalid_birth_date" }, 400);
    }
    if (age < 18 && (!b.guardian_name?.trim() || !b.guardian_email?.trim())) {
      return json({ error: "guardian_required" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabase
      .from("registrations")
      .insert({
        first_name: b.first_name.trim(),
        last_name: b.last_name.trim(),
        birth_date: b.birth_date,
        email: b.email.trim().toLowerCase(),
        phone: b.phone || null,
        street: b.street || null,
        postal_code: b.postal_code || null,
        city: b.city || null,
        guardian_name: b.guardian_name || null,
        guardian_email: b.guardian_email || null,
        guardian_phone: b.guardian_phone || null,
        training_group: b.training_group,
        experience: b.experience || null,
        message: b.message || null,
        privacy_accepted: true,
        photo_consent: b.photo_consent === true,
      })
      .select()
      .single();

    if (error) {
      console.error("insert failed", error);
      return json({ error: "insert_failed" }, 400);
    }

    const registration = data as Registration;

    // The row is already saved — email is a notification, not part of the
    // transaction. allSettled so one failing send never blocks the other,
    // and neither ever turns a successful registration into an error.
    const results = await Promise.allSettled([
      notifyTrainers(registration),
      confirmToApplicant(registration),
    ]);

    for (const [i, r] of results.entries()) {
      if (r.status === "rejected") {
        console.error(i === 0 ? "trainer mail failed" : "applicant mail failed", r.reason);
      }
    }

    return json({ ok: true, id: registration.id });
  } catch (err) {
    console.error(err);
    return json({ error: "bad_request" }, 400);
  }
});