import { IsOptional, IsPositive, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Reusable pagination query DTO.
 * Extend this in any module that needs paginated list endpoints.
 *
 * Usage in controller:
 *   @Get('all')
 *   findAll(@Query() query: PaginationQueryDto) { ... }
 */
export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(100)
  limit: number = 10;
}