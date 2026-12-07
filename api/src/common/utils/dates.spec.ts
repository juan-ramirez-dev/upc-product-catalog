import { parseIsoUtc, toIsoUtc } from './dates';

describe('ISO 8601 UTC dates', () => {
  it('parses and formats YYYY-MM-DDTHH:mm:ssZ without changing it', () => {
    const date = parseIsoUtc('2026-01-15T14:30:00Z');
    expect(date).not.toBeNull();
    expect(toIsoUtc(date!)).toBe('2026-01-15T14:30:00Z');
  });

  it('rejects impossible dates instead of rolling them over', () => {
    expect(parseIsoUtc('2026-02-30T10:00:00Z')).toBeNull();
  });

  it.each(['15/03/2026 10:00', '2026-01-15', '2026-01-15T14:30:00', '2026-01-15T14:30:00.000Z'])(
    'rejects other formats: %p',
    (value) => {
      expect(parseIsoUtc(value)).toBeNull();
    }
  );
});
