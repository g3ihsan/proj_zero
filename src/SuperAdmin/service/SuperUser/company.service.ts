import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from '../../entity/company.entity';
import { CreateCompanyDto } from '../../dto/login-user/create-company.dto';
import { User } from '../../entity/user.entity';
import * as bcrypt from 'bcrypt';
import { PasswordResetDto } from 'src/SuperAdmin/dto/login-user/passwordreset.dto';

@Injectable()
export class CompanyService {
  constructor(
    @InjectRepository(Company)
    private readonly companyRepo: Repository<Company>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  // ===================================================
  // PASSWORD GENERATOR WITH RULES
  // ===================================================
  generateStrongPassword(): string {
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const all = upper + lower + numbers;

    let pwd = '';
    pwd += upper[Math.floor(Math.random() * upper.length)];
    pwd += lower[Math.floor(Math.random() * lower.length)];
    pwd += numbers[Math.floor(Math.random() * numbers.length)];

    // Fill remaining characters
    while (pwd.length < 8) {
      pwd += all[Math.floor(Math.random() * all.length)];
    }

    return pwd;
  }

  // ===================================================
  // CREATE COMPANY + USER
  // ===================================================
  async create(dto: CreateCompanyDto, jwtUser: any) {
    if (jwtUser.role !== 1) {
      throw new ForbiddenException(
        'Only SuperAdmin can reset company passwords',
      );
    }
    const lastRecord = (
      await this.companyRepo.find({
        order: { Story_id: 'DESC' },
        take: 1,
      })
    )[0];

    let prefix = 'COMP';
    let nextNumber = 1;

    if (lastRecord?.Story_id) {
      const parts = lastRecord.Story_id.split('-');
      prefix = parts[0];

      const lastNum = parseInt(parts[1], 10);
      if (!isNaN(lastNum)) {
        nextNumber = lastNum + 1;
      }
    }

    const newStoryId = `${prefix}-${String(nextNumber).padStart(3, '0')}`;

    const company = this.companyRepo.create({
      ...dto,
      Story_id: newStoryId,
    });

    const savedCompany = await this.companyRepo.save(company);

    // -----------------------------------------------
    // Generate strong password
    // -----------------------------------------------
    const rawPassword = this.generateStrongPassword();
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    const newUser = this.userRepo.create({
      email: dto.contactEmail,
      Story_id: newStoryId,
      password: hashedPassword,
      role: 2, // company role
    });

    await this.userRepo.save(newUser);

    return {
      message: 'Company & User created successfully',
      Story_id: newStoryId,
      email: dto.contactEmail,
      originalPassword: rawPassword,
      company: savedCompany,
    };
  }

  // ===================================================
  // VIEW ALL COMPANIES
  // ===================================================
  async getAllCompanies(jwtUser: any) {
    if (jwtUser.role !== 1) {
      throw new ForbiddenException(
        'Only SuperAdmin can reset company passwords',
      );
    }
    return await this.companyRepo.find({
      order: { Story_id: 'ASC' },
    });
  }

  // ===================================================
  // UPDATE COMPANY
  // ===================================================
  async updateCompany(
    storyId: string,
    updateDto: Partial<CreateCompanyDto>,
    jwtUser: any,
  ) {
    if (jwtUser.role !== 1) {
      throw new ForbiddenException(
        'Only SuperAdmin can reset company passwords',
      );
    }
    const company = await this.companyRepo.findOne({
      where: { Story_id: storyId },
    });

    if (!company) {
      throw new NotFoundException(`Company with Story_id ${storyId} not found`);
    }

    Object.assign(company, updateDto);
    return await this.companyRepo.save(company);
  }

  // ===================================================
  // DELETE COMPANY + USER
  // ===================================================
  async deleteCompany(storyId: string, jwtUser: any) {
    if (jwtUser.role !== 1) {
      throw new ForbiddenException(
        'Only SuperAdmin can reset company passwords',
      );
    }
    const company = await this.companyRepo.findOne({
      where: { Story_id: storyId },
    });

    if (!company) {
      throw new NotFoundException(`Company with Story_id ${storyId} not found`);
    }

    await this.userRepo.delete({ Story_id: storyId });
    await this.companyRepo.delete({ Story_id: storyId });

    return {
      message: `Company and User with Story_id ${storyId} deleted successfully`,
    };
  }
  async companyPasswordReset(
    story_id: string,
    dto: PasswordResetDto,
    jwtUser: any,
  ) {
    if (jwtUser.role !== 1) {
      throw new ForbiddenException(
        'Only SuperAdmin can reset company passwords',
      );
    }
    const { password, confirmPassword } = dto;

    if (password !== confirmPassword) {
      throw new BadRequestException(
        'Password and confirm password do not match',
      );
    }

    const user = await this.userRepo.findOne({ where: { Story_id: story_id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const hashed = await bcrypt.hash(password, 10);
    await this.userRepo.update({ Story_id: story_id }, { password: hashed });

    return { message: 'Password updated successfully' };
  }

  async companyActivateDeactivate(story_id: string, jwtUser: any) {
    if (jwtUser.role !== 1) {
      throw new ForbiddenException('Only SuperAdmin can chage status');
    }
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

  async getCompanyByStoryId(storyId: string, jwtUser: any) {
    if (jwtUser.role !== 1) {
      throw new ForbiddenException('Only SuperAdmin can view company details');
    }

    const company = await this.companyRepo.findOne({
      where: { Story_id: storyId },
    });

    if (!company) {
      throw new NotFoundException(`Company with Story_id ${storyId} not found`);
    }

    const user = await this.userRepo.findOne({
      where: { Story_id: storyId },
    });

    return {
      message: 'Company retrieved successfully',
      company,
      user,
    };
  }
}
