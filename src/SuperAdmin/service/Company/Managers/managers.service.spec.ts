import { Test, TestingModule } from '@nestjs/testing';
import { ManagersService } from './managers.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { User } from '../../user-login.service';
import { Manager } from '../../../entity/manager.entity';
import { UserProfile } from '../../../entity/user-profile.entity';
import { MailgunService } from 'src/mailgun/mailgun.service';

jest.mock('bcrypt');

describe('ManagersService', () => {
  let service: ManagersService;

  function mockQb(resolveValue: any = null) {
    const qb: any = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      withDeleted: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(resolveValue),
      execute: jest.fn().mockResolvedValue({}),
    };
    return qb;
  }

  const mockManagerRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockUserRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    create: jest.fn((data) => data),
    createQueryBuilder: jest.fn(),
  };

  const mockUserProfileRepo = {
    save: jest.fn(),
    update: jest.fn(),
    create: jest.fn((data) => data),
  };

  const mockMailgunService = { sendEmail: jest.fn() };

  const mockEntityManager = {
    findOne: jest.fn(),
    save: jest.fn().mockResolvedValue({ id: 99 }),
    update: jest.fn().mockResolvedValue({}),
    create: jest.fn((_, data) => data),
    createQueryBuilder: jest.fn(),
  };

  const mockDataSource = {
    transaction: jest.fn((cb) => cb(mockEntityManager)),
  };

  const jwtUser = { story_id: 'COMP-001', comp_id: 1, role: 2 };
  const nonAdminUser = { story_id: 'SUPER-001', comp_id: null, role: 1 };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManagersService,
        { provide: getRepositoryToken(Manager), useValue: mockManagerRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: getRepositoryToken(UserProfile), useValue: mockUserProfileRepo },
        { provide: MailgunService, useValue: mockMailgunService },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<ManagersService>(ManagersService);
    jest.clearAllMocks();

    mockDataSource.transaction.mockImplementation((cb) => cb(mockEntityManager));
    mockEntityManager.findOne.mockResolvedValue(null);
    mockEntityManager.save.mockResolvedValue({ id: 99 });
    mockEntityManager.update.mockResolvedValue({});
    mockEntityManager.create.mockImplementation((_, data) => data);
    mockEntityManager.createQueryBuilder.mockReturnValue(mockQb());
    mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb(null));
    mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // CREATE
  describe('create', () => {
    const dto = { firstName: 'John', lastName: 'Doe', email: 'john@mail.com', phone: '9999999999' } as any;

    it('should throw ForbiddenException when user is not Company Admin (role 2)', async () => {
      await expect(service.create(dto, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException with "in your company" when email exists in same company', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(
        mockQb({ id: 1, email: dto.email, comp_id: jwtUser.comp_id }),
      );
      const err = await service.create(dto, jwtUser).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already in use in your company');
    });

    it('should throw ConflictException with "already registered in the system" when email exists in a different company', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(
        mockQb({ id: 50, email: dto.email, comp_id: 999 }),
      );
      const err = await service.create(dto, jwtUser).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already registered in the system');
    });

    it('should create manager successfully with a globally unique email', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null)); 
      let callCount = 0;
      mockManagerRepo.createQueryBuilder.mockImplementation(() => {
        callCount++;
        return callCount === 1 ? mockQb(null) : mockQb({ story_id: 'MANA-002' });
      });
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Manager created successfully');
      expect(result.managerCode).toBe('MANA-003');
      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
    });

    it('should generate MANA-001 as first code when no managers exist', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      const result = await service.create(dto, jwtUser);
      expect(result.managerCode).toBe('MANA-001');
    });

    it('should restore a soft-deleted manager when same email is used', async () => {
      const deletedManager = { id: 7, user_id: 30, story_id: 'MANA-007', email: dto.email };
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb(deletedManager));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.createQueryBuilder.mockReturnValue(mockQb());

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Manager restored successfully');
      expect(result.managerId).toBe(7);
    });

    it('should handle ER_DUP_ENTRY database error as ConflictException', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      const dupError: any = new Error('Duplicate');
      dupError.code = 'ER_DUP_ENTRY';
      mockDataSource.transaction.mockRejectedValueOnce(dupError);

      await expect(service.create(dto, jwtUser)).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException for unknown errors', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue({
        ...mockQb(),
        getOne: jest.fn().mockRejectedValue(new Error('DB timeout')),
      });
      await expect(service.create(dto, jwtUser)).rejects.toThrow(BadRequestException);
    });

    it('should not fail if mailgun throws after creation (non-blocking)', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      mockManagerRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockMailgunService.sendEmail.mockImplementation(() => { throw new Error('Mail fail'); });

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Manager created successfully');
    });
  });

  // FIND ALL
  describe('findAll', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.findAll(nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return all managers for the company ordered by id ASC', async () => {
      const managers = [{ id: 1, story_id: 'MANA-001', comp_id: 1 }, { id: 2, story_id: 'MANA-002', comp_id: 1 }];
      mockManagerRepo.find.mockResolvedValueOnce(managers);

      const result = await service.findAll(jwtUser);
      expect(result).toEqual(managers);
      expect(mockManagerRepo.find).toHaveBeenCalledWith({
        where: { comp_id: 1 },
        order: { id: 'ASC' },
      });
    });

    it('should return empty array when no managers exist', async () => {
      mockManagerRepo.find.mockResolvedValueOnce([]);
      expect(await service.findAll(jwtUser)).toEqual([]);
    });
  });

  // FIND ONE
  describe('findOne', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.findOne(1, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return manager when found by id', async () => {
      const manager = { id: 1, story_id: 'MANA-001', comp_id: 1 };
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);
      expect(await service.findOne(1, jwtUser)).toEqual(manager);
    });

    it('should throw NotFoundException when manager not found', async () => {
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.findOne(999, jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should scope lookup to the requesting company (cross-company isolation)', async () => {
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      await service.findOne(1, jwtUser).catch(() => {});
      expect(mockManagerRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ comp_id: 1 }) }),
      );
    });
  });

  // UPDATE BY ID
  describe('updateById', () => {
    const existingManager = {
      id: 1, user_id: 30, story_id: 'MANA-001', first_name: 'John', last_name: 'Doe',
      email: 'john@mail.com', phone: '111', comp_id: 1,
    } as any;

    beforeEach(() => {
      mockManagerRepo.findOne.mockResolvedValue(existingManager);
    });

    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.updateById(1, { firstName: 'X' } as any, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should update firstName, lastName successfully', async () => {
      const result = await service.updateById(1, { firstName: 'Updated', lastName: 'Mgr' } as any, jwtUser);
      expect(result.message).toBe('Manager updated successfully');
      expect(mockDataSource.transaction).toHaveBeenCalled();
    });

    it('should throw ConflictException if new email is taken by another user in same company', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 99, comp_id: jwtUser.comp_id });
      await expect(
        service.updateById(1, { email: 'taken@mail.com' } as any, jwtUser),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if new email exists in a different company (global uniqueness)', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 5, comp_id: 999 });
      const err = await service.updateById(1, { email: 'other@company.com' } as any, jwtUser).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already registered in the system');
    });

    it('should not check email conflict when email is unchanged', async () => {
      await service.updateById(1, { email: 'john@mail.com' } as any, jwtUser);
      expect(mockUserRepo.findOne).not.toHaveBeenCalled();
    });

    it('should sync email, user and userProfile via transaction', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null); 
      await service.updateById(1, { email: 'new@mail.com', firstName: 'Updated', phone: '999' } as any, jwtUser);
      expect(mockDataSource.transaction).toHaveBeenCalled();
      expect(mockEntityManager.update).toHaveBeenCalledTimes(2);
    });
  });

  // REMOVE BY ID (SOFT DELETE)
  describe('removeById', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.removeById(1, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when manager not found', async () => {
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.removeById(999, jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should soft-delete manager, user, and user profile via transaction', async () => {
      const manager = { id: 1, user_id: 30, story_id: 'MANA-001', comp_id: 1 } as any;
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);

      const result = await service.removeById(1, jwtUser);
      expect(result.message).toBe('Manager deleted successfully');
      expect(mockDataSource.transaction).toHaveBeenCalled();
      expect(mockEntityManager.update).toHaveBeenCalledTimes(3);
    });

    it('should soft-delete with deleted_at timestamp and status=false', async () => {
      const manager = { id: 1, user_id: 30, story_id: 'MANA-001', comp_id: 1 } as any;
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);
      await service.removeById(1, jwtUser);

      expect(mockEntityManager.update).toHaveBeenCalledWith(
        Manager,
        { id: 1 },
        expect.objectContaining({ deleted_at: expect.any(Date), status: false }),
      );
    });
  });

  // ACTIVATE / DEACTIVATE
  describe('companyActivateDeactivate', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.companyActivateDeactivate(1, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when manager not found', async () => {
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.companyActivateDeactivate(999, jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should deactivate an active manager (status true → false)', async () => {
      const manager = { id: 1, user_id: 30, status: true, comp_id: 1 } as any;
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);

      const result = await service.companyActivateDeactivate(1, jwtUser);
      expect(result.status).toBe(false);
      expect(result.message).toContain('deactivated');
      expect(mockEntityManager.update).toHaveBeenCalledWith(Manager, { id: 1 }, { status: false });
      expect(mockEntityManager.update).toHaveBeenCalledWith(User, { id: 30 }, { status: false });
    });

    it('should activate an inactive manager (status false → true)', async () => {
      const manager = { id: 1, user_id: 30, status: false, comp_id: 1 } as any;
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);

      const result = await service.companyActivateDeactivate(1, jwtUser);
      expect(result.status).toBe(true);
      expect(result.message).toContain('activated');
    });
  });
});