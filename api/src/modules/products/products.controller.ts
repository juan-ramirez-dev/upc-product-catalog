import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AppException } from '../../common/errors/app.exception';
import type { AuthUser } from '../auth/auth-user';
import { ProductInputDto } from './dto/product-input.dto';
import { ProductsQueryDto } from './dto/products-query.dto';
import { ProductIdPipe } from './product-id.pipe';
import { ProductResponse } from './product.response';
import { ProductsService } from './products.service';

const ProductId = (): ParameterDecorator => Param('id', ProductIdPipe);

/** Reads are open to admin and manager; writes are admin-only (403 for manager). */
@ApiTags('Productos')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  /** ?categoryCode=, ?subCategoryCode= and ?upcCode= narrow the list (all optional). */
  @Get()
  findAll(@Query() query: ProductsQueryDto): Promise<ProductResponse[]> {
    return this.productsService.findAll(query);
  }

  /**
   * The original requirement deleted with GET /products/:id/delete. A GET must never change data, so
   * this answers 405 pointing to DELETE /products/:id. Nothing is deleted.
   */
  @Public()
  @Get(':id/delete')
  @ApiExcludeEndpoint()
  deleteWithGet(): never {
    throw new AppException('PRODUCT_DELETE_USE_DELETE', { headers: { Allow: 'DELETE' } });
  }

  @Get(':id')
  findOne(@ProductId() id: number): Promise<ProductResponse> {
    return this.productsService.findOne(id);
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: ProductInputDto, @CurrentUser() user: AuthUser): Promise<ProductResponse> {
    return this.productsService.create(dto, user);
  }

  @Patch(':id')
  @Roles('admin')
  update(
    @ProductId() id: number,
    @Body() dto: ProductInputDto,
    @CurrentUser() user: AuthUser
  ): Promise<ProductResponse> {
    return this.productsService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@ProductId() id: number, @CurrentUser() user: AuthUser): Promise<void> {
    return this.productsService.remove(id, user);
  }
}
