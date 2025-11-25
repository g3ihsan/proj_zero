import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardController } from 'src/SuperAdmin/controller/Company/Dashboard/dashboard.controller';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { DashboardService } from 'src/SuperAdmin/service/Company/Dashboard/dashboard.service';
import { ManagerdashboardModule } from '../../Managers/Dashboard/managerdashboard.module';

@Module({
  imports: [TypeOrmModule.forFeature([Company, User]), ManagerdashboardModule],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashbordModule {}
