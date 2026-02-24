import { Test, TestingModule } from '@nestjs/testing';
import { CompanyService } from './company.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Company } from '../../entity/company.entity';
import { User } from '../../entity/user.entity';
import { UserProfile } from '../../entity/user-profile.entity';
import { Manager } from '../../entity/manager.entity';
import { Supervisor } from '../../entity/supervisor.entity';
import { InventoryItem } from '../../entity/inventory-item.entity';
import { InventoryCategory } from '../../entity/inventory-category.entity';
import { InventoryLog } from '../../entity/inventory-log.entity';
import {
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';

jest.mock('bcrypt');

describe('CompanyService', () => {
  let service: CompanyService;

  const mockCompanyRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockUserRepo = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };

  const mockUserProfileRepo = { update: jest.fn() };
  const mockManagerRepo = {};
  const mockSupervisorRepo = {};
  const mockInventoryItemRepo = {};
  const mockInventoryCategoryRepo = {};
  const mockInventoryLogRepo = {};

  const mockEntityManager = {
    find: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
    create: jest.fn((_, data) => data),
    createQueryBuilder: jest.fn(),
  };

  function makeMockQbChain(resolveValue: any = null) {
    const qb: any = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      withDeleted: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({}),
      getOne: jest.fn().mockResolvedValue(resolveValue),
    };
    return qb;
  }

  const mockDataSource = {
    transaction: jest.fn((cb) => cb(mockEntityManager)),
  };

  const superAdmin = { role: 1, story_id: 'SUPER-001' };
  const nonSuperAdmin = { role: 2, comp_id: 1 };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompanyService,
        { provide: getRepositoryToken(Company), useValue: mockCompanyRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: getRepositoryToken(UserProfile), useValue: mockUserProfileRepo },
        { provide: getRepositoryToken(Manager), useValue: mockManagerRepo },
        { provide: getRepositoryToken(Supervisor), useValue: mockSupervisorRepo },
        { provide: getRepositoryToken(InventoryItem), useValue: mockInventoryItemRepo },
        { provide: getRepositoryToken(InventoryCategory), useValue: mockInventoryCategoryRepo },
        { provide: getRepositoryToken(InventoryLog), useValue: mockInventoryLogRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<CompanyService>(CompanyService);
    jest.clearAllMocks();

    mockDataSource.transaction.mockImplementation((cb) => cb(mockEntityManager));
    mockEntityManager.find.mockResolvedValue([]);
    mockEntityManager.findOne.mockResolvedValue(null);
    mockEntityManager.save.mockResolvedValue({});
    mockEntityManager.update.mockResolvedValue({});
    mockEntityManager.create.mockImplementation((_, data) => data);
    mockEntityManager.createQueryBuilder.mockReturnValue(makeMockQbChain());
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // CREATE COMPANY
  describe('create', () => {
    const dto = {
      company_name: 'ACME Corp',
      contact_first_name: 'Alice',
      contact_last_name: 'Smith',
      contact_email: 'alice@acme.com',
      contact_phone: '1234567890',
    } as any;

    function mockCreateQb(deletedCompany: any = null, activeCompany: any = null) {
      mockCompanyRepo.createQueryBuilder.mockReturnValueOnce(makeMockQbChain(deletedCompany));
      mockCompanyRepo.findOne.mockResolvedValueOnce(activeCompany);
    }

    it('should throw ForbiddenException if user is not SuperAdmin', async () => {
      await expect(service.create(dto, nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException if a non-deleted company already uses the email', async () => {
      mockCompanyRepo.createQueryBuilder.mockReturnValueOnce(makeMockQbChain(null));
      mockCompanyRepo.findOne.mockResolvedValueOnce({ id: 99, contact_email: dto.contact_email });

      await expect(service.create(dto, superAdmin)).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if an active user account already uses the email', async () => {
      mockCompanyRepo.createQueryBuilder.mockReturnValueOnce(makeMockQbChain(null));
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);      
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 5, email: dto.contact_email }); 

      await expect(service.create(dto, superAdmin)).rejects.toThrow(ConflictException);
    });

    it('should create company, user, and user profile successfully', async () => {
      mockCompanyRepo.createQueryBuilder.mockReturnValueOnce(makeMockQbChain(null));
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);    
      mockUserRepo.findOne.mockResolvedValueOnce(null);       
      mockCompanyRepo.find.mockResolvedValueOnce([{ id: 2, story_id: 'COMP-002' }]);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      const savedCompany = { id: 3, story_id: 'COMP-003' };
      mockEntityManager.findOne.mockResolvedValue(null);
      mockEntityManager.save
        .mockResolvedValueOnce(savedCompany)                 
        .mockResolvedValueOnce({ id: 10, email: dto.contact_email }) 
        .mockResolvedValueOnce({});                          

      const result = await service.create(dto, superAdmin);
      expect(result.message).toBe('Company & User created successfully');
      expect(result.story_id).toBe('COMP-003');
      expect(result.originalPassword).toBeDefined();
    });

    it('should generate COMP-001 as the first story_id when no companies exist', async () => {
      mockCompanyRepo.createQueryBuilder.mockReturnValueOnce(makeMockQbChain(null));
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockCompanyRepo.find.mockResolvedValueOnce([]); 
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      const savedCompany = { id: 1, story_id: 'COMP-001' };
      mockEntityManager.save
        .mockResolvedValueOnce(savedCompany)
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({});

      const result = await service.create(dto, superAdmin);
      expect(result.story_id).toBe('COMP-001');
    });

    it('should restore a soft-deleted company when same email is used', async () => {
      const deletedCompany = { id: 5, story_id: 'COMP-005', contact_email: dto.contact_email };
      mockCompanyRepo.createQueryBuilder.mockReturnValueOnce(makeMockQbChain(deletedCompany));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.createQueryBuilder.mockReturnValue(makeMockQbChain());
      mockEntityManager.findOne.mockResolvedValue({ id: 20 }); 

      const result = await service.create(dto, superAdmin);
      expect(result.message).toContain('restored successfully');
      expect(result.id).toBe(5);
    });
  });

  // GET ALL ACTIVE COMPANIES
  describe('getAllCompanies', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.getAllCompanies(nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should return all active companies ordered by id ASC', async () => {
      const companies = [{ id: 1, story_id: 'COMP-001' }, { id: 2, story_id: 'COMP-002' }];
      mockCompanyRepo.find.mockResolvedValueOnce(companies);

      const result = await service.getAllCompanies(superAdmin);

      expect(result).toEqual(companies);
      expect(mockCompanyRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({ order: { id: 'ASC' } }),
      );
    });
  });

  // GET DELETED COMPANIES
  describe('getDeletedCompanies', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.getDeletedCompanies(nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should return all soft-deleted companies ordered by deleted_at DESC', async () => {
      const deleted = [{ id: 3, story_id: 'COMP-003', deleted_at: new Date() }];
      mockCompanyRepo.find.mockResolvedValueOnce(deleted);

      const result = await service.getDeletedCompanies(superAdmin);

      expect(result).toEqual(deleted);
      expect(mockCompanyRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({ withDeleted: true, order: { deleted_at: 'DESC' } }),
      );
    });
  });

  // GET COMPANY BY ID
  describe('getCompanyById', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.getCompanyById(1, nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.getCompanyById(999, superAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should return company and its admin user', async () => {
      const company = { id: 1, story_id: 'COMP-001', company_name: 'ACME' };
      const user = { id: 10, email: 'admin@acme.com', story_id: 'COMP-001', role: 2 };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);
      mockUserRepo.findOne.mockResolvedValueOnce(user);

      const result = await service.getCompanyById(1, superAdmin);
      expect(result.company).toEqual(company);
      expect(result.user).toEqual(user);
      expect(result.message).toBe('Company retrieved successfully');
    });
  });

  // UPDATE COMPANY
  describe('updateCompany', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.updateCompany(1, {}, nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.updateCompany(999, {}, superAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when updated email already used by another company', async () => {
      const company = { id: 1, story_id: 'COMP-001', contact_email: 'old@acme.com' };
      mockCompanyRepo.findOne
        .mockResolvedValueOnce(company)        
        .mockResolvedValueOnce({ id: 99 });    

      await expect(
        service.updateCompany(1, { contact_email: 'taken@other.com' }, superAdmin),
      ).rejects.toThrow(ConflictException);
    });

    it('should update company and sync user profile', async () => {
      const company = { id: 1, story_id: 'COMP-001', contact_email: 'admin@acme.com', contact_first_name: 'Old', contact_last_name: 'Name', contact_phone: '000' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company); 
      const updated = { ...company, company_name: 'New Name' };
      mockCompanyRepo.save.mockResolvedValueOnce(updated);
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 10 }); 
      mockUserProfileRepo.update.mockResolvedValueOnce({});

      const result = await service.updateCompany(1, { company_name: 'New Name' }, superAdmin);
      expect(result.message).toBe('Company updated successfully');
      expect(mockUserProfileRepo.update).toHaveBeenCalled();
    });

    it('should continue if user profile sync fails (non-blocking)', async () => {
      const company = { id: 1, story_id: 'COMP-001', contact_email: 'admin@acme.com', contact_first_name: 'A', contact_last_name: 'B', contact_phone: '1' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);
      mockCompanyRepo.save.mockResolvedValueOnce(company);
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 10 });
      mockUserProfileRepo.update.mockRejectedValueOnce(new Error('sync fail'));

      const result = await service.updateCompany(1, {}, superAdmin);
      expect(result).toBeDefined();
      expect(result.message).toBe('Company updated successfully');
    });
  });

  // DELETE COMPANY (SOFT DELETE)
  describe('deleteCompany', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.deleteCompany(1, nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.deleteCompany(999, superAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should soft-delete company and all associated records via transaction', async () => {
      const company = { id: 1, story_id: 'COMP-001' };
      mockCompanyRepo.findOne.mockResolvedValueOnce(company);
      mockEntityManager.find = jest.fn().mockResolvedValue([{ id: 10 }, { id: 11 }]);
      mockEntityManager.createQueryBuilder.mockReturnValue(makeMockQbChain());
      mockEntityManager.update.mockResolvedValue({});

      const result = await service.deleteCompany(1, superAdmin);
      expect(result.message).toBe('Company deleted successfully');
      expect(mockDataSource.transaction).toHaveBeenCalled();
    });
  });

  // PASSWORD RESET BY COMPANY ID
  describe('companyPasswordReset', () => {
    const dto = { password: 'NewPass1A', confirmPassword: 'NewPass1A' } as any;

    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.companyPasswordReset(1, dto, nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if passwords do not match', async () => {
      await expect(
        service.companyPasswordReset(1, { password: 'Abc1', confirmPassword: 'Xyz2' } as any, superAdmin),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.companyPasswordReset(999, dto, superAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when company admin user not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ id: 1, story_id: 'COMP-001' });
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.companyPasswordReset(1, dto, superAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should reset company admin password successfully', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ id: 1, story_id: 'COMP-001' });
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 10, story_id: 'COMP-001' });
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashed');
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyPasswordReset(1, dto, superAdmin);
      expect(result.message).toBe('Password updated successfully');
      expect(mockUserRepo.update).toHaveBeenCalledWith(
        { story_id: 'COMP-001', role: 2 },
        { password: 'newHashed' },
      );
    });
  });

  // ACTIVATE / DEACTIVATE COMPANY
  describe('companyActivateDeactivate', () => {
    it('should throw ForbiddenException for non-SuperAdmin', async () => {
      await expect(service.companyActivateDeactivate(1, nonSuperAdmin)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when company not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.companyActivateDeactivate(999, superAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when company admin user not found', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ id: 1, story_id: 'COMP-001' });
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.companyActivateDeactivate(1, superAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should deactivate an active company admin (status true → false)', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ id: 1, story_id: 'COMP-001' });
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 10, story_id: 'COMP-001', status: true });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyActivateDeactivate(1, superAdmin);
      expect(result.status).toBe(false);
      expect(result.message).toContain('deactivated');
    });

    it('should activate a deactivated company admin (status false → true)', async () => {
      mockCompanyRepo.findOne.mockResolvedValueOnce({ id: 1, story_id: 'COMP-001' });
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 10, story_id: 'COMP-001', status: false });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyActivateDeactivate(1, superAdmin);
      expect(result.status).toBe(true);
      expect(result.message).toContain('activated');
    });
  });
});