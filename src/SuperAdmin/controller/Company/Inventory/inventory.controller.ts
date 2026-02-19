import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
import type  { RequestWithUser } from 'src/jwt/request-with-user.type';
import { InventoryService } from 'src/SuperAdmin/service/Company/Inventory/inventory.service';
import { CreateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/create-inventory-item.dto';
import { UpdateInventoryItemDto } from 'src/SuperAdmin/dto/login-user/Inventory/update-inventory-item.dto';
import { GetInventoryQueryDto } from 'src/SuperAdmin/dto/login-user/Inventory/get-inventory-query.dto';
import { InventoryImportService, ValidatedRow } from 'src/SuperAdmin/service/Company/Inventory/inventory-import.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as fs from 'fs';

// ─── Shared multer config ─────────────────────────────────────────────────────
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
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 2)
@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly inventoryService: InventoryService,
    private readonly inventoryImportService: InventoryImportService
  ) {}

  // ── CREATE ──────────────────────────────────────────────────────────────────
  @Post()
  create(
    @Body() dto: CreateInventoryItemDto,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.create(dto, req.user);
  }

  // ── LIST (paginated + filters) ───────────────────────────────────────────────
  @Get()
  findAll(
    @Query() query: GetInventoryQueryDto,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.findAll(query, req.user);
  }

  // ── MOBILE PRELOADED ITEMS (US 1.4) ─────────────────────────────────────────
  @Get('mobile/preloaded')
  getMobilePreloadedItems(@Req() req: RequestWithUser) {
    return this.inventoryService.getMobilePreloadedItems(req.user);
  }

  // ── AUDIT LOGS ───────────────────────────────────────────────────────────────
  @Get('logs')
  getAuditLogs(
    @Req() req: RequestWithUser,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('partNumber') partNumber?: string,
  ) {
    return this.inventoryService.getAuditLogs(
      req.user,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      partNumber,
    );
  }

  // ── GET ONE ──────────────────────────────────────────────────────────────────
  @Get(':partNumber')
  findOne(
    @Param('partNumber') partNumber: string,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.findOne(partNumber, req.user);
  }

  // ── UPDATE ──────────────────────────────────────────────────────────────────
  @Patch(':partNumber')
  update(
    @Param('partNumber') partNumber: string,
    @Body() dto: UpdateInventoryItemDto,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.update(partNumber, dto, req.user);
  }

  // ── DELETE ──────────────────────────────────────────────────────────────────
  @Delete(':partNumber')
  remove(
    @Param('partNumber') partNumber: string,
    @Req() req: RequestWithUser,
  ) {
    return this.inventoryService.remove(partNumber, req.user);
  }

  // ── TOGGLE MOBILE PRELOAD (US 1.4) ──────────────────────────────────────────
  /**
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

  // ── CSV BULK IMPORT ─────────────────────────────────────────────────────────
// @Post('import')
// @UseInterceptors(
//   FileInterceptor('file', {
//     storage: diskStorage({
//       destination: './temp',
//       filename: (req, file, callback) => {
//         const uniqueName = `${Date.now()}-${file.originalname}`;
//         callback(null, uniqueName);
//       },
//     }),
//     fileFilter: (req, file, callback) => {
//       // Only accept CSV files
//       if (!file.originalname.match(/\.(csv)$/)) {
//         return callback(
//           new BadRequestException('Only CSV files are allowed'),
//           false,
//         );
//       }
//       callback(null, true);
//     },
//     limits: {
//       fileSize: 5 * 1024 * 1024, // 5MB max
//     },
//   }),
// )
// async importCsv(
//   @UploadedFile() file: Express.Multer.File,
//   @Req() req: RequestWithUser,
// ) {
//   if (!file) {
//     throw new BadRequestException('CSV file is required');
//   }

//   try {
//     // Read file buffer
//     const fs = require('fs');
//     const csvBuffer = fs.readFileSync(file.path);

//     // Process import
//     const result = await this.inventoryImportService.importFromCsv(
//       csvBuffer,
//       req.user,
//     );

//     // Delete temporary file
//     fs.unlinkSync(file.path);

//     return result;
//   } catch (error) {
//     // Clean up file if exists
//     try {
//       const fs = require('fs');
//       if (file && file.path) {
//         fs.unlinkSync(file.path);
//       }
//     } catch (cleanupError) {
//       // Ignore cleanup errors
//     }

//     throw error;
//   }
// }

// CSV validate
@Post('import/validate')
  @UseInterceptors(csvFileInterceptor)
  async validateCsv(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: RequestWithUser,
  ) {
    if (!file) {
      throw new BadRequestException('CSV file is required');
    }

    try {
      const csvBuffer = fs.readFileSync(file.path);
      const result = await this.inventoryImportService.validateCsv(csvBuffer, req.user);
      return result;
    } finally {
      // Always clean up the temp file
      this.deleteTempFile(file?.path);
    }
  }

  // Import validated rows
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

  // ─── helpers ────────────────────────────────────────────────────────────────
  private deleteTempFile(filePath?: string) {
    try {
      if (filePath) fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup errors
    }
  }
}