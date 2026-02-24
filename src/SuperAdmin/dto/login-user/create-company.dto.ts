import { IsString, IsEmail, IsOptional } from 'class-validator';

export class CreateCompanyDto {
  @IsString()
  company_name: string;

  @IsString()
  contact_first_name: string;

  @IsString()
  contact_last_name: string;

  @IsEmail()
  contact_email: string;

  @IsString()
  contact_phone: string;

  @IsOptional()
  @IsString()
  story_id?: string;
}