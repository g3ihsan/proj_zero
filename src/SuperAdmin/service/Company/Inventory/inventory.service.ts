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

export interface MappedInventoryRow {
  id: number;
  part_number: string;
  category: string;
  description: string;
  unit: string;
  price: number;
  is_mobile_preload: boolean;
  status: boolean;
  created_at: Date;
  updated_at: Date;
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

  private getCompanyId(jwtUser: JwtUser): number {
    const companyId = jwtUser.comp_id;
    if (!companyId) throw new ForbiddenException('Cannot resolve company for this user');
    return companyId;
  }

  private checkAccess(jwtUser: JwtUser): void {
    if (![2, 3].includes(jwtUser.role)) {
      throw new ForbiddenException('Only Company Admins and Managers can manage inventory');
    }
  }

  private async validateCategoryExists(categoryName: string, jwtUser: JwtUser): Promise<void> {
    const allCategories = await this.categoryService.findAll(jwtUser);
    const categories = allCategories.data as { id: number; name: string }[];
    const exists = categories.some((c) => c.name.toLowerCase() === categoryName.toLowerCase());
    if (!exists) {
      throw new BadRequestException(
        `Category "${categoryName}" does not exist. Please select a valid category from the list.`,
      );
    }
  }

  private async getUserName(storyId: string): Promise<string> {
    const [user] = await this.dataSource.query(
      `SELECT name FROM user_profile WHERE user_id = (SELECT id FROM \`user\` WHERE story_id = ? LIMIT 1) LIMIT 1`,
      [storyId],
    );
    return user?.name || storyId || 'Unknown User';
  }

  private mapRow(row: InventoryItem): MappedInventoryRow {
    return {
      id: row.id,
      part_number: row.part_number,
      category: row.category,
      description: row.description,
      unit: row.unit,
      price: typeof row.price === 'string' ? parseFloat(row.price) : row.price,
      is_mobile_preload: row.is_mobile_preload === 1,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  private async findItemById(id: number, companyId: number): Promise<InventoryItem> {
    const item = await this.inventoryRepo.findOne({
      where: { id, comp_id: companyId },
    });
    if (!item) throw new NotFoundException(`Inventory item with id ${id} not found`);
    return item;
  }

  private async partNumberExistsInArchives(
    partNumber: string,
    companyId: number,
  ): Promise<{ exists: boolean; year?: number }> {
    const currentYear = new Date().getFullYear();
    for (let year = 2020; year <= currentYear + 1; year++) {
      const deleted = await this.deletedRepo.findOne({
        where: { comp_id: companyId, part_number: partNumber, deleted_year: year },
      });
      if (deleted) return { exists: true, year };
    }
    return { exists: false };
  }

  private async generateNextPartNumber(companyId: number): Promise<string> {
    let counter = 1;
    const lastActive = await this.inventoryRepo.findOne({
      where: { comp_id: companyId },
      order: { id: 'DESC' },
    });
    if (lastActive?.part_number) {
      const lastNum = parseInt(lastActive.part_number.replace('PN-', ''), 10);
      if (!isNaN(lastNum)) counter = lastNum + 1;
    }
    while (true) {
      const partNumber = `PN-${String(counter).padStart(3, '0')}`;
      const inActive = await this.inventoryRepo.findOne({ where: { comp_id: companyId, part_number: partNumber } });
      if (!inActive) {
        const inArchive = await this.partNumberExistsInArchives(partNumber, companyId);
        if (!inArchive.exists) return partNumber;
      }
      counter++;
      if (counter > 999999) throw new Error('Unable to generate part number - all numbers exhausted');
    }
  }

  // AUDIT LOG
  private generateChangeDescription(action: AuditAction, changes: any): string {
    if (action === 'CREATE') return 'Item created';
    if (action === 'DELETE') return 'Item deleted';
    if (action === 'PRELOAD_TOGGLE') {
      const { to } = changes?.is_mobile_preload || {};
      return `Mobile preload ${to ? 'enabled' : 'disabled'}`;
    }
    if (action === 'UPDATE' && changes) {
      const messages: string[] = [];
      if ('category' in changes) messages.push(`Category changed to ${changes.category.to}`);
      if ('description' in changes) messages.push(`Description updated`);
      if ('unit' in changes) messages.push(`Unit changed to ${changes.unit.to}`);
      if ('price' in changes) messages.push(`Price changed to $${changes.price.to}`);
      return messages.join(', ') || 'Item updated';
    }
    return 'Item modified';
  }

  private async writeAuditLog(
    companyId: number,
    inventoryId: number,
    action: AuditAction,
    partNumber: string,
    changedBy: string,
    changes: any,
  ): Promise<void> {
    try {
      await this.logRepo.save(
        this.logRepo.create({
          comp_id: companyId,
          inventory_id: inventoryId,
          part_number: partNumber,
          action,
          changed_by: changedBy,
          changes: changes ? JSON.stringify(changes) : undefined,
        }),
      );
    } catch (error) {
      this.logger.error(`Failed to write audit log: ${error.message}`);
    }
  }

  // CREATE
  async create(dto: CreateInventoryItemDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    await this.validateCategoryExists(dto.category, jwtUser);
    const partNumber = await this.generateNextPartNumber(companyId);

    const saved = await this.inventoryRepo.save(
      this.inventoryRepo.create({
        comp_id: companyId,
        part_number: partNumber,
        category: dto.category,
        description: dto.description,
        unit: dto.unit,
        price: dto.price,
        is_mobile_preload: dto.is_mobile_preload ? 1 : 0,
        status: true,
      }),
    );

    await this.writeAuditLog(companyId, saved.id, 'CREATE', saved.part_number, jwtUser.story_id, null);

    return ApiResponse.success(this.mapRow(saved), `Inventory item "${partNumber}" created successfully`);
  }

  // READ ALL
  async findAll(query: GetInventoryQueryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);
    const { page, limit, search, category, is_mobile_preload } = query;

    const qb = this.inventoryRepo.createQueryBuilder('item')
      .where('item.comp_id = :companyId', { companyId });

    if (search) {
      qb.andWhere(
        '(item.part_number LIKE :search OR item.description LIKE :search OR item.category LIKE :search)',
        { search: `%${search}%` },
      );
    }
    if (category) qb.andWhere('item.category = :category', { category });
    if (is_mobile_preload !== undefined) {
      qb.andWhere('item.is_mobile_preload = :preload', { preload: is_mobile_preload ? 1 : 0 });
    }

    qb.orderBy('item.id', 'ASC');

    const shouldPaginate = page !== undefined && limit !== undefined;
    if (shouldPaginate) {
      const [items, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
      return ApiResponse.paginated(items.map((i) => this.mapRow(i)), total, page, limit, 'Inventory items fetched successfully');
    }
    const items = await qb.getMany();
    return ApiResponse.success(items.map((i) => this.mapRow(i)), 'Inventory items fetched successfully');
  }

  // READ ONE by id
  async findOne(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);
    const item = await this.findItemById(id, companyId);
    return ApiResponse.success(this.mapRow(item), 'Inventory item fetched successfully');
  }

  // UPDATE by id
  async update(id: number, dto: UpdateInventoryItemDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);
    const item = await this.findItemById(id, companyId);

    const auditChanges: Record<string, any> = {};

    if (dto.category !== undefined && dto.category !== item.category) {
      await this.validateCategoryExists(dto.category, jwtUser);
      auditChanges.category = { from: item.category, to: dto.category };
      item.category = dto.category;
    }
    if (dto.description !== undefined && dto.description !== item.description) {
      auditChanges.description = { from: item.description, to: dto.description };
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
    if (dto.is_mobile_preload !== undefined) {
      const newVal = dto.is_mobile_preload ? 1 : 0;
      if (newVal !== item.is_mobile_preload) {
        auditChanges.is_mobile_preload = { from: item.is_mobile_preload, to: newVal };
        item.is_mobile_preload = newVal;
      }
    }

    if (Object.keys(auditChanges).length === 0) {
      throw new BadRequestException('No fields were actually changed');
    }

    const updated = await this.inventoryRepo.save(item);
    await this.writeAuditLog(companyId, item.id, 'UPDATE', item.part_number, jwtUser.story_id, auditChanges);

    return ApiResponse.success(this.mapRow(updated), 'Inventory item updated successfully');
  }

  // DELETE by id (move to archive)
  async remove(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);
    const item = await this.findItemById(id, companyId);
    const currentYear = new Date().getFullYear();

    await this.deletedRepo.save(
      this.deletedRepo.create({
        comp_id: companyId,
        part_number: item.part_number,
        category: item.category,
        description: item.description,
        unit: item.unit,
        price: item.price,
        is_mobile_preload: item.is_mobile_preload,
        created_at: item.created_at,
        updated_at: item.updated_at,
        deleted_by: jwtUser.story_id,
        deleted_year: currentYear,
      }),
    );

    await this.writeAuditLog(companyId, item.id, 'DELETE', item.part_number, jwtUser.story_id, null);

    await this.inventoryRepo.remove(item);

    return ApiResponse.ok(`Inventory item "${item.part_number}" deleted successfully`);
  }

  // TOGGLE MOBILE PRELOAD by id
  async toggleMobilePreload(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);
    const item = await this.findItemById(id, companyId);

    const oldVal = item.is_mobile_preload;
    const newVal = oldVal === 1 ? 0 : 1;
    item.is_mobile_preload = newVal;
    const updated = await this.inventoryRepo.save(item);

    await this.writeAuditLog(companyId, item.id, 'PRELOAD_TOGGLE', item.part_number, jwtUser.story_id, {
      is_mobile_preload: { from: oldVal, to: newVal },
    });

    return ApiResponse.success(
      this.mapRow(updated),
      `Preload to Mobile ${newVal ? 'enabled' : 'disabled'} for "${item.part_number}"`,
    );
  }

  // MOBILE PRELOADED ITEMS
  async getMobilePreloadedItems(jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);
    const items = await this.inventoryRepo.find({
      where: { comp_id: companyId, is_mobile_preload: 1 },
      order: { id: 'ASC' },
    });
    return ApiResponse.success(items.map((i) => this.mapRow(i)), 'Mobile preloaded items fetched successfully');
  }

  // AUDIT LOGS — filtered by inventory_id
  async getAuditLogs(jwtUser: JwtUser, query: GetAuditLogsQueryDto) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);
    const { page, limit, partNumber, search } = query;

    const qb = this.logRepo.createQueryBuilder('log')
      .where('log.comp_id = :companyId', { companyId });

    if (partNumber) qb.andWhere('log.inventory_id = :inventoryId', { inventoryId: partNumber });
    if (search) qb.andWhere('log.part_number LIKE :search', { search: `%${search}%` });

    qb.orderBy('log.created_at', 'DESC');

    const shouldPaginate = page !== undefined && limit !== undefined;
    const enrich = async (logs: InventoryLog[]) =>
      Promise.all(logs.map(async (log) => ({
        id: log.id,
        inventory_id: log.inventory_id,
        part_number: log.part_number,
        action: log.action,
        changed_by_name: await this.getUserName(log.changed_by),
        description: this.generateChangeDescription(log.action as AuditAction, log.changes ? JSON.parse(log.changes) : null),
        created_at: log.created_at,
      })));

    if (shouldPaginate) {
      const [rawLogs, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
      return ApiResponse.paginated(await enrich(rawLogs), total, page, limit, 'Audit logs fetched successfully');
    }
    const rawLogs = await qb.getMany();
    return ApiResponse.success(await enrich(rawLogs), 'Audit logs fetched successfully');
  }

  // ARCHIVE MANAGEMENT
  async getArchivedItems(jwtUser: JwtUser, year?: number) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const qb = this.deletedRepo.createQueryBuilder('deleted')
      .where('deleted.comp_id = :companyId', { companyId });

    if (year) qb.andWhere('deleted.deleted_year = :year', { year });
    qb.orderBy('deleted.deleted_at', 'DESC');

    const allArchived = await qb.getMany();
    return ApiResponse.success(allArchived, `Found ${allArchived.length} archived items`);
  }
}