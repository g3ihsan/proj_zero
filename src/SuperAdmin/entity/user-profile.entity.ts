import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
  DeleteDateColumn,
} from 'typeorm';

@Entity('user_profile')
@Unique(['user_id', 'comp_id'])
@Unique(['email']) 
export class UserProfile {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'bigint', nullable: true, name: 'comp_id' })
  comp_id: number | null;

  @Index()
  @Column({ type: 'bigint', nullable: false, name: 'user_id' })
  user_id: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  name: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  phone: string | null;

  @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
  updated_at: Date;

  @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deleted_at: Date | null;
}
