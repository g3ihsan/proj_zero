import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { ApiResponse } from 'src/common/response/api-response';
import { CreateCategoryDto } from 'src/SuperAdmin/dto/login-user/Category/create-category.dto';
import { UpdateCategoryDto } from 'src/SuperAdmin/dto/login-user/Category/update-category.dto';

// ---------------------------------------------------------------------------
// Internal type mirroring a row in `{companyId}_inventory_categories`
// ---------------------------------------------------------------------------
export interface CategoryRow {
  id: number;
  name: string;
  created_at: Date;
  updated_at: Date;
}

@Injectable()
export class CategoryService {
  constructor(private readonly dataSource: DataSource) {}

  // ──────────────────────────────────────────────────────────────────────────
  // PRIVATE HELPERS
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Resolves the per-company category table name from the JWT user.
   *
   * Role reference (confirmed from existing codebase):
   *  1 = Super Admin
   *  2 = Company Admin  → story_id IS the company id
   *  3 = Manager        → Comp_Story_id holds the company id
   *  4 = Supervisor
   *
   * Table name pattern: `{COMP_STORY_ID}_inventory_categories`
   * Example: `COMP-001_inventory_categories`
   */
  private getTableName(jwtUser: JwtUser): string {
    const companyId =
      jwtUser.role === 2 ? jwtUser.story_id : jwtUser.Comp_Story_id;

    if (!companyId) {
      throw new ForbiddenException('Cannot resolve company for this user');
    }

    return `\`${companyId}_inventory_categories\``;
  }

  /**
   * Only Company Admins (role 2) and Managers (role 3) can manage categories.
   * Category lives under Settings — Company Admin owns it, Manager can use it.
   */
  private checkAccess(jwtUser: JwtUser): void {
    if (![2, 3].includes(jwtUser.role)) {
      throw new ForbiddenException(
        'Only Company Admins and Managers can manage categories',
      );
    }
  }

  /**
   * Creates the per-company category table if it doesn't exist yet.
   * Follows the exact same lazy-creation pattern as ensureManagerTable()
   * in managers.service.ts — uses qr.hasTable() then CREATE TABLE.
   */
  private async ensureCategoryTable(jwtUser: JwtUser): Promise<string> {
    const companyId =
      jwtUser.role === 2 ? jwtUser.story_id : jwtUser.Comp_Story_id;

    const tableName = `${companyId}_inventory_categories`;
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();

    try {
      const exists = await qr.hasTable(tableName);
      if (!exists) {
        await qr.query(`
          CREATE TABLE \`${tableName}\` (
            \`id\`         INT          NOT NULL AUTO_INCREMENT,
            \`name\`       VARCHAR(100) NOT NULL,
            \`created_at\` DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
            \`updated_at\` DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                           ON UPDATE CURRENT_TIMESTAMP(6),
            PRIMARY KEY (\`id\`),
            UNIQUE KEY \`uq_category_name\` (\`name\`)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `);
      }
      return tableName;
    } finally {
      await qr.release();
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // CREATE
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Creates a new category.
   * Name must be unique per company — checked before insert to return
   * a clear 409 error instead of a raw DB duplicate key error.
   */
  async create(dto: CreateCategoryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const tableName = await this.ensureCategoryTable(jwtUser);

    // Check uniqueness — case-insensitive
    const [existing] = await this.dataSource.query(
      `SELECT id FROM \`${tableName}\` WHERE LOWER(name) = LOWER(?) LIMIT 1`,
      [dto.name],
    );

    if (existing) {
      throw new ConflictException(
        `Category "${dto.name}" already exists`,
      );
    }

    const result = await this.dataSource.query(
      `INSERT INTO \`${tableName}\` (name) VALUES (?)`,
      [dto.name],
    );

    const [created]: CategoryRow[] = await this.dataSource.query(
      `SELECT * FROM \`${tableName}\` WHERE id = ?`,
      [result.insertId],
    );

    return ApiResponse.created(created, 'Category created successfully');
  }

  // ──────────────────────────────────────────────────────────────────────────
  // READ ALL — used for dropdown list in client
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Returns all categories for the company — ordered alphabetically.
   *
   * This is the endpoint the client calls to populate the Category
   * dropdown in inventory Create / Update forms.
   *
   * No pagination needed — category lists are small.
   */
  async findAll(jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const tableName = await this.ensureCategoryTable(jwtUser);

    const rows: CategoryRow[] = await this.dataSource.query(
      `SELECT * FROM \`${tableName}\` ORDER BY name ASC`,
    );

    return ApiResponse.success(rows, 'Categories fetched successfully');
  }

  // ──────────────────────────────────────────────────────────────────────────
  // READ ONE
  // ──────────────────────────────────────────────────────────────────────────

  async findOne(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const tableName = await this.ensureCategoryTable(jwtUser);

    const [row]: CategoryRow[] = await this.dataSource.query(
      `SELECT * FROM \`${tableName}\` WHERE id = ? LIMIT 1`,
      [id],
    );

    if (!row) {
      throw new NotFoundException(`Category with id ${id} not found`);
    }

    return ApiResponse.success(row, 'Category fetched successfully');
  }

  // ──────────────────────────────────────────────────────────────────────────
  // UPDATE
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Updates a category name.
   * Checks uniqueness against OTHER rows (excluding the current id).
   *
   * NOTE: Updating a category name does NOT cascade to inventory items
   * automatically — inventory items store category as a plain VARCHAR.
   * If you need cascade, add an UPDATE query to inventory table here.
   */
  async update(id: number, dto: UpdateCategoryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const tableName = await this.ensureCategoryTable(jwtUser);

    // Guard: category must exist
    await this.findOne(id, jwtUser);

    // Check uniqueness — exclude self
    const [duplicate] = await this.dataSource.query(
      `SELECT id FROM \`${tableName}\`
       WHERE LOWER(name) = LOWER(?) AND id != ? LIMIT 1`,
      [dto.name, id],
    );

    if (duplicate) {
      throw new ConflictException(
        `Category "${dto.name}" already exists`,
      );
    }

    await this.dataSource.query(
      `UPDATE \`${tableName}\` SET name = ? WHERE id = ?`,
      [dto.name, id],
    );

    const [updated]: CategoryRow[] = await this.dataSource.query(
      `SELECT * FROM \`${tableName}\` WHERE id = ?`,
      [id],
    );

    return ApiResponse.success(updated, 'Category updated successfully');
  }

  // ──────────────────────────────────────────────────────────────────────────
  // DELETE
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Deletes a category by id.
   *
   * NOTE: Before deleting, we check if this category is currently used
   * by any inventory item. If yes, we block the delete to prevent
   * orphaned inventory records.
   */
  async remove(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const tableName = await this.ensureCategoryTable(jwtUser);

    // Guard: category must exist
    const existing = await this.findOne(id, jwtUser);
    const categoryName = (existing.data as CategoryRow).name;

    // Check if category is used by any inventory item
    const inventoryTable = `\`${jwtUser.role === 2 ? jwtUser.story_id : jwtUser.Comp_Story_id}_inventory\``;

    // Only check if inventory table exists
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    try {
      const inventoryTableName = `${jwtUser.role === 2 ? jwtUser.story_id : jwtUser.Comp_Story_id}_inventory`;
      const inventoryExists = await qr.hasTable(inventoryTableName);

      if (inventoryExists) {
        const [inUse] = await this.dataSource.query(
          `SELECT id FROM ${inventoryTable}
           WHERE LOWER(category) = LOWER(?) LIMIT 1`,
          [categoryName],
        );

        if (inUse) {
          throw new ConflictException(
            `Cannot delete category "${categoryName}" — it is used by one or more inventory items`,
          );
        }
      }
    } finally {
      await qr.release();
    }

    await this.dataSource.query(
      `DELETE FROM \`${tableName}\` WHERE id = ?`,
      [id],
    );

    return ApiResponse.ok(
      `Category "${categoryName}" deleted successfully`,
    );
  }
}