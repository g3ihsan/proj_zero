import { Test, TestingModule } from '@nestjs/testing';
import { CompanyController } from './company.controller';
import { CompanyService } from '../../service/SuperUser/company.service';
import { ForbiddenException, NotFoundException, ConflictException } from '@nestjs/common';

describe('CompanyController', () => {
  let controller: CompanyController;

  const mockCompanyService = {
    create: jest.fn(),
    getAllCompanies: jest.fn(),
    getDeletedCompanies: jest.fn(),
    getCompanyById: jest.fn(),
    updateCompany: jest.fn(),
    deleteCompany: jest.fn(),
    companyPasswordReset: jest.fn(),
    companyActivateDeactivate: jest.fn(),
  };

  const superAdminReq = { user: { role: 1, story_id: 'SUPER-001' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CompanyController],
      providers: [{ provide: CompanyService, useValue: mockCompanyService }],
    }).compile();

    controller = module.get<CompanyController>(CompanyController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // POST
  describe('createCompany', () => {
    const dto = {
      company_name: 'ACME',
      contact_first_name: 'Alice',
      contact_last_name: 'Smith',
      contact_email: 'alice@acme.com',
      contact_phone: '1234567890',
    } as any;

    it('should call service.create and return the result', async () => {
      const response = { message: 'Company & User created successfully', id: 1, story_id: 'COMP-001', originalPassword: 'Pass1' };
      mockCompanyService.create.mockResolvedValueOnce(response);

      const result = await controller.createCompany(dto, superAdminReq);
      expect(mockCompanyService.create).toHaveBeenCalledWith(dto, superAdminReq.user);
      expect(result).toEqual(response);
    });

    it('should propagate ForbiddenException for non-SuperAdmin', async () => {
      mockCompanyService.create.mockRejectedValueOnce(new ForbiddenException());
      await expect(controller.createCompany(dto, { user: { role: 2 } })).rejects.toThrow(ForbiddenException);
    });

    it('should propagate ConflictException on duplicate email', async () => {
      mockCompanyService.create.mockRejectedValueOnce(new ConflictException('Email already in use'));
      await expect(controller.createCompany(dto, superAdminReq)).rejects.toThrow(ConflictException);
    });
  });

  // GET 
  describe('getAllCompanies', () => {
    it('should call service.getAllCompanies and return the list', async () => {
      const companies = [{ id: 1, story_id: 'COMP-001' }];
      mockCompanyService.getAllCompanies.mockResolvedValueOnce(companies);

      const result = await controller.getAllCompanies(superAdminReq);
      expect(mockCompanyService.getAllCompanies).toHaveBeenCalledWith(superAdminReq.user);
      expect(result).toEqual(companies);
    });
  });

  // GET 
  describe('getDeletedCompanies', () => {
    it('should call service.getDeletedCompanies and return deleted companies', async () => {
      const deleted = [{ id: 3, story_id: 'COMP-003', deleted_at: new Date() }];
      mockCompanyService.getDeletedCompanies.mockResolvedValueOnce(deleted);

      const result = await controller.getDeletedCompanies(superAdminReq);
      expect(mockCompanyService.getDeletedCompanies).toHaveBeenCalledWith(superAdminReq.user);
      expect(result).toEqual(deleted);
    });
  });

  // GET 
  describe('getOneCompany', () => {
    it('should call service.getCompanyById with id and user', async () => {
      const company = { message: 'Company retrieved successfully', company: { id: 1 }, user: {} };
      mockCompanyService.getCompanyById.mockResolvedValueOnce(company);

      const result = await controller.getOneCompany(1, superAdminReq);
      expect(mockCompanyService.getCompanyById).toHaveBeenCalledWith(1, superAdminReq.user);
      expect(result).toEqual(company);
    });

    it('should propagate NotFoundException for invalid company id', async () => {
      mockCompanyService.getCompanyById.mockRejectedValueOnce(new NotFoundException('Company not found'));
      await expect(controller.getOneCompany(999, superAdminReq)).rejects.toThrow(NotFoundException);
    });
  });

  // PATCH
  describe('updateCompany', () => {
    it('should call service.updateCompany with id, dto, and user', async () => {
      const response = { message: 'Company updated successfully', company: {} };
      mockCompanyService.updateCompany.mockResolvedValueOnce(response);

      const result = await controller.updateCompany(1, { company_name: 'New' } as any, superAdminReq);
      expect(mockCompanyService.updateCompany).toHaveBeenCalledWith(1, { company_name: 'New' }, superAdminReq.user);
      expect(result).toEqual(response);
    });
  });

  // DELETE 
  describe('deleteCompany', () => {
    it('should call service.deleteCompany with id and user', async () => {
      mockCompanyService.deleteCompany.mockResolvedValueOnce({ message: 'Company deleted successfully' });

      const result = await controller.deleteCompany(1, superAdminReq);
      expect(mockCompanyService.deleteCompany).toHaveBeenCalledWith(1, superAdminReq.user);
      expect(result.message).toContain('deleted successfully');
    });

    it('should propagate NotFoundException for non-existent company', async () => {
      mockCompanyService.deleteCompany.mockRejectedValueOnce(new NotFoundException());
      await expect(controller.deleteCompany(999, superAdminReq)).rejects.toThrow(NotFoundException);
    });
  });

  // POST 
  describe('companyPasswordReset', () => {
    const dto = { password: 'NewPass1A', confirmPassword: 'NewPass1A' } as any;

    it('should call service.companyPasswordReset with id, dto, and user', async () => {
      mockCompanyService.companyPasswordReset.mockResolvedValueOnce({ message: 'Password updated successfully' });

      const result = await controller.companyPasswordReset(1, dto, superAdminReq);
      expect(mockCompanyService.companyPasswordReset).toHaveBeenCalledWith(1, dto, superAdminReq.user);
      expect(result.message).toBe('Password updated successfully');
    });
  });

  // POST 
  describe('companyActivateDeactivate', () => {
    it('should call service.companyActivateDeactivate with id and user', async () => {
      mockCompanyService.companyActivateDeactivate.mockResolvedValueOnce({
        message: 'Company admin deactivated successfully',
        status: false,
      });

      const result = await controller.companyActivateDeactivate(1, superAdminReq);
      expect(mockCompanyService.companyActivateDeactivate).toHaveBeenCalledWith(1, superAdminReq.user);
      expect(result.status).toBe(false);
    });
  });
});