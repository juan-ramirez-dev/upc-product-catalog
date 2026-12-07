import { Injectable, PipeTransform } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception';

/** Largest value of a PostgreSQL `integer` (SERIAL) column. */
const MAX_PG_INT = 2_147_483_647;

/**
 * Accepts only ids that can exist in the products table. Anything else ("abc", -5, 0 or a number
 * beyond the integer range) is a product that does not exist: 404, never a database error.
 */
@Injectable()
export class ProductIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = /^\d{1,10}$/.test(value) ? Number(value) : NaN;
    if (!Number.isInteger(id) || id < 1 || id > MAX_PG_INT) {
      throw new AppException('PRODUCT_NOT_FOUND', {
        internalDetail: `Invalid product id "${value}"`,
      });
    }
    return id;
  }
}
