import { Test, TestingModule } from '@nestjs/testing';
import { UserProfileService } from './user-profile.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UserProfile } from '../../entity/user-profile.entity';
import { NotFoundException } from '@nestjs/common';

describe('UserProfileService', () => {
  let service: UserProfileService;

  const mockProfileRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    softRemove: jest.fn(),
    count: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const sampleProfile: Partial<UserProfile> = {
    id: 1,
    user_id: 10,
    comp_id: 5,
    name: 'John Admin',
    email: 'admin@company.com',
    phone: '+1234567890',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserProfileService,
        { provide: getRepositoryToken(UserProfile), useValue: mockProfileRepo },
      ],
    }).compile();

    service = module.get<UserProfileService>(UserProfileService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // CREATE USER PROFILE
  describe('createUserProfile', () => {
    const createData = {
      user_id: 10,
      comp_id: 5,
      name: 'John Admin',
      email: 'admin@company.com',
      phone: '+1234567890',
    };

    it('should create and return a new user profile', async () => {
      mockProfileRepo.create.mockReturnValueOnce(sampleProfile);
      mockProfileRepo.save.mockResolvedValueOnce(sampleProfile);

      const result = await service.createUserProfile(createData);

      expect(mockProfileRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: createData.user_id,
          comp_id: createData.comp_id,
          name: createData.name,
          email: createData.email,
          phone: createData.phone,
        }),
      );
      expect(mockProfileRepo.save).toHaveBeenCalled();
      expect(result).toEqual(sampleProfile);
    });

    it('should default comp_id to null when not provided', async () => {
      const noCompData = { user_id: 11, name: 'No Comp' };
      const created = { id: 2, user_id: 11, comp_id: null, name: 'No Comp', email: null, phone: null };
      mockProfileRepo.create.mockReturnValueOnce(created);
      mockProfileRepo.save.mockResolvedValueOnce(created);

      const result = await service.createUserProfile(noCompData);

      expect(mockProfileRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ comp_id: null }),
      );
      expect(result.comp_id).toBeNull();
    });

    it('should propagate errors thrown by the repository', async () => {
      mockProfileRepo.create.mockReturnValueOnce(sampleProfile);
      mockProfileRepo.save.mockRejectedValueOnce(new Error('DB constraint'));

      await expect(service.createUserProfile(createData)).rejects.toThrow('DB constraint');
    });
  });

  // UPDATE USER PROFILE
  describe('updateUserProfile', () => {
    it('should update and return the profile', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce({ ...sampleProfile });
      const updated = { ...sampleProfile, name: 'John Updated', email: 'new@mail.com' };
      mockProfileRepo.save.mockResolvedValueOnce(updated);

      const result = await service.updateUserProfile(10, { name: 'John Updated', email: 'new@mail.com' });

      expect(result.name).toBe('John Updated');
      expect(result.email).toBe('new@mail.com');
    });

    it('should throw NotFoundException when profile does not exist', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.updateUserProfile(999, { name: 'X' })).rejects.toThrow(NotFoundException);
    });

    it('should perform partial updates — only provided fields change', async () => {
      const existing = { ...sampleProfile };
      mockProfileRepo.findOne.mockResolvedValueOnce(existing);
      mockProfileRepo.save.mockImplementationOnce((profile) => Promise.resolve(profile));

      const result = await service.updateUserProfile(10, { phone: '0000' });

      expect(result.phone).toBe('0000');
      expect(result.name).toBe(sampleProfile.name); 
    });
  });

  // SOFT DELETE USER PROFILE
  describe('softDeleteUserProfile', () => {
    it('should soft-remove the profile when found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce({ ...sampleProfile });
      mockProfileRepo.softRemove.mockResolvedValueOnce({});

      await expect(service.softDeleteUserProfile(10)).resolves.not.toThrow();
      expect(mockProfileRepo.softRemove).toHaveBeenCalled();
    });

    it('should throw NotFoundException when profile does not exist', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.softDeleteUserProfile(999)).rejects.toThrow(NotFoundException);
    });
  });

  // RESTORE USER PROFILE
  describe('restoreUserProfile', () => {
    it('should call restore query builder with correct user_id', async () => {
      const mockQb = {
        restore: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({}),
      };
      mockProfileRepo.createQueryBuilder.mockReturnValueOnce(mockQb);

      await service.restoreUserProfile(10);

      expect(mockQb.restore).toHaveBeenCalled();
      expect(mockQb.where).toHaveBeenCalledWith('user_id = :user_id', { user_id: 10 });
      expect(mockQb.execute).toHaveBeenCalled();
    });
  });

  // HARD DELETE USER PROFILE
  describe('deleteUserProfile', () => {
    it('should delete the profile when found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce({ ...sampleProfile });
      mockProfileRepo.remove.mockResolvedValueOnce({});

      await expect(service.deleteUserProfile(10)).resolves.not.toThrow();
      expect(mockProfileRepo.remove).toHaveBeenCalledWith(expect.objectContaining({ user_id: 10 }));
    });

    it('should throw NotFoundException when profile does not exist', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.deleteUserProfile(999)).rejects.toThrow(NotFoundException);
    });

    it('should propagate unexpected errors from repository', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce({ ...sampleProfile });
      mockProfileRepo.remove.mockRejectedValueOnce(new Error('Unexpected DB error'));

      await expect(service.deleteUserProfile(10)).rejects.toThrow('Unexpected DB error');
    });
  });

  // FIND BY USER ID
  describe('findByUserId', () => {
    it('should return the profile when found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(sampleProfile);

      const result = await service.findByUserId(10);

      expect(result).toEqual(sampleProfile);
      expect(mockProfileRepo.findOne).toHaveBeenCalledWith({ where: { user_id: 10 } });
    });

    it('should throw NotFoundException when profile not found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.findByUserId(999)).rejects.toThrow(NotFoundException);
    });
  });

  // FIND BY EMAIL
  describe('findByEmail', () => {
    it('should return the profile when email exists', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(sampleProfile);

      const result = await service.findByEmail('admin@company.com');

      expect(result).toEqual(sampleProfile);
      expect(mockProfileRepo.findOne).toHaveBeenCalledWith({
        where: { email: 'admin@company.com' },
      });
    });

    it('should return null when email not found', async () => {
      mockProfileRepo.findOne.mockResolvedValueOnce(null);

      const result = await service.findByEmail('nobody@mail.com');

      expect(result).toBeNull();
    });
  });

  // FIND ALL
  describe('findAll', () => {
    const profiles = [
      sampleProfile,
      { id: 2, user_id: 20, comp_id: 5, name: 'Jane Manager', email: 'manager@company.com', phone: null },
    ];

    it('should return all profiles when no filters provided', async () => {
      mockProfileRepo.find.mockResolvedValueOnce(profiles);

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      expect(mockProfileRepo.find).toHaveBeenCalledWith({ where: {} });
    });

    it('should filter by comp_id', async () => {
      mockProfileRepo.find.mockResolvedValueOnce([profiles[1]]);

      const result = await service.findAll({ comp_id: 5 });

      expect(result).toHaveLength(1);
      expect(mockProfileRepo.find).toHaveBeenCalledWith({ where: { comp_id: 5 } });
    });

    it('should return empty array when no profiles match filters', async () => {
      mockProfileRepo.find.mockResolvedValueOnce([]);

      const result = await service.findAll({ comp_id: 999 });

      expect(result).toEqual([]);
    });
  });

  // EXISTS
  describe('exists', () => {
    it('should return true when profile exists', async () => {
      mockProfileRepo.count.mockResolvedValueOnce(1);

      const result = await service.exists(10);

      expect(result).toBe(true);
      expect(mockProfileRepo.count).toHaveBeenCalledWith({ where: { user_id: 10 } });
    });

    it('should return false when profile does not exist', async () => {
      mockProfileRepo.count.mockResolvedValueOnce(0);

      const result = await service.exists(999);

      expect(result).toBe(false);
    });
  });
});