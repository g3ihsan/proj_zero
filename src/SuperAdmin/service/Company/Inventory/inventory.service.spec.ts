import { Test, TestingModule } from '@nestjs/testing';
import { InventoryService } from './inventory.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InventoryItem } from '../../../entity/inventory-item.entity';
import { InventoryLog } from '../../../entity/inventory-log.entity';
import { InventoryDeleted } from '../../../entity/inventory-deleted.entity';
import { DataSource } from 'typeorm';
import { CategoryService } from '../Category/category.service';

describe('InventoryService', () => {
  let service: InventoryService;

  const mockInventoryRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockLogRepo = {
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockDeletedRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockDataSource = {
    query: jest.fn(),
  };

  const mockCategoryService = {
    findAll: jest.fn(),
  };

  const companyAdmin = { userId: 1, email: 'admin@company.com', role: 2, role_name: 'Company Admin', story_id: 'COMP-001', Comp_Story_id: null };
  const managerUser = { userId: 2, email: 'manager@company.com', role: 3, role_name: 'Manager', story_id: 'MANA-001', Comp_Story_id: 'COMP-001' };
  const supervisorUser = { userId: 3, email: 'sup@company.com', role: 4, role_name: 'Supervisor', story_id: 'SUP-001', Comp_Story_id: 'COMP-001' };

  const sampleItem = {
    id: 1,
    part_number: 'PN-001',
    category: 'Electrical',
    description: 'Wire',
    unit: 'pcs',
    price: 10,
    is_mobile_preload: false,
    comp_story_id: 'COMP-001',
    created_at: new Date(),
    updated_at: new Date(),
  };

  function mockQb(items: any[] = [], total = 0) {
    const qb: any = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(items),
      getManyAndCount: jest.fn().mockResolvedValue([items, total]),
    };
    return qb;
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: getRepositoryToken(InventoryItem), useValue: mockInventoryRepo },
        { provide: getRepositoryToken(InventoryLog), useValue: mockLogRepo },
        { provide: getRepositoryToken(InventoryDeleted), useValue: mockDeletedRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: CategoryService, useValue: mockCategoryService },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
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
      category: 'Electrical',
      description: 'Wire 2mm',
      unit: 'pcs',
      price: 5.99,
      is_mobile_preload: false,
    } as any;

    it('should throw ForbiddenException for supervisor (role 4)', async () => {
      await expect(service.create(dto, supervisorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when companyId cannot be resolved', async () => {
      await expect(
        service.create(dto, { role: 3, story_id: 'X', Comp_Story_id: null } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when category does not exist', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({
        data: [{ name: 'Plumbing' }],
      });

      await expect(service.create(dto, companyAdmin)).rejects.toThrow(BadRequestException);
    });

    it('should create an inventory item and write audit log', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({
        data: [{ name: 'Electrical' }],
      });
      mockInventoryRepo.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      mockDeletedRepo.findOne.mockResolvedValue(null);

      const created = { ...sampleItem, part_number: 'PN-001' };
      mockInventoryRepo.create.mockReturnValueOnce(created);
      mockInventoryRepo.save.mockResolvedValueOnce(created);
      mockLogRepo.create.mockReturnValueOnce({});
      mockLogRepo.save.mockResolvedValueOnce({});

      const result = await service.create(dto, companyAdmin);
      expect(result.data).not.toBeNull();
      expect(result.data!.part_number).toBe('PN-001');
      expect(mockLogRepo.save).toHaveBeenCalled();
    });

    it('should use Comp_Story_id as companyId for manager (role 3)', async () => {
      mockCategoryService.findAll.mockResolvedValueOnce({
        data: [{ name: 'Electrical' }],
      });
      mockInventoryRepo.findOne.mockResolvedValue(null);
      mockDeletedRepo.findOne.mockResolvedValue(null);
      mockInventoryRepo.create.mockReturnValueOnce(sampleItem);
      mockInventoryRepo.save.mockResolvedValueOnce(sampleItem);
      mockLogRepo.create.mockReturnValueOnce({});
      mockLogRepo.save.mockResolvedValueOnce({});

      await service.create(dto, managerUser);
      expect(mockInventoryRepo.save).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ALL
  // ═══════════════════════════════════════════════════════════════
  describe('findAll', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(
        service.findAll({} as any, supervisorUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should return paginated results when page and limit are provided', async () => {
      const items = [sampleItem];
      const qb = mockQb(items, 1);
      mockInventoryRepo.createQueryBuilder.mockReturnValueOnce(qb);

      const result = await service.findAll(
        { page: 1, limit: 10 } as any,
        companyAdmin,
      );
      const payload = result.data as any;
      expect(payload.items).toHaveLength(1);
      expect(payload.pagination.total).toBe(1);
    });

    it('should return all results without pagination when page/limit are absent', async () => {
      const items = [sampleItem, { ...sampleItem, part_number: 'PN-002' }];
      const qb = mockQb(items);
      mockInventoryRepo.createQueryBuilder.mockReturnValueOnce(qb);

      const result = await service.findAll({} as any, companyAdmin);
      const data = result.data as any[];
      expect(data).toHaveLength(2);
    });

    it('should filter by category when provided', async () => {
      const qb = mockQb([sampleItem]);
      mockInventoryRepo.createQueryBuilder.mockReturnValueOnce(qb);

      await service.findAll({ category: 'Electrical' } as any, companyAdmin);
      expect(qb.andWhere).toHaveBeenCalledWith(
        'item.category = :category',
        { category: 'Electrical' },
      );
    });

    it('should filter by search term across part_number, description, and category', async () => {
      const qb = mockQb([]);
      mockInventoryRepo.createQueryBuilder.mockReturnValueOnce(qb);

      await service.findAll({ search: 'wire' } as any, companyAdmin);
      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('LIKE :search'),
        expect.objectContaining({ search: '%wire%' }),
      );
    });

    it('should filter by is_mobile_preload flag when provided', async () => {
      const qb = mockQb([]);
      mockInventoryRepo.createQueryBuilder.mockReturnValueOnce(qb);

      await service.findAll({ is_mobile_preload: true } as any, companyAdmin);
      expect(qb.andWhere).toHaveBeenCalledWith(
        'item.is_mobile_preload = :preload',
        { preload: true },
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ONE
  // ═══════════════════════════════════════════════════════════════
  describe('findOne', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.findOne('PN-001', supervisorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when item not found', async () => {
      mockInventoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.findOne('PN-999', companyAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should return the inventory item when found', async () => {
      mockInventoryRepo.findOne.mockResolvedValueOnce(sampleItem);
      const result = await service.findOne('PN-001', companyAdmin);
      expect(result.data).not.toBeNull();
      expect(result.data!.part_number).toBe('PN-001');
    });

    it('should scope lookup to the requesting company', async () => {
      mockInventoryRepo.findOne.mockResolvedValueOnce(null);
      await service.findOne('PN-001', companyAdmin).catch(() => {});
      expect(mockInventoryRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ comp_story_id: 'COMP-001' }),
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // UPDATE
  // ═══════════════════════════════════════════════════════════════
  describe('update', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(
        service.update('PN-001', {} as any, supervisorUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when item not found', async () => {
      mockInventoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.update('PN-999', { description: 'New' } as any, companyAdmin),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when no fields actually changed', async () => {
      const item = { ...sampleItem };
      mockInventoryRepo.findOne.mockResolvedValueOnce(item);

      await expect(
        service.update(
          'PN-001',
          {
            description: sampleItem.description,
            price: sampleItem.price,
          } as any,
          companyAdmin,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update changed fields and write audit log', async () => {
      const item = { ...sampleItem };
      mockInventoryRepo.findOne.mockResolvedValueOnce(item);
      mockCategoryService.findAll.mockResolvedValueOnce({
        data: [{ name: 'Plumbing' }],
      });
      const updated = { ...item, category: 'Plumbing' };
      mockInventoryRepo.save.mockResolvedValueOnce(updated);
      mockLogRepo.create.mockReturnValueOnce({});
      mockLogRepo.save.mockResolvedValueOnce({});

      const result = await service.update(
        'PN-001',
        { category: 'Plumbing' } as any,
        companyAdmin,
      );
      expect(result.data).not.toBeNull();
      expect(result.data!.category).toBe('Plumbing');
      expect(mockLogRepo.save).toHaveBeenCalled();
    });

    it('should validate new category against existing categories', async () => {
      const item = { ...sampleItem };
      mockInventoryRepo.findOne.mockResolvedValueOnce(item);
      mockCategoryService.findAll.mockResolvedValueOnce({
        data: [{ name: 'Electrical' }],
      });

      await expect(
        service.update('PN-001', { category: 'Nonexistent' } as any, companyAdmin),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // DELETE (SOFT DELETE → ARCHIVE)
  // ═══════════════════════════════════════════════════════════════
  describe('remove', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.remove('PN-001', supervisorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when item not found', async () => {
      mockInventoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.remove('PN-999', companyAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should archive the item and remove from active inventory', async () => {
      mockInventoryRepo.findOne.mockResolvedValueOnce(sampleItem);
      const archived = { ...sampleItem, deleted_year: new Date().getFullYear() };
      mockDeletedRepo.create.mockReturnValueOnce(archived);
      mockDeletedRepo.save.mockResolvedValueOnce(archived);
      mockLogRepo.create.mockReturnValueOnce({});
      mockLogRepo.save.mockResolvedValueOnce({});
      mockInventoryRepo.remove.mockResolvedValueOnce({});

      const result = await service.remove('PN-001', companyAdmin);
      expect(result.message).toContain('deleted and archived');
      expect(mockDeletedRepo.save).toHaveBeenCalled();
      expect(mockInventoryRepo.remove).toHaveBeenCalledWith(sampleItem);
    });

    it('should archive with the current year', async () => {
      const currentYear = new Date().getFullYear();
      mockInventoryRepo.findOne.mockResolvedValueOnce(sampleItem);
      mockDeletedRepo.create.mockImplementation((data) => data);
      mockDeletedRepo.save.mockResolvedValueOnce({});
      mockLogRepo.create.mockReturnValueOnce({});
      mockLogRepo.save.mockResolvedValueOnce({});
      mockInventoryRepo.remove.mockResolvedValueOnce({});

      await service.remove('PN-001', companyAdmin);
      expect(mockDeletedRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ deleted_year: currentYear }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // TOGGLE MOBILE PRELOAD
  // ═══════════════════════════════════════════════════════════════
  describe('toggleMobilePreload', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.toggleMobilePreload('PN-001', supervisorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when item not found', async () => {
      mockInventoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.toggleMobilePreload('PN-999', companyAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should enable mobile preload when it is currently false', async () => {
      const item = { ...sampleItem, is_mobile_preload: false };
      mockInventoryRepo.findOne.mockResolvedValueOnce(item);
      mockInventoryRepo.save.mockResolvedValueOnce({ ...item, is_mobile_preload: true });
      mockLogRepo.create.mockReturnValueOnce({});
      mockLogRepo.save.mockResolvedValueOnce({});

      const result = await service.toggleMobilePreload('PN-001', companyAdmin);
      expect(result.data).not.toBeNull();
      expect(result.data!.is_mobile_preload).toBe(true);
      expect(result.message).toContain('enabled');
    });

    it('should disable mobile preload when it is currently true', async () => {
      const item = { ...sampleItem, is_mobile_preload: true };
      mockInventoryRepo.findOne.mockResolvedValueOnce(item);
      mockInventoryRepo.save.mockResolvedValueOnce({ ...item, is_mobile_preload: false });
      mockLogRepo.create.mockReturnValueOnce({});
      mockLogRepo.save.mockResolvedValueOnce({});

      const result = await service.toggleMobilePreload('PN-001', companyAdmin);
      expect(result.data).not.toBeNull();
      expect(result.data!.is_mobile_preload).toBe(false);
      expect(result.message).toContain('disabled');
    });

    it('should write a PRELOAD_TOGGLE audit log entry', async () => {
      const item = { ...sampleItem, is_mobile_preload: false };
      mockInventoryRepo.findOne.mockResolvedValueOnce(item);
      mockInventoryRepo.save.mockResolvedValueOnce({ ...item, is_mobile_preload: true });
      mockLogRepo.create.mockReturnValueOnce({});
      mockLogRepo.save.mockResolvedValueOnce({});

      await service.toggleMobilePreload('PN-001', companyAdmin);
      expect(mockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'PRELOAD_TOGGLE' }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // GET MOBILE PRELOADED ITEMS
  // ═══════════════════════════════════════════════════════════════
  describe('getMobilePreloadedItems', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.getMobilePreloadedItems(supervisorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return only mobile-preloaded items', async () => {
      const preloadedItems = [
        { ...sampleItem, is_mobile_preload: true },
      ];
      mockInventoryRepo.find.mockResolvedValueOnce(preloadedItems);

      const result = await service.getMobilePreloadedItems(companyAdmin);
      expect(result.data).toHaveLength(1);
      expect(mockInventoryRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_mobile_preload: true }),
        }),
      );
    });

    it('should return empty array when no preloaded items exist', async () => {
      mockInventoryRepo.find.mockResolvedValueOnce([]);
      const result = await service.getMobilePreloadedItems(companyAdmin);
      expect(result.data).toEqual([]);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // AUDIT LOGS
  // ═══════════════════════════════════════════════════════════════
  describe('getAuditLogs', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.getAuditLogs(supervisorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return paginated audit logs', async () => {
      const logs = [
        {
          id: 1,
          part_number: 'PN-001',
          action: 'CREATE',
          changed_by: 'MANA-001',
          changes: null,
          created_at: new Date(),
        },
      ];
      const qb: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([logs, 1]),
      };
      mockLogRepo.createQueryBuilder.mockReturnValueOnce(qb);
      mockDataSource.query.mockResolvedValue([{ name: 'John Manager' }]);

      const result = await service.getAuditLogs(companyAdmin, 1, 20);
      const payload = result.data as any;
      expect(payload.items).toHaveLength(1);
      expect(payload.pagination.total).toBe(1);
    });

    it('should filter by partNumber when provided', async () => {
      const qb: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      mockLogRepo.createQueryBuilder.mockReturnValueOnce(qb);

      await service.getAuditLogs(companyAdmin, 1, 20, 'PN-001');
      expect(qb.andWhere).toHaveBeenCalledWith(
        'log.part_number = :partNumber',
        { partNumber: 'PN-001' },
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // GET ARCHIVED ITEMS
  // ═══════════════════════════════════════════════════════════════
  describe('getArchivedItems', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.getArchivedItems(supervisorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return all archived items', async () => {
      const archived = [{ part_number: 'PN-001', deleted_year: 2024 }];
      const qb: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(archived),
      };
      mockDeletedRepo.createQueryBuilder.mockReturnValueOnce(qb);

      const result = await service.getArchivedItems(companyAdmin);
      expect(result.data).not.toBeNull();
      expect(result.data!).toEqual(archived);
    });

    it('should filter archived items by year when provided', async () => {
      const qb: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      mockDeletedRepo.createQueryBuilder.mockReturnValueOnce(qb);

      await service.getArchivedItems(companyAdmin, 2023);
      expect(qb.andWhere).toHaveBeenCalledWith(
        'deleted.deleted_year = :year',
        { year: 2023 },
      );
    });
  });
});