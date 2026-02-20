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
import { MailgunService } from 'src/mailgun/mailgun.service';
import { UserProfileService } from '../../UserProfile/user-profile.service';

jest.mock('bcrypt');

describe('ManagersService', () => {
  let service: ManagersService;

  const mockManagerRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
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
        ManagersService,
        { provide: getRepositoryToken(Manager), useValue: mockManagerRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: MailgunService, useValue: mockMailgunService },
        { provide: UserProfileService, useValue: mockUserProfileService },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<ManagersService>(ManagersService);
    jest.clearAllMocks();

    // Default safe mocks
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
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@mail.com',
      phone: '9999999999',
    } as any;

    it('should throw ForbiddenException when user is not Company Admin', async () => {
      await expect(service.create(dto, nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException with "in your company" message when email exists in same company', async () => {
      // Global email check finds user in SAME company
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
      // Global email check finds user in a DIFFERENT company
      mockUserRepo.findOne.mockResolvedValueOnce({
        id: 99,
        email: dto.email,
        Comp_Story_id: 'OTHER-COMP',
      });

      const err = await service.create(dto, jwtUser).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already registered in the system');
    });

    it('should throw ConflictException on email race condition inside transaction', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      // Inside transaction — duplicate found
      mockEntityManager.findOne.mockResolvedValueOnce({
        email: dto.email,
        Comp_Story_id: jwtUser.story_id,
      });

      await expect(service.create(dto, jwtUser)).rejects.toThrow(ConflictException);
    });

    it('should create manager successfully with globally unique email', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null); // global email clear
      mockManagerRepo.findOne.mockResolvedValueOnce({ Story_id: 'MANA-002' }); // last manager
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.findOne.mockResolvedValueOnce(null); // no race condition

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Manager created successfully');
      expect(result.managerCode).toBe('MANA-003');
      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
    });

    it('should generate MANA-001 when this is the first manager', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockManagerRepo.findOne.mockResolvedValueOnce(null); // no previous managers
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.findOne.mockResolvedValueOnce(null);

      const result = await service.create(dto, jwtUser);
      expect(result.managerCode).toBe('MANA-001');
    });

    it('should handle ER_DUP_ENTRY database error as ConflictException', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      const dupError = new Error('Duplicate entry') as any;
      dupError.code = 'ER_DUP_ENTRY';
      mockDataSource.transaction.mockRejectedValueOnce(dupError);

      await expect(service.create(dto, jwtUser)).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException for unknown errors', async () => {
      mockUserRepo.findOne.mockRejectedValueOnce(new Error('DB connection failed'));
      await expect(service.create(dto, jwtUser)).rejects.toThrow(BadRequestException);
    });

    it('should not throw if email send fails (non-blocking)', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockEntityManager.findOne.mockResolvedValueOnce(null);
      mockMailgunService.sendEmail.mockImplementation(() => {
        throw new Error('Mail service down');
      });

      const result = await service.create(dto, jwtUser);
      expect(result.message).toBe('Manager created successfully');
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ALL
  // ═══════════════════════════════════════════════════════════════
  describe('findAll', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.findAll(nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return all managers for the company', async () => {
      const managers = [
        { Story_id: 'MANA-001', comp_story_id: 'COMP-001' },
        { Story_id: 'MANA-002', comp_story_id: 'COMP-001' },
      ];
      mockManagerRepo.find.mockResolvedValueOnce(managers);

      const result = await service.findAll(jwtUser);
      expect(result).toEqual(managers);
      expect(mockManagerRepo.find).toHaveBeenCalledWith({
        where: { comp_story_id: jwtUser.story_id },
        order: { id: 'ASC' },
      });
    });

    it('should return empty array when company has no managers', async () => {
      mockManagerRepo.find.mockResolvedValueOnce([]);
      const result = await service.findAll(jwtUser);
      expect(result).toEqual([]);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ONE
  // ═══════════════════════════════════════════════════════════════
  describe('findOne', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(service.findOne('MANA-001', nonAdminUser)).rejects.toThrow(ForbiddenException);
    });

    it('should return the manager when found', async () => {
      const manager = { Story_id: 'MANA-001', comp_story_id: 'COMP-001' };
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);

      const result = await service.findOne('MANA-001', jwtUser);
      expect(result).toEqual(manager);
    });

    it('should throw NotFoundException when manager does not exist', async () => {
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.findOne('BAD-ID', jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should scope the lookup to the requesting company (cross-company isolation)', async () => {
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      await service.findOne('MANA-001', jwtUser).catch(() => {});

      expect(mockManagerRepo.findOne).toHaveBeenCalledWith(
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
    const existingManager = {
      Story_id: 'MANA-001',
      first_name: 'John',
      last_name: 'Doe',
      email: 'john@mail.com',
      phone: '111',
      comp_story_id: 'COMP-001',
    } as any;

    beforeEach(() => {
      mockManagerRepo.findOne.mockResolvedValue(existingManager);
    });

    it('should throw ForbiddenException for non-admin', async () => {
      await expect(
        service.updateByStoryId('MANA-001', { firstName: 'X' } as any, nonAdminUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should update first name successfully', async () => {
      const result = await service.updateByStoryId(
        'MANA-001',
        { firstName: 'Updated' } as any,
        jwtUser,
      );
      expect(result.message).toBe('Manager updated successfully');
    });

    it('should throw ConflictException if new email belongs to another user in same company', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({
        Story_id: 'MANA-099',
        Comp_Story_id: jwtUser.story_id, // same company, different user
      });

      await expect(
        service.updateByStoryId('MANA-001', { email: 'taken@mail.com' } as any, jwtUser),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if new email exists in a different company (global uniqueness)', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({
        Story_id: 'OTHER-USER',
        Comp_Story_id: 'ANOTHER-COMP',
      });

      const err = await service
        .updateByStoryId('MANA-001', { email: 'other@company.com' } as any, jwtUser)
        .catch((e) => e);

      expect(err).toBeInstanceOf(ConflictException);
      expect(err.message).toContain('already registered in the system');
    });

    it('should skip email conflict check if email is not changing', async () => {
      await service.updateByStoryId(
        'MANA-001',
        { firstName: 'NameOnly' } as any, // no email field
        jwtUser,
      );
      expect(mockUserRepo.findOne).not.toHaveBeenCalled();
    });

    it('should sync email, name, and phone to User and UserProfile tables via transaction', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);

      await service.updateByStoryId(
        'MANA-001',
        { email: 'new@mail.com', firstName: 'New', phone: '999' } as any,
        jwtUser,
      );

      expect(mockDataSource.transaction).toHaveBeenCalled();
      // Both user and userprofile updates should happen
      expect(mockEntityManager.update).toHaveBeenCalledTimes(2);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // DELETE
  // ═══════════════════════════════════════════════════════════════
  describe('removeByStoryId', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(
        service.removeByStoryId('MANA-001', nonAdminUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when manager does not exist', async () => {
      mockManagerRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.removeByStoryId('BAD-ID', jwtUser)).rejects.toThrow(NotFoundException);
    });

    it('should delete manager, user profile, and login user', async () => {
      const manager = { Story_id: 'MANA-001', comp_story_id: 'COMP-001' } as any;
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);
      mockUserProfileService.deleteUserProfile.mockResolvedValueOnce({});
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 5 });
      mockUserRepo.remove.mockResolvedValueOnce({});
      mockManagerRepo.remove.mockResolvedValueOnce({});

      const result = await service.removeByStoryId('MANA-001', jwtUser);
      expect(result.message).toBe('Manager deleted successfully');
      expect(mockManagerRepo.remove).toHaveBeenCalledWith(manager);
      expect(mockUserRepo.remove).toHaveBeenCalled();
    });

    it('should continue deletion even if user profile deletion fails', async () => {
      const manager = { Story_id: 'MANA-001', comp_story_id: 'COMP-001' } as any;
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);
      mockUserProfileService.deleteUserProfile.mockRejectedValueOnce(new Error('Not found'));
      mockUserRepo.findOne.mockResolvedValueOnce({ id: 5 });
      mockUserRepo.remove.mockResolvedValueOnce({});
      mockManagerRepo.remove.mockResolvedValueOnce({});

      const result = await service.removeByStoryId('MANA-001', jwtUser);
      expect(result.message).toBe('Manager deleted successfully');
    });

    it('should not call userRepo.remove if no login record exists', async () => {
      const manager = { Story_id: 'MANA-001', comp_story_id: 'COMP-001' } as any;
      mockManagerRepo.findOne.mockResolvedValueOnce(manager);
      mockUserProfileService.deleteUserProfile.mockResolvedValueOnce({});
      mockUserRepo.findOne.mockResolvedValueOnce(null); // no login record
      mockManagerRepo.remove.mockResolvedValueOnce({});

      await service.removeByStoryId('MANA-001', jwtUser);
      expect(mockUserRepo.remove).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // ACTIVATE / DEACTIVATE
  // ═══════════════════════════════════════════════════════════════
  describe('companyActivateDeactivate', () => {
    it('should throw ForbiddenException for non-admin', async () => {
      await expect(
        service.companyActivateDeactivate('MANA-001', nonAdminUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when user not found', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce(null);
      await expect(
        service.companyActivateDeactivate('BAD-ID', jwtUser),
      ).rejects.toThrow(NotFoundException);
    });

    it('should deactivate an active manager', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'MANA-001', isActive: true });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyActivateDeactivate('MANA-001', jwtUser);
      expect(result.status).toBe(false);
      expect(result.message).toContain('deactivated');
    });

    it('should activate a deactivated manager', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'MANA-001', isActive: false });
      mockUserRepo.update.mockResolvedValueOnce({});

      const result = await service.companyActivateDeactivate('MANA-001', jwtUser);
      expect(result.status).toBe(true);
      expect(result.message).toContain('activated');
    });

    it('should call userRepo.update with the toggled status', async () => {
      mockUserRepo.findOne.mockResolvedValueOnce({ Story_id: 'MANA-001', isActive: true });
      mockUserRepo.update.mockResolvedValueOnce({});

      await service.companyActivateDeactivate('MANA-001', jwtUser);
      expect(mockUserRepo.update).toHaveBeenCalledWith(
        { Story_id: 'MANA-001' },
        { isActive: false },
      );
    });
  });
});