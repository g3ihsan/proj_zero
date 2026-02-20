import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { PaginationQueryDto } from 'src/common/pipes/pagination-query.dto';

export class GetInventoryQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  is_mobile_preload?: boolean;

  @IsOptional()
  @IsString()
  search?: string;
}