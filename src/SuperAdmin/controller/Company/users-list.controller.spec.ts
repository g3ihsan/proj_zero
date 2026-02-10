import { Test, TestingModule } from '@nestjs/testing';
import { UsersListController } from './users-list.controller';
import { UsersListService } from '../../service/Company/users-list.service';
import { GetUsersListDto, UserTypeFilter, StatusFilter, SortBy, SortOrder } from '../../dto/login-user/get-users-list.dto';
import { ArchiveUserDto } from '../../dto/login-user/archive-user.dto';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';

describe('UsersListController', () => {
  let controller: UsersListController;
  let service: UsersListService;

  const mockUsersListService = {
    getUsersList: jest.fn(),
    archiveUser: jest.fn(),
    unarchiveUser: jest.fn(),
    getUserStatus: jest.fn(),
  };

  const mockJwtUser = {
    userId: 2,
    email: 'companyadmin@example.com',
    role: 2,
    story_id: 'COMP-001',
    Comp_Story_id: null,
  };

const mockRequest = {
  user: mockJwtUser,
} as RequestWithUser;


  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersListController],
      providers: [
        {
          provide: UsersListService,
          useValue: mockUsersListService,
        },
      ],
    }).compile();

    controller = module.get<UsersListController>(UsersListController);
    service = module.get<UsersListService>(UsersListService);

    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getUsersList', () => {
    it('should return list of users with pagination', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
        sortBy: SortBy.CREATED_DATE,
        sortOrder: SortOrder.DESC,
      };

      const mockResponse = {
        data: [
          {
            id: 3,
            storyId: 'MANA-001',
            email: 'manager@example.com',
            role: 3,
            roleType: 'Manager',
            isActive: true,
            firstName: 'John',
            lastName: 'Doe',
            fullName: 'John Doe',
            phone: '+1234567890',
          },
        ],
        // pagination: {
        //   total: 1,
        //   page: 1,
        //   limit: 10,
        //   totalPages: 1,
        // },
      };

      mockUsersListService.getUsersList.mockResolvedValue(mockResponse);

      const result = await controller.getUsersList(filters, mockRequest);

      expect(service.getUsersList).toHaveBeenCalledWith(filters, mockJwtUser);
      expect(result).toEqual(mockResponse);
    });

    it('should filter by managers only', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.MANAGERS,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      const mockResponse = {
        data: [
          {
            id: 3,
            storyId: 'MANA-001',
            roleType: 'Manager',
            isActive: true,
          },
        ],
        pagination: {
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      };

      mockUsersListService.getUsersList.mockResolvedValue(mockResponse);

      const result = await controller.getUsersList(filters, mockRequest);

      expect(service.getUsersList).toHaveBeenCalledWith(filters, mockJwtUser);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].roleType).toBe('Manager');
    });

    it('should filter by supervisors only', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.SUPERVISORS,
        status: StatusFilter.ACTIVE,
        page: 1,
        limit: 10,
      };

      const mockResponse = {
        data: [
          {
            id: 4,
            storyId: 'SUP-001',
            roleType: 'Supervisor',
            isActive: true,
          },
        ],
        pagination: {
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      };

      mockUsersListService.getUsersList.mockResolvedValue(mockResponse);

      const result = await controller.getUsersList(filters, mockRequest);

      expect(service.getUsersList).toHaveBeenCalledWith(filters, mockJwtUser);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].roleType).toBe('Supervisor');
    });

    it('should filter archived users', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ARCHIVED,
        page: 1,
        limit: 10,
      };

      const mockResponse = {
        data: [
          {
            id: 3,
            storyId: 'MANA-001',
            isActive: false,
          },
        ],
        pagination: {
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      };

      mockUsersListService.getUsersList.mockResolvedValue(mockResponse);

      const result = await controller.getUsersList(filters, mockRequest);

      expect(service.getUsersList).toHaveBeenCalledWith(filters, mockJwtUser);
      expect(result.data[0].isActive).toBe(false);
    });

    it('should handle search filter', async () => {
      const filters: GetUsersListDto = {
        type: UserTypeFilter.ALL,
        status: StatusFilter.ACTIVE,
        search: 'john',
        page: 1,
        limit: 10,
      };

      const mockResponse = {
        data: [
          {
            id: 3,
            storyId: 'MANA-001',
            firstName: 'John',
            fullName: 'John Doe',
          },
        ],
        pagination: {
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      };

      mockUsersListService.getUsersList.mockResolvedValue(mockResponse);

      const result = await controller.getUsersList(filters, mockRequest);

      expect(service.getUsersList).toHaveBeenCalledWith(filters, mockJwtUser);
      expect(result.data[0].firstName).toBe('John');
    });

    // it('should handle pagination', async () => {
    //   const filters: GetUsersListDto = {
    //     type: UserTypeFilter.ALL,
    //     status: StatusFilter.ACTIVE,
    //     page: 2,
    //     limit: 5,
    //   };

    //   const mockResponse = {
    //     data: [],
    //     pagination: {
    //       total: 12,
    //       page: 2,
    //       limit: 5,
    //       totalPages: 3,
    //     },
    //   };

    //   mockUsersListService.getUsersList.mockResolvedValue(mockResponse);

    //   const result = await controller.getUsersList(filters, mockRequest);

    //   expect(service.getUsersList).toHaveBeenCalledWith(filters, mockJwtUser);
    //   expect(result.pagination.page).toBe(2);
    //   expect(result.pagination.limit).toBe(5);
    //   expect(result.pagination.totalPages).toBe(3);
    // });
  });

  describe('archiveUser', () => {
    it('should archive a manager successfully', async () => {
      const dto: ArchiveUserDto = {
        storyId: 'MANA-001',
      };

      const mockResponse = {
        message: 'Manager archived successfully',
        storyId: 'MANA-001',
        isActive: false,
        userType: 'Manager',
      };

      mockUsersListService.archiveUser.mockResolvedValue(mockResponse);

      const result = await controller.archiveUser(dto, mockRequest);

      expect(service.archiveUser).toHaveBeenCalledWith('MANA-001', mockJwtUser);
      expect(result).toEqual(mockResponse);
      expect(result.isActive).toBe(false);
    });

    it('should archive a supervisor successfully', async () => {
      const dto: ArchiveUserDto = {
        storyId: 'SUP-001',
      };

      const mockResponse = {
        message: 'Supervisor archived successfully',
        storyId: 'SUP-001',
        isActive: false,
        userType: 'Supervisor',
      };

      mockUsersListService.archiveUser.mockResolvedValue(mockResponse);

      const result = await controller.archiveUser(dto, mockRequest);

      expect(service.archiveUser).toHaveBeenCalledWith('SUP-001', mockJwtUser);
      expect(result.userType).toBe('Supervisor');
      expect(result.isActive).toBe(false);
    });

    it('should handle already archived user', async () => {
      const dto: ArchiveUserDto = {
        storyId: 'MANA-001',
      };

      const mockResponse = {
        message: 'Manager is already archived',
        storyId: 'MANA-001',
        isActive: false,
        alreadyArchived: true,
      };

      mockUsersListService.archiveUser.mockResolvedValue(mockResponse);

      const result = await controller.archiveUser(dto, mockRequest);

      expect(result.alreadyArchived).toBe(true);
    });
  });

  describe('unarchiveUser', () => {
    it('should unarchive a manager successfully', async () => {
      const dto: ArchiveUserDto = {
        storyId: 'MANA-001',
      };

      const mockResponse = {
        message: 'Manager unarchived successfully',
        storyId: 'MANA-001',
        isActive: true,
        userType: 'Manager',
      };

      mockUsersListService.unarchiveUser.mockResolvedValue(mockResponse);

      const result = await controller.unarchiveUser(dto, mockRequest);

      expect(service.unarchiveUser).toHaveBeenCalledWith('MANA-001', mockJwtUser);
      expect(result).toEqual(mockResponse);
      expect(result.isActive).toBe(true);
    });

    it('should unarchive a supervisor successfully', async () => {
      const dto: ArchiveUserDto = {
        storyId: 'SUP-001',
      };

      const mockResponse = {
        message: 'Supervisor unarchived successfully',
        storyId: 'SUP-001',
        isActive: true,
        userType: 'Supervisor',
      };

      mockUsersListService.unarchiveUser.mockResolvedValue(mockResponse);

      const result = await controller.unarchiveUser(dto, mockRequest);

      expect(service.unarchiveUser).toHaveBeenCalledWith('SUP-001', mockJwtUser);
      expect(result.userType).toBe('Supervisor');
      expect(result.isActive).toBe(true);
    });

    it('should handle already active user', async () => {
      const dto: ArchiveUserDto = {
        storyId: 'MANA-001',
      };

      const mockResponse = {
        message: 'Manager is already active',
        storyId: 'MANA-001',
        isActive: true,
        alreadyActive: true,
      };

      mockUsersListService.unarchiveUser.mockResolvedValue(mockResponse);

      const result = await controller.unarchiveUser(dto, mockRequest);

      expect(result.alreadyActive).toBe(true);
    });
  });

  describe('getUserStatus', () => {
    it('should return status of an active manager', async () => {
      const storyId = 'MANA-001';

      const mockResponse = {
        storyId: 'MANA-001',
        email: 'manager@example.com',
        isActive: true,
        status: 'active',
        userType: 'Manager',
        role: 3,
      };

      mockUsersListService.getUserStatus.mockResolvedValue(mockResponse);

      const result = await controller.getUserStatus(storyId, mockRequest);

      expect(service.getUserStatus).toHaveBeenCalledWith('MANA-001', mockJwtUser);
      expect(result.status).toBe('active');
      expect(result.isActive).toBe(true);
    });

    it('should return status of an archived supervisor', async () => {
      const storyId = 'SUP-001';

      const mockResponse = {
        storyId: 'SUP-001',
        email: 'supervisor@example.com',
        isActive: false,
        status: 'archived',
        userType: 'Supervisor',
        role: 4,
      };

      mockUsersListService.getUserStatus.mockResolvedValue(mockResponse);

      const result = await controller.getUserStatus(storyId, mockRequest);

      expect(service.getUserStatus).toHaveBeenCalledWith('SUP-001', mockJwtUser);
      expect(result.status).toBe('archived');
      expect(result.isActive).toBe(false);
    });
  });
});