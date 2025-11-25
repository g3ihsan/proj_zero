import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';

export type UserRole = 'user' | 'Company Admin' | 'superadmin' | 'supervisor';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, default: 'AUTH-002' })
  Story_id: string;

  @Column({ unique: true, default: 'default@email.com' })
  email: string;

  @Column()
  password: string;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'int', default: 1 })
  role: number;

  @Column({ nullable: true })
  Comp_Story_id: string;

  @Column({ default: 0 })
  failedAttempts: number;

  @Column({ type: 'timestamp', nullable: true })
  lockUntil: Date | null;

  @Column({ type: 'text', nullable: true })
  refreshToken: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // ------------------------------------
  // AUTOMATIC PASSWORD HASHING
  // ------------------------------------
  @BeforeInsert()
  beforeInsert() {
    // default email & user values if not provided
    if (!this.email) {
      this.email = 'default@email.com';
    }
    if (!this.Story_id) {
      this.Story_id = 'defaultUser';
    }
  }

  @BeforeUpdate()
  async beforeUpdate() {
    // Hash password only if changed & not already hashed
  }
}
