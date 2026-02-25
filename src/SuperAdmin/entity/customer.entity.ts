import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Unique,
  Index,
} from 'typeorm';

@Entity({ name: 'customers' })
@Unique('UQ_customers_comp_id_business_name', ['comp_id', 'business_name'])
export class Customer {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Index()
  @Column({ type: 'bigint', name: 'comp_id' })
  comp_id: number;

  @Column({ type: 'varchar', length: 255 })
  business_name: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'varchar', length: 50 })
  phone: string;

  @Column({ type: 'varchar', length: 500 })
  site_address: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  site_name: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  site_phone: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  site_email: string | null;

  @Column({ type: 'boolean', default: false })
  site_same: boolean;

  @Column({ type: 'boolean', default: true })
  status: boolean;

  @Index()
  @Column({ type: 'bigint', name: 'created_by' })
  created_by: number;

  @Index()
  @Column({ type: 'bigint', name: 'updated_by', nullable: true })
  updated_by: number | null;

  @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
  updated_at: Date;

  @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deleted_at: Date | null;
}
