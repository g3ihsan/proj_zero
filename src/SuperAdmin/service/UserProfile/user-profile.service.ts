import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';
import { Repository } from 'typeorm';

@Injectable()
export class UserProfileService {
  private readonly logger = new Logger(UserProfileService.name);

  constructor(
    @InjectRepository(UserProfile)
    private readonly userProfileRepository: Repository<UserProfile>,
  ) {}

  // ─── Create ────────────────────────────────────────────────────────────────
  async createUserProfile(data: {
    user_id: number;
    comp_id?: number | null;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  }): Promise<UserProfile> {
    try {
      const profile = this.userProfileRepository.create({
        user_id: data.user_id,
        comp_id: data.comp_id ?? null,
        name: data.name ?? null,
        email: data.email ?? null,
        phone: data.phone ?? null,
      });
      const savedProfile = await this.userProfileRepository.save(profile);
      this.logger.log(`User profile created for user_id: ${data.user_id}`);
      return savedProfile;
    } catch (error) {
      this.logger.error(`Error creating user profile: ${error.message}`);
      throw error;
    }
  }

  // ─── Update ────────────────────────────────────────────────────────────────
  async updateUserProfile(
    user_id: number,
    data: Partial<{
      comp_id: number | null;
      name: string | null;
      email: string | null;
      phone: string | null;
    }>,
  ): Promise<UserProfile> {
    try {
      const profile = await this.findByUserId(user_id);
      Object.assign(profile, data);
      const updatedProfile = await this.userProfileRepository.save(profile);
      this.logger.log(`User profile updated for user_id: ${user_id}`);
      return updatedProfile;
    } catch (error) {
      this.logger.error(`Error updating user profile: ${error.message}`);
      throw error;
    }
  }

  // ─── Soft-delete ───────────────────────────────────────────────────────────
  async softDeleteUserProfile(user_id: number): Promise<void> {
    const profile = await this.findByUserId(user_id);
    await this.userProfileRepository.softRemove(profile);
  }

  // ─── Restore ───────────────────────────────────────────────────────────────
  async restoreUserProfile(user_id: number): Promise<void> {
    await this.userProfileRepository
      .createQueryBuilder()
      .restore()
      .where('user_id = :user_id', { user_id })
      .execute();
  }

  // ─── Hard-delete ──────────────────────────────────────
  async deleteUserProfile(user_id: number): Promise<void> {
    try {
      const profile = await this.findByUserId(user_id);
      await this.userProfileRepository.remove(profile);
      this.logger.log(`User profile deleted for user_id: ${user_id}`);
    } catch (error) {
      this.logger.error(`Error deleting user profile: ${error.message}`);
      throw error;
    }
  }

  // ─── Finders ───────────────────────────────────────────────────────────────
  async findByUserId(user_id: number): Promise<UserProfile> {
    const profile = await this.userProfileRepository.findOne({
      where: { user_id },
    });
    if (!profile) {
      throw new NotFoundException(
        `User profile not found for user_id: ${user_id}`,
      );
    }
    return profile;
  }

  async findByEmail(email: string): Promise<UserProfile | null> {
    return this.userProfileRepository.findOne({ where: { email } });
  }

  async findAll(filters?: {
    comp_id?: number;
  }): Promise<UserProfile[]> {
    const where: any = {};
    if (filters?.comp_id !== undefined) where.comp_id = filters.comp_id;
    return this.userProfileRepository.find({ where });
  }

  async exists(user_id: number): Promise<boolean> {
    const count = await this.userProfileRepository.count({ where: { user_id } });
    return count > 0;
  }
}