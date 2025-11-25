import { Test, TestingModule } from '@nestjs/testing';
import { UserLoginController } from './user-login.controller';
import { UserLoginService } from '../service/user-login.service';
import { DashboardService } from '../service/Company/Dashboard/dashboard.service';
import { ManagerDashboardService } from '../service/Company/Managers/Dashboard/managerdashboard.service';
import { SupervisorsdashboardService } from '../service/Company/Supervisors/Dashboard/supervisorsdashboard.service';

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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserLoginController],
      providers: [
        { provide: UserLoginService, useValue: mockUserLoginService },
        { provide: DashboardService, useValue: mockDashboardService },
        {
          provide: ManagerDashboardService,
          useValue: mockManagerDashboardService,
        },
        {
          provide: SupervisorsdashboardService,
          useValue: mockSupervisorsDashboardService,
        },
      ],
    }).compile();

    controller = module.get<UserLoginController>(UserLoginController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
