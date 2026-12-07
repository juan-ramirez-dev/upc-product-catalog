import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AppException } from '../../common/errors/app.exception';
import type { AuthUser } from '../auth/auth-user';
import { ProductInputDto } from './dto/product-input.dto';
import { ProductResponse } from './product.response';
import { ProductsService } from './products.service';

const ProductId = (): ParameterDecorator =>
  Param(
    'id',
    new ParseIntPipe({
      exceptionFactory: () =>
        new AppException('PRODUCT_NOT_FOUND', { internalDetail: 'Non-numeric id' }),
    })
  );

/** Reads are open to admin and manager; writes are admin-only (403 for manager). */
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(): Promise<ProductResponse[]> {
    return this.productsService.findAll();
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
