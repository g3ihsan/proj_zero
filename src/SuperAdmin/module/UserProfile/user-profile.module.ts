import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserProfileController } from 'src/SuperAdmin/controller/UserProfile/user-profile.controller';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';
import { UserProfileService } from 'src/SuperAdmin/service/UserProfile/user-profile.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserProfile])],
  controllers: [UserProfileController],
  providers: [UserProfileService],
  exports: [UserProfileService],
})
export class UserProfileModule {}