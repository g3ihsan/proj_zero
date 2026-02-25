import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum JobLogActionType {
  JOB_CREATED = 'job_created',
  JOB_UPDATED = 'job_updated',
  JOB_ARCHIVED = 'job_archived',
  SUPERVISOR_ASSIGNED = 'supervisor_assigned',
  SOR_CREATED = 'sor_created',
  SOR_COPIED = 'sor_copied',
  SOR_SENT = 'sor_sent',
  SOR_APPROVED = 'sor_approved',
  BOQ_CREATED = 'boq_created',
  BOQ_SUBMITTED = 'boq_submitted',
  BOQ_APPROVED = 'boq_approved',
  DOCKET_LINKED = 'docket_linked',
  PRICE_REVIEW_KEEP = 'price_review_keep',
  PRICE_REVIEW_UPDATED = 'price_review_updated',
}

@Entity({ name: 'job_log' })
export class JobLog {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Index()
  @Column({ type: 'bigint', name: 'job_id' })
  job_id: number;

  @Column({ type: 'enum', enum: JobLogActionType, name: 'action_type' })
  action_type: JobLogActionType;

  @Index()
  @Column({ type: 'bigint', name: 'user_id' })
  user_id: number;

  @Column({ type: 'text', nullable: true })
  comments: string | null;

  @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
  updated_at: Date;
}
