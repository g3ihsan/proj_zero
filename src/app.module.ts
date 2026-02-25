import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserLoginModule } from './SuperAdmin/module/user-login.module';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { SeederModule } from './seeder/seeder.module';
import { CompanyModule } from './SuperAdmin/module/SuperUser/company.module';
import { ManagersModule } from './SuperAdmin/module/Company/Managers/managers.module';
import { SupervisoursModule } from './SuperAdmin/module/Company/Supervisors/supervisors.module';
import { DashbordModule } from './SuperAdmin/module/Company/Dashboard/dashbord.module';
import { SupervisorsdashboardModule } from './SuperAdmin/module/SuperUser/Dashboard/supervisorsdashboard.module';
import { ManagerdashboardModule } from './SuperAdmin/module/Managers/Dashboard/managerdashboard.module';
import { PasswordresetModule } from './SuperAdmin/module/passwordreset.module';
import { UsersListModule } from './SuperAdmin/module/Company/users-list.module';
import { CommonModule } from './common/common.module';
import { InventoryModule } from './SuperAdmin/module/Company/Inventory/inventory.module';
import { CategoryModule } from './SuperAdmin/module/Company/Category/category.module';
import { UserProfileModule } from './SuperAdmin/module/UserProfile/user-profile.module';
import { UnitsModule } from './SuperAdmin/module/Company/Units/units.module';
import { CustomersModule } from './SuperAdmin/module/Company/Customers/customers.module';
import { JobsModule } from './SuperAdmin/module/Company/Jobs/jobs.module';
import { SorModule } from './SuperAdmin/module/Company/Sor/sor.module';
import { SorTemplateModule } from './SuperAdmin/module/Company/SorTemplate/sor-template.module';
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 60, // seconds
          limit: 20,
        },
      ],
    }),
    DatabaseModule,
    CommonModule,
    UserLoginModule,
    SeederModule,
    CompanyModule,
    ManagersModule,
    SupervisoursModule,
    DashbordModule,
    ManagersModule,
    ManagerdashboardModule,
    SupervisorsdashboardModule,
    PasswordresetModule,
    UsersListModule,
    CategoryModule,
    InventoryModule,
    UserProfileModule,
    UnitsModule,
    CustomersModule,
    JobsModule,
    SorModule,
    SorTemplateModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
