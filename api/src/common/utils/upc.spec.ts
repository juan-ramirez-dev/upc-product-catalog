import { hasValidUpcCheckDigit, isUpcFormat } from './upc';

describe('UPC rules', () => {
  it('accepts exactly 12 digits, including leading zeros', () => {
    expect(isUpcFormat('778100434956')).toBe(true);
    expect(isUpcFormat('010433218194')).toBe(true);
  });

  it.each(['10433218194', '4.24E+11', '32871O122691', ' 863794026546 ', '', '1234567890123'])(
    'rejects %p',
    (value) => {
      expect(isUpcFormat(value)).toBe(false);
    }
  );

  it('validates the UPC-A check digit', () => {
    expect(hasValidUpcCheckDigit('036000291452')).toBe(true);
    expect(hasValidUpcCheckDigit('778100434956')).toBe(true);
    // Row with Id 106 in the CSV: well formed but the last digit does not match.
    expect(hasValidUpcCheckDigit('600133890832')).toBe(false);
  });
});
