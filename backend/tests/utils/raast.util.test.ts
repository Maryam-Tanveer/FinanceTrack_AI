import { describe, expect, it } from 'vitest';
import { isRaastId, normalizeRaastId } from '../../src/utils/raast.util';

describe('raast id', () => {
  it('normalizes mobile numbers and IBANs', () => {
    expect(normalizeRaastId('0300 123-4567')).toBe('03001234567');
    expect(normalizeRaastId('+923001234567')).toBe('03001234567');
    expect(normalizeRaastId('923001234567')).toBe('03001234567');
    expect(normalizeRaastId('pk36scbl0000001123456702')).toBe('PK36SCBL0000001123456702');
  });

  it('accepts only mobile numbers and PK IBANs', () => {
    expect(isRaastId('03001234567')).toBe(true);
    expect(isRaastId('PK36SCBL0000001123456702')).toBe(true);
    expect(isRaastId('0300123456')).toBe(false);
    expect(isRaastId('GB29NWBK60161331926819')).toBe(false);
    expect(isRaastId('hello')).toBe(false);
  });
});
