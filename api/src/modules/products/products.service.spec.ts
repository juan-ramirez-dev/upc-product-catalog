import { Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception';
import { AuthUser } from '../auth/auth-user';
import { CatalogService } from '../catalog/catalog.service';
import { Category } from '../catalog/category.entity';
import { Subcategory } from '../catalog/subcategory.entity';
import { ProductInputDto } from './dto/product-input.dto';
import { Product } from './product.entity';
import { ProductsService } from './products.service';

const admin: AuthUser = { id: 1, email: 'admin@prueba.local', role: 'admin' };
const category = { id: 1, code: 'LAC', name: 'Lácteos' } as Category;
const subcategory = {
  id: 10,
  code: 'LAC-LEC',
  name: 'Leches',
  categoryId: 1,
  category,
} as Subcategory;
const input: ProductInputDto = {
  upcCode: '036000291452',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

const expectAppError = async (promise: Promise<unknown>, code: string): Promise<AppException> => {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(AppException);
  expect((error as AppException).code).toBe(code);
  return error as AppException;
};

describe('ProductsService business rules', () => {
  let products: {
    findOne: jest.Mock;
    find: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };
  let catalog: jest.Mocked<Pick<CatalogService, 'findCategory' | 'findSubcategoryInCategory'>>;
  let service: ProductsService;

  beforeEach(() => {
    products = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn((data: Partial<Product>) => data),
      save: jest.fn((p: Partial<Product>) => Promise.resolve({ ...p, id: 99 })),
      update: jest.fn(),
    };
    catalog = {
      findCategory: jest.fn().mockResolvedValue(category),
      findSubcategoryInCategory: jest.fn().mockResolvedValue(subcategory),
    };
    service = new ProductsService(
      products as unknown as Repository<Product>,
      catalog as unknown as CatalogService
    );
  });

  it('refuses a UPC that already exists and tells the UI which product has it (409)', async () => {
    products.findOne.mockResolvedValueOnce({ id: 2 });
    const error = await expectAppError(service.create(input, admin), 'PRODUCT_UPC_ALREADY_EXISTS');
    expect(error.getStatus()).toBe(409);
    expect(error.details.data).toEqual({ existingProductId: 2 });
    expect(products.save).not.toHaveBeenCalled();
  });

  it('refuses a subcategory that does not belong to the chosen category (400)', async () => {
    catalog.findSubcategoryInCategory.mockResolvedValueOnce(null);
    const error = await expectAppError(
      service.create({ ...input, categoryCode: 'BEB' }, admin),
      'VALIDATION_FAILED'
    );
    expect(error.details.fields?.[0].field).toBe('subCategoryCode');
  });

  it('sets the audit fields on the server from the token user', async () => {
    products.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 99,
      upcCode: input.upcCode,
      upcDescription: null,
      subcategory,
      dateAdded: new Date(),
      updatedDate: new Date(),
      addedBy: admin.email,
      modifiedBy: admin.email,
      warnings: ['MISSING_DESCRIPTION'],
    });

    await service.create(input, admin);

    const created = (products.create.mock.calls[0] as [Partial<Product>])[0];
    expect(created.addedBy).toBe('admin@prueba.local');
    expect(created.modifiedBy).toBe('admin@prueba.local');
    expect(created.dateAdded).toBeInstanceOf(Date);
    expect(created.warnings).toEqual(['MISSING_DESCRIPTION']);
  });

  it('builds the filters for category, subcategory and exact UPC', async () => {
    products.find.mockResolvedValue([]);
    await service.findAll({
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      upcCode: '778100434956',
    });
    const [options] = products.find.mock.calls[0] as [{ where: unknown }];
    expect(options.where).toEqual({
      upcCode: '778100434956',
      subcategory: { code: 'LAC-LEC', category: { code: 'LAC' } },
    });
  });

  it('lists everything when there are no filters', async () => {
    products.find.mockResolvedValue([]);
    await service.findAll();
    const [options] = products.find.mock.calls[0] as [{ where: unknown }];
    expect(options.where).toEqual({});
  });

  it('returns 404 when editing or deleting a product that does not exist', async () => {
    products.findOne.mockResolvedValue(null);
    await expectAppError(service.update(123, input, admin), 'PRODUCT_NOT_FOUND');
    await expectAppError(service.remove(123, admin), 'PRODUCT_NOT_FOUND');
  });

  it('deletes logically and records who deleted the product', async () => {
    products.findOne.mockResolvedValueOnce({ id: 5, subcategory });
    await service.remove(5, admin);
    expect(products.update).toHaveBeenCalledTimes(1);
    expect(products.update).toHaveBeenCalledWith(5, {
      deletedAt: expect.any(Date) as Date,
      deletedBy: 'admin@prueba.local',
    });
  });
});
