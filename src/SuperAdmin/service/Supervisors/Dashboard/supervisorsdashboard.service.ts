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

  async getSupervisorDashboard(jwtUser: any) {
    if (jwtUser.role !== 4) {
      throw new ForbiddenException('Only Supervisors can access this dashboard');
    }

    const company = await this.companyRepo.findOne({
      where: { id: jwtUser.comp_id },
    });

    const totalUsers = await this.userRepo.count({
      where: { comp_id: jwtUser.comp_id },
    });

    return {
      message: 'Supervisor Dashboard Loaded',
      supervisor: jwtUser.email,
      companyId: jwtUser.comp_id,
      company: company?.company_name ?? 'N/A',
      stats: { totalUsers },
    };
  }
}