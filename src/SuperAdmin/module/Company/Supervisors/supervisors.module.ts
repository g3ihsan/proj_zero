import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SupervisorsController } from 'src/SuperAdmin/controller/Company/Supervisors/supervisors.controller';
import { SupervisorsService } from 'src/SuperAdmin/service/Company/Supervisors/supervisors.service';
import { User } from 'src/SuperAdmin/entity/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [SupervisorsController],
  providers: [SupervisorsService],
})
export class SupervisoursModule {}
