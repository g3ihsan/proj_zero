import { Test, TestingModule } from '@nestjs/testing';
import { InventoryImportService } from './inventory-import.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException } from '@nestjs/common';
import { InventoryItem } from '../../../entity/inventory-item.entity';
import { InventoryLog } from '../../../entity/inventory-log.entity';
import { InventoryDeleted } from '../../../entity/inventory-deleted.entity';
import { CategoryService } from '../Category/category.service';

describe('InventoryImportService', () => {
  let service: InventoryImportService;

  const mockInventoryRepo = {
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockLogRepo = {
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockDeletedRepo = {
    find: jest.fn(),
  };

  const mockCategoryService = { findAll: jest.fn() };

  // ─── JWT user fixtures ───────────────────────────────────────────────────────
  const companyAdmin = { id: 1, email: 'admin@co.com', role: 2, story_id: 'COMP-001', comp_id: 5 };
  const noCompUser   = { id: 2, email: 'super@super.com', role: 1, story_id: 'SUPER', comp_id: null };

  // ─── CSV helpers ─────────────────────────────────────────────────────────────
  function makeValidCsvBuffer(rows: string[][] = []): Buffer {
    const header = 'Part Number,Category,Description,Unit,Price';
    const lines = [header, ...rows.map((r) => r.join(','))];
    return Buffer.from(lines.join('\n'), 'utf-8');
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryImportService,
        { provide: getRepositoryToken(InventoryItem), useValue: mockInventoryRepo },
        { provide: getRepositoryToken(InventoryLog), useValue: mockLogRepo },
        { provide: getRepositoryToken(InventoryDeleted), useValue: mockDeletedRepo },
        { provide: CategoryService, useValue: mockCategoryService },
      ],
    }).compile();

    service = module.get<InventoryImportService>(InventoryImportService);

    jest.resetAllMocks();

    mockInventoryRepo.find.mockResolvedValue([]);
    mockDeletedRepo.find.mockResolvedValue([]);
    mockCategoryService.findAll.mockResolvedValue({ data: [] });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // VALIDATE CSV
  describe('validateCsv', () => {
    it('should throw ForbiddenException when comp_id is null', async () => {
      await expect(service.validateCsv(Buffer.from(''), noCompUser as any)).rejects.toThrow(ForbiddenException);
    });

    it('should return parse error when CSV is malformed', async () => {
      const result = await service.validateCsv(Buffer.from(''), companyAdmin as any);
      expect(result.totalRows).toBe(0);
      expect(result.validRows).toBe(0);
    });

    it('should return no-data result for empty CSV (headers only)', async () => {
      const buffer = Buffer.from('Part Number,Category,Description,Unit,Price\n', 'utf-8');
      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.totalRows).toBe(0);
      expect(result.validRows).toBe(0);
      expect(result.message).toContain('No data');
    });

    it('should validate all rows successfully when data is correct', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([['PN-100', 'Electrical', 'A wire', 'pcs', '9.99']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.totalRows).toBe(1);
      expect(result.validRows).toBe(1);
      expect(result.invalidRows).toBe(0);
      expect(result.errors).toHaveLength(0);
      expect(result.rowsToImport).toHaveLength(1);
      expect(result.rowsToImport[0].part_number).toBe('PN-100');
    });

    it('should flag error when part_number is missing', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([['', 'Electrical', 'A wire', 'pcs', '9.99']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.validRows).toBe(0);
      expect(result.errors.some((e) => e.field === 'part_number')).toBe(true);
    });

    it('should flag error when part_number already exists in active inventory', async () => {
      mockInventoryRepo.find.mockResolvedValueOnce([{ part_number: 'PN-001' }]);
      mockDeletedRepo.find.mockResolvedValue([]);
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([['PN-001', 'Electrical', 'A wire', 'pcs', '9.99']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.validRows).toBe(0);
      expect(result.errors.some((e) => e.message === 'Part number already exists')).toBe(true);
    });

    it('should flag error for duplicate part_numbers within the CSV itself', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([
        ['PN-NEW', 'Electrical', 'Item A', 'pcs', '1.00'],
        ['PN-NEW', 'Electrical', 'Item B', 'pcs', '2.00'],
      ]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.validRows).toBe(1); 
      expect(result.errors.some((e) => e.message === 'Duplicate part number in CSV file')).toBe(true);
    });

    it('should flag error when category does not exist', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Plumbing' }] });
      const buffer = makeValidCsvBuffer([['PN-002', 'Electrical', 'Wire', 'pcs', '5.00']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.validRows).toBe(0);
      expect(result.errors.some((e) => e.field === 'category' && e.message === 'Category does not exist.')).toBe(true);
    });

    it('should flag error when description is missing', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([['PN-002', 'Electrical', '', 'pcs', '5.00']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.errors.some((e) => e.field === 'description')).toBe(true);
    });

    it('should flag error when price is non-numeric', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([['PN-002', 'Electrical', 'Wire', 'pcs', 'abc']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.errors.some((e) => e.field === 'price' && e.message === 'Price must be numeric')).toBe(true);
    });

    it('should flag error when price is negative', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([['PN-002', 'Electrical', 'Wire', 'pcs', '-5']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.errors.some((e) => e.field === 'price' && e.message === 'Price must be a positive number')).toBe(true);
    });

    it('should flag error when price has more than 2 decimal places', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([['PN-002', 'Electrical', 'Wire', 'pcs', '9.999']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.errors.some((e) => e.field === 'price' && e.message.includes('2 decimal'))).toBe(true);
    });

    it('should flag error when part_number is longer than 50 characters', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const longPn = 'A'.repeat(51);
      const buffer = makeValidCsvBuffer([[longPn, 'Electrical', 'Wire', 'pcs', '1.00']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.errors.some((e) => e.field === 'part_number' && e.message.includes('50 characters'))).toBe(true);
    });

    it('should produce a summary message showing valid vs total counts for mixed results', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([
        ['PN-OK', 'Electrical', 'Good item', 'pcs', '1.00'],
        ['', 'Electrical', 'Bad item', 'pcs', '1.00'],
      ]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.totalRows).toBe(2);
      expect(result.validRows).toBe(1);
      expect(result.invalidRows).toBe(1);
      expect(result.message).toContain('1 out of 2');
    });

    it('should also check part_numbers that exist in archive (deletedRepo)', async () => {
      mockInventoryRepo.find.mockResolvedValueOnce([]);
      mockDeletedRepo.find.mockResolvedValueOnce([{ part_number: 'PN-ARCHIVED' }]);
      mockCategoryService.findAll.mockResolvedValueOnce({ data: [{ name: 'Electrical' }] });
      const buffer = makeValidCsvBuffer([['PN-ARCHIVED', 'Electrical', 'Wire', 'pcs', '5.00']]);

      const result = await service.validateCsv(buffer, companyAdmin as any);
      expect(result.validRows).toBe(0);
      expect(result.errors.some((e) => e.message === 'Part number already exists')).toBe(true);
    });
  });

  // IMPORT VALIDATED ROWS
  describe('importValidatedRows', () => {
    it('should throw ForbiddenException when comp_id is null', async () => {
      await expect(service.importValidatedRows([], noCompUser as any)).rejects.toThrow(ForbiddenException);
    });

    it('should import all rows successfully and write audit logs', async () => {
      const rows = [
        { rowNumber: 2, part_number: 'PN-001', category: 'Electrical', description: 'Wire', unit: 'pcs', price: 5.99 },
        { rowNumber: 3, part_number: 'PN-002', category: 'Electrical', description: 'Cable', unit: 'm', price: 2.5 },
      ];
      const savedItem1 = { id: 10, part_number: 'PN-001' };
      const savedItem2 = { id: 11, part_number: 'PN-002' };
      mockInventoryRepo.create.mockImplementation((data) => data);
      mockInventoryRepo.save
        .mockResolvedValueOnce(savedItem1)
        .mockResolvedValueOnce(savedItem2);
      mockLogRepo.create.mockImplementation((data) => data);
      mockLogRepo.save.mockResolvedValue({});

      const result = await service.importValidatedRows(rows, companyAdmin as any);
      expect(result.imported).toBe(2);
      expect(result.skipped).toBe(0);
      expect(result.errors).toHaveLength(0);
      expect(result.message).toContain('Successfully imported all 2');
    });

    it('should record error and continue when a single row fails to save', async () => {
      const rows = [
        { rowNumber: 2, part_number: 'PN-001', category: 'Electrical', description: 'Wire', unit: 'pcs', price: 5 },
        { rowNumber: 3, part_number: 'PN-002', category: 'Electrical', description: 'Cable', unit: 'm', price: 2 },
      ];
      mockInventoryRepo.create.mockImplementation((data) => data);
      mockInventoryRepo.save
        .mockRejectedValueOnce(new Error('DB constraint violation')) // row 1 fails
        .mockResolvedValueOnce({ id: 11 });                          // row 2 succeeds
      mockLogRepo.create.mockImplementation((data) => data);
      mockLogRepo.save.mockResolvedValue({});

      const result = await service.importValidatedRows(rows, companyAdmin as any);
      expect(result.imported).toBe(1);
      expect(result.skipped).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].row).toBe(2);
      expect(result.message).toContain('1 items imported');
    });

    it('should return "No items imported" message when all rows fail', async () => {
      const rows = [
        { rowNumber: 2, part_number: 'PN-001', category: 'Electrical', description: 'Wire', unit: 'pcs', price: 5 },
      ];
      mockInventoryRepo.create.mockImplementation((data) => data);
      mockInventoryRepo.save.mockRejectedValue(new Error('Table locked'));

      const result = await service.importValidatedRows(rows, companyAdmin as any);
      expect(result.imported).toBe(0);
      expect(result.message).toContain('No items were imported');
    });

    it('should write a CREATE audit log for every successfully imported row', async () => {
      const rows = [
        { rowNumber: 2, part_number: 'PN-001', category: 'Electrical', description: 'Wire', unit: 'pcs', price: 5 },
      ];
      mockInventoryRepo.create.mockImplementation((data) => data);
      mockInventoryRepo.save.mockResolvedValueOnce({ id: 10 });
      mockLogRepo.create.mockImplementation((data) => data);
      mockLogRepo.save.mockResolvedValueOnce({});

      await service.importValidatedRows(rows, companyAdmin as any);
      expect(mockLogRepo.save).toHaveBeenCalledTimes(1);
      expect(mockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CREATE', part_number: 'PN-001' }),
      );
    });

    it('should import with is_mobile_preload=0 for all rows', async () => {
      const rows = [
        { rowNumber: 2, part_number: 'PN-001', category: 'Electrical', description: 'Wire', unit: 'pcs', price: 5 },
      ];
      mockInventoryRepo.create.mockImplementation((data) => data);
      mockInventoryRepo.save.mockResolvedValueOnce({ id: 10 });
      mockLogRepo.create.mockImplementation((data) => data);
      mockLogRepo.save.mockResolvedValueOnce({});

      await service.importValidatedRows(rows, companyAdmin as any);
      expect(mockInventoryRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ is_mobile_preload: 0, status: true }),
      );
    });
  });
});