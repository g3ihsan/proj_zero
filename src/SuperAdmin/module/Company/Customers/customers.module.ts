import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomersController } from 'src/SuperAdmin/controller/Company/Customers/customers.controller';
import { Customer } from 'src/SuperAdmin/entity/customer.entity';
import { JobCustomer } from 'src/SuperAdmin/entity/job-customer.entity';
import { Job } from 'src/SuperAdmin/entity/job.entity';
import { CustomersService } from 'src/SuperAdmin/service/Company/Customers/customers.service';

@Module({
  imports: [TypeOrmModule.forFeature([Customer, JobCustomer, Job])],
  controllers: [CustomersController],
  providers: [CustomersService],
  exports: [CustomersService],
})
export class CustomersModule {}
