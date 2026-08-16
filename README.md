Cloudflare Worker + Popup Form

This repository contains a modular popup submission form (popup-form.html) and a Cloudflare Worker (worker/index.mjs) that:

- Validates and stores form submissions into a D1 database (D1_SUBMISSIONS)
- Sends admin and customer emails via EmailJS (server-side)
- Creates Stripe Checkout sessions for payment when requested

Files added
- popup-form.html — self-contained front-end popup with a live form-builder
- worker/index.mjs — Cloudflare Worker handling /api/submit and /api/create-checkout
- migrations/init.sql — D1 table creation migration
- wrangler.toml — basic Wrangler configuration (fill in account_id and D1 database_id)

Important: This commit DOES NOT include any secrets or API keys. Configure these in your Cloudflare Worker environment or via wrangler secrets.

Required secrets / environment variables
- STRIPE_SECRET_KEY = your Stripe secret API key
- EMAILJS_SERVICE_ID = EmailJS service id
- EMAILJS_TEMPLATE_ID_ADMIN = EmailJS template id for admin notification
- EMAILJS_TEMPLATE_ID_RECEIPT = EmailJS template id for customer receipt (optional)
- EMAILJS_USER_ID = EmailJS user id / public key
- ADMIN_EMAIL = email to receive admin notifications
- FROM_EMAIL = optional from address

Bindings
- D1 database binding: D1_SUBMISSIONS (create a D1 database in your Cloudflare dashboard and add the binding)

Deployment steps (summary)
1) Install Wrangler v3 (https://developers.cloudflare.com/workers/wrangler/)
2) Create a Cloudflare Pages site or plan to host popup-form.html on your site (guthrieent.com). The popup is designed to POST to /api/submit relative to the origin.
3) Create a D1 database in your Cloudflare account, and note the database_id.
4) Update wrangler.toml: set account_id and the d1 database_id.
5) Run migration to create the submissions table (wrangler d1 execute migrations/init.sql or use the dashboard)
6) Publish the Worker with: wrangler publish
7) Set secrets:
   wrangler secret put STRIPE_SECRET_KEY
   wrangler secret put EMAILJS_SERVICE_ID
   wrangler secret put EMAILJS_TEMPLATE_ID_ADMIN
   wrangler secret put EMAILJS_TEMPLATE_ID_RECEIPT
   wrangler secret put EMAILJS_USER_ID
   wrangler secret put ADMIN_EMAIL
   wrangler secret put FROM_EMAIL

Notes & Next steps
- The Worker calls EmailJS's REST API server-side. Create templates in EmailJS that accept template parameters (to_email, submission_id, submission_data).
- Stripe Checkout: the worker returns a URL for redirect. Ensure your success_url and cancel_url are appropriate for your site.
- Security: do not commit secrets. Use Cloudflare secrets or environment variables.
- Webhooks: If you accept payments, set up a Stripe webhook endpoint to update payment_status in the D1 submissions table.

If you want, I can:
- Open a pull request with these changes
- Add a sample EmailJS template JSON and a sample Stripe webhook handler
- Help configure the D1 database and run the migration
