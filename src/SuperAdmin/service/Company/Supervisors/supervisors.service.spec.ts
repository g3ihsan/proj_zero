import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsService } from './supervisors.service';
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
import { Supervisor } from '../../../entity/supervisor.entity';
import { UserProfile } from '../../../entity/user-profile.entity';
import { MailgunService } from 'src/mailgun/mailgun.service';

jest.mock('bcrypt');

describe('SupervisorsService', () => {
  let service: SupervisorsService;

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

  const mockSupervisorRepo = {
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
        SupervisorsService,
        { provide: getRepositoryToken(Supervisor), useValue: mockSupervisorRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: getRepositoryToken(UserProfile), useValue: mockUserProfileRepo },
        { provide: MailgunService, useValue: mockMailgunService },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<SupervisorsService>(SupervisorsService);
    jest.clearAllMocks();

    mockDataSource.transaction.mockImplementation((cb) => cb(mockEntityManager));
    mockEntityManager.findOne.mockResolvedValue(null);
    mockEntityManager.save.mockResolvedValue({ id: 99 });
    mockEntityManager.update.mockResolvedValue({});
    mockEntityManager.create.mockImplementation((_, data) => data);
    mockEntityManager.createQueryBuilder.mockReturnValue(mockQb());
    mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb(null));
    mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // CREATE
  describe('create', () => {
    const dto = { firstName: 'Jane', lastName: 'Smith', email: 'jane@mail.com', phone: '8888888888' } as any;

    it('should throw ForbiddenException when user is not Company Admin (role 2)', async () => {
      await expect(service.create(dto, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException with "in your company" message when email exists in same company', async () => {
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

    it('should create supervisor successfully with a globally unique email', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      let callCount = 0;
      mockSupervisorRepo.createQueryBuilder.mockImplementation(() => {
        callCount++;
        return callCount === 1 ? mockQb(null) : mockQb({ story_id: 'SUP-004' });
      });
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Supervisor created successfully');
      expect(result.supervisorCode).toBe('SUP-005');
      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
    });

    it('should generate SUP-001 as first code when no supervisors exist', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb(null)); 
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      const result = await service.create(dto, jwtUser);
      expect(result.supervisorCode).toBe('SUP-001');
    });

    it('should restore a soft-deleted supervisor when same email is used', async () => {
      const deletedSupervisor = { id: 5, user_id: 20, story_id: 'SUP-005', email: dto.email };
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb(deletedSupervisor));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.createQueryBuilder.mockReturnValue(mockQb());

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Supervisor restored successfully');
      expect(result.supervisorId).toBe(5);
    });

    it('should handle ER_DUP_ENTRY database error as ConflictException', async () => {
      mockUserRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb(null));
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
      mockSupervisorRepo.createQueryBuilder.mockReturnValue(mockQb(null));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockMailgunService.sendEmail.mockImplementation(() => { throw new Error('Mail fail'); });

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Supervisor created successfully');
    });
  });

  // FIND ALL
  describe('findAll', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.findAll(nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return all supervisors for the company ordered by id ASC', async () => {
      const supervisors = [{ id: 1, story_id: 'SUP-001', comp_id: 1 }, { id: 2, story_id: 'SUP-002', comp_id: 1 }];
      mockSupervisorRepo.find.mockResolvedValueOnce(supervisors);

      const result = await service.findAll(jwtUser);
      expect(result).toEqual(supervisors);
      expect(mockSupervisorRepo.find).toHaveBeenCalledWith({
        where: { comp_id: 1 },
        order: { id: 'ASC' },
      });
    });

    it('should return empty array when no supervisors exist', async () => {
      mockSupervisorRepo.find.mockResolvedValueOnce([]);
      expect(await service.findAll(jwtUser)).toEqual([]);
    });
  });

  // FIND ONE
  describe('findOne', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.findOne(1, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return supervisor when found by id', async () => {
      const supervisor = { id: 1, story_id: 'SUP-001', comp_id: 1 };
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);
      expect(await service.findOne(1, jwtUser)).toEqual(supervisor);
    });

    it('should throw NotFoundException when supervisor not found', async () => {
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.findOne(999, jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should scope lookup to the requesting company (cross-company isolation)', async () => {
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      await service.findOne(1, jwtUser).catch(() => {});
      expect(mockSupervisorRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ comp_id: 1 }) }),
      );
    });
  });

  // UPDATE BY ID
  describe('updateById', () => {
    const existingSupervisor = {
      id: 1, user_id: 20, story_id: 'SUP-001', first_name: 'Jane', last_name: 'Smith',
      email: 'jane@mail.com', phone: '111', comp_id: 1,
    } as any;

    beforeEach(() => {
      mockSupervisorRepo.findOne.mockResolvedValue(existingSupervisor);
    });

    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.updateById(1, { firstName: 'X' } as any, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should update firstName, lastName successfully', async () => {
      const result = await service.updateById(1, { firstName: 'Updated', lastName: 'Sup' } as any, jwtUser);
      expect(result.message).toBe('Supervisor updated successfully');
      expect(mockDataSource.transaction).toHaveBeenCalled();
    });

    it('should throw ConflictException if new email is taken by another user in same company', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 99, comp_id: jwtUser.comp_id });
      await expect(
        service.updateById(1, { email: 'taken@mail.com' } as any, jwtUser),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if new email is in a different company (global uniqueness)', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 5, comp_id: 999 });
      const err = await service.updateById(1, { email: 'other@company.com' } as any, jwtUser).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already registered in the system');
    });

    it('should not check email conflict when email is not changing (same email)', async () => {
      await service.updateById(1, { email: 'jane@mail.com' } as any, jwtUser);
      expect(mockUserRepo.findOne).not.toHaveBeenCalled();
    });

    it('should sync email, user, and userProfile via transaction', async () => {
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

    it('should throw NotFoundException when supervisor not found', async () => {
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.removeById(999, jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should soft-delete supervisor, user, and user profile via transaction', async () => {
      const supervisor = { id: 1, user_id: 20, story_id: 'SUP-001', comp_id: 1 } as any;
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);

      const result = await service.removeById(1, jwtUser);
      expect(result.message).toBe('Supervisor deleted successfully');
      expect(mockDataSource.transaction).toHaveBeenCalled();
      expect(mockEntityManager.update).toHaveBeenCalledTimes(3);
    });

    it('should soft-delete with deleted_at timestamp', async () => {
      const supervisor = { id: 1, user_id: 20, story_id: 'SUP-001', comp_id: 1 } as any;
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);
      await service.removeById(1, jwtUser);

      expect(mockEntityManager.update).toHaveBeenCalledWith(
        Supervisor,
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

    it('should throw NotFoundException when supervisor not found', async () => {
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.companyActivateDeactivate(999, jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should deactivate an active supervisor (status true → false)', async () => {
      const supervisor = { id: 1, user_id: 20, status: true, comp_id: 1 } as any;
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);

      const result = await service.companyActivateDeactivate(1, jwtUser);
      expect(result.status).toBe(false);
      expect(result.message).toContain('deactivated');
      expect(mockEntityManager.update).toHaveBeenCalledWith(Supervisor, { id: 1 }, { status: false });
      expect(mockEntityManager.update).toHaveBeenCalledWith(User, { id: 20 }, { status: false });
    });

    it('should activate an inactive supervisor (status false → true)', async () => {
      const supervisor = { id: 1, user_id: 20, status: false, comp_id: 1 } as any;
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);

      const result = await service.companyActivateDeactivate(1, jwtUser);
      expect(result.status).toBe(true);
      expect(result.message).toContain('activated');
    });
  });
});