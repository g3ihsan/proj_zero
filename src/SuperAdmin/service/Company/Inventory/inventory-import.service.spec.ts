import { Test, TestingModule } from '@nestjs/testing';
import { InventoryImportService, ValidatedRow } from './inventory-import.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException } from '@nestjs/common';
import { InventoryItem } from '../../../entity/inventory-item.entity';
import { InventoryLog } from '../../../entity/inventory-log.entity';
import { InventoryDeleted } from '../../../entity/inventory-deleted.entity';
import { CategoryService } from '../Category/category.service';

// ─── CSV builder helper ───────────────────────────────────────────────────────
function makeCsv(rows: string[]): Buffer {
  const header = 'Part Number,Category,Description,Unit,Price';
  return Buffer.from([header, ...rows].join('\n'));
}

// ─── Pre-built valid row (used in importValidatedRows tests) ──────────────────
function makeValidRow(overrides: Partial<ValidatedRow> = {}): ValidatedRow {
  return {
    rowNumber: 2,
    part_number: 'PN-001',
    category: 'Electrical',
    description: 'Copper Wire 2mm',
    unit: 'Each',
    price: 12.5,
    ...overrides,
  };
}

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

  const mockCategoryService = {
    findAll: jest.fn(),
  };

  // ─── User fixtures ────────────────────────────────────────────────────────
  const companyAdmin = {
    userId: 1,
    email: 'admin@company.com',
    role: 2,
    role_name: 'Company Admin',
    story_id: 'COMP-001',
    Comp_Story_id: null,
  };

  const managerUser = {
    userId: 2,
    email: 'manager@company.com',
    role: 3,
    role_name: 'Manager',
    story_id: 'MANA-001',
    Comp_Story_id: 'COMP-001',
  };

  // ─── Default mock setup (2 categories, no existing items) ─────────────────
  function setupDefaults() {
    mockCategoryService.findAll.mockResolvedValue({
      data: [{ name: 'Electrical' }, { name: 'Plumbing' }],
    });
    mockInventoryRepo.find.mockResolvedValue([]);
    mockDeletedRepo.find.mockResolvedValue([]);
    mockInventoryRepo.create.mockImplementation((data) => data);
    mockInventoryRepo.save.mockImplementation((data) => Promise.resolve(data));
    mockLogRepo.create.mockImplementation((data) => data);
    mockLogRepo.save.mockResolvedValue({});
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryImportService,
        { provide: getRepositoryToken(InventoryItem), useValue: mockInventoryRepo },
        { provide: getRepositoryToken(InventoryLog),  useValue: mockLogRepo },
        { provide: getRepositoryToken(InventoryDeleted), useValue: mockDeletedRepo },
        { provide: CategoryService, useValue: mockCategoryService },
      ],
    }).compile();

    service = module.get<InventoryImportService>(InventoryImportService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // VALIDATE CSV — Company ID resolution
  // ═══════════════════════════════════════════════════════════════════════════
  describe('validateCsv — company ID resolution', () => {
    it('should use story_id for Company Admin (role 2)', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,Electrical,Wire 2mm,pcs,5.99']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.validRows).toBe(1);
      expect(result.rowsToImport).toHaveLength(1);
    });

    it('should use Comp_Story_id for Manager (role 3)', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-002,Electrical,Bolt,pcs,0.50']);

      const result = await service.validateCsv(csv, managerUser);

      expect(result.validRows).toBe(1);
      expect(result.rowsToImport).toHaveLength(1);
    });

    it('should throw ForbiddenException when companyId cannot be resolved', async () => {
      const noCompanyUser = { ...managerUser, Comp_Story_id: null };
      const csv = makeCsv(['PN-001,Electrical,Wire,pcs,5.00']);

      await expect(service.validateCsv(csv, noCompanyUser)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // VALIDATE CSV — CSV parsing
  // ═══════════════════════════════════════════════════════════════════════════
  describe('validateCsv — CSV parsing', () => {
    it('should return a structured error result (not throw) for malformed CSV', async () => {
      setupDefaults();
      const badBuffer = Buffer.from('\x00\x01\x02');

      const result = await service.validateCsv(badBuffer, companyAdmin);

      expect(result.rowsToImport).toHaveLength(0);
      expect(result.errors.length).toBeGreaterThanOrEqual(1);
    });

    it('should return "No data" result for a CSV with headers only', async () => {
      setupDefaults();
      const csv = Buffer.from('Part Number,Category,Description,Unit,Price\n');

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.totalRows).toBe(0);
      expect(result.rowsToImport).toHaveLength(0);
      expect(result.message).toContain('No data');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // VALIDATE CSV — Row-level validation rules
  // ═══════════════════════════════════════════════════════════════════════════
  describe('validateCsv — row validation', () => {
    it('should reject a row with a missing part number', async () => {
      setupDefaults();
      const csv = makeCsv([',Electrical,Wire,pcs,5.00']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.invalidRows).toBe(1);
      expect(result.rowsToImport).toHaveLength(0);
      expect(result.errors.find((e) => e.field === 'part_number')?.message).toContain('required');
    });

    it('should reject a row with a missing category', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,,Wire,pcs,5.00']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.invalidRows).toBe(1);
      expect(result.errors.find((e) => e.field === 'category')?.message).toContain('required');
    });

    it('should reject a row with a category that does not exist', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,Nonexistent,Wire,pcs,5.00']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.invalidRows).toBe(1);
      expect(result.errors.find((e) => e.field === 'category')?.message).toContain(
        'Category does not exist',
      );
    });

    it('should reject a row with a missing description', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,Electrical,,pcs,5.00']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.errors.find((e) => e.field === 'description')?.message).toContain('required');
    });

    it('should reject a row with a missing unit', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,Electrical,Wire,,5.00']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.errors.find((e) => e.field === 'unit')?.message).toContain('required');
    });

    it('should reject a row with a missing price', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,Electrical,Wire,pcs,']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.errors.find((e) => e.field === 'price')?.message).toContain('required');
    });

    it('should reject a row with a non-numeric price', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,Electrical,Wire,pcs,abc']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.errors.find((e) => e.field === 'price')?.message).toContain('numeric');
    });

    it('should reject a row with a negative price', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,Electrical,Wire,pcs,-1.00']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.errors.find((e) => e.field === 'price')?.message).toContain('positive');
    });

    it('should reject a row whose price has more than 2 decimal places', async () => {
      setupDefaults();
      const csv = makeCsv(['PN-001,Electrical,Wire,pcs,5.999']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.errors.find((e) => e.field === 'price')?.message).toContain('2 decimal');
    });

    it('should reject a row whose part number already exists in active inventory', async () => {
      setupDefaults();
      mockInventoryRepo.find.mockResolvedValueOnce([{ part_number: 'PN-001' }]);
      const csv = makeCsv(['PN-001,Electrical,Wire,pcs,5.00']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.invalidRows).toBe(1);
      expect(result.errors.find((e) => e.field === 'part_number')?.message).toContain(
        'already exists',
      );
    });

    it('should reject the second occurrence of a duplicate part number within the same CSV', async () => {
      setupDefaults();
      const csv = makeCsv([
        'PN-DUP,Electrical,Wire A,pcs,5.00',
        'PN-DUP,Electrical,Wire B,pcs,6.00',
      ]);

      const result = await service.validateCsv(csv, companyAdmin);

      const dupErrors = result.errors.filter((e) =>
        e.message.includes('Duplicate part number'),
      );
      expect(dupErrors.length).toBeGreaterThanOrEqual(1);
      // Only the first occurrence should be in rowsToImport
      expect(result.rowsToImport).toHaveLength(1);
      expect(result.rowsToImport[0].part_number).toBe('PN-DUP');
    });

    it('should mark all valid rows in rowsToImport', async () => {
      setupDefaults();
      const csv = makeCsv([
        'PN-A01,Electrical,Cable 1m,m,3.50',
        'PN-A02,Plumbing,Pipe 10cm,pcs,7.00',
      ]);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.totalRows).toBe(2);
      expect(result.validRows).toBe(2);
      expect(result.invalidRows).toBe(0);
      expect(result.rowsToImport).toHaveLength(2);
      expect(result.errors).toHaveLength(0);
    });

    it('should produce a partial valid/invalid split when some rows pass and some fail', async () => {
      setupDefaults();
      const csv = makeCsv([
        'PN-OK,Electrical,Good item,pcs,10.00',  // valid
        ',Electrical,No part number,pcs,10.00',   // invalid
      ]);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.totalRows).toBe(2);
      expect(result.validRows).toBe(1);
      expect(result.invalidRows).toBe(1);
      expect(result.rowsToImport).toHaveLength(1);
      expect(result.message).toContain('out of');
    });

    it('should return a message indicating nothing is ready when all rows are invalid', async () => {
      setupDefaults();
      const csv = makeCsv([',,,, ', ',,,, ']);

      const result = await service.validateCsv(csv, companyAdmin);

      expect(result.rowsToImport).toHaveLength(0);
      expect(result.message).toContain('errors');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // IMPORT VALIDATED ROWS — Company ID resolution
  // ═══════════════════════════════════════════════════════════════════════════
  describe('importValidatedRows — company ID resolution', () => {
    it('should throw ForbiddenException when companyId cannot be resolved', async () => {
      const noCompanyUser = { ...managerUser, Comp_Story_id: null };

      await expect(
        service.importValidatedRows([makeValidRow()], noCompanyUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // IMPORT VALIDATED ROWS
  // ═══════════════════════════════════════════════════════════════════════════
  describe('importValidatedRows — successful import', () => {
    it('should import all provided rows and return imported count', async () => {
      setupDefaults();
      const rows = [
        makeValidRow({ rowNumber: 2, part_number: 'PN-A01' }),
        makeValidRow({ rowNumber: 3, part_number: 'PN-A02' }),
      ];

      const result = await service.importValidatedRows(rows, companyAdmin);

      expect(result.imported).toBe(2);
      expect(result.skipped).toBe(0);
      expect(result.errors).toHaveLength(0);
      expect(result.message).toContain('Successfully imported all 2');
    });

    it('should call inventoryRepo.save once per row', async () => {
      setupDefaults();
      const rows = [makeValidRow({ part_number: 'PN-S01' }), makeValidRow({ part_number: 'PN-S02' })];

      await service.importValidatedRows(rows, companyAdmin);

      expect(mockInventoryRepo.save).toHaveBeenCalledTimes(2);
    });

    it('should create the inventory item with the correct companyId for Company Admin', async () => {
      setupDefaults();
      await service.importValidatedRows([makeValidRow()], companyAdmin);

      expect(mockInventoryRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ comp_story_id: 'COMP-001' }),
      );
    });

    it('should create the inventory item with the correct companyId for Manager', async () => {
      setupDefaults();
      await service.importValidatedRows([makeValidRow()], managerUser);

      expect(mockInventoryRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ comp_story_id: 'COMP-001' }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // IMPORT VALIDATED ROWS — DB failure handling
  // ═══════════════════════════════════════════════════════════════════════════
  describe('importValidatedRows — database error handling', () => {
    it('should record a database error and continue importing remaining rows', async () => {
      setupDefaults();
      mockInventoryRepo.save
        .mockRejectedValueOnce(new Error('unique constraint violation'))
        .mockResolvedValue({});

      const rows = [
        makeValidRow({ rowNumber: 2, part_number: 'PN-FAIL' }),
        makeValidRow({ rowNumber: 3, part_number: 'PN-PASS' }),
      ];

      const result = await service.importValidatedRows(rows, companyAdmin);

      expect(result.imported).toBe(1);
      expect(result.skipped).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].field).toBe('database');
      expect(result.errors[0].value).toBe('PN-FAIL');
    });

    it('should return zero imported and a message when all rows fail at DB level', async () => {
      setupDefaults();
      mockInventoryRepo.save.mockRejectedValue(new Error('DB down'));

      const rows = [makeValidRow({ part_number: 'PN-F1' }), makeValidRow({ part_number: 'PN-F2' })];

      const result = await service.importValidatedRows(rows, companyAdmin);

      expect(result.imported).toBe(0);
      expect(result.skipped).toBe(2);
      expect(result.message).toContain('No items were imported');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // IMPORT VALIDATED ROWS — Audit log
  // ═══════════════════════════════════════════════════════════════════════════
  describe('importValidatedRows — audit log', () => {
    it('should write a CREATE audit log for each successfully imported row', async () => {
      setupDefaults();
      const rows = [
        makeValidRow({ rowNumber: 2, part_number: 'PN-L01' }),
        makeValidRow({ rowNumber: 3, part_number: 'PN-L02' }),
      ];

      await service.importValidatedRows(rows, companyAdmin);

      expect(mockLogRepo.save).toHaveBeenCalledTimes(2);
      expect(mockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CREATE' }),
      );
    });

    it('should record CSV_IMPORT source in the audit log changes field', async () => {
      setupDefaults();
      await service.importValidatedRows([makeValidRow()], companyAdmin);

      const createCall = mockLogRepo.create.mock.calls[0][0];
      const changes = JSON.parse(createCall.changes);
      expect(changes.source).toBe('CSV_IMPORT');
    });

    it('should not write an audit log for a row that failed to save', async () => {
      setupDefaults();
      mockInventoryRepo.save.mockRejectedValueOnce(new Error('DB error'));

      await service.importValidatedRows([makeValidRow()], companyAdmin);

      expect(mockLogRepo.save).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // FULL FLOW — validate then import
  // ═══════════════════════════════════════════════════════════════════════════
  describe('full validate → import flow', () => {
    it('should import exactly the rows returned in rowsToImport from validateCsv', async () => {
      setupDefaults();
      const csv = makeCsv([
        'PN-F01,Electrical,Cable,m,3.50',    // valid
        ',Plumbing,Pipe,pcs,7.00',            // invalid — no part number
      ]);

      // Step 1: validate
      const validateResult = await service.validateCsv(csv, companyAdmin);
      expect(validateResult.rowsToImport).toHaveLength(1);

      // Step 2: import the valid rows
      const importResult = await service.importValidatedRows(
        validateResult.rowsToImport,
        companyAdmin,
      );

      expect(importResult.imported).toBe(1);
      expect(importResult.errors).toHaveLength(0);
    });
  });
});