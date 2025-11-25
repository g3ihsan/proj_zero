import { Injectable, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';

@Injectable()
export class SupervisorsdashboardService {
  constructor(
    @InjectRepository(Company)
    private readonly companyRepo: Repository<Company>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  // =====================================================
  // SUPERVISOR DASHBOARD
  // =====================================================
  async getSupervisorDashboard(jwtUser: any) {
    // Only supervisors (role 4) are allowed
    if (jwtUser.role !== 4) {
      throw new ForbiddenException(
        'Only Supervisors can access this dashboard',
      );
    }

    // Fetch supervisor's company
    const company = await this.companyRepo.findOne({
      where: { Story_id: jwtUser.Story_id },
    });

    // Count users belonging to the same company
    const totalUsers = await this.userRepo.count({
      where: { Story_id: jwtUser.Story_id },
    });

    return {
      message: 'Supervisor Dashboard Loaded',
      supervisor: jwtUser.email,
      company: company?.companyName ?? 'N/A',
      stats: {
        totalUsers,
      },
    };
  }
}
