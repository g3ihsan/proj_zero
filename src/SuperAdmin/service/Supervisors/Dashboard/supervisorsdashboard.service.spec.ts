import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsdashboardService } from './supervisorsdashboard.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException } from '@nestjs/common';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';

describe('SupervisorsdashboardService', () => {
  let service: SupervisorsdashboardService;

  const mockCompanyRepo = { findOne: jest.fn() };
  const mockUserRepo = { count: jest.fn() };

  const supervisorUser = { id: 3, email: 'sup@co.com', role: 4, comp_id: 5, story_id: 'SUP-001' };
  const companyAdmin   = { id: 1, email: 'admin@co.com', role: 2, comp_id: 5, story_id: 'COMP-001' };
  const managerUser    = { id: 2, email: 'mgr@co.com', role: 3, comp_id: 5, story_id: 'MANA-001' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupervisorsdashboardService,
        { provide: getRepositoryToken(Company), useValue: mockCompanyRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
      ],
    }).compile();

    service = module.get<SupervisorsdashboardService>(SupervisorsdashboardService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // GET SUPERVISOR DASHBOARD
  describe('getSupervisorDashboard', () => {
    it('should throw ForbiddenException for non-supervisor roles (Company Admin)', async () => {
      await expect(service.getSupervisorDashboard(companyAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException for manager (role 3)', async () => {
      await expect(service.getSupervisorDashboard(managerUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return supervisor dashboard for a valid supervisor user', async () => {
      const company = { id: 5, company_name: 'ACME Corp' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);
      mockUserRepo.count.mockResolvedValueOnce(20);

      const result = await service.getSupervisorDashboard(supervisorUser);

      expect(result.message).toBe('Supervisor Dashboard Loaded');
      expect(result.supervisor).toBe(supervisorUser.email);
      expect(result.companyId).toBe(supervisorUser.comp_id);
      expect(result.company).toBe('ACME Corp');
      expect(result.stats.totalUsers).toBe(20);
    });

    it('should look up company by comp_id (numeric id)', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ company_name: 'ACME' });
      mockUserRepo.count.mockResolvedValueOnce(0);

      await service.getSupervisorDashboard(supervisorUser);

      expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({ where: { id: supervisorUser.comp_id } });
    });

    it('should count all users scoped to the supervisor comp_id', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ company_name: 'ACME' });
      mockUserRepo.count.mockResolvedValueOnce(15);

      await service.getSupervisorDashboard(supervisorUser);

      expect(mockUserRepo.count).toHaveBeenCalledWith({ where: { comp_id: supervisorUser.comp_id } });
    });

    it('should return "N/A" for company name when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      mockUserRepo.count.mockResolvedValueOnce(0);

      const result = await service.getSupervisorDashboard(supervisorUser);
      expect(result.company).toBe('N/A');
    });

    it('should return totalUsers as 0 when no users exist in the company', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ company_name: 'ACME' });
      mockUserRepo.count.mockResolvedValueOnce(0);

      const result = await service.getSupervisorDashboard(supervisorUser);
      expect(result.stats.totalUsers).toBe(0);
    });
  });
});