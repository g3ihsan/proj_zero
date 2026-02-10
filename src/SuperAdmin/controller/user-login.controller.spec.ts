import { Test, TestingModule } from '@nestjs/testing';
import { UserLoginController } from './user-login.controller';
import { UserLoginService } from '../service/user-login.service';
import { DashboardService } from '../service/Company/Dashboard/dashboard.service';
import { ManagerDashboardService } from '../service/Managers/Dashboard/managerdashboard.service';
import { SupervisorsdashboardService } from '../service/Supervisors/Dashboard/supervisorsdashboard.service';
import { UnauthorizedException, ExecutionContext } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

describe('UserLoginController', () => {
  let controller: UserLoginController;

  const mockUserLoginService = {
    validateUser: jest.fn(),
    login: jest.fn(),
    decodeToken: jest.fn(),
    refreshToken: jest.fn(),
    logout: jest.fn(),
  };

  const mockDashboardService = {
    getCompanyDashboard: jest.fn(),
  };

  const mockManagerDashboardService = {
    getManagerDashboard: jest.fn(),
  };

  const mockSupervisorsDashboardService = {
    getSupervisorDashboard: jest.fn(),
  };

  const mockJwtAuthGuard = {
    canActivate: jest.fn((context: ExecutionContext) => true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserLoginController],
      providers: [
        { provide: UserLoginService, useValue: mockUserLoginService },
        { provide: DashboardService, useValue: mockDashboardService },
        { provide: ManagerDashboardService, useValue: mockManagerDashboardService },
        { provide: SupervisorsdashboardService, useValue: mockSupervisorsDashboardService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(mockJwtAuthGuard)
      .compile();

    controller = module.get<UserLoginController>(UserLoginController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ---------------- LOGIN ----------------
  describe('userlogin', () => {
    const res: any = { cookie: jest.fn() };
    const req: any = {};

    it('should login successfully and set refresh cookie', async () => {
      const loginDto = { email: 'test@mail.com', password: 'pass' };

      mockUserLoginService.validateUser.mockResolvedValue({ id: 1 });
      mockUserLoginService.login.mockResolvedValue({
        accessToken: 'access123',
        refreshToken: 'refresh123',
      });

      const result = await controller.userlogin(loginDto as any, res, req);

      expect(result).toEqual({
        message: 'Login successful',
        access_token: 'access123',
      });

      expect(res.cookie).toHaveBeenCalledWith(
        'refresh_token',
        'refresh123',
        expect.objectContaining({ httpOnly: true }),
      );
    });

    it('should throw if credentials are invalid', async () => {
      mockUserLoginService.validateUser.mockResolvedValue(null);

      await expect(
        controller.userlogin({ email: 'x', password: 'y' } as any, res, req),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  // ---------------- REFRESH ----------------
  describe('refresh', () => {
    it('should refresh token successfully', async () => {
      const req: any = {
        cookies: { refresh_token: 'refresh123' },
      };

      mockUserLoginService.decodeToken.mockReturnValue({ sub: 1 });
      mockUserLoginService.refreshToken.mockResolvedValue({
        accessToken: 'newAccess',
      });

      const result = await controller.refresh(req);

      expect(result).toEqual({ access_token: 'newAccess' });
      expect(mockUserLoginService.refreshToken).toHaveBeenCalledWith(
        1,
        'refresh123',
      );
    });

    it('should throw if refresh token missing', async () => {
      await expect(controller.refresh({ cookies: {} })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw if token invalid', async () => {
      const req: any = { cookies: { refresh_token: 'bad' } };
      mockUserLoginService.decodeToken.mockReturnValue(null);

      await expect(controller.refresh(req)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  // ---------------- LOGOUT ----------------
  describe('logout', () => {
    it('should logout and clear cookie', async () => {
      const req: any = { cookies: { refresh_token: 'refresh123' } };
      const res: any = { clearCookie: jest.fn() };

      mockUserLoginService.decodeToken.mockReturnValue({ sub: 1 });

      const result = await controller.logout(req, res);

      expect(mockUserLoginService.logout).toHaveBeenCalledWith(1);
      expect(res.clearCookie).toHaveBeenCalled();
      expect(result).toEqual({ message: 'Logged out successfully' });
    });
  });

  // ---------------- DASHBOARD ----------------
  describe('getDashboard', () => {
   it('should return super admin dashboard response', async () => {
  const req: any = { user: { role: 1, name: 'Admin' } };

  const result = await controller.getDashboard(req);

  expect(result).toEqual({
    message: 'Dashboard Authorized',
    user: req.user,
  });
});


    it('should call company dashboard for role 2', async () => {
      const req: any = { user: { role: 2 } };
      mockDashboardService.getCompanyDashboard.mockReturnValue('companyDash');

      const result = controller.getDashboard(req);

      expect(result).toBe('companyDash');
    });

    it('should call manager dashboard for role 3', () => {
      const req: any = { user: { role: 3 } };
      mockManagerDashboardService.getManagerDashboard.mockReturnValue('managerDash');

      const result = controller.getDashboard(req);

      expect(result).toBe('managerDash');
    });

    it('should call supervisor dashboard for role 4', () => {
      const req: any = { user: { role: 4 } };
      mockSupervisorsDashboardService.getSupervisorDashboard.mockReturnValue('superDash');

      const result = controller.getDashboard(req);

      expect(result).toBe('superDash');
    });
  });
});
