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
import { MailgunService } from 'src/mailgun/mailgun.service';
import { UserProfileService } from '../../UserProfile/user-profile.service';

jest.mock('bcrypt');

describe('SupervisorsService', () => {
  let service: SupervisorsService;

  const mockSupervisorRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    update: jest.fn(),
  };

  const mockUserRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    update: jest.fn(),
  };

  const mockMailgunService = { sendEmail: jest.fn() };
  const mockUserProfileService = {
    createUserProfile: jest.fn(),
    deleteUserProfile: jest.fn(),
  };

  const mockEntityManager = {
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(),
    save: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
  };

  const mockDataSource = {
    transaction: jest.fn((cb) => cb(mockEntityManager)),
  };

  const jwtUser = { userId: 1, email: 'admin@company.com', role: 2, role_name: 'Company Admin', story_id: 'COMP-001', Comp_Story_id: null };
  const nonAdminUser = { userId: 2, email: 'other@mail.com', role: 1, role_name: 'SuperAdmin', story_id: 'X', Comp_Story_id: null };

  function mockQb() {
    return {
      insert: jest.fn().mockReturnThis(),
      into: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      orUpdate: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({}),
    };
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupervisorsService,
        { provide: getRepositoryToken(Supervisor), useValue: mockSupervisorRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: MailgunService, useValue: mockMailgunService },
        { provide: UserProfileService, useValue: mockUserProfileService },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<SupervisorsService>(SupervisorsService);
    jest.clearAllMocks();

    mockDataSource.transaction.mockImplementation((cb) => cb(mockEntityManager));
    mockEntityManager.findOne.mockResolvedValue(null);
    mockEntityManager.save.mockResolvedValue({});
    mockEntityManager.update.mockResolvedValue({});
    mockEntityManager.createQueryBuilder.mockReturnValue(mockQb());
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ═══════════════════════════════════════════════════════════════
  // CREATE
  // ═══════════════════════════════════════════════════════════════
  describe('create', () => {
    const dto = {
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane@mail.com',
      phone: '8888888888',
    } as any;

    it('should throw ForbiddenException when user is not Company Admin', async () => {
      await expect(service.create(dto, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException with "in your company" message when email exists in same company', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({
        id: 1,
        email: dto.email,
        Comp_Story_id: jwtUser.story_id,
      });

      const err = await service.create(dto, jwtUser).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already in use in your company');
    });

    it('should throw ConflictException with "already registered in the system" when email exists in a DIFFERENT company', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({
        id: 50,
        email: dto.email,
        Comp_Story_id: 'DIFFERENT-COMP',
      });

      const err = await service.create(dto, jwtUser).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already registered in the system');
    });

    it('should throw ConflictException on email race condition inside transaction', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.findOne.mockResolvedValueOnce({
        email: dto.email,
        Comp_Story_id: jwtUser.story_id,
      });

      await expect(service.create(dto, jwtUser)).rejects.toThrow(ConflictException);
    });

    it('should create supervisor successfully with globally unique email', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockSupervisorRepo.findOne.mockResolvedValueOnce({ Story_id: 'SUP-004' });
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.findOne.mockResolvedValueOnce(null);

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Supervisor created successfully');
      expect(result.supervisorCode).toBe('SUP-005');
      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
    });

    it('should generate SUP-001 as first supervisor code', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.findOne.mockResolvedValueOnce(null);

      const result = await service.create(dto, jwtUser);
      expect(result.supervisorCode).toBe('SUP-001');
    });

    it('should handle ER_DUP_ENTRY database error as ConflictException', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      const dupError = new Error('Duplicate') as any;
      dupError.code = 'ER_DUP_ENTRY';
      mockDataSource.transaction.mockRejectedValueOnce(dupError);

      await expect(service.create(dto, jwtUser)).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException for unknown DB errors', async () => {
      mockUserRepo.findOne.mockRejectedValueOnce(new Error('DB error'));
      await expect(service.create(dto, jwtUser)).rejects.toThrow(BadRequestException);
    });

    it('should not fail if mailgun throws after creation', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.findOne.mockResolvedValueOnce(null);
      mockMailgunService.sendEmail.mockImplementation(() => {
        throw new Error('Mail fail');
      });

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Supervisor created successfully');
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ALL
  // ═══════════════════════════════════════════════════════════════
  describe('findAll', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.findAll(nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return all supervisors for the company', async () => {
      const supervisors = [
        { Story_id: 'SUP-001', comp_story_id: 'COMP-001' },
        { Story_id: 'SUP-002', comp_story_id: 'COMP-001' },
      ];
      mockSupervisorRepo.find.mockResolvedValueOnce(supervisors);

      const result = await service.findAll(jwtUser);
      expect(result).toEqual(supervisors);
      expect(mockSupervisorRepo.find).toHaveBeenCalledWith({
        where: { comp_story_id: jwtUser.story_id },
        order: { id: 'ASC' },
      });
    });

    it('should return empty array when no supervisors exist', async () => {
      mockSupervisorRepo.find.mockResolvedValueOnce([]);
      expect(await service.findAll(jwtUser)).toEqual([]);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ONE
  // ═══════════════════════════════════════════════════════════════
  describe('findOne', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.findOne('SUP-001', nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return supervisor when found', async () => {
      const supervisor = { Story_id: 'SUP-001', comp_story_id: 'COMP-001' };
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);

      expect(await service.findOne('SUP-001', jwtUser)).toEqual(supervisor);
    });

    it('should throw NotFoundException when supervisor not found', async () => {
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.findOne('BAD-ID', jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should scope lookup to the requesting company', async () => {
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      await service.findOne('SUP-001', jwtUser).catch(() => {});
      expect(mockSupervisorRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ comp_story_id: jwtUser.story_id }),
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // UPDATE
  // ═══════════════════════════════════════════════════════════════
  describe('updateByStoryId', () => {
    const existingSupervisor = {
      Story_id: 'SUP-001',
      first_name: 'Jane',
      last_name: 'Smith',
      email: 'jane@mail.com',
      phone: '111',
      comp_story_id: 'COMP-001',
    } as any;

    beforeEach(() => {
      mockSupervisorRepo.findOne.mockResolvedValue(existingSupervisor);
    });

    it('should throw ForbiddenException for non-admin', async () => {
      await expect(
        service.updateByStoryId('SUP-001', { firstName: 'X' } as any, nonAdminUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should update firstName successfully', async () => {
      const result = await service.updateByStoryId(
        'SUP-001',
        { firstName: 'Updated' } as any,
        jwtUser,
      );
      expect(result.message).toBe('Supervisor updated successfully');
    });

    it('should throw ConflictException if new email is taken by another user in same company', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({
        Story_id: 'SUP-099',
        Comp_Story_id: jwtUser.story_id,
      });

      await expect(
        service.updateByStoryId('SUP-001', { email: 'taken@mail.com' } as any, jwtUser),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if new email exists in a different company (global uniqueness)', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({
        Story_id: 'OTHER-USER',
        Comp_Story_id: 'ANOTHER-COMP',
      });

      const err = await service
        .updateByStoryId('SUP-001', { email: 'other@company.com' } as any, jwtUser)
        .catch((e) => e);

      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already registered in the system');
    });

    it('should not check email uniqueness if email field is not in the DTO', async () => {
      await service.updateByStoryId('SUP-001', { firstName: 'NoEmail' } as any, jwtUser);
      expect(mockUserRepo.findOne).not.toHaveBeenCalled();
    });

    it('should sync email and profile data via transaction when email changes', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);

      await service.updateByStoryId(
        'SUP-001',
        { email: 'new@mail.com', firstName: 'Updated' } as any,
        jwtUser,
      );

      expect(mockDataSource.transaction).toHaveBeenCalled();
      expect(mockEntityManager.update).toHaveBeenCalledTimes(2);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // DELETE
  // ═══════════════════════════════════════════════════════════════
  describe('removeByStoryId', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(
        service.removeByStoryId('SUP-001', nonAdminUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when supervisor does not exist', async () => {
      mockSupervisorRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.removeByStoryId('BAD-ID', jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should delete supervisor, user profile, and login user', async () => {
      const supervisor = { Story_id: 'SUP-001', comp_story_id: 'COMP-001' } as any;
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);
      mockUserProfileService.deleteUserProfile.mockResolvedValueOnce({});
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 10 });
      mockUserRepo.remove.mockResolvedValueOnce({});
      mockSupervisorRepo.remove.mockResolvedValueOnce({});

      const result = await service.removeByStoryId('SUP-001', jwtUser);
      expect(result.message).toBe('Supervisor deleted successfully');
      expect(mockSupervisorRepo.remove).toHaveBeenCalledWith(supervisor);
    });

    it('should continue deletion even if user profile deletion fails', async () => {
      const supervisor = { Story_id: 'SUP-001', comp_story_id: 'COMP-001' } as any;
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);
      mockUserProfileService.deleteUserProfile.mockRejectedValueOnce(new Error('fail'));
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 10 });
      mockUserRepo.remove.mockResolvedValueOnce({});
      mockSupervisorRepo.remove.mockResolvedValueOnce({});

      const result = await service.removeByStoryId('SUP-001', jwtUser);
      expect(result.message).toBe('Supervisor deleted successfully');
    });

    it('should not call userRepo.remove when no login record exists', async () => {
      const supervisor = { Story_id: 'SUP-001', comp_story_id: 'COMP-001' } as any;
      mockSupervisorRepo.findOne.mockResolvedValueOnce(supervisor);
      mockUserProfileService.deleteUserProfile.mockResolvedValueOnce({});
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockSupervisorRepo.remove.mockResolvedValueOnce({});

      await service.removeByStoryId('SUP-001', jwtUser);
      expect(mockUserRepo.remove).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // ACTIVATE / DEACTIVATE
  // ═══════════════════════════════════════════════════════════════
  describe('companyActivateDeactivate', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(
        service.companyActivateDeactivate('SUP-001', nonAdminUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.companyActivateDeactivate('BAD-ID', jwtUser),
      ).rejects.toThrow(NotFoundException);
    });

    it('should deactivate an active supervisor', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'SUP-001', isActive: true });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyActivateDeactivate('SUP-001', jwtUser);
      expect(result.status).toBe(false);
      expect(result.message).toContain('deactivated');
    });

    it('should activate a deactivated supervisor', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'SUP-001', isActive: false });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyActivateDeactivate('SUP-001', jwtUser);
      expect(result.status).toBe(true);
      expect(result.message).toContain('activated');
    });

    it('should call userRepo.update with toggled isActive value', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'SUP-001', isActive: true });
      mockUserRepo.update.mockResolvedValueOnce({});

      await service.companyActivateDeactivate('SUP-001', jwtUser);
      expect(mockUserRepo.update).toHaveBeenCalledWith(
        { Story_id: 'SUP-001' },
        { isActive: false },
      );
    });
  });
});