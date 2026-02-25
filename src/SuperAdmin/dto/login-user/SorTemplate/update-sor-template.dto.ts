import { PartialType } from '@nestjs/mapped-types';
import { CreateSorTemplateDto } from './create-sor-template.dto';

export class UpdateSorTemplateDto extends PartialType(CreateSorTemplateDto) {}
