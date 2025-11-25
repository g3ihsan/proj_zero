import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

// Import your entities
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

  /**
   * MAIN DASHBOARD (Company Dashboard)
   */
  async getCompanyDashboard(jwtUser: any) {
    const companyStoryId = jwtUser.story_id;

    // -----------------------------------------
    // COUNTS
    // -----------------------------------------
    const totalManagers = await this.userRepo.count({
      where: { role: 3, Story_id: companyStoryId },
    });

    const totalSupervisors = await this.userRepo.count({
      where: { role: 4, Story_id: companyStoryId },
    });

    const totalEmployees = await this.userRepo.count({
      where: { role: 5, Story_id: companyStoryId },
    });

    const activeUsers = await this.userRepo.count({
      where: { isActive: true, Story_id: companyStoryId },
    });

    const inactiveUsers = await this.userRepo.count({
      where: { isActive: false, Story_id: companyStoryId },
    });

    // -----------------------------------------
    // COMPANY INFO (Optional)
    // -----------------------------------------
    const company = await this.companyRepo.findOne({
      where: { Story_id: companyStoryId },
    });

    // -----------------------------------------
    // FINAL RESPONSE
    // -----------------------------------------
    return {
      company: company ?? {},
      statistics: {
        managers: totalManagers,
        supervisors: totalSupervisors,
        employees: totalEmployees,
        activeUsers,
        inactiveUsers,
        companyStoryId,
      },
      message: 'Company dashboard fetched successfully',
    };
  }
}
