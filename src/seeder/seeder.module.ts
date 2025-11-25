import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { Role } from '../SuperAdmin/entity/role.entity';
import { DefaultUserSeeder } from './default-user.seeder';
import { RoleSeeder } from './role.seeder';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role])],
  providers: [DefaultUserSeeder, RoleSeeder],
})
export class SeederModule {}
