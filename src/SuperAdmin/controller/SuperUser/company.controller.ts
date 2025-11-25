import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
  @Patch('update/:story_id')
  updateCompany(
    @Param('story_id') story_id: string,
    @Body() dto: Partial<CreateCompanyDto>,
    @Req() req,
  ) {
    return this.companyService.updateCompany(story_id, dto, req.user);
  }
  @UseGuards(JwtAuthGuard)
  @Delete('delete/:story_id')
  deleteCompany(@Param('story_id') story_id: string, @Req() req) {
    return this.companyService.deleteCompany(story_id, req.user);
  }

  // VIEW ALL COMPANIES
  // ===================================================
  @UseGuards(JwtAuthGuard)
  @Get('all')
  getAllCompanies(@Req() req) {
    return this.companyService.getAllCompanies(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('password/reset/:story_id')
  companyPasswordReset(
    @Param('story_id') story_id: string,
    @Body() dto: PasswordResetDto,
    @Req() req,
  ) {
    return this.companyService.companyPasswordReset(story_id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('status/:story_id')
  companyACtivateDeactivate(@Param('story_id') story_id: string, @Req() req) {
    return this.companyService.companyActivateDeactivate(story_id, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('get/:story_id')
  getOneCompany(@Param('story_id') story_id: string, @Req() req) {
    return this.companyService.getCompanyByStoryId(story_id, req.user);
  }
}
