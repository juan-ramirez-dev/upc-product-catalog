import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim() : value);
const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;
const trimOrNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

/**
 * Body for POST /products and PATCH /products/:id.
 * UpcCode, CategoryCode and SubCategoryCode are mandatory on create and on edit.
 * Audit fields (dates, addedBy, modifiedBy) are not accepted: the server sets them.
 */
export class ProductInputDto {
  @Transform(trim)
  @IsString({ message: 'El código UPC es obligatorio.' })
  @IsNotEmpty({ message: 'El código UPC es obligatorio.' })
  @Matches(/^\d{12}$/, { message: 'El código UPC debe tener exactamente 12 dígitos.' })
  upcCode!: string;

  @Transform(trimOrNull)
  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto.' })
  @MaxLength(255, { message: 'La descripción no puede superar 255 caracteres.' })
  upcDescription?: string | null;

  @Transform(trimUpper)
  @IsString({ message: 'La categoría es obligatoria.' })
  @IsNotEmpty({ message: 'La categoría es obligatoria.' })
  categoryCode!: string;

  @Transform(trimUpper)
  @IsString({ message: 'La subcategoría es obligatoria.' })
  @IsNotEmpty({ message: 'La subcategoría es obligatoria.' })
  subCategoryCode!: string;
}
