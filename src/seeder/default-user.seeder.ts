import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from 'src/SuperAdmin/entity/user.entity';
import * as bcrypt from 'bcrypt';

@Injectable()
export class DefaultUserSeeder implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
  ) {}

  async onModuleInit() {
    const existing = await this.userRepo.findOne({
      where: { email: 'admin@system.com' },
    });

    if (existing) {
      return;
    }

    const hashed = await bcrypt.hash('Admin@123', 10);

    await this.userRepo.save({
      user: 'AUTH-002',
      email: 'admin@system.com',
      name: "Super Admin",
      password: hashed,
      role: 1,
      isActive: true,
    });
  }
}
