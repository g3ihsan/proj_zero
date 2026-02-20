import { IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from 'src/common/pipes/pagination-query.dto';

export class GetAuditLogsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  partNumber?: string;

  @IsOptional()
  @IsString()
  search?: string;
}