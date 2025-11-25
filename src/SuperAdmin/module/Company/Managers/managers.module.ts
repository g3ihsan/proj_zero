import { Module } from '@nestjs/common';
import { ManagersController } from '../../../controller/Company/Managers/managers.controller';
import { ManagersService } from '../../../service/Company/Managers/managers.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/SuperAdmin/entity/user.entity';
@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [ManagersController],
  providers: [ManagersService],
})
export class ManagersModule {}
