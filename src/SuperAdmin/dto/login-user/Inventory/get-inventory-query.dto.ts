import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { PaginationQueryDto } from 'src/common/pipes/pagination-query.dto';

/**
 * Query DTO for GET /inventory — supports filtering, searching, and pagination.
 *
 * Inherits `page` and `limit` from PaginationQueryDto.
 *
 * Usage:
 *   GET /inventory?page=1&limit=10&category=Electrical&is_mobile_preload=true&search=copper
 */
export class GetInventoryQueryDto extends PaginationQueryDto {
  /** Filter by category, e.g. ?category=Electrical */
  @IsOptional()
  @IsString()
  category?: string;

  /**
   * User Story 1.4 — Mobile app uses this filter to load only preloaded items.
   * Query: ?is_mobile_preload=true
   * Transforms "true"/"false" string from query param to boolean.
   */
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  is_mobile_preload?: boolean;

  /**
   * Free-text search across part_number, description, and category.
   * e.g. ?search=copper
   */
  @IsOptional()
  @IsString()
  search?: string;
}