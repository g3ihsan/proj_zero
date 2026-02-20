import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity({ name: 'inventory_logs' })
export class InventoryLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 50 })
  part_number: string;

  @Column({ type: 'varchar', length: 50 })
  comp_story_id: string;

  @Column({ type: 'varchar', length: 20 })
  action: string;

  @Column({ type: 'varchar', length: 50 })
  changed_by: string;

  @Column({ type: 'text', nullable: true })
  changes?: string;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;
}