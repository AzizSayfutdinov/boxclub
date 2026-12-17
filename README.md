# Intro
The box team needs a webpage to finalize its registration

# Requirements 
- Impressum on the webpage with contacts 
- Webpage with URL pointing to `www.boxclub-lustenau.at`
- Registration form on the website for new members or visits or trial sessions

# Nice to have
- Visually pleasing
- Easy updates via form (login for members or trainers to send updates)

# Run and local dev
Start the project with the following command from the root: 
```bash
npm run dev
```
# TODOs
- [ ] Fill in the correct URL to the Datenschutzerklärung  
- [x] Create email for boxclub
- [x] Purchase domain under boxclub email + other settings

## Spam protection for the registration endpoint
The `/functions/v1/register` endpoint is public by design — the project ref is
visible in the JS bundle, and CORS only restricts browsers, not `curl`. Reading
the DB is not possible (RLS default-deny), but anyone can POST fake
registrations. Harden before announcing the form:

Deliberately **no captcha** — Turnstile was evaluated and removed to avoid
another third party receiving visitor data. Network-level flooding is already
absorbed upstream (Supabase sits behind Cloudflare, GitHub Pages behind Fastly);
what is left for us is application-level abuse.

- [x] Honeypot field — off-screen `website` input; the function returns a fake
      success and writes nothing when it is filled
- [x] Server-side validation — the browser's checks are a UX nicety; the
      function re-validates every field, since the endpoint is public
- [x] Double opt-in — `register` only stores the row (`status = 'pending'`) and
      emails a confirmation link. Trainers are notified by the separate
      `confirm` function once that link is clicked. Tokens are UUIDs, valid 7 days.
- [ ] Purge unconfirmed rows older than 30 days (stated in the Datenschutz)

## Supabase keep-alive
Free-tier projects pause after ~7 days without API activity, which would make
the registration form fail silently. `.github/workflows/keepalive.yml` pings the
REST API and the register function every Monday and Thursday.

Requires the repo secret **`SUPABASE_PUBLISHABLE_KEY`** — the `sb_publishable_…`
key from Settings → API Keys (Settings → Secrets and variables → Actions).

Note: this project uses Supabase's **new** key system. `sb_publishable_…`
replaces the legacy `anon` key, `sb_secret_…` replaces `service_role`. The
legacy keys are retired in early 2027; the Edge Functions still read the
injected `SUPABASE_SERVICE_ROLE_KEY`, which will need migrating before then.

Note: GitHub disables scheduled workflows on repos with **60 days of no commit
activity**. It emails first. If the schedule ever stops, re-enable it in the
Actions tab.
- [ ] Rate limit per hashed IP / email per day, pruned after 24h
- [ ] Kill switch — a settings row the function reads, to disable the endpoint
- [ ] Timing check — reject submissions under ~3s after page load