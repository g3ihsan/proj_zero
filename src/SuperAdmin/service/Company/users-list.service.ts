import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Brackets } from 'typeorm';
import { User } from '../../entity/user.entity';
import {
  GetUsersListDto,
  UserTypeFilter,
  StatusFilter,
  SortBy,
} from '../../dto/login-user/get-users-list.dto';

// interface JwtUser {
//   story_id: string;
//   role: number;
//   Comp_Story_id: string;
// }
import { JwtUser } from 'src/jwt/jwt-user.type';

// Add type for dynamic table data
interface DynamicTableData {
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
    private readonly dataSource: DataSource,
  ) {}

  async getUsersList(filters: GetUsersListDto, jwtUser: JwtUser) {
    const companyStoryId = jwtUser.Comp_Story_id || jwtUser.story_id;

    // the base query - ONLY filter managers and supervisors
    const queryBuilder = this.userRepo
      .createQueryBuilder('user')
      .where('user.Comp_Story_id = :companyStoryId', { companyStoryId })
      .andWhere('user.Comp_Story_id IS NOT NULL')
      .andWhere('user.Story_id IS NOT NULL');

    // 1. FILTER BY USER TYPE (Tab filter)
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
      // ALL: Show both managers and supervisors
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

    // 2. FILTER BY STATUS (Active/Archived)
    if (filters.status === StatusFilter.ACTIVE) {
      queryBuilder.andWhere('user.isActive = :isActive', { isActive: true });
    } else if (filters.status === StatusFilter.ARCHIVED) {
      queryBuilder.andWhere('user.isActive = :isActive', { isActive: false });
    }

    // 3. SEARCH FILTER
    if (filters.search && filters.search.trim()) {
      const searchTerm = `%${filters.search.trim()}%`;

      // Get additional data from dynamic tables for search
      const managersTable = `${companyStoryId}_managers`;
      const supervisorsTable = `${companyStoryId}_supervisors`;

      // get Story_ids that match search from dynamic tables
      const matchingManagerIds = await this.searchInDynamicTable(
        managersTable,
        searchTerm,
      );
      const matchingSupervisorIds = await this.searchInDynamicTable(
        supervisorsTable,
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

    // 4. SORTING
    const sortField = this.getSortField(filters.sortBy);
    const sortOrder = (filters.sortOrder?.toUpperCase() ||
      'DESC') as 'ASC' | 'DESC';
    queryBuilder.orderBy(sortField, sortOrder);

    // 5. PAGINATION
    // const page = filters.page || 1;
    // const limit = filters.limit || 10;
    // const skip = (page - 1) * limit;

    // queryBuilder.skip(skip).take(limit);

    // Log the query for debugging
    const sql = queryBuilder.getSql();

    // Execute query
    const [users, total] = await queryBuilder.getManyAndCount();

    console.log('Found users count:', users.length);
    console.log('Total users:', total);

    // 6. ENRICH WITH DATA FROM DYNAMIC TABLES
    const enrichedUsers = await this.enrichUsersWithDetails(
      users,
      companyStoryId,
    );

    return {
      data: enrichedUsers,
      // pagination: {
      //   total,
      //   page,
      //   limit,
      //   totalPages: Math.ceil(total / limit),
      // },
    };
  }

  /**
   * Search in dynamic tables (managers/supervisors)
   */
  // private async searchInDynamicTable(
  //   tableName: string,
  //   searchTerm: string,
  // ): Promise<string[]> {
  //   try {
  //     const qr = this.dataSource.createQueryRunner();
  //     await qr.connect();

  //     const hasTable = await qr.hasTable(tableName);

  //     if (!hasTable) {
  //       console.log(`Table ${tableName} does not exist`);
  //       await qr.release();
  //       return [];
  //     }

  //     const results = await this.dataSource.query(
  //       `
  //       SELECT Story_id FROM \`${tableName}\`
  //       WHERE first_name LIKE ? 
  //          OR last_name LIKE ? 
  //          OR email LIKE ? 
  //          OR phone LIKE ?
  //       `,
  //       [searchTerm, searchTerm, searchTerm, searchTerm],
  //     );

  //     await qr.release();

  //     return results.map((r: any) => r.Story_id);
  //   } catch (error) {
  //     console.error(`Error searching in table ${tableName}:`, error);
  //     return [];
  //   }
  // }

  private async searchInDynamicTable(
  tableName: string,
  searchTerm: string,
): Promise<string[]> {
  const qr = this.dataSource.createQueryRunner();
  await qr.connect();

  try {
    const hasTable = await qr.hasTable(tableName);

    if (!hasTable) {
      return [];
    }

    const results = await qr.query(
      `SELECT Story_id FROM \`${tableName}\`
       WHERE first_name LIKE ? 
          OR last_name LIKE ? 
          OR email LIKE ? 
          OR phone LIKE ?`,
      [searchTerm, searchTerm, searchTerm, searchTerm],
    );

    return results.map((r: any) => r.Story_id);
  } catch (error) {
    console.error(`Error searching in table ${tableName}:`, error);
    return [];
  } finally {
    await qr.release();  // ALWAYS RELEASE
  }
}


  /**
   * Get sort field mapping
   */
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

  /**
   * Enrich users with data from dynamic tables
   */
  private async enrichUsersWithDetails(
    users: User[],
    companyStoryId: string,
  ): Promise<any[]> {
    const managersTable = `${companyStoryId}_managers`;
    const supervisorsTable = `${companyStoryId}_supervisors`;

    console.log('Enriching users with dynamic table data...');
    console.log('Managers table:', managersTable);
    console.log('Supervisors table:', supervisorsTable);

    const enrichedUsers = await Promise.all(
      users.map(async (user) => {
        let additionalData: DynamicTableData | null = null;

        if (user.role === 3) {
          // Manager
          additionalData = await this.getFromDynamicTable(
            managersTable,
            user.Story_id,
          );
        } else if (user.role === 4) {
          // Supervisor
          additionalData = await this.getFromDynamicTable(
            supervisorsTable,
            user.Story_id,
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
          // Additional data from dynamic tables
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

  /**
   * Get data from dynamic table
   */
  // private async getFromDynamicTable(
  //   tableName: string,
  //   storyId: string,
  // ): Promise<DynamicTableData | null> {
  //   try {
  //     const qr = this.dataSource.createQueryRunner();
  //     await qr.connect();

  //     const hasTable = await qr.hasTable(tableName);

  //     if (!hasTable) {
  //       console.log(`Table ${tableName} does not exist`);
  //       await qr.release();
  //       return null;
  //     }

  //     const results = await this.dataSource.query(
  //       `SELECT * FROM \`${tableName}\` WHERE Story_id = ? LIMIT 1`,
  //       [storyId],
  //     );

  //     await qr.release();

  //     return results[0] || null;
  //   } catch (error) {
  //     console.error(`Error fetching from table ${tableName}:`, error);
  //     return null;
  //   }
  // }

  private async getFromDynamicTable(
  tableName: string,
  storyId: string,
): Promise<DynamicTableData | null> {
  const qr = this.dataSource.createQueryRunner();
  await qr.connect();

  try {
    const hasTable = await qr.hasTable(tableName);
    if (!hasTable) return null;

    const results = await qr.query(
      `SELECT * FROM \`${tableName}\` WHERE Story_id = ? LIMIT 1`,
      [storyId],
    );

    return results[0] || null;
  } catch (error) {
    console.error(`Error fetching from table ${tableName}:`, error);
    return null;
  } finally {
    await qr.release();  // ALWAYS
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

  /**
   * Archive a user (set isActive = false)
   */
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

    // Archive the user (soft delete)
    await this.userRepo.update({ Story_id: storyId }, { isActive: false });

    return {
      message: `${userType} archived successfully`,
      storyId: storyId,
      isActive: false,
      userType: userType,
    };
  }

  /**
   * Unarchive a user (set isActive = true)
   */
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

    // Unarchive the user (restore)
    await this.userRepo.update({ Story_id: storyId }, { isActive: true });

    return {
      message: `${userType} unarchived successfully`,
      storyId: storyId,
      isActive: true,
      userType: userType,
    };
  }

  /**
   * Get user status (check if active or archived)
   */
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

  /**
   * Helper: Determine user type from Story_id prefix
   */
  private getUserTypeFromStoryId(storyId: string): string | null {
    if (storyId.startsWith('MANA-')) {
      return 'Manager';
    } else if (storyId.startsWith('SUP-')) {
      return 'Supervisor';
    }
    return null;
  }
}