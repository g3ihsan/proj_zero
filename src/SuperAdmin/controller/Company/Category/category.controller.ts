import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/common/filters/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';
import { CategoryService } from 'src/SuperAdmin/service/Company/Category/category.service';
import { CreateCategoryDto } from 'src/SuperAdmin/dto/login-user/Category/create-category.dto';
import { UpdateCategoryDto } from 'src/SuperAdmin/dto/login-user/Category/update-category.dto';
// import { CategoryService } from '../../service/Company/Category/category.service';
// import { CreateCategoryDto } from '../../dto/login-user/Category/create-category.dto';
// import { UpdateCategoryDto } from '../../dto/login-user/Category/update-category.dto';

/**
 * CategoryController
 *
 * Base route: /category
 * Lives under Settings in the client.
 *
 * All routes require JWT. Roles 2 (Company Admin) and 3 (Manager) only.
 *
 * Route summary:
 *  POST   /category          → create
 *  GET    /category          → list all  ← used for dropdown in inventory forms
 *  GET    /category/:id      → single
 *  PATCH  /category/:id      → update name
 *  DELETE /category/:id      → delete (blocked if used by inventory items)
 */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(2, 3) // 2 = Company Admin, 3 = Manager
@Controller('category')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  // ── CREATE ──────────────────────────────────────────────────────────────────
  /**
   * POST /category
   * Body: { "name": "Electrical" }
   */
  @Post()
  create(@Body() dto: CreateCategoryDto, @Req() req: RequestWithUser) {
    return this.categoryService.create(dto, req.user);
  }

  // ── LIST ALL (dropdown source) ───────────────────────────────────────────────
  /**
   * GET /category
   *
   * Returns all categories alphabetically.
   * Client uses this to populate the Category dropdown in:
   *  - Create Inventory Item form
   *  - Edit Inventory Item form
   */
  @Get()
  findAll(@Req() req: RequestWithUser) {
    return this.categoryService.findAll(req.user);
  }

  // ── GET ONE ──────────────────────────────────────────────────────────────────
  /**
   * GET /category/:id
   */
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestWithUser,
  ) {
    return this.categoryService.findOne(id, req.user);
  }

  // ── UPDATE ──────────────────────────────────────────────────────────────────
  /**
   * PATCH /category/:id
   * Body: { "name": "Plumbing" }
   */
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
    @Req() req: RequestWithUser,
  ) {
    return this.categoryService.update(id, dto, req.user);
  }

  // ── DELETE ──────────────────────────────────────────────────────────────────
  /**
   * DELETE /category/:id
   * Blocked if category is in use by any inventory item.
   */
  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestWithUser,
  ) {
    return this.categoryService.remove(id, req.user);
  }
}