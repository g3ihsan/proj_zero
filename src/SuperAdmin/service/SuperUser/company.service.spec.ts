import { Test, TestingModule } from '@nestjs/testing';
import { CompanyService } from './company.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Company } from '../../entity/company.entity';
import { User } from '../../entity/user.entity';
import {
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserProfileService } from '../UserProfile/user-profile.service';

jest.mock('bcrypt');

describe('CompanyService', () => {
  let service: CompanyService;

  const mockCompanyRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };

  const mockUserRepo = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    update: jest.fn(),
  };

  const mockUserProfileService = {
    createUserProfile: jest.fn(),
    syncFromCompany: jest.fn(),
    deleteUserProfile: jest.fn(),
  };

  const superAdmin = { role: 1, story_id: 'SUPER-001' };
  const nonSuperAdmin = { role: 2, story_id: 'COMP-001' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompanyService,
        { provide: getRepositoryToken(Company), useValue: mockCompanyRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: UserProfileService, useValue: mockUserProfileService },
      ],
    }).compile();

    service = module.get<CompanyService>(CompanyService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ═══════════════════════════════════════════════════════════════
  // CREATE
  // ═══════════════════════════════════════════════════════════════
  describe('create', () => {
    const dto = {
      companyName: 'ACME Corp',
      contactFirstName: 'Alice',
      contactLastName: 'Smith',
      contactEmail: 'alice@acme.com',
      contactPhone: '1234567890',
    } as any;

    it('should throw ForbiddenException if user is not SuperAdmin', async () => {
      await expect(service.create(dto, nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should create company and user, returning Story_id and password', async () => {
      mockCompanyRepo.find.mockResolvedValueOnce([{ Story_id: 'COMP-002' }]);
      const savedCompany = { id: 1, Story_id: 'COMP-003', ...dto };
      mockCompanyRepo.create.mockReturnValueOnce(savedCompany);
      mockCompanyRepo.save.mockResolvedValueOnce(savedCompany);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      const newUser = { id: 10 };
      mockUserRepo.create.mockReturnValueOnce(newUser);
      mockUserRepo.save.mockResolvedValueOnce(newUser);
      mockUserProfileService.createUserProfile.mockResolvedValueOnce({});

      const result = await service.create(dto, superAdmin);
      expect(result.message).toBe('Company & User created successfully');
      expect(result.Story_id).toBe('COMP-003');
      expect(result.originalPassword).toBeDefined();
    });

    it('should generate COMP-001 as the first Story_id when no companies exist', async () => {
      mockCompanyRepo.find.mockResolvedValueOnce([]); // no existing companies
      const savedCompany = { Story_id: 'COMP-001' };
      mockCompanyRepo.create.mockReturnValueOnce(savedCompany);
      mockCompanyRepo.save.mockResolvedValueOnce(savedCompany);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockUserRepo.create.mockReturnValueOnce({});
      mockUserRepo.save.mockResolvedValueOnce({});
      mockUserProfileService.createUserProfile.mockResolvedValueOnce({});

      const result = await service.create(dto, superAdmin);
      expect(result.Story_id).toBe('COMP-001');
    });

    it('should still succeed if user profile creation fails (non-blocking)', async () => {
      mockCompanyRepo.find.mockResolvedValueOnce([{ Story_id: 'COMP-001' }]);
      const savedCompany = { Story_id: 'COMP-002' };
      mockCompanyRepo.create.mockReturnValueOnce(savedCompany);
      mockCompanyRepo.save.mockResolvedValueOnce(savedCompany);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockUserRepo.create.mockReturnValueOnce({});
      mockUserRepo.save.mockResolvedValueOnce({});
      mockUserProfileService.createUserProfile.mockRejectedValueOnce(new Error('Profile fail'));

      const result = await service.create(dto, superAdmin);
      expect(result.message).toBe('Company & User created successfully');
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // GET ALL COMPANIES
  // ═══════════════════════════════════════════════════════════════
  describe('getAllCompanies', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.getAllCompanies(nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should return all companies ordered by Story_id', async () => {
      const companies = [{ Story_id: 'COMP-001' }, { Story_id: 'COMP-002' }];
      mockCompanyRepo.find.mockResolvedValueOnce(companies);

      const result = await service.getAllCompanies(superAdmin);
      expect(result).toEqual(companies);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // UPDATE COMPANY
  // ═══════════════════════════════════════════════════════════════
  describe('updateCompany', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(
        service.updateCompany('COMP-001', {}, nonSuperAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.updateCompany('BAD-ID', {}, superAdmin),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update company and sync user profile', async () => {
      const company = { Story_id: 'COMP-001', companyName: 'Old Name' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);
      const updated = { ...company, companyName: 'New Name' };
      mockCompanyRepo.save.mockResolvedValueOnce(updated);
      mockUserProfileService.syncFromCompany.mockResolvedValueOnce({});

      const result = await service.updateCompany(
        'COMP-001',
        { companyName: 'New Name' } as any,
        superAdmin,
      );
      expect(result.companyName).toBe('New Name');
    });

    it('should continue if profile sync fails (non-blocking)', async () => {
      const company = { Story_id: 'COMP-001', companyName: 'Old' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);
      mockCompanyRepo.save.mockResolvedValueOnce(company);
      mockUserProfileService.syncFromCompany.mockRejectedValueOnce(new Error('sync fail'));

      const result = await service.updateCompany('COMP-001', {}, superAdmin);
      expect(result).toBeDefined();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // DELETE COMPANY
  // ═══════════════════════════════════════════════════════════════
  describe('deleteCompany', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.deleteCompany('COMP-001', nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.deleteCompany('BAD-ID', superAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should delete company, user, and user profile', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ Story_id: 'COMP-001' });
      mockUserProfileService.deleteUserProfile.mockResolvedValueOnce({});
      mockUserRepo.delete.mockResolvedValueOnce({});
      mockCompanyRepo.delete.mockResolvedValueOnce({});

      const result = await service.deleteCompany('COMP-001', superAdmin);
      expect(result.message).toContain('deleted successfully');
      expect(mockCompanyRepo.delete).toHaveBeenCalledWith({ Story_id: 'COMP-001' });
      expect(mockUserRepo.delete).toHaveBeenCalledWith({ Story_id: 'COMP-001' });
    });

    it('should continue deletion even if user profile deletion fails', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ Story_id: 'COMP-001' });
      mockUserProfileService.deleteUserProfile.mockRejectedValueOnce(new Error('fail'));
      mockUserRepo.delete.mockResolvedValueOnce({});
      mockCompanyRepo.delete.mockResolvedValueOnce({});

      const result = await service.deleteCompany('COMP-001', superAdmin);
      expect(result.message).toContain('deleted successfully');
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // PASSWORD RESET
  // ═══════════════════════════════════════════════════════════════
  describe('companyPasswordReset', () => {
    const dto = { password: 'NewPass1', confirmPassword: 'NewPass1' } as any;

    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(
        service.companyPasswordReset('COMP-001', dto, nonSuperAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if passwords do not match', async () => {
      await expect(
        service.companyPasswordReset(
          'COMP-001',
          { password: 'Abc1', confirmPassword: 'Xyz2' } as any,
          superAdmin,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when user not found', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.companyPasswordReset('COMP-001', dto, superAdmin),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reset password successfully', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'COMP-001' });
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashed');
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyPasswordReset('COMP-001', dto, superAdmin);
      expect(result.message).toBe('Password updated successfully');
      expect(mockUserRepo.update).toHaveBeenCalledWith(
        { Story_id: 'COMP-001' },
        { password: 'newHashed' },
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // ACTIVATE / DEACTIVATE
  // ═══════════════════════════════════════════════════════════════
  describe('companyActivateDeactivate', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(
        service.companyActivateDeactivate('COMP-001', nonSuperAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when user not found', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.companyActivateDeactivate('BAD-ID', superAdmin),
      ).rejects.toThrow(NotFoundException);
    });

    it('should deactivate an active company user', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'COMP-001', isActive: true });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyActivateDeactivate('COMP-001', superAdmin);
      expect(result.status).toBe(false);
      expect(result.message).toContain('deactivated');
    });

    it('should activate a deactivated company user', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'COMP-001', isActive: false });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyActivateDeactivate('COMP-001', superAdmin);
      expect(result.status).toBe(true);
      expect(result.message).toContain('activated');
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // GET COMPANY BY STORY ID
  // ═══════════════════════════════════════════════════════════════
  describe('getCompanyByStoryId', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(
        service.getCompanyByStoryId('COMP-001', nonSuperAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.getCompanyByStoryId('BAD-ID', superAdmin),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return company and user details', async () => {
      const company = { Story_id: 'COMP-001', companyName: 'ACME' };
      const user = { Story_id: 'COMP-001', email: 'admin@acme.com' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);
      mockUserRepo.findOne.mockResolvedValueOnce(user);

      const result = await service.getCompanyByStoryId('COMP-001', superAdmin);
      expect(result.company).toEqual(company);
      expect(result.user).toEqual(user);
      expect(result.message).toBe('Company retrieved successfully');
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // PASSWORD GENERATOR
  // ═══════════════════════════════════════════════════════════════
  describe('generateStrongPassword', () => {
    it('should generate a password at least 8 characters long', () => {
      const pwd = service.generateStrongPassword();
      expect(pwd.length).toBeGreaterThanOrEqual(8);
    });

    it('should contain at least one uppercase letter', () => {
      const pwd = service.generateStrongPassword();
      expect(/[A-Z]/.test(pwd)).toBe(true);
    });

    it('should contain at least one lowercase letter', () => {
      const pwd = service.generateStrongPassword();
      expect(/[a-z]/.test(pwd)).toBe(true);
    });

    it('should contain at least one number', () => {
      const pwd = service.generateStrongPassword();
      expect(/[0-9]/.test(pwd)).toBe(true);
    });
  });
});