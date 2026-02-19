import { Test, TestingModule } from '@nestjs/testing';
import { UserProfileController } from './user-profile.controller';
import { NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { UserProfileService } from 'src/SuperAdmin/service/UserProfile/user-profile.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

describe('UserProfileController', () => {
  let controller: UserProfileController;

  const mockUserProfileService = {
    findByStoryId: jest.fn(),
  };

  // Logged-in Company Admin
  const companyAdminJwt = {
    userId: 1,
    email: 'admin@company.com',
    role: 2,
    role_name: 'Company Admin',
    story_id: 'COMP-001',
    Comp_Story_id: null,
  };

  // Logged-in Manager
  const managerJwt = {
    userId: 2,
    email: 'manager@company.com',
    role: 3,
    role_name: 'Manager',
    story_id: 'MANA-001',
    Comp_Story_id: 'COMP-001',
  };

  const sampleProfile = {
    id: 1,
    Story_id: 'COMP-001',
    name: 'John Admin',
    email: 'admin@company.com',
    phone: '+1234567890',
    Comp_Story_id: null,
    role: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserProfileController],
      providers: [
        { provide: UserProfileService, useValue: mockUserProfileService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UserProfileController>(UserProfileController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ═══════════════════════════════════════════════════════════════
  // GET /user-profile/me
  // ═══════════════════════════════════════════════════════════════
  describe('getMyProfile', () => {
    it('should return profile data for authenticated Company Admin', async () => {
      mockUserProfileService.findByStoryId.mockResolvedValueOnce(sampleProfile);

      const result = await controller.getMyProfile({ user: companyAdminJwt });

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(200);
      expect(result.data.storyId).toBe('COMP-001');
      expect(result.data.name).toBe('John Admin');
      expect(result.data.email).toBe('admin@company.com');
      expect(result.data.role).toBe(2);
      expect(result.data.compStoryId).toBeNull();
    });

    it('should return profile data for authenticated Manager', async () => {
      const managerProfile = {
        ...sampleProfile,
        Story_id: 'MANA-001',
        name: 'Jane Manager',
        email: 'manager@company.com',
        Comp_Story_id: 'COMP-001',
        role: 3,
      };
      mockUserProfileService.findByStoryId.mockResolvedValueOnce(managerProfile);

      const result = await controller.getMyProfile({ user: managerJwt });

      expect(result.data.storyId).toBe('MANA-001');
      expect(result.data.role).toBe(3);
      expect(result.data.compStoryId).toBe('COMP-001');
    });

    it('should use story_id from JWT to look up the profile', async () => {
      mockUserProfileService.findByStoryId.mockResolvedValueOnce(sampleProfile);

      await controller.getMyProfile({ user: companyAdminJwt });

      expect(mockUserProfileService.findByStoryId).toHaveBeenCalledWith('COMP-001');
    });

    it('should return null for phone when phone is not set', async () => {
      const profileNoPhone = { ...sampleProfile, phone: null };
      mockUserProfileService.findByStoryId.mockResolvedValueOnce(profileNoPhone);

      const result = await controller.getMyProfile({ user: companyAdminJwt });

      expect(result.data.phone).toBeNull();
    });

    it('should throw NotFoundException when profile does not exist for the user', async () => {
      mockUserProfileService.findByStoryId.mockRejectedValueOnce(
        new NotFoundException('Profile not found'),
      );

      await expect(
        controller.getMyProfile({ user: companyAdminJwt }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw InternalServerErrorException on unexpected service errors', async () => {
      mockUserProfileService.findByStoryId.mockRejectedValueOnce(
        new Error('DB connection lost'),
      );

      await expect(
        controller.getMyProfile({ user: companyAdminJwt }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should shape the response with only expected fields (no internal DB ids leaked)', async () => {
      mockUserProfileService.findByStoryId.mockResolvedValueOnce(sampleProfile);

      const result = await controller.getMyProfile({ user: companyAdminJwt });

      // Confirm the shape has exactly what we expose
      expect(result.data).toHaveProperty('storyId');
      expect(result.data).toHaveProperty('name');
      expect(result.data).toHaveProperty('email');
      expect(result.data).toHaveProperty('phone');
      expect(result.data).toHaveProperty('role');
      expect(result.data).toHaveProperty('compStoryId');

      // Internal DB id should NOT be in the response
      expect(result.data).not.toHaveProperty('id');
    });
  });
});