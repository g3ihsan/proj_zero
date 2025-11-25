import { PartialType } from '@nestjs/mapped-types';
import { CreateSupervisorsDto } from './CreateSupervisorsDto.dto';

export class UpdateSupervisorsDto extends PartialType(CreateSupervisorsDto) {}
