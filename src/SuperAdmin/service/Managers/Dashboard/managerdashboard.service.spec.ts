import { Test, TestingModule } from '@nestjs/testing';
import { ManagerDashboardService } from './managerdashboard.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException } from '@nestjs/common';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';

describe('ManagerDashboardService', () => {
  let service: ManagerDashboardService;

  const mockCompanyRepo = { findOne: jest.fn() };
  const mockUserRepo = { count: jest.fn() };

  // ─── JWT user fixtures ───────────────────────────────────────────────────────
  const managerUser    = { id: 2, email: 'mgr@co.com', role: 3, comp_id: 5, story_id: 'MANA-001' };
  const companyAdmin   = { id: 1, email: 'admin@co.com', role: 2, comp_id: 5, story_id: 'COMP-001' };
  const supervisorUser = { id: 3, email: 'sup@co.com', role: 4, comp_id: 5, story_id: 'SUP-001' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManagerDashboardService,
        { provide: getRepositoryToken(Company), useValue: mockCompanyRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
      ],
    }).compile();

    service = module.get<ManagerDashboardService>(ManagerDashboardService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ═══════════════════════════════════════════════════════════════
  // GET MANAGER DASHBOARD
  // ═══════════════════════════════════════════════════════════════
  describe('getManagerDashboard', () => {
    it('should throw ForbiddenException for Company Admin (role 2)', async () => {
      await expect(service.getManagerDashboard(companyAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException for supervisor (role 4)', async () => {
      await expect(service.getManagerDashboard(supervisorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return manager dashboard for a valid manager user', async () => {
      const company = { id: 5, company_name: 'ACME Corp' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);
      mockUserRepo.count.mockResolvedValueOnce(25);

      const result = await service.getManagerDashboard(managerUser);

      expect(result.message).toBe('Manager Dashboard Loaded');
      expect(result.manager).toBe(managerUser.email);
      expect(result.companyId).toBe(managerUser.comp_id);
      expect(result.company).toBe('ACME Corp');
      expect(result.stats.totalUsers).toBe(25);
    });

    it('should look up company by comp_id (numeric id)', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ company_name: 'ACME' });
      mockUserRepo.count.mockResolvedValueOnce(0);

      await service.getManagerDashboard(managerUser);

      expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({ where: { id: managerUser.comp_id } });
    });

    it('should count all users scoped to the manager comp_id', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ company_name: 'ACME' });
      mockUserRepo.count.mockResolvedValueOnce(10);

      await service.getManagerDashboard(managerUser);

      expect(mockUserRepo.count).toHaveBeenCalledWith({ where: { comp_id: managerUser.comp_id } });
    });

    it('should return "N/A" for company name when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      mockUserRepo.count.mockResolvedValueOnce(0);

      const result = await service.getManagerDashboard(managerUser);
      expect(result.company).toBe('N/A');
    });

    it('should return totalUsers as 0 when no users exist in the company', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ company_name: 'ACME' });
      mockUserRepo.count.mockResolvedValueOnce(0);

      const result = await service.getManagerDashboard(managerUser);
      expect(result.stats.totalUsers).toBe(0);
    });
  });
});