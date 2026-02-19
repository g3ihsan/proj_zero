import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../../entity/user.entity';
import { UsersListController } from '../../controller/Company/users-list.controller';
import { UsersListService } from '../../service/Company/users-list.service';
import { Manager } from 'src/SuperAdmin/entity/manager.entity';
import { Supervisor } from 'src/SuperAdmin/entity/supervisor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Manager, Supervisor])],
  controllers: [UsersListController],
  providers: [UsersListService],
  exports: [UsersListService],
})
export class UsersListModule {}