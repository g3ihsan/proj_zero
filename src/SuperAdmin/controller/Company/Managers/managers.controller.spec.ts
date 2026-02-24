import { Test, TestingModule } from '@nestjs/testing';
import { ManagersController } from './managers.controller';
import { ManagersService } from '../../../service/Company/Managers/managers.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('ManagersController', () => {
  let controller: ManagersController;

  const mockManagersService = {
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
      controllers: [ManagersController],
      providers: [{ provide: ManagersService, useValue: mockManagersService }],
    }).compile();

    controller = module.get<ManagersController>(ManagersController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // POST
  describe('create', () => {
    const dto = { firstName: 'John', lastName: 'Doe', email: 'john@co.com', phone: '999' } as any;

    it('should call service.create with dto and user', async () => {
      const response = { message: 'Manager created successfully', managerCode: 'MANA-001' };
      mockManagersService.create.mockResolvedValueOnce(response);

      const result = await controller.create(dto, req as any);
      expect(mockManagersService.create).toHaveBeenCalledWith(dto, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate ForbiddenException for non-admin users', async () => {
      mockManagersService.create.mockRejectedValueOnce(new ForbiddenException());
      await expect(controller.create(dto, req as any)).rejects.toThrow(ForbiddenException);
    });
  });

  // GET
  describe('findAll', () => {
    it('should call service.findAll with user and return all managers', async () => {
      const managers = [{ id: 1, story_id: 'MANA-001' }];
      mockManagersService.findAll.mockResolvedValueOnce(managers);

      const result = await controller.findAll(req as any);
      expect(mockManagersService.findAll).toHaveBeenCalledWith(req.user);
      expect(result).toEqual(managers);
    });
  });

  // GET
  describe('findOne', () => {
    it('should call service.findOne with numeric id and user', async () => {
      const manager = { id: 1, story_id: 'MANA-001', comp_id: 1 };
      mockManagersService.findOne.mockResolvedValueOnce(manager);

      const result = await controller.findOne(1, req as any);
      expect(mockManagersService.findOne).toHaveBeenCalledWith(1, req.user);
      expect(result).toEqual(manager);
    });

    it('should propagate NotFoundException when manager not found', async () => {
      mockManagersService.findOne.mockRejectedValueOnce(new NotFoundException());
      await expect(controller.findOne(999, req as any)).rejects.toThrow(NotFoundException);
    });
  });

  // PATCH
  describe('update', () => {
    it('should call service.updateById with numeric id, dto, and user', async () => {
      const response = { message: 'Manager updated successfully', updated: {} };
      mockManagersService.updateById.mockResolvedValueOnce(response);
      const dto = { firstName: 'Updated' } as any;

      const result = await controller.update(1, dto, req as any);
      expect(mockManagersService.updateById).toHaveBeenCalledWith(1, dto, req.user);
      expect(result).toEqual(response);
    });
  });

  // DELETE
  describe('remove', () => {
    it('should call service.removeById with numeric id and user', async () => {
      const response = { message: 'Manager deleted successfully' };
      mockManagersService.removeById.mockResolvedValueOnce(response);

      const result = await controller.remove(1, req as any);
      expect(mockManagersService.removeById).toHaveBeenCalledWith(1, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate NotFoundException when manager not found', async () => {
      mockManagersService.removeById.mockRejectedValueOnce(new NotFoundException());
      await expect(controller.remove(999, req as any)).rejects.toThrow(NotFoundException);
    });
  });

  // POST
  describe('activateDeactivate', () => {
    it('should call service.companyActivateDeactivate with numeric id and user', async () => {
      const response = { message: 'Manager deactivated successfully', status: false };
      mockManagersService.companyActivateDeactivate.mockResolvedValueOnce(response);

      const result = await controller.activateDeactivate(1, req as any);
      expect(mockManagersService.companyActivateDeactivate).toHaveBeenCalledWith(1, req.user);
      expect(result.status).toBe(false);
    });
  });
});