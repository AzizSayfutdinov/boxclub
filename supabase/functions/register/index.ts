import { createClient } from "jsr:@supabase/supabase-js@2";
import { jsonResponder } from "../_shared/cors.ts";
import { requestConfirmation, type Registration } from "../_shared/email.ts";

function ageOn(birthDate: string): number {
  const b = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

Deno.serve(async (req) => {
  const { headers, json } = jsonResponder(req);

  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const b = await req.json();

    // --- honeypot ---
    // `website` is hidden from humans. Anything in it is a bot, so report
    // success and write nothing — a visible rejection just teaches the bot
    // to try again without the field.
    if (typeof b.website === "string" && b.website.trim() !== "") {
      console.warn("honeypot triggered");
      return json({ ok: true, id: null });
    }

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

    // 122 bits of entropy — not guessable, and single-purpose.
    const token = crypto.randomUUID();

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
        status: "pending",
        confirmation_token: token,
      })
      .select()
      .single();

    if (error) {
      console.error("insert failed", error);
      return json({ error: "insert_failed" }, 400);
    }

    const registration = data as Registration;

    // Double opt-in: trainers are NOT told yet. Only the applicant hears from
    // us, and only to prove the address is theirs.
    let mail: "fulfilled" | "rejected" = "fulfilled";
    try {
      await requestConfirmation(registration, token);
    } catch (err) {
      console.error("confirmation mail failed", err);
      mail = "rejected";
    }

    return json({ ok: true, id: registration.id, mail });
  } catch (err) {
    console.error(err);
    return json({ error: "bad_request" }, 400);
  }
});
