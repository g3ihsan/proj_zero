import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  ValidateIf,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateJobDto {
  @IsNotEmpty()
  @IsInt()
  customer_id: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  aroflo_no?: string;

  @IsOptional()
  @IsString()
  @IsUrl({}, { message: 'Enter a valid URL' })
  aroflow_url?: string;

  @IsEnum(['Civil', 'Normal'])
  category: 'Civil' | 'Normal';

  @IsEnum(['Fixed', 'Variable'])
  type: 'Fixed' | 'Variable';

  @IsInt()
  manager_id: number;

  @IsOptional()
  @IsString()
  scope?: string;

  @IsNotEmpty({ message: 'Overtime threshold is required' })
  @IsInt()
  @Min(0)
  overtime: number;

  @IsOptional()
  @IsBoolean()
  est_boq?: boolean = true;

  @IsOptional()
  @IsBoolean()
  site_id_same?: boolean = true;

  @ValidateIf((o: CreateJobDto) => o.site_id_same === false)
  @IsNotEmpty({ message: 'Site contact name is required' })
  @IsString()
  @MaxLength(255)
  site_name?: string;

  @ValidateIf((o: CreateJobDto) => o.site_id_same === false && !!o.site_phone)
  @IsString()
  @Matches(/^\d{8,15}$/, { message: 'Enter a valid phone number' })
  site_phone?: string;

  @ValidateIf((o: CreateJobDto) => o.site_id_same === false && !!o.site_email)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(255)
  site_email?: string;

  @IsNotEmpty({ message: 'Site address is required' })
  @IsString()
  @MaxLength(500)
  site_address: string;

  @IsDateString()
  start_date: string;

  @IsDateString()
  end_date: string;
}
