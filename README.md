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

- [ ] Cloudflare Turnstile — site key in the form, `TURNSTILE_SECRET` via
      `supabase secrets set`, verify the token in the function before inserting
- [ ] Honeypot field — hidden input, return a fake success when it is filled
- [ ] Rate limit per email/IP per day
- [ ] Double opt-in — only notify trainers after the applicant confirms by email
      (also protects Resend sender reputation against bounces)
- [ ] Remove the temporary `detail: error.message` from the function's error
      response before going live