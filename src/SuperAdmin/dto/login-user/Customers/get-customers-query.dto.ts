import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { IsEnum } from 'class-validator';
import { PaginationQueryDto } from 'src/common/pipes/pagination-query.dto';

export class GetCustomersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsBoolean()
  status?: boolean;

  @IsOptional()
  @IsEnum(['business_name', 'name', 'email', 'phone', 'created_at'])
  sort_by?: 'business_name' | 'name' | 'email' | 'phone' | 'created_at';

  @IsOptional()
  @IsEnum(['ASC', 'DESC'])
  sort_order?: 'ASC' | 'DESC';
}
