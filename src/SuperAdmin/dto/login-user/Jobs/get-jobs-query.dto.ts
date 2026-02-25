import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from 'src/common/pipes/pagination-query.dto';

export class GetJobsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(['Open', 'Rejected', 'Completed', 'Archived'])
  job_status?: 'Open' | 'Rejected' | 'Completed' | 'Archived';

  @IsOptional()
  @IsEnum(['open', 'completed', 'rejected', 'all'])
  tab?: 'open' | 'completed' | 'rejected' | 'all';

  @IsOptional()
  @IsEnum(['job_num', 'created_at', 'customer_name', 'project_manager', 'job_status'])
  sort_by?: 'job_num' | 'created_at' | 'customer_name' | 'project_manager' | 'job_status';

  @IsOptional()
  @IsEnum(['ASC', 'DESC'])
  sort_order?: 'ASC' | 'DESC';
}
