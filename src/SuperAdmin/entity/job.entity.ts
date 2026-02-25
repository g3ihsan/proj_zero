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

@Entity({ name: 'jobs' })
@Unique('UQ_jobs_job_num', ['job_num'])
export class Job {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Index()
  @Column({ type: 'varchar', length: 50 })
  job_num: string;

  @Index()
  @Column({ type: 'bigint', name: 'comp_id' })
  comp_id: number;

  @Index()
  @Column({ type: 'varchar', length: 50, nullable: true })
  aroflo_no: string | null;

  @Column({ type: 'text', nullable: true })
  aroflow_url: string | null;

  @Column({ type: 'enum', enum: ['Civil', 'Normal'] })
  category: 'Civil' | 'Normal';

  @Column({ type: 'enum', enum: ['Fixed', 'Variable'] })
  type: 'Fixed' | 'Variable';

  @Column({
    type: 'enum',
    enum: ['Open', 'Rejected', 'Completed', 'Archived'],
    name: 'job_status',
  })
  job_status: 'Open' | 'Rejected' | 'Completed' | 'Archived';

  @Index()
  @Column({ type: 'bigint', name: 'manager_id' })
  manager_id: number;

  @Column({ type: 'text', nullable: true })
  scope: string | null;

  @Column({ type: 'int', default: 8 })
  overtime: number;

  @Column({ type: 'boolean', default: true })
  status: boolean;

  @Column({ type: 'boolean', default: true })
  est_boq: boolean;

  @Column({ type: 'boolean', default: true })
  site_id_same: boolean;

  @Column({ type: 'datetime' })
  start_date: Date;

  @Column({ type: 'datetime' })
  end_date: Date;

  @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
  updated_at: Date;

  @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deleted_at: Date | null;
}
