import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
} from 'typeorm';

@Entity({ name: 'job_customers' })
@Unique('UQ_job_customers_job_id', ['job_id'])
export class JobCustomer {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'bigint', name: 'job_id' })
  job_id: number;

  @Index()
  @Column({ type: 'bigint', name: 'cust_id' })
  cust_id: number;

  @Column({ type: 'varchar', length: 255 })
  business_name: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'varchar', length: 50 })
  phone: string;

  @Column({ type: 'boolean', default: true })
  site_same: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  site_name: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  site_email: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  site_phone: string | null;

  @Column({ type: 'varchar', length: 500 })
  site_address: string;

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
}
