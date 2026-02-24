import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsController } from './supervisors.controller';
import { SupervisorsService } from '../../../service/Company/Supervisors/supervisors.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('SupervisorsController', () => {
  let controller: SupervisorsController;

  const mockSupervisorsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    updateById: jest.fn(),
    removeById: jest.fn(),
    companyActivateDeactivate: jest.fn(),
  };

  const req = { user: { story_id: 'COMP-001', comp_id: 1, role: 2 } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SupervisorsController],
      providers: [{ provide: SupervisorsService, useValue: mockSupervisorsService }],
    }).compile();

    controller = module.get<SupervisorsController>(SupervisorsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // POST
  describe('create', () => {
    const dto = { firstName: 'Jane', lastName: 'Smith', email: 'jane@co.com', phone: '111' } as any;

    it('should call service.create with dto and user', async () => {
      const response = { message: 'Supervisor created successfully', supervisorCode: 'SUP-001' };
      mockSupervisorsService.create.mockResolvedValueOnce(response);

      const result = await controller.create(dto, req as any);
      expect(mockSupervisorsService.create).toHaveBeenCalledWith(dto, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate ForbiddenException for non-admin users', async () => {
      mockSupervisorsService.create.mockRejectedValueOnce(new ForbiddenException());
      await expect(controller.create(dto, req as any)).rejects.toThrow(ForbiddenException);
    });
  });

  // GET 
  describe('findAll', () => {
    it('should call service.findAll with user and return all supervisors', async () => {
      const supervisors = [{ id: 1, story_id: 'SUP-001' }];
      mockSupervisorsService.findAll.mockResolvedValueOnce(supervisors);

      const result = await controller.findAll(req as any);
      expect(mockSupervisorsService.findAll).toHaveBeenCalledWith(req.user);
      expect(result).toEqual(supervisors);
    });
  });

  // GET 
  describe('findOne', () => {
    it('should call service.findOne with numeric id and user', async () => {
      const supervisor = { id: 1, story_id: 'SUP-001', comp_id: 1 };
      mockSupervisorsService.findOne.mockResolvedValueOnce(supervisor);

      const result = await controller.findOne(1, req as any);
      expect(mockSupervisorsService.findOne).toHaveBeenCalledWith(1, req.user);
      expect(result).toEqual(supervisor);
    });

    it('should propagate NotFoundException when supervisor not found', async () => {
      mockSupervisorsService.findOne.mockRejectedValueOnce(new NotFoundException());
      await expect(controller.findOne(999, req as any)).rejects.toThrow(NotFoundException);
    });
  });

  // PATCH 
  describe('update', () => {
    it('should call service.updateById with numeric id, dto, and user', async () => {
      const response = { message: 'Supervisor updated successfully', updated: {} };
      mockSupervisorsService.updateById.mockResolvedValueOnce(response);
      const dto = { firstName: 'Updated' } as any;

      const result = await controller.update(1, dto, req as any);
      expect(mockSupervisorsService.updateById).toHaveBeenCalledWith(1, dto, req.user);
      expect(result).toEqual(response);
    });
  });

  // DELETE
  describe('remove', () => {
    it('should call service.removeById with numeric id and user', async () => {
      const response = { message: 'Supervisor deleted successfully' };
      mockSupervisorsService.removeById.mockResolvedValueOnce(response);

      const result = await controller.remove(1, req as any);
      expect(mockSupervisorsService.removeById).toHaveBeenCalledWith(1, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate NotFoundException when supervisor not found', async () => {
      mockSupervisorsService.removeById.mockRejectedValueOnce(new NotFoundException());
      await expect(controller.remove(999, req as any)).rejects.toThrow(NotFoundException);
    });
  });

  // POST 
  describe('activateDeactivate', () => {
    it('should call service.companyActivateDeactivate with numeric id and user', async () => {
      const response = { message: 'Supervisor deactivated successfully', status: false };
      mockSupervisorsService.companyActivateDeactivate.mockResolvedValueOnce(response);

      const result = await controller.activateDeactivate(1, req as any);
      expect(mockSupervisorsService.companyActivateDeactivate).toHaveBeenCalledWith(1, req.user);
      expect(result.status).toBe(false);
    });
  });
});