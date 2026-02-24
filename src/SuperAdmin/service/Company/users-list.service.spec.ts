import { Test, TestingModule } from '@nestjs/testing';
import { UsersListService } from './users-list.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { User } from '../../entity/user.entity';
import { Manager } from '../../entity/manager.entity';
import { Supervisor } from '../../entity/supervisor.entity';
import { DataSource, Brackets } from 'typeorm';

describe('UsersListService', () => {
  let service: UsersListService;

  function mockQb(items: any[] = [], total = 0) {
    const qb: any = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(items),
      getManyAndCount: jest.fn().mockResolvedValue([items, total]),
    };
    return qb;
  }

  const mockUserRepo = {
    findOne: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockManagerRepo = {
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockSupervisorRepo = {
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockDataSource = {};

  const jwtUser = { id: 10, email: 'admin@company.com', role: 2, comp_id: 5, story_id: 'COMP-001' };
  const noCompJwtUser = { id: 1, email: 'super@admin.com', role: 1, comp_id: null, story_id: 'SUPER-001' };

  beforeEach(async () => {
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
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // GET USERS LIST
  describe('getUsersList', () => {
    it('should throw ForbiddenException when comp_id is null (non-company user)', async () => {
      await expect(service.getUsersList({} as any, noCompJwtUser as any)).rejects.toThrow(ForbiddenException);
    });

    it('should return users list scoped to the requesting company', async () => {
      const users = [
        { id: 1, email: 'mgr@co.com', role: 3, story_id: 'MANA-001', comp_id: 5, status: true, created_at: new Date(), updated_at: new Date() },
      ];
      const qb = mockQb(users, 1);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.findOne.mockResolvedValue({ first_name: 'John', last_name: 'Doe', email: 'mgr@co.com', phone: null, story_id: 'MANA-001', comp_id: 5 });
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));

      const result = await service.getUsersList({} as any, jwtUser as any);
      expect(qb.where).toHaveBeenCalledWith('user.comp_id = :companyId', { companyId: 5 });
      expect(result.data).toBeDefined();
    });

    it('should filter by type=managers (role 3)', async () => {
      const qb = mockQb([], 0);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));

      await service.getUsersList({ type: 'managers' } as any, jwtUser as any);
      expect(qb.andWhere).toHaveBeenCalledWith('user.role = :role', { role: 3 });
    });

    it('should filter by type=supervisors (role 4)', async () => {
      const qb = mockQb([], 0);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));

      await service.getUsersList({ type: 'supervisors' } as any, jwtUser as any);
      expect(qb.andWhere).toHaveBeenCalledWith('user.role = :role', { role: 4 });
    });

    it('should filter both roles when no type specified', async () => {
      const qb = mockQb([], 0);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));

      await service.getUsersList({} as any, jwtUser as any);
      expect(qb.andWhere).toHaveBeenCalledWith('user.role IN (:...roles)', { roles: [3, 4] });
    });

    it('should filter by status=active', async () => {
      const qb = mockQb([], 0);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));

      await service.getUsersList({ status: 'active' } as any, jwtUser as any);
      expect(qb.andWhere).toHaveBeenCalledWith('user.status = :status', { status: true });
    });

    it('should filter by status=archived', async () => {
      const qb = mockQb([], 0);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));

      await service.getUsersList({ status: 'archived' } as any, jwtUser as any);
      expect(qb.andWhere).toHaveBeenCalledWith('user.status = :status', { status: false });
    });

    it('should apply pagination when page and limit are provided', async () => {
      const users = [{ id: 1, email: 'mgr@co.com', role: 3, story_id: 'MANA-001', comp_id: 5, status: true, created_at: new Date(), updated_at: new Date() }];
      const qb = mockQb(users, 10);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockManagerRepo.findOne.mockResolvedValue(null);
      mockSupervisorRepo.findOne.mockResolvedValue(null);

      const result = await service.getUsersList({ page: 2, limit: 5 } as any, jwtUser as any);
      expect(qb.skip).toHaveBeenCalledWith(5);
      expect(qb.take).toHaveBeenCalledWith(5);
      expect(result.pagination).toBeDefined();
      expect(result.pagination!.total).toBe(10);
      expect(result.pagination!.page).toBe(2);
      expect(result.pagination!.limit).toBe(5);
    });

    it('should return all results without pagination when page/limit absent', async () => {
      const qb = mockQb([], 0);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));

      const result = await service.getUsersList({} as any, jwtUser as any);
      expect(qb.skip).not.toHaveBeenCalled();
      expect(result.total).toBeDefined();
    });

    it('should sort by email when sortBy=email', async () => {
      const qb = mockQb([], 0);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));

      await service.getUsersList({ sortBy: 'email' } as any, jwtUser as any);
      expect(qb.orderBy).toHaveBeenCalledWith('user.email', expect.any(String));
    });

    it('should enrich manager users with firstName, lastName, fullName, phone', async () => {
      const user = { id: 1, email: 'mgr@co.com', role: 3, story_id: 'MANA-001', comp_id: 5, status: true, created_at: new Date(), updated_at: new Date() };
      const qb = mockQb([user], 1);
      mockUserRepo.createQueryBuilder.mockReturnValue(qb);
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb([]));
      mockManagerRepo.findOne.mockResolvedValue({
        first_name: 'John', last_name: 'Doe', email: 'mgr@co.com', phone: '123', story_id: 'MANA-001', comp_id: 5,
      });

      const result = await service.getUsersList({} as any, jwtUser as any);
      const enriched = (result.data as any[])[0];
      expect(enriched.firstName).toBe('John');
      expect(enriched.lastName).toBe('Doe');
      expect(enriched.fullName).toBe('John Doe');
      expect(enriched.phone).toBe('123');
    });
  });

  // ARCHIVE USER
  describe('archiveUser', () => {
    it('should throw ForbiddenException when comp_id is null', async () => {
      await expect(service.archiveUser(1, noCompJwtUser as any)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when user not found in the company', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.archiveUser(99, jwtUser as any)).rejects.toThrow(NotFoundException);
    });

    it('should return alreadyArchived=true when user is already inactive', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 1, status: false, role: 3 });

      const result = await service.archiveUser(1, jwtUser as any);
      expect(result.alreadyArchived).toBe(true);
      expect(result.status).toBe(false);
      expect(mockUserRepo.update).not.toHaveBeenCalled();
    });

    it('should archive an active user (set status=false)', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 1, status: true, role: 3 });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.archiveUser(1, jwtUser as any);
      expect(mockUserRepo.update).toHaveBeenCalledWith({ id: 1, comp_id: 5 }, { status: false });
      expect(result.status).toBe(false);
      expect(result.message).toContain('archived successfully');
    });

    it('should return the roleType in the response', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 1, status: true, role: 3 });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.archiveUser(1, jwtUser as any);
      expect(result.roleType).toBe('Manager');
    });
  });

  // UNARCHIVE USER
  describe('unarchiveUser', () => {
    it('should throw ForbiddenException when comp_id is null', async () => {
      await expect(service.unarchiveUser(1, noCompJwtUser as any)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when user not found', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.unarchiveUser(99, jwtUser as any)).rejects.toThrow(NotFoundException);
    });

    it('should return alreadyActive=true when user is already active', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 1, status: true, role: 4 });

      const result = await service.unarchiveUser(1, jwtUser as any);
      expect(result.alreadyActive).toBe(true);
      expect(result.status).toBe(true);
      expect(mockUserRepo.update).not.toHaveBeenCalled();
    });

    it('should unarchive an inactive user (set status=true)', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 1, status: false, role: 4 });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.unarchiveUser(1, jwtUser as any);
      expect(mockUserRepo.update).toHaveBeenCalledWith({ id: 1, comp_id: 5 }, { status: true });
      expect(result.status).toBe(true);
      expect(result.message).toContain('unarchived successfully');
    });
  });

  // GET USER STATUS
  describe('getUserStatus', () => {
    it('should throw ForbiddenException when comp_id is null', async () => {
      await expect(service.getUserStatus(1, noCompJwtUser as any)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when user not found', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.getUserStatus(99, jwtUser as any)).rejects.toThrow(NotFoundException);
    });

    it('should return user status details for active user', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 1, story_id: 'MANA-001', email: 'mgr@co.com', status: true, role: 3 });

      const result = await service.getUserStatus(1, jwtUser as any);
      expect(result.id).toBe(1);
      expect(result.status).toBe(true);
      expect(result.userStatus).toBe('active');
      expect(result.roleType).toBe('Manager');
    });

    it('should return "archived" for an inactive user', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 2, story_id: 'SUP-001', email: 'sup@co.com', status: false, role: 4 });

      const result = await service.getUserStatus(2, jwtUser as any);
      expect(result.userStatus).toBe('archived');
      expect(result.roleType).toBe('Supervisor');
    });
  });
});