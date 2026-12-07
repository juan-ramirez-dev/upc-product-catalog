const ISO_UTC_SECONDS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/**
 * Parses `YYYY-MM-DDTHH:mm:ssZ` strictly. Returns null for any other format and for impossible
 * dates such as 2026-02-30 (JavaScript would silently roll it over to March 2).
 */
export const parseIsoUtc = (value: string): Date | null => {
  if (!ISO_UTC_SECONDS.test(value)) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || toIsoUtc(date) !== value) {
    return null;
  }
  return date;
};

/** Formats as `YYYY-MM-DDTHH:mm:ssZ`, the format the API receives and returns. */
export const toIsoUtc = (date: Date): string => date.toISOString().replace(/\.\d{3}Z$/, 'Z');
