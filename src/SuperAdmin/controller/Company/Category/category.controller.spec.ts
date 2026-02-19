import { Test, TestingModule } from '@nestjs/testing';
import { CategoryController } from './category.controller';
import { CategoryService } from '../../../service/Company/Category/category.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/common/filters/roles.guard';
import { ExecutionContext } from '@nestjs/common';

describe('CategoryController', () => {
  let controller: CategoryController;
  let service: CategoryService;

  const mockJwtUser = {
    userId: 2,
    email: 'admin@company.com',
    role: 2,
    role_name: 'Company Admin',
    story_id: 'COMP-001',
    Comp_Story_id: null,
  };

  const mockRequest = { user: mockJwtUser } as any;

  const mockCategoryService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockGuard = {
    canActivate: jest.fn((_: ExecutionContext) => true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CategoryController],
      providers: [{ provide: CategoryService, useValue: mockCategoryService }],
    })
      .overrideGuard(JwtAuthGuard).useValue(mockGuard)
      .overrideGuard(RolesGuard).useValue(mockGuard)
      .compile();

    controller = module.get<CategoryController>(CategoryController);
    service = module.get<CategoryService>(CategoryService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ─── CREATE ─────────────────────────────────────────────────────────────────
  describe('create', () => {
    it('should call service.create with dto and req.user, then return the result', async () => {
      const dto = { name: 'Electrical' } as any;
      const result = { data: { id: 1, name: 'Electrical' }, message: 'Category created successfully' };
      mockCategoryService.create.mockResolvedValueOnce(result);

      expect(await controller.create(dto, mockRequest)).toEqual(result);
      expect(service.create).toHaveBeenCalledWith(dto, mockJwtUser);
    });
  });

  // ─── FIND ALL ────────────────────────────────────────────────────────────────
  describe('findAll', () => {
    it('should call service.findAll and return all categories', async () => {
      const result = {
        data: [{ id: 1, name: 'Electrical' }, { id: 2, name: 'Plumbing' }],
        message: 'Categories fetched successfully',
      };
      mockCategoryService.findAll.mockResolvedValueOnce(result);

      expect(await controller.findAll(mockRequest)).toEqual(result);
      expect(service.findAll).toHaveBeenCalledWith(mockJwtUser);
    });
  });

  // ─── FIND ONE ────────────────────────────────────────────────────────────────
  describe('findOne', () => {
    it('should call service.findOne with correct id and user', async () => {
      const result = { data: { id: 1, name: 'Electrical' }, message: 'Category fetched successfully' };
      mockCategoryService.findOne.mockResolvedValueOnce(result);

      expect(await controller.findOne(1, mockRequest)).toEqual(result);
      expect(service.findOne).toHaveBeenCalledWith(1, mockJwtUser);
    });
  });

  // ─── UPDATE ──────────────────────────────────────────────────────────────────
  describe('update', () => {
    it('should call service.update with id, dto, and user', async () => {
      const dto = { name: 'Mechanical' } as any;
      const result = { data: { id: 1, name: 'Mechanical' }, message: 'Category updated successfully' };
      mockCategoryService.update.mockResolvedValueOnce(result);

      expect(await controller.update(1, dto, mockRequest)).toEqual(result);
      expect(service.update).toHaveBeenCalledWith(1, dto, mockJwtUser);
    });
  });

  // ─── DELETE ──────────────────────────────────────────────────────────────────
  describe('remove', () => {
    it('should call service.remove with id and user', async () => {
      const result = { message: 'Category "Electrical" deleted successfully' };
      mockCategoryService.remove.mockResolvedValueOnce(result);

      expect(await controller.remove(1, mockRequest)).toEqual(result);
      expect(service.remove).toHaveBeenCalledWith(1, mockJwtUser);
    });
  });
});