import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';
import { Repository, DataSource } from 'typeorm';

@Injectable()
export class UserProfileService {
  private readonly logger = new Logger(UserProfileService.name);

  constructor(
    @InjectRepository(UserProfile)
    private readonly userProfileRepository: Repository<UserProfile>,
    private readonly dataSource: DataSource,
  ) {}

 // Create a new user profile
  async createUserProfile(data: {
    Story_id: string;
    name: string;
    email: string;
    phone?: string;
    Comp_Story_id?: string | null;
    role: number;
  }): Promise<UserProfile> {
    try {
      const profile = this.userProfileRepository.create(data);
      const savedProfile = await this.userProfileRepository.save(profile);
      this.logger.log(`User profile created for Story_id: ${data.Story_id}`);
      return savedProfile;
    } catch (error) {
      this.logger.error(`Error creating user profile: ${error.message}`);
      throw error;
    }
  }

  // Update user profile
  async updateUserProfile(
    Story_id: string,
    data: Partial<{
      name: string;
      email: string;
      phone: string;
      Comp_Story_id: string;
      role: number;
    }>,
  ): Promise<UserProfile> {
    try {
      const profile = await this.findByStoryId(Story_id);
      Object.assign(profile, data);
      const updatedProfile = await this.userProfileRepository.save(profile);
      this.logger.log(`User profile updated for Story_id: ${Story_id}`);
      return updatedProfile;
    } catch (error) {
      this.logger.error(`Error updating user profile: ${error.message}`);
      throw error;
    }
  }

  // restore profile
async softDeleteUserProfile(storyId: string): Promise<void> {
  const profile = await this.findByStoryId(storyId);
  await this.userProfileRepository.softRemove(profile);
}

async restoreUserProfile(storyId: string): Promise<void> {
  await this.userProfileRepository
    .createQueryBuilder()
    .restore()
    .where('Story_id = :storyId', { storyId })
    .execute();
}

// Delete user profile
  async deleteUserProfile(Story_id: string): Promise<void> {
    try {
      const profile = await this.findByStoryId(Story_id);
      await this.userProfileRepository.remove(profile);
      this.logger.log(`User profile deleted for Story_id: ${Story_id}`);
    } catch (error) {
      this.logger.error(`Error deleting user profile: ${error.message}`);
      throw error;
    }
  }

  // Find user profile by Story_id
  async findByStoryId(Story_id: string): Promise<UserProfile> {
    const profile = await this.userProfileRepository.findOne({
      where: { Story_id },
    });

    if (!profile) {
      throw new NotFoundException(
        `User profile not found for Story_id: ${Story_id}`,
      );
    }

    return profile;
  }

 // Find user profile by email
  async findByEmail(email: string): Promise<UserProfile | null> {
    return await this.userProfileRepository.findOne({
      where: { email },
    });
  }

  // Get all user profiles
  async findAll(filters?: {
    role?: number;
    Comp_Story_id?: string;
  }): Promise<UserProfile[]> {
    const where: any = {};
    
    if (filters?.role !== undefined) {
      where.role = filters.role;
    }
    
    if (filters?.Comp_Story_id) {
      where.Comp_Story_id = filters.Comp_Story_id;
    }

    return await this.userProfileRepository.find({ where });
  }

 // Sync user profile from company table (for company admins)
  async syncFromCompany(Story_id: string): Promise<UserProfile> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();

    try {
      const companyData = await queryRunner.query(
        `
        SELECT 
          c.Story_id,
          CONCAT(c.contactFirstName, ' ', c.contactLastName) as name,
          c.contactEmail as email,
          c.contactPhone as phone,
          u.Comp_Story_id,
          u.role
        FROM \`company\` c
        INNER JOIN \`user\` u ON c.Story_id = u.Story_id
        WHERE c.Story_id = ?
      `,
        [Story_id],
      );

      if (!companyData || companyData.length === 0) {
        throw new NotFoundException(`Company not found for Story_id: ${Story_id}`);
      }

      const data = companyData[0];
      
      // Check if profile exists
      let profile = await this.userProfileRepository.findOne({
        where: { Story_id },
      });

      if (profile) {
        // Update existing profile
        profile.name = data.name;
        profile.email = data.email;
        profile.phone = data.phone;
        profile.Comp_Story_id = data.Comp_Story_id;
        profile.role = data.role;
      } else {
        // Create new profile
        profile = this.userProfileRepository.create({
          Story_id: data.Story_id,
          name: data.name,
          email: data.email,
          phone: data.phone,
          Comp_Story_id: data.Comp_Story_id,
          role: data.role,
        });
      }

      const savedProfile = await this.userProfileRepository.save(profile);
      this.logger.log(`Synced user profile from company for Story_id: ${Story_id}`);
      return savedProfile;
    } finally {
      await queryRunner.release();
    }
  }

 // Sync user profile from manager table
 async syncFromManager(Story_id: string, Comp_Story_id: string): Promise<UserProfile> {
  const queryRunner = this.dataSource.createQueryRunner();
  await queryRunner.connect();

  try {
    const managerData = await queryRunner.query(
      `
      SELECT 
        m.Story_id,
        CONCAT(m.first_name, ' ', m.last_name) as name,
        m.email,
        m.phone,
        u.Comp_Story_id,
        u.role
      FROM \`managers\` m
      INNER JOIN \`user\` u ON m.Story_id = u.Story_id AND m.comp_story_id = u.Comp_Story_id
      WHERE m.Story_id = ? AND m.comp_story_id = ?
    `,
      [Story_id, Comp_Story_id],
    );
    
    if (!managerData || managerData.length === 0) {
      throw new NotFoundException(`Manager not found for Story_id: ${Story_id}`);
    }

      const data = managerData[0];
      
      // Check if profile exists
      let profile = await this.userProfileRepository.findOne({
        where: { Story_id },
      });

      if (profile) {
        // Update existing profile
        profile.name = data.name;
        profile.email = data.email;
        profile.phone = data.phone;
        profile.Comp_Story_id = data.Comp_Story_id;
        profile.role = data.role;
      } else {
        // Create new profile
        profile = this.userProfileRepository.create({
          Story_id: data.Story_id,
          name: data.name,
          email: data.email,
          phone: data.phone,
          Comp_Story_id: data.Comp_Story_id,
          role: data.role,
        });
      }

      const savedProfile = await this.userProfileRepository.save(profile);
      this.logger.log(`Synced user profile from manager for Story_id: ${Story_id}`);
      return savedProfile;
    } finally {
      await queryRunner.release();
    }
  }

  // Sync user profile from supervisor table
  async syncFromSupervisor(Story_id: string, Comp_Story_id: string): Promise<UserProfile> {
  const queryRunner = this.dataSource.createQueryRunner();
  await queryRunner.connect();

  try {
    const supervisorData = await queryRunner.query(
      `
      SELECT 
        s.Story_id,
        CONCAT(s.first_name, ' ', s.last_name) as name,
        s.email,
        s.phone,
        u.Comp_Story_id,
        u.role
      FROM \`supervisors\` s
      INNER JOIN \`user\` u ON s.Story_id = u.Story_id AND s.comp_story_id = u.Comp_Story_id
      WHERE s.Story_id = ? AND s.comp_story_id = ?
    `,
      [Story_id, Comp_Story_id],
    );
    
    if (!supervisorData || supervisorData.length === 0) {
      throw new NotFoundException(`Supervisor not found for Story_id: ${Story_id}`);
    }

      const data = supervisorData[0];
      
      // Check if profile exists
      let profile = await this.userProfileRepository.findOne({
        where: { Story_id },
      });

      if (profile) {
        // Update existing profile
        profile.name = data.name;
        profile.email = data.email;
        profile.phone = data.phone;
        profile.Comp_Story_id = data.Comp_Story_id;
        profile.role = data.role;
      } else {
        // Create new profile
        profile = this.userProfileRepository.create({
          Story_id: data.Story_id,
          name: data.name,
          email: data.email,
          phone: data.phone,
          Comp_Story_id: data.Comp_Story_id,
          role: data.role,
        });
      }

      const savedProfile = await this.userProfileRepository.save(profile);
      this.logger.log(`Synced user profile from supervisor for Story_id: ${Story_id}`);
      return savedProfile;
    } finally {
      await queryRunner.release();
    }
  }

  // Check if user profile exists
  async exists(Story_id: string): Promise<boolean> {
    const count = await this.userProfileRepository.count({
      where: { Story_id },
    });
    return count > 0;
  }
}