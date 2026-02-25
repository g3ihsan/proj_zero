import { IsInt, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSorTemplateSectionRowDto {
  @IsInt()
  section_id: number;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  title: string;

  @IsNotEmpty()
  @IsString()
  description: string;
}
