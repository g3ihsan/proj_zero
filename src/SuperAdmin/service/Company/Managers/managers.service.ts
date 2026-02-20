import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CreateManagerDto } from '../../../dto/login-user/CreateManagerDto.dto';
import { UpdateManagerDto } from '../../../dto/login-user/UpdateManagerDto.dto';
import * as bcrypt from 'bcrypt';
import { User } from '../../user-login.service';
import { Manager } from '../../../entity/manager.entity';
import { MailgunService } from 'src/mailgun/mailgun.service';
import { UserProfileService } from '../../UserProfile/user-profile.service';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';

interface JwtUser {
  story_id: string;
  role: number;
}

@Injectable()
export class ManagersService {
  private readonly logger = new Logger(ManagersService.name);

  constructor(
    @InjectRepository(Manager)
    private readonly managerRepo: Repository<Manager>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    private readonly mailgunService: MailgunService,

    private readonly userProfileService: UserProfileService,
    private readonly dataSource: DataSource,
  ) {}

  // -------------------------------------------------------------
  // PRIVATE HELPERS
  // -------------------------------------------------------------

  private checkSuperAdmin(jwtUser: JwtUser) {
    if (!jwtUser || jwtUser.role !== 2) {
      throw new ForbiddenException('Only Company Admin can manage managers');
    }
  }

  private generateStrongPassword(): string {
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const all = upper + lower + numbers;

    const result = [
      upper[Math.floor(Math.random() * upper.length)],
      lower[Math.floor(Math.random() * lower.length)],
      numbers[Math.floor(Math.random() * numbers.length)],
    ];

    for (let i = result.length; i < 10; i++) {
      result.push(all[Math.floor(Math.random() * all.length)]);
    }

    return result.sort(() => Math.random() - 0.5).join('');
  }

  private generateNextCode(lastCode?: string): string {
    if (!lastCode) return 'MANA-001';
    const num = parseInt(lastCode.replace('MANA-', ''), 10) + 1;
    return `MANA-${String(num).padStart(3, '0')}`;
  }

  // -------------------------------------------------------------
  // CREATE MANAGER
  // -------------------------------------------------------------
  async create(dto: CreateManagerDto, jwtUser: JwtUser) {
  this.checkSuperAdmin(jwtUser);
  const storyId = jwtUser.story_id;

  try {
    const deletedManager = await this.managerRepo
      .createQueryBuilder('m')
      .withDeleted()
      .where('m.email = :email', { email: dto.email })
      .andWhere('m.deleted_at IS NOT NULL')
      .getOne();

    if (deletedManager) {
      const rawPassword = this.generateStrongPassword();
      const hashed = await bcrypt.hash(rawPassword, 10);

      await this.dataSource.transaction(async (entityManager) => {
        // Restore manager row with updated data
        await entityManager
          .createQueryBuilder()
          .update(Manager)
          .set({
            first_name: dto.firstName,
            last_name: dto.lastName,
            phone: dto.phone || undefined,
            deleted_at: null,
          })
          .where('id = :id', { id: deletedManager.id })
          .execute();

        // Restore user login with new password
        await entityManager
          .createQueryBuilder()
          .update(User)
          .set({
            password: hashed,
            isActive: true,
            deletedAt: null,
          })
          .where('Story_id = :storyId', { storyId: deletedManager.Story_id })
          .execute();

        // Restore user profile with updated data
        await entityManager
          .createQueryBuilder()
          .update(UserProfile)
          .set({
            name: `${dto.firstName} ${dto.lastName}`,
            phone: dto.phone || undefined,
            deletedAt: null,
          })
          .where('Story_id = :storyId', { storyId: deletedManager.Story_id })
          .execute();
      });

      // Send welcome email with new password
      const forgotPasswordUrl = 'http://localhost:5173/forgot-password';
      const emailHtml = `
        <h2>Welcome Back</h2>
        <p>Hello ${dto.firstName},</p>
        <p>Your <strong>Manager account</strong> has been restored.</p>
        <p>
          <a href="${forgotPasswordUrl}">Set Your Password</a>
        </p>
        <small>If you did not expect this email, contact admin.</small>
      `;

      try {
        this.mailgunService.sendEmail(
          dto.email,
          'Your Manager Account Has Been Restored',
          emailHtml,
        );
      } catch (err) {
        this.logger.error(`Failed to send restore email: ${err.message}`);
      }

      return {
        message: 'Manager restored successfully',
        managerCode: deletedManager.Story_id,
        originalPassword: rawPassword,
      };
    }

    const globalEmailCheck = await this.userRepo
      .createQueryBuilder('u')
      .withDeleted()
      .where('u.email = :email', { email: dto.email })
      .andWhere('u.deletedAt IS NULL')
      .getOne();

    if (globalEmailCheck) {
      if (globalEmailCheck.Comp_Story_id === storyId) {
        throw new ConflictException(
          `Email '${dto.email}' is already in use in your company.`,
        );
      } else {
        throw new ConflictException(
          `Email '${dto.email}' is already registered in the system. ` +
            `Please use a different email address.`,
        );
      }
    }

    const lastManager = await this.managerRepo
      .createQueryBuilder('m')
      .withDeleted()
      .where('m.comp_story_id = :storyId', { storyId })
      .orderBy('m.id', 'DESC')
      .getOne();

    const nextCode = this.generateNextCode(lastManager?.Story_id);

    const rawPassword = this.generateStrongPassword();
    const hashed = await bcrypt.hash(rawPassword, 10);

    await this.dataSource.transaction(async (entityManager) => {
      const duplicateCheck = await entityManager
        .createQueryBuilder(User, 'u')
        .withDeleted()
        .where('u.email = :email AND u.deletedAt IS NULL', { email: dto.email })
        .orWhere('u.Story_id = :nextCode AND u.Comp_Story_id = :storyId AND u.deletedAt IS NULL', { nextCode, storyId })
        .getOne();

      if (duplicateCheck) {
        throw new ConflictException(
          duplicateCheck.email === dto.email
            ? `Email '${dto.email}' is already in use.`
            : 'User already exists.',
        );
      }

      /* ---------------- USER TABLE ---------------- */
      await entityManager
        .createQueryBuilder()
        .insert()
        .into(User)
        .values({
          email: dto.email,
          Story_id: nextCode,
          password: hashed,
          role: 3,
          Comp_Story_id: storyId,
        })
        .orUpdate(['email', 'password', 'role'], ['Story_id', 'Comp_Story_id'])
        .execute();

      /* ---------------- MANAGER TABLE ---------------- */
      await entityManager
        .createQueryBuilder()
        .insert()
        .into(Manager)
        .values({
          Story_id: nextCode,
          first_name: dto.firstName,
          last_name: dto.lastName,
          email: dto.email,
          phone: dto.phone || undefined,
          comp_story_id: storyId,
        })
        .orUpdate(
          ['first_name', 'last_name', 'email', 'phone'],
          ['Story_id', 'comp_story_id'],
        )
        .execute();

      /* ---------------- USER PROFILE TABLE ---------------- */
      await entityManager
        .createQueryBuilder()
        .insert()
        .into(UserProfile)
        .values({
          Story_id: nextCode,
          name: `${dto.firstName} ${dto.lastName}`,
          email: dto.email,
          phone: dto.phone || undefined,
          Comp_Story_id: storyId,
          role: 3,
        })
        .orUpdate(
          ['name', 'email', 'phone', 'role'],
          ['Story_id', 'Comp_Story_id'],
        )
        .execute();
    });

    /* ---------------- SEND EMAIL ---------------- */
    const forgotPasswordUrl = 'http://localhost:5173/forgot-password';
    const emailHtml = `
      <h2>Welcome to the System</h2>
      <p>Hello ${dto.firstName},</p>
      <p>Your <strong>Manager account</strong> has been successfully created.</p>
      <p>
        <a href="${forgotPasswordUrl}">Set Your Password</a>
      </p>
      <small>If you did not expect this email, contact admin.</small>
    `;

    try {
      this.mailgunService.sendEmail(
        dto.email,
        'Your Manager Account Has Been Created',
        emailHtml,
      );
    } catch (err) {
      this.logger.error(`Failed to send email: ${err.message}`);
    }

    return {
      message: 'Manager created successfully',
      managerCode: nextCode,
      originalPassword: rawPassword,
    };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY' || error.code === '23505') {
      throw new ConflictException(`Email '${dto.email}' is already in use.`);
    }

    if (
      error instanceof ConflictException ||
      error instanceof BadRequestException ||
      error instanceof ForbiddenException
    ) {
      throw error;
    }

    console.error('Error creating manager:', error);
    throw new BadRequestException('Failed to create manager. Please try again.');
  }
}


  // -------------------------------------------------------------
  // GET ALL MANAGERS
  // -------------------------------------------------------------
  async findAll(jwtUser: JwtUser) {
    this.checkSuperAdmin(jwtUser);

    return this.managerRepo.find({
      where: { comp_story_id: jwtUser.story_id },
      order: { id: 'ASC' },
    });
  }

  // -------------------------------------------------------------
  // GET SINGLE MANAGER
  // -------------------------------------------------------------
  async findOne(storyId: string, jwtUser: JwtUser) {
    this.checkSuperAdmin(jwtUser);

    const manager = await this.managerRepo.findOne({
      where: {
        Story_id: storyId,
        comp_story_id: jwtUser.story_id, // Security: ensure this manager belongs to the requesting company
      },
    });

    if (!manager) {
      throw new NotFoundException('Manager not found');
    }

    return manager;
  }

  // -------------------------------------------------------------
  // UPDATE MANAGER
  // -------------------------------------------------------------
  async updateByStoryId(
    storyId: string,
    dto: UpdateManagerDto,
    jwtUser: JwtUser,
  ) {
    this.checkSuperAdmin(jwtUser);

    const manager = await this.findOne(storyId, jwtUser);

    if (dto.email !== undefined && dto.email !== manager.email) {
      // Email is being changed - check if new email already exists
      const existingUser = await this.userRepo.findOne({
        where: { email: dto.email },
      });

      if (existingUser) {
        // Check if it belongs to the same user (shouldn't happen but just in case)
        if (existingUser.Story_id !== storyId) {
          // Different user has this email
          if (existingUser.Comp_Story_id === jwtUser.story_id) {
            throw new ConflictException(
              `Email '${dto.email}' is already in use by another user in your company.`,
            );
          } else {
            throw new ConflictException(
              `Email '${dto.email}' is already registered in the system. ` +
                `Please use a different email address.`,
            );
          }
        }
      }
    }

    // Update fields
    if (dto.firstName !== undefined) {
      manager.first_name = dto.firstName;
    }
    if (dto.lastName !== undefined) {
      manager.last_name = dto.lastName;
    }
    if (dto.email !== undefined) {
      manager.email = dto.email;
    }
    if (dto.phone !== undefined) {
      manager.phone = dto.phone;
    }

    // await this.managerRepo.save(manager);

    // SYNC EMAIL TO LOGIN TABLE
    // if (dto.email !== undefined) {
    //   await this.userRepo.update(
    //     { Story_id: storyId },
    //     { email: dto.email },
    //   );
    // }

    // Sync user profile from manager data
    // try {
    //   await this.userProfileService.syncFromManager(storyId, jwtUser.story_id);
    //   this.logger.log(`User profile synced for manager: ${storyId}`);
    // } catch (error) {
    //   this.logger.error(`Failed to sync user profile for manager ${storyId}: ${error.message}`);
    //   // Continue execution
    // }

    // Save changes in transaction to keep all tables in sync
    await this.dataSource.transaction(async (entityManager) => {
      // Update manager table
      await entityManager.save(Manager, manager);

      // SYNC EMAIL TO USER TABLE (if email changed)
      if (dto.email !== undefined) {
        await entityManager.update(
          User,
          { Story_id: storyId, Comp_Story_id: jwtUser.story_id },
          { email: dto.email },
        );
      }

      // SYNC TO USER PROFILE (if name, email, or phone changed)
      if (
        dto.email !== undefined ||
        dto.firstName !== undefined ||
        dto.lastName !== undefined ||
        dto.phone !== undefined
      ) {
        const updateData: any = {};

        if (dto.email !== undefined) {
          updateData.email = dto.email;
        }
        if (dto.firstName !== undefined || dto.lastName !== undefined) {
          updateData.name = `${dto.firstName ?? manager.first_name} ${dto.lastName ?? manager.last_name}`;
        }
        if (dto.phone !== undefined) {
          updateData.phone = dto.phone;
        }

        await entityManager.update(
          UserProfile,
          { Story_id: storyId, Comp_Story_id: jwtUser.story_id },
          updateData,
        );
      }
    });

    this.logger.log(`Manager updated successfully: ${storyId}`);

    return {
      message: 'Manager updated successfully',
      updated: manager,
    };
  }

  // -------------------------------------------------------------
  // DELETE MANAGER
  // -------------------------------------------------------------
  async removeByStoryId(storyId: string, jwtUser: JwtUser) {
  this.checkSuperAdmin(jwtUser);
  const manager = await this.findOne(storyId, jwtUser);

  // Soft delete user login
  const user = await this.userRepo.findOne({ where: { Story_id: manager.Story_id } });
  if (user) {
    await this.userRepo.softRemove(user);
  }

  // Soft delete user profile
  try {
    await this.userProfileService.softDeleteUserProfile(storyId);
  } catch (error) {
    this.logger.error(`Failed to soft delete profile: ${error.message}`);
  }

  // Soft delete manager
  await this.managerRepo.softRemove(manager);

  return { message: 'Manager deleted successfully' };
}

  // -------------------------------------------------------------
  // ACTIVATE/DEACTIVATE MANAGER
  // -------------------------------------------------------------
  async companyActivateDeactivate(story_id: string, jwtUser: JwtUser) {
    this.checkSuperAdmin(jwtUser);

    const user = await this.userRepo.findOne({ where: { Story_id: story_id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Toggle isActive (true → false, false → true)
    const newStatus = !user.isActive;

    await this.userRepo.update({ Story_id: story_id }, { isActive: newStatus });

    return {
      message: `User ${newStatus ? 'activated' : 'deactivated'} successfully`,
      status: newStatus,
    };
  }
}
