import { IsInt, IsPositive } from 'class-validator';
import { Type } from 'class-transformer';

export class ArchiveUserDto {
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  id: number;
}