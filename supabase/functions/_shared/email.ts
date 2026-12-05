/**
 * Transactional email via Resend.
 *
 * Required secrets:
 *   RESEND_API_KEY   — from resend.com/api-keys
 *   TRAINER_EMAILS   — comma-separated recipients for the notification
 * Optional:
 *   MAIL_FROM        — defaults to "Boxclub Lustenau <anmeldung@boxclub-lustenau.at>"
 */

const RESEND_ENDPOINT = "https://api.resend.com/emails";

const FROM =
  Deno.env.get("MAIL_FROM") ??
  "Boxclub Lustenau <anmeldung@boxclub-lustenau.at>";

/** Base URL used to build the confirmation link. */
const SITE_URL =
  Deno.env.get("SITE_URL")?.replace(/\/+$/, "") ??
  "https://www.boxclub-lustenau.at";

export type Registration = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  email: string;
  phone?: string | null;
  street?: string | null;
  postal_code?: string | null;
  city?: string | null;
  guardian_name?: string | null;
  guardian_email?: string | null;
  guardian_phone?: string | null;
  training_group: string;
  experience?: string | null;
  message?: string | null;
  photo_consent: boolean;
};

const GROUP_LABELS: Record<string, string> = {
  kinder: "Kinder (6–12)",
  jugend: "Jugend (13–17)",
  erwachsene: "Erwachsene",
  fitness: "Fitnessboxen",
};

/**
 * Applicant input is interpolated into HTML, so it MUST be escaped.
 * A name like `<script>` or `Müller & Co` would otherwise break the
 * message or inject markup into the trainers' inboxes.
 */
function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function send(payload: {
  to: string[];
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<void> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) throw new Error("RESEND_API_KEY is not set");

  const res = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      reply_to: payload.replyTo,
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend ${res.status}: ${await res.text()}`);
  }
}

const shell = (title: string, body: string) => `
<!doctype html>
<html lang="de">
  <body style="margin:0;padding:24px;background:#f5f5f5;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;">
      <tr>
        <td style="background:#019f45;padding:20px 24px;">
          <span style="color:#ffffff;font-size:16px;font-weight:700;letter-spacing:0.5px;">
            BOXCLUB LUSTENAU
          </span>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <h1 style="margin:0 0 16px;font-size:20px;">${esc(title)}</h1>
          ${body}
        </td>
      </tr>
    </table>
  </body>
</html>`;

const row = (label: string, value: unknown) =>
  value
    ? `<tr>
         <td style="padding:6px 12px 6px 0;color:#737373;white-space:nowrap;vertical-align:top;">${esc(label)}</td>
         <td style="padding:6px 0;"><strong>${esc(value)}</strong></td>
       </tr>`
    : "";

export async function notifyTrainers(r: Registration): Promise<void> {
  const recipients = (Deno.env.get("TRAINER_EMAILS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (recipients.length === 0) throw new Error("TRAINER_EMAILS is not set");

  const body = `
    <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.5;">
      ${row("Name", `${r.first_name} ${r.last_name}`)}
      ${row("Geburtsdatum", r.birth_date)}
      ${row("Gruppe", GROUP_LABELS[r.training_group] ?? r.training_group)}
      ${row("Erfahrung", r.experience)}
      ${row("E-Mail", r.email)}
      ${row("Telefon", r.phone)}
      ${row("Adresse", [r.street, [r.postal_code, r.city].filter(Boolean).join(" ")].filter(Boolean).join(", "))}
      ${row("Erziehungsberechtigt", r.guardian_name)}
      ${row("Kontakt EB", [r.guardian_email, r.guardian_phone].filter(Boolean).join(" · "))}
      ${row("Fotofreigabe", r.photo_consent ? "ja" : "nein")}
    </table>
    ${
      r.message
        ? `<p style="margin:20px 0 0;padding:12px;background:#f5f5f5;border-radius:6px;font-size:14px;line-height:1.5;white-space:pre-wrap;">${esc(r.message)}</p>`
        : ""
    }
    <p style="margin:24px 0 0;font-size:12px;color:#737373;">
      Antworten auf diese E-Mail gehen direkt an ${esc(r.email)}.<br>
      Datensatz-ID: ${esc(r.id)}
    </p>`;

  await send({
    to: recipients,
    replyTo: r.email,
    subject: `Neue Anmeldung: ${r.first_name} ${r.last_name}`,
    html: shell("Neue Anmeldung", body),
  });
}

/**
 * Step 1 of double opt-in: ask the applicant to confirm.
 * Trainers are NOT notified until this link is clicked.
 */
export async function requestConfirmation(
  r: Registration,
  token: string,
): Promise<void> {
  // For minors the guardian is the right person to confirm — copy them in.
  const to = [r.email];
  if (r.guardian_email && r.guardian_email !== r.email) to.push(r.guardian_email);

  const link = `${SITE_URL}/bestaetigung?token=${encodeURIComponent(token)}`;

  const body = `
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      Hallo ${esc(r.first_name)},
    </p>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      danke für deine Anmeldung beim Boxclub Lustenau. Bitte bestätige noch
      kurz, dass diese E-Mail-Adresse wirklich dir gehört – erst dann geben
      wir deine Anmeldung an unsere Trainer weiter.
    </p>
    <p style="margin:24px 0;">
      <a href="${esc(link)}"
         style="display:inline-block;background:#019f45;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;font-size:15px;">
        Anmeldung bestätigen
      </a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#737373;">
      Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:<br>
      <span style="word-break:break-all;">${esc(link)}</span>
    </p>
    <p style="margin:24px 0 0;font-size:12px;color:#737373;">
      Der Link ist 7 Tage gültig. Du hast dich nicht angemeldet? Dann ignoriere
      diese E-Mail einfach – ohne Bestätigung passiert nichts weiter und wir
      löschen die Daten automatisch.
    </p>`;

  await send({
    to,
    subject: "Bitte bestätige deine Anmeldung beim Boxclub Lustenau",
    html: shell("Nur noch ein Klick", body),
  });
}

/** Step 3: told the applicant it worked, after they confirmed. */
export async function confirmToApplicant(r: Registration): Promise<void> {
  const to = [r.email];
  if (r.guardian_email && r.guardian_email !== r.email) to.push(r.guardian_email);

  const body = `
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      Hallo ${esc(r.first_name)},
    </p>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      deine Anmeldung ist bestätigt und bei unseren Trainern angekommen. Wir
      melden uns in den nächsten Tagen mit allen Infos zum Probetraining.
    </p>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      Gewünschte Gruppe:
      <strong>${esc(GROUP_LABELS[r.training_group] ?? r.training_group)}</strong>
    </p>`;

  await send({
    to,
    subject: "Anmeldung bestätigt – Boxclub Lustenau",
    html: shell("Anmeldung bestätigt", body),
  });
}
