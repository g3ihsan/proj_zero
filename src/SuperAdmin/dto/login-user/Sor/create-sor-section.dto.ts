import { IsInt, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSorSectionDto {
  @IsInt()
  sor_id: number;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  title: string;
}
