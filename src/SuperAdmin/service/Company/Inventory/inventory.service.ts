import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { CreateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/create-inventory-item.dto';
import { UpdateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/update-inventory-item.dto';
import { GetInventoryQueryDto } from 'src/SuperAdmin/dto/login-user/Inventory/get-inventory-query.dto';
import { ApiResponse } from 'src/common/response/api-response';
import { CategoryService } from 'src/SuperAdmin/service/Company/Category/category.service';
import { InventoryItem } from '../../../entity/inventory-item.entity';
import { InventoryLog } from '../../../entity/inventory-log.entity';
import { InventoryDeleted } from '../../../entity/inventory-deleted.entity';
import { GetAuditLogsQueryDto } from 'src/SuperAdmin/dto/login-user/Inventory/get-audit-logs-query.dto';

interface InventoryRow {
  part_number: string;
  category: string;
  description: string;
  unit: string;
  price: string;
  is_mobile_preload: number;
  created_at: Date;
  updated_at: Date;
}

export interface MappedInventoryRow {
  part_number: string;
  category: string;
  description: string;
  unit: string;
  price: number;
  is_mobile_preload: boolean;
  created_at: Date;
  updated_at: Date;
}

interface AuditLogEntry {
  id: number;
  part_number: string;
  action: AuditAction;
  changed_by_name: string;
  description: string;
  created_at: Date;
  raw_changes?: any;
}

type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'PRELOAD_TOGGLE';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    @InjectRepository(InventoryItem)
    private readonly inventoryRepo: Repository<InventoryItem>,

    @InjectRepository(InventoryLog)
    private readonly logRepo: Repository<InventoryLog>,

    @InjectRepository(InventoryDeleted)
    private readonly deletedRepo: Repository<InventoryDeleted>,

    private readonly dataSource: DataSource,
    private readonly categoryService: CategoryService,
  ) {}

  // ───────────────────────────────────────────────────────────────────────────
  // PRIVATE HELPERS
  // ───────────────────────────────────────────────────────────────────────────

  private getCompanyId(jwtUser: JwtUser): string {
    const companyId =
      jwtUser.role === 2 ? jwtUser.story_id : jwtUser.Comp_Story_id;
    if (!companyId) {
      throw new ForbiddenException('Cannot resolve company for this user');
    }
    return companyId;
  }

  private checkAccess(jwtUser: JwtUser): void {
    if (![2, 3].includes(jwtUser.role)) {
      throw new ForbiddenException(
        'Only Company Admins and Managers can manage inventory',
      );
    }
  }

  private async validateCategoryExists(
    categoryName: string,
    jwtUser: JwtUser,
  ): Promise<void> {
    const allCategories = await this.categoryService.findAll(jwtUser);
    const categories = allCategories.data as { id: number; name: string }[];
    const exists = categories.some(
      (c) => c.name.toLowerCase() === categoryName.toLowerCase(),
    );
    if (!exists) {
      throw new BadRequestException(
        `Category "${categoryName}" does not exist. Please select a valid category from the list.`,
      );
    }
  }

  private async getUserName(storyId: string): Promise<string> {
    const [user] = await this.dataSource.query(
      `SELECT name FROM user_profile WHERE Story_id = ? LIMIT 1`,
      [storyId],
    );
    return user?.name || storyId || 'Unknown User';
  }

  private mapRow(row: InventoryRow | InventoryItem): MappedInventoryRow {
    return {
      part_number: row.part_number,
      category: row.category,
      description: row.description,
      unit: row.unit,
      price: typeof row.price === 'string' ? parseFloat(row.price) : row.price,
      is_mobile_preload:
        typeof row.is_mobile_preload === 'number'
          ? row.is_mobile_preload === 1
          : row.is_mobile_preload,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  private async partNumberExistsInActive(
    partNumber: string,
    companyId: string,
  ): Promise<boolean> {
    const item = await this.inventoryRepo.findOne({
      where: {
        part_number: partNumber,
        comp_story_id: companyId,
      },
    });
    return !!item;
  }

  private async partNumberExistsInArchives(
    partNumber: string,
    companyId: string,
  ): Promise<{ exists: boolean; year?: number }> {
    const currentYear = new Date().getFullYear();
    const startYear = 2020;

    for (let year = startYear; year <= currentYear + 1; year++) {
      const deleted = await this.deletedRepo.findOne({
        where: {
          comp_story_id: companyId,
          part_number: partNumber,
          deleted_year: year,
        },
      });

      if (deleted) {
        return { exists: true, year };
      }
    }

    return { exists: false };
  }

  private async isPartNumberAvailable(
    partNumber: string,
    companyId: string,
  ): Promise<{ available: boolean; reason?: string }> {
    const inActive = await this.partNumberExistsInActive(partNumber, companyId);
    if (inActive) {
      return {
        available: false,
        reason: `Part number "${partNumber}" already exists in active inventory`,
      };
    }

    const inArchive = await this.partNumberExistsInArchives(
      partNumber,
      companyId,
    );
    if (inArchive.exists) {
      return {
        available: false,
        reason: `Part number "${partNumber}" was previously used (deleted in ${inArchive.year})`,
      };
    }

    return { available: true };
  }

  private async generateNextPartNumber(companyId: string): Promise<string> {
    let partNumber: string;
    let counter = 1;

    const lastActive = await this.inventoryRepo.findOne({
      where: { comp_story_id: companyId },
      order: { part_number: 'DESC' },
    });

    if (lastActive?.part_number) {
      const lastNum = parseInt(lastActive.part_number.replace('PN-', ''), 10);
      counter = lastNum + 1;
    }

    while (true) {
      partNumber = `PN-${String(counter).padStart(3, '0')}`;

      const check = await this.isPartNumberAvailable(partNumber, companyId);
      if (check.available) {
        return partNumber;
      }

      counter++;

      if (counter > 999999) {
        throw new Error(
          'Unable to generate part number - all numbers exhausted',
        );
      }
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // AUDIT LOG
  // ───────────────────────────────────────────────────────────────────────────

  private generateChangeDescription(action: AuditAction, changes: any): string {
    if (action === 'CREATE') return 'Item created';
    if (action === 'DELETE') return 'Item deleted';
    if (action === 'PRELOAD_TOGGLE') {
      const { to } = changes?.is_mobile_preload || {};
      return `Mobile preload ${to ? 'enabled' : 'disabled'}`;
    }
    if (action === 'UPDATE' && changes) {
      const messages: string[] = [];
      if ('category' in changes)
        messages.push(`Category changed to ${changes.category.to}`);
      if ('description' in changes) messages.push(`Description updated`);
      if ('unit' in changes) messages.push(`Unit changed to ${changes.unit.to}`);
      if ('price' in changes)
        messages.push(`Price changed to $${changes.price.to}`);
      return messages.join(', ') || 'Item updated';
    }
    return 'Item modified';
  }

  private async writeAuditLog(
    companyId: string,
    action: AuditAction,
    partNumber: string,
    changedBy: string,
    changes: any,
  ): Promise<void> {
    try {
      const log = this.logRepo.create({
        part_number: partNumber,
        comp_story_id: companyId,
        action,
        changed_by: changedBy,
        changes: changes ? JSON.stringify(changes) : undefined,
      });

      await this.logRepo.save(log);
    } catch (error) {
      this.logger.error(`Failed to write audit log: ${error.message}`);
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // CREATE
  // ───────────────────────────────────────────────────────────────────────────

  async create(dto: CreateInventoryItemDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    await this.validateCategoryExists(dto.category, jwtUser);

    const partNumber = await this.generateNextPartNumber(companyId);

    this.logger.log(`Creating inventory item with part_number: ${partNumber}`);

    const item = this.inventoryRepo.create({
      part_number: partNumber,
      category: dto.category,
      description: dto.description,
      unit: dto.unit,
      price: dto.price,
      is_mobile_preload: dto.is_mobile_preload ?? false,
      comp_story_id: companyId,
    });

    const saved = await this.inventoryRepo.save(item);

    await this.writeAuditLog(
      companyId,
      'CREATE',
      partNumber,
      jwtUser.story_id,
      null,
    );

    return ApiResponse.success(
      this.mapRow(saved),
      `Inventory item "${partNumber}" created successfully`,
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // READ
  // ───────────────────────────────────────────────────────────────────────────

  async findAll(query: GetInventoryQueryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const { page, limit, search, category, is_mobile_preload } = query;

    const queryBuilder = this.inventoryRepo
      .createQueryBuilder('item')
      .where('item.comp_story_id = :companyId', { companyId });

    if (search) {
      queryBuilder.andWhere(
        '(item.part_number LIKE :search OR item.description LIKE :search OR item.category LIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (category) {
      queryBuilder.andWhere('item.category = :category', { category });
    }

    if (is_mobile_preload !== undefined) {
      queryBuilder.andWhere('item.is_mobile_preload = :preload', {
        preload: is_mobile_preload,
      });
    }

    queryBuilder.orderBy('item.part_number', 'ASC');

    const shouldPaginate = page !== undefined && limit !== undefined;

    if (shouldPaginate) {
      const offset = (page - 1) * limit;

      const [items, total] = await queryBuilder
        .skip(offset)
        .take(limit)
        .getManyAndCount();

      return ApiResponse.paginated(
        items.map((item) => this.mapRow(item as any)),
        total,
        page,
        limit,
        'Inventory items fetched successfully',
      );
    } else {
      const items = await queryBuilder.getMany();

      return ApiResponse.success(
        items.map((item) => this.mapRow(item as any)),
        'Inventory items fetched successfully',
      );
    }
  }

  async findOne(partNumber: string, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const item = await this.inventoryRepo.findOne({
      where: {
        part_number: partNumber,
        comp_story_id: companyId,
      },
    });

    if (!item) {
      throw new NotFoundException(`Inventory item "${partNumber}" not found`);
    }

    return ApiResponse.success(
      this.mapRow(item as any),
      'Inventory item fetched successfully',
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // UPDATE
  // ───────────────────────────────────────────────────────────────────────────

  async update(
    partNumber: string,
    dto: UpdateInventoryItemDto,
    jwtUser: JwtUser,
  ) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const item = await this.inventoryRepo.findOne({
      where: {
        part_number: partNumber,
        comp_story_id: companyId,
      },
    });

    if (!item) {
      throw new NotFoundException(`Inventory item "${partNumber}" not found`);
    }

    const auditChanges: Record<string, any> = {};

    if (dto.category !== undefined && dto.category !== item.category) {
      await this.validateCategoryExists(dto.category, jwtUser);
      auditChanges.category = { from: item.category, to: dto.category };
      item.category = dto.category;
    }

    if (dto.description !== undefined && dto.description !== item.description) {
      auditChanges.description = {
        from: item.description,
        to: dto.description,
      };
      item.description = dto.description;
    }

    if (dto.unit !== undefined && dto.unit !== item.unit) {
      auditChanges.unit = { from: item.unit, to: dto.unit };
      item.unit = dto.unit;
    }

    if (dto.price !== undefined && dto.price !== item.price) {
      auditChanges.price = { from: item.price, to: dto.price };
      item.price = dto.price;
    }

    if (
      dto.is_mobile_preload !== undefined &&
      dto.is_mobile_preload !== item.is_mobile_preload
    ) {
      auditChanges.is_mobile_preload = {
        from: item.is_mobile_preload,
        to: dto.is_mobile_preload,
      };
      item.is_mobile_preload = dto.is_mobile_preload;
    }

    if (Object.keys(auditChanges).length === 0) {
      throw new BadRequestException('No fields were actually changed');
    }

    const updated = await this.inventoryRepo.save(item);

    if (Object.keys(auditChanges).length > 0) {
      await this.writeAuditLog(
        companyId,
        'UPDATE',
        partNumber,
        jwtUser.story_id,
        auditChanges,
      );
    }

    return ApiResponse.success(
      this.mapRow(updated as any),
      'Inventory item updated successfully',
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // DELETE (SOFT DELETE - MOVE TO ARCHIVE)
  // ───────────────────────────────────────────────────────────────────────────

  async remove(partNumber: string, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const item = await this.inventoryRepo.findOne({
      where: {
        part_number: partNumber,
        comp_story_id: companyId,
      },
    });

    if (!item) {
      throw new NotFoundException(`Inventory item "${partNumber}" not found`);
    }

    const currentYear = new Date().getFullYear();

    this.logger.log(
      `Soft deleting ${partNumber} to archive for year ${currentYear}`,
    );

    const archived = this.deletedRepo.create({
      part_number: item.part_number,
      comp_story_id: companyId,
      category: item.category,
      description: item.description,
      unit: item.unit,
      price: item.price,
      is_mobile_preload: item.is_mobile_preload,
      created_at: item.created_at,
      updated_at: item.updated_at,
      deleted_by: jwtUser.story_id,
      deleted_year: currentYear,
    });

    await this.deletedRepo.save(archived);

    await this.writeAuditLog(
      companyId,
      'DELETE',
      partNumber,
      jwtUser.story_id,
      null,
    );

    await this.inventoryRepo.remove(item);

    this.logger.log(`${partNumber} archived successfully`);

    return ApiResponse.ok(
      `Inventory item "${partNumber}" deleted and archived successfully`,
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // TOGGLE MOBILE PRELOAD
  // ───────────────────────────────────────────────────────────────────────────

  async toggleMobilePreload(partNumber: string, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const item = await this.inventoryRepo.findOne({
      where: {
        part_number: partNumber,
        comp_story_id: companyId,
      },
    });

    if (!item) {
      throw new NotFoundException(`Inventory item "${partNumber}" not found`);
    }

    const currentFlag = item.is_mobile_preload;
    const newFlag = !currentFlag;

    item.is_mobile_preload = newFlag;
    const updated = await this.inventoryRepo.save(item);

    await this.writeAuditLog(
      companyId,
      'PRELOAD_TOGGLE',
      partNumber,
      jwtUser.story_id,
      {
        is_mobile_preload: { from: currentFlag, to: newFlag },
      },
    );

    return ApiResponse.success(
      this.mapRow(updated as any),
      `Preload to Mobile ${newFlag ? 'enabled' : 'disabled'} for "${partNumber}"`,
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // MOBILE PRELOADED ITEMS
  // ───────────────────────────────────────────────────────────────────────────

  async getMobilePreloadedItems(jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const items = await this.inventoryRepo.find({
      where: {
        comp_story_id: companyId,
        is_mobile_preload: true,
      },
      order: {
        part_number: 'ASC',
      },
    });

    return ApiResponse.success(
      items.map((item) => this.mapRow(item as any)),
      'Mobile preloaded items fetched successfully',
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // AUDIT LOGS
  // ───────────────────────────────────────────────────────────────────────────

  async getAuditLogs(jwtUser: JwtUser, query: GetAuditLogsQueryDto) {
  this.checkAccess(jwtUser);
  const companyId = this.getCompanyId(jwtUser);

  const { page, limit, partNumber, search } = query;

  const queryBuilder = this.logRepo
    .createQueryBuilder('log')
    .where('log.comp_story_id = :companyId', { companyId });

  if (partNumber) {
    queryBuilder.andWhere('log.part_number = :partNumber', { partNumber });
  }
  if (search) {
    queryBuilder.andWhere('log.part_number LIKE :search', { search: `%${search}%` });
  }

  queryBuilder.orderBy('log.created_at', 'DESC');

  const shouldPaginate = page !== undefined && limit !== undefined;

  if (shouldPaginate) {
    const [rawLogs, total] = await queryBuilder
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const enriched = await Promise.all(rawLogs.map(async (log: any) => {
      const changesObj = log.changes ? JSON.parse(log.changes) : null;
      return {
        id: log.id,
        part_number: log.part_number,
        action: log.action,
        changed_by_name: await this.getUserName(log.changed_by),
        description: this.generateChangeDescription(log.action, changesObj),
        created_at: log.created_at,
      };
    }));

    return ApiResponse.paginated(enriched, total, page, limit, 'Audit logs fetched successfully');
  } else {
    const rawLogs = await queryBuilder.getMany();

    const enriched = await Promise.all(rawLogs.map(async (log: any) => {
      const changesObj = log.changes ? JSON.parse(log.changes) : null;
      return {
        id: log.id,
        part_number: log.part_number,
        action: log.action,
        changed_by_name: await this.getUserName(log.changed_by),
        description: this.generateChangeDescription(log.action, changesObj),
        created_at: log.created_at,
      };
    }));

    return ApiResponse.success(enriched, 'Audit logs fetched successfully');
  }
}

  // ───────────────────────────────────────────────────────────────────────────
  // ARCHIVE MANAGEMENT
  // ───────────────────────────────────────────────────────────────────────────

  async getArchivedItems(jwtUser: JwtUser, year?: number) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const queryBuilder = this.deletedRepo
      .createQueryBuilder('deleted')
      .where('deleted.comp_story_id = :companyId', { companyId });

    if (year) {
      queryBuilder.andWhere('deleted.deleted_year = :year', { year });
    }

    queryBuilder.orderBy('deleted.deleted_at', 'DESC');

    const allArchived = await queryBuilder.getMany();

    return ApiResponse.success(
      allArchived,
      `Found ${allArchived.length} archived items`,
    );
  }
}