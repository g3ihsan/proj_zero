import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '../../entity/company.entity';
import { CompanyService } from '../../service/SuperUser/company.service';
import { CompanyController } from '../../controller/SuperUser/company.controller';
import { User } from '../../service/user-login.service';

@Module({
  imports: [TypeOrmModule.forFeature([Company, User])],
  controllers: [CompanyController],
  providers: [CompanyService],
})
export class CompanyModule {}
