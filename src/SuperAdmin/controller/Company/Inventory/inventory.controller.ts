import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/common/filters/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import type  { RequestWithUser } from 'src/jwt/request-with-user.type';
import { InventoryService } from 'src/SuperAdmin/service/Company/Inventory/inventory.service';
import { CreateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/create-inventory-item.dto';
import { UpdateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/update-inventory-item.dto';
import { GetInventoryQueryDto } from 'src/SuperAdmin/dto/login-user/Inventory/get-inventory-query.dto';

/**
 * InventoryController
 *
 * Base route: /inventory
 *
 * All routes require a valid JWT (JwtAuthGuard).
 * Role 2 (Company Admin) and Role 3 (Manager) have full access.
 *
 * Route summary:
 *  POST   /inventory                               → create item
 *  GET    /inventory                               → paginated list (with filters)
 *  GET    /inventory/mobile/preloaded              → mobile-only preloaded items (US 1.4)
 *  GET    /inventory/logs                          → audit log list
 *  GET    /inventory/:partNumber                   → single item
 *  PATCH  /inventory/:partNumber                   → partial update
 *  DELETE /inventory/:partNumber                   → delete item
 *  POST   /inventory/:partNumber/toggle-mobile     → toggle is_mobile_preload
 */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(2, 3) // 2 = Company Admin, 3 = Manager (1=SuperAdmin, 4=Supervisor)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  // ── CREATE ──────────────────────────────────────────────────────────────────
  /**
   * POST /inventory
   * Creates a new inventory item.
   *
   * Body fields: part_number*, category*, description*, unit*, price*, is_mobile_preload?
   * Returns: 201 with created item.
   */
  @Post()
  create(
    @Body() dto: CreateInventoryItemDto,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.create(dto, req.user);
  }

  // ── LIST (paginated + filters) ───────────────────────────────────────────────
  /**
   * GET /inventory?page=1&limit=10&category=Electrical&search=copper&is_mobile_preload=true
   *
   * Returns paginated inventory items. Supports:
   *  - Filtering by category
   *  - Filtering by is_mobile_preload (used by mobile app per US 1.4)
   *  - Free-text search across part_number, description, category
   */
  @Get()
  findAll(
    @Query() query: GetInventoryQueryDto,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.findAll(query, req.user);
  }

  // ── MOBILE PRELOADED ITEMS (US 1.4) ─────────────────────────────────────────
  /**
   * GET /inventory/mobile/preloaded
   *
   * Returns ONLY items where is_mobile_preload = true.
   * This is the dedicated endpoint for the mobile application.
   * Must come BEFORE /:partNumber to avoid route conflict.
   */
  @Get('mobile/preloaded')
  getMobilePreloadedItems(@Req() req: RequestWithUser) {
    return this.inventoryService.getMobilePreloadedItems(req.user);
  }

  // ── AUDIT LOGS ───────────────────────────────────────────────────────────────
  /**
   * GET /inventory/logs?inventory_id=INV-00001&page=1&limit=20
   *
   * Filter by inventory_id (permanent) — NOT part_number.
   * This ensures old and new PN-001 logs are always separate.
   */
  @Get('logs')
  getAuditLogs(
    @Req() req: RequestWithUser,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('inventory_id') inventoryId?: string,
  ) {
    return this.inventoryService.getAuditLogs(
      req.user,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      inventoryId,
    );
  }

  // ── GET ONE ──────────────────────────────────────────────────────────────────
  /**
   * GET /inventory/:partNumber
   * Returns a single inventory item by its part number (e.g. "PN-001").
   */
  @Get(':partNumber')
  findOne(
    @Param('partNumber') partNumber: string,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.findOne(partNumber, req.user);
  }

  // ── UPDATE ──────────────────────────────────────────────────────────────────
  /**
   * PATCH /inventory/:partNumber
   *
   * Partially updates editable fields: category, description, unit, price,
   * is_mobile_preload.  Part number is not editable.
   *
   * Returns the updated item.
   */
  @Patch(':partNumber')
  update(
    @Param('partNumber') partNumber: string,
    @Body() dto: UpdateInventoryItemDto,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.update(partNumber, dto, req.user);
  }

  // ── DELETE ──────────────────────────────────────────────────────────────────
  /**
   * DELETE /inventory/:partNumber
   * Permanently removes an inventory item.
   */
  @Delete(':partNumber')
  remove(
    @Param('partNumber') partNumber: string,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.remove(partNumber, req.user);
  }

  // ── TOGGLE MOBILE PRELOAD (US 1.4) ──────────────────────────────────────────
  /**
   * POST /inventory/:partNumber/toggle-mobile
   *
   * Dedicated endpoint to flip the is_mobile_preload flag.
   * Use this instead of PATCH when only toggling the checkbox from the UI.
   * Returns the updated item with the new flag value.
   */
  @Post(':partNumber/toggle-mobile')
  toggleMobilePreload(
    @Param('partNumber') partNumber: string,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.toggleMobilePreload(partNumber, req.user);
  }
}