import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Brackets } from 'typeorm';
import { User } from '../../entity/user.entity';
import { Manager } from '../../entity/manager.entity';
import { Supervisor } from '../../entity/supervisor.entity';
import {
  GetUsersListDto,
  UserTypeFilter,
  StatusFilter,
  SortBy,
} from '../../dto/login-user/get-users-list.dto';
import { JwtUser } from 'src/jwt/jwt-user.type';

interface UserDetails {
  story_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  comp_id: number;
}

@Injectable()
export class UsersListService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    @InjectRepository(Manager)
    private readonly managerRepo: Repository<Manager>,

    @InjectRepository(Supervisor)
    private readonly supervisorRepo: Repository<Supervisor>,

    private readonly dataSource: DataSource,
  ) {}

  private requireCompanyId(jwtUser: JwtUser): number {
    if (jwtUser.comp_id === null || jwtUser.comp_id === undefined) {
      throw new ForbiddenException(
        'This endpoint is only accessible to company-scoped accounts',
      );
    }
    return jwtUser.comp_id;
  }

  async getUsersList(filters: GetUsersListDto, jwtUser: JwtUser) {
    const companyId = this.requireCompanyId(jwtUser);

    const queryBuilder = this.userRepo
      .createQueryBuilder('user')
      .where('user.comp_id = :companyId', { companyId })
      .andWhere('user.comp_id IS NOT NULL')
      .andWhere('user.story_id IS NOT NULL');

    // FILTER BY USER TYPE
    if (filters.type === UserTypeFilter.MANAGERS) {
      queryBuilder.andWhere('user.role = :role', { role: 3 });
    } else if (filters.type === UserTypeFilter.SUPERVISORS) {
      queryBuilder.andWhere('user.role = :role', { role: 4 });
    } else {
      queryBuilder.andWhere('user.role IN (:...roles)', { roles: [3, 4] });
    }

    // FILTER BY STATUS
    if (filters.status === StatusFilter.ACTIVE) {
      queryBuilder.andWhere('user.status = :status', { status: true });
    } else if (filters.status === StatusFilter.ARCHIVED) {
      queryBuilder.andWhere('user.status = :status', { status: false });
    }

    // SEARCH FILTER
    if (filters.search && filters.search.trim()) {
      const searchTerm = `%${filters.search.trim()}%`;

      const matchingUserIds = await this.searchInManagerAndSupervisorTables(companyId, searchTerm);

      if (matchingUserIds.length > 0) {
        queryBuilder.andWhere(
          new Brackets((qb) => {
            qb.where('user.email LIKE :search', { search: searchTerm }).orWhere(
              'user.id IN (:...userIds)',
              { userIds: matchingUserIds },
            );
          }),
        );
      } else {
        queryBuilder.andWhere('user.email LIKE :search', { search: searchTerm });
      }
    }

    // SORTING
    const sortField = this.getSortField(filters.sortBy);
    const sortOrder = (filters.sortOrder?.toUpperCase() || 'DESC') as 'ASC' | 'DESC';
    queryBuilder.orderBy(sortField, sortOrder);

    // PAGINATION
    const shouldPaginate = filters.page !== undefined && filters.limit !== undefined;
    if (shouldPaginate) {
      const skip = (filters.page! - 1) * filters.limit!;
      queryBuilder.skip(skip).take(filters.limit!);
    }

    const [users, total] = await queryBuilder.getManyAndCount();
    const enrichedUsers = await this.enrichUsersWithDetails(users, companyId);

    if (shouldPaginate) {
      return {
        data: enrichedUsers,
        pagination: {
          total,
          page: filters.page!,
          limit: filters.limit!,
          totalPages: Math.ceil(total / filters.limit!),
        },
      };
    }
    return { data: enrichedUsers, total };
  }

  // Search managers and supervisors by name/phone, return matching user_ids
  private async searchInManagerAndSupervisorTables(
    companyId: number,
    searchTerm: string,
  ): Promise<number[]> {
    const nameFilter = new Brackets((qb) => {
      qb.where('first_name LIKE :search', { search: searchTerm })
        .orWhere('last_name LIKE :search', { search: searchTerm })
        .orWhere('email LIKE :search', { search: searchTerm })
        .orWhere('phone LIKE :search', { search: searchTerm });
    });

    const [managers, supervisors] = await Promise.all([
      this.managerRepo
        .createQueryBuilder('manager')
        .where('manager.comp_id = :companyId', { companyId })
        .andWhere(nameFilter)
        .select(['manager.user_id'])
        .getMany()
        .catch(() => [] as Manager[]),

      this.supervisorRepo
        .createQueryBuilder('supervisor')
        .where('supervisor.comp_id = :companyId', { companyId })
        .andWhere(nameFilter)
        .select(['supervisor.user_id'])
        .getMany()
        .catch(() => [] as Supervisor[]),
    ]);

    return [
      ...managers.map((m) => m.user_id),
      ...supervisors.map((s) => s.user_id),
    ];
  }

  private getSortField(sortBy?: SortBy): string {
    switch (sortBy) {
      case SortBy.EMAIL:
        return 'user.email';
      case SortBy.ROLE:
        return 'user.role';
      case SortBy.CREATED_DATE:
      default:
        return 'user.created_at';
    }
  }

  private async enrichUsersWithDetails(users: User[], companyId: number): Promise<any[]> {
    return Promise.all(
      users.map(async (user) => {
        let additionalData: UserDetails | null = null;

        if (user.role === 3) {
          additionalData = await this.getManagerDetails(user.id, companyId);
        } else if (user.role === 4) {
          additionalData = await this.getSupervisorDetails(user.id, companyId);
        }

        return {
          id: user.id,
          storyId: user.story_id,
          email: user.email,
          role: user.role,
          roleType: this.getRoleType(user.role),
          status: user.status,
          created_at: user.created_at,
          updated_at: user.updated_at,
          firstName: additionalData?.first_name ?? null,
          lastName: additionalData?.last_name ?? null,
          fullName: additionalData
            ? `${additionalData.first_name} ${additionalData.last_name}`
            : null,
          phone: additionalData?.phone ?? null,
        };
      }),
    );
  }

  private async getManagerDetails(userId: number, companyId: number): Promise<UserDetails | null> {
    try {
      const manager = await this.managerRepo.findOne({
        where: { user_id: userId, comp_id: companyId },
      });
      if (!manager) return null;
      return {
        story_id: manager.story_id,
        first_name: manager.first_name,
        last_name: manager.last_name,
        email: manager.email,
        phone: manager.phone ?? null,
        comp_id: manager.comp_id,
      };
    } catch {
      return null;
    }
  }

  private async getSupervisorDetails(userId: number, companyId: number): Promise<UserDetails | null> {
    try {
      const supervisor = await this.supervisorRepo.findOne({
        where: { user_id: userId, comp_id: companyId },
      });
      if (!supervisor) return null;
      return {
        story_id: supervisor.story_id,
        first_name: supervisor.first_name,
        last_name: supervisor.last_name,
        email: supervisor.email,
        phone: supervisor.phone ?? null,
        comp_id: supervisor.comp_id,
      };
    } catch {
      return null;
    }
  }

  private getRoleType(role: number): string {
    const map: Record<number, string> = {
      1: 'Superadmin',
      2: 'Company Admin',
      3: 'Manager',
      4: 'Supervisor',
      5: 'User',
    };
    return map[role] || 'Unknown';
  }

  // Archive a user (set status = false) — by user id
  async archiveUser(userId: number, jwtUser: JwtUser) {
    const companyId = this.requireCompanyId(jwtUser);

    const user = await this.userRepo.findOne({
      where: { id: userId, comp_id: companyId },
    });

    if (!user) {
      throw new NotFoundException(`User with id '${userId}' not found`);
    }

    if (!user.status) {
      return {
        message: `User is already archived`,
        id: userId,
        status: false,
        alreadyArchived: true,
      };
    }

    await this.userRepo.update({ id: userId, comp_id: companyId }, { status: false });

    return {
      message: `User archived successfully`,
      id: userId,
      status: false,
      roleType: this.getRoleType(user.role),
    };
  }

  // Unarchive a user (set status = true) — by user id
  async unarchiveUser(userId: number, jwtUser: JwtUser) {
    const companyId = this.requireCompanyId(jwtUser);

    const user = await this.userRepo.findOne({
      where: { id: userId, comp_id: companyId },
    });

    if (!user) {
      throw new NotFoundException(`User with id '${userId}' not found`);
    }

    if (user.status) {
      return {
        message: `User is already active`,
        id: userId,
        status: true,
        alreadyActive: true,
      };
    }

    await this.userRepo.update({ id: userId, comp_id: companyId }, { status: true });

    return {
      message: `User unarchived successfully`,
      id: userId,
      status: true,
      roleType: this.getRoleType(user.role),
    };
  }

  // Get user status — by user id
  async getUserStatus(userId: number, jwtUser: JwtUser) {
    const companyId = this.requireCompanyId(jwtUser);

    const user = await this.userRepo.findOne({
      where: { id: userId, comp_id: companyId },
    });

    if (!user) {
      throw new NotFoundException(`User with id '${userId}' not found`);
    }

    return {
      id: userId,
      storyId: user.story_id,
      email: user.email,
      status: user.status,
      userStatus: user.status ? 'active' : 'archived',
      roleType: this.getRoleType(user.role),
      role: user.role,
    };
  }
}