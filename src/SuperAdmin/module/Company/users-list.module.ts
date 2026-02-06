import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../../entity/user.entity';
import { UsersListController } from '../../controller/Company/users-list.controller';
import { UsersListService } from '../../service/Company/users-list.service';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [UsersListController],
  providers: [UsersListService],
  exports: [UsersListService],
})
export class UsersListModule {}