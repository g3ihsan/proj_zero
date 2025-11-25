import { Test, TestingModule } from '@nestjs/testing';
import { ManagerDashboardService } from './managerdashboard.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { ForbiddenException } from '@nestjs/common';

describe('ManagerDashboardService', () => {
  let service: ManagerDashboardService;

  // ------------------------------
  // MOCK REPOSITORIES
  // ------------------------------
  const mockCompanyRepo = {
    findOne: jest.fn(),
  };

  const mockUserRepo = {
    count: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManagerDashboardService,
        {
          provide: getRepositoryToken(Company),
          useValue: mockCompanyRepo,
        },
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepo,
        },
      ],
    }).compile();

    service = module.get<ManagerDashboardService>(ManagerDashboardService);

    jest.clearAllMocks();
  });

  // -----------------------------------------------------
  // BASIC TEST
  // -----------------------------------------------------
  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // -----------------------------------------------------
  // TEST: FORBIDDEN ROLE
  // -----------------------------------------------------
  it('should throw ForbiddenException if user role is not Manager (3)', async () => {
    const fakeJwtUser = {
      role: 2,
      Story_id: 10,
      email: 'abc@example.com',
    };

    await expect(service.getManagerDashboard(fakeJwtUser)).rejects.toThrow(
      ForbiddenException,
    );
  });

  // -----------------------------------------------------
  // TEST: RETURNS DASHBOARD DATA
  // -----------------------------------------------------
  it('should return manager dashboard data', async () => {
    const fakeJwtUser = {
      role: 3,
      Story_id: 10,
      email: 'manager@example.com',
    };

    mockCompanyRepo.findOne.mockResolvedValue({
      companyName: 'Tech Corp',
    });

    mockUserRepo.count.mockResolvedValue(15);

    const result = await service.getManagerDashboard(fakeJwtUser);

    expect(result).toEqual({
      message: 'Manager Dashboard Loaded',
      manager: 'manager@example.com',
      company: 'Tech Corp',
      stats: {
        totalUsers: 15,
      },
    });

    expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({
      where: { Story_id: 10 },
    });

    expect(mockUserRepo.count).toHaveBeenCalledWith({
      where: { Story_id: 10 },
    });
  });

  // -----------------------------------------------------
  // TEST: COMPANY NOT FOUND
  // -----------------------------------------------------
  it('should return company = "N/A" if no company found', async () => {
    const fakeJwtUser = {
      role: 3,
      Story_id: 10,
      email: 'manager@example.com',
    };

    mockCompanyRepo.findOne.mockResolvedValue(null); // company not found
    mockUserRepo.count.mockResolvedValue(8);

    const result = await service.getManagerDashboard(fakeJwtUser);

    expect(result.company).toBe('N/A');
    expect(result.stats.totalUsers).toBe(8);
  });
});
