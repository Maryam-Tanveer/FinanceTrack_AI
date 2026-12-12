import { describe, expect, it } from 'vitest';
import {
  AUDIO_TYPES,
  IMAGE_TYPES,
  isAllowedType,
  readReceiptSentence,
  readTranscript,
  receiptInput,
} from '../../src/utils/ai-media.util';
import { bytesToBase64 } from '../../src/utils/base64.util';
import { withTimeout } from '../../src/utils/async.util';

describe('bytesToBase64', () => {
  it('matches the standard encoding, including large inputs', () => {
    expect(bytesToBase64(new TextEncoder().encode('Rs 1,500 petrol'))).toBe(btoa('Rs 1,500 petrol'));
    const big = new Uint8Array(100_000).map((_, i) => i % 256);
    expect(bytesToBase64(big)).toBe(Buffer.from(big).toString('base64'));
  });
});

describe('isAllowedType', () => {
  it('ignores codec parameters and case', () => {
    expect(isAllowedType('audio/webm;codecs=opus', AUDIO_TYPES)).toBe(true);
    expect(isAllowedType('IMAGE/JPEG', IMAGE_TYPES)).toBe(true);
    expect(isAllowedType('image/gif', IMAGE_TYPES)).toBe(false);
    expect(isAllowedType('', AUDIO_TYPES)).toBe(false);
  });
});

describe('readTranscript', () => {
  it('returns trimmed text or null', () => {
    expect(readTranscript({ text: '  kal 500 ka khana  ' })).toBe('kal 500 ka khana');
    expect(readTranscript({ text: '   ' })).toBeNull();
    expect(readTranscript(null)).toBeNull();
  });
});

describe('readReceiptSentence', () => {
  it('accepts a sentence with an amount and strips quotes', () => {
    expect(readReceiptSentence({ response: '"Spent 2350 at Imtiaz on 2026-12-10 for groceries"' })).toBe(
      'Spent 2350 at Imtiaz on 2026-12-10 for groceries',
    );
  });
  it('rejects non-receipts and answers without numbers', () => {
    expect(readReceiptSentence({ response: 'NOT_A_RECEIPT' })).toBeNull();
    expect(readReceiptSentence({ response: 'A picture of a cat' })).toBeNull();
    expect(readReceiptSentence({})).toBeNull();
  });
});

describe('receiptInput', () => {
  it('sends the image as a data URL', () => {
    const input = receiptInput('QUJD', 'image/png');
    expect(JSON.stringify(input)).toContain('data:image/png;base64,QUJD');
  });
});

describe('withTimeout', () => {
  it('resolves fast promises and rejects slow ones', async () => {
    await expect(withTimeout(Promise.resolve(1), 50)).resolves.toBe(1);
    await expect(withTimeout(new Promise(() => {}), 10)).rejects.toThrow('Timed out');
  });
});
