import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for updating an inventory item.
 *
 * Per specification, the following fields are editable:
 *  - category
 *  - description
 *  - unit
 *  - price
 *  - is_mobile_preload
 *
 * NOTE: part_number is NOT editable after creation (it is the item identifier).
 * All fields are optional — service performs a partial update (PATCH semantics).
 */
export class UpdateInventoryItemDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false },
    { message: 'Price must be a valid number' },
  )
  @IsPositive({ message: 'Price must be greater than 0' })
  price?: number;

  /**
   * User Story 1.4 — toggle preload-to-mobile flag.
   */
  @IsOptional()
  @IsBoolean()
  is_mobile_preload?: boolean;
}