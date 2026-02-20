import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserProfile } from '../SuperAdmin/entity/user-profile.entity';

@Injectable()
export class UserProfileSeeder implements OnModuleInit {
  private readonly logger = new Logger(UserProfileSeeder.name);

  constructor(
    @InjectRepository(UserProfile)
    private readonly userProfileRepository: Repository<UserProfile>,
  ) {}

  async onModuleInit(): Promise<void> {
    this.logger.log('Checking UserProfile table...');

    try {
      const existingCount = await this.userProfileRepository.count();
      if (existingCount > 0) {
        this.logger.log(
          `UserProfile table already has ${existingCount} records. Skipping initial seeding.`,
        );
        return;
      }

      this.logger.log('Seeding Super Admin...');
      
      const superAdmin = this.userProfileRepository.create({
        Story_id: 'AUTH-002',
        name: 'Super Admin',
        email: 'admin@system.com',
        phone: null,
        Comp_Story_id: null,
        role: 1,
      });

      await this.userProfileRepository.save(superAdmin);

      this.logger.log('Super Admin seeded successfully');
      this.logger.log('Other users will be added automatically through CRUD operations.');
    } catch (error) {
      this.logger.error('Error during UserProfile seeding:', error);
    }
  }
}