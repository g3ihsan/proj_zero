import { PartialType } from '@nestjs/mapped-types';
import { CreateSorDto } from './create-sor.dto';

export class UpdateSorDto extends PartialType(CreateSorDto) {}
