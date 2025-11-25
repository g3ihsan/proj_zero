import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SupervisorsdashboardController } from 'src/SuperAdmin/controller/Company/Supervisors/Dashbord/supervisorsdashboard.controller';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { SupervisorsdashboardService } from 'src/SuperAdmin/service/Company/Supervisors/Dashboard/supervisorsdashboard.service';
import { User } from 'src/SuperAdmin/entity/user.entity';
@Module({
  imports: [
    TypeOrmModule.forFeature([Company, User]), // <-- REQUIRED
  ],
  controllers: [SupervisorsdashboardController],
  providers: [SupervisorsdashboardService],
  exports: [SupervisorsdashboardService],
})
export class SupervisorsdashboardModule {}
