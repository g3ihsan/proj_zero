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
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';

interface JwtUser {
  story_id: string;
  comp_id: number | null;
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

    @InjectRepository(UserProfile)
    private readonly userProfileRepo: Repository<UserProfile>,

    private readonly mailgunService: MailgunService,
    private readonly dataSource: DataSource,
  ) {}

  // -------------------------------------------------------------
  // PRIVATE HELPERS
  // -------------------------------------------------------------

  private checkCompanyAdmin(jwtUser: JwtUser) {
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

  // CREATE MANAGER
  async create(dto: CreateManagerDto, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);
    const compId = jwtUser.comp_id as number;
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

        await this.dataSource.transaction(async (em) => {
          // Restore manager row
          await em.createQueryBuilder()
            .update(Manager)
            .set({
              first_name: dto.firstName,
              last_name: dto.lastName,
              phone: dto.phone || null,
              status: true,
              deleted_at: null,
            })
            .where('id = :id', { id: deletedManager.id })
            .execute();

          // Restore user
          await em.createQueryBuilder()
            .update(User)
            .set({ password: hashed, status: true, deleted_at: null })
            .where('id = :userId', { userId: deletedManager.user_id })
            .execute();

          // Restore user profile
          await em.createQueryBuilder()
            .update(UserProfile)
            .set({
              name: `${dto.firstName} ${dto.lastName}`,
              phone: dto.phone || null,
              deleted_at: null,
            })
            .where('user_id = :userId', { userId: deletedManager.user_id })
            .execute();
        });

        try {
          this.mailgunService.sendEmail(
            dto.email,
            'Your Manager Account Has Been Restored',
            `<h2>Welcome Back</h2><p>Hello ${dto.firstName},</p>
             <p>Your <strong>Manager account</strong> has been restored.</p>
             <p><a href="http://localhost:5173/forgot-password">Set Your Password</a></p>`,
          );
        } catch (err) {
          this.logger.error(`Failed to send restore email: ${err.message}`);
        }

        return {
          message: 'Manager restored successfully',
          managerId: deletedManager.id,
          managerCode: deletedManager.story_id,
          originalPassword: rawPassword,
        };
      }

      const globalEmailCheck = await this.userRepo
        .createQueryBuilder('u')
        .where('u.email = :email AND u.deleted_at IS NULL', { email: dto.email })
        .getOne();

      if (globalEmailCheck) {
        if (globalEmailCheck.comp_id === compId) {
          throw new ConflictException(`Email '${dto.email}' is already in use in your company.`);
        } else {
          throw new ConflictException(
            `Email '${dto.email}' is already registered in the system. Please use a different email address.`,
          );
        }
      }

      const lastManager = await this.managerRepo
        .createQueryBuilder('m')
        .withDeleted()
        .where('m.comp_id = :compId', { compId })
        .orderBy('m.id', 'DESC')
        .getOne();

      const nextCode = this.generateNextCode(lastManager?.story_id);
      const rawPassword = this.generateStrongPassword();
      const hashed = await bcrypt.hash(rawPassword, 10);

      await this.dataSource.transaction(async (em) => {
        /* --- USER --- */
        const savedUser = await em.save(
          User,
          em.create(User, {
            email: dto.email,
            story_id: nextCode,
            password: hashed,
            role: 3,
            comp_id: compId,
            status: true,
          }),
        );

        /* --- MANAGER --- */
        await em.save(
          Manager,
          em.create(Manager, {
            story_id: nextCode,
            user_id: savedUser.id,
            comp_id: compId,
            first_name: dto.firstName,
            last_name: dto.lastName,
            email: dto.email,
            phone: dto.phone || null,
            status: true,
          }),
        );

        /* --- USER PROFILE --- */
        await em.save(
          UserProfile,
          em.create(UserProfile, {
            user_id: savedUser.id,
            comp_id: compId,
            name: `${dto.firstName} ${dto.lastName}`,
            email: dto.email,
            phone: dto.phone || null,
          }),
        );
      });

      try {
        this.mailgunService.sendEmail(
          dto.email,
          'Your Manager Account Has Been Created',
          `<h2>Welcome to the System</h2><p>Hello ${dto.firstName},</p>
           <p>Your <strong>Manager account</strong> has been successfully created.</p>
           <p><a href="http://localhost:5173/forgot-password">Set Your Password</a></p>`,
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
      this.logger.error('Error creating manager:', error);
      throw new BadRequestException('Failed to create manager. Please try again.');
    }
  }

  // GET ALL MANAGERS
  async findAll(jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);
    return this.managerRepo.find({
      where: { comp_id: jwtUser.comp_id as number },
      order: { id: 'ASC' },
    });
  }

  // GET SINGLE MANAGER by primary key id
  async findOne(id: number, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const manager = await this.managerRepo.findOne({
      where: { id, comp_id: jwtUser.comp_id as number },
    });

    if (!manager) {
      throw new NotFoundException('Manager not found');
    }

    return manager;
  }

  // UPDATE MANAGER by primary key id
  async updateById(id: number, dto: UpdateManagerDto, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const manager = await this.findOne(id, jwtUser);

    if (dto.email !== undefined && dto.email !== manager.email) {
      const existingUser = await this.userRepo.findOne({ where: { email: dto.email } });
      if (existingUser) {
        if (existingUser.comp_id === jwtUser.comp_id) {
          throw new ConflictException(`Email '${dto.email}' is already in use by another user in your company.`);
        } else {
          throw new ConflictException(`Email '${dto.email}' is already registered in the system. Please use a different email address.`);
        }
      }
    }

    if (dto.firstName !== undefined) manager.first_name = dto.firstName;
    if (dto.lastName !== undefined) manager.last_name = dto.lastName;
    if (dto.email !== undefined) manager.email = dto.email;
    if (dto.phone !== undefined) manager.phone = dto.phone;

    await this.dataSource.transaction(async (em) => {
      await em.save(Manager, manager);

      // Update user email if changed
      if (dto.email !== undefined) {
        await em.update(User, { id: manager.user_id }, { email: dto.email });
      }

      // Sync user profile
      if (dto.email !== undefined || dto.firstName !== undefined || dto.lastName !== undefined || dto.phone !== undefined) {
        const updateData: Partial<UserProfile> = {};
        if (dto.email !== undefined) updateData.email = dto.email;
        if (dto.firstName !== undefined || dto.lastName !== undefined) {
          updateData.name = `${dto.firstName ?? manager.first_name} ${dto.lastName ?? manager.last_name}`;
        }
        if (dto.phone !== undefined) updateData.phone = dto.phone;
        await em.update(UserProfile, { user_id: manager.user_id }, updateData);
      }
    });

    this.logger.log(`Manager id=${id} updated successfully`);
    return { message: 'Manager updated successfully', updated: manager };
  }

  // DELETE MANAGER by primary key id (soft delete)
  async removeById(id: number, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);
    const manager = await this.findOne(id, jwtUser);
    const now = new Date();

    await this.dataSource.transaction(async (em) => {
      // Soft-delete manager
      await em.update(Manager, { id: manager.id }, { deleted_at: now, status: false });

      // Soft-delete user
      await em.update(User, { id: manager.user_id }, { deleted_at: now, status: false });

      // Soft-delete user profile (DB cascade only fires on hard delete)
      await em.update(UserProfile, { user_id: manager.user_id }, { deleted_at: now });
    });

    this.logger.log(`Manager id=${id} soft-deleted`);
    return { message: 'Manager deleted successfully' };
  }

  // ACTIVATE / DEACTIVATE MANAGER by primary key id
  async companyActivateDeactivate(id: number, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const manager = await this.findOne(id, jwtUser);
    const newStatus = !manager.status;

    await this.dataSource.transaction(async (em) => {
      await em.update(Manager, { id: manager.id }, { status: newStatus });
      await em.update(User, { id: manager.user_id }, { status: newStatus });
    });

    return {
      message: `Manager ${newStatus ? 'activated' : 'deactivated'} successfully`,
      status: newStatus,
    };
  }
}