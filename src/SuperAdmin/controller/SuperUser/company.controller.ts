import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { CreateCompanyDto } from 'src/SuperAdmin/dto/login-user/create-company.dto';
import { CompanyService } from '../../service/SuperUser/company.service';
import { PasswordResetDto } from '../../dto/login-user/passwordreset.dto';

@Controller('company')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  @UseGuards(JwtAuthGuard)
  @Post('create')
  createCompany(@Body() dto: CreateCompanyDto, @Req() req) {
    return this.companyService.create(dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('all')
  getAllCompanies(@Req() req) {
    return this.companyService.getAllCompanies(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('deleted')
  getDeletedCompanies(@Req() req) {
    return this.companyService.getDeletedCompanies(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getOneCompany(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.companyService.getCompanyById(id, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  updateCompany(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: Partial<CreateCompanyDto>,
    @Req() req,
  ) {
    return this.companyService.updateCompany(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  deleteCompany(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.companyService.deleteCompany(id, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/password-reset')
  companyPasswordReset(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PasswordResetDto,
    @Req() req,
  ) {
    return this.companyService.companyPasswordReset(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/status')
  companyActivateDeactivate(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.companyService.companyActivateDeactivate(id, req.user);
  }
}