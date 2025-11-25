import { Module } from '@nestjs/common';
import { UserLoginController } from 'src/SuperAdmin/controller/user-login.controller';
import { JwtTokenModule } from 'src/jwt/jwt.module';
import { UserLoginService } from 'src/SuperAdmin/service/user-login.service';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompanyModule } from './SuperUser/company.module';
import { Role } from 'src/SuperAdmin/entity/role.entity';
import { DashbordModule } from './Company/Dashboard/dashbord.module';
import { ManagerdashboardModule } from './Company/Managers/Dashboard/managerdashboard.module';
import { SupervisorsdashboardModule } from './Company/Supervisors/Dashboard/supervisorsdashboard.module';
import { PasswordResetToken } from '../entity/password-reset-token.entity';
import { PasswordresetModule } from './passwordreset.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Company, Role, PasswordResetToken]),
    JwtTokenModule,
    CompanyModule,
    DashbordModule,
    ManagerdashboardModule,
    SupervisorsdashboardModule,
    PasswordresetModule,
  ],
  controllers: [UserLoginController],
  providers: [UserLoginService],
  exports: [UserLoginService],
})
export class UserLoginModule {}
