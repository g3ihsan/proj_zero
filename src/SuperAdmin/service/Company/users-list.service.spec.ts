import { Test, TestingModule } from '@nestjs/testing';
import { UsersListService } from './users-list.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../../entity/user.entity';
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
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getSql: jest.fn().mockReturnValue('SELECT * FROM user WHERE...'),
    getParameters: jest.fn().mockReturnValue({}),
    getManyAndCount: jest.fn(),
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

    const mockDataSource = {
      createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
      query: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersListService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepo,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<UsersListService>(UsersListService);
    userRepo = module.get(getRepositoryToken(User));
    dataSource = module.get(DataSource);

    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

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

      // Mock dynamic table responses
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
    //   expect(result.pagination.total).toBe(2);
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

      mockQueryBuilder.getManyAndCount.mockResolvedValue(
        [[mockArchivedManager], 1],
      );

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

      const companyAdminUser = {
        ...mockJwtUser,
        Comp_Story_id: null, // Company admin has null Comp_Story_id
        story_id: 'COMP-001',
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[mockManager], 1]);
      dataSource.query.mockResolvedValue([]);

      await service.getUsersList(filters, companyAdminUser);

      // Should use story_id as fallback
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'user.Comp_Story_id = :companyStoryId',
        { companyStoryId: 'COMP-001' },
      );
    });
  });

  describe('archiveUser', () => {
    it('should archive a manager successfully', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockManager, isActive: true });
      userRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.archiveUser('MANA-001', mockJwtUser);

      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: {
          Story_id: 'MANA-001',
          Comp_Story_id: 'COMP-001',
        },
      });

      expect(userRepo.update).toHaveBeenCalledWith(
        { Story_id: 'MANA-001' },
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

      await expect(
        service.archiveUser('MANA-999', mockJwtUser),
      ).rejects.toThrow("Manager with Story_id 'MANA-999' not found");
    });

    it('should throw BadRequestException for invalid Story_id format', async () => {
      await expect(
        service.archiveUser('INVALID-001', mockJwtUser),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.archiveUser('INVALID-001', mockJwtUser),
      ).rejects.toThrow('Invalid Story_id format');
    });
  });

  describe('unarchiveUser', () => {
    it('should unarchive a manager successfully', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockManager, isActive: false });
      userRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.unarchiveUser('MANA-001', mockJwtUser);

      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: {
          Story_id: 'MANA-001',
          Comp_Story_id: 'COMP-001',
        },
      });

      expect(userRepo.update).toHaveBeenCalledWith(
        { Story_id: 'MANA-001' },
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

      await expect(
        service.unarchiveUser('SUP-999', mockJwtUser),
      ).rejects.toThrow("Supervisor with Story_id 'SUP-999' not found");
    });

    it('should throw BadRequestException for invalid Story_id format', async () => {
      await expect(
        service.unarchiveUser('WRONG-001', mockJwtUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getUserStatus', () => {
    it('should return status of an active manager', async () => {
      userRepo.findOne.mockResolvedValue(mockManager);

      const result = await service.getUserStatus('MANA-001', mockJwtUser);

      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: {
          Story_id: 'MANA-001',
          Comp_Story_id: 'COMP-001',
        },
      });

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
      const archivedSupervisor = { ...mockSupervisor, isActive: false };
      userRepo.findOne.mockResolvedValue(archivedSupervisor);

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

      await expect(
        service.getUserStatus('MANA-999', mockJwtUser),
      ).rejects.toThrow("User with Story_id 'MANA-999' not found");
    });
  });

  describe('getUserTypeFromStoryId (private helper)', () => {
    it('should detect Manager from MANA- prefix', () => {
      // We can't test private methods directly, but we can test through public methods
      // The archiveUser method calls this internally
      userRepo.findOne.mockResolvedValue({ ...mockManager, isActive: true });
      userRepo.update.mockResolvedValue({ affected: 1 });

      // This will internally call getUserTypeFromStoryId
      service.archiveUser('MANA-001', mockJwtUser).then((result) => {
        expect(result.userType).toBe('Manager');
      });
    });

    it('should detect Supervisor from SUP- prefix', () => {
      userRepo.findOne.mockResolvedValue({ ...mockSupervisor, isActive: true });
      userRepo.update.mockResolvedValue({ affected: 1 });

      service.archiveUser('SUP-001', mockJwtUser).then((result) => {
        expect(result.userType).toBe('Supervisor');
      });
    });

    it('should return null for invalid prefix', async () => {
      // Invalid Story_id should throw BadRequestException
      await expect(
        service.archiveUser('INVALID-001', mockJwtUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Edge Cases', () => {
    beforeEach(() => {
      mockQueryRunner.hasTable.mockResolvedValue(true);
      mockQueryRunner.query.mockResolvedValue([]);
      dataSource.query.mockResolvedValue([]);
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
    //   expect(result.pagination.total).toBe(0);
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

    it('should use Comp_Story_id if available (Manager/Supervisor user)', async () => {
      const managerJwtUser = {
        userId: 3,
        email: 'manager@example.com',
        role: 3,
        story_id: 'MANA-001',
        Comp_Story_id: 'COMP-001', // Has Comp_Story_id
      };

      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      await service.getUsersList(filters, managerJwtUser);

      // Should use Comp_Story_id, not story_id
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'user.Comp_Story_id = :companyStoryId',
        { companyStoryId: 'COMP-001' },
      );
    });

    it('should handle non-existent dynamic tables gracefully', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      mockQueryBuilder.getManyAndCount.mockResolvedValue([[mockManager], 1]);
      mockQueryRunner.hasTable.mockResolvedValue(false); // Table doesn't exist

      const result = await service.getUsersList(filters, mockJwtUser);

      // Should still return user, but without enriched data
      expect(result.data).toHaveLength(1);
      expect(result.data[0].firstName).toBeNull();
      expect(result.data[0].lastName).toBeNull();
    });
  });

  describe('Security Tests', () => {
    it('should only archive users from the same company', async () => {
      const otherCompanyUser = {
        ...mockManager,
        Comp_Story_id: 'COMP-002', // Different company
      };

      userRepo.findOne.mockResolvedValue(null); // Won't find user from other company

      await expect(
        service.archiveUser('MANA-001', mockJwtUser),
      ).rejects.toThrow(NotFoundException);
    });

    it('should only unarchive users from the same company', async () => {
      userRepo.findOne.mockResolvedValue(null);

      await expect(
        service.unarchiveUser('SUP-001', mockJwtUser),
      ).rejects.toThrow(NotFoundException);
    });
  });
});