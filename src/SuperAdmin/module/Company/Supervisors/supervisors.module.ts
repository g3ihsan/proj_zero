import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SupervisorsController } from 'src/SuperAdmin/controller/Company/Supervisors/supervisors.controller';
import { SupervisorsService } from 'src/SuperAdmin/service/Company/Supervisors/supervisors.service';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { MailgunService } from 'src/mailgun/mailgun.service';
import { UserProfileModule } from '../../UserProfile/user-profile.module';
import { Supervisor } from 'src/SuperAdmin/entity/supervisor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Supervisor]), UserProfileModule],
  controllers: [SupervisorsController],
  providers: [SupervisorsService, MailgunService],
  exports: [SupervisorsService]
})
export class SupervisoursModule {}
