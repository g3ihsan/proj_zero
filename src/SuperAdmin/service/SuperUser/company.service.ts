import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Not, Repository } from 'typeorm';
import { Company } from '../../entity/company.entity';
import { CreateCompanyDto } from '../../dto/login-user/create-company.dto';
import { User } from '../../entity/user.entity';
import { UserProfile } from '../../entity/user-profile.entity';
import { Manager } from '../../entity/manager.entity';
import { Supervisor } from '../../entity/supervisor.entity';
import { InventoryItem } from '../../entity/inventory-item.entity';
import { InventoryCategory } from '../../entity/inventory-category.entity';
import { InventoryLog } from '../../entity/inventory-log.entity';
import * as bcrypt from 'bcrypt';
import { PasswordResetDto } from 'src/SuperAdmin/dto/login-user/passwordreset.dto';

@Injectable()
export class CompanyService {
  private readonly logger = new Logger(CompanyService.name);

  constructor(
    @InjectRepository(Company)
    private readonly companyRepo: Repository<Company>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    @InjectRepository(UserProfile)
    private readonly userProfileRepo: Repository<UserProfile>,

    @InjectRepository(Manager)
    private readonly managerRepo: Repository<Manager>,

    @InjectRepository(Supervisor)
    private readonly supervisorRepo: Repository<Supervisor>,

    @InjectRepository(InventoryItem)
    private readonly inventoryItemRepo: Repository<InventoryItem>,

    @InjectRepository(InventoryCategory)
    private readonly inventoryCategoryRepo: Repository<InventoryCategory>,

    @InjectRepository(InventoryLog)
    private readonly inventoryLogRepo: Repository<InventoryLog>,

    private readonly dataSource: DataSource,
  ) {}

  // PRIVATE HELPERS
  private checkSuperAdmin(jwtUser: any) {
    if (jwtUser.role !== 1) {
      throw new ForbiddenException('Only SuperAdmin can perform this action');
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

  private async findActiveById(id: number): Promise<Company> {
    const company = await this.companyRepo.findOne({
      where: { id, deleted_at: IsNull() },
    });
    if (!company) {
      throw new NotFoundException(`Company with id ${id} not found`);
    }
    return company;
  }

  // CREATE COMPANY + USER
  async create(dto: CreateCompanyDto, jwtUser: any) {
    this.checkSuperAdmin(jwtUser);

    try {
      const deletedCompany = await this.companyRepo
        .createQueryBuilder('c')
        .withDeleted()
        .where('c.contact_email = :email', { email: dto.contact_email })
        .andWhere('c.deleted_at IS NOT NULL')
        .getOne();

      if (deletedCompany) {
        const rawPassword = this.generateStrongPassword();
        const hashed = await bcrypt.hash(rawPassword, 10);

        await this.dataSource.transaction(async (em) => {
          await em.createQueryBuilder()
            .update(Company)
            .set({
              company_name: dto.company_name,
              contact_first_name: dto.contact_first_name,
              contact_last_name: dto.contact_last_name,
              contact_phone: dto.contact_phone,
              status: true,
              deleted_at: null,
            })
            .where('id = :id', { id: deletedCompany.id })
            .execute();

          await em.createQueryBuilder()
            .update(User)
            .set({ password: hashed, status: true, deleted_at: null })
            .where('story_id = :storyId AND role = :role', {
              storyId: deletedCompany.story_id,
              role: 2,
            })
            .execute();

          const adminUser = await em.findOne(User, {
            where: { story_id: deletedCompany.story_id, role: 2 },
            withDeleted: true,
          });
          if (adminUser) {
            await em.createQueryBuilder()
              .update(UserProfile)
              .set({
                name: `${dto.contact_first_name} ${dto.contact_last_name}`,
                phone: dto.contact_phone,
                deleted_at: null,
              })
              .where('user_id = :userId', { userId: adminUser.id })
              .execute();
          }
        });

        this.logger.log(`Company id=${deletedCompany.id} (${deletedCompany.story_id}) restored`);

        return {
          message: 'Company restored successfully with updated details',
          id: deletedCompany.id,
          story_id: deletedCompany.story_id,
          email: dto.contact_email,
          originalPassword: rawPassword,
        };
      }

      const activeCompany = await this.companyRepo.findOne({
        where: { contact_email: dto.contact_email },
      });
      if (activeCompany) {
        throw new ConflictException(
          `A company with email '${dto.contact_email}' already exists`,
        );
      }

      const activeUser = await this.userRepo.findOne({
        where: { email: dto.contact_email, deleted_at: IsNull() },
      });
      if (activeUser) {
        throw new ConflictException(
          `A user account with email '${dto.contact_email}' is already in use`,
        );
      }

      const lastRecord = (
        await this.companyRepo.find({
          order: { id: 'DESC' },
          take: 1,
          withDeleted: true,
        })
      )[0];

      let prefix = 'COMP';
      let nextNumber = 1;
      if (lastRecord?.story_id) {
        const parts = lastRecord.story_id.split('-');
        prefix = parts[0];
        const lastNum = parseInt(parts[1], 10);
        if (!isNaN(lastNum)) nextNumber = lastNum + 1;
      }
      const newStoryId = `${prefix}-${String(nextNumber).padStart(3, '0')}`;

      const rawPassword = this.generateStrongPassword();
      const hashed = await bcrypt.hash(rawPassword, 10);
      let savedCompany!: Company;

      await this.dataSource.transaction(async (em) => {
        const company = em.create(Company, {
          ...dto,
          story_id: newStoryId,
          status: true,
        });
        savedCompany = await em.save(Company, company);

        const savedUser = await em.save(
          User,
          em.create(User, {
            email: dto.contact_email,
            story_id: newStoryId,
            password: hashed,
            role: 2,
            status: true,
            comp_id: savedCompany.id,
          }),
        );

        await em.save(
          UserProfile,
          em.create(UserProfile, {
            user_id: savedUser.id,
            comp_id: savedCompany.id,
            name: `${dto.contact_first_name} ${dto.contact_last_name}`,
            email: dto.contact_email,
            phone: dto.contact_phone,
          }),
        );
      });

      this.logger.log(`Company ${newStoryId} (id=${savedCompany.id}) created`);

      return {
        message: 'Company & User created successfully',
        id: savedCompany.id,
        story_id: newStoryId,
        email: dto.contact_email,
        originalPassword: rawPassword,
      };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      if (error.code === 'ER_DUP_ENTRY' || error.code === '23505') {
        throw new ConflictException(`Email '${dto.contact_email}' is already in use`);
      }
      this.logger.error(`Failed to create company: ${error.message}`, error.stack);
      throw new BadRequestException('Failed to create company. Please try again.');
    }
  }

  // GET ALL ACTIVE COMPANIES
  async getAllCompanies(jwtUser: any) {
    this.checkSuperAdmin(jwtUser);
    return this.companyRepo.find({
      where: { deleted_at: IsNull() },
      order: { id: 'ASC' },
    });
  }

  // GET ALL SOFT-DELETED COMPANIES
  async getDeletedCompanies(jwtUser: any) {
    this.checkSuperAdmin(jwtUser);
    return this.companyRepo.find({
      where: { deleted_at: Not(IsNull()) },
      withDeleted: true,
      order: { deleted_at: 'DESC' },
    });
  }

  // GET SINGLE COMPANY BY ID
  async getCompanyById(id: number, jwtUser: any) {
    this.checkSuperAdmin(jwtUser);

    const company = await this.findActiveById(id);

    const user = await this.userRepo.findOne({
      where: { story_id: company.story_id, role: 2, deleted_at: IsNull() },
    });

    return {
      message: 'Company retrieved successfully',
      company,
      user,
    };
  }

  // UPDATE COMPANY BY ID
  async updateCompany(id: number, updateDto: Partial<CreateCompanyDto>, jwtUser: any) {
    this.checkSuperAdmin(jwtUser);

    const company = await this.findActiveById(id);

    if (updateDto.contact_email && updateDto.contact_email !== company.contact_email) {
      const emailTaken = await this.companyRepo.findOne({
        where: { contact_email: updateDto.contact_email },
        withDeleted: true,
      });
      if (emailTaken) {
        throw new ConflictException(`Email '${updateDto.contact_email}' is already in use`);
      }
      const userEmailTaken = await this.userRepo.findOne({
        where: { email: updateDto.contact_email },
        withDeleted: true,
      });
      if (userEmailTaken) {
        throw new ConflictException(
          `Email '${updateDto.contact_email}' is already in use by another account`,
        );
      }
    }

    Object.assign(company, updateDto);
    const updatedCompany = await this.companyRepo.save(company);

    try {
      const adminUser = await this.userRepo.findOne({
        where: { story_id: company.story_id, role: 2, deleted_at: IsNull() },
      });
      if (adminUser) {
        await this.userProfileRepo.update(
          { user_id: adminUser.id },
          {
            name: `${updatedCompany.contact_first_name} ${updatedCompany.contact_last_name}`,
            email: updatedCompany.contact_email,
            phone: updatedCompany.contact_phone,
          },
        );
      }
    } catch (error) {
      this.logger.error(`Failed to sync user profile for company id=${id}: ${error.message}`);
    }

    return {
      message: 'Company updated successfully',
      company: updatedCompany,
    };
  }

  // SOFT DELETE COMPANY BY ID
  async deleteCompany(id: number, jwtUser: any) {
    this.checkSuperAdmin(jwtUser);

    const company = await this.findActiveById(id);
    const now = new Date();

    await this.dataSource.transaction(async (em) => {
      // 1. Soft-delete the company
      await em.update(Company, { id }, { deleted_at: now, status: false });

      // 2. Find all users belonging to this company (admin + managers + supervisors)
      const companyUsers = await em.find(User, {
        where: { comp_id: id },
        select: ['id'],
      });
      const userIds = companyUsers.map((u) => u.id);

      if (userIds.length > 0) {
        // 3. Soft-delete all users
        await em.createQueryBuilder()
          .update(User)
          .set({ deleted_at: now, status: false })
          .where('comp_id = :compId AND deleted_at IS NULL', { compId: id })
          .execute();

        // 4. Soft-delete all user profiles (DB cascade only fires on hard delete)
        await em.createQueryBuilder()
          .update(UserProfile)
          .set({ deleted_at: now })
          .where('comp_id = :compId AND deleted_at IS NULL', { compId: id })
          .execute();
      }

      // 5. Soft-delete all managers under this company
      await em.createQueryBuilder()
        .update(Manager)
        .set({ deleted_at: now, status: false })
        .where('comp_id = :compId AND deleted_at IS NULL', { compId: id })
        .execute();

      // 6. Soft-delete all supervisors under this company
      await em.createQueryBuilder()
        .update(Supervisor)
        .set({ deleted_at: now, status: false })
        .where('comp_id = :compId AND deleted_at IS NULL', { compId: id })
        .execute();

      // 7. Soft-delete all inventory logs under this company
      await em.createQueryBuilder()
        .update(InventoryLog)
        .set({ deleted_at: now })
        .where('comp_id = :compId AND deleted_at IS NULL', { compId: id })
        .execute();

      // 8. Soft-delete all inventory items under this company
      await em.createQueryBuilder()
        .update(InventoryItem)
        .set({ deleted_at: now, status: false })
        .where('comp_id = :compId AND deleted_at IS NULL', { compId: id })
        .execute();

      // 9. Soft-delete all inventory categories under this company
      await em.createQueryBuilder()
        .update(InventoryCategory)
        .set({ deleted_at: now, status: false })
        .where('comp_id = :compId AND deleted_at IS NULL', { compId: id })
        .execute();
    });

    this.logger.log(`Company id=${id} (${company.story_id}) soft-deleted with all associated records`);

    return { message: 'Company deleted successfully' };
  }

  // PASSWORD RESET BY COMPANY ID
  async companyPasswordReset(id: number, dto: PasswordResetDto, jwtUser: any) {
    this.checkSuperAdmin(jwtUser);

    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Password and confirm password do not match');
    }

    const company = await this.findActiveById(id);

    const user = await this.userRepo.findOne({
      where: { story_id: company.story_id, role: 2, deleted_at: IsNull() },
    });
    if (!user) {
      throw new NotFoundException('Company admin user not found');
    }

    const hashed = await bcrypt.hash(dto.password, 10);
    await this.userRepo.update(
      { story_id: company.story_id, role: 2 },
      { password: hashed },
    );

    return { message: 'Password updated successfully' };
  }

  // ACTIVATE / DEACTIVATE BY COMPANY ID
  async companyActivateDeactivate(id: number, jwtUser: any) {
    this.checkSuperAdmin(jwtUser);

    const company = await this.findActiveById(id);

    const user = await this.userRepo.findOne({
      where: { story_id: company.story_id, role: 2, deleted_at: IsNull() },
    });
    if (!user) {
      throw new NotFoundException('Company admin user not found');
    }

    const newStatus = !user.status;
    await this.userRepo.update(
      { story_id: company.story_id, role: 2 },
      { status: newStatus },
    );

    return {
      message: `Company admin ${newStatus ? 'activated' : 'deactivated'} successfully`,
      status: newStatus,
    };
  }
}