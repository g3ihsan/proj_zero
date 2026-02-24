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
import { UserProfile } from 'src/SuperAdmin/entity/user-profile.entity';

interface JwtUser {
  story_id: string;
  comp_id: number | null;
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

  // CREATE SUPERVISOR
  async create(dto: CreateSupervisorsDto, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);
    const compId = jwtUser.comp_id as number;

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

        await this.dataSource.transaction(async (em) => {
          // Restore supervisor row
          await em.createQueryBuilder()
            .update(Supervisor)
            .set({
              first_name: dto.firstName,
              last_name: dto.lastName,
              phone: dto.phone || null,
              status: true,
              deleted_at: null,
            })
            .where('id = :id', { id: deletedSupervisor.id })
            .execute();

          // Restore user
          await em.createQueryBuilder()
            .update(User)
            .set({ password: hashed, status: true, deleted_at: null })
            .where('id = :userId', { userId: deletedSupervisor.user_id })
            .execute();

          // Restore user profile
          await em.createQueryBuilder()
            .update(UserProfile)
            .set({
              name: `${dto.firstName} ${dto.lastName}`,
              phone: dto.phone || null,
              deleted_at: null,
            })
            .where('user_id = :userId', { userId: deletedSupervisor.user_id })
            .execute();
        });

        try {
          this.mailgunService.sendEmail(
            dto.email,
            'Your Supervisor Account Has Been Restored',
            `<h2>Welcome Back</h2><p>Hello ${dto.firstName},</p>
             <p>Your <strong>Supervisor account</strong> has been restored.</p>
             <p><a href="http://localhost:5173/forgot-password">Set Your Password</a></p>`,
          );
        } catch (err) {
          this.logger.error(`Failed to send restore email: ${err.message}`);
        }

        return {
          message: 'Supervisor restored successfully',
          supervisorId: deletedSupervisor.id,
          supervisorCode: deletedSupervisor.story_id,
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

      // Generate next story_id code scoped to this company
      const lastSupervisor = await this.supervisorRepo
        .createQueryBuilder('s')
        .withDeleted()
        .where('s.comp_id = :compId', { compId })
        .orderBy('s.id', 'DESC')
        .getOne();

      const nextCode = this.generateNextCode(lastSupervisor?.story_id);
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
            role: 4,
            comp_id: compId,
            status: true,
          }),
        );

        /* --- SUPERVISOR --- */
        await em.save(
          Supervisor,
          em.create(Supervisor, {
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
          'Your Supervisor Account Has Been Created',
          `<h2>Welcome to the System</h2><p>Hello ${dto.firstName},</p>
           <p>Your <strong>Supervisor account</strong> has been successfully created.</p>
           <p><a href="http://localhost:5173/forgot-password">Set Your Password</a></p>`,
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
      this.logger.error('Error creating supervisor:', error);
      throw new BadRequestException('Failed to create supervisor. Please try again.');
    }
  }

  // GET ALL SUPERVISORS
  async findAll(jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);
    return this.supervisorRepo.find({
      where: { comp_id: jwtUser.comp_id as number },
      order: { id: 'ASC' },
    });
  }

  // GET SINGLE SUPERVISOR by primary key id
  async findOne(id: number, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const supervisor = await this.supervisorRepo.findOne({
      where: { id, comp_id: jwtUser.comp_id as number },
    });

    if (!supervisor) {
      throw new NotFoundException('Supervisor not found');
    }

    return supervisor;
  }

  // UPDATE SUPERVISOR by primary key id
  async updateById(id: number, dto: UpdateSupervisorsDto, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const supervisor = await this.findOne(id, jwtUser);

    if (dto.email !== undefined && dto.email !== supervisor.email) {
      const existingUser = await this.userRepo.findOne({ where: { email: dto.email } });
      if (existingUser) {
        if (existingUser.comp_id === jwtUser.comp_id) {
          throw new ConflictException(`Email '${dto.email}' is already in use by another user in your company.`);
        } else {
          throw new ConflictException(`Email '${dto.email}' is already registered in the system. Please use a different email address.`);
        }
      }
    }

    if (dto.firstName !== undefined) supervisor.first_name = dto.firstName;
    if (dto.lastName !== undefined) supervisor.last_name = dto.lastName;
    if (dto.email !== undefined) supervisor.email = dto.email;
    if (dto.phone !== undefined) supervisor.phone = dto.phone;

    await this.dataSource.transaction(async (em) => {
      await em.save(Supervisor, supervisor);

      // Update user email if changed
      if (dto.email !== undefined) {
        await em.update(User, { id: supervisor.user_id }, { email: dto.email });
      }

      // Sync user profile
      if (dto.email !== undefined || dto.firstName !== undefined || dto.lastName !== undefined || dto.phone !== undefined) {
        const updateData: Partial<UserProfile> = {};
        if (dto.email !== undefined) updateData.email = dto.email;
        if (dto.firstName !== undefined || dto.lastName !== undefined) {
          updateData.name = `${dto.firstName ?? supervisor.first_name} ${dto.lastName ?? supervisor.last_name}`;
        }
        if (dto.phone !== undefined) updateData.phone = dto.phone;
        await em.update(UserProfile, { user_id: supervisor.user_id }, updateData);
      }
    });

    this.logger.log(`Supervisor id=${id} updated successfully`);
    return { message: 'Supervisor updated successfully', updated: supervisor };
  }

  // DELETE SUPERVISOR by primary key id (soft delete)
  async removeById(id: number, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);
    const supervisor = await this.findOne(id, jwtUser);
    const now = new Date();

    await this.dataSource.transaction(async (em) => {
      // Soft-delete supervisor
      await em.update(Supervisor, { id: supervisor.id }, { deleted_at: now, status: false });

      // Soft-delete user
      await em.update(User, { id: supervisor.user_id }, { deleted_at: now, status: false });

      // Soft-delete user profile (DB cascade only fires on hard delete)
      await em.update(UserProfile, { user_id: supervisor.user_id }, { deleted_at: now });
    });

    this.logger.log(`Supervisor id=${id} soft-deleted`);
    return { message: 'Supervisor deleted successfully' };
  }

  // ACTIVATE / DEACTIVATE SUPERVISOR by primary key id
  async companyActivateDeactivate(id: number, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const supervisor = await this.findOne(id, jwtUser);
    const newStatus = !supervisor.status;

    await this.dataSource.transaction(async (em) => {
      await em.update(Supervisor, { id: supervisor.id }, { status: newStatus });
      await em.update(User, { id: supervisor.user_id }, { status: newStatus });
    });

    return {
      message: `Supervisor ${newStatus ? 'activated' : 'deactivated'} successfully`,
      status: newStatus,
    };
  }
}