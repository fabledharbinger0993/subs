import { FORM, EMAIL_FIELD, NAME_FIELD, publicForm } from './schema.js';
import { validateSubmission } from './validate.js';
import { buildReceiptEmail, buildNotificationEmail } from './email.js';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' };
const RATE_LIMIT_WINDOW_SECONDS = 60;
const RATE_LIMIT_MAX_SUBMISSIONS = 5;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/form' && request.method === 'GET') {
      return json({ ...publicForm(), turnstileSiteKey: env.TURNSTILE_SITE_KEY || null });
    }

    if (url.pathname === '/api/submit' && request.method === 'POST') {
      return handleSubmit(request, env, ctx);
    }

    return env.ASSETS.fetch(request);
  },
};

async function handleSubmit(request, env, ctx) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, error: 'Invalid JSON body.' }, 400);
  }
  if (!payload || typeof payload !== 'object') {
    return json({ ok: false, error: 'Invalid submission.' }, 400);
  }

  // Honeypot: a hidden field real visitors never see or fill in.
  if (typeof payload.website === 'string' && payload.website.trim() !== '') {
    return json({ ok: true, id: crypto.randomUUID() });
  }

  const withinLimit = await checkRateLimit(env, ip);
  if (!withinLimit) {
    return json({ ok: false, error: 'Too many submissions from this network. Try again in a minute.' }, 429);
  }

  if (env.TURNSTILE_SECRET) {
    const passed = await verifyTurnstile(payload.turnstileToken, ip, env.TURNSTILE_SECRET);
    if (!passed) {
      return json({ ok: false, error: 'Verification failed. Please retry.' }, 403);
    }
  }

  const { valid, errors, data } = validateSubmission(payload.data);
  if (!valid) {
    return json({ ok: false, errors }, 422);
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO submissions (id, form_id, form_version, data, name, email, created_at, ip)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, FORM.id, FORM.version, JSON.stringify(data), data[NAME_FIELD] || null, data[EMAIL_FIELD] || null, now, ip)
    .run();

  ctx.waitUntil(sendEmails(env, data));

  return json({ ok: true, id });
}

async function checkRateLimit(env, ip) {
  if (ip === 'unknown') return true;
  const since = new Date(Date.now() - RATE_LIMIT_WINDOW_SECONDS * 1000).toISOString();
  const row = await env.DB.prepare('SELECT COUNT(*) AS count FROM submissions WHERE ip = ? AND created_at > ?')
    .bind(ip, since)
    .first();
  return (row?.count ?? 0) < RATE_LIMIT_MAX_SUBMISSIONS;
}

async function verifyTurnstile(token, ip, secret) {
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return false;
  try {
    const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) return false;
    const result = await resp.json();
    return result.success === true;
  } catch {
    return false;
  }
}

async function sendEmails(env, data) {
  const from = env.FROM_ADDRESS;
  if (!from) return;

  if (env.NOTIFY) {
    try {
      const msg = buildNotificationEmail(data, FORM.title);
      await env.NOTIFY.send({ from, ...msg });
    } catch (err) {
      console.error('notification email failed', err);
    }
  }

  const to = data[EMAIL_FIELD];
  if (env.EMAIL && to) {
    try {
      const msg = buildReceiptEmail(data, FORM.title);
      await env.EMAIL.send({ to, from, ...msg });
    } catch (err) {
      console.error('receipt email failed', err);
    }
  }
}
