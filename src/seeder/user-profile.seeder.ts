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
    const count = await this.userProfileRepository.count();
    this.logger.log(`UserProfile table has ${count} record(s). Seeding handled by DefaultUserSeeder.`);
  }
}