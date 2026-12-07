import { describe, expect, it } from 'vitest';
import { formatDate } from './format';
import { publicOrigin } from './public-origin';

describe('publicOrigin', () => {
  it('uses the Host header instead of the internal container address', () => {
    const request = new Request('http://0.0.0.0:3001/products', {
      headers: { host: 'localhost:3001' },
    });
    expect(publicOrigin(request)).toBe('http://localhost:3001');
  });

  it('prefers the forwarded host and protocol set by a proxy such as CloudFront', () => {
    const request = new Request('http://10.0.0.5:3001/products', {
      headers: {
        host: '10.0.0.5:3001',
        'x-forwarded-host': 'catalogo.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    expect(publicOrigin(request)).toBe('https://catalogo.example.com');
  });
});

describe('formatDate', () => {
  it('shows UTC ISO dates in Spanish and says they are UTC', () => {
    expect(formatDate('2026-01-15T14:30:00Z')).toBe('15 ene 2026, 14:30 UTC');
  });

  it('says when there is no date', () => {
    expect(formatDate(null)).toBe('Sin fecha');
  });
});
