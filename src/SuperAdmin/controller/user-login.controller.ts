import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { LoginUserDto } from 'src/SuperAdmin/dto/login-user/login-user.dto';
import { UserLoginService } from 'src/SuperAdmin/service/user-login.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { DashboardService } from '../service/Company/Dashboard/dashboard.service';
import { ManagerDashboardService } from '../service/Managers/Dashboard/managerdashboard.service';
import { SupervisorsdashboardService } from '../service/Supervisors/Dashboard/supervisorsdashboard.service';
@Controller('auth')
export class UserLoginController {
  constructor(
    private readonly userLoginService: UserLoginService,
    private readonly dashboardService: DashboardService,
    private readonly managerDashboardService: ManagerDashboardService,
    private readonly supervisorsDashboadService: SupervisorsdashboardService,
  ) {}

  // ---------------------------------
  // LOGIN
  // ---------------------------------
  @Post('login')
  async userlogin(
    @Body() loginDto: LoginUserDto,
    @Res({ passthrough: true }) res: Response,
    @Req() req: Request,
  ) {
    const user = await this.userLoginService.validateUser(
      loginDto.email,
      loginDto.password,
      req,
    );

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const token = await this.userLoginService.login(user);

    //Store refresh token in cookies
    res.cookie('refresh_token', token.refreshToken, {
      httpOnly: true,
      secure: false, //MUST be false on HTTP
      sameSite: 'lax', //works for same-site IP-to-IP requests
      path: '/auth/refresh',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return {
      message: 'Login successful',
      access_token: token.accessToken,
    };
  }

  // ---------------------------------
  // REFRESH USING COOKIE
  // ---------------------------------
  @Post('refresh')
  async refresh(@Req() req: any) {
    const refreshToken: string | undefined = req.cookies?.refresh_token;

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    // Safe decode
    const decoded = this.userLoginService.decodeToken(refreshToken);
    if (!decoded || typeof decoded.sub !== 'number') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokens = await this.userLoginService.refreshToken(
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      decoded.sub,
      refreshToken,
    );

    if (!tokens) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return { access_token: tokens.accessToken };
  }

  // ---------------------------------
  // LOGOUT
  // ---------------------------------
  @Post('logout')
  async logout(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    const refreshToken: string | undefined = req.cookies?.refresh_token;

    if (refreshToken) {
      const decoded = this.userLoginService.decodeToken(refreshToken);
      if (decoded && typeof decoded.sub === 'number') {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        await this.userLoginService.logout(decoded.sub);
      }
    }

    res.clearCookie('refresh_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/refresh',
    });

    return { message: 'Logged out successfully' };
  }

  // ---------------------------------
  // DASHBOARD
  // ---------------------------------
  @UseGuards(JwtAuthGuard)
  @Get('dashboard')
  getDashboard(@Req() req: any) {
    if (req.user.role == 1) {
      return {
        message: 'Dashboard Authorized',
        user: req.user,
      };
    } else if (req.user.role == 2) {
      return this.dashboardService.getCompanyDashboard(req.user);
    } else if (req.user.role == 3) {
      return this.managerDashboardService.getManagerDashboard(req.user);
    } else if (req.user.role == 4) {
      return this.supervisorsDashboadService.getSupervisorDashboard(req.user);
    }

    // return {
    //   message: 'Dashboard Authorized',
    //   user: req.user,
    // };
  }
}
