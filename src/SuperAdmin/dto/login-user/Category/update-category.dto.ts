import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * DTO for updating an inventory category.
 * Name is the only field — required on update too.
 */
export class UpdateCategoryDto {
  @IsNotEmpty({ message: 'Category name is required' })
  @IsString()
  @MaxLength(100)
  name: string;
}