import { Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception';
import { CatalogService } from './catalog.service';
import { Category } from './category.entity';
import { Subcategory } from './subcategory.entity';

describe('CatalogService', () => {
  let categories: { find: jest.Mock; findOneBy: jest.Mock };
  let subcategories: { find: jest.Mock; findOne: jest.Mock };
  let service: CatalogService;

  beforeEach(() => {
    categories = { find: jest.fn(), findOneBy: jest.fn() };
    subcategories = { find: jest.fn(), findOne: jest.fn() };
    service = new CatalogService(
      categories as unknown as Repository<Category>,
      subcategories as unknown as Repository<Subcategory>
    );
  });

  it('returns the subcategories of a category', async () => {
    categories.findOneBy.mockResolvedValue({ id: 1, code: 'LAC' });
    subcategories.find.mockResolvedValue([{ code: 'LAC-LEC', name: 'Leches' }]);
    await expect(service.findSubcategories('lac')).resolves.toEqual([
      { code: 'LAC-LEC', name: 'Leches', categoryCode: 'LAC' },
    ]);
  });

  it('answers 404 for a category that does not exist', async () => {
    categories.findOneBy.mockResolvedValue(null);
    const error = await service.findSubcategories('XXX').catch((e: unknown) => e);
    expect((error as AppException).code).toBe('CATEGORY_NOT_FOUND');
  });

  it('returns a subcategory with its category, normalizing the code', async () => {
    const subcategory = { code: 'LAC-LEC', category: { code: 'LAC' } };
    subcategories.findOne.mockResolvedValue(subcategory);
    await expect(service.getSubcategory(' lac-lec ')).resolves.toBe(subcategory);
    expect(subcategories.findOne).toHaveBeenCalledWith({
      where: { code: 'LAC-LEC' },
      relations: { category: true },
    });
  });

  it('answers 404 for a subcategory that does not exist', async () => {
    subcategories.findOne.mockResolvedValue(null);
    const error = await service.getSubcategory('XXX-YYY').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe('SUBCATEGORY_NOT_FOUND');
    expect((error as AppException).getStatus()).toBe(404);
  });
});
