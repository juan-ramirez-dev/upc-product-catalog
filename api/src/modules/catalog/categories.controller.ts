import { Controller, Get, Param } from '@nestjs/common';
import { CatalogService, CategoryResponse, SubcategoryResponse } from './catalog.service';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  findAll(): Promise<CategoryResponse[]> {
    return this.catalogService.findCategories();
  }

  @Get(':categoryCode/subcategories')
  findSubcategories(@Param('categoryCode') categoryCode: string): Promise<SubcategoryResponse[]> {
    return this.catalogService.findSubcategories(categoryCode);
  }
}
