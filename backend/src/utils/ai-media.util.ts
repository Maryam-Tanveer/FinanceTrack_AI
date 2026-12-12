/**
 * Models and request shapes for reading voice notes and receipt photos with Workers AI.
 * Kept in one place so a model can be swapped without touching the services.
 * See https://developers.cloudflare.com/workers-ai/models/ for the current list.
 */

/** Speech to text. Input: base64 audio (ogg/opus, webm, mp3, m4a, wav). */
export const AI_TRANSCRIBE_MODEL = '@cf/openai/whisper-large-v3-turbo';

/** Image understanding, used to read receipts. Accepts OpenAI-style image parts as data URLs. */
export const AI_VISION_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct';

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const AUDIO_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/wav',
  'audio/aac',
];
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Whether a MIME type (possibly with parameters, e.g. "audio/webm;codecs=opus") is in the list. */
export const isAllowedType = (mimeType: string, allowed: readonly string[]): boolean =>
  allowed.includes(mimeType.split(';')[0]?.trim().toLowerCase() ?? '');

export const transcribeInput = (audioBase64: string) => ({ audio: audioBase64, task: 'transcribe' });

/** The transcript from a Whisper answer, or null when there is none. */
export const readTranscript = (raw: unknown): string | null => {
  const text = (raw as { text?: unknown } | null)?.text;
  return typeof text === 'string' && text.trim() ? text.trim() : null;
};

const RECEIPT_PROMPT = [
  'You read shop receipts and bills, often from Pakistan (amounts in PKR / Rs).',
  'Reply with ONE short plain sentence describing the purchase, in this form:',
  '"Spent <total> at <shop name> on <YYYY-MM-DD> for <what was bought, 1-4 words>".',
  'Use the grand total actually paid (after tax and discounts), digits only, no currency symbol.',
  'Leave out the date part if no date is printed. If the image is not a receipt or the total is unreadable, reply exactly: NOT_A_RECEIPT',
].join(' ');

export const receiptInput = (imageBase64: string, mimeType: string) => ({
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: RECEIPT_PROMPT },
        { type: 'image_url', image_url: { url: `data:${mimeType};base64,${imageBase64}` } },
      ],
    },
  ],
  temperature: 0.1,
  max_tokens: 120,
});

/** The receipt sentence from a chat answer, or null if the model could not read a receipt. */
export const readReceiptSentence = (raw: unknown): string | null => {
  const answer = (raw as { response?: unknown } | null)?.response;
  if (typeof answer !== 'string') return null;
  const sentence = answer.trim().replace(/^"|"$/g, '');
  if (!sentence || /NOT_A_RECEIPT/i.test(sentence) || !/\d/.test(sentence)) return null;
  return sentence.slice(0, 300);
};
