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

  const mockInventoryRepo = {
    findOne: jest.fn(),
  };

  // jwtUser for Company Admin (role 2)
  const companyAdmin = { userId: 1, email: 'admin@company.com', role: 2, role_name: 'Company Admin', story_id: 'COMP-001', Comp_Story_id: null };
  // jwtUser for Manager (role 3)
  const manager = { userId: 2, email: 'manager@company.com', role: 3, role_name: 'Manager', story_id: 'MANA-001', Comp_Story_id: 'COMP-001' };
  // jwtUser for Supervisor (role 4) — no access
  const supervisor = { userId: 3, email: 'sup@company.com', role: 4, role_name: 'Supervisor', story_id: 'SUP-001', Comp_Story_id: 'COMP-001' };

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

  // ═══════════════════════════════════════════════════════════════
  // CREATE
  // ═══════════════════════════════════════════════════════════════
  describe('create', () => {
    const dto = { name: 'Electrical' } as any;

    it('should throw ForbiddenException for supervisor (role 4)', async () => {
      await expect(service.create(dto, supervisor)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when companyId cannot be resolved', async () => {
      await expect(
        service.create(dto, { role: 2, story_id: null, Comp_Story_id: null } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException when category name already exists (case-insensitive)', async () => {
      // QB returns an existing category
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(
        mockQb({ id: 1, name: 'electrical' }),
      );

      await expect(service.create(dto, companyAdmin)).rejects.toThrow(ConflictException);
    });

    it('should create a category successfully for Company Admin', async () => {
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb(null));
      const cat = { id: 1, name: 'Electrical', comp_story_id: 'COMP-001' };
      mockCategoryRepo.create.mockReturnValueOnce(cat);
      mockCategoryRepo.save.mockResolvedValueOnce(cat);

      const result = await service.create(dto, companyAdmin);
      expect(result.data).toEqual(cat);
    });

    it('should create a category successfully for Manager (role 3)', async () => {
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb(null));
      const cat = { id: 2, name: 'Plumbing', comp_story_id: 'COMP-001' };
      mockCategoryRepo.create.mockReturnValueOnce(cat);
      mockCategoryRepo.save.mockResolvedValueOnce(cat);

      const result = await service.create({ name: 'Plumbing' } as any, manager);
      expect(result.data).toEqual(cat);
    });

    it('should scope the uniqueness check to the requesting company', async () => {
      const qb = mockQb(null);
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(qb);
      mockCategoryRepo.create.mockReturnValueOnce({});
      mockCategoryRepo.save.mockResolvedValueOnce({});

      await service.create(dto, companyAdmin);
      expect(qb.where).toHaveBeenCalledWith(
        'category.comp_story_id = :companyId',
        { companyId: 'COMP-001' },
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ALL
  // ═══════════════════════════════════════════════════════════════
  describe('findAll', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.findAll(supervisor)).rejects.toThrow(ForbiddenException);
    });

    it('should return all categories for the company in alphabetical order', async () => {
      const categories = [
        { id: 1, name: 'Electrical' },
        { id: 2, name: 'Plumbing' },
      ];
      mockCategoryRepo.find.mockResolvedValueOnce(categories);

      const result = await service.findAll(companyAdmin);
      expect(result.data).toEqual(categories);
      expect(mockCategoryRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({ order: { name: 'ASC' } }),
      );
    });

    it('should return empty data array when no categories exist', async () => {
      mockCategoryRepo.find.mockResolvedValueOnce([]);
      const result = await service.findAll(companyAdmin);
      expect(result.data).toEqual([]);
    });

    it('should use Comp_Story_id for managers (role 3)', async () => {
      mockCategoryRepo.find.mockResolvedValueOnce([]);
      await service.findAll(manager);
      expect(mockCategoryRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { comp_story_id: 'COMP-001' },
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ONE
  // ═══════════════════════════════════════════════════════════════
  describe('findOne', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.findOne(1, supervisor)).rejects.toThrow(ForbiddenException);
    });

    it('should return category when found', async () => {
      const cat = { id: 1, name: 'Electrical', comp_story_id: 'COMP-001' };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);

      const result = await service.findOne(1, companyAdmin);
      expect(result.data).toEqual(cat);
    });

    it('should throw NotFoundException when category not found', async () => {
      mockCategoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.findOne(999, companyAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should scope lookup to the requesting company (prevents cross-company read)', async () => {
      mockCategoryRepo.findOne.mockResolvedValueOnce(null);
      await service.findOne(1, companyAdmin).catch(() => {});

      expect(mockCategoryRepo.findOne).toHaveBeenCalledWith(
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
    const updateDto = { name: 'Mechanical' } as any;

    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.update(1, updateDto, supervisor)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when category not found', async () => {
      mockCategoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.update(999, updateDto, companyAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when new name already used by another category', async () => {
      const cat = { id: 1, name: 'Electrical', comp_story_id: 'COMP-001' };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);

      // Duplicate check QB returns another record
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(
        mockQb({ id: 2, name: 'Mechanical' }),
      );

      await expect(service.update(1, updateDto, companyAdmin)).rejects.toThrow(ConflictException);
    });

    it('should update category name successfully', async () => {
      const cat = { id: 1, name: 'Electrical', comp_story_id: 'COMP-001' };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(mockQb(null)); // no duplicate
      const updated = { ...cat, name: 'Mechanical' };
      mockCategoryRepo.save.mockResolvedValueOnce(updated);

      const result = await service.update(1, updateDto, companyAdmin);
      expect(result.data).toEqual(updated);
    });

    it('should exclude self from uniqueness check (allow renaming to same name)', async () => {
      const cat = { id: 1, name: 'Electrical', comp_story_id: 'COMP-001' };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      const qb = mockQb(null);
      mockCategoryRepo.createQueryBuilder.mockReturnValueOnce(qb);
      mockCategoryRepo.save.mockResolvedValueOnce(cat);

      await service.update(1, { name: 'Electrical' } as any, companyAdmin);
      // andWhere called with id exclusion
      expect(qb.andWhere).toHaveBeenCalledWith('category.id != :id', { id: 1 });
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // DELETE
  // ═══════════════════════════════════════════════════════════════
  describe('remove', () => {
    it('should throw ForbiddenException for unauthorized roles', async () => {
      await expect(service.remove(1, supervisor)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when category not found', async () => {
      mockCategoryRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.remove(999, companyAdmin)).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when category is in use by an inventory item', async () => {
      const cat = { id: 1, name: 'Electrical', comp_story_id: 'COMP-001' };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      // Inventory item found using this category
      mockInventoryRepo.findOne.mockResolvedValueOnce({ id: 5, category: 'Electrical' });

      await expect(service.remove(1, companyAdmin)).rejects.toThrow(ConflictException);
    });

    it('should delete the category when it is not in use', async () => {
      const cat = { id: 1, name: 'Electrical', comp_story_id: 'COMP-001' };
      mockCategoryRepo.findOne.mockResolvedValueOnce(cat);
      mockInventoryRepo.findOne.mockResolvedValueOnce(null); // not in use
      mockCategoryRepo.remove.mockResolvedValueOnce({});

      const result = await service.remove(1, companyAdmin);
      expect(result.message).toContain('deleted successfully');
      expect(mockCategoryRepo.remove).toHaveBeenCalledWith(cat);
    });
  });
});