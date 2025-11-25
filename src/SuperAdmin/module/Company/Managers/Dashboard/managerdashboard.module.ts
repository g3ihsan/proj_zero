import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ManagerDashboardController } from 'src/SuperAdmin/controller/Company/Managers/Dashboard/manager-dashboard.controller';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { ManagerDashboardService } from 'src/SuperAdmin/service/Company/Managers/Dashboard/managerdashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([Company, User])],
  controllers: [ManagerDashboardController],
  providers: [ManagerDashboardService],
  exports: [ManagerDashboardService],
})
export class ManagerdashboardModule {}
