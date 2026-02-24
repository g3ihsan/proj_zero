import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/common/filters/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';
import { InventoryService } from 'src/SuperAdmin/service/Company/Inventory/inventory.service';
import { CreateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/create-inventory-item.dto';
import { UpdateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/update-inventory-item.dto';
import { GetInventoryQueryDto } from 'src/SuperAdmin/dto/login-user/Inventory/get-inventory-query.dto';
import { InventoryImportService, ValidatedRow } from 'src/SuperAdmin/service/Company/Inventory/inventory-import.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as fs from 'fs';
import { GetAuditLogsQueryDto } from 'src/SuperAdmin/dto/login-user/Inventory/get-audit-logs-query.dto';

const csvFileInterceptor = FileInterceptor('file', {
  storage: diskStorage({
    destination: './temp',
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
  }),
  fileFilter: (_req, file, cb) => {
    if (!file.originalname.match(/\.csv$/)) {
      return cb(new BadRequestException('Only CSV files are allowed'), false);
    }
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 2)
@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly inventoryService: InventoryService,
    private readonly inventoryImportService: InventoryImportService,
  ) {}

  // ── CREATE ──────────────────────────────────────────────────────────────────
  @Post()
  create(@Body() dto: CreateInventoryItemDto, @Req() req: RequestWithUser) {
    return this.inventoryService.create(dto, req.user);
  }

  // ── LIST ────────────────────────────────────────────────────────────────────
  @Get()
  findAll(@Query() query: GetInventoryQueryDto, @Req() req: RequestWithUser) {
    return this.inventoryService.findAll(query, req.user);
  }

  // ── MOBILE PRELOADED ────────────────────────────────────────────────────────
  @Get('mobile/preloaded')
  getMobilePreloadedItems(@Req() req: RequestWithUser) {
    return this.inventoryService.getMobilePreloadedItems(req.user);
  }

  // ── AUDIT LOGS ──────────────────────────────────────────────────────────────
  @Get('logs')
  getAuditLogs(@Query() query: GetAuditLogsQueryDto, @Req() req: RequestWithUser) {
    return this.inventoryService.getAuditLogs(req.user, query);
  }

  // ── GET ONE by id ────────────────────────────────────────────────────────────
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.inventoryService.findOne(id, req.user);
  }

  // ── UPDATE by id ─────────────────────────────────────────────────────────────
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInventoryItemDto,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.update(id, dto, req.user);
  }

  // ── DELETE by id ─────────────────────────────────────────────────────────────
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.inventoryService.remove(id, req.user);
  }

  // ── TOGGLE MOBILE PRELOAD by id ───────────────────────────────────────────────
  @Post(':id/toggle-mobile')
  toggleMobilePreload(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.toggleMobilePreload(id, req.user);
  }

  // ── CSV VALIDATE ─────────────────────────────────────────────────────────────
  @Post('import/validate')
  @UseInterceptors(csvFileInterceptor)
  async validateCsv(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: RequestWithUser,
  ) {
    if (!file) throw new BadRequestException('CSV file is required');
    try {
      const csvBuffer = fs.readFileSync(file.path);
      return await this.inventoryImportService.validateCsv(csvBuffer, req.user);
    } finally {
      this.deleteTempFile(file?.path);
    }
  }

  // ── CSV IMPORT ───────────────────────────────────────────────────────────────
  @Post('import')
  async importCsv(
    @Body('rows') rows: ValidatedRow[],
    @Req() req: RequestWithUser,
  ) {
    if (!rows || !Array.isArray(rows) || rows.length === 0) {
      throw new BadRequestException('No rows provided for import');
    }
    return this.inventoryImportService.importValidatedRows(rows, req.user);
  }

  private deleteTempFile(filePath?: string) {
    try {
      if (filePath) fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
}