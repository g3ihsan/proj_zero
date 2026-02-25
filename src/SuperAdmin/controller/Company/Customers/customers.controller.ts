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
import { CreateCustomerDto } from 'src/SuperAdmin/dto/login-user/Customers/create-customer.dto';
import { GetCustomersQueryDto } from 'src/SuperAdmin/dto/login-user/Customers/get-customers-query.dto';
import { GetJobsQueryDto } from 'src/SuperAdmin/dto/login-user/Jobs/get-jobs-query.dto';
import { UpdateCustomerDto } from 'src/SuperAdmin/dto/login-user/Customers/update-customer.dto';
import { CustomersService } from 'src/SuperAdmin/service/Company/Customers/customers.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 2, 3)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  create(@Body() dto: CreateCustomerDto, @Req() req: RequestWithUser) {
    return this.customersService.create(dto, req.user);
  }

  @Get()
  findAll(@Query() query: GetCustomersQueryDto, @Req() req: RequestWithUser) {
    return this.customersService.findAll(query, req.user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.customersService.findOne(id, req.user);
  }

  @Get(':id/jobs')
  findJobs(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: GetJobsQueryDto,
    @Req() req: RequestWithUser,
  ) {
    return this.customersService.findJobs(id, query, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCustomerDto,
    @Req() req: RequestWithUser,
  ) {
    return this.customersService.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.customersService.remove(id, req.user);
  }
}
