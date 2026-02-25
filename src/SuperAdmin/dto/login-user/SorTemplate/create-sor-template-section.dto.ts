import { IsInt, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSorTemplateSectionDto {
  @IsInt()
  template_id: number;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  section_name: string;
}
