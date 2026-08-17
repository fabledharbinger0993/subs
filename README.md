# Booking form — self-hosted on Cloudflare Workers

Replaces a third-party form-builder + email service with a single Cloudflare
Worker: it serves the page, validates and stores submissions in D1, and sends
confirmation/notification emails — no external SaaS in the loop.

## How it's put together

- **`src/schema.js`** — the form definition (fields, labels, required-ness,
  options). This is the only source of truth. Edit this file to change the
  form; redeploy to apply it.
- **`public/index.html`** — the page. It fetches the schema from `GET
  /api/form` and renders the form from it. It never sends the schema back —
  only the answers.
- **`src/validate.js`** — re-validates every submission against
  `schema.js` on the server, from scratch. The client's copy of the schema
  is for rendering only and is never trusted.
- **`src/index.js`** — the Worker: routes `/api/form` and `/api/submit`,
  everything else falls through to the static file in `public/`.
- **D1** (`submissions` database) — every valid submission is stored here.
  This is the durable record; email is best-effort on top of it; if it
  fails, the submission is not lost.
- **Cloudflare Email Service** — sends the customer's confirmation and the
  admin notification. No Mailgun/SendGrid/EmailJS/etc. account needed.

## One-time setup

### 1. Install dependencies and log in

```sh
npm install
npx wrangler login
```

### 2. Point the config at your D1 database

`wrangler.jsonc` already references the `submissions` D1 database
(`1610e571-b1cf-4220-8755-e45ab9fccf54`) in this Cloudflare account. If
you're deploying to a different account, create your own and swap the
`database_id`:

```sh
npx wrangler d1 create submissions
```

Then apply the table:

```sh
npm run db:init          # remote (production) database
npm run db:init:local    # local dev database, used by `wrangler dev`
```

### 3. Set up outbound email

Cloudflare's Email Service has two tiers, and which one you need depends on
who the receipt goes to:

- **Admin notification only** (free, works immediately): verify one
  destination address —
  Dashboard → Compute → Email Service → Email Routing → Destination
  Addresses → add your own address, click the verification link it emails
  you. Put that address in `wrangler.jsonc` under the `NOTIFY` binding's
  `destination_address`.

- **Customer receipts, sent to whatever address they typed in** (requires
  onboarding a domain, and the Workers Paid plan): Dashboard → Compute →
  Email Service → Email Sending → Onboard Domain → pick a domain in this
  Cloudflare account. Cloudflare adds SPF/DKIM/DMARC records automatically
  (few minutes to propagate). Then set `FROM_ADDRESS` in `wrangler.jsonc` to
  an address on that domain, e.g. `no-reply@yourdomain.com`.

If you skip the second step, submissions still work and still get stored —
`env.EMAIL.send()` just fails silently (logged, not fatal) and no receipt
goes out. The admin notification still fires as long as step one is done.

### 4. (Optional) Turnstile spam protection

The form already has a honeypot field and a per-IP rate limit (5
submissions/minute, enforced by querying D1 — no extra service needed) for
baseline spam resistance. If you want a real challenge on top of that:

1. Dashboard → Turnstile → create a widget for your domain, get a site key
   and secret key.
2. `npx wrangler secret put TURNSTILE_SECRET` (paste the secret key).
3. Add `"TURNSTILE_SITE_KEY": "..."` to the `vars` block in
   `wrangler.jsonc` (site keys are public, safe to commit).

The widget only renders on the page if a site key is configured — nothing
to change in the frontend.

### 5. Deploy

```sh
npm run deploy
```

## Local development

```sh
npm run dev
```

Serves the form at `http://localhost:8787` against your local D1 emulation
and logs outbound emails to the terminal instead of sending them (see
`.wrangler/` — gitignored).

## Changing the form

Edit `src/schema.js`. Field `id`s double as the column keys inside the
`data` JSON blob stored per submission — renaming an existing `id` orphans
old data under the old key, so prefer adding a new field over renaming one
that's already collecting responses.

## Reading submissions

```sh
npx wrangler d1 execute submissions --remote \
  --command "SELECT id, name, email, created_at FROM submissions ORDER BY created_at DESC LIMIT 20;"
```

Each row's `data` column is the full validated JSON payload for that
submission (all fields, including checkbox/radio selections and the
event-dates/run-of-show structure).
