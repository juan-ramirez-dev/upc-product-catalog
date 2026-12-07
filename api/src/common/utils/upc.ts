export const UPC_PATTERN = /^\d{12}$/;

export const isUpcFormat = (value: string): boolean => UPC_PATTERN.test(value);

/**
 * UPC-A check digit: 3 × (sum of digits in odd positions) + (sum of digits in even positions)
 * over the first 11 digits; the 12th digit makes the total a multiple of 10.
 */
export const hasValidUpcCheckDigit = (upc: string): boolean => {
  if (!isUpcFormat(upc)) {
    return false;
  }
  const digits = [...upc].map(Number);
  const odd = digits.slice(0, 11).reduce((sum, d, i) => (i % 2 === 0 ? sum + d : sum), 0);
  const even = digits.slice(0, 11).reduce((sum, d, i) => (i % 2 === 1 ? sum + d : sum), 0);
  const expected = (10 - ((odd * 3 + even) % 10)) % 10;
  return expected === digits[11];
};
