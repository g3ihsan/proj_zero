import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsNumber, IsString, MaxLength, Min } from 'class-validator';

export class CreateSorTemplateRowItemDto {
  @IsInt()
  row_id: number;

  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  item_code: string;

  @IsNotEmpty()
  @IsString()
  notes: string;

  @Type(() => Number)
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(0)
  price: number;

  @IsInt()
  unit_id: number;
}
