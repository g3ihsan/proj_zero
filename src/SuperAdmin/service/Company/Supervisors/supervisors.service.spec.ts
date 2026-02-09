import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsService } from './supervisors.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { User } from '../../user-login.service';

jest.mock('bcrypt');

describe('SupervisorsService', () => {
  let service: SupervisorsService;
  let repo: Repository<User>;
  let dataSource: DataSource;

  const mockRepo = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    update: jest.fn(),
  };

  const mockQueryRunner = {
    connect: jest.fn(),
    release: jest.fn(),
    hasTable: jest.fn(),
    query: jest.fn(),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(() => mockQueryRunner),
    query: jest.fn(),
  };

  const jwtUser = { story_id: 'COMP123', role: 2 };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupervisorsService,
        { provide: getRepositoryToken(User), useValue: mockRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<SupervisorsService>(SupervisorsService);
    repo = module.get(getRepositoryToken(User));
    dataSource = module.get(DataSource);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ================= CREATE =================
  describe('create', () => {
    const dto = {
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane@mail.com',
      phone: '8888888888',
    } as any;

    it('should throw if not company admin', async () => {
      await expect(service.create(dto, { story_id: 'X', role: 1 }))
        .rejects.toThrow(ForbiddenException);
    });

    it('should throw if email already exists', async () => {
      mockRepo.findOne.mockResolvedValue({ id: 1 });

      await expect(service.create(dto, jwtUser))
        .rejects.toThrow(ConflictException);
    });

    it('should create supervisor successfully', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      mockQueryRunner.hasTable.mockResolvedValue(true);
      mockDataSource.query
        .mockResolvedValueOnce([]) // last code
        .mockResolvedValueOnce(undefined); // insert

      mockRepo.create.mockReturnValue({ id: 2 });
      mockRepo.save.mockResolvedValue({});

      const result = await service.create(dto, jwtUser);

      expect(result.message).toBe('Supervisor created successfully');
      expect(mockRepo.save).toHaveBeenCalled();
      expect(mockDataSource.query).toHaveBeenCalled();
    });
  });

  // ================= FIND ALL =================
  describe('findAll', () => {
    it('should fetch supervisors', async () => {
      mockDataSource.query.mockResolvedValue([{ name: 'Sup1' }]);

      const result = await service.findAll(jwtUser);
      expect(result).toEqual([{ name: 'Sup1' }]);
    });

    it('should block non-admin', async () => {
      await expect(service.findAll({ story_id: 'X', role: 1 }))
        .rejects.toThrow(ForbiddenException);
    });
  });

  // ================= FIND ONE =================
  describe('findOne', () => {
    it('should return supervisor', async () => {
      mockDataSource.query.mockResolvedValue([{ Story_id: 'SUP-001' }]);

      const result = await service.findOne('SUP-001', jwtUser);
      expect(result.Story_id).toBe('SUP-001');
    });

    it('should throw if not found', async () => {
      mockDataSource.query.mockResolvedValue([]);
      await expect(service.findOne('BAD', jwtUser))
        .rejects.toThrow(NotFoundException);
    });
  });

  // ================= UPDATE =================
  describe('updateByStoryId', () => {
    it('should update supervisor details', async () => {
      jest.spyOn(service, 'findOne').mockResolvedValue({ Story_id: 'SUP-001' } as any);

      mockDataSource.query.mockResolvedValue(undefined);
      mockRepo.update.mockResolvedValue(undefined);

      const result = await service.updateByStoryId(
        'SUP-001',
        { firstName: 'Updated' } as any,
        jwtUser,
      );

      expect(result.message).toBe('Supervisor updated successfully');
      expect(mockDataSource.query).toHaveBeenCalled();
    });

    it('should throw if no fields provided', async () => {
      jest.spyOn(service, 'findOne').mockResolvedValue({ Story_id: 'SUP-001' } as any);

      await expect(
        service.updateByStoryId('SUP-001', {} as any, jwtUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ================= DELETE =================
  describe('removeByStoryId', () => {
    it('should delete supervisor and user', async () => {
      jest.spyOn(service, 'findOne').mockResolvedValue({ Story_id: 'SUP-001' } as any);
      mockRepo.findOne.mockResolvedValue({ id: 1 });
      mockRepo.remove.mockResolvedValue(undefined);

      const result = await service.removeByStoryId('SUP-001', jwtUser);

      expect(result.message).toBe('Supervisor deleted successfully');
      expect(mockRepo.remove).toHaveBeenCalled();
    });
  });

  // ================= ACTIVATE / DEACTIVATE =================
  describe('companyActivateDeactivate', () => {
    it('should toggle active status', async () => {
      mockRepo.findOne.mockResolvedValue({ Story_id: 'SUP-001', isActive: true });
      mockRepo.update.mockResolvedValue(undefined);

      const result = await service.companyActivateDeactivate('SUP-001', jwtUser);

      expect(result.status).toBe(false);
      expect(result.message).toContain('deactivated');
    });

    it('should throw if user not found', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(
        service.companyActivateDeactivate('BAD', jwtUser),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
