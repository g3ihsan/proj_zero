import { Module } from '@nestjs/common';
import { ManagersController } from '../../../controller/Company/Managers/managers.controller';
import { ManagersService } from '../../../service/Company/Managers/managers.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { MailgunService } from 'src/mailgun/mailgun.service';
import { UserProfileModule } from '../../UserProfile/user-profile.module';
import { Manager } from 'src/SuperAdmin/entity/manager.entity';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';
@Module({
  imports: [TypeOrmModule.forFeature([User, Manager, UserProfile]), UserProfileModule],
  controllers: [ManagersController],
  providers: [ManagersService, MailgunService],
  exports: [ManagersService],
})
export class ManagersModule {}
