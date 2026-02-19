import { Test, TestingModule } from '@nestjs/testing';
import { InventoryController } from './inventory.controller';
import { InventoryService } from '../../../service/Company/Inventory/inventory.service';
import { InventoryImportService } from '../../../service/Company/Inventory/inventory-import.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/common/filters/roles.guard';
import { BadRequestException, ExecutionContext } from '@nestjs/common';

jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  readFileSync: jest.fn(),
  unlinkSync: jest.fn(),
}));

import * as fs from 'fs';

const mockJwtUser = {
  userId: 2,
  email: 'admin@company.com',
  role: 2,
  role_name: 'Company Admin',
  story_id: 'COMP-001',
  Comp_Story_id: null,
};

const mockRequest = { user: mockJwtUser } as any;

const mockMulterFile = {
  originalname: 'inventory.csv',
  path: '/tmp/inventory.csv',
  mimetype: 'text/csv',
} as Express.Multer.File;

const mockValidRows = [
  { rowNumber: 2, part_number: 'PN-001', category: 'Electrical', description: 'Wire 2mm', unit: 'Each', price: 12.5 },
  { rowNumber: 3, part_number: 'PN-002', category: 'Plumbing',   description: 'Pipe 1in',  unit: 'Meter', price: 8.0  },
];

describe('InventoryController', () => {
  let controller: InventoryController;
  let inventoryService: InventoryService;
  let importService: InventoryImportService;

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

  const mockImportService = {
    validateCsv: jest.fn(),
    importValidatedRows: jest.fn(),
  };

  const mockGuard = {
    canActivate: jest.fn((_: ExecutionContext) => true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [
        { provide: InventoryService, useValue: mockInventoryService },
        { provide: InventoryImportService, useValue: mockImportService },
      ],
    })
      .overrideGuard(JwtAuthGuard).useValue(mockGuard)
      .overrideGuard(RolesGuard).useValue(mockGuard)
      .compile();

    controller = module.get<InventoryController>(InventoryController);
    inventoryService = module.get<InventoryService>(InventoryService);
    importService = module.get<InventoryImportService>(InventoryImportService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ─── CREATE ─────────────────────────────────────────────────────────────────
  describe('create', () => {
    it('should call service.create with dto and user, then return result', async () => {
      const dto = { category: 'Electrical', description: 'Wire', unit: 'pcs', price: 5 } as any;
      const result = { data: { part_number: 'PN-001' }, message: 'Created successfully' };
      mockInventoryService.create.mockResolvedValueOnce(result);

      expect(await controller.create(dto, mockRequest)).toEqual(result);
      expect(inventoryService.create).toHaveBeenCalledWith(dto, mockJwtUser);
    });
  });

  // ─── FIND ALL ────────────────────────────────────────────────────────────────
  describe('findAll', () => {
    it('should call service.findAll with query and user', async () => {
      const query = { page: 1, limit: 10 } as any;
      const result = { data: [], total: 0 };
      mockInventoryService.findAll.mockResolvedValueOnce(result);

      expect(await controller.findAll(query, mockRequest)).toEqual(result);
      expect(inventoryService.findAll).toHaveBeenCalledWith(query, mockJwtUser);
    });
  });

  // ─── FIND ONE ────────────────────────────────────────────────────────────────
  describe('findOne', () => {
    it('should call service.findOne with partNumber and user', async () => {
      const result = { data: { part_number: 'PN-001' }, message: 'Fetched' };
      mockInventoryService.findOne.mockResolvedValueOnce(result);

      expect(await controller.findOne('PN-001', mockRequest)).toEqual(result);
      expect(inventoryService.findOne).toHaveBeenCalledWith('PN-001', mockJwtUser);
    });
  });

  // ─── UPDATE ──────────────────────────────────────────────────────────────────
  describe('update', () => {
    it('should call service.update with partNumber, dto, and user', async () => {
      const dto = { description: 'Updated wire' } as any;
      const result = { data: { part_number: 'PN-001', description: 'Updated wire' } };
      mockInventoryService.update.mockResolvedValueOnce(result);

      expect(await controller.update('PN-001', dto, mockRequest)).toEqual(result);
      expect(inventoryService.update).toHaveBeenCalledWith('PN-001', dto, mockJwtUser);
    });
  });

  // ─── DELETE ──────────────────────────────────────────────────────────────────
  describe('remove', () => {
    it('should call service.remove with partNumber and user', async () => {
      const result = { message: 'Inventory item "PN-001" deleted and archived successfully' };
      mockInventoryService.remove.mockResolvedValueOnce(result);

      expect(await controller.remove('PN-001', mockRequest)).toEqual(result);
      expect(inventoryService.remove).toHaveBeenCalledWith('PN-001', mockJwtUser);
    });
  });

  // ─── TOGGLE MOBILE PRELOAD ───────────────────────────────────────────────────
  describe('toggleMobilePreload', () => {
    it('should call service.toggleMobilePreload with partNumber and user', async () => {
      const result = { data: { part_number: 'PN-001', is_mobile_preload: true }, message: 'Preload enabled' };
      mockInventoryService.toggleMobilePreload.mockResolvedValueOnce(result);

      expect(await controller.toggleMobilePreload('PN-001', mockRequest)).toEqual(result);
      expect(inventoryService.toggleMobilePreload).toHaveBeenCalledWith('PN-001', mockJwtUser);
    });
  });

  // ─── GET MOBILE PRELOADED ITEMS ──────────────────────────────────────────────
  describe('getMobilePreloadedItems', () => {
    it('should call service.getMobilePreloadedItems and return results', async () => {
      const result = { data: [{ part_number: 'PN-001', is_mobile_preload: true }] };
      mockInventoryService.getMobilePreloadedItems.mockResolvedValueOnce(result);

      expect(await controller.getMobilePreloadedItems(mockRequest)).toEqual(result);
      expect(inventoryService.getMobilePreloadedItems).toHaveBeenCalledWith(mockJwtUser);
    });
  });

  // ─── AUDIT LOGS ──────────────────────────────────────────────────────────────
  describe('getAuditLogs', () => {
    it('should call service.getAuditLogs with defaults when no query params are given', async () => {
      const result = { data: [], total: 0 };
      mockInventoryService.getAuditLogs.mockResolvedValueOnce(result);

      await controller.getAuditLogs(mockRequest);
      expect(inventoryService.getAuditLogs).toHaveBeenCalledWith(mockJwtUser, 1, 20, undefined);
    });

    it('should pass page, limit, and partNumber through to the service', async () => {
      const result = { data: [], total: 0 };
      mockInventoryService.getAuditLogs.mockResolvedValueOnce(result);

      await controller.getAuditLogs(mockRequest, 2, 50, 'PN-001');
      expect(inventoryService.getAuditLogs).toHaveBeenCalledWith(mockJwtUser, 2, 50, 'PN-001');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // POST /inventory/import/validate
  // ═══════════════════════════════════════════════════════════════════════════
  describe('validateCsv', () => {
    it('should throw BadRequestException when no file is uploaded', async () => {
      await expect(
        controller.validateCsv(undefined as any, mockRequest),
      ).rejects.toThrow(BadRequestException);
    });

    it('should read the temp file, call importService.validateCsv, and return the result', async () => {
      (fs.readFileSync as jest.Mock).mockReturnValueOnce(Buffer.from('csv content'));

      const validateResult = {
        totalRows: 2,
        validRows: 1,
        invalidRows: 1,
        errors: [{ row: 3, field: 'category', message: 'Category does not exist.', value: 'Unknown' }],
        rowsToImport: [mockValidRows[0]],
        message: '1 out of 2 records are valid. 1 rows have errors.',
      };
      mockImportService.validateCsv.mockResolvedValueOnce(validateResult);

      const result = await controller.validateCsv(mockMulterFile, mockRequest);

      expect(fs.readFileSync).toHaveBeenCalledWith(mockMulterFile.path);
      expect(importService.validateCsv).toHaveBeenCalledWith(
        expect.any(Buffer),
        mockJwtUser,
      );
      expect(result).toEqual(validateResult);
    });

    it('should delete the temp file after a successful validation', async () => {
      (fs.readFileSync as jest.Mock).mockReturnValueOnce(Buffer.from('csv content'));
      mockImportService.validateCsv.mockResolvedValueOnce({ rowsToImport: [], errors: [] });

      await controller.validateCsv(mockMulterFile, mockRequest);

      expect(fs.unlinkSync).toHaveBeenCalledWith(mockMulterFile.path);
    });

    it('should delete the temp file even when the service throws', async () => {
      (fs.readFileSync as jest.Mock).mockReturnValueOnce(Buffer.from('csv content'));
      mockImportService.validateCsv.mockRejectedValueOnce(new Error('service error'));

      await expect(controller.validateCsv(mockMulterFile, mockRequest)).rejects.toThrow('service error');

      expect(fs.unlinkSync).toHaveBeenCalledWith(mockMulterFile.path);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // POST /inventory/import
  // ═══════════════════════════════════════════════════════════════════════════
  describe('importCsv', () => {
    it('should throw BadRequestException when rows array is missing', async () => {
      await expect(
        controller.importCsv(undefined as any, mockRequest),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when rows is an empty array', async () => {
      await expect(
        controller.importCsv([], mockRequest),
      ).rejects.toThrow(BadRequestException);
    });

    it('should call importService.importValidatedRows with the rows body and user', async () => {
      const importResult = {
        totalRows: 2,
        validRows: 2,
        invalidRows: 0,
        imported: 2,
        skipped: 0,
        errors: [],
        message: 'Successfully imported all 2 items.',
      };
      mockImportService.importValidatedRows.mockResolvedValueOnce(importResult);

      const result = await controller.importCsv(mockValidRows as any, mockRequest);

      expect(importService.importValidatedRows).toHaveBeenCalledWith(mockValidRows, mockJwtUser);
      expect(result).toEqual(importResult);
    });

    it('should return a partial result when some rows fail at DB level', async () => {
      const importResult = {
        totalRows: 2,
        validRows: 2,
        invalidRows: 0,
        imported: 1,
        skipped: 1,
        errors: [{ row: 3, field: 'database', message: 'Import failed: unique constraint', value: 'PN-002' }],
        message: '1 items imported. 1 failed due to database errors.',
      };
      mockImportService.importValidatedRows.mockResolvedValueOnce(importResult);

      const result = await controller.importCsv(mockValidRows as any, mockRequest);

      expect(result.imported).toBe(1);
      expect(result.skipped).toBe(1);
      expect(result.errors).toHaveLength(1);
    });

    it('should not call validateCsv when importing rows', async () => {
      mockImportService.importValidatedRows.mockResolvedValueOnce({ imported: 1, errors: [] });

      await controller.importCsv(mockValidRows as any, mockRequest);

      expect(importService.validateCsv).not.toHaveBeenCalled();
    });
  });
});