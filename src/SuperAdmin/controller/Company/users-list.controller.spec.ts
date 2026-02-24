import { Test, TestingModule } from '@nestjs/testing';
import { UsersListController } from './users-list.controller';
import { UsersListService } from '../../service/Company/users-list.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('UsersListController', () => {
  let controller: UsersListController;

  const mockUsersListService = {
    getUsersList: jest.fn(),
    archiveUser: jest.fn(),
    unarchiveUser: jest.fn(),
    getUserStatus: jest.fn(),
  };

  const req = { user: { id: 10, role: 2, comp_id: 5, story_id: 'COMP-001' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersListController],
      providers: [{ provide: UsersListService, useValue: mockUsersListService }],
    }).compile();

    controller = module.get<UsersListController>(UsersListController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // GET 
  describe('getUsersList', () => {
    it('should call service.getUsersList with filters and user', async () => {
      const response = { data: [], total: 0 };
      mockUsersListService.getUsersList.mockResolvedValueOnce(response);
      const filters = { type: 'managers', page: 1, limit: 10 } as any;

      const result = await controller.getUsersList(filters, req as any);
      expect(mockUsersListService.getUsersList).toHaveBeenCalledWith(filters, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate ForbiddenException for users without comp_id', async () => {
      mockUsersListService.getUsersList.mockRejectedValueOnce(new ForbiddenException());
      await expect(controller.getUsersList({} as any, req as any)).rejects.toThrow(ForbiddenException);
    });
  });

  // POST 
  describe('archiveUser', () => {
    it('should call service.archiveUser with the dto id and user', async () => {
      const response = { message: 'User archived successfully', id: 5, status: false };
      mockUsersListService.archiveUser.mockResolvedValueOnce(response);

      const result = await controller.archiveUser({ id: 5 }, req as any);
      expect(mockUsersListService.archiveUser).toHaveBeenCalledWith(5, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate NotFoundException when user not found', async () => {
      mockUsersListService.archiveUser.mockRejectedValueOnce(new NotFoundException());
      await expect(controller.archiveUser({ id: 999 }, req as any)).rejects.toThrow(NotFoundException);
    });

    it('should return alreadyArchived result when user is already archived', async () => {
      mockUsersListService.archiveUser.mockResolvedValueOnce({ alreadyArchived: true, status: false, id: 1 });
      const result = await controller.archiveUser({ id: 1 }, req as any);
      expect(result.alreadyArchived).toBe(true);
    });
  });

  // POST 
  describe('unarchiveUser', () => {
    it('should call service.unarchiveUser with the dto id and user', async () => {
      const response = { message: 'User unarchived successfully', id: 5, status: true };
      mockUsersListService.unarchiveUser.mockResolvedValueOnce(response);

      const result = await controller.unarchiveUser({ id: 5 }, req as any);
      expect(mockUsersListService.unarchiveUser).toHaveBeenCalledWith(5, req.user);
      expect(result).toEqual(response);
    });

    it('should return alreadyActive result when user is already active', async () => {
      mockUsersListService.unarchiveUser.mockResolvedValueOnce({ alreadyActive: true, status: true, id: 1 });
      const result = await controller.unarchiveUser({ id: 1 }, req as any);
      expect(result.alreadyActive).toBe(true);
    });
  });

  // GET 
  describe('getUserStatus', () => {
    it('should call service.getUserStatus with id and user', async () => {
      const response = { id: 5, status: true, userStatus: 'active', roleType: 'Manager', email: 'mgr@co.com', role: 3, storyId: 'MANA-001' };
      mockUsersListService.getUserStatus.mockResolvedValueOnce(response);

      const result = await controller.getUserStatus(5, req as any);
      expect(mockUsersListService.getUserStatus).toHaveBeenCalledWith(5, req.user);
      expect(result).toEqual(response);
    });

    it('should propagate NotFoundException for non-existent user', async () => {
      mockUsersListService.getUserStatus.mockRejectedValueOnce(new NotFoundException());
      await expect(controller.getUserStatus(999, req as any)).rejects.toThrow(NotFoundException);
    });
  });
});