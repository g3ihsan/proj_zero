import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { CreateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/create-inventory-item.dto';
import { UpdateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/update-inventory-item.dto';
import { GetInventoryQueryDto } from 'src/SuperAdmin/dto/login-user/Inventory/get-inventory-query.dto';
import { ApiResponse } from 'src/common/response/api-response';
import { CategoryService } from 'src/SuperAdmin/service/Company/Category/category.service';

// ---------------------------------------------------------------------------
// Internal type mirroring a RAW row in `{companyId}_inventory`
// (as returned directly from MySQL — price is string, is_mobile_preload is number)
// ---------------------------------------------------------------------------
interface InventoryRow {
  id: number;
  inventory_id: string;
  part_number: string;
  category: string;
  description: string;
  unit: string;
  price: string;               // MySQL DECIMAL returns as string
  is_mobile_preload: number;   // MySQL TINYINT returns as number (0 or 1)
  created_at: Date;
  updated_at: Date;
}

// ---------------------------------------------------------------------------
// Mapped/response type — after mapRow() processes the raw row
// (price is parsed to number, is_mobile_preload is converted to boolean)
// This is what findOne().data returns.
// ---------------------------------------------------------------------------
interface MappedInventoryRow {
  id: number;
  inventory_id: string;
  part_number: string;
  category: string;
  description: string;
  unit: string;
  price: number;               // parsed from string
  is_mobile_preload: boolean;  // converted from 0/1
  created_at: Date;
  updated_at: Date;
}

interface AuditLogEntry {
  id: number;
  inventory_id: string;
  part_number: string;
  action: AuditAction;
  changed_by_name: string;
  description: string;          // ← the nice sentence
  created_at: Date;
  raw_changes?: any;            // optional — for debugging / future use
}

type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'PRELOAD_TOGGLE';

@Injectable()
export class InventoryService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly categoryService: CategoryService,
  ) {}

  // ──────────────────────────────────────────────────────────────────────────
  // PRIVATE HELPERS
  // ──────────────────────────────────────────────────────────────────────────

  private getCompanyId(jwtUser: JwtUser): string {
    const companyId =
      jwtUser.role === 2 ? jwtUser.story_id : jwtUser.Comp_Story_id;
    if (!companyId) {
      throw new ForbiddenException('Cannot resolve company for this user');
    }
    return companyId;
  }

  private getTableName(jwtUser: JwtUser): string {
    return `\`${this.getCompanyId(jwtUser)}_inventory\``;
  }

  private getAuditTableName(jwtUser: JwtUser): string {
    return `\`${this.getCompanyId(jwtUser)}_inventory_logs\``;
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
  // Adjust table & column names to your actual users table
  const [user] = await this.dataSource.query(
    `SELECT name FROM user WHERE story_id = ? LIMIT 1`,
    [storyId],
  );
  return user?.name || storyId || 'Unknown User';
}

  // ──────────────────────────────────────────────────────────────────────────
  // ID GENERATORS
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Generates the next part_number — display label only.
   *
   * part_number is NOT used to identify logs. It restarts after deletion:
   *   delete PN-001 → next created item becomes PN-001 again.
   *
   * Pattern: query last row by id DESC, parse number, increment, pad to 3 digits.
   * Same approach as generateNextCode() in managers.service.ts.
   */
  private async generateNextPartNumber(table: string): Promise<string> {
    const lastRow = await this.dataSource.query(
      `SELECT part_number FROM ${table} ORDER BY id DESC LIMIT 1`,
    );
    const lastCode: string | undefined = lastRow?.[0]?.part_number;
    if (!lastCode) return 'PN-001';
    const num = parseInt(lastCode.replace('PN-', ''), 10);
    return `PN-${String(num + 1).padStart(3, '0')}`;
  }

  /**
   * Generates a permanent inventory_id that is NEVER reused after deletion.
   *
   * WHY:
   *   part_number resets after deletion (PN-001 deleted → next item is PN-001).
   *   If the audit log was keyed on part_number, the new PN-001 would see the
   *   deleted PN-001's history — which is wrong.
   *
   *   inventory_id solves this:
   *     Create item 1 → inventory_id = INV-00001, part_number = PN-001
   *     Delete INV-00001
   *     Create item 2 → inventory_id = INV-00002, part_number = PN-001
   *     Logs for INV-00001 and INV-00002 are completely separate ✅
   *
   * HOW:
   *   A separate sequence counter table `{companyId}_inventory_id_seq` holds
   *   one row: { last_val }. We UPDATE last_val = last_val + 1 then read it
   *   inside a transaction — atomic, race-condition safe.
   */
  private async generateNextInventoryId(jwtUser: JwtUser): Promise<string> {
    const companyId = this.getCompanyId(jwtUser);
    const seqTable = `\`${companyId}_inventory_id_seq\``;
    const qr = this.dataSource.createQueryRunner();

    await qr.connect();
    await qr.startTransaction();

    try {
      await qr.query(`
        CREATE TABLE IF NOT EXISTS ${seqTable} (
          id       INT NOT NULL DEFAULT 1,
          last_val INT NOT NULL DEFAULT 0,
          PRIMARY KEY (id)
        ) ENGINE=InnoDB;
      `);

      await qr.query(
        `INSERT IGNORE INTO ${seqTable} (id, last_val) VALUES (1, 0)`,
      );

      // Atomic increment
      await qr.query(
        `UPDATE ${seqTable} SET last_val = last_val + 1 WHERE id = 1`,
      );

      const [{ last_val }] = await qr.query(
        `SELECT last_val FROM ${seqTable} WHERE id = 1`,
      );

      await qr.commitTransaction();

      return `INV-${String(last_val).padStart(5, '0')}`;
    } catch (err) {
      await qr.rollbackTransaction();
      throw err;
    } finally {
      await qr.release();
    }
  }

  private generateChangeDescription(action: AuditAction, changes: any): string {
  if (action === 'CREATE') {
    return 'Item created';
  }
  if (action === 'DELETE') {
    return 'Item deleted';
  }
  if (action === 'PRELOAD_TOGGLE') {
    const { from, to } = changes?.is_mobile_preload || {};
    return `Mobile preload ${to ? 'enabled' : 'disabled'}`;
  }
  if (action === 'UPDATE' && changes) {
    const messages: string[] = [];

    if ('category' in changes) {
      messages.push(`Category changed to ${changes.category}`);
    }
    if ('description' in changes) {
      messages.push(`Description changed`);
    }
    if ('unit' in changes) {
      messages.push(`Unit changed`);
    }
    if ('price' in changes) {
      // Special formatting for price range like in screenshot
      const { from, to } = changes.price;
      messages.push(`Price changed to $${from} to $${to}`);
    }
    if ('is_mobile_preload' in changes) {
      messages.push(`Mobile preload toggled`);
    }

    if (messages.length === 0) return 'Item updated';
    if (messages.length === 1) return messages[0];
    return messages.join(', ');
  }

  return `${action.toLowerCase()} performed`;
}

  // ──────────────────────────────────────────────────────────────────────────
  // TABLE SETUP (lazy creation)
  // ──────────────────────────────────────────────────────────────────────────

  private async ensureTablesExist(jwtUser: JwtUser): Promise<void> {
    const companyId = this.getCompanyId(jwtUser);
    const table = this.getTableName(jwtUser);
    const auditTable = this.getAuditTableName(jwtUser);
    const seqTable = `\`${companyId}_inventory_id_seq\``;
    const qr = this.dataSource.createQueryRunner();

    try {
      await qr.connect();

      // Main inventory table — has BOTH inventory_id and part_number
      await qr.query(`
        CREATE TABLE IF NOT EXISTS ${table} (
          \`id\`                INT           NOT NULL AUTO_INCREMENT,
          \`inventory_id\`      VARCHAR(20)   NOT NULL COMMENT 'Permanent — never reused',
          \`part_number\`       VARCHAR(50)   NOT NULL COMMENT 'Display label — resets after delete',
          \`category\`          VARCHAR(100)  NOT NULL,
          \`description\`       VARCHAR(255)  NOT NULL,
          \`unit\`              VARCHAR(50)   NOT NULL,
          \`price\`             DECIMAL(10,2) NOT NULL,
          \`is_mobile_preload\` TINYINT(1)    NOT NULL DEFAULT 0,
          \`created_at\`        DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          \`updated_at\`        DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                                ON UPDATE CURRENT_TIMESTAMP(6),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_inventory_id\` (\`inventory_id\`),
          UNIQUE KEY \`uq_part_number\`  (\`part_number\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);

      // Audit log — keyed on inventory_id (permanent), NOT part_number
      await qr.query(`
        CREATE TABLE IF NOT EXISTS ${auditTable} (
          \`id\`           INT          NOT NULL AUTO_INCREMENT,
          \`inventory_id\` VARCHAR(20)  NOT NULL COMMENT 'Links log to exact item lifecycle',
          \`part_number\`  VARCHAR(50)  NOT NULL COMMENT 'Display label at time of action',
          \`action\`       ENUM('CREATE','UPDATE','DELETE','PRELOAD_TOGGLE') NOT NULL,
          \`changed_by\`   VARCHAR(100) NOT NULL,
          \`changes\`      JSON         NULL,
          \`created_at\`   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          PRIMARY KEY (\`id\`),
          KEY \`idx_inventory_id\` (\`inventory_id\`),
          KEY \`idx_action\`       (\`action\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);

      // Sequence counter table
      await qr.query(`
        CREATE TABLE IF NOT EXISTS ${seqTable} (
          \`id\`       INT NOT NULL DEFAULT 1,
          \`last_val\` INT NOT NULL DEFAULT 0,
          PRIMARY KEY (\`id\`)
        ) ENGINE=InnoDB;
      `);

      await qr.query(
        `INSERT IGNORE INTO ${seqTable} (id, last_val) VALUES (1, 0)`,
      );
    } finally {
      await qr.release();
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // AUDIT LOG WRITER
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Writes an audit log entry keyed on inventory_id (permanent).
   * part_number is stored as display context only.
   *
   * Result:
   *   Old PN-001 (INV-00001) deleted → log: inventory_id=INV-00001
   *   New PN-001 (INV-00002) created → log: inventory_id=INV-00002
   *   Query by INV-00001 → only old item's history ✅
   *   Query by INV-00002 → only new item's history ✅
   */
  private async writeAuditLog(
    jwtUser: JwtUser,
    action: AuditAction,
    inventoryId: string,
    partNumber: string,
    changes: Record<string, unknown> | null = null,
  ): Promise<void> {
    const auditTable = this.getAuditTableName(jwtUser);
    await this.dataSource.query(
      `INSERT INTO ${auditTable}
         (inventory_id, part_number, action, changed_by, changes)
       VALUES (?, ?, ?, ?, ?)`,
      [
        inventoryId,
        partNumber,
        action,
        jwtUser.story_id,
        changes ? JSON.stringify(changes) : null,
      ],
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // ROW MAPPER
  // ──────────────────────────────────────────────────────────────────────────

  private mapRow(row: InventoryRow) {
    return {
      id: row.id,
      inventory_id: row.inventory_id,
      part_number: row.part_number,
      category: row.category,
      description: row.description,
      unit: row.unit,
      price: parseFloat(row.price),
      is_mobile_preload: Boolean(row.is_mobile_preload),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // CREATE
  // ──────────────────────────────────────────────────────────────────────────

  async create(dto: CreateInventoryItemDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    await this.ensureTablesExist(jwtUser);
    await this.validateCategoryExists(dto.category, jwtUser);

    const table = this.getTableName(jwtUser);

    const inventoryId = await this.generateNextInventoryId(jwtUser);
    const partNumber  = await this.generateNextPartNumber(table);

    const result = await this.dataSource.query(
      `INSERT INTO ${table}
         (inventory_id, part_number, category, description, unit, price, is_mobile_preload)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        inventoryId,
        partNumber,
        dto.category,
        dto.description,
        dto.unit,
        dto.price,
        dto.is_mobile_preload ? 1 : 0,
      ],
    );

    const [created]: InventoryRow[] = await this.dataSource.query(
      `SELECT * FROM ${table} WHERE id = ?`,
      [result.insertId],
    );

    await this.writeAuditLog(jwtUser, 'CREATE', inventoryId, partNumber, {
      inventory_id: inventoryId,
      part_number: partNumber,
      ...dto,
    });

    return ApiResponse.created(
      this.mapRow(created),
      'Inventory item created successfully',
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // READ ALL
  // ──────────────────────────────────────────────────────────────────────────

  async findAll(query: GetInventoryQueryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    await this.ensureTablesExist(jwtUser);

    const table = this.getTableName(jwtUser);
    const { page, limit, category, is_mobile_preload, search } = query;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: (string | number | boolean)[] = [];

    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }

    if (is_mobile_preload !== undefined) {
      conditions.push('is_mobile_preload = ?');
      params.push(is_mobile_preload ? 1 : 0);
    }

    if (search) {
      conditions.push(
        '(part_number LIKE ? OR description LIKE ? OR category LIKE ?)',
      );
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [{ total }] = await this.dataSource.query(
      `SELECT COUNT(*) AS total FROM ${table} ${whereClause}`,
      params,
    );

    const rows: InventoryRow[] = await this.dataSource.query(
      `SELECT * FROM ${table} ${whereClause}
       ORDER BY id ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return ApiResponse.paginated(
      rows.map((r) => this.mapRow(r)),
      Number(total),
      page,
      limit,
      'Inventory items fetched successfully',
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // READ ONE — by part_number
  // ──────────────────────────────────────────────────────────────────────────

  async findOne(partNumber: string, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    await this.ensureTablesExist(jwtUser);

    const table = this.getTableName(jwtUser);
    const [row]: InventoryRow[] = await this.dataSource.query(
      `SELECT * FROM ${table} WHERE part_number = ? LIMIT 1`,
      [partNumber],
    );

    if (!row) {
      throw new NotFoundException(
        `Inventory item with part number "${partNumber}" not found`,
      );
    }

    return ApiResponse.success(
      this.mapRow(row),
      'Inventory item fetched successfully',
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // UPDATE
  // ──────────────────────────────────────────────────────────────────────────

  async update(partNumber: string, dto: UpdateInventoryItemDto, jwtUser: JwtUser) {
  this.checkAccess(jwtUser);
  await this.ensureTablesExist(jwtUser);

  const table = this.getTableName(jwtUser);

  // Get current item (both for validation and to capture old values)
  const existingResponse = await this.findOne(partNumber, jwtUser);
  const oldItem = existingResponse.data as MappedInventoryRow;
  const inventoryId = oldItem.inventory_id;

  const setClauses: string[] = [];
  const values: (string | number | boolean | null)[] = [];
  const auditChanges: Record<string, any> = {};

  // ──────────────────────────────────────────────────────────────
  // Category
  if (dto.category !== undefined && dto.category !== oldItem.category) {
    await this.validateCategoryExists(dto.category, jwtUser);
    setClauses.push('category = ?');
    values.push(dto.category);
    auditChanges.category = { from: oldItem.category, to: dto.category };
  }

  // ──────────────────────────────────────────────────────────────
  // Description
  if (dto.description !== undefined && dto.description !== oldItem.description) {
    setClauses.push('description = ?');
    values.push(dto.description);
    auditChanges.description = { from: oldItem.description, to: dto.description };
  }

  // ──────────────────────────────────────────────────────────────
  // Unit
  if (dto.unit !== undefined && dto.unit !== oldItem.unit) {
    setClauses.push('unit = ?');
    values.push(dto.unit);
    auditChanges.unit = { from: oldItem.unit, to: dto.unit };
  }

  // ──────────────────────────────────────────────────────────────
  // Price
  if (dto.price !== undefined && dto.price !== oldItem.price) {
    setClauses.push('price = ?');
    values.push(dto.price);
    auditChanges.price = { from: oldItem.price, to: dto.price };
  }

  // ──────────────────────────────────────────────────────────────
  // Mobile Preload
  if (dto.is_mobile_preload !== undefined && dto.is_mobile_preload !== oldItem.is_mobile_preload) {
    setClauses.push('is_mobile_preload = ?');
    values.push(dto.is_mobile_preload ? 1 : 0);
    auditChanges.is_mobile_preload = { from: oldItem.is_mobile_preload, to: dto.is_mobile_preload };
  }

  if (setClauses.length === 0) {
    throw new BadRequestException('No fields were actually changed');
  }

  values.push(partNumber);

  // Perform the update
  await this.dataSource.query(
    `UPDATE ${table} SET ${setClauses.join(', ')} WHERE part_number = ?`,
    values,
  );

  // Log only if there were real changes
  if (Object.keys(auditChanges).length > 0) {
    await this.writeAuditLog(jwtUser, 'UPDATE', inventoryId, partNumber, auditChanges);
  }

  // Return fresh data
  const updated = await this.findOne(partNumber, jwtUser);
  return ApiResponse.success(updated.data, 'Inventory item updated successfully');
}

  // ──────────────────────────────────────────────────────────────────────────
  // DELETE
  // ──────────────────────────────────────────────────────────────────────────

  async remove(partNumber: string, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    await this.ensureTablesExist(jwtUser);

    const table = this.getTableName(jwtUser);
    const existing = await this.findOne(partNumber, jwtUser);
    const inventoryId = (existing.data as MappedInventoryRow).inventory_id;

    // Write DELETE log BEFORE deleting the row
    await this.writeAuditLog(jwtUser, 'DELETE', inventoryId, partNumber, null);

    await this.dataSource.query(
      `DELETE FROM ${table} WHERE part_number = ?`,
      [partNumber],
    );

    return ApiResponse.ok(`Inventory item "${partNumber}" deleted successfully`);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TOGGLE MOBILE PRELOAD
  // ──────────────────────────────────────────────────────────────────────────

  async toggleMobilePreload(partNumber: string, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    await this.ensureTablesExist(jwtUser);

    const table = this.getTableName(jwtUser);
    const existing    = await this.findOne(partNumber, jwtUser);
    const inventoryId = (existing.data as MappedInventoryRow).inventory_id;
    const currentFlag = (existing.data as MappedInventoryRow).is_mobile_preload;
    const newFlag      = !currentFlag;

    await this.dataSource.query(
      `UPDATE ${table} SET is_mobile_preload = ? WHERE part_number = ?`,
      [newFlag ? 1 : 0, partNumber],
    );

    await this.writeAuditLog(jwtUser, 'PRELOAD_TOGGLE', inventoryId, partNumber, {
      is_mobile_preload: { from: currentFlag, to: newFlag },
    });

    const updated = await this.findOne(partNumber, jwtUser);
    return ApiResponse.success(
      updated.data,
      `Preload to Mobile ${newFlag ? 'enabled' : 'disabled'} for "${partNumber}"`,
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // MOBILE PRELOADED ITEMS
  // ──────────────────────────────────────────────────────────────────────────

  async getMobilePreloadedItems(jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    await this.ensureTablesExist(jwtUser);

    const table = this.getTableName(jwtUser);
    const rows: InventoryRow[] = await this.dataSource.query(
      `SELECT * FROM ${table} WHERE is_mobile_preload = 1 ORDER BY part_number ASC`,
    );

    return ApiResponse.success(
      rows.map((r) => this.mapRow(r)),
      'Mobile preloaded items fetched successfully',
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // AUDIT LOGS
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Fetches audit logs.
   *
   * Filter by inventory_id (permanent ID) — NOT part_number.
   * This guarantees old and new PN-001 logs are always separate.
   *
   * GET /inventory/logs?inventory_id=INV-00001
   */
  async getAuditLogs(
  jwtUser: JwtUser,
  page = 1,
  limit = 20,
  inventoryId?: string,
) {
  this.checkAccess(jwtUser);
  await this.ensureTablesExist(jwtUser);

  const auditTable = this.getAuditTableName(jwtUser);
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (inventoryId) {
    conditions.push('inventory_id = ?');
    params.push(inventoryId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [{ total }] = await this.dataSource.query(
    `SELECT COUNT(*) AS total FROM ${auditTable} ${whereClause}`,
    params,
  );

  const rawLogs = await this.dataSource.query(
    `SELECT * FROM ${auditTable} ${whereClause}
     ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  // Enrich logs for frontend
  const enriched = await Promise.all(
    rawLogs.map(async (log: any) => {
      const changesObj = log.changes ? JSON.parse(log.changes) : null;

      return {
        id: log.id,
        inventory_id: log.inventory_id,
        part_number: log.part_number,
        action: log.action,
        changed_by_name: await this.getUserName(log.changed_by),
        description: this.generateChangeDescription(log.action, changesObj),
        created_at: log.created_at,
        // Optional: keep raw changes if frontend needs them later
        // changes: changesObj,
      };
    }),
  );

  return ApiResponse.paginated(
    enriched,
    Number(total),
    page,
    limit,
    'Audit logs fetched successfully',
  );
}
}