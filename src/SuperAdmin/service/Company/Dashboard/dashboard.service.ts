import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Company)
    private readonly companyRepo: Repository<Company>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async getCompanyDashboard(jwtUser: any) {
    const companyId = jwtUser.comp_id;

    const totalManagers = await this.userRepo.count({
      where: { role: 3, comp_id: companyId },
    });

    const totalSupervisors = await this.userRepo.count({
      where: { role: 4, comp_id: companyId },
    });

    const totalEmployees = await this.userRepo.count({
      where: { role: 5, comp_id: companyId },
    });

    const activeUsers = await this.userRepo.count({
      where: { status: true, comp_id: companyId },
    });

    const inactiveUsers = await this.userRepo.count({
      where: { status: false, comp_id: companyId },
    });

    const company = await this.companyRepo.findOne({
      where: { story_id: jwtUser.story_id },
    });

    return {
      company: company ?? {},
      statistics: {
        managers: totalManagers,
        supervisors: totalSupervisors,
        employees: totalEmployees,
        activeUsers,
        inactiveUsers,
        companyId,
      },
      message: 'Company dashboard fetched successfully',
    };
  }
}