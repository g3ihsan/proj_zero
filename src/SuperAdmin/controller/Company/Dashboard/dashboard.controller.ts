import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';
import { DashboardService } from 'src/SuperAdmin/service/Company/Dashboard/dashboard.service';

@Controller('company')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  // GET COMPANY DASHBOARD
  @UseGuards(JwtAuthGuard)
  @Get('dashboard')
  getDashboard(@Req() req: RequestWithUser) {
    return this.dashboardService.getCompanyDashboard(req.user);
  }
}
