import { Test, TestingModule } from '@nestjs/testing';
import { UserProfileController } from './user-profile.controller';
import { UserProfileService } from 'src/SuperAdmin/service/UserProfile/user-profile.service';
import { NotFoundException, InternalServerErrorException } from '@nestjs/common';

describe('UserProfileController', () => {
  let controller: UserProfileController;

  const mockUserProfileService = {
    findByUserId: jest.fn(),
  };

  const sampleProfile = {
    id: 1,
    user_id: 10,
    comp_id: 5,
    name: 'John Admin',
    email: 'admin@company.com',
    phone: '+1234567890',
    created_at: new Date('2024-01-01'),
    updated_at: new Date('2024-06-01'),
  };

  function makeRequest(userId: number) {
    return { user: { id: userId } };
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserProfileController],
      providers: [{ provide: UserProfileService, useValue: mockUserProfileService }],
    }).compile();

    controller = module.get<UserProfileController>(UserProfileController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // GET 
  describe('getMyProfile', () => {
    it('should return the authenticated user profile with success structure', async () => {
      mockUserProfileService.findByUserId.mockResolvedValueOnce(sampleProfile);

      const result = await controller.getMyProfile(makeRequest(10) as any);

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(200);
      expect(result.message).toBe('Profile fetched successfully');
      expect(result.data.user_id).toBe(10);
      expect(result.data.name).toBe('John Admin');
      expect(result.data.email).toBe('admin@company.com');
    });

    it('should call findByUserId with the id from the JWT user', async () => {
      mockUserProfileService.findByUserId.mockResolvedValueOnce(sampleProfile);

      await controller.getMyProfile(makeRequest(10) as any);

      expect(mockUserProfileService.findByUserId).toHaveBeenCalledWith(10);
    });

    it('should resolve user_id from req.user.id', async () => {
      mockUserProfileService.findByUserId.mockResolvedValueOnce(sampleProfile);
      const req = { user: { id: 42 } };

      await controller.getMyProfile(req as any);
      expect(mockUserProfileService.findByUserId).toHaveBeenCalledWith(42);
    });

    it('should resolve user_id from req.user.user_id as fallback', async () => {
      mockUserProfileService.findByUserId.mockResolvedValueOnce(sampleProfile);
      const req = { user: { user_id: 55 } };   // id is undefined

      await controller.getMyProfile(req as any);
      expect(mockUserProfileService.findByUserId).toHaveBeenCalledWith(55);
    });

    it('should return null for optional fields (comp_id, phone) when not set', async () => {
      const profileNoPhone = { ...sampleProfile, comp_id: null, phone: null };
      mockUserProfileService.findByUserId.mockResolvedValueOnce(profileNoPhone);

      const result = await controller.getMyProfile(makeRequest(10) as any);
      expect(result.data.comp_id).toBeNull();
      expect(result.data.phone).toBeNull();
    });

    it('should include created_at and updated_at in the response', async () => {
      mockUserProfileService.findByUserId.mockResolvedValueOnce(sampleProfile);

      const result = await controller.getMyProfile(makeRequest(10) as any);
      expect(result.data.created_at).toEqual(sampleProfile.created_at);
      expect(result.data.updated_at).toEqual(sampleProfile.updated_at);
    });

    it('should throw NotFoundException when profile is not found', async () => {
      mockUserProfileService.findByUserId.mockRejectedValueOnce(
        new NotFoundException('User profile not found for user_id: 10'),
      );

      await expect(controller.getMyProfile(makeRequest(10) as any)).rejects.toThrow(NotFoundException);
    });

    it('should throw InternalServerErrorException for unexpected errors', async () => {
      mockUserProfileService.findByUserId.mockRejectedValueOnce(new Error('DB timeout'));

      await expect(controller.getMyProfile(makeRequest(10) as any)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });
});