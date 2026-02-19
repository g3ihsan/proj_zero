import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { ApiResponse } from 'src/common/response/api-response';
import { CreateCategoryDto } from 'src/SuperAdmin/dto/login-user/Category/create-category.dto';
import { UpdateCategoryDto } from 'src/SuperAdmin/dto/login-user/Category/update-category.dto';
import { InventoryCategory } from '../../../entity/inventory-category.entity';
import { InventoryItem } from '../../../entity/inventory-item.entity';

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(InventoryCategory)
    private readonly categoryRepo: Repository<InventoryCategory>,

    @InjectRepository(InventoryItem)
    private readonly inventoryRepo: Repository<InventoryItem>,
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

  private checkAccess(jwtUser: JwtUser): void {
    if (![2, 3].includes(jwtUser.role)) {
      throw new ForbiddenException(
        'Only Company Admins and Managers can manage categories',
      );
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // CREATE
  // ──────────────────────────────────────────────────────────────────────────

  async create(dto: CreateCategoryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    // Check uniqueness — case-insensitive
    const existing = await this.categoryRepo
      .createQueryBuilder('category')
      .where('category.comp_story_id = :companyId', { companyId })
      .andWhere('LOWER(category.name) = LOWER(:name)', { name: dto.name })
      .getOne();

    if (existing) {
      throw new ConflictException(
        `Category "${dto.name}" already exists`,
      );
    }

    const category = this.categoryRepo.create({
      name: dto.name,
      comp_story_id: companyId,
    });

    const created = await this.categoryRepo.save(category);

    return ApiResponse.created(created, 'Category created successfully');
  }

  // ──────────────────────────────────────────────────────────────────────────
  // READ ALL
  // ──────────────────────────────────────────────────────────────────────────

  async findAll(jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const categories = await this.categoryRepo.find({
      where: { comp_story_id: companyId },
      order: { name: 'ASC' },
    });

    return ApiResponse.success(categories, 'Categories fetched successfully');
  }

  // ──────────────────────────────────────────────────────────────────────────
  // READ ONE
  // ──────────────────────────────────────────────────────────────────────────

  async findOne(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    const category = await this.categoryRepo.findOne({
      where: {
        id,
        comp_story_id: companyId, // Security: ensure company ownership
      },
    });

    if (!category) {
      throw new NotFoundException(`Category with id ${id} not found`);
    }

    return ApiResponse.success(category, 'Category fetched successfully');
  }

  // ──────────────────────────────────────────────────────────────────────────
  // UPDATE
  // ──────────────────────────────────────────────────────────────────────────

  async update(id: number, dto: UpdateCategoryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    // Guard: category must exist and belong to this company
    const categoryResponse = await this.findOne(id, jwtUser);
    const category = categoryResponse.data as InventoryCategory;

    // Check uniqueness — exclude self
    const duplicate = await this.categoryRepo
      .createQueryBuilder('category')
      .where('category.comp_story_id = :companyId', { companyId })
      .andWhere('LOWER(category.name) = LOWER(:name)', { name: dto.name })
      .andWhere('category.id != :id', { id })
      .getOne();

    if (duplicate) {
      throw new ConflictException(
        `Category "${dto.name}" already exists`,
      );
    }

    category.name = dto.name;
    const updated = await this.categoryRepo.save(category);

    return ApiResponse.success(updated, 'Category updated successfully');
  }

  // ──────────────────────────────────────────────────────────────────────────
  // DELETE
  // ──────────────────────────────────────────────────────────────────────────

  async remove(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const companyId = this.getCompanyId(jwtUser);

    // Guard: category must exist and belong to this company
    const categoryResponse = await this.findOne(id, jwtUser);
    const category = categoryResponse.data as InventoryCategory;

    // Check if category is used by any inventory item
    const inUse = await this.inventoryRepo.findOne({
      where: {
        comp_story_id: companyId,
        category: category.name,
      },
    });

    if (inUse) {
      throw new ConflictException(
        `Cannot delete category "${category.name}" — it is used by one or more inventory items`,
      );
    }

    await this.categoryRepo.remove(category);

    return ApiResponse.ok(
      `Category "${category.name}" deleted successfully`,
    );
  }
}