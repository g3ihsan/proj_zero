import { PartialType } from '@nestjs/mapped-types';
import { CreateManagerDto } from './CreateManagerDto.dto';

export class UpdateManagerDto extends PartialType(CreateManagerDto) {}
