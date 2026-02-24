import { Test, TestingModule } from '@nestjs/testing';
import { CategoryService } from './category.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InventoryCategory } from '../../../entity/inventory-category.entity';
import { InventoryItem } from '../../../entity/inventory-item.entity';

describe('CategoryService', () => {
  let service: CategoryService;

  const mockCategoryRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockInventoryRepo = { findOne: jest.fn() };

  const companyAdmin = { id: 1, email: 'admin@co.com', role: 2, story_id: 'COMP-001', comp_id: 5 };
  const manager      = { id: 2, email: 'mgr@co.com',   role: 3, story_id: 'MANA-001', comp_id: 5 };
  const supervisor   = { id: 3, email: 'sup@co.com',   role: 4, story_id: 'SUP-001',  comp_id: 5 };
  const noCompUser   = { id: 4, email: 'super@super.com', role: 2, story_id: 'X', comp_id: null };

  function mockQb(result: any = null) {
    return {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(result),
    };
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoryService,
        { provide: getRepositoryToken(InventoryCategory), useValue: mockCategoryRepo },
        { provide: getRepositoryToken(InventoryItem), useValue: mockInventoryRepo },
      ],
    }).compile();

    service = module.get<CategoryService>(CategoryService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // CREATE
  describe('create', () => {
    const dto = { name: 'Electrical' } as any;

    it('should throw ForbiddenException for supervisor (role 4)', async () => {
      await expect(service.create(dto, supervisor as any)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when comp_id cannot be resolved (null)', async () => {
      await expect(service.create(dto, noCompUser as any)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException when category name already exists (case-insensitive)', async () => {
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb({ id: 1, name: 'electrical' }));
      await expect(service.create(dto, companyAdmin as any)).rejects.toThrow(ConflictException);
    });

    it('should create a category successfully for Company Admin (role 2)', async () => {
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb(null));
      const cat = { id: 1, name: 'Electrical', comp_id: 5, status: true };
      mockCategoryRepo.create.mockReturnValueOnce(cat);
      mockCategoryRepo.save.mockResolvedValueOnce(cat);

      const result = await service.create(dto, companyAdmin as any);
      expect(result.data).toEqual(cat);
    });

    it('should create a category successfully for Manager (role 3)', async () => {
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb(null));
      const cat = { id: 2, name: 'Plumbing', comp_id: 5, status: true };
      mockCategoryRepo.create.mockReturnValueOnce(cat);
      mockCategoryRepo.save.mockResolvedValueOnce(cat);

      const result = await service.create({ name: 'Plumbing' } as any, manager as any);
      expect(result.data).toEqual(cat);
    });

    it('should scope the uniqueness check to the requesting company via comp_id', async () => {
      const qb = mockQb(null);
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(qb);
      mockCategoryRepo.create.mockReturnValueOnce({});
      mockCategoryRepo.save.mockResolvedValueOnce({});

      await service.create(dto, companyAdmin as any);
      expect(qb.where).toHaveBeenCalledWith('category.comp_id = :companyId', { companyId: 5 });
    });

    it('should create with status=true', async () => {
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb(null));
      mockCategoryRepo.create.mockReturnValueOnce({ status: true });
      mockCategoryRepo.save.mockResolvedValueOnce({ status: true });

      await service.create(dto, companyAdmin as any);
      expect(mockCategoryRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ status: true }),
      );
    });
  });

  // FIND ALL
  describe('findAll', () => {
    it('should throw ForbiddenException for supervisor (role 4)', async () => {
      await expect(service.findAll(supervisor as any)).rejects.toThrow(ForbiddenException);
    });

    it('should return all categories for the company sorted alphabetically', async () => {
      const categories = [{ id: 1, name: 'Electrical' }, { id: 2, name: 'Plumbing' }];
      mockCategoryRepo.find.mockResolvedValueOnce(categories);

      const result = await service.findAll(companyAdmin as any);
      expect(result.data).toEqual(categories);
      expect(mockCategoryRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({ order: { name: 'ASC' } }),
      );
    });

    it('should scope query to the requesting company via comp_id', async () => {
      mockCategoryRepo.find.mockResolvedValueOnce([]);
      await service.findAll(companyAdmin as any);
      expect(mockCategoryRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { comp_id: 5 } }),
      );
    });

    it('should return empty data array when no categories exist', async () => {
      mockCategoryRepo.find.mockResolvedValueOnce([]);
      const result = await service.findAll(companyAdmin as any);
      expect(result.data).toEqual([]);
    });
  });

  // FIND ONE
  describe('findOne', () => {
    it('should throw ForbiddenException for supervisor', async () => {
      await expect(service.findOne(1, supervisor as any)).rejects.toThrow(ForbiddenException);
    });

    it('should return category when found by id', async () => {
      const cat = { id: 1, name: 'Electrical', comp_id: 5 };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);

      const result = await service.findOne(1, companyAdmin as any);
      expect(result.data).toEqual(cat);
    });

    it('should throw NotFoundException when category not found', async () => {
      mockCategoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.findOne(999, companyAdmin as any)).rejects.toThrow(NotFoundException);
    });

    it('should scope lookup to the requesting company (prevents cross-company access)', async () => {
      mockCategoryRepo.findOne.mockResolvedValueOnce(null);
      await service.findOne(1, companyAdmin as any).catch(() => {});
      expect(mockCategoryRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ comp_id: 5 }) }),
      );
    });
  });

  // UPDATE
  describe('update', () => {
    const updateDto = { name: 'Mechanical' } as any;

    it('should throw ForbiddenException for supervisor', async () => {
      await expect(service.update(1, updateDto, supervisor as any)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when category not found', async () => {
      mockCategoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.update(999, updateDto, companyAdmin as any)).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when new name already used by another category', async () => {
      const cat = { id: 1, name: 'Electrical', comp_id: 5 };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb({ id: 2, name: 'Mechanical' }));

      await expect(service.update(1, updateDto, companyAdmin as any)).rejects.toThrow(ConflictException);
    });

    it('should update category name successfully', async () => {
      const cat = { id: 1, name: 'Electrical', comp_id: 5 };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb(null)); // no duplicate
      const updated = { ...cat, name: 'Mechanical' };
      mockCategoryRepo.save.mockResolvedValueOnce(updated);

      const result = await service.update(1, updateDto, companyAdmin as any);
      expect(result.data).toEqual(updated);
    });

    it('should exclude self from the uniqueness check (allow renaming to same name)', async () => {
      const cat = { id: 1, name: 'Electrical', comp_id: 5 };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      const qb = mockQb(null);
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(qb);
      mockCategoryRepo.save.mockResolvedValueOnce(cat);

      await service.update(1, { name: 'Electrical' } as any, companyAdmin as any);
      expect(qb.andWhere).toHaveBeenCalledWith('category.id != :id', { id: 1 });
    });
  });

  // REMOVE
  describe('remove', () => {
    it('should throw ForbiddenException for supervisor', async () => {
      await expect(service.remove(1, supervisor as any)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when category not found', async () => {
      mockCategoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.remove(999, companyAdmin as any)).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when category is in use by an inventory item', async () => {
      const cat = { id: 1, name: 'Electrical', comp_id: 5 };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      mockInventoryRepo.findOne.mockResolvedValueOnce({ id: 5, category: 'Electrical' });

      await expect(service.remove(1, companyAdmin as any)).rejects.toThrow(ConflictException);
    });

    it('should delete the category when it is not in use', async () => {
      const cat = { id: 1, name: 'Electrical', comp_id: 5 };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      mockInventoryRepo.findOne.mockResolvedValueOnce(null);
      mockCategoryRepo.remove.mockResolvedValueOnce({});

      const result = await service.remove(1, companyAdmin as any);
      expect(result.message).toContain('deleted successfully');
      expect(mockCategoryRepo.remove).toHaveBeenCalledWith(cat);
    });

    it('should check inventory usage scoped to the requesting company', async () => {
      const cat = { id: 1, name: 'Electrical', comp_id: 5 };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      mockInventoryRepo.findOne.mockResolvedValueOnce(null);
      mockCategoryRepo.remove.mockResolvedValueOnce({});

      await service.remove(1, companyAdmin as any);
      expect(mockInventoryRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ comp_id: 5 }) }),
      );
    });
  });
});