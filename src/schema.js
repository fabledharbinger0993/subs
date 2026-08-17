/**
 * The form definition. This is the single source of truth and it lives on the
 * server: the browser fetches it from GET /api/form and never sends it back.
 * Submissions are validated against this copy, so a tampered client cannot
 * invent fields, drop `required`, or widen an option list.
 *
 * To change the form, edit this file and redeploy. Field `id`s are the column
 * keys in stored submissions — renaming one orphans existing data, so prefer
 * adding a new field over renaming an old one.
 */

export const FORM = {
  id: 'booking',
  version: 1,
  title: 'Booking & Submission',
  description: 'Fill out the details below and press submit.',
  fields: [
    {
      id: 'name',
      type: 'text',
      label: 'Full name',
      placeholder: 'Jane Doe',
      required: true,
      maxLength: 120,
    },
    {
      id: 'email',
      type: 'email',
      label: 'Email',
      placeholder: 'you@example.com',
      required: true,
      maxLength: 254,
      hint: "We'll send your confirmation here.",
    },
    {
      id: 'purpose',
      type: 'textarea',
      label: 'Purpose / Notes',
      placeholder: 'Tell us about the request',
      required: false,
      maxLength: 5000,
    },
    {
      id: 'preferences',
      type: 'checkbox',
      label: 'Preferences',
      options: [
        { id: 'load_in', label: 'Needs early load-in' },
        { id: 'av', label: 'Needs A/V support' },
      ],
    },
    {
      id: 'contact_method',
      type: 'radio',
      label: 'Preferred contact method',
      required: true,
      options: [
        { id: 'email', label: 'Email' },
        { id: 'phone', label: 'Phone' },
      ],
    },
    {
      id: 'event_dates',
      type: 'date',
      mode: 'multi',
      label: 'Event Dates',
      required: true,
      hint: 'Add each date, then break it into run-of-show segments.',
      maxEvents: 12,
      maxSegments: 40,
    },
  ],
};

/** Fields the receipt/notification templates treat specially. */
export const EMAIL_FIELD = 'email';
export const NAME_FIELD = 'name';

/** Values a `date` field's `mode` may take. */
export const DATE_MODES = ['single', 'start-end', 'multi'];

export function fieldById(id) {
  return FORM.fields.find((f) => f.id === id);
}

/**
 * The client needs labels and options but has no use for server-side limits.
 * Sent as-is today; kept as a seam so internal-only config can be added to a
 * field without leaking it to the page.
 */
export function publicForm() {
  return FORM;
}
