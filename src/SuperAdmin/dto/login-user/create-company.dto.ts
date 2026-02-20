// export class CreateCompanyDto {
//   companyName: string;
//   contactFirstName: string;
//   contactLastName: string;
//   contactEmail: string;
//   contactPhone: string;
// }

import { IsString, IsEmail, IsOptional } from 'class-validator';

export class CreateCompanyDto {
  @IsString()
  companyName: string;

  @IsString()
  contactFirstName: string;

  @IsString()
  contactLastName: string;

  @IsEmail()
  contactEmail: string;

  @IsString()
  contactPhone: string;

  @IsOptional()
  @IsString()
  Story_id?: string;
}
