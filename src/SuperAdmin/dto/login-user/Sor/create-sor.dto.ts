import { IsDateString, IsInt, IsNotEmpty, IsString } from 'class-validator';

export class CreateSorDto {
  @IsInt()
  job_id: number;

  @IsDateString()
  quote_date: string;

  @IsNotEmpty()
  @IsString()
  disclaimer: string;
}
