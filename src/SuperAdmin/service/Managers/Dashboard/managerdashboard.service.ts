import { Injectable, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';

@Injectable()
export class ManagerDashboardService {
  constructor(
    @InjectRepository(Company)
    private readonly companyRepo: Repository<Company>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  // =====================================================
  // MANAGER DASHBOARD
  // =====================================================
  async getManagerDashboard(jwtUser: any) {
    if (jwtUser.role !== 3) {
      throw new ForbiddenException('Only Managers can access this dashboard');
    }

    const company = await this.companyRepo.findOne({
      where: { Story_id: jwtUser.Story_id },
    });

    const totalUsers = await this.userRepo.count({
      where: { Story_id: jwtUser.Story_id },
    });

    return {
      message: 'Manager Dashboard Loaded',
      manager: jwtUser.email,
      companyid: jwtUser.Comp_Story_id,
      company: company?.companyName ?? 'N/A',
      stats: {
        totalUsers,
      },
    };
  }
}
