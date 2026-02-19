import { Test, TestingModule } from '@nestjs/testing';
import { UserProfileService } from './user-profile.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UserProfile } from '../../entity/user-profile.entity';
import { DataSource } from 'typeorm';
import { NotFoundException } from '@nestjs/common';

describe('UserProfileService', () => {
  let service: UserProfileService;

  const mockProfileRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    count: jest.fn(),
  };

  const mockQueryRunner = {
    connect: jest.fn(),
    release: jest.fn(),
    query: jest.fn(),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
  };

  const sampleProfile: Partial<UserProfile> = {
    id: 1,
    Story_id: 'COMP-001',
    name: 'John Admin',
    email: 'admin@company.com',
    phone: '+1234567890',
    Comp_Story_id: null,
    role: 2,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserProfileService,
        { provide: getRepositoryToken(UserProfile), useValue: mockProfileRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<UserProfileService>(UserProfileService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ═══════════════════════════════════════════════════════════════
  // CREATE USER PROFILE
  // ═══════════════════════════════════════════════════════════════
  describe('createUserProfile', () => {
    const createData = {
      Story_id: 'COMP-001',
      name: 'John Admin',
      email: 'admin@company.com',
      phone: '+1234567890',
      Comp_Story_id: null,
      role: 2,
    };

    it('should create and return a new user profile', async () => {
      mockProfileRepo.create.mockReturnValueOnce(sampleProfile);
      mockProfileRepo.save.mockResolvedValueOnce(sampleProfile);

      const result = await service.createUserProfile(createData);

      expect(mockProfileRepo.create).toHaveBeenCalledWith(createData);
      expect(mockProfileRepo.save).toHaveBeenCalledWith(sampleProfile);
      expect(result).toEqual(sampleProfile);
    });

    it('should create a manager profile with Comp_Story_id', async () => {
      const managerData = {
        Story_id: 'MANA-001',
        name: 'Jane Manager',
        email: 'manager@company.com',
        Comp_Story_id: 'COMP-001',
        role: 3,
      };
      const managerProfile = { ...managerData, id: 2 };
      mockProfileRepo.create.mockReturnValueOnce(managerProfile);
      mockProfileRepo.save.mockResolvedValueOnce(managerProfile);

      const result = await service.createUserProfile(managerData);

      expect(result.Comp_Story_id).toBe('COMP-001');
      expect(result.role).toBe(3);
    });

    it('should propagate errors thrown by the repository', async () => {
      mockProfileRepo.create.mockReturnValueOnce(sampleProfile);
      mockProfileRepo.save.mockRejectedValueOnce(new Error('DB constraint'));

      await expect(service.createUserProfile(createData)).rejects.toThrow('DB constraint');
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // UPDATE USER PROFILE
  // ═══════════════════════════════════════════════════════════════
  describe('updateUserProfile', () => {
    it('should update and return the profile', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce({ ...sampleProfile });
      const updated = { ...sampleProfile, name: 'John Updated', email: 'new@mail.com' };
      mockProfileRepo.save.mockResolvedValueOnce(updated);

      const result = await service.updateUserProfile('COMP-001', {
        name: 'John Updated',
        email: 'new@mail.com',
      });

      expect(result.name).toBe('John Updated');
      expect(result.email).toBe('new@mail.com');
    });

    it('should throw NotFoundException when profile does not exist', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      await expect(
        service.updateUserProfile('NONEXISTENT', { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should perform partial updates (only provided fields change)', async () => {
      const existing = { ...sampleProfile };
      mockProfileRepo.findOne.mockResolvedValueOnce(existing);
      mockProfileRepo.save.mockImplementationOnce((profile) =>
        Promise.resolve(profile),
      );

      const result = await service.updateUserProfile('COMP-001', { phone: '0000' });

      expect(result.phone).toBe('0000');
      expect(result.name).toBe(sampleProfile.name); // unchanged
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // DELETE USER PROFILE
  // ═══════════════════════════════════════════════════════════════
  describe('deleteUserProfile', () => {
    it('should delete the profile when found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce({ ...sampleProfile });
      mockProfileRepo.remove.mockResolvedValueOnce({});

      await expect(
        service.deleteUserProfile('COMP-001'),
      ).resolves.not.toThrow();

      expect(mockProfileRepo.remove).toHaveBeenCalledWith(
        expect.objectContaining({ Story_id: 'COMP-001' }),
      );
    });

    it('should throw NotFoundException when profile does not exist', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      await expect(
        service.deleteUserProfile('NONEXISTENT'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND BY STORY ID
  // ═══════════════════════════════════════════════════════════════
  describe('findByStoryId', () => {
    it('should return the profile when found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(sampleProfile);

      const result = await service.findByStoryId('COMP-001');

      expect(result).toEqual(sampleProfile);
      expect(mockProfileRepo.findOne).toHaveBeenCalledWith({
        where: { Story_id: 'COMP-001' },
      });
    });

    it('should throw NotFoundException when profile not found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.findByStoryId('NONEXISTENT')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND BY EMAIL
  // ═══════════════════════════════════════════════════════════════
  describe('findByEmail', () => {
    it('should return the profile when email exists', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(sampleProfile);

      const result = await service.findByEmail('admin@company.com');

      expect(result).toEqual(sampleProfile);
    });

    it('should return null when email not found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      const result = await service.findByEmail('nobody@mail.com');

      expect(result).toBeNull();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // FIND ALL
  // ═══════════════════════════════════════════════════════════════
  describe('findAll', () => {
    const profiles = [
      sampleProfile,
      { ...sampleProfile, id: 2, Story_id: 'MANA-001', role: 3, Comp_Story_id: 'COMP-001' },
    ];

    it('should return all profiles when no filters provided', async () => {
      mockProfileRepo.find.mockResolvedValueOnce(profiles);

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      expect(mockProfileRepo.find).toHaveBeenCalledWith({ where: {} });
    });

    it('should filter by role', async () => {
      mockProfileRepo.find.mockResolvedValueOnce([profiles[1]]);

      const result = await service.findAll({ role: 3 });

      expect(result).toHaveLength(1);
      expect(mockProfileRepo.find).toHaveBeenCalledWith({
        where: { role: 3 },
      });
    });

    it('should filter by Comp_Story_id', async () => {
      mockProfileRepo.find.mockResolvedValueOnce([profiles[1]]);

      await service.findAll({ Comp_Story_id: 'COMP-001' });

      expect(mockProfileRepo.find).toHaveBeenCalledWith({
        where: { Comp_Story_id: 'COMP-001' },
      });
    });

    it('should filter by both role and Comp_Story_id', async () => {
      mockProfileRepo.find.mockResolvedValueOnce([]);

      await service.findAll({ role: 4, Comp_Story_id: 'COMP-001' });

      expect(mockProfileRepo.find).toHaveBeenCalledWith({
        where: { role: 4, Comp_Story_id: 'COMP-001' },
      });
    });

    it('should return empty array when no profiles match filters', async () => {
      mockProfileRepo.find.mockResolvedValueOnce([]);

      const result = await service.findAll({ role: 99 });

      expect(result).toEqual([]);
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // SYNC FROM COMPANY
  // ═══════════════════════════════════════════════════════════════
  describe('syncFromCompany', () => {
    const companyRow = {
      Story_id: 'COMP-001',
      name: 'John Admin',
      email: 'admin@company.com',
      phone: '+1234567890',
      Comp_Story_id: null,
      role: 2,
    };

    it('should create new profile when none exists', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([companyRow]);
      mockProfileRepo.findOne.mockResolvedValueOnce(null); // no existing profile
      const created = { ...companyRow, id: 1 };
      mockProfileRepo.create.mockReturnValueOnce(created);
      mockProfileRepo.save.mockResolvedValueOnce(created);

      const result = await service.syncFromCompany('COMP-001');

      expect(mockProfileRepo.create).toHaveBeenCalled();
      expect(result.name).toBe('John Admin');
    });

    it('should update existing profile when one already exists', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([
        { ...companyRow, name: 'John Updated' },
      ]);
      const existing = { ...sampleProfile };
      mockProfileRepo.findOne.mockResolvedValueOnce(existing);
      mockProfileRepo.save.mockResolvedValueOnce({ ...existing, name: 'John Updated' });

      const result = await service.syncFromCompany('COMP-001');

      expect(mockProfileRepo.create).not.toHaveBeenCalled();
      expect(result.name).toBe('John Updated');
    });

    it('should throw NotFoundException when company not found in DB', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([]);

      await expect(service.syncFromCompany('NONEXISTENT')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should always release the query runner', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([]);

      await service.syncFromCompany('NONEXISTENT').catch(() => {});

      expect(mockQueryRunner.release).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // SYNC FROM MANAGER
  // ═══════════════════════════════════════════════════════════════
  describe('syncFromManager', () => {
    const managerRow = {
      Story_id: 'MANA-001',
      name: 'Jane Manager',
      email: 'manager@company.com',
      phone: null,
      Comp_Story_id: 'COMP-001',
      role: 3,
    };

    it('should create new profile when none exists', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([managerRow]);
      mockProfileRepo.findOne.mockResolvedValueOnce(null);
      const created = { ...managerRow, id: 2 };
      mockProfileRepo.create.mockReturnValueOnce(created);
      mockProfileRepo.save.mockResolvedValueOnce(created);

      const result = await service.syncFromManager('MANA-001', 'COMP-001');

      expect(result.Story_id).toBe('MANA-001');
    });

    it('should update existing profile', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([{ ...managerRow, name: 'Jane Updated' }]);
      const existing = { ...managerRow, id: 2 } as any;
      mockProfileRepo.findOne.mockResolvedValueOnce(existing);
      mockProfileRepo.save.mockResolvedValueOnce({ ...existing, name: 'Jane Updated' });

      const result = await service.syncFromManager('MANA-001', 'COMP-001');

      expect(result.name).toBe('Jane Updated');
    });

    it('should throw NotFoundException when manager not found', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([]);

      await expect(
        service.syncFromManager('MANA-999', 'COMP-001'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should always release the query runner', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([]);

      await service.syncFromManager('MANA-999', 'COMP-001').catch(() => {});

      expect(mockQueryRunner.release).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // SYNC FROM SUPERVISOR
  // ═══════════════════════════════════════════════════════════════
  describe('syncFromSupervisor', () => {
    const supervisorRow = {
      Story_id: 'SUP-001',
      name: 'Bob Supervisor',
      email: 'sup@company.com',
      phone: null,
      Comp_Story_id: 'COMP-001',
      role: 4,
    };

    it('should create new profile when none exists', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([supervisorRow]);
      mockProfileRepo.findOne.mockResolvedValueOnce(null);
      const created = { ...supervisorRow, id: 3 };
      mockProfileRepo.create.mockReturnValueOnce(created);
      mockProfileRepo.save.mockResolvedValueOnce(created);

      const result = await service.syncFromSupervisor('SUP-001', 'COMP-001');

      expect(result.role).toBe(4);
    });

    it('should throw NotFoundException when supervisor not found', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([]);

      await expect(
        service.syncFromSupervisor('SUP-999', 'COMP-001'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should always release the query runner', async () => {
      mockQueryRunner.query.mockResolvedValueOnce([]);

      await service.syncFromSupervisor('SUP-999', 'COMP-001').catch(() => {});

      expect(mockQueryRunner.release).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // EXISTS
  // ═══════════════════════════════════════════════════════════════
  describe('exists', () => {
    it('should return true when profile exists', async () => {
      mockProfileRepo.count.mockResolvedValueOnce(1);

      const result = await service.exists('COMP-001');

      expect(result).toBe(true);
    });

    it('should return false when profile does not exist', async () => {
      mockProfileRepo.count.mockResolvedValueOnce(0);

      const result = await service.exists('NONEXISTENT');

      expect(result).toBe(false);
    });
  });
});