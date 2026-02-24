import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '../../entity/company.entity';
import { CompanyService } from '../../service/SuperUser/company.service';
import { CompanyController } from '../../controller/SuperUser/company.controller';
import { User } from '../../service/user-login.service';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';
import { Manager } from 'src/SuperAdmin/entity/manager.entity';
import { Supervisor } from 'src/SuperAdmin/entity/supervisor.entity';
import { InventoryItem } from 'src/SuperAdmin/entity/inventory-item.entity';
import { InventoryCategory } from 'src/SuperAdmin/entity/inventory-category.entity';
import { InventoryLog } from 'src/SuperAdmin/entity/inventory-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Company,
      User,
      UserProfile,
      Manager,
      Supervisor,
      InventoryItem,
      InventoryCategory,
      InventoryLog,
    ]),
  ],
  controllers: [CompanyController],
  providers: [CompanyService],
})
export class CompanyModule {}
