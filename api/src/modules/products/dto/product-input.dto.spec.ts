import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ProductInputDto } from './product-input.dto';

const errorsFor = async (body: Record<string, unknown>): Promise<Record<string, string>> => {
  const dto = plainToInstance(ProductInputDto, body);
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  return Object.fromEntries(errors.map((e) => [e.property, Object.values(e.constraints ?? {})[0]]));
};

describe('ProductInputDto (mandatory fields)', () => {
  it('requires upcCode, categoryCode and subCategoryCode', async () => {
    const errors = await errorsFor({ upcDescription: 'Sin códigos' });
    expect(Object.keys(errors).sort()).toEqual(['categoryCode', 'subCategoryCode', 'upcCode']);
    expect(errors.categoryCode).toBe('La categoría es obligatoria.');
  });

  it('rejects a UPC that is not exactly 12 digits', async () => {
    const errors = await errorsFor({
      upcCode: '12345',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    });
    expect(errors.upcCode).toBe('El código UPC debe tener exactamente 12 dígitos.');
  });

  it('does not accept audit fields from the client', async () => {
    const errors = await errorsFor({
      upcCode: '778100434956',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      addedBy: 'otra-persona',
    });
    expect(Object.keys(errors)).toEqual(['addedBy']);
  });

  it('accepts a valid body and normalizes codes to uppercase', async () => {
    const dto = plainToInstance(ProductInputDto, {
      upcCode: ' 778100434956 ',
      categoryCode: 'lac',
      subCategoryCode: 'lac-lec',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toMatchObject({
      upcCode: '778100434956',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
    });
  });
});
