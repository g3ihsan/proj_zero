import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobsController } from 'src/SuperAdmin/controller/Company/Jobs/jobs.controller';
import { Customer } from 'src/SuperAdmin/entity/customer.entity';
import { JobCustomer } from 'src/SuperAdmin/entity/job-customer.entity';
import { JobLog } from 'src/SuperAdmin/entity/job-log.entity';
import { JobSupervisor } from 'src/SuperAdmin/entity/job-supervisor.entity';
import { Job } from 'src/SuperAdmin/entity/job.entity';
import { Manager } from 'src/SuperAdmin/entity/manager.entity';
import { Supervisor } from 'src/SuperAdmin/entity/supervisor.entity';
import { JobsService } from 'src/SuperAdmin/service/Company/Jobs/jobs.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Job,
      Manager,
      Supervisor,
      Customer,
      JobSupervisor,
      JobCustomer,
      JobLog,
    ]),
  ],
  controllers: [JobsController],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}
