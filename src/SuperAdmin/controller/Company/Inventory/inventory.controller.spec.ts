import { Test, TestingModule } from '@nestjs/testing';
import { InventoryController } from './inventory.controller';
import { InventoryService } from 'src/SuperAdmin/service/Company/Inventory/inventory.service';
import { InventoryImportService } from 'src/SuperAdmin/service/Company/Inventory/inventory-import.service';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';

jest.mock('fs');

describe('InventoryController', () => {
  let controller: InventoryController;

  const mockInventoryService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    toggleMobilePreload: jest.fn(),
    getMobilePreloadedItems: jest.fn(),
    getAuditLogs: jest.fn(),
  };

  const mockInventoryImportService = {
    validateCsv: jest.fn(),
    importValidatedRows: jest.fn(),
  };

  const req = { user: { id: 1, email: 'admin@co.com', role: 2, story_id: 'COMP-001', comp_id: 5 } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [
        { provide: InventoryService, useValue: mockInventoryService },
        { provide: InventoryImportService, useValue: mockInventoryImportService },
      ],
    }).compile();

    controller = module.get<InventoryController>(InventoryController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // POST
  describe('create', () => {
    const dto = { category: 'Electrical', description: 'Wire', unit: 'pcs', price: 5.99, is_mobile_preload: false } as any;

    it('should call service.create with dto and user', async () => {
      const response = { success: true, data: { part_number: 'PN-001' }, message: 'Inventory item "PN-001" created successfully' };
      mockInventoryService.create.mockResolvedValueOnce(response);

      const result = await controller.create(dto, req as any);
      expect(mockInventoryService.create).toHaveBeenCalledWith(dto, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate ForbiddenException for unauthorized roles', async () => {
      mockInventoryService.create.mockRejectedValueOnce(new ForbiddenException());
      await expect(controller.create(dto, req as any)).rejects.toThrow(ForbiddenException);
    });

    it('should propagate BadRequestException for invalid category', async () => {
      mockInventoryService.create.mockRejectedValueOnce(new BadRequestException('Category does not exist'));
      await expect(controller.create(dto, req as any)).rejects.toThrow(BadRequestException);
    });
  });

  // GET 
  describe('findAll', () => {
    it('should call service.findAll with query and user', async () => {
      const response = { success: true, data: [] };
      mockInventoryService.findAll.mockResolvedValueOnce(response);
      const query = { page: 1, limit: 10 } as any;

      const result = await controller.findAll(query, req as any);
      expect(mockInventoryService.findAll).toHaveBeenCalledWith(query, req.user);
      expect(result).toEqual(response);
    });
  });

  // GET 
  describe('getMobilePreloadedItems', () => {
    it('should call service.getMobilePreloadedItems with user', async () => {
      const response = { success: true, data: [{ part_number: 'PN-001' }] };
      mockInventoryService.getMobilePreloadedItems.mockResolvedValueOnce(response);

      const result = await controller.getMobilePreloadedItems(req as any);
      expect(mockInventoryService.getMobilePreloadedItems).toHaveBeenCalledWith(req.user);
      expect(result).toEqual(response);
    });
  });

  // GET 
  describe('getAuditLogs', () => {
    it('should call service.getAuditLogs with user and query', async () => {
      const response = { success: true, data: [] };
      mockInventoryService.getAuditLogs.mockResolvedValueOnce(response);
      const query = { page: 1, limit: 20 } as any;

      const result = await controller.getAuditLogs(query, req as any);
      expect(mockInventoryService.getAuditLogs).toHaveBeenCalledWith(req.user, query);
      expect(result).toEqual(response);
    });
  });

  // GET
  describe('findOne', () => {
    it('should call service.findOne with numeric id and user', async () => {
      const response = { success: true, data: { id: 1, part_number: 'PN-001' } };
      mockInventoryService.findOne.mockResolvedValueOnce(response);

      const result = await controller.findOne(1, req as any);
      expect(mockInventoryService.findOne).toHaveBeenCalledWith(1, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate NotFoundException for non-existent item', async () => {
      mockInventoryService.findOne.mockRejectedValueOnce(new NotFoundException());
      await expect(controller.findOne(999, req as any)).rejects.toThrow(NotFoundException);
    });
  });

  // PATCH 
  describe('update', () => {
    it('should call service.update with id, dto, and user', async () => {
      const response = { success: true, data: { id: 1, category: 'Plumbing' } };
      mockInventoryService.update.mockResolvedValueOnce(response);
      const dto = { category: 'Plumbing' } as any;

      const result = await controller.update(1, dto, req as any);
      expect(mockInventoryService.update).toHaveBeenCalledWith(1, dto, req.user);
      expect(result).toEqual(response);
    });
  });

  // DELETE 
  describe('remove', () => {
    it('should call service.remove with id and user', async () => {
      const response = { success: true, message: 'Inventory item "PN-001" deleted successfully' };
      mockInventoryService.remove.mockResolvedValueOnce(response);

      const result = await controller.remove(1, req as any);
      expect(mockInventoryService.remove).toHaveBeenCalledWith(1, req.user);
      expect(result).toEqual(response);
    });
  });

  // POST
  describe('toggleMobilePreload', () => {
    it('should call service.toggleMobilePreload with id and user', async () => {
      const response = { success: true, data: { is_mobile_preload: true }, message: 'Preload to Mobile enabled for "PN-001"' };
      mockInventoryService.toggleMobilePreload.mockResolvedValueOnce(response);

      const result = await controller.toggleMobilePreload(1, req as any);
      expect(mockInventoryService.toggleMobilePreload).toHaveBeenCalledWith(1, req.user);
      expect(result).toEqual(response);
    });
  });

  // POST 
  describe('validateCsv', () => {
    it('should throw BadRequestException when no file is provided', async () => {
      await expect(controller.validateCsv(undefined as any, req as any)).rejects.toThrow(BadRequestException);
    });

    it('should read file, call validateCsv service, and delete temp file', async () => {
      const mockFile = { path: '/temp/test.csv', originalname: 'test.csv' } as any;
      const csvBuffer = Buffer.from('Part Number,Category\nPN-001,Electrical');
      (fs.readFileSync as jest.Mock).mockReturnValueOnce(csvBuffer);
      (fs.unlinkSync as jest.Mock).mockReturnValueOnce(undefined);

      const response = { totalRows: 1, validRows: 1, invalidRows: 0, errors: [], rowsToImport: [], message: 'All 1 rows are valid' };
      mockInventoryImportService.validateCsv.mockResolvedValueOnce(response);

      const result = await controller.validateCsv(mockFile, req as any);
      expect(fs.readFileSync).toHaveBeenCalledWith('/temp/test.csv');
      expect(mockInventoryImportService.validateCsv).toHaveBeenCalledWith(csvBuffer, req.user);
      expect(fs.unlinkSync).toHaveBeenCalledWith('/temp/test.csv');
      expect(result).toEqual(response);
    });

    it('should always delete temp file even if validation throws', async () => {
      const mockFile = { path: '/temp/test.csv' } as any;
      (fs.readFileSync as jest.Mock).mockReturnValueOnce(Buffer.from(''));
      (fs.unlinkSync as jest.Mock).mockReturnValueOnce(undefined);
      mockInventoryImportService.validateCsv.mockRejectedValueOnce(new ForbiddenException());

      await controller.validateCsv(mockFile, req as any).catch(() => {});
      expect(fs.unlinkSync).toHaveBeenCalledWith('/temp/test.csv');
    });
  });

  // POST 
  describe('importCsv', () => {
    it('should throw BadRequestException when rows array is empty', async () => {
      await expect(controller.importCsv([], req as any)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when rows is not provided', async () => {
      await expect(controller.importCsv(undefined as any, req as any)).rejects.toThrow(BadRequestException);
    });

    it('should call importValidatedRows with rows and user', async () => {
      const rows = [{ rowNumber: 2, part_number: 'PN-001', category: 'Electrical', description: 'Wire', unit: 'pcs', price: 5 }] as any;
      const response = { imported: 1, skipped: 0, errors: [], message: 'Successfully imported all 1 items.' };
      mockInventoryImportService.importValidatedRows.mockResolvedValueOnce(response);

      const result = await controller.importCsv(rows, req as any);
      expect(mockInventoryImportService.importValidatedRows).toHaveBeenCalledWith(rows, req.user);
      expect(result).toEqual(response);
    });
  });
});