import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CatalogService, CategoryResponse } from '../catalog/catalog.service';
import { ProductResponse } from './product.response';
import { ProductsService } from './products.service';

export interface SubcategoryProductsResponse {
  subcategory: { code: string; name: string | null };
  category: CategoryResponse;
  products: ProductResponse[];
}

/**
 * HU-01 #1: from a subcategory, all its products and the category it belongs to.
 * Lives in the products module so the catalog module does not depend on products.
 */
@ApiTags('Catálogo')
@ApiBearerAuth()
@Controller('subcategories')
export class SubcategoriesController {
  constructor(
    private readonly catalogService: CatalogService,
    private readonly productsService: ProductsService
  ) {}

  @Get(':subCategoryCode/products')
  async findProducts(
    @Param('subCategoryCode') subCategoryCode: string
  ): Promise<SubcategoryProductsResponse> {
    const subcategory = await this.catalogService.getSubcategory(subCategoryCode);
    return {
      subcategory: { code: subcategory.code, name: subcategory.name },
      category: { code: subcategory.category.code, name: subcategory.category.name },
      products: await this.productsService.findAll({ subCategoryCode: subcategory.code }),
    };
  }
}
