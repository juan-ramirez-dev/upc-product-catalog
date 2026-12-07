import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception';
import { Category } from './category.entity';
import { Subcategory } from './subcategory.entity';

export interface CategoryResponse {
  code: string;
  name: string | null;
}

export interface SubcategoryResponse {
  code: string;
  name: string | null;
  categoryCode: string;
}

/** Read-only access to categories and subcategories (their CRUD is out of scope). */
@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(Subcategory) private readonly subcategories: Repository<Subcategory>
  ) {}

  async findCategories(): Promise<CategoryResponse[]> {
    const categories = await this.categories.find({ order: { code: 'ASC' } });
    return categories.map(({ code, name }) => ({ code, name }));
  }

  async findSubcategories(categoryCode: string): Promise<SubcategoryResponse[]> {
    const category = await this.categories.findOneBy({ code: categoryCode.toUpperCase() });
    if (!category) {
      throw new AppException('CATEGORY_NOT_FOUND');
    }
    const subcategories = await this.subcategories.find({
      where: { categoryId: category.id },
      order: { code: 'ASC' },
    });
    return subcategories.map(({ code, name }) => ({ code, name, categoryCode: category.code }));
  }

  /** Returns the subcategory only if it exists and belongs to the given category. */
  findSubcategoryInCategory(
    categoryCode: string,
    subcategoryCode: string
  ): Promise<Subcategory | null> {
    return this.subcategories.findOne({
      where: { code: subcategoryCode, category: { code: categoryCode } },
      relations: { category: true },
    });
  }

  findCategory(code: string): Promise<Category | null> {
    return this.categories.findOneBy({ code });
  }

  /** A subcategory with the category it belongs to. 404 if it does not exist. */
  async getSubcategory(code: string): Promise<Subcategory> {
    const subcategory = await this.subcategories.findOne({
      where: { code: code.trim().toUpperCase() },
      relations: { category: true },
    });
    if (!subcategory) {
      throw new AppException('SUBCATEGORY_NOT_FOUND', { internalDetail: `Subcategory ${code}` });
    }
    return subcategory;
  }
}
