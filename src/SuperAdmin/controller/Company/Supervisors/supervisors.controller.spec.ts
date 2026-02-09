import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsController } from './supervisors.controller';
import { SupervisorsService } from '../../../service/Company/Supervisors/supervisors.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ExecutionContext } from '@nestjs/common';

describe('SupervisorsController', () => {
  let controller: SupervisorsController;
  let service: SupervisorsService;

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

  const mockSupervisorsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    updateByStoryId: jest.fn(),
    removeByStoryId: jest.fn(),
    companyActivateDeactivate: jest.fn(),
  };

  /** Mock Guard that always allows requests */
  const mockJwtAuthGuard = {
    canActivate: jest.fn((context: ExecutionContext) => true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SupervisorsController],
      providers: [
        {
          provide: SupervisorsService,
          useValue: mockSupervisorsService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(mockJwtAuthGuard)
      .compile();

    controller = module.get<SupervisorsController>(SupervisorsController);
    service = module.get<SupervisorsService>(SupervisorsService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ---------------- CREATE ----------------
  describe('create', () => {
    it('should create a supervisor', async () => {
      const dto = { firstName: 'Jane', lastName: 'Doe' } as any;
      const result = { message: 'Supervisor created' };

      mockSupervisorsService.create.mockResolvedValue(result);

      expect(await controller.create(dto, mockRequest)).toEqual(result);
      expect(service.create).toHaveBeenCalledWith(dto, mockJwtUser);
    });
  });

  // ---------------- FIND ALL ----------------
  describe('findAll', () => {
    it('should return all supervisors', async () => {
      const result = [{ Story_id: 'SUP-001' }];

      mockSupervisorsService.findAll.mockResolvedValue(result);

      expect(await controller.findAll(mockRequest)).toEqual(result);
      expect(service.findAll).toHaveBeenCalledWith(mockJwtUser);
    });
  });

  // ---------------- FIND ONE ----------------
  describe('findOne', () => {
    it('should return a single supervisor', async () => {
      const result = { Story_id: 'SUP-001' };

      mockSupervisorsService.findOne.mockResolvedValue(result);

      expect(await controller.findOne('SUP-001', mockRequest)).toEqual(result);
      expect(service.findOne).toHaveBeenCalledWith('SUP-001', mockJwtUser);
    });
  });

  // ---------------- UPDATE ----------------
  describe('update', () => {
    it('should update a supervisor', async () => {
      const dto = { firstName: 'Updated' } as any;
      const result = { message: 'Updated successfully' };

      mockSupervisorsService.updateByStoryId.mockResolvedValue(result);

      expect(await controller.update('SUP-001', dto, mockRequest)).toEqual(result);
      expect(service.updateByStoryId).toHaveBeenCalledWith(
        'SUP-001',
        dto,
        mockJwtUser,
      );
    });
  });

  // ---------------- DELETE ----------------
  describe('remove', () => {
    it('should delete a supervisor', async () => {
      const result = { message: 'Deleted successfully' };

      mockSupervisorsService.removeByStoryId.mockResolvedValue(result);

      expect(await controller.remove('SUP-001', mockRequest)).toEqual(result);
      expect(service.removeByStoryId).toHaveBeenCalledWith(
        'SUP-001',
        mockJwtUser,
      );
    });
  });

  // ---------------- ACTIVATE / DEACTIVATE ----------------
  describe('companyActivateDeactivate', () => {
    it('should toggle supervisor active status', async () => {
      const result = { message: 'Status updated' };

      mockSupervisorsService.companyActivateDeactivate.mockResolvedValue(result);

      expect(
        await controller.companyActivateDeactivate('SUP-001', mockRequest),
      ).toEqual(result);

      expect(service.companyActivateDeactivate).toHaveBeenCalledWith(
        'SUP-001',
        mockJwtUser,
      );
    });
  });
});
