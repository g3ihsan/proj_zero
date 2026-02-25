import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UnitsController } from 'src/SuperAdmin/controller/Company/Units/units.controller';
import { Unit } from 'src/SuperAdmin/entity/unit.entity';
import { UnitsService } from 'src/SuperAdmin/service/Company/Units/units.service';

@Module({
  imports: [TypeOrmModule.forFeature([Unit])],
  controllers: [UnitsController],
  providers: [UnitsService],
  exports: [UnitsService],
})
export class UnitsModule {}
