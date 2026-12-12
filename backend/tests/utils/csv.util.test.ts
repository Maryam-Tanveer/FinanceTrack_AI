import { describe, expect, it } from 'vitest';
import { csvCell, toCsv, toDecimalAmount } from '../../src/utils/csv.util';

describe('csv', () => {
  it('quotes cells that need it', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(12)).toBe('12');
  });

  it('defuses spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('+92300')).toBe("'+92300");
    expect(csvCell('@sum')).toBe("'@sum");
    expect(csvCell('-5')).toBe("'-5");
  });

  it('writes a BOM and CRLF rows', () => {
    expect(
      toCsv([
        ['a', 'b'],
        ['1', '2'],
      ]),
    ).toBe('﻿a,b\r\n1,2\r\n');
  });

  it('writes amounts as plain decimals', () => {
    expect(toDecimalAmount(125050)).toBe('1250.50');
    expect(toDecimalAmount(5)).toBe('0.05');
    expect(toDecimalAmount(-100)).toBe('-1.00');
  });
});
