import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { Role } from '../SuperAdmin/entity/role.entity';
import { DefaultUserSeeder } from './default-user.seeder';
import { RoleSeeder } from './role.seeder';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';
import { UserProfileSeeder } from './user-profile.seeder';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role, UserProfile])],
  providers: [DefaultUserSeeder, RoleSeeder, UserProfileSeeder],
  exports: [DefaultUserSeeder, RoleSeeder, UserProfileSeeder],
})
export class SeederModule {}
