import { FORM } from './schema.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATETIME_LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

function clampString(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

/**
 * Re-validates a submission against FORM from scratch. The client's copy of
 * the schema is only ever used to render the page — nothing it sends about
 * field types, required-ness, or option lists is trusted here.
 */
export function validateSubmission(rawData) {
  const errors = {};
  const data = {};

  if (rawData === null || typeof rawData !== 'object' || Array.isArray(rawData)) {
    return { valid: false, errors: { _form: 'Missing submission data.' }, data: {} };
  }

  for (const field of FORM.fields) {
    const raw = rawData[field.id];

    if (field.type === 'text' || field.type === 'email' || field.type === 'textarea') {
      const value = clampString(raw, field.maxLength || 2000);
      if (field.required && !value) {
        errors[field.id] = 'This field is required.';
      } else if (value && field.type === 'email' && !EMAIL_RE.test(value)) {
        errors[field.id] = 'Enter a valid email address.';
      }
      data[field.id] = value;
      continue;
    }

    if (field.type === 'checkbox') {
      const optionIds = new Set((field.options || []).map((o) => o.id));
      const selected = Array.isArray(raw) ? raw.filter((v) => typeof v === 'string' && optionIds.has(v)) : [];
      if (field.required && selected.length === 0) {
        errors[field.id] = 'Select at least one option.';
      }
      data[field.id] = selected;
      continue;
    }

    if (field.type === 'radio') {
      const optionIds = new Set((field.options || []).map((o) => o.id));
      const value = typeof raw === 'string' && optionIds.has(raw) ? raw : null;
      if (field.required && !value) {
        errors[field.id] = 'Select one option.';
      }
      data[field.id] = value;
      continue;
    }

    if (field.type === 'date') {
      data[field.id] = validateDateField(field, raw, errors);
      continue;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors, data };
}

function validateDateField(field, raw, errors) {
  if (field.mode === 'start-end') {
    const start = raw && typeof raw === 'object' ? raw.start : null;
    const end = raw && typeof raw === 'object' ? raw.end : null;
    const startOk = DATETIME_LOCAL_RE.test(start);
    const endOk = DATETIME_LOCAL_RE.test(end);

    if (field.required && (!startOk || !endOk)) {
      errors[field.id] = 'Provide both a start and end date/time.';
    } else if (startOk && endOk && end < start) {
      errors[field.id] = 'End must be after start.';
    }

    return { start: startOk ? start : null, end: endOk ? end : null };
  }

  if (field.mode === 'multi') {
    const maxEvents = field.maxEvents || 20;
    const maxSegments = field.maxSegments || 60;
    const events = Array.isArray(raw) ? raw.slice(0, maxEvents) : [];

    const cleanEvents = events.map((ev) => {
      const runOfShow = Array.isArray(ev && ev.runOfShow) ? ev.runOfShow.slice(0, maxSegments) : [];
      return {
        title: clampString(ev && ev.title, 200),
        dateStart: DATETIME_LOCAL_RE.test(ev && ev.dateStart) ? ev.dateStart : null,
        dateEnd: DATETIME_LOCAL_RE.test(ev && ev.dateEnd) ? ev.dateEnd : null,
        runOfShow: runOfShow.map((seg) => ({
          time: TIME_RE.test(seg && seg.time) ? seg.time : null,
          desc: clampString(seg && seg.desc, 300),
        })),
      };
    });

    if (field.required && cleanEvents.length === 0) {
      errors[field.id] = 'Add at least one event date.';
    }

    return cleanEvents;
  }

  // single
  const value = DATETIME_LOCAL_RE.test(raw) ? raw : null;
  if (field.required && !value) {
    errors[field.id] = 'Choose a date/time.';
  }
  return value;
}
