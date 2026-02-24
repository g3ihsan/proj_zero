import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';
import * as bcrypt from 'bcrypt';

@Injectable()
export class DefaultUserSeeder implements OnModuleInit {
  private readonly logger = new Logger(DefaultUserSeeder.name);

  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,

    @InjectRepository(UserProfile)
    private userProfileRepo: Repository<UserProfile>,
  ) {}

  async onModuleInit() {
    // ── Seed super admin user ──────────────────────────────
    let superAdmin = await this.userRepo.findOne({
      where: { email: 'admin@system.com' },
    });

    if (!superAdmin) {
      const hashed = await bcrypt.hash('Admin@123', 10);
      superAdmin = await this.userRepo.save({
        story_id: 'AUTH-002',
        email: 'admin@system.com',
        password: hashed,
        role: 1,
        status: true,
        comp_id: null,
      });
      this.logger.log('Super Admin user seeded successfully');
    }

    // ── Seed super admin user profile ─────────────────────
    const existingProfile = await this.userProfileRepo.findOne({
      where: { user_id: superAdmin.id },
    });

    if (!existingProfile) {
      await this.userProfileRepo.save(
        this.userProfileRepo.create({
          user_id: superAdmin.id,
          comp_id: null,
          name: 'Super Admin',
          email: superAdmin.email,
          phone: null,
        }),
      );
      this.logger.log('Super Admin user profile seeded successfully');
    }
  }
}