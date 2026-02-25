import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSorTemplateDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name: string;

  @IsEnum(['Default', 'Standard'])
  status: 'Default' | 'Standard';

  @IsNotEmpty()
  @IsString()
  disclaimer: string;
}
