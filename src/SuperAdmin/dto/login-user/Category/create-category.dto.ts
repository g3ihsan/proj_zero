import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * DTO for creating a new inventory category.
 *
 * Only one field: name.
 * Uniqueness is enforced per company table in the service layer.
 */
export class CreateCategoryDto {
  @IsNotEmpty({ message: 'Category name is required' })
  @IsString()
  @MaxLength(100)
  name: string;
}