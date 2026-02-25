import { ArrayMinSize, IsArray, IsInt } from 'class-validator';

export class AssignSupervisorsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  supervisor_ids: number[];
}
