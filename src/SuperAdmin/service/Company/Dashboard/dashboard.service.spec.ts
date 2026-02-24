import { Test, TestingModule } from '@nestjs/testing';
import { DashboardService } from './dashboard.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';

describe('DashboardService', () => {
  let service: DashboardService;

  const mockCompanyRepo = { findOne: jest.fn() };
  const mockUserRepo = { count: jest.fn() };

  const jwtUser = {
    id: 10,
    email: 'admin@company.com',
    role: 2,
    story_id: 'COMP-001',
    comp_id: 5,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: getRepositoryToken(Company), useValue: mockCompanyRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // GET COMPANY DASHBOARD
  describe('getCompanyDashboard', () => {
    beforeEach(() => {
      mockUserRepo.count
        .mockResolvedValueOnce(3)   // totalManagers (role 3)
        .mockResolvedValueOnce(5)   // totalSupervisors (role 4)
        .mockResolvedValueOnce(10)  // totalEmployees (role 5)
        .mockResolvedValueOnce(12)  // activeUsers (status true)
        .mockResolvedValueOnce(6);  // inactiveUsers (status false)
    });

    it('should return dashboard statistics for the requesting company', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ id: 5, story_id: 'COMP-001', company_name: 'ACME' });

      const result = await service.getCompanyDashboard(jwtUser);

      expect(result.statistics.managers).toBe(3);
      expect(result.statistics.supervisors).toBe(5);
      expect(result.statistics.employees).toBe(10);
      expect(result.statistics.activeUsers).toBe(12);
      expect(result.statistics.inactiveUsers).toBe(6);
      expect(result.statistics.companyId).toBe(5);
    });

    it('should scope all user counts to the requesting company via comp_id', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({});

      await service.getCompanyDashboard(jwtUser);

      expect(mockUserRepo.count).toHaveBeenCalledWith({ where: { role: 3, comp_id: 5 } });
      expect(mockUserRepo.count).toHaveBeenCalledWith({ where: { role: 4, comp_id: 5 } });
      expect(mockUserRepo.count).toHaveBeenCalledWith({ where: { role: 5, comp_id: 5 } });
      expect(mockUserRepo.count).toHaveBeenCalledWith({ where: { status: true, comp_id: 5 } });
      expect(mockUserRepo.count).toHaveBeenCalledWith({ where: { status: false, comp_id: 5 } });
    });

    it('should return the company details in the response', async () => {
      const company = { id: 5, story_id: 'COMP-001', company_name: 'ACME Corp' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);

      const result = await service.getCompanyDashboard(jwtUser);
      expect(result.company).toEqual(company);
    });

    it('should return empty company object when company is not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);

      const result = await service.getCompanyDashboard(jwtUser);
      expect(result.company).toEqual({});
    });

    it('should include the success message in the response', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({});

      const result = await service.getCompanyDashboard(jwtUser);
      expect(result.message).toBe('Company dashboard fetched successfully');
    });

    it('should look up company by story_id from jwtUser', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({});

      await service.getCompanyDashboard(jwtUser);
      expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({
        where: { story_id: jwtUser.story_id },
      });
    });
  });
});