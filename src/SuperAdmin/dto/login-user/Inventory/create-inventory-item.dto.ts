import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateInventoryItemDto {
  @IsNotEmpty({ message: 'Category is required' })
  @IsString()
  @MaxLength(100)
  category: string;

  @IsNotEmpty({ message: 'Description is required' })
  @IsString()
  @MaxLength(255)
  description: string;

  @IsNotEmpty({ message: 'Unit is required' })
  @IsString()
  @MaxLength(50)
  unit: string;

  @IsNotEmpty({ message: 'Price is required' })
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false },
    { message: 'Price must be a valid number' },
  )
  @IsPositive({ message: 'Price must be greater than 0' })
  price: number;

  @IsOptional()
  @IsBoolean()
  is_mobile_preload?: boolean = false;
}