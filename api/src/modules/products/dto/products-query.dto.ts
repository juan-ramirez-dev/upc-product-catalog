import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() || undefined : value;
const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** Optional filters for GET /products. */
export class ProductsQueryDto {
  @Transform(trimUpper)
  @IsOptional()
  @IsString({ message: 'La categoría no es válida.' })
  @MaxLength(20, { message: 'La categoría no es válida.' })
  categoryCode?: string;

  @Transform(trimUpper)
  @IsOptional()
  @IsString({ message: 'La subcategoría no es válida.' })
  @MaxLength(20, { message: 'La subcategoría no es válida.' })
  subCategoryCode?: string;

  @Transform(trim)
  @IsOptional()
  @Matches(/^\d{12}$/, { message: 'El código UPC debe tener exactamente 12 dígitos.' })
  upcCode?: string;
}
