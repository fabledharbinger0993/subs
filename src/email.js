function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);
}

function formatValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) {
    if (value.length === 0) return '—';
    return value
      .map((v) => (typeof v === 'object' ? JSON.stringify(v) : String(v)))
      .join(', ');
  }
  if (typeof value === 'object') {
    if ('start' in value || 'end' in value) return `${value.start || '—'} → ${value.end || '—'}`;
    return JSON.stringify(value);
  }
  return String(value);
}

export function buildReceiptEmail(data, formTitle) {
  const name = data.name || 'there';
  const subject = `We received your submission — ${formTitle}`;
  const text = [
    `Hi ${name},`,
    '',
    `Thanks for your submission to "${formTitle}". We received it and will follow up soon.`,
    '',
    "This is an automated confirmation — please don't reply to this address.",
  ].join('\n');
  const html = `
    <p>Hi ${escapeHtml(name)},</p>
    <p>Thanks for your submission to <strong>${escapeHtml(formTitle)}</strong>. We received it and will follow up soon.</p>
    <p style="color:#6b7280;font-size:12px">This is an automated confirmation — please don't reply to this address.</p>
  `.trim();
  return { subject, text, html };
}

export function buildNotificationEmail(data, formTitle) {
  const subject = `New submission — ${formTitle}`;
  const entries = Object.entries(data);

  const rows = entries
    .map(
      ([key, value]) =>
        `<tr><td style="padding:4px 8px;font-weight:600;vertical-align:top">${escapeHtml(key)}</td><td style="padding:4px 8px">${escapeHtml(formatValue(value))}</td></tr>`
    )
    .join('');

  const html = `<h2>New submission — ${escapeHtml(formTitle)}</h2><table>${rows}</table>`;
  const text = [`New submission — ${formTitle}`, '', ...entries.map(([k, v]) => `${k}: ${formatValue(v)}`)].join('\n');

  return { subject, text, html };
}
