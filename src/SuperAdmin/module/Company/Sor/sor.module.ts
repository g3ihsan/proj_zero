import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SorController } from 'src/SuperAdmin/controller/Company/Sor/sor.controller';
import { Job } from 'src/SuperAdmin/entity/job.entity';
import { SorItem } from 'src/SuperAdmin/entity/sor-item.entity';
import { SorSection } from 'src/SuperAdmin/entity/sor-section.entity';
import { SorSubsection } from 'src/SuperAdmin/entity/sor-subsection.entity';
import { Sor } from 'src/SuperAdmin/entity/sor.entity';
import { Unit } from 'src/SuperAdmin/entity/unit.entity';
import { SorService } from 'src/SuperAdmin/service/Company/Sor/sor.service';

@Module({
  imports: [TypeOrmModule.forFeature([Sor, SorSection, SorSubsection, SorItem, Job, Unit])],
  controllers: [SorController],
  providers: [SorService],
  exports: [SorService],
})
export class SorModule {}
