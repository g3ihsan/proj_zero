import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RolesGuard } from 'src/common/filters/roles.guard';
import { CreateUnitDto } from 'src/SuperAdmin/dto/login-user/Units/create-unit.dto';
import { GetUnitsQueryDto } from 'src/SuperAdmin/dto/login-user/Units/get-units-query.dto';
import { UpdateUnitDto } from 'src/SuperAdmin/dto/login-user/Units/update-unit.dto';
import { UnitsService } from 'src/SuperAdmin/service/Company/Units/units.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 2)
@Controller('units')
export class UnitsController {
  constructor(private readonly unitsService: UnitsService) {}

  @Post()
  create(@Body() dto: CreateUnitDto) {
    return this.unitsService.create(dto);
  }

  @Get()
  findAll(@Query() query: GetUnitsQueryDto) {
    return this.unitsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.unitsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUnitDto) {
    return this.unitsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.unitsService.remove(id);
  }
}
