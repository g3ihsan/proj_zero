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
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RolesGuard } from 'src/common/filters/roles.guard';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';
import { AttachCustomerDto } from 'src/SuperAdmin/dto/login-user/Jobs/attach-customer.dto';
import { AssignSupervisorsDto } from 'src/SuperAdmin/dto/login-user/Jobs/assign-supervisors.dto';
import { CreateJobDto } from 'src/SuperAdmin/dto/login-user/Jobs/create-job.dto';
import { GetJobsQueryDto } from 'src/SuperAdmin/dto/login-user/Jobs/get-jobs-query.dto';
import { UpdateJobDto } from 'src/SuperAdmin/dto/login-user/Jobs/update-job.dto';
import { JobsService } from 'src/SuperAdmin/service/Company/Jobs/jobs.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 2, 3)
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  create(@Body() dto: CreateJobDto, @Req() req: RequestWithUser) {
    return this.jobsService.create(dto, req.user);
  }

  @Get()
  findAll(@Query() query: GetJobsQueryDto, @Req() req: RequestWithUser) {
    return this.jobsService.findAll(query, req.user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.jobsService.findOne(id, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateJobDto,
    @Req() req: RequestWithUser,
  ) {
    return this.jobsService.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.jobsService.remove(id, req.user);
  }

  @Post(':id/supervisors')
  assignSupervisors(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignSupervisorsDto,
    @Req() req: RequestWithUser,
  ) {
    return this.jobsService.assignSupervisors(id, dto, req.user);
  }

  @Post(':id/customer')
  attachCustomer(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AttachCustomerDto,
    @Req() req: RequestWithUser,
  ) {
    return this.jobsService.attachCustomer(id, dto, req.user);
  }

  @Get(':id/logs')
  logs(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.jobsService.getLogs(id, req.user);
  }
}
