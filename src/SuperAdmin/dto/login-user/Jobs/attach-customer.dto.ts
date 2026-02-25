import { IsInt } from 'class-validator';

export class AttachCustomerDto {
  @IsInt()
  customer_id: number;
}
