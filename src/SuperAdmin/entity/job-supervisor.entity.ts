import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity({ name: 'job_supervisor' })
export class JobSupervisor {
  @PrimaryColumn({ type: 'bigint', name: 'job_id' })
  job_id: number;

  @Index()
  @PrimaryColumn({ type: 'bigint', name: 'supervisor_id' })
  supervisor_id: number;
}
