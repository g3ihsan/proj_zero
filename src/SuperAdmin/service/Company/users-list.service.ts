import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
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
  Story_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  comp_story_id: string;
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

  async getUsersList(filters: GetUsersListDto, jwtUser: JwtUser) {
    const companyStoryId = jwtUser.Comp_Story_id || jwtUser.story_id;

    // Base query - ONLY filter managers and supervisors for this company
    const queryBuilder = this.userRepo
      .createQueryBuilder('user')
      .where('user.Comp_Story_id = :companyStoryId', { companyStoryId })
      .andWhere('user.Comp_Story_id IS NOT NULL')
      .andWhere('user.Story_id IS NOT NULL');

    // FILTER BY USER TYPE (Tab filter)
    if (filters.type === UserTypeFilter.MANAGERS) {
      queryBuilder.andWhere('user.role = :role', { role: 3 }); // Manager role
      queryBuilder.andWhere('user.Story_id LIKE :managerPrefix', {
        managerPrefix: 'MANA-%',
      });
    } else if (filters.type === UserTypeFilter.SUPERVISORS) {
      queryBuilder.andWhere('user.role = :role', { role: 4 }); // Supervisor role
      queryBuilder.andWhere('user.Story_id LIKE :supervisorPrefix', {
        supervisorPrefix: 'SUP-%',
      });
    } else {
      // Show both managers and supervisors
      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where(
            '(user.role = :managerRole AND user.Story_id LIKE :managerPrefix)',
            { managerRole: 3, managerPrefix: 'MANA-%' },
          ).orWhere(
            '(user.role = :supervisorRole AND user.Story_id LIKE :supervisorPrefix)',
            { supervisorRole: 4, supervisorPrefix: 'SUP-%' },
          );
        }),
      );
    }

    // FILTER BY STATUS (Active/Archived)
    if (filters.status === StatusFilter.ACTIVE) {
      queryBuilder.andWhere('user.isActive = :isActive', { isActive: true });
    } else if (filters.status === StatusFilter.ARCHIVED) {
      queryBuilder.andWhere('user.isActive = :isActive', { isActive: false });
    }

    // SEARCH FILTER
    if (filters.search && filters.search.trim()) {
      const searchTerm = `%${filters.search.trim()}%`;

      // Get Story_ids that match search from unified tables
      const matchingManagerIds = await this.searchInManagerTable(
        companyStoryId,
        searchTerm,
      );
      const matchingSupervisorIds = await this.searchInSupervisorTable(
        companyStoryId,
        searchTerm,
      );

      const matchingStoryIds = [
        ...matchingManagerIds,
        ...matchingSupervisorIds,
      ];

      if (matchingStoryIds.length > 0) {
        queryBuilder.andWhere(
          new Brackets((qb) => {
            qb.where('user.email LIKE :search', { search: searchTerm }).orWhere(
              'user.Story_id IN (:...storyIds)',
              { storyIds: matchingStoryIds },
            );
          }),
        );
      } else {
        queryBuilder.andWhere('user.email LIKE :search', {
          search: searchTerm,
        });
      }
    }

    // SORTING
    const sortField = this.getSortField(filters.sortBy);
    const sortOrder = (filters.sortOrder?.toUpperCase() ||
      'DESC') as 'ASC' | 'DESC';
    queryBuilder.orderBy(sortField, sortOrder);

    // PAGINATION (Optional)
    const shouldPaginate = filters.page !== undefined && filters.limit !== undefined;

    if (shouldPaginate) {
      const page = filters.page!;
      const limit = filters.limit!;
      const skip = (page - 1) * limit;
      queryBuilder.skip(skip).take(limit);
    }

    const [users, total] = await queryBuilder.getManyAndCount();

    const enrichedUsers = await this.enrichUsersWithDetails(
      users,
      companyStoryId,
    );

    if (shouldPaginate) {
      const page = filters.page!;
      const limit = filters.limit!;
      
      return {
        data: enrichedUsers,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    } else {
      return {
        data: enrichedUsers,
        total,
      };
    }
  }

  // Search in managers unified table
  private async searchInManagerTable(
    companyStoryId: string,
    searchTerm: string,
  ): Promise<string[]> {
    try {
      const managers = await this.managerRepo
        .createQueryBuilder('manager')
        .where('manager.comp_story_id = :companyStoryId', { companyStoryId })
        .andWhere(
          new Brackets((qb) => {
            qb.where('manager.first_name LIKE :search', { search: searchTerm })
              .orWhere('manager.last_name LIKE :search', { search: searchTerm })
              .orWhere('manager.email LIKE :search', { search: searchTerm })
              .orWhere('manager.phone LIKE :search', { search: searchTerm });
          }),
        )
        .select(['manager.Story_id'])
        .getMany();

      return managers.map((m) => m.Story_id);
    } catch (error) {
      console.error('Error searching in managers table:', error);
      return [];
    }
  }

  // Search in supervisors unified table
  private async searchInSupervisorTable(
    companyStoryId: string,
    searchTerm: string,
  ): Promise<string[]> {
    try {
      const supervisors = await this.supervisorRepo
        .createQueryBuilder('supervisor')
        .where('supervisor.comp_story_id = :companyStoryId', { companyStoryId })
        .andWhere(
          new Brackets((qb) => {
            qb.where('supervisor.first_name LIKE :search', { search: searchTerm })
              .orWhere('supervisor.last_name LIKE :search', { search: searchTerm })
              .orWhere('supervisor.email LIKE :search', { search: searchTerm })
              .orWhere('supervisor.phone LIKE :search', { search: searchTerm });
          }),
        )
        .select(['supervisor.Story_id'])
        .getMany();

      return supervisors.map((s) => s.Story_id);
    } catch (error) {
      console.error('Error searching in supervisors table:', error);
      return [];
    }
  }

  // Get sort field mapping
  private getSortField(sortBy?: SortBy): string {
    switch (sortBy) {
      case SortBy.EMAIL:
        return 'user.email';
      case SortBy.ROLE:
        return 'user.role';
      case SortBy.CREATED_DATE:
      default:
        return 'user.createdAt';
    }
  }

  // Enrich users with data from unified tables
  private async enrichUsersWithDetails(
    users: User[],
    companyStoryId: string,
  ): Promise<any[]> {
    console.log('Enriching users with unified table data...');
    console.log('Company Story ID:', companyStoryId);

    const enrichedUsers = await Promise.all(
      users.map(async (user) => {
        let additionalData: UserDetails | null = null;

        if (user.role === 3) {
          additionalData = await this.getManagerDetails(
            user.Story_id,
            companyStoryId,
          );
        } else if (user.role === 4) {
          additionalData = await this.getSupervisorDetails(
            user.Story_id,
            companyStoryId,
          );
        }

        return {
          id: user.id,
          storyId: user.Story_id,
          email: user.email,
          role: user.role,
          roleType: this.getRoleType(user.role),
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          firstName: additionalData?.first_name || null,
          lastName: additionalData?.last_name || null,
          fullName: additionalData
            ? `${additionalData.first_name} ${additionalData.last_name}`
            : null,
          phone: additionalData?.phone || null,
        };
      }),
    );

    return enrichedUsers;
  }

  // Get manager details from unified managers table
  private async getManagerDetails(
    storyId: string,
    companyStoryId: string,
  ): Promise<UserDetails | null> {
    try {
      const manager = await this.managerRepo.findOne({
        where: {
          Story_id: storyId,
          comp_story_id: companyStoryId,
        },
      });

      if (!manager) return null;

      // Convert Manager entity to UserDetails interface
      return {
        Story_id: manager.Story_id,
        first_name: manager.first_name,
        last_name: manager.last_name,
        email: manager.email,
        phone: manager.phone ?? null,
        comp_story_id: manager.comp_story_id,
      };
    } catch (error) {
      console.error('Error fetching manager details:', error);
      return null;
    }
  }

  // Get supervisor details from unified supervisors table
  private async getSupervisorDetails(
    storyId: string,
    companyStoryId: string,
  ): Promise<UserDetails | null> {
    try {
      const supervisor = await this.supervisorRepo.findOne({
        where: {
          Story_id: storyId,
          comp_story_id: companyStoryId,
        },
      });

      if (!supervisor) return null;

      return {
        Story_id: supervisor.Story_id,
        first_name: supervisor.first_name,
        last_name: supervisor.last_name,
        email: supervisor.email,
        phone: supervisor.phone ?? null,
        comp_story_id: supervisor.comp_story_id,
      };
    } catch (error) {
      console.error('Error fetching supervisor details:', error);
      return null;
    }
  }

  private getRoleType(role: number): string {
    switch (role) {
      case 1:
        return 'Superadmin';
      case 2:
        return 'Company Admin';
      case 3:
        return 'Manager';
      case 4:
        return 'Supervisor';
      case 5:
        return 'User';
      default:
        return 'Unknown';
    }
  }

  // Archive a user (set isActive = false)
  async archiveUser(storyId: string, jwtUser: JwtUser) {
    const companyStoryId = jwtUser.Comp_Story_id || jwtUser.story_id;

    console.log('=== ARCHIVE USER ===');
    console.log('Story ID to archive:', storyId);
    console.log('Company Story ID:', companyStoryId);

    // Determine user type from Story_id prefix
    const userType = this.getUserTypeFromStoryId(storyId);

    if (!userType) {
      throw new BadRequestException(
        `Invalid Story_id format. Expected MANA-xxx or SUP-xxx, got: ${storyId}`,
      );
    }

    // Find the user
    const user = await this.userRepo.findOne({
      where: {
        Story_id: storyId,
        Comp_Story_id: companyStoryId,
      },
    });

    if (!user) {
      throw new NotFoundException(
        `${userType} with Story_id '${storyId}' not found`,
      );
    }

    // Check if already archived
    if (!user.isActive) {
      return {
        message: `${userType} is already archived`,
        storyId: storyId,
        isActive: false,
        alreadyArchived: true,
      };
    }

    // Archive the user (soft delete) - use composite key
    await this.userRepo.update(
      { Story_id: storyId, Comp_Story_id: companyStoryId },
      { isActive: false },
    );

    return {
      message: `${userType} archived successfully`,
      storyId: storyId,
      isActive: false,
      userType: userType,
    };
  }

  // Unarchive a user (set isActive = true)
  async unarchiveUser(storyId: string, jwtUser: JwtUser) {
    const companyStoryId = jwtUser.Comp_Story_id || jwtUser.story_id;

    console.log('=== UNARCHIVE USER ===');
    console.log('Story ID to unarchive:', storyId);
    console.log('Company Story ID:', companyStoryId);

    // Determine user type from Story_id prefix
    const userType = this.getUserTypeFromStoryId(storyId);

    if (!userType) {
      throw new BadRequestException(
        `Invalid Story_id format. Expected MANA-xxx or SUP-xxx, got: ${storyId}`,
      );
    }

    // Find the user
    const user = await this.userRepo.findOne({
      where: {
        Story_id: storyId,
        Comp_Story_id: companyStoryId,
      },
    });

    if (!user) {
      throw new NotFoundException(
        `${userType} with Story_id '${storyId}' not found`,
      );
    }

    // Check if already active
    if (user.isActive) {
      return {
        message: `${userType} is already active`,
        storyId: storyId,
        isActive: true,
        alreadyActive: true,
      };
    }

    // Unarchive the user (restore) - use composite key
    await this.userRepo.update(
      { Story_id: storyId, Comp_Story_id: companyStoryId },
      { isActive: true },
    );

    return {
      message: `${userType} unarchived successfully`,
      storyId: storyId,
      isActive: true,
      userType: userType,
    };
  }

 // Get user status (check if active or archived)
  async getUserStatus(storyId: string, jwtUser: JwtUser) {
    const companyStoryId = jwtUser.Comp_Story_id || jwtUser.story_id;

    const user = await this.userRepo.findOne({
      where: {
        Story_id: storyId,
        Comp_Story_id: companyStoryId,
      },
    });

    if (!user) {
      throw new NotFoundException(`User with Story_id '${storyId}' not found`);
    }

    const userType = this.getUserTypeFromStoryId(storyId);

    return {
      storyId: storyId,
      email: user.email,
      isActive: user.isActive,
      status: user.isActive ? 'active' : 'archived',
      userType: userType,
      role: user.role,
    };
  }

 // Helper: Determine user type from Story_id prefix
  private getUserTypeFromStoryId(storyId: string): string | null {
    if (storyId.startsWith('MANA-')) {
      return 'Manager';
    } else if (storyId.startsWith('SUP-')) {
      return 'Supervisor';
    }
    return null;
  }
}