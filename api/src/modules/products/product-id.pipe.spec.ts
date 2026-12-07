import { AppException } from '../../common/errors/app.exception';
import { ProductIdPipe } from './product-id.pipe';

describe('ProductIdPipe', () => {
  const pipe = new ProductIdPipe();

  it.each([
    ['1', 1],
    ['114', 114],
    ['2147483647', 2147483647],
  ])('accepts %p', (value, expected) => {
    expect(pipe.transform(value)).toBe(expected);
  });

  it.each(['abc', '-5', '0', '1.5', '', '2147483648', '99999999999'])(
    'answers 404 for %p instead of reaching the database',
    (value) => {
      let error: unknown;
      try {
        pipe.transform(value);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).code).toBe('PRODUCT_NOT_FOUND');
    }
  );
});
