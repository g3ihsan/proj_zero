import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';

@Entity({ name: 'sor_items' })
export class SorItem {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Index()
  @Column({ type: 'bigint', name: 'subsec_id' })
  subsec_id: number;

  @Column({ type: 'varchar', length: 50 })
  item_code: string;

  @Column({ type: 'text' })
  notes: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @Index()
  @Column({ type: 'bigint', name: 'unit_id' })
  unit_id: number;

  @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
  updated_at: Date;

  @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deleted_at: Date | null;
}
