import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Not, Repository } from 'typeorm';
import { AppException, fieldError } from '../../common/errors/app.exception';
import { AuthUser } from '../auth/auth-user';
import { CatalogService } from '../catalog/catalog.service';
import { Subcategory } from '../catalog/subcategory.entity';
import { ProductInputDto } from './dto/product-input.dto';
import { ProductsQueryDto } from './dto/products-query.dto';
import { Product } from './product.entity';
import { computeWarnings } from './product-warnings';
import { ProductResponse, toProductResponse } from './product.response';

const WITH_CATALOG = { subcategory: { category: true } } as const;

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    private readonly catalogService: CatalogService
  ) {}

  /** Every active product, optionally narrowed by category, subcategory or exact UPC. */
  async findAll(filters: ProductsQueryDto = {}): Promise<ProductResponse[]> {
    const where: FindOptionsWhere<Product> = {};
    if (filters.upcCode) {
      where.upcCode = filters.upcCode;
    }
    if (filters.categoryCode || filters.subCategoryCode) {
      where.subcategory = {
        ...(filters.subCategoryCode ? { code: filters.subCategoryCode } : {}),
        ...(filters.categoryCode ? { category: { code: filters.categoryCode } } : {}),
      };
    }
    const products = await this.products.find({
      where,
      relations: WITH_CATALOG,
      order: { id: 'ASC' },
    });
    return products.map(toProductResponse);
  }

  async findOne(id: number): Promise<ProductResponse> {
    return toProductResponse(await this.getOrFail(id));
  }

  async findWithWarnings(): Promise<ProductResponse[]> {
    const products = await this.products
      .createQueryBuilder('product')
      .innerJoinAndSelect('product.subcategory', 'subcategory')
      .innerJoinAndSelect('subcategory.category', 'category')
      .where(`jsonb_array_length(product.warnings) > 0`)
      .orderBy('product.id', 'ASC')
      .getMany();
    return products.map(toProductResponse);
  }

  async create(dto: ProductInputDto, user: AuthUser): Promise<ProductResponse> {
    const subcategory = await this.resolveSubcategory(dto);
    await this.assertUpcAvailable(dto.upcCode);

    const now = new Date();
    const upcDescription = dto.upcDescription ?? null;
    const product = this.products.create({
      upcCode: dto.upcCode,
      upcDescription,
      subcategoryId: subcategory.id,
      dateAdded: now,
      updatedDate: now,
      addedBy: user.email,
      modifiedBy: user.email,
      warnings: computeWarnings({
        upcCode: dto.upcCode,
        upcDescription,
        dateAdded: now,
        updatedDate: now,
      }),
    });
    const saved = await this.products.save(product);
    return this.findOne(saved.id);
  }

  async update(id: number, dto: ProductInputDto, user: AuthUser): Promise<ProductResponse> {
    const product = await this.getOrFail(id);
    const subcategory = await this.resolveSubcategory(dto);
    if (dto.upcCode !== product.upcCode) {
      await this.assertUpcAvailable(dto.upcCode, id);
    }

    product.upcCode = dto.upcCode;
    product.upcDescription = dto.upcDescription ?? null;
    product.subcategoryId = subcategory.id;
    product.subcategory = subcategory;
    product.updatedDate = new Date();
    product.modifiedBy = user.email;
    // Recomputed from the edited data: warnings the admin fixed disappear, CATEGORY_INFERRED too.
    product.warnings = computeWarnings(product);
    await this.products.save(product);
    return this.findOne(id);
  }

  /**
   * Soft delete in a single UPDATE: the row stays with deleted_at and deleted_by, and disappears
   * from every query. One statement, so both columns are always written together.
   */
  async remove(id: number, user: AuthUser): Promise<void> {
    const product = await this.getOrFail(id);
    await this.products.update(product.id, { deletedAt: new Date(), deletedBy: user.email });
  }

  private async getOrFail(id: number): Promise<Product> {
    const product = await this.products.findOne({ where: { id }, relations: WITH_CATALOG });
    if (!product) {
      throw new AppException('PRODUCT_NOT_FOUND', { internalDetail: `Product ${id}` });
    }
    return product;
  }

  private async resolveSubcategory(dto: ProductInputDto): Promise<Subcategory> {
    const category = await this.catalogService.findCategory(dto.categoryCode);
    if (!category) {
      throw fieldError('categoryCode', 'La categoría seleccionada no existe.');
    }
    const subcategory = await this.catalogService.findSubcategoryInCategory(
      dto.categoryCode,
      dto.subCategoryCode
    );
    if (!subcategory) {
      throw fieldError(
        'subCategoryCode',
        'La subcategoría seleccionada no existe o no pertenece a la categoría elegida.'
      );
    }
    return subcategory;
  }

  private async assertUpcAvailable(upcCode: string, exceptId?: number): Promise<void> {
    const existing = await this.products.findOne({
      where: { upcCode, ...(exceptId ? { id: Not(exceptId) } : {}) },
      select: { id: true },
    });
    if (existing) {
      throw new AppException('PRODUCT_UPC_ALREADY_EXISTS', {
        fields: [{ field: 'upcCode', message: 'Ya existe un producto con este código UPC.' }],
        data: { existingProductId: existing.id },
      });
    }
  }
}
