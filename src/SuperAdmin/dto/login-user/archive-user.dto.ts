import { IsString, IsNotEmpty } from 'class-validator';

export class ArchiveUserDto {
  @IsString()
  @IsNotEmpty()
  storyId: string;
}