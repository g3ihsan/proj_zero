import { IsInt, IsOptional } from 'class-validator';
import { PaginationQueryDto } from 'src/common/pipes/pagination-query.dto';

export class GetSorQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsInt()
  job_id?: number;
}
