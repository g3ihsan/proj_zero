import { Test, TestingModule } from '@nestjs/testing';
import { UsersListService } from './users-list.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../../entity/user.entity';
import { Manager } from '../../entity/manager.entity';
import { Supervisor } from '../../entity/supervisor.entity';
import { DataSource } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { GetUsersListDto, UserTypeFilter, StatusFilter } from '../../dto/login-user/get-users-list.dto';

describe('UsersListService', () => {
  let service: UsersListService;
  let userRepo: any;
  let dataSource: any;

  const mockJwtUser = {
    userId: 2,
    email: 'companyadmin@example.com',
    role: 2,
    role_name: 'Company Admin',
    story_id: 'COMP-001',
    Comp_Story_id: null,
  };

  const mockManager = {
    id: 3,
    Story_id: 'MANA-001',
    email: 'manager@example.com',
    role: 3,
    isActive: true,
    Comp_Story_id: 'COMP-001',
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  };

  const mockSupervisor = {
    id: 4,
    Story_id: 'SUP-001',
    email: 'supervisor@example.com',
    role: 4,
    isActive: true,
    Comp_Story_id: 'COMP-001',
    createdAt: new Date('2025-01-02'),
    updatedAt: new Date('2025-01-02'),
  };

  const mockArchivedManager = {
    id: 5,
    Story_id: 'MANA-002',
    email: 'archived@example.com',
    role: 3,
    isActive: false,
    Comp_Story_id: 'COMP-001',
    createdAt: new Date('2025-01-03'),
    updatedAt: new Date('2025-01-03'),
  };

  const mockQueryBuilder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getSql: jest.fn().mockReturnValue('SELECT * FROM user WHERE...'),
    getParameters: jest.fn().mockReturnValue({}),
    getManyAndCount: jest.fn(),
    getMany: jest.fn(),
  };

  const mockQueryRunner = {
    connect: jest.fn(),
    release: jest.fn(),
    hasTable: jest.fn(),
    query: jest.fn(),
  };

  beforeEach(async () => {
    const mockUserRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
      findOne: jest.fn(),
      update: jest.fn(),
      save: jest.fn(),
    };

    const mockManagerRepo = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    };

    const mockSupervisorRepo = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    };

    const mockDataSource = {
      createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
      query: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersListService,
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: getRepositoryToken(Manager), useValue: mockManagerRepo },
        { provide: getRepositoryToken(Supervisor), useValue: mockSupervisorRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<UsersListService>(UsersListService);
    userRepo = module.get(getRepositoryToken(User));
    dataSource = module.get(DataSource);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ═══════════════════════════════════════════════════════════════
  // GET USERS LIST
  // ═══════════════════════════════════════════════════════════════
  describe('getUsersList', () => {
    beforeEach(() => {
      mockQueryRunner.hasTable.mockResolvedValue(true);
      mockQueryRunner.query.mockResolvedValue([]);
      dataSource.query.mockResolvedValue([]);
    });

    it('should return active managers and supervisors', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([
        [mockManager, mockSupervisor],
        2,
      ]);

      dataSource.query
        .mockResolvedValueOnce([
          {
            Story_id: 'MANA-001',
            first_name: 'John',
            last_name: 'Doe',
            email: 'manager@example.com',
            phone: '+1234567890',
            comp_story_id: 'COMP-001',
          },
        ])
        .mockResolvedValueOnce([
          {
            Story_id: 'SUP-001',
            first_name: 'Jane',
            last_name: 'Smith',
            email: 'supervisor@example.com',
            phone: '+0987654321',
            comp_story_id: 'COMP-001',
          },
        ]);

      const result = await service.getUsersList(filters, mockJwtUser);

      expect(result.data).toHaveLength(2);
      expect(result.data[0].roleType).toBe('Manager');
      expect(result.data[1].roleType).toBe('Supervisor');
    });

    it('should filter only managers', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.MANAGERS,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[mockManager], 1]);
      dataSource.query.mockResolvedValue([
        {
          Story_id: 'MANA-001',
          first_name: 'John',
          last_name: 'Doe',
          email: 'manager@example.com',
          phone: '+1234567890',
          comp_story_id: 'COMP-001',
        },
      ]);

      const result = await service.getUsersList(filters, mockJwtUser);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].roleType).toBe('Manager');
      expect(result.data[0].storyId).toBe('MANA-001');
    });

    it('should filter only supervisors', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.SUPERVISORS,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[mockSupervisor], 1]);
      dataSource.query.mockResolvedValue([
        {
          Story_id: 'SUP-001',
          first_name: 'Jane',
          last_name: 'Smith',
          email: 'supervisor@example.com',
          phone: '+0987654321',
          comp_story_id: 'COMP-001',
        },
      ]);

      const result = await service.getUsersList(filters, mockJwtUser);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].roleType).toBe('Supervisor');
      expect(result.data[0].storyId).toBe('SUP-001');
    });

    it('should filter archived users', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ARCHIVED,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[mockArchivedManager], 1]);
      dataSource.query.mockResolvedValue([
        {
          Story_id: 'MANA-002',
          first_name: 'Archived',
          last_name: 'User',
          email: 'archived@example.com',
          phone: null,
          comp_story_id: 'COMP-001',
        },
      ]);

      const result = await service.getUsersList(filters, mockJwtUser);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].isActive).toBe(false);
    });

    it('should use story_id when Comp_Story_id is null (Company Admin)', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[mockManager], 1]);
      dataSource.query.mockResolvedValue([]);

      await service.getUsersList(filters, mockJwtUser);

      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'user.Comp_Story_id = :companyStoryId',
        { companyStoryId: 'COMP-001' },
      );
    });

    it('should use Comp_Story_id if available (Manager user)', async () => {
      const managerJwtUser = {
        userId: 3,
        email: 'manager@example.com',
        role: 3,
        role_name: 'Manager',
        story_id: 'MANA-001',
        Comp_Story_id: 'COMP-001',
      };

      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      await service.getUsersList(filters, managerJwtUser);

      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'user.Comp_Story_id = :companyStoryId',
        { companyStoryId: 'COMP-001' },
      );
    });

    it('should handle empty results', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      const result = await service.getUsersList(filters, mockJwtUser);

      expect(result.data).toEqual([]);
    });

    it('should handle search with no matching results', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        search: 'nonexistent',
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      const result = await service.getUsersList(filters, mockJwtUser);

      expect(result.data).toEqual([]);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // ARCHIVE USER
  // ═══════════════════════════════════════════════════════════════
  describe('archiveUser', () => {
    it('should archive a manager successfully', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockManager, isActive: true });
      userRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.archiveUser('MANA-001', mockJwtUser);

      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: { Story_id: 'MANA-001', Comp_Story_id: 'COMP-001' },
      });
      expect(userRepo.update).toHaveBeenCalledWith(
         { Story_id: 'MANA-001', Comp_Story_id: 'COMP-001' },
        { isActive: false },
      );
      expect(result.message).toBe('Manager archived successfully');
      expect(result.isActive).toBe(false);
      expect(result.userType).toBe('Manager');
    });

    it('should archive a supervisor successfully', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockSupervisor, isActive: true });
      userRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.archiveUser('SUP-001', mockJwtUser);

      expect(result.message).toBe('Supervisor archived successfully');
      expect(result.userType).toBe('Supervisor');
    });

    it('should handle already archived user', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockManager, isActive: false });

      const result = await service.archiveUser('MANA-001', mockJwtUser);

      expect(userRepo.update).not.toHaveBeenCalled();
      expect(result.alreadyArchived).toBe(true);
      expect(result.isActive).toBe(false);
    });

    it('should throw NotFoundException when user not found', async () => {
      userRepo.findOne.mockResolvedValue(null);

      await expect(
        service.archiveUser('MANA-999', mockJwtUser),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid Story_id format', async () => {
      await expect(
        service.archiveUser('INVALID-001', mockJwtUser),
      ).rejects.toThrow(BadRequestException);
    });

    it('should only archive users from the same company', async () => {
      userRepo.findOne.mockResolvedValue(null); // cross-company returns nothing

      await expect(
        service.archiveUser('MANA-001', mockJwtUser),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // UNARCHIVE USER
  // ═══════════════════════════════════════════════════════════════
  describe('unarchiveUser', () => {
    it('should unarchive a manager successfully', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockManager, isActive: false });
      userRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.unarchiveUser('MANA-001', mockJwtUser);

      expect(userRepo.update).toHaveBeenCalledWith(
        { Story_id: 'MANA-001', Comp_Story_id: 'COMP-001' },
        { isActive: true },
      );
      expect(result.message).toBe('Manager unarchived successfully');
      expect(result.isActive).toBe(true);
      expect(result.userType).toBe('Manager');
    });

    it('should unarchive a supervisor successfully', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockSupervisor, isActive: false });
      userRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.unarchiveUser('SUP-001', mockJwtUser);

      expect(result.message).toBe('Supervisor unarchived successfully');
      expect(result.userType).toBe('Supervisor');
    });

    it('should handle already active user', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockManager, isActive: true });

      const result = await service.unarchiveUser('MANA-001', mockJwtUser);

      expect(userRepo.update).not.toHaveBeenCalled();
      expect(result.alreadyActive).toBe(true);
      expect(result.isActive).toBe(true);
    });

    it('should throw NotFoundException when user not found', async () => {
      userRepo.findOne.mockResolvedValue(null);

      await expect(
        service.unarchiveUser('SUP-999', mockJwtUser),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid Story_id format', async () => {
      await expect(
        service.unarchiveUser('WRONG-001', mockJwtUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // GET USER STATUS
  // ═══════════════════════════════════════════════════════════════
  describe('getUserStatus', () => {
    it('should return status of an active manager', async () => {
      userRepo.findOne.mockResolvedValue(mockManager);

      const result = await service.getUserStatus('MANA-001', mockJwtUser);

      expect(result).toEqual({
        storyId: 'MANA-001',
        email: 'manager@example.com',
        isActive: true,
        status: 'active',
        userType: 'Manager',
        role: 3,
      });
    });

    it('should return status of an archived supervisor', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockSupervisor, isActive: false });

      const result = await service.getUserStatus('SUP-001', mockJwtUser);

      expect(result.isActive).toBe(false);
      expect(result.status).toBe('archived');
      expect(result.userType).toBe('Supervisor');
    });

    it('should throw NotFoundException when user not found', async () => {
      userRepo.findOne.mockResolvedValue(null);

      await expect(
        service.getUserStatus('MANA-999', mockJwtUser),
      ).rejects.toThrow(NotFoundException);
    });
  });
});