/** Minimal transactional email: one heading, short paragraphs, one button. Plain text included. */

export interface EmailSection {
  title: string;
  rows: { label: string; value: string }[];
}

export interface EmailContent {
  /** Short preview line shown by mail apps next to the subject. */
  preview: string;
  heading: string;
  paragraphs: string[];
  /** Small label/value tables after the paragraphs, e.g. a weekly summary. */
  sections?: EmailSection[];
  action?: { label: string; url: string };
  /** Small print under the button, e.g. why the email was sent. */
  footnote?: string;
}

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Email clients ignore stylesheets, so styles are inline. Neutral colors only.
const STYLES = {
  body: 'margin:0;padding:32px 16px;background:#f6f6f7;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#18181b;',
  card: 'max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;padding:32px;',
  brand: 'font-size:14px;font-weight:600;letter-spacing:-0.01em;margin:0 0 24px;',
  heading: 'font-size:20px;font-weight:600;margin:0 0 12px;',
  paragraph: 'font-size:15px;line-height:1.6;margin:0 0 16px;color:#3f3f46;',
  button:
    'display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;padding:10px 18px;border-radius:8px;',
  link: 'font-size:13px;line-height:1.5;color:#71717a;word-break:break-all;margin:16px 0 0;',
  footnote: 'font-size:13px;line-height:1.5;color:#71717a;margin:24px 0 0;',
  sectionTitle: 'font-size:13px;font-weight:600;margin:24px 0 8px;color:#18181b;',
  table: 'width:100%;border-collapse:collapse;font-size:14px;',
  cell: 'padding:6px 0;border-top:1px solid #f0f0f1;color:#3f3f46;',
  value:
    'padding:6px 0;border-top:1px solid #f0f0f1;text-align:right;font-variant-numeric:tabular-nums;color:#18181b;',
} as const;

const renderSection = ({ title, rows }: EmailSection): string =>
  `<p style="${STYLES.sectionTitle}">${escapeHtml(title)}</p>
<table role="presentation" style="${STYLES.table}">${rows
    .map(
      (row) =>
        `<tr><td style="${STYLES.cell}">${escapeHtml(row.label)}</td><td style="${STYLES.value}">${escapeHtml(row.value)}</td></tr>`,
    )
    .join('')}</table>`;

export const renderEmail = (content: EmailContent): { html: string; text: string } => {
  const paragraphs = content.paragraphs
    .map((paragraph) => `<p style="${STYLES.paragraph}">${escapeHtml(paragraph)}</p>`)
    .join('');
  const action = content.action
    ? `<p style="margin:24px 0 0;"><a href="${escapeHtml(content.action.url)}" style="${STYLES.button}">${escapeHtml(content.action.label)}</a></p>
<p style="${STYLES.link}">Or open this link: ${escapeHtml(content.action.url)}</p>`
    : '';
  const sections = (content.sections ?? []).map(renderSection).join('');
  const footnote = content.footnote
    ? `<p style="${STYLES.footnote}">${escapeHtml(content.footnote)}</p>`
    : '';

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(content.heading)}</title></head>
<body style="${STYLES.body}">
<span style="display:none;max-height:0;overflow:hidden;">${escapeHtml(content.preview)}</span>
<div style="${STYLES.card}">
<p style="${STYLES.brand}">FinTrack AI</p>
<h1 style="${STYLES.heading}">${escapeHtml(content.heading)}</h1>
${paragraphs}${sections}${action}${footnote}
</div>
</body></html>`;

  const text = [
    content.heading,
    '',
    ...content.paragraphs.flatMap((paragraph) => [paragraph, '']),
    ...(content.sections ?? []).flatMap((section) => [
      section.title,
      ...section.rows.map((row) => `${row.label}: ${row.value}`),
      '',
    ]),
    ...(content.action ? [`${content.action.label}: ${content.action.url}`, ''] : []),
    ...(content.footnote ? [content.footnote] : []),
  ]
    .join('\n')
    .trim();

  return { html, text };
};
