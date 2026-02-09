import { Test, TestingModule } from '@nestjs/testing';
import { ManagersController } from './managers.controller';
import { ManagersService } from '../../../service/Company/Managers/managers.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ExecutionContext } from '@nestjs/common';

describe('ManagersController', () => {
  let controller: ManagersController;
  let service: ManagersService;

  const mockJwtUser = {
    userId: 1,
    email: 'admin@company.com',
    role: 2,
    story_id: 'COMP-001',
    Comp_Story_id: null,
  };

  const mockRequest = {
    user: mockJwtUser,
  } as any;

  const mockManagersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    updateByStoryId: jest.fn(),
    removeByStoryId: jest.fn(),
    companyActivateDeactivate: jest.fn(),
  };

  /** Mock Guard that always allows */
  const mockJwtAuthGuard = {
    canActivate: jest.fn((context: ExecutionContext) => true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ManagersController],
      providers: [
        {
          provide: ManagersService,
          useValue: mockManagersService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(mockJwtAuthGuard)
      .compile();

    controller = module.get<ManagersController>(ManagersController);
    service = module.get<ManagersService>(ManagersService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ---------------- CREATE ----------------
  describe('create', () => {
    it('should create a manager', async () => {
      const dto = { firstName: 'John', lastName: 'Doe' } as any;
      const result = { message: 'Manager created' };

      mockManagersService.create.mockResolvedValue(result);

      expect(await controller.create(dto, mockRequest)).toEqual(result);
      expect(service.create).toHaveBeenCalledWith(dto, mockJwtUser);
    });
  });

  // ---------------- FIND ALL ----------------
  describe('findAll', () => {
    it('should return all managers', async () => {
      const result = [{ Story_id: 'MANA-001' }];

      mockManagersService.findAll.mockResolvedValue(result);

      expect(await controller.findAll(mockRequest)).toEqual(result);
      expect(service.findAll).toHaveBeenCalledWith(mockJwtUser);
    });
  });

  // ---------------- FIND ONE ----------------
  describe('findOne', () => {
    it('should return a single manager', async () => {
      const result = { Story_id: 'MANA-001' };

      mockManagersService.findOne.mockResolvedValue(result);

      expect(await controller.findOne('MANA-001', mockRequest)).toEqual(result);
      expect(service.findOne).toHaveBeenCalledWith('MANA-001', mockJwtUser);
    });
  });

  // ---------------- UPDATE ----------------
  describe('update', () => {
    it('should update a manager', async () => {
      const dto = { firstName: 'Updated' } as any;
      const result = { message: 'Updated successfully' };

      mockManagersService.updateByStoryId.mockResolvedValue(result);

      expect(await controller.update('MANA-001', dto, mockRequest)).toEqual(result);
      expect(service.updateByStoryId).toHaveBeenCalledWith(
        'MANA-001',
        dto,
        mockJwtUser,
      );
    });
  });

  // ---------------- DELETE ----------------
  describe('remove', () => {
    it('should delete a manager', async () => {
      const result = { message: 'Deleted successfully' };

      mockManagersService.removeByStoryId.mockResolvedValue(result);

      expect(await controller.remove('MANA-001', mockRequest)).toEqual(result);
      expect(service.removeByStoryId).toHaveBeenCalledWith(
        'MANA-001',
        mockJwtUser,
      );
    });
  });

  // ---------------- ACTIVATE / DEACTIVATE ----------------
  describe('companyActivateDeactivate', () => {
    it('should toggle manager active status', async () => {
      const result = { message: 'Status updated' };

      mockManagersService.companyActivateDeactivate.mockResolvedValue(result);

      expect(
        await controller.companyACtivateDeactivate('MANA-001', mockRequest),
      ).toEqual(result);

      expect(service.companyActivateDeactivate).toHaveBeenCalledWith(
        'MANA-001',
        mockJwtUser,
      );
    });
  });
});
