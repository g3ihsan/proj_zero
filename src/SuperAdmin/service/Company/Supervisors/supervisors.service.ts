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
import { CreateSupervisorsDto } from '../../../dto/login-user/CreateSupervisorsDto.dto';
import { UpdateSupervisorsDto } from '../../../dto/login-user/UpdateSupervisorsDto.dto';
import * as bcrypt from 'bcrypt';
import { User } from '../../user-login.service';
import { Supervisor } from '../../../entity/supervisor.entity';
import { MailgunService } from 'src/mailgun/mailgun.service';
import { UserProfileService } from '../../UserProfile/user-profile.service';
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';

interface JwtUser {
  story_id: string;
  role: number;
}

@Injectable()
export class SupervisorsService {
  private readonly logger = new Logger(SupervisorsService.name);

  constructor(
    @InjectRepository(Supervisor)
    private readonly supervisorRepo: Repository<Supervisor>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    private readonly mailgunService: MailgunService,

    private readonly userProfileService: UserProfileService,

    private readonly dataSource: DataSource
  ) {}

  // -------------------------------------------------------------
  // PRIVATE HELPERS
  // -------------------------------------------------------------
  
  private checkCompanyAdmin(jwtUser: JwtUser) {
    if (!jwtUser || jwtUser.role !== 2) {
      throw new ForbiddenException('Only Company Admin can manage supervisors');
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
    if (!lastCode) return 'SUP-001';
    const num = parseInt(lastCode.replace('SUP-', ''), 10) + 1;
    return `SUP-${String(num).padStart(3, '0')}`;
  }

  // -------------------------------------------------------------
  // CREATE SUPERVISOR
  // -------------------------------------------------------------
async create(dto: CreateSupervisorsDto, jwtUser: JwtUser) {
  this.checkCompanyAdmin(jwtUser);
  const storyId = jwtUser.story_id;

  try {
    const deletedSupervisor = await this.supervisorRepo
      .createQueryBuilder('s')
      .withDeleted()
      .where('s.email = :email', { email: dto.email })
      .andWhere('s.deleted_at IS NOT NULL')
      .getOne();

    if (deletedSupervisor) {
      const rawPassword = this.generateStrongPassword();
      const hashed = await bcrypt.hash(rawPassword, 10);

      await this.dataSource.transaction(async (entityManager) => {
        // Restore supervisor row with updated data
        await entityManager
          .createQueryBuilder()
          .update(Supervisor)
          .set({
            first_name: dto.firstName,
            last_name: dto.lastName,
            phone: dto.phone || undefined,
            deleted_at: null,
          })
          .where('id = :id', { id: deletedSupervisor.id })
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
          .where('Story_id = :storyId', { storyId: deletedSupervisor.Story_id })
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
          .where('Story_id = :storyId', { storyId: deletedSupervisor.Story_id })
          .execute();
      });

      // Send welcome back email
      const forgotPasswordUrl = 'http://localhost:5173/forgot-password';
      const emailHtml = `
        <h2>Welcome Back</h2>
        <p>Hello ${dto.firstName},</p>
        <p>Your <strong>Supervisor account</strong> has been restored.</p>
        <p>
          <a href="${forgotPasswordUrl}">Set Your Password</a>
        </p>
        <small>If you did not expect this email, contact admin.</small>
      `;

      try {
        this.mailgunService.sendEmail(
          dto.email,
          'Your Supervisor Account Has Been Restored',
          emailHtml,
        );
      } catch (err) {
        this.logger.error(`Failed to send restore email: ${err.message}`);
      }

      return {
        message: 'Supervisor restored successfully',
        supervisorCode: deletedSupervisor.Story_id,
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

    const lastSupervisor = await this.supervisorRepo
      .createQueryBuilder('s')
      .withDeleted()
      .where('s.comp_story_id = :storyId', { storyId })
      .orderBy('s.id', 'DESC')
      .getOne();

    const nextCode = this.generateNextCode(lastSupervisor?.Story_id);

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
          role: 4,
          Comp_Story_id: storyId,
        })
        .orUpdate(['email', 'password', 'role'], ['Story_id', 'Comp_Story_id'])
        .execute();

      /* ---------------- SUPERVISOR TABLE ---------------- */
      await entityManager
        .createQueryBuilder()
        .insert()
        .into(Supervisor)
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
          role: 4,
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
      <p>Your <strong>Supervisor account</strong> has been successfully created.</p>
      <p>
        <a href="${forgotPasswordUrl}">Set Your Password</a>
      </p>
      <small>If you did not expect this email, contact admin.</small>
    `;

    try {
      this.mailgunService.sendEmail(
        dto.email,
        'Your Supervisor Account Has Been Created',
        emailHtml,
      );
    } catch (err) {
      this.logger.error(`Failed to send email: ${err.message}`);
    }

    return {
      message: 'Supervisor created successfully',
      supervisorCode: nextCode,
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

    console.error('Error creating supervisor:', error);
    throw new BadRequestException('Failed to create supervisor. Please try again.');
  }
}


  // -------------------------------------------------------------
  // GET ALL SUPERVISORS
  // -------------------------------------------------------------
  async findAll(jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    return this.supervisorRepo.find({
      where: { comp_story_id: jwtUser.story_id },
      order: { id: 'ASC' },
    });
  }

  // -------------------------------------------------------------
  // GET SINGLE SUPERVISOR
  // -------------------------------------------------------------
  async findOne(storyId: string, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const supervisor = await this.supervisorRepo.findOne({
      where: {
        Story_id: storyId,
        comp_story_id: jwtUser.story_id,
      },
    });

    if (!supervisor) {
      throw new NotFoundException('Supervisor not found');
    }

    return supervisor;
  }

  // -------------------------------------------------------------
  // UPDATE SUPERVISOR
  // -------------------------------------------------------------
  async updateByStoryId(
    storyId: string,
    dto: UpdateSupervisorsDto,
    jwtUser: JwtUser,
  ) {
    this.checkCompanyAdmin(jwtUser);

    const supervisor = await this.findOne(storyId, jwtUser);

     if (dto.email !== undefined && dto.email !== supervisor.email) {
    const existingUser = await this.userRepo.findOne({
      where: { email: dto.email },
    });

    if (existingUser) {
      if (existingUser.Story_id !== storyId) {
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
      supervisor.first_name = dto.firstName;
    }
    if (dto.lastName !== undefined) {
      supervisor.last_name = dto.lastName;
    }
    if (dto.email !== undefined) {
      supervisor.email = dto.email;
    }
    if (dto.phone !== undefined) {
      supervisor.phone = dto.phone;
    }

     await this.dataSource.transaction(async (entityManager) => {
    await entityManager.save(Supervisor, supervisor);

    // SYNC EMAIL TO USER TABLE (if email changed)
    if (dto.email !== undefined) {
      await entityManager.update(
        User,
        { Story_id: storyId, Comp_Story_id: jwtUser.story_id },
        { email: dto.email },
      );
    }

    // SYNC TO USER PROFILE (if name, email, or phone changed)
    if (dto.email !== undefined || dto.firstName !== undefined || 
        dto.lastName !== undefined || dto.phone !== undefined) {
      
      const updateData: any = {};
      
      if (dto.email !== undefined) {
        updateData.email = dto.email;
      }
      if (dto.firstName !== undefined || dto.lastName !== undefined) {
        updateData.name = `${dto.firstName ?? supervisor.first_name} ${dto.lastName ?? supervisor.last_name}`;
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

  this.logger.log(`Supervisor updated successfully: ${storyId}`);

    return {
      message: 'Supervisor updated successfully',
      updated: supervisor,
    };
  }

  // -------------------------------------------------------------
  // DELETE SUPERVISOR
  // -------------------------------------------------------------
  async removeByStoryId(storyId: string, jwtUser: JwtUser) {
  this.checkCompanyAdmin(jwtUser);
  const supervisor = await this.findOne(storyId, jwtUser);

  // Soft delete user login
  const user = await this.userRepo.findOne({
    where: { Story_id: supervisor.Story_id },
  });
  if (user) {
    await this.userRepo.softRemove(user);
  }

  // Soft delete user profile
  try {
    await this.userProfileService.softDeleteUserProfile(storyId);
    this.logger.log(`User profile soft deleted for supervisor: ${storyId}`);
  } catch (error) {
    this.logger.error(
      `Failed to soft delete user profile for supervisor ${storyId}: ${error.message}`,
    );
  }

  // Soft delete supervisor
  await this.supervisorRepo.softRemove(supervisor);

  return { message: 'Supervisor deleted successfully' };
}


  // -------------------------------------------------------------
  // ACTIVATE/DEACTIVATE SUPERVISOR
  // -------------------------------------------------------------
  async companyActivateDeactivate(story_id: string, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);
    
    const user = await this.userRepo.findOne({ where: { Story_id: story_id } });

    if (!user) {
      throw new NotFoundException('Supervisor user not found');
    }

    const newStatus = !user.isActive;

    await this.userRepo.update({ Story_id: story_id }, { isActive: newStatus });

    return {
      message: `Supervisor ${newStatus ? 'activated' : 'deactivated'} successfully`,
      status: newStatus,
    };
  }
}