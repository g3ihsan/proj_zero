import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
  Unique,
  DeleteDateColumn,
  Index,
} from 'typeorm';

@Entity('user')
@Unique(['email'])
@Unique(['story_id', 'comp_id'])
export class User {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'varchar', length: 255, default: 'AUTH-002' })
  story_id: string;

  @Column({ type: 'bigint', nullable: true, name: 'comp_id' })
  comp_id: number | null;

  @Column({ type: 'varchar', length: 255, default: 'default@email.com' })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Index()
  @Column({ type: 'int', default: 1 })
  role: number;

  @Column({ type: 'boolean', default: true })
  status: boolean;

  @Column({ type: 'int', default: 0 })
  failed_attempts: number;

  @Column({ type: 'timestamp', nullable: true })
  lock_until: Date | null;

  @Column({ type: 'text', nullable: true })
  refresh_token: string | null;

  @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
  updated_at: Date;

  @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deleted_at: Date | null;

  @BeforeInsert()
  beforeInsert() {
    if (!this.email) {
      this.email = 'default@email.com';
    }
    if (!this.story_id) {
      this.story_id = 'defaultUser';
    }
  }
}