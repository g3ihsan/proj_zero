import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  Matches,
  IsString,
  ValidateIf,
  MaxLength,
} from 'class-validator';

export class CreateCustomerDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  business_name: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name: string;

  @IsNotEmpty()
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{8,15}$/, { message: 'Enter a valid phone number' })
  phone: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  site_address: string;

  @ValidateIf((o: CreateCustomerDto) => o.site_same === false)
  @IsNotEmpty({ message: 'Site contact name is required' })
  @IsString()
  @MaxLength(255)
  site_name?: string;

  @ValidateIf((o: CreateCustomerDto) => o.site_same === false && !!o.site_phone)
  @IsOptional()
  @IsString()
  @Matches(/^\d{8,15}$/, { message: 'Enter a valid phone number' })
  site_phone?: string;

  @ValidateIf((o: CreateCustomerDto) => o.site_same === false && !!o.site_email)
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  site_email?: string;

  @IsOptional()
  @IsBoolean()
  site_same?: boolean = false;

  @IsOptional()
  @IsBoolean()
  status?: boolean = true;
}
